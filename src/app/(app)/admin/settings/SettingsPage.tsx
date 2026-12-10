'use client';
import { useEffect, useState } from 'react';
import { Card, Btn, Input, Label, Toast } from '@/components/ui';

export function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ msg: string; kind: 'info' | 'error' } | null>(null);

  useEffect(() => {
    fetch('/api/settings').then((r) => r.json()).then((r) => {
      const m: Record<string, string> = {};
      for (const x of r.settings ?? []) m[x.key] = x.value;
      setSettings(m);
    });
  }, []);

  async function save() {
    const r = await fetch('/api/settings/bulk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ settings }) });
    if (!r.ok) { setToast({ msg: 'Failed', kind: 'error' }); return; }
    setToast({ msg: 'Saved', kind: 'info' });
  }

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <Card>
        {[
          ['battery_alert_below_bars', 'Battery alert: below (bars)'],
          ['days_alert_at_or_below', 'Refill alert: at or below (days)'],
          ['gps_max_distance_m', 'GPS max distance (m)'],
          ['email_notifications', 'Email notifications (true/false)'],
          ['whatsapp_notifications', 'WhatsApp notifications (true/false)'],
        ].map(([key, label]) => (
          <div key={key} className="mb-3">
            <Label>{label}</Label>
            <Input value={settings[key] ?? ''} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />
          </div>
        ))}
        <Btn onClick={save}>Save</Btn>
      </Card>
      {toast && <Toast message={toast.msg} kind={toast.kind} onClose={() => setToast(null)} />}
    </div>
  );
}
