import { Calendar, ClipboardList, HeartPulse, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Language, translations } from '@/lib/translations';

interface QuickActionsProps {
  language: Language;
  onAction: (action: string) => void;
}

export function QuickActions({ language, onAction }: QuickActionsProps) {
  const t = translations[language];

  const actions = [
    {
      id: 'book',
      label: t.bookAppointment,
      icon: Calendar,
      message: language === 'en' 
        ? "I would like to book an appointment" 
        : language === 'hi' 
        ? "मैं अपॉइंटमेंट बुक करना चाहता हूं" 
        : "நான் சந்திப்பு முன்பதிவு செய்ய விரும்புகிறேன்",
    },
    {
      id: 'check',
      label: t.checkAppointments,
      icon: ClipboardList,
      message: language === 'en' 
        ? "I want to check my appointments" 
        : language === 'hi' 
        ? "मैं अपनी अपॉइंटमेंट जांचना चाहता हूं" 
        : "என் சந்திப்புகளை சரிபார்க்க விரும்புகிறேன்",
    },
    {
      id: 'discharge',
      label: t.dischargeCare,
      icon: HeartPulse,
      message: language === 'en' 
        ? "I need post-discharge care instructions" 
        : language === 'hi' 
        ? "मुझे डिस्चार्ज के बाद देखभाल निर्देश चाहिए" 
        : "வெளியேற்றத்திற்குப் பின் பராமரிப்பு வழிமுறைகள் தேவை",
    },
  ];

  return (
    <div className="p-4 space-y-3">
      <p className="text-sm font-medium text-muted-foreground">{t.quickActions}</p>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <Button
            key={action.id}
            variant="outline"
            size="sm"
            onClick={() => onAction(action.message)}
            className="gap-2 rounded-full hover:bg-primary/10 hover:text-primary hover:border-primary transition-colors"
          >
            <action.icon className="h-4 w-4" />
            {action.label}
          </Button>
        ))}
      </div>
      <Button
        variant="destructive"
        size="sm"
        onClick={() => window.open('tel:108')}
        className="gap-2 rounded-full w-full sm:w-auto"
      >
        <AlertTriangle className="h-4 w-4" />
        {t.emergency}
      </Button>
    </div>
  );
}
