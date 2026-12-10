'use client';
import { useEffect, useState } from 'react';
import { Card, Btn, Select, Badge, Toast } from '@/components/ui';

export function AlertsPage({ canAck }: { canAck: boolean }) {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [toast, setToast] = useState<{ msg: string; kind: 'info' | 'error' } | null>(null);

  async function load() {
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (type) qs.set('type', type);
    const r = await fetch('/api/alerts?' + qs.toString()).then((x) => x.json());
    setAlerts(r.alerts ?? []);
  }
  useEffect(() => { load(); }, [status, type]);

  async function ack(id: string) {
    const r = await fetch(`/api/alerts/${id}/ack`, { method: 'POST' });
    if (r.ok) load(); else setToast({ msg: 'Failed', kind: 'error' });
  }

  return (
    <div className="max-w-5xl space-y-4">
      <h1 className="text-2xl font-semibold">Alerts</h1>
      <Card>
        <div className="flex gap-2">
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="max-w-[200px]">
            <option value="">All statuses</option><option>OPEN</option><option>ACKNOWLEDGED</option><option>RESOLVED</option>
          </Select>
          <Select value={type} onChange={(e) => setType(e.target.value)} className="max-w-[200px]">
            <option value="">All types</option><option>LOW_BATTERY</option><option>REFILL_SOON</option>
          </Select>
        </div>
      </Card>
      <Card>
        <table className="w-full text-sm">
          <thead><tr className="text-left border-b"><th className="py-2">Type</th><th>Client / Site</th><th>Dispenser</th><th>Value</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {alerts.map((a) => (
              <tr key={a.id} className="border-b last:border-0">
                <td className="py-2">{a.type}</td>
                <td>{a.site.client.name} / {a.site.name}</td>
                <td>{a.installation.dispenserModel.name}</td>
                <td>{a.value}</td>
                <td><Badge color={a.status === 'OPEN' ? 'amber' : a.status === 'RESOLVED' ? 'green' : 'slate'}>{a.status}</Badge></td>
                <td>{canAck && a.status === 'OPEN' && <Btn variant="secondary" onClick={() => ack(a.id)}>Ack</Btn>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {toast && <Toast message={toast.msg} kind={toast.kind} onClose={() => setToast(null)} />}
    </div>
  );
}
