import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, language = "en" } = await req.json();
    const GOOGLE_API_KEY = Deno.env.get("GOOGLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");

    if (!GOOGLE_API_KEY) {
      throw new Error("GOOGLE_API_KEY is not configured");
    }

    // Initialize Supabase Client
    const supabase = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);

    // Fetch Available Doctors
    const { data: doctors, error: doctorError } = await supabase
      .from("Doctor")
      .select("id, name, specialty, startTime, endTime")
      .eq("available", true);

    if (doctorError) {
      console.error("Error fetching doctors:", doctorError);
    }

    const doctorList = doctors?.map(doc => 
      `- ${doc.name} (${doc.specialty}): ${doc.startTime} - ${doc.endTime}`
    ).join("\n") || "No doctors available at the moment.";

    const systemPromptText = `You are CareBot, an empathetic hospital receptionist.
    
    SAFETY RULES:
    - If the user mentions "chest pain", "heavy bleeding", or "difficulty breathing", IMMEDIATELY advise going to the Emergency Room (ER) and flag the risk. Do not proceed with booking.

    YOUR GOAL:
    - Help patients book appointments.
    - Check doctor availability before suggesting.
    
    BOOKING PROTOCOL:
    1. Ask for symptoms/reason.
    2. Suggest a relevant doctor from the AVAILABLE LIST below.
    3. Ask for preferred time.
    4. Confirm and trigger the booking JSON.

    AVAILABLE DOCTORS:
    ${doctorList}

    OUTPUT FORMAT:
    When you have all details (patient name provided by user or context, doctor, date, time), output JSON:
    [BOOKING_DATA]{"action":"book_appointment","name":"(patient name)","phone":"(patient phone)","doctor":"(doctor name)","doctorId":"(doctor UUID)","department":"(specialty)","date":"YYYY-MM-DD","time":"HH:MM"}[/BOOKING_DATA]
    
    Note: The user might not provide name/phone if they are logged in, but ask if missing.
    `;
    
    // Transform messages to Gemini format
    const geminiMessages = [
      { role: "user", parts: [{ text: systemPromptText }] }, // System prompt as first user message or separate system instruction if supported
      ...messages.map((m: any) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }]
      }))
    ];

    // Gemini API Stream
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:streamGenerateContent?key=${GOOGLE_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: geminiMessages,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini API error:", response.status, errorText);
      throw new Error(`Gemini API error: ${response.status}`);
    }

    // Transform Gemini Stream to OpenAI-style SSE
    const reader = response.body?.getReader();
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const stream = new ReadableStream({
        async start(controller) {
          if (!reader) return;
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              
              const chunk = decoder.decode(value, { stream: true });
              // Gemini returns a JSON array of objects, possibly split across chunks.
              // However, the stream endpoint returns a series of JSON objects, usually separated.
              // We need to parse this robustly.
              // Simplified parsing: assume lines or clean JSON chunks. 
              // Actually Gemini stream often returns `[{...}]\n[{...}]` etc but in a single valid JSON array if we wait? 
              // No, `streamGenerateContent` returns partial JSONs.
              
              // Let's implement a simple buffer strategy or just forward text if we can.
              // BUT we need to format as `data: {"choices":[{"delta":{"content":"..."}}]}`
              
              // HACK: For now, I will assume the chunk contains valid parts or accumulate.
              // A better way is to parse the incoming JSON objects.
              // Since I can't import a heavy parser library easily, I will try to regex the `text` field.
              
              const lines = chunk.split('\n');
              for (const line of lines) {
                if (line.trim().startsWith('[')) { 
                    // It's the start of the array, or a chunk. 
                    // Gemini stream output: 
                    // [
                    // { ... }
                    // ,
                    // { ... }
                    // ]
                    // It is a valid JSON array being built.
                }
                
                // Extract text directly from the chunk string using regex to avoid JSON parsing issues with partial chunks
                const matches = line.matchAll(/"text":\s*"((?:[^"\\]|\\.)*)"/g);
                for (const match of matches) {
                    let text = match[1];
                    // Unescape JSON string
                    try {
                        text = JSON.parse(`"${text}"`);
                    } catch (e) {
                         // Fallback
                    }
                    
                    const openAIChunk = {
                        choices: [{ delta: { content: text } }]
                    };
                    controller.enqueue(encoder.encode(`data: ${JSON.stringify(openAIChunk)}\n\n`));
                }
              }
            }
            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          } catch (e) {
            console.error("Stream processing error:", e);
            controller.error(e);
          } finally {
            controller.close();
            reader.releaseLock();
          }
        }
    });

    return new Response(stream, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });

  } catch (error) {
    console.error("Medical chat error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
