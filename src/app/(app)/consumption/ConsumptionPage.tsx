'use client';
import { useEffect, useState } from 'react';
import { Card, Btn, Input, Select, PageHeader, Skeleton, EmptyState } from '@/components/ui';
import { Package, Download } from 'lucide-react';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function ConsumptionPage() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [clientId, setClientId] = useState('');
  const [clients, setClients] = useState<any[]>([]);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetch('/api/clients').then((r) => r.json()).then((r) => setClients(r.clients ?? [])); }, []);
  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams({ year: String(year) });
    if (clientId) qs.set('clientId', clientId);
    fetch('/api/consumption/data?' + qs.toString()).then((r) => r.json()).then((d) => { setData(d); setLoading(false); });
  }, [year, clientId]);

  function download() {
    const qs = new URLSearchParams({ year: String(year) });
    if (clientId) qs.set('clientId', clientId);
    window.open('/api/consumption/export?' + qs.toString(), '_blank');
  }

  const rows = data?.rows ?? [];
  const totals = data?.totals ?? [];
  const grand = totals.reduce((a: number, b: number) => a + b, 0);

  return (
    <div className="space-y-4">
      <PageHeader title="Consumption" description="Replacements from approved inspections" icon={Package} action={<Btn onClick={download} icon={Download}>Export to Excel</Btn>} />
      <Card>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          <Input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} placeholder="Year" />
          <Select value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">All clients</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
      </Card>

      <Card padded={false}>
        {loading ? <div className="p-4 space-y-2"><Skeleton className="h-8" /><Skeleton className="h-8" /><Skeleton className="h-8" /></div>
          : rows.length === 0 ? <EmptyState icon={Package} title="No consumption recorded" description="Replacements from approved inspections will appear here." />
          : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 sticky top-0">
                  <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500">
                    <th className="py-2 px-3 sticky left-0 bg-slate-50 z-10">Consumable</th>
                    {MONTHS.map((m) => <th key={m} className="py-2 px-2 text-right">{m}</th>)}
                    <th className="py-2 px-3 text-right bg-brand-50">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r: any) => (
                    <tr key={r.id} className="border-t border-slate-100">
                      <td className="py-2 px-3 font-medium sticky left-0 bg-white">{r.name}</td>
                      {r.months.map((v: number, i: number) => <td key={i} className={`py-2 px-2 text-right tabular-nums ${v > 0 ? 'text-slate-900 font-medium' : 'text-slate-300'}`}>{v || '·'}</td>)}
                      <td className="py-2 px-3 text-right tabular-nums font-semibold bg-brand-50">{r.total}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold">
                    <td className="py-2 px-3 sticky left-0 bg-slate-50">TOTAL</td>
                    {totals.map((v: number, i: number) => <td key={i} className="py-2 px-2 text-right tabular-nums">{v || '·'}</td>)}
                    <td className="py-2 px-3 text-right bg-brand-100 tabular-nums">{grand}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
      </Card>
    </div>
  );
}
