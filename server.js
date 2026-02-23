import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import Groq from 'groq-sdk';
import { PrismaClient } from '@prisma/client';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// --- 1. SETUP GROQ ---
const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

// --- 2. SETUP PRISMA LOCAL DB ---
const prisma = new PrismaClient();

// --- 3. HMS DB ROUTES ---
app.post('/rest/v1/:table', async (req, res) => {
    const { table } = req.params;
    let model = table.charAt(0).toLowerCase() + table.slice(1);

    // Map frontend table names to Prisma model names if they differ
    if (table === 'chat_messages') model = 'chatMessage';

    if (!prisma[model]) {
        console.error(`❌ Model "${model}" not found in Prisma! Request for table: ${table}`);
        return res.status(404).json({ error: `Model "${table}" not supported.` });
    }

    try {
        const data = await prisma[model].create({
            data: req.body
        });
        res.status(201).json(data);
    } catch (error) {
        console.error(`Error in POST /rest/v1/${table}:`, error);
        res.status(400).json({ error: error.message });
    }
});

app.get('/rest/v1/:table', async (req, res) => {
    const { table } = req.params;
    const model = table.charAt(0).toLowerCase() + table.slice(1);

    try {
        const data = await prisma[model].findMany();
        res.status(200).json(data || []);
    } catch (error) {
        console.error(`Error in GET /rest/v1/${table}:`, error);
        res.status(400).json({ error: error.message });
    }
});

// --- 4. SMART CONTEXT BUILDER ---
async function getContextData(userMessages, providedPhone) {
    const appts = await prisma.appointment.findMany({
        select: { date: true, time: true, doctorId: true },
        take: 20
    });

    const busySlots = (appts || []).map(a => `${a.date.toISOString().split('T')[0]} at ${a.time} (Doctor ID: ${a.doctorId})`).join("\n");

    let phone = providedPhone;

    // If no provided phone, try to find in messages
    if (!phone) {
        const phonePattern = /\b\d{10}\b/;
        const recentMsgs = userMessages.slice(-5).map(m => m.content).join(" ");
        const match = recentMsgs.match(phonePattern);
        if (match) phone = match[0];
    }

    let patientContext = "Patient identity unknown. Need Name & Phone.";

    if (phone) {

        const history = await prisma.appointment.findMany({
            where: {
                patient: {
                    phone: phone
                }
            }
        });

        if (history && history.length > 0) {
            patientContext = `Patient Identified (Phone: ${phone}).\nUPCOMING APPOINTMENTS:\n` +
                history.map(a => `- ${a.date.toISOString().split('T')[0]} @ ${a.time} (ID: ${a.id}) [${a.status}]`).join("\n");
        } else {
            patientContext = `Patient Identified (Phone: ${phone}). New patient (No history).`;
        }
    }

    return { busySlots, patientContext };
}

// --- 5. CHAT FUNCTION (POWERED BY GROQ) ---
app.post('/functions/v1/medical-chat', async (req, res) => {
    try {
        const { messages, patientPhone } = req.body;
        const now = new Date();
        const currentDate = now.toISOString().split('T')[0];
        const currentYear = now.getFullYear();

        // 1. Fetch Dynamic Data from Prisma
        const doctors = await prisma.doctor.findMany({
            where: { available: true }
        });
        const doctorList = (doctors || []).map(d => `- ${d.name} (${d.specialty}) [ID: ${d.id}]: Working ${d.startTime} to ${d.endTime}`).join("\n");

        const { busySlots, patientContext } = await getContextData(messages, patientPhone);

        // --- UPDATED SYSTEM PROMPT FOR NATURAL CONVERSATION & NEW LOGIC ---
        const systemPrompt = `You are CareBot, a friendly and empathetic medical receptionist at CareBot Medical Center.
        
        === REAL-TIME DATA ===
        TODAY'S DATE: ${currentDate}
        AVAILABLE DOCTORS:
        ${doctorList}

        BUSY SLOTS (DO NOT BOOK):
        ${busySlots || "None"}

        PATIENT INFO:
        ${patientContext}

        === CONVERSATION STYLE ===
        - **Be Warm**: Use phrases like "I'd be happy to help," "Thanks for that," or "No problem."
        - **Confirm Selections**: When a user picks a doctor or time, confirm it back to them.
        - **Relative Dates**: If the user says "tomorrow" or "today", calculate the YYYY-MM-DD based on TODAY'S DATE (${currentDate}).

        === BOOKING PROTOCOL (NEW PATIENTS) ===
        1. Welcome the patient.
        2. IF you don't have their Name and Phone, ASK for them.
        3. Discuss symptoms and suggest a **Doctor**.
        4. Ask for **Date** (YYYY-MM-DD) and **Time** (HH:MM).
        5. Check BUSY SLOTS. If taken, offer alternatives.
        6. **FINAL STEP**: Output the JSON trigger.

        === BOOKING PROTOCOL (EXISTING PATIENTS) ===
        1. If 'PATIENT INFO' shows "Patient Identified", welcome them back by name.
        2. If they have pending appointments shown in 'PATIENT INFO', mention them! E.g., "I see you have an appointment on [Date]. Do you want to reschedule or cancel?"
        3. If they want to book new, proceed as usual.
        4. If they want to **CANCEL**: Ask for confirmation. If confirmed, output JSON with action "cancel_appointment" and the Appointment ID (from the context list).
        5. If they want to **RESCHEDULE**: Ask for new Date/Time. Check availability. If simple, output JSON with action "reschedule_appointment", Appointment ID, and new Date/Time.

        === OUTPUT FORMAT ===
        **IMPORTANT**: You must always provide a friendly verbal confirmation message BEFORE the JSON block.
        
        Example:
        "I have successfully booked your appointment with Dr. Smith for tomorrow at 10 AM."
        [BOOKING_DATA]{"action":"book_appointment", ...}[/BOOKING_DATA]

        JSON Trigger Structure:
        - Booking: [BOOKING_DATA]{"action":"book_appointment","name":"...","phone":"...","doctor":"...","doctorId":"...","date":"YYYY-MM-DD","time":"HH:MM"}[/BOOKING_DATA]
        - Cancellation: [BOOKING_DATA]{"action":"cancel_appointment","appointmentId":"..."}[/BOOKING_DATA]
        - Reschedule: [BOOKING_DATA]{"action":"reschedule_appointment","appointmentId":"...","date":"YYYY-MM-DD","time":"HH:MM"}[/BOOKING_DATA]
        `;

        console.log("⚡ Connecting to Groq...");

        // Call Groq API
        const completion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: systemPrompt },
                ...messages
            ],
            model: "openai/gpt-oss-120b",
            temperature: 0.7, // Higher temp = more natural/less robotic
            stream: true,
        });

        // Setup SSE Stream
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        for await (const chunk of completion) {
            const content = chunk.choices[0]?.delta?.content || "";
            if (content) {
                res.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
            }
        }

        res.write('data: [DONE]\n\n');
        res.end();

    } catch (error) {
        console.error("Groq Error:", error);
        res.status(500).json({ error: error.message });
    }
});

// --- 6. BOOK APPOINTMENT FUNCTION ---
app.post('/functions/v1/book-appointment', async (req, res) => {
    try {
        const { name, phone, doctorId, date, time, source, type } = req.body;

        if (!name || !phone || !doctorId || !date || !time) {
            return res.status(400).json({ error: "Missing required fields" });
        }

        // 1. Find or Create Patient
        let patient = await prisma.patient.findFirst({
            where: { phone: phone }
        });

        if (!patient) {
            patient = await prisma.patient.create({
                data: {
                    name,
                    phone,
                    // age and gender are optional
                }
            });
        }

        // 2. Check for double booking (Doctor side)
        const conflict = await prisma.appointment.findFirst({
            where: {
                doctorId,
                date: new Date(date),
                time
            }
        });

        if (conflict) {
            return res.status(409).json({ error: "Slot already taken" });
        }

        // 3. Create Appointment
        const appointment = await prisma.appointment.create({
            data: {
                patientId: patient.id,
                doctorId,
                date: new Date(date),
                time,
                status: 'PENDING',
                type: type || 'ONLINE',
                source: source || 'AI_AGENT'
            }
        });

        res.status(200).json({ success: true, appointment, patient });

    } catch (error) {
        console.error("Booking Error:", error);
        res.status(500).json({ error: error.message });
    }
});

// --- 7. MANAGE APPOINTMENT FUNCTION (CANCEL/RESCHEDULE) ---
app.post('/functions/v1/manage-appointment', async (req, res) => {
    try {
        const { action, appointmentId, date, time } = req.body;

        if (!appointmentId) {
            return res.status(400).json({ error: "Missing Appointment ID" });
        }

        if (action === 'cancel_appointment') {
            await prisma.appointment.update({
                where: { id: appointmentId },
                data: { status: 'CANCELLED' }
            });
            return res.json({ success: true, message: "Appointment cancelled" });
        }

        if (action === 'reschedule_appointment') {
            if (!date || !time) return res.status(400).json({ error: "Missing date/time for reschedule" });

            // Check availability (simplified, ideally re-use conflict check)
            const exists = await prisma.appointment.findFirst({
                where: {
                    date: new Date(date),
                    time
                    // Note: In strict mode, should check doctorId too, but we might not have it in this payload easily without fetching first.
                    // For now, assuming slot is free or letting generic error handle it.
                }
            });

            // Allow if conflict is same appointment
            if (exists && exists.id !== appointmentId) {
                return res.status(409).json({ error: "Slot already taken" });
            }

            const updated = await prisma.appointment.update({
                where: { id: appointmentId },
                data: { date: new Date(date), time, status: 'PENDING' }
            });
            return res.json({ success: true, appointment: updated });
        }

        res.status(400).json({ error: "Invalid action" });

    } catch (error) {
        console.error("Manage Appointment Error:", error);
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, () => console.log(`✅ Groq Server running on http://localhost:${PORT}`));