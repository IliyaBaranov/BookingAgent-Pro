import { useTranslation } from 'react-i18next';

const LanguageSwitcher = () => {
  const { i18n } = useTranslation();
  const currentLang = i18n.language;

  const toggle = (lang: string) => {
    i18n.changeLanguage(lang);
    localStorage.setItem('language', lang);
  };

  return (
    <div className="flex items-center gap-1 rounded-lg border border-border bg-muted p-0.5">
      <button
        onClick={() => toggle('en')}
        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
          currentLang === 'en'
            ? 'bg-card text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        EN
      </button>
      <button
        onClick={() => toggle('et')}
        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
          currentLang === 'et'
            ? 'bg-card text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        ET
      </button>
    </div>
  );
};

export default LanguageSwitcher;
