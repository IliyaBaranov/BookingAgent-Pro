import { useTranslation } from 'react-i18next';

const Footer = () => {
  const { t } = useTranslation();
  const studentName =
    import.meta.env.VITE_STUDENT_NAME ||
    document.querySelector('meta[name="student-name"]')?.getAttribute('content') ||
    'Unknown student';
  const teamSlug =
    import.meta.env.VITE_TEAM_SLUG ||
    document.querySelector('meta[name="team-slug"]')?.getAttribute('content') ||
    'Unknown team';

  return (
    <footer className="border-t border-border bg-card py-6">
      <div className="container mx-auto px-4 text-center">
        <p className="text-sm text-muted-foreground">
          {t('footer.text', { studentName, teamSlug })}
        </p>
      </div>
    </footer>
  );
};

export default Footer;
