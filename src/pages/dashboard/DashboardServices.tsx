import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createService, deleteService, fetchServices, updateService } from '@/lib/api';
import type { Service } from '@/lib/types';

const DashboardServices = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: services = [], isLoading } = useQuery({
    queryKey: ['services'],
    queryFn: fetchServices,
  });
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const emptyService: Service = { id: '', name: '', price: 0, duration_minutes: 30, created_at: '' };

  const invalidateServices = () => queryClient.invalidateQueries({ queryKey: ['services'] });

  const saveMutation = useMutation({
    mutationFn: async (service: Service) => {
      const payload = {
        name: service.name,
        price: service.price,
        duration_minutes: service.duration_minutes,
      };
      return service.id ? updateService(service.id, payload) : createService(payload);
    },
    onSuccess: async () => {
      await invalidateServices();
      setDialogOpen(false);
      toast({ title: t('common.success') });
    },
    onError: () => {
      toast({ title: t('common.error'), variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteService,
    onSuccess: async () => {
      await invalidateServices();
      setDeleteId(null);
      toast({ title: t('common.success') });
    },
    onError: () => {
      toast({ title: t('common.error'), variant: 'destructive' });
    },
  });

  const openAdd = () => { setEditingService({ ...emptyService, id: '' }); setDialogOpen(true); };
  const openEdit = (s: Service) => { setEditingService({ ...s }); setDialogOpen(true); };

  const handleSave = () => {
    if (!editingService) return;
    saveMutation.mutate(editingService);
  };

  const handleDelete = () => {
    if (!deleteId) return;
    deleteMutation.mutate(deleteId);
  };

  if (isLoading) {
    return <div className="text-muted-foreground">{t('common.loading')}</div>;
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold">{t('dashboard.services')}</h2>
        <Button onClick={openAdd}><Plus size={16} className="mr-1" /> {t('dashboard.addService')}</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {services.map(service => (
          <div key={service.id} className="rounded-xl border border-border bg-card p-5">
            <h3 className="font-display font-semibold text-card-foreground">{service.name}</h3>
            <div className="mt-3 flex items-center gap-3 text-sm text-muted-foreground">
              <span>€{service.price}</span>
              <span>{service.duration_minutes} min</span>
            </div>
            <div className="mt-4 flex gap-2">
              <Button size="sm" variant="outline" onClick={() => openEdit(service)}><Pencil size={14} /></Button>
              <Button size="sm" variant="outline" onClick={() => setDeleteId(service.id)} className="text-destructive hover:text-destructive"><Trash2 size={14} /></Button>
            </div>
          </div>
        ))}
      </div>

      {/* Edit/Add Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingService?.id && services.find(s => s.id === editingService.id) ? t('dashboard.editService') : t('dashboard.addService')}</DialogTitle>
          </DialogHeader>
          {editingService && (
            <div className="space-y-4">
              <div>
                <Label>{t('dashboard.serviceName')}</Label>
                <Input value={editingService.name} onChange={e => setEditingService({ ...editingService, name: e.target.value })} className="mt-1" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>{t('dashboard.servicePrice')}</Label>
                  <Input type="number" value={editingService.price} onChange={e => setEditingService({ ...editingService, price: Number(e.target.value) })} className="mt-1" />
                </div>
                <div>
                  <Label>{t('dashboard.serviceDuration')}</Label>
                  <Input type="number" value={editingService.duration_minutes} onChange={e => setEditingService({ ...editingService, duration_minutes: Number(e.target.value) })} className="mt-1" />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>{t('dashboard.cancel')}</Button>
            <Button onClick={handleSave} disabled={saveMutation.isPending}>{t('dashboard.save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('dashboard.deleteService')}</AlertDialogTitle>
            <AlertDialogDescription>{t('dashboard.confirmDelete')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('dashboard.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>{t('dashboard.deleteService')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default DashboardServices;
