'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, Btn, Input, Select, Field, Badge, PageHeader, EmptyState, Skeleton } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { Calendar, Plus, RefreshCw, User as UserIcon, MapPin, ChevronRight } from 'lucide-react';

type Visit = {
  id: string; plannedDate: string; status: string;
  site: { id: string; name: string; client: { name: string } };
  assignedInspector: { id: string; name: string } | null;
  inspection: { id: string; status: string } | null;
};
type Inspector = { id: string; name: string };
type Site = { id: string; name: string; client: { name: string } };

export function SchedulePage({ role }: { role: string }) {
  const toast = useToast();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [inspectors, setInspectors] = useState<Inspector[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ siteId: '', assignedInspectorId: '', plannedDate: new Date().toISOString().slice(0, 10) });

  async function load() {
    setLoading(true);
    const [v, u, s] = await Promise.all([
      fetch('/api/visits').then((r) => r.json()).catch(() => ({ visits: [] })),
      fetch('/api/users').then((r) => r.json()).catch(() => ({ users: [] })),
      fetch('/api/sites').then((r) => r.json()).catch(() => ({ sites: [] })),
    ]);
    setVisits(v.visits ?? []);
    setInspectors((u.users ?? []).filter((x: any) => x.role === 'INSPECTOR'));
    setSites(s.sites ?? []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function create() {
    if (!form.siteId) { toast('Pick a site', 'error'); return; }
    setCreating(true);
    const r = await fetch('/api/visits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    setCreating(false);
    if (!r.ok) { toast('Failed to create visit', 'error'); return; }
    toast('Visit scheduled', 'success');
    setShowCreate(false);
    setForm({ siteId: '', assignedInspectorId: '', plannedDate: new Date().toISOString().slice(0, 10) });
    load();
  }
  async function assign(v: Visit, inspectorId: string) {
    const r = await fetch(`/api/visits/${v.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ assignedInspectorId: inspectorId || null }) });
    if (!r.ok) { toast('Failed to assign', 'error'); return; }
    toast(inspectorId ? 'Assigned' : 'Unassigned', 'success');
    load();
  }
  async function generate() {
    setGenerating(true);
    const r = await fetch('/api/visits/generate', { method: 'POST' });
    setGenerating(false);
    if (!r.ok) { toast('Failed', 'error'); return; }
    const o = await r.json();
    toast(`${o.weekCreated} weekly + ${o.monthCreated} monthly visits generated`, 'success');
    load();
  }

  const now = new Date();
  const overdue = visits.filter((v) => new Date(v.plannedDate) < now && !['APPROVED', 'SUBMITTED', 'CANCELLED'].includes(v.status));
  const upcoming = visits.filter((v) => new Date(v.plannedDate) >= now && !['APPROVED', 'SUBMITTED', 'CANCELLED'].includes(v.status));
  const done = visits.filter((v) => ['APPROVED', 'SUBMITTED'].includes(v.status));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Schedule"
        description={`${upcoming.length} upcoming · ${overdue.length} overdue`}
        icon={Calendar}
        action={
          <div className="flex gap-2">
            <Btn variant="secondary" onClick={generate} loading={generating} icon={RefreshCw}>Generate visits</Btn>
            <Btn onClick={() => setShowCreate(!showCreate)} icon={Plus}>New visit</Btn>
          </div>
        }
      />

      {showCreate && (
        <Card>
          <div className="font-medium mb-3">Create visit</div>
          <div className="grid md:grid-cols-3 gap-3">
            <Field label="Site">
              <Select value={form.siteId} onChange={(e) => setForm({ ...form, siteId: e.target.value })}>
                <option value="">Select site</option>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.client.name} — {s.name}</option>)}
              </Select>
            </Field>
            <Field label="Inspector">
              <Select value={form.assignedInspectorId} onChange={(e) => setForm({ ...form, assignedInspectorId: e.target.value })}>
                <option value="">Unassigned</option>
                {inspectors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </Select>
            </Field>
            <Field label="Planned date">
              <Input type="date" value={form.plannedDate} onChange={(e) => setForm({ ...form, plannedDate: e.target.value })} />
            </Field>
          </div>
          <div className="flex gap-2 mt-3">
            <Btn onClick={create} loading={creating}>Create</Btn>
            <Btn variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Btn>
          </div>
        </Card>
      )}

      {loading ? (
        <Card><div className="space-y-2"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div></Card>
      ) : visits.length === 0 ? (
        <Card><EmptyState icon={Calendar} title="No visits scheduled" description="Use 'Generate visits' to create this week's visits, or add one manually." /></Card>
      ) : (
        <>
          {overdue.length > 0 && (
            <div>
              <div className="text-xs uppercase tracking-wide text-red-600 font-semibold mb-1.5">Overdue ({overdue.length})</div>
              <Card padded={false} className="border-red-200">
                {overdue.map((v) => <VisitRow key={v.id} v={v} inspectors={inspectors} onAssign={assign} overdue />)}
              </Card>
            </div>
          )}
          {upcoming.length > 0 && (
            <div>
              <div className="text-xs uppercase tracking-wide text-slate-500 font-semibold mb-1.5">Upcoming ({upcoming.length})</div>
              <Card padded={false}>
                {upcoming.map((v) => <VisitRow key={v.id} v={v} inspectors={inspectors} onAssign={assign} />)}
              </Card>
            </div>
          )}
          {done.length > 0 && (
            <div>
              <div className="text-xs uppercase tracking-wide text-slate-500 font-semibold mb-1.5">Completed ({done.length})</div>
              <Card padded={false}>
                {done.slice(0, 10).map((v) => <VisitRow key={v.id} v={v} inspectors={inspectors} onAssign={assign} />)}
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function VisitRow({ v, inspectors, onAssign, overdue }: { v: Visit; inspectors: Inspector[]; onAssign: (v: Visit, id: string) => void; overdue?: boolean }) {
  const badgeColor = v.status === 'APPROVED' ? 'green' : v.status === 'REJECTED' ? 'red' : v.status === 'SUBMITTED' ? 'blue' : 'slate';
  return (
    <div className={`flex items-center gap-3 px-3 py-2.5 border-b border-slate-100 last:border-0 ${overdue ? 'bg-red-50/30' : ''}`}>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{v.site.client.name} — {v.site.name}</div>
        <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
          <Calendar className="w-3 h-3" />
          {new Date(v.plannedDate).toLocaleDateString('pt-MZ', { day: 'numeric', month: 'short' })}
          {v.assignedInspector ? (
            <><UserIcon className="w-3 h-3" />{v.assignedInspector.name}</>
          ) : (
            <span className="text-amber-600 font-medium">· unassigned</span>
          )}
        </div>
      </div>
      <Badge color={badgeColor} dot>{v.status.replace('_', ' ').toLowerCase()}</Badge>
      <select
        className="border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white max-w-[120px]"
        value={v.assignedInspector?.id ?? ''}
        onChange={(e) => onAssign(v, e.target.value)}
      >
        <option value="">Unassign</option>
        {inspectors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
      </select>
    </div>
  );
}
