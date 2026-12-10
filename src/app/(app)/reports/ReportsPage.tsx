'use client';
import { useEffect, useState } from 'react';
import { Card, Btn, Input, Select, Label } from '@/components/ui';

export function ReportsPage() {
  const [clients, setClients] = useState<any[]>([]);
  const [from, setFrom] = useState(() => { const d = new Date(); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 10); });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [clientId, setClientId] = useState('');

  useEffect(() => {
    fetch('/api/clients').then((r) => r.json()).then((r) => setClients(r.clients ?? []));
  }, []);

  function downloadInternal() {
    const qs = new URLSearchParams({ from, to });
    if (clientId) qs.set('clientId', clientId);
    window.open('/api/reports/internal?' + qs.toString(), '_blank');
  }
  function downloadClient() {
    if (!clientId) { alert('Pick a client'); return; }
    const qs = new URLSearchParams({ clientId, from, to });
    window.open('/api/reports/client?' + qs.toString(), '_blank');
  }

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Reports</h1>
      <Card>
        <div className="grid md:grid-cols-3 gap-3">
          <div><Label>From</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><Label>To</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <div><Label>Client (optional for internal)</Label>
            <Select value={clientId} onChange={(e) => setClientId(e.target.value)}>
              <option value="">All clients</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Btn onClick={downloadInternal}>Download internal PDF</Btn>
          <Btn onClick={downloadClient} variant="secondary">Download client PDF</Btn>
        </div>
      </Card>
    </div>
  );
}
