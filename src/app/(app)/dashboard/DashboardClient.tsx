'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, Badge, PageHeader, Skeleton, EmptyState } from '@/components/ui';
import { LayoutDashboard, Calendar, ClipboardCheck, AlertTriangle, TrendingUp, Package } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid } from 'recharts';

export function DashboardClient({ role, name }: { role: string; name: string }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ clientId: '', siteId: '', inspectorId: '', from: '', to: '' });
  const [clients, setClients] = useState<any[]>([]);
  const [sites, setSites] = useState<any[]>([]);
  const [inspectors, setInspectors] = useState<any[]>([]);

  const canSeeAll = ['ADMIN', 'CEO', 'SUPERVISOR'].includes(role);

  useEffect(() => {
    if (!canSeeAll) return;
    fetch('/api/clients').then((r) => r.json()).then((r) => setClients(r.clients ?? []));
    fetch('/api/users').then((r) => r.json()).then((r) => setInspectors((r.users ?? []).filter((u: any) => u.role === 'INSPECTOR'))).catch(() => {});
  }, [canSeeAll]);

  useEffect(() => {
    if (!canSeeAll) return;
    setLoading(true);
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) qs.set(k, v); });
    fetch('/api/dashboard/summary?' + qs.toString()).then((r) => r.json()).then((d) => { setData(d); setLoading(false); });
  }, [filters, canSeeAll]);

  useEffect(() => {
    if (!filters.clientId) { setSites([]); return; }
    fetch(`/api/sites?clientId=${filters.clientId}`).then((r) => r.json()).then((r) => setSites(r.sites ?? []));
  }, [filters.clientId]);

  if (!canSeeAll) {
    return (
      <div className="space-y-4">
        <PageHeader title={`Welcome, ${name}`} description="Field operations" icon={LayoutDashboard} />
        <Card><EmptyState icon={Calendar} title="Go to My visits" description="Tap the Visits tab below to see today's schedule." action={<Link href="/inspector/visits" className="inline-flex bg-brand-600 text-white px-4 py-2.5 rounded-lg font-medium">Open visits</Link>} /></Card>
      </div>
    );
  }

  const c = data?.counters ?? {};
  const charts = data?.charts ?? {};

  return (
    <div className="space-y-4">
      <PageHeader title="Dashboard" description="Live view of operations" icon={LayoutDashboard} />

      {/* Feature 10 — Filters */}
      <Card>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          <select value={filters.clientId} onChange={(e) => setFilters({ ...filters, clientId: e.target.value, siteId: '' })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">
            <option value="">All clients</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={filters.siteId} onChange={(e) => setFilters({ ...filters, siteId: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white" disabled={!filters.clientId}>
            <option value="">All sites</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={filters.inspectorId} onChange={(e) => setFilters({ ...filters, inspectorId: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">
            <option value="">All inspectors</option>
            {inspectors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
          <input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" placeholder="From" />
          <input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2 text-sm" placeholder="To" />
        </div>
      </Card>

      {/* Counters */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {[
          ['Visits today', c.visitsToday, Calendar, 'brand'],
          ['Awaiting review', c.awaitingReview, ClipboardCheck, 'amber'],
          ['Overdue', c.overdue, AlertTriangle, 'red'],
          ['Open alerts', c.openAlerts, AlertTriangle, 'red'],
          ['BAD areas (month)', c.badAreasThisMonth, TrendingUp, 'red'],
        ].map(([label, value, Icon, color]: any) => (
          <Card key={label} padded={false} className="p-3">
            <div className={`flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide ${color === 'red' ? 'text-red-600' : color === 'amber' ? 'text-amber-600' : 'text-brand-600'}`}>
              <Icon className="w-3.5 h-3.5" />{label}
            </div>
            <div className="text-2xl font-semibold mt-1 tabular-nums">{loading ? <Skeleton className="h-7 w-12" /> : value ?? 0}</div>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid md:grid-cols-2 gap-3">
        <Card>
          <div className="font-semibold text-slate-900 mb-3">Inspections per week</div>
          <div className="h-56">
            {loading ? <Skeleton className="h-full w-full" /> : (
              <ResponsiveContainer>
                <BarChart data={charts.inspectionsPerWeek ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Bar dataKey="count" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
        <Card>
          <div className="font-semibold text-slate-900 mb-3">Scores split</div>
          <div className="h-56">
            {loading ? <Skeleton className="h-full w-full" /> : (
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={(charts.scoreSplit ?? []).filter((x: any) => x.value > 0)} dataKey="value" nameKey="name" innerRadius={40} outerRadius={80} paddingAngle={2}>
                    {(charts.scoreSplit ?? []).filter((x: any) => x.value > 0).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex items-center gap-2 mb-3">
          <Package className="w-4 h-4 text-slate-500" />
          <div className="font-semibold text-slate-900">Consumption by month</div>
        </div>
        <div className="h-56">
          {loading ? <Skeleton className="h-full w-full" /> : (
            <ResponsiveContainer>
              <LineChart data={charts.consumptionByMonth ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Line type="monotone" dataKey="quantity" stroke="#4f46e5" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <div className="grid md:grid-cols-2 gap-3">
        <Card>
          <div className="font-semibold text-slate-900 mb-2">Newest open alerts</div>
          {(data?.newestAlerts ?? []).length === 0 ? <div className="text-sm text-slate-500 py-4">No open alerts</div> : (data.newestAlerts ?? []).map((a: any) => (
            <Link key={a.id} href="/alerts" className="block py-2 border-b border-slate-100 last:border-0 hover:bg-slate-50 -mx-2 px-2 rounded">
              <div className="flex items-center gap-2">
                <Badge color={a.type === 'LOW_BATTERY' ? 'amber' : 'blue'}>{a.type === 'LOW_BATTERY' ? 'battery' : 'refill'}</Badge>
                <div className="text-sm flex-1 truncate">{a.site.client.name} / {a.site.name}</div>
                <div className="text-xs text-slate-500">={a.value}</div>
              </div>
            </Link>
          ))}
        </Card>
        <Card>
          <div className="font-semibold text-slate-900 mb-2">Overdue visits</div>
          {(data?.overdueList ?? []).length === 0 ? <div className="text-sm text-slate-500 py-4">All on track</div> : (data.overdueList ?? []).map((v: any) => (
            <div key={v.id} className="py-2 border-b border-slate-100 last:border-0">
              <div className="text-sm font-medium truncate">{v.site.client.name} / {v.site.name}</div>
              <div className="text-xs text-slate-500">Planned {new Date(v.plannedDate).toLocaleDateString('pt-MZ')} · {v.assignedInspector?.name ?? 'unassigned'}</div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
