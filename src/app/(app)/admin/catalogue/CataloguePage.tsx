'use client';
import { useEffect, useState } from 'react';
import { Card, Btn, Input, Select, Label, Badge, Toast } from '@/components/ui';

type Cat = { id: string; name: string };
type D = { id: string; code: string; name: string; triggerType: string; hasBattery: boolean; hasCountdown: boolean; category: Cat };
type C = { id: string; code: string; name: string; unit: string; category: Cat };
type A = { id: string; alias: string; dispenserModel: { code: string; name: string } };

export function CataloguePage() {
  const [tab, setTab] = useState<'dispensers' | 'consumables' | 'aliases'>('dispensers');
  const [cats, setCats] = useState<Cat[]>([]);
  const [disp, setDisp] = useState<D[]>([]);
  const [cons, setCons] = useState<C[]>([]);
  const [aliases, setAliases] = useState<A[]>([]);
  const [toast, setToast] = useState<{ msg: string; kind: 'info' | 'error' } | null>(null);

  useEffect(() => {
    fetch('/api/catalogue/categories').then((r) => r.json()).then((r) => setCats(r.categories ?? []));
    fetch('/api/catalogue/dispensers').then((r) => r.json()).then((r) => setDisp(r.dispensers ?? []));
    fetch('/api/catalogue/consumables').then((r) => r.json()).then((r) => setCons(r.consumables ?? []));
    fetch('/api/catalogue/aliases').then((r) => r.json()).then((r) => setAliases(r.aliases ?? []));
  }, []);

  return (
    <div className="max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold">Catalogue</h1>
      <div className="flex gap-2 flex-wrap">
        {(['dispensers', 'consumables', 'aliases'] as const).map((t) => (
          <Btn key={t} variant={tab === t ? 'primary' : 'secondary'} onClick={() => setTab(t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </Btn>
        ))}
      </div>

      {tab === 'dispensers' && <DispensersTab cats={cats} list={disp} reload={() => location.reload()} onToast={setToast} />}
      {tab === 'consumables' && <ConsumablesTab cats={cats} list={cons} reload={() => location.reload()} onToast={setToast} />}
      {tab === 'aliases' && <AliasesTab disp={disp} list={aliases} reload={() => location.reload()} onToast={setToast} />}
      {toast && <Toast message={toast.msg} kind={toast.kind} onClose={() => setToast(null)} />}
    </div>
  );
}

function DispensersTab({ cats, list, reload, onToast }: { cats: Cat[]; list: D[]; reload: () => void; onToast: (t: any) => void }) {
  const [form, setForm] = useState({ code: '', name: '', categoryId: '', triggerType: 'Manual', hasBattery: false, hasCountdown: false });
  async function save() {
    const r = await fetch('/api/catalogue/dispensers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!r.ok) { const e = await r.json(); onToast({ msg: e.error ?? 'Failed', kind: 'error' }); return; }
    reload();
  }
  return (
    <>
      <Card>
        <h2 className="font-semibold mb-3">Add dispenser</h2>
        <div className="grid md:grid-cols-3 gap-3">
          <div><Label>Code</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Category</Label>
            <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">--</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <div><Label>Trigger type</Label><Input value={form.triggerType} onChange={(e) => setForm({ ...form, triggerType: e.target.value })} /></div>
          <div className="flex items-end gap-4">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.hasBattery} onChange={(e) => setForm({ ...form, hasBattery: e.target.checked })} /> Battery</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.hasCountdown} onChange={(e) => setForm({ ...form, hasCountdown: e.target.checked })} /> Countdown</label>
          </div>
        </div>
        <div className="mt-3"><Btn onClick={save}>Add</Btn></div>
      </Card>
      <Card>
        <table className="w-full text-sm">
          <thead><tr className="text-left border-b"><th className="py-2">Code</th><th>Name</th><th>Category</th><th>Trigger</th><th>Battery</th><th>Countdown</th></tr></thead>
          <tbody>
            {list.map((d) => (
              <tr key={d.id} className="border-b last:border-0">
                <td className="py-2 font-mono">{d.code}</td>
                <td>{d.name}</td>
                <td>{d.category.name}</td>
                <td>{d.triggerType}</td>
                <td>{d.hasBattery ? <Badge color="green">yes</Badge> : '—'}</td>
                <td>{d.hasCountdown ? <Badge color="green">yes</Badge> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

function ConsumablesTab({ cats, list, reload, onToast }: { cats: Cat[]; list: C[]; reload: () => void; onToast: (t: any) => void }) {
  const [form, setForm] = useState({ code: '', name: '', categoryId: '', unit: 'unit' });
  async function save() {
    const r = await fetch('/api/catalogue/consumables', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!r.ok) { onToast({ msg: 'Failed', kind: 'error' }); return; }
    reload();
  }
  return (
    <>
      <Card>
        <h2 className="font-semibold mb-3">Add consumable</h2>
        <div className="grid md:grid-cols-4 gap-3">
          <div><Label>Code</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Category</Label>
            <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">--</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <div><Label>Unit</Label><Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
        </div>
        <div className="mt-3"><Btn onClick={save}>Add</Btn></div>
      </Card>
      <Card>
        <table className="w-full text-sm">
          <thead><tr className="text-left border-b"><th className="py-2">Code</th><th>Name</th><th>Category</th><th>Unit</th></tr></thead>
          <tbody>{list.map((c) => (
            <tr key={c.id} className="border-b last:border-0">
              <td className="py-2 font-mono">{c.code}</td><td>{c.name}</td><td>{c.category.name}</td><td>{c.unit}</td>
            </tr>
          ))}</tbody>
        </table>
      </Card>
    </>
  );
}

function AliasesTab({ disp, list, reload, onToast }: { disp: D[]; list: A[]; reload: () => void; onToast: (t: any) => void }) {
  const [form, setForm] = useState({ alias: '', dispenserModelId: '' });
  async function save() {
    const r = await fetch('/api/catalogue/aliases', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!r.ok) { onToast({ msg: 'Failed', kind: 'error' }); return; }
    reload();
  }
  return (
    <>
      <Card>
        <h2 className="font-semibold mb-3">Add alias (for Excel import matching)</h2>
        <div className="grid md:grid-cols-3 gap-3">
          <div><Label>Alias text</Label><Input value={form.alias} onChange={(e) => setForm({ ...form, alias: e.target.value })} /></div>
          <div><Label>Maps to dispenser</Label>
            <Select value={form.dispenserModelId} onChange={(e) => setForm({ ...form, dispenserModelId: e.target.value })}>
              <option value="">--</option>{disp.map((d) => <option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
            </Select>
          </div>
          <div className="flex items-end"><Btn onClick={save}>Add</Btn></div>
        </div>
      </Card>
      <Card>
        <table className="w-full text-sm">
          <thead><tr className="text-left border-b"><th className="py-2">Alias</th><th>Maps to</th></tr></thead>
          <tbody>{list.map((a) => (
            <tr key={a.id} className="border-b last:border-0">
              <td className="py-2">{a.alias}</td><td>{a.dispenserModel.code} — {a.dispenserModel.name}</td>
            </tr>
          ))}</tbody>
        </table>
      </Card>
    </>
  );
}
