import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAgentSettings, updateAgentSettings } from '@/lib/api';
import type { AgentSettings } from '@/lib/types';

const DashboardSettings = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: loadedSettings, isLoading } = useQuery({
    queryKey: ['agent-settings'],
    queryFn: fetchAgentSettings,
  });
  const [settings, setSettings] = useState<AgentSettings | null>(null);

  useEffect(() => {
    if (loadedSettings) {
      setSettings(loadedSettings);
    }
  }, [loadedSettings]);

  const saveMutation = useMutation({
    mutationFn: async (nextSettings: AgentSettings) =>
      updateAgentSettings(nextSettings.id, {
        system_prompt: nextSettings.system_prompt,
        mode: nextSettings.mode,
        business_info: nextSettings.business_info,
        opening_hours: nextSettings.opening_hours,
      }),
    onSuccess: async (nextSettings) => {
      setSettings(nextSettings);
      await queryClient.invalidateQueries({ queryKey: ['agent-settings'] });
      toast({ title: t('dashboard.settingsSaved') });
    },
    onError: () => {
      toast({ title: t('common.error'), variant: 'destructive' });
    },
  });

  const handleSave = () => {
    if (!settings) return;
    saveMutation.mutate(settings);
  };

  if (isLoading || !settings) {
    return <div className="text-muted-foreground">{t('common.loading')}</div>;
  }

  return (
    <div className="max-w-2xl">
      <h2 className="mb-6 font-display text-2xl font-bold">{t('dashboard.settings')}</h2>

      <div className="space-y-6 rounded-xl border border-border bg-card p-6">
        <div>
          <Label className="text-base font-semibold">{t('dashboard.systemPrompt')}</Label>
          <Textarea
            value={settings.system_prompt}
            onChange={e => setSettings({ ...settings, system_prompt: e.target.value })}
            rows={5}
            className="mt-2"
          />
        </div>

        <div>
          <Label className="text-base font-semibold">Business Info</Label>
          <Textarea
            value={settings.business_info}
            onChange={e => setSettings({ ...settings, business_info: e.target.value })}
            rows={4}
            className="mt-2"
          />
        </div>

        <div>
          <Label className="text-base font-semibold">{t('dashboard.chatMode')}</Label>
          <div className="mt-3 space-y-3">
            <div className="flex items-center justify-between rounded-lg border border-border p-4">
              <div>
                <p className="font-medium text-foreground">{t('dashboard.infoOnly')}</p>
                <p className="text-xs text-muted-foreground">Answer questions only, no booking</p>
              </div>
              <Switch
                checked={settings.mode === 'information_only'}
                onCheckedChange={(checked) => setSettings({ ...settings, mode: checked ? 'information_only' : 'full_booking' })}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border p-4">
              <div>
                <p className="font-medium text-foreground">{t('dashboard.fullBooking')}</p>
                <p className="text-xs text-muted-foreground">Allow AI to create bookings</p>
              </div>
              <Switch
                checked={settings.mode === 'full_booking'}
                onCheckedChange={(checked) => setSettings({ ...settings, mode: checked ? 'full_booking' : 'information_only' })}
              />
            </div>
          </div>
        </div>

        <Button onClick={handleSave} disabled={saveMutation.isPending}>{t('dashboard.save')}</Button>
      </div>
    </div>
  );
};

export default DashboardSettings;
