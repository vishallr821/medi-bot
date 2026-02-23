import { useState, useEffect, useRef } from 'react';
import { useChat, Message } from '@/hooks/useChat';
import { useVoiceRecognition } from '@/hooks/useVoiceRecognition';
import { Language, translations } from '@/lib/translations';
import { ChatHeader } from './chat/ChatHeader';
import { ChatMessage } from './chat/ChatMessage';
import { TypingIndicator } from './chat/TypingIndicator';
import { ChatInput } from './chat/ChatInput';
import { QuickActions } from './chat/QuickActions';
import { ScrollArea } from '@/components/ui/scroll-area';

export function MedicalChatbot() {
  const [language, setLanguage] = useState<Language>('en');
  const [sessionId] = useState(() => crypto.randomUUID());
  const scrollAnchorRef = useRef<HTMLDivElement>(null);

  const { messages, isLoading, sendMessage, setMessages } = useChat(language, sessionId);

  const handleVoiceResult = (text: string) => {
    sendMessage(text);
  };

  const {
    isListening,
    isSupported: isVoiceSupported,
    startListening,
    stopListening,
  } = useVoiceRecognition(language, handleVoiceResult);

  const t = translations[language];

  // Add welcome message when language changes
  useEffect(() => {
    const welcomeMessage: Message = {
      id: 'welcome',
      role: 'assistant',
      content: t.welcome,
      timestamp: new Date(),
    };
    setMessages([welcomeMessage]);
  }, [language, setMessages, t.welcome]);

  // Auto-scroll to bottom using anchor
  useEffect(() => {
    if (scrollAnchorRef.current) {
      scrollAnchorRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  const handleQuickAction = (message: string) => {
    sendMessage(message);
  };

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto bg-background shadow-elevated">
      <ChatHeader language={language} onLanguageChange={setLanguage} />

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {messages.map((message) => (
            <ChatMessage key={message.id} message={message} />
          ))}
          {isLoading && messages[messages.length - 1]?.role === 'user' && (
            <TypingIndicator />
          )}
          <div ref={scrollAnchorRef} className="h-0" />
        </div>
      </ScrollArea>

      {messages.length <= 1 && (
        <QuickActions language={language} onAction={handleQuickAction} />
      )}

      <ChatInput
        onSend={sendMessage}
        isLoading={isLoading}
        language={language}
        isListening={isListening}
        isVoiceSupported={isVoiceSupported}
        onStartVoice={startListening}
        onStopVoice={stopListening}
      />

      <footer className="px-4 py-2 text-center text-xs text-muted-foreground border-t border-border">
        {t.poweredBy}
      </footer>
    </div>
  );
}
