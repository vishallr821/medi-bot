import { Bot, MessageSquare, Phone } from 'lucide-react';
import { Language, translations } from '@/lib/translations';
import { LanguageSelector } from './LanguageSelector';

interface ChatHeaderProps {
  language: Language;
  onLanguageChange: (language: Language) => void;
}

export function ChatHeader({ language, onLanguageChange }: ChatHeaderProps) {
  const t = translations[language];

  return (
    <header className="gradient-primary px-4 py-4 text-primary-foreground shadow-elevated">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
            <Bot className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl font-display font-bold">{t.appName}</h1>
            <p className="text-sm opacity-90">{t.tagline}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-white/10 rounded-lg px-2 py-1">
            <LanguageSelector language={language} onLanguageChange={onLanguageChange} />
          </div>
        </div>
      </div>
      <div className="mt-3 flex gap-4 text-xs opacity-80">
        <a href="https://wa.me/" className="flex items-center gap-1 hover:opacity-100 transition-opacity">
          <MessageSquare className="h-3.5 w-3.5" />
          {t.whatsappNote}
        </a>
        <a href="sms:" className="flex items-center gap-1 hover:opacity-100 transition-opacity">
          <Phone className="h-3.5 w-3.5" />
          {t.smsNote}
        </a>
      </div>
    </header>
  );
}
