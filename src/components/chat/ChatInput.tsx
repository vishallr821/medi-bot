import { useState } from 'react';
import { Send, Mic, MicOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Language, translations } from '@/lib/translations';
import { cn } from '@/lib/utils';

interface ChatInputProps {
  onSend: (message: string) => void;
  isLoading: boolean;
  language: Language;
  isListening: boolean;
  isVoiceSupported: boolean;
  onStartVoice: () => void;
  onStopVoice: () => void;
}

export function ChatInput({
  onSend,
  isLoading,
  language,
  isListening,
  isVoiceSupported,
  onStartVoice,
  onStopVoice,
}: ChatInputProps) {
  const [input, setInput] = useState('');
  const t = translations[language];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isLoading) {
      onSend(input);
      setInput('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-4 border-t border-border bg-card">
      <div className="flex gap-2 items-center">
        {isVoiceSupported && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={isListening ? onStopVoice : onStartVoice}
            className={cn(
              'shrink-0 transition-all duration-300',
              isListening && 'bg-destructive text-destructive-foreground border-destructive voice-pulse'
            )}
            title={isListening ? t.stopVoice : t.startVoice}
          >
            {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </Button>
        )}
        <div className="relative flex-1">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isListening ? t.listening : t.placeholder}
            disabled={isLoading || isListening}
            className="w-full px-4 py-3 rounded-full border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all"
          />
        </div>
        <Button
          type="submit"
          size="icon"
          disabled={!input.trim() || isLoading}
          className="shrink-0 h-12 w-12 rounded-full gradient-primary hover:opacity-90 transition-opacity"
        >
          <Send className="h-5 w-5" />
        </Button>
      </div>
    </form>
  );
}
