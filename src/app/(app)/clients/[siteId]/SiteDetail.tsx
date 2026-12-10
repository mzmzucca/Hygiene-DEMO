'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Card, Btn, Badge, Input, Select, Textarea, Field, Tabs, PageHeader, EmptyState } from '@/components/ui';
import { useToast } from '@/components/Toast';
import {
  ArrowLeft, Building2, MapPin, Edit2, Archive, Plus, Trash2, Navigation,
  Layers, Package, FileText, CheckCircle2, X, Save, DollarSign,
} from 'lucide-react';

type Site = any;

export function SiteDetail({ site, dispensers, role }: { site: Site; dispensers: any[]; role: string }) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<'overview' | 'areas' | 'installations' | 'contract'>('overview');
  const [editingSite, setEditingSite] = useState(false);
  const [siteForm, setSiteForm] = useState({
    name: site.name, address: site.address ?? '', city: site.city ?? '',
    latitude: site.latitude ?? undefined, longitude: site.longitude ?? undefined,
    inspectionFrequency: site.inspectionFrequency, notes: site.notes ?? '',
  });

  const canEdit = ['ADMIN', 'SUPERVISOR'].includes(role);
  const canSeeContract = ['ADMIN', 'SUPERVISOR', 'CEO'].includes(role);
  const canEditContract = role === 'ADMIN';
  const totalInstallations = site.areas.reduce((acc: number, a: any) => acc + a.installations.reduce((s: number, i: any) => s + i.quantity, 0), 0);

  async function saveSite() {
    const r = await fetch(`/api/sites/${site.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...siteForm, latitude: siteForm.latitude || null, longitude: siteForm.longitude || null }),
    });
    if (!r.ok) { toast('Failed to save', 'error'); return; }
    toast('Site updated', 'success');
    setEditingSite(false);
    router.refresh();
  }
  async function archiveSite() {
    if (!confirm(`Archive "${site.name}"? This can't be undone from the UI.`)) return;
    const r = await fetch(`/api/sites/${site.id}`, { method: 'DELETE' });
    if (!r.ok) { toast('Failed', 'error'); return; }
    toast('Site archived', 'success');
    router.push('/clients');
  }
  async function useMyLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((p) => {
      setSiteForm({ ...siteForm, latitude: p.coords.latitude, longitude: p.coords.longitude });
      toast('Location captured', 'success');
    });
  }

  return (
    <div className="space-y-4">
      <button onClick={() => router.push('/clients')} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"><ArrowLeft className="w-4 h-4" />All clients</button>

      <PageHeader
        title={site.name}
        description={site.client.name}
        icon={Building2}
        action={canEdit && (
          <div className="flex gap-2">
            {editingSite ? (
              <>
                <Btn variant="secondary" onClick={() => setEditingSite(false)} icon={X}>Cancel</Btn>
                <Btn onClick={saveSite} icon={Save}>Save</Btn>
              </>
            ) : (
              <>
                <Btn variant="secondary" onClick={() => setEditingSite(true)} icon={Edit2}>Edit</Btn>
                <Btn variant="danger" onClick={archiveSite} icon={Archive}>Archive</Btn>
              </>
            )}
          </div>
        )}
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card padded={false} className="p-3">
          <div className="text-[11px] text-slate-500 font-medium uppercase tracking-wide">Areas</div>
          <div className="text-xl font-semibold mt-0.5">{site.areas.length}</div>
        </Card>
        <Card padded={false} className="p-3">
          <div className="text-[11px] text-slate-500 font-medium uppercase tracking-wide">Dispensers</div>
          <div className="text-xl font-semibold mt-0.5">{totalInstallations}</div>
        </Card>
        <Card padded={false} className="p-3">
          <div className="text-[11px] text-slate-500 font-medium uppercase tracking-wide">Frequency</div>
          <div className="text-sm font-semibold mt-1">{site.inspectionFrequency}</div>
        </Card>
        <Card padded={false} className="p-3">
          <div className="text-[11px] text-slate-500 font-medium uppercase tracking-wide">GPS</div>
          <div className="text-xs font-medium mt-1">{site.latitude ? `${site.latitude.toFixed(3)}, ${site.longitude.toFixed(3)}` : <span className="text-amber-600">Not set</span>}</div>
        </Card>
      </div>

      <Tabs
        tabs={[
          { key: 'overview', label: 'Overview' },
          { key: 'areas', label: 'Areas', count: site.areas.length },
          { key: 'installations', label: 'Installations', count: totalInstallations },
          ...(canSeeContract ? [{ key: 'contract', label: 'Contract' }] : []),
        ]}
        active={tab}
        onChange={(k) => setTab(k as any)}
      />

      {tab === 'overview' && (
        <Card>
          {editingSite ? (
            <div className="space-y-3">
              <Field label="Site name"><Input value={siteForm.name} onChange={(e) => setSiteForm({ ...siteForm, name: e.target.value })} /></Field>
              <Field label="Address"><Input value={siteForm.address} onChange={(e) => setSiteForm({ ...siteForm, address: e.target.value })} /></Field>
              <Field label="City"><Input value={siteForm.city} onChange={(e) => setSiteForm({ ...siteForm, city: e.target.value })} /></Field>
              <Field label="Inspection frequency">
                <Select value={siteForm.inspectionFrequency} onChange={(e) => setSiteForm({ ...siteForm, inspectionFrequency: e.target.value })}>
                  <option>WEEKLY</option><option>MONTHLY</option><option>AD_HOC</option><option>NONE</option>
                </Select>
              </Field>
              <Field label="GPS coordinates" hint="Used to verify inspectors are on-site">
                <div className="flex gap-2">
                  <Input type="number" step="0.000001" placeholder="Latitude" value={siteForm.latitude ?? ''} onChange={(e) => setSiteForm({ ...siteForm, latitude: Number(e.target.value) })} />
                  <Input type="number" step="0.000001" placeholder="Longitude" value={siteForm.longitude ?? ''} onChange={(e) => setSiteForm({ ...siteForm, longitude: Number(e.target.value) })} />
                  <Btn variant="secondary" onClick={useMyLocation} icon={Navigation}>Use mine</Btn>
                </div>
              </Field>
              <Field label="Notes"><Textarea rows={3} value={siteForm.notes} onChange={(e) => setSiteForm({ ...siteForm, notes: e.target.value })} /></Field>
            </div>
          ) : (
            <div className="space-y-3 text-sm">
              <Row label="Address" value={site.address || '—'} />
              <Row label="City" value={site.city || '—'} />
              <Row label="Inspection frequency" value={<Badge color="brand">{site.inspectionFrequency}</Badge>} />
              <Row label="GPS coordinates" value={site.latitude ? `${site.latitude.toFixed(5)}, ${site.longitude.toFixed(5)}` : <span className="text-amber-600">Not set — inspectors can't be verified on-site</span>} />
              <Row label="Notes" value={site.notes || '—'} />
              {site.latitude && (
                <a href={`https://www.google.com/maps?q=${site.latitude},${site.longitude}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-600 font-medium text-sm hover:text-brand-700">
                  <MapPin className="w-4 h-4" />Open in Maps
                </a>
              )}
            </div>
          )}
        </Card>
      )}

      {tab === 'areas' && (
        <AreasTab site={site} canEdit={canEdit} onRefresh={() => router.refresh()} />
      )}

      {tab === 'installations' && (
        <InstallationsTab site={site} dispensers={dispensers} canEdit={canEdit} canEditContract={canEditContract} onRefresh={() => router.refresh()} />
      )}

      {tab === 'contract' && canSeeContract && (
        <ContractTab site={site} canEditContract={canEditContract} onRefresh={() => router.refresh()} />
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100 last:border-0">
      <span className="text-slate-500 text-sm">{label}</span>
      <span className="text-slate-900 text-sm text-right">{value}</span>
    </div>
  );
}

function AreasTab({ site, canEdit, onRefresh }: any) {
  const toast = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'OTHER' });
  const [editingId, setEditingId] = useState<string | null>(null);

  async function add() {
    const r = await fetch('/api/areas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ siteId: site.id, ...form }) });
    if (!r.ok) { toast('Failed', 'error'); return; }
    toast('Area added', 'success'); setShowAdd(false); setForm({ name: '', type: 'OTHER' }); onRefresh();
  }
  async function save(id: string, data: any) {
    const r = await fetch(`/api/areas/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    if (!r.ok) { toast('Failed', 'error'); return; }
    toast('Area updated', 'success'); setEditingId(null); onRefresh();
  }
  async function archive(id: string, name: string) {
    if (!confirm(`Archive area "${name}"?`)) return;
    await fetch(`/api/areas/${id}`, { method: 'DELETE' });
    toast('Area archived', 'success'); onRefresh();
  }

  return (
    <Card>
      <div className="flex justify-between items-center mb-3">
        <div className="font-medium text-slate-900">Areas ({site.areas.length})</div>
        {canEdit && <Btn size="sm" onClick={() => setShowAdd(!showAdd)} icon={Plus}>Add area</Btn>}
      </div>
      {showAdd && (
        <div className="bg-slate-50 rounded-lg p-3 mb-3 space-y-2">
          <Input placeholder="Area name (e.g. Ground floor toilets)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option>TOILET</option><option>KITCHEN</option><option>LOBBY</option><option>OTHER</option>
          </Select>
          <div className="flex gap-2"><Btn size="sm" onClick={add}>Save</Btn><Btn size="sm" variant="secondary" onClick={() => setShowAdd(false)}>Cancel</Btn></div>
        </div>
      )}
      {site.areas.length === 0 ? (
        <EmptyState icon={Layers} title="No areas yet" description="Add areas (toilets, kitchen, lobby) to organise dispensers." />
      ) : (
        <div className="space-y-2">
          {site.areas.map((a: any) => (
            <div key={a.id} className="border border-slate-200 rounded-lg p-3">
              {editingId === a.id ? (
                <EditAreaInline area={a} onSave={(d: any) => save(a.id, d)} onCancel={() => setEditingId(null)} />
              ) : (
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-medium">{a.name}</div>
                    <div className="text-sm text-slate-500 mt-0.5">{a.installations.length} installation{a.installations.length !== 1 ? 's' : ''} · {a.type}</div>
                  </div>
                  {canEdit && (
                    <div className="flex gap-1">
                      <button onClick={() => setEditingId(a.id)} className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg"><Edit2 className="w-4 h-4" /></button>
                      <button onClick={() => archive(a.id, a.name)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function EditAreaInline({ area, onSave, onCancel }: any) {
  const [form, setForm] = useState({ name: area.name, type: area.type });
  return (
    <div className="space-y-2">
      <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
        <option>TOILET</option><option>KITCHEN</option><option>LOBBY</option><option>OTHER</option>
      </Select>
      <div className="flex gap-2"><Btn size="sm" onClick={() => onSave(form)}>Save</Btn><Btn size="sm" variant="secondary" onClick={onCancel}>Cancel</Btn></div>
    </div>
  );
}

function InstallationsTab({ site, dispensers, canEdit, canEditContract, onRefresh }: any) {
  const toast = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ areaId: site.areas[0]?.id ?? '', dispenserModelId: '', quantity: 1, contractType: 'NOT_SET' });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkContract, setBulkContract] = useState('FREE_ON_LOAN');

  const allInstallations = site.areas.flatMap((a: any) => a.installations.map((i: any) => ({ ...i, areaName: a.name })));

  async function add() {
    const r = await fetch('/api/installations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!r.ok) { toast('Failed', 'error'); return; }
    toast('Installation added', 'success'); setShowAdd(false); onRefresh();
  }
  async function archive(id: string, name: string) {
    if (!confirm(`Archive "${name}"?`)) return;
    await fetch(`/api/installations/${id}`, { method: 'DELETE' });
    toast('Installation archived', 'success'); onRefresh();
  }
  async function applyBulk() {
    if (selected.size === 0) { toast('Select installations first', 'error'); return; }
    const r = await fetch('/api/installations/bulk-contract', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [...selected], contractType: bulkContract }),
    });
    if (!r.ok) { toast('Failed', 'error'); return; }
    toast(`${selected.size} installation(s) updated`, 'success');
    setSelected(new Set()); onRefresh();
  }
  function toggle(id: string) {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  }

  return (
    <Card>
      <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
        <div className="font-medium text-slate-900">Installations ({allInstallations.length})</div>
        <div className="flex gap-2">
          {canEditContract && selected.size > 0 && (
            <div className="flex gap-1">
              <Select value={bulkContract} onChange={(e) => setBulkContract(e.target.value)} className="!py-1.5 !text-sm">
                <option value="FREE_ON_LOAN">Free on loan</option>
                <option value="RENTAL">Rental</option>
                <option value="NOT_SET">Not set</option>
              </Select>
              <Btn size="sm" onClick={applyBulk}>Apply to {selected.size}</Btn>
            </div>
          )}
          {canEdit && <Btn size="sm" onClick={() => setShowAdd(!showAdd)} icon={Plus}>Add</Btn>}
        </div>
      </div>
      {showAdd && (
        <div className="bg-slate-50 rounded-lg p-3 mb-3 space-y-2">
          <Select value={form.areaId} onChange={(e) => setForm({ ...form, areaId: e.target.value })}>
            <option value="">Select area</option>
            {site.areas.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
          <Select value={form.dispenserModelId} onChange={(e) => setForm({ ...form, dispenserModelId: e.target.value })}>
            <option value="">Select dispenser</option>
            {dispensers.map((d: any) => <option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
          </Select>
          <Input type="number" min={1} placeholder="Quantity" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} />
          <div className="flex gap-2"><Btn size="sm" onClick={add}>Save</Btn><Btn size="sm" variant="secondary" onClick={() => setShowAdd(false)}>Cancel</Btn></div>
        </div>
      )}
      {allInstallations.length === 0 ? (
        <EmptyState icon={Package} title="No installations yet" description="Add dispensers to this site's areas." />
      ) : (
        <div className="overflow-x-auto -mx-2">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500 uppercase tracking-wide border-b">
              {canEditContract && <th className="py-2 w-8"></th>}
              <th className="py-2">Dispenser</th><th>Area</th><th>Qty</th><th>Status</th>
              {canEditContract && <th>Contract</th>}
              {canEdit && <th></th>}
            </tr></thead>
            <tbody>
              {allInstallations.map((i: any) => (
                <tr key={i.id} className="border-b border-slate-100 last:border-0">
                  {canEditContract && <td className="py-2"><input type="checkbox" checked={selected.has(i.id)} onChange={() => toggle(i.id)} className="w-4 h-4 rounded" /></td>}
                  <td className="py-2"><div className="font-medium">{i.dispenserModel.name}</div><div className="text-xs text-slate-500">{i.dispenserModel.category.name}</div></td>
                  <td className="text-sm text-slate-600">{i.areaName}</td>
                  <td className="tabular-nums">{i.quantity}</td>
                  <td><Badge color={i.status === 'ACTIVE' ? 'green' : i.status === 'FAULTY' ? 'red' : 'slate'}>{i.status.toLowerCase()}</Badge></td>
                  {canEditContract && <td><Badge color={i.contractType === 'RENTAL' ? 'blue' : i.contractType === 'FREE_ON_LOAN' ? 'green' : 'slate'}>{i.contractType === 'FREE_ON_LOAN' ? 'free on loan' : i.contractType === 'RENTAL' ? 'rental' : 'not set'}</Badge></td>}
                  {canEdit && <td className="text-right"><button onClick={() => archive(i.id, i.dispenserModel.name)} className="p-1.5 text-red-600 hover:bg-red-50 rounded"><Trash2 className="w-4 h-4" /></button></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function ContractTab({ site, canEditContract, onRefresh }: any) {
  const all = site.areas.flatMap((a: any) => a.installations);
  const counts = all.reduce((acc: any, i: any) => { acc[i.contractType] = (acc[i.contractType] ?? 0) + i.quantity; return acc; }, {});
  return (
    <Card>
      <div className="font-medium text-slate-900 mb-3">Contract summary</div>
      <div className="grid grid-cols-3 gap-2 mb-4">
        <Card padded={false} className="p-3 !border-slate-100">
          <div className="text-xs text-slate-500">Free on loan</div>
          <div className="text-xl font-semibold mt-0.5">{counts.FREE_ON_LOAN ?? 0}</div>
        </Card>
        <Card padded={false} className="p-3 !border-slate-100">
          <div className="text-xs text-slate-500">Rental</div>
          <div className="text-xl font-semibold mt-0.5">{counts.RENTAL ?? 0}</div>
        </Card>
        <Card padded={false} className="p-3 !border-slate-100">
          <div className="text-xs text-slate-500">Not set</div>
          <div className="text-xl font-semibold mt-0.5">{counts.NOT_SET ?? 0}</div>
        </Card>
      </div>
      {!canEditContract && <div className="text-xs text-amber-700 bg-amber-50 rounded px-3 py-2">Only Admin can change contract type.</div>}
      {canEditContract && <div className="text-xs text-slate-500">Use the <strong>Installations</strong> tab to bulk-update contract types.</div>}
    </Card>
  );
}
