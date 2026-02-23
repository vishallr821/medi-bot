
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
