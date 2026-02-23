import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Language } from '@/lib/translations';
import { toast } from '@/hooks/use-toast';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export function useChat(language: Language, sessionId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);


  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || isLoading) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: content.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const chatHistory = messages.map(m => ({
        role: m.role,
        content: m.content,
      }));

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/medical-chat`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            messages: [...chatHistory, { role: 'user', content: content.trim() }],
            language,
          }),
        }
      );

      if (!response.ok) {
        if (response.status === 429) {
          toast({
            title: "Rate Limited",
            description: "Too many requests. Please wait a moment.",
            variant: "destructive",
          });
          throw new Error("Rate limited");
        }
        throw new Error(`HTTP error: ${response.status}`);
      }

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantContent = '';
      let textBuffer = '';

      const assistantId = crypto.randomUUID();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf('\n')) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);

          if (line.endsWith('\r')) line = line.slice(0, -1);
          if (line.startsWith(':') || line.trim() === '') continue;
          if (!line.startsWith('data: ')) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === '[DONE]') break;

          try {
            const parsed = JSON.parse(jsonStr);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              assistantContent += delta;
              setMessages(prev => {
                const last = prev[prev.length - 1];
                if (last?.role === 'assistant' && last.id === assistantId) {
                  return prev.map((m, i) =>
                    i === prev.length - 1 ? { ...m, content: assistantContent } : m
                  );
                }
                return [
                  ...prev,
                  {
                    id: assistantId,
                    role: 'assistant',
                    content: assistantContent,
                    timestamp: new Date(),
                  },
                ];
              });
            }
          } catch {
            textBuffer = line + '\n' + textBuffer;
            break;
          }
        }
      }

      // Check for booking data in the response
      const bookingMatch = assistantContent.match(/\[BOOKING_DATA\](.*?)\[\/BOOKING_DATA\]/s);
      if (bookingMatch) {
        try {
          const bookingData = JSON.parse(bookingMatch[1]);
          // Clean the booking data from the displayed message
          const cleanContent = assistantContent.replace(/\[BOOKING_DATA\].*?\[\/BOOKING_DATA\]/s, '').trim();
          setMessages(prev =>
            prev.map((m, i) =>
              i === prev.length - 1 ? { ...m, content: cleanContent } : m
            )
          );

          if (bookingData.action === 'book_appointment') {
            // Call the new backend booking endpoint
            const bookingResponse = await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/book-appointment`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  name: bookingData.name,
                  phone: bookingData.phone,
                  doctorId: bookingData.doctorId,
                  date: bookingData.date,
                  time: bookingData.time,
                  type: 'CONSULTATION',
                  source: 'AI_AGENT'
                }),
              }
            );

            if (!bookingResponse.ok) {
              const errorData = await bookingResponse.json();
              throw new Error(errorData.error || "Booking failed");
            }

            toast({
              title: "Appointment Booked",
              description: `Your appointment with ${bookingData.doctor} on ${bookingData.date} at ${bookingData.time} has been scheduled.`,
            });
          } else if (bookingData.action === 'cancel_appointment' || bookingData.action === 'reschedule_appointment') {
            const response = await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/manage-appointment`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bookingData)
              }
            );

            if (!response.ok) {
              const errorData = await response.json();
              throw new Error(errorData.error || "Action failed");
            }
            const result = await response.json();

            toast({
              title: bookingData.action === 'cancel_appointment' ? "Appointment Cancelled" : "Appointment Rescheduled",
              description: result.message || "Your request has been processed successfully.",
            });
          }
        } catch (e) {
          console.error('Failed to parse/save booking:', e);
          toast({
            title: "Booking Error",
            description: "Failed to save appointment. Please try again.",
            variant: "destructive",
          });
        }
      }

      // Save messages to database (legacy/history table)
      await supabase.from('chat_messages').insert([
        { session_id: sessionId, role: 'user', content: content.trim(), language },
        { session_id: sessionId, role: 'assistant', content: assistantContent.replace(/\[BOOKING_DATA\].*?\[\/BOOKING_DATA\]/s, '').trim(), language },
      ]);

    } catch (error) {
      console.error('Chat error:', error);
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [messages, isLoading, language, sessionId]);

  return { messages, isLoading, sendMessage, setMessages };
}
