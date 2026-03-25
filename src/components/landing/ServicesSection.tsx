import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Clock, DollarSign } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { fetchServices } from '@/lib/api';
import type { Service } from '@/lib/types';

interface ServicesSectionProps {
  onBookService: (service: Service) => void;
}

const ServicesSection = ({ onBookService }: ServicesSectionProps) => {
  const { t } = useTranslation();
  const { data: services = [], isLoading } = useQuery({
    queryKey: ['services'],
    queryFn: fetchServices,
  });

  if (isLoading) {
    return (
      <section id="services" className="py-20">
        <div className="container mx-auto px-4 text-center">
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </section>
    );
  }

  if (!services.length) {
    return (
      <section id="services" className="py-20">
        <div className="container mx-auto px-4 text-center">
          <p className="text-muted-foreground">{t('services.empty')}</p>
        </div>
      </section>
    );
  }

  return (
    <section id="services" className="py-20 bg-background">
      <div className="container mx-auto px-4">
        <div className="mb-12 text-center">
          <h2 className="font-display text-3xl font-bold text-foreground md:text-4xl">{t('services.title')}</h2>
          <p className="mt-3 text-muted-foreground">{t('services.subtitle')}</p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service: Service, index: number) => (
            <motion.div
              key={service.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className="group rounded-xl border border-border bg-card p-6 shadow-sm transition-all hover:shadow-md hover:border-primary/30"
            >
              <h3 className="font-display text-lg font-semibold text-card-foreground">
                {service.name}
              </h3>
              <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <DollarSign size={14} /> €{service.price}
                </span>
                <span className="flex items-center gap-1">
                  <Clock size={14} /> {t('services.duration', { minutes: service.duration_minutes })}
                </span>
              </div>
              <Button size="sm" className="mt-4 w-full" variant="outline" onClick={() => onBookService(service)}>
                {t('services.bookNow')}
              </Button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ServicesSection;
