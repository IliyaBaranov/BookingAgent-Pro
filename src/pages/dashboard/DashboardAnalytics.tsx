import { useTranslation } from 'react-i18next';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { CalendarDays, DollarSign } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { fetchBookings, fetchServices } from '@/lib/api';

const COLORS = ['hsl(199,89%,48%)', 'hsl(172,66%,50%)', 'hsl(38,92%,50%)', 'hsl(0,84%,60%)', 'hsl(270,60%,55%)', 'hsl(152,60%,45%)'];

const DashboardAnalytics = () => {
  const { t } = useTranslation();
  const { data: bookings = [], isLoading: bookingsLoading } = useQuery({
    queryKey: ['bookings'],
    queryFn: fetchBookings,
  });
  const { data: services = [], isLoading: servicesLoading } = useQuery({
    queryKey: ['services'],
    queryFn: fetchServices,
  });

  // Bookings per day
  const dayMap: Record<string, number> = {};
  bookings.forEach(b => {
    const day = new Date(b.start_at).toLocaleDateString();
    dayMap[day] = (dayMap[day] || 0) + 1;
  });
  const bookingsPerDay = Object.entries(dayMap).map(([date, count]) => ({ date, count }));

  // Top services
  const serviceCount: Record<string, number> = {};
  bookings.forEach(b => {
    const serviceName = b.services?.name ?? 'Unknown service';
    serviceCount[serviceName] = (serviceCount[serviceName] || 0) + 1;
  });
  const topServices = Object.entries(serviceCount).map(([name, value]) => ({ name, value }));

  // Revenue calc
  const totalRevenue = bookings.reduce((sum, b) => {
    const svc = services.find(s => s.id === b.service_id);
    return sum + (svc?.price || 0);
  }, 0);

  if (bookingsLoading || servicesLoading) {
    return <div className="text-muted-foreground">{t('common.loading')}</div>;
  }

  return (
    <div>
      <h2 className="mb-6 font-display text-2xl font-bold">{t('dashboard.analytics')}</h2>

      {/* Stats cards */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <CalendarDays className="text-primary" size={24} />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t('dashboard.totalBookings')}</p>
            <p className="text-2xl font-bold text-card-foreground">{bookings.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary/10">
            <DollarSign className="text-secondary" size={24} />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{t('dashboard.revenue')}</p>
            <p className="text-2xl font-bold text-card-foreground">€{totalRevenue.toLocaleString()}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Bookings per day */}
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="mb-4 font-display font-semibold text-card-foreground">{t('dashboard.bookingsPerDay')}</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={bookingsPerDay}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,20%,90%)" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" fill="hsl(199,89%,48%)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Top services */}
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="mb-4 font-display font-semibold text-card-foreground">{t('dashboard.topServices')}</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={topServices} cx="50%" cy="50%" outerRadius={100} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                {topServices.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default DashboardAnalytics;
