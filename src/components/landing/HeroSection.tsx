import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { MessageCircle, ArrowRight } from 'lucide-react';

interface HeroSectionProps {
  onOpenChat: () => void;
}

const HeroSection = ({ onOpenChat }: HeroSectionProps) => {
  const { t } = useTranslation();

  return (
    <section className="relative overflow-hidden hero-bg py-24 md:py-36">
      {/* Decorative blobs */}
      <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="absolute -left-20 bottom-0 h-72 w-72 rounded-full bg-secondary/10 blur-3xl" />

      <div className="container relative mx-auto px-4 text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-primary-foreground md:text-6xl lg:text-7xl">
            {t('hero.title')}{' '}
            <span className="gradient-text">{t('hero.subtitle')}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-primary-foreground/70">
            {t('hero.description')}
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button size="lg" variant="hero" asChild>
              <a href="#services">
                {t('hero.cta')} <ArrowRight className="ml-1" size={18} />
              </a>
            </Button>
            <Button size="lg" variant="hero-outline" onClick={onOpenChat}>
              <MessageCircle size={18} className="mr-1" /> {t('hero.chatCta')}
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
