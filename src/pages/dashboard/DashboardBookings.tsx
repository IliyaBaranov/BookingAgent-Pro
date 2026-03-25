import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { useQuery } from '@tanstack/react-query';
import { fetchBookings } from '@/lib/api';

const DashboardBookings = () => {
  const { t } = useTranslation();
  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['bookings'],
    queryFn: fetchBookings,
  });

  const statusVariant = (status: string) => {
    switch (status) {
      case 'confirmed': return 'default';
      case 'pending': return 'secondary';
      case 'cancelled': return 'destructive';
      default: return 'outline';
    }
  };

  if (isLoading) {
    return <div className="text-muted-foreground">{t('common.loading')}</div>;
  }

  if (!bookings.length) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <p className="text-muted-foreground">{t('dashboard.noBookings')}</p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="mb-6 font-display text-2xl font-bold">{t('dashboard.bookings')}</h2>
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('dashboard.customer')}</TableHead>
              <TableHead>{t('dashboard.service')}</TableHead>
              <TableHead>{t('dashboard.dateTime')}</TableHead>
              <TableHead>{t('dashboard.status')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bookings.map(booking => (
              <TableRow key={booking.id}>
                <TableCell>
                  <div>
                    <p className="font-medium text-foreground">{booking.customer_name}</p>
                    <p className="text-xs text-muted-foreground">{booking.customer_email}</p>
                  </div>
                </TableCell>
                <TableCell className="text-foreground">{booking.services?.name ?? 'Unknown service'}</TableCell>
                <TableCell className="text-foreground">
                  {new Date(booking.start_at).toLocaleDateString()} {new Date(booking.start_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </TableCell>
                <TableCell>
                  <Badge variant={statusVariant(booking.status) as any}>{booking.status}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default DashboardBookings;
