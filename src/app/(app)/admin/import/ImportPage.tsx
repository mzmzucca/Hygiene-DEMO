'use client';
import { useEffect, useState, useRef } from 'react';
import { Card, Btn, Badge, PageHeader, EmptyState, Tabs } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { Upload, CheckCircle2, FileUp } from 'lucide-react';

export function ImportPage() {
  const toast = useToast();
  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [dispensers, setDispensers] = useState<any[]>([]);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<'preview' | 'review'>('preview');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    fetch('/api/catalogue/dispensers').then((r) => r.json()).then((r) => setDispensers(r.dispensers ?? []));
  }, []);

  async function handleFileUpload(file: File) {
    setLoading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const r = await fetch('/api/import/preview', { method: 'POST', body: formData });
      if (!r.ok) {
        const e = await r.json();
        toast(e.error ?? 'Failed to parse file', 'error');
        setLoading(false);
        return;
      }

      const d = await r.json();
      setPreview(d);
      const cn: Record<string, string> = {};
      for (const g of d.groups ?? []) for (const site of g.siteNames) cn[site] = g.parentName;
      setClientNames(cn);
      setTab('preview');
      toast('File parsed successfully', 'success');
    } catch (err) {
      toast('Network error while uploading file', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function confirm() {
    // Prevent double-clicks
    if (submittingRef.current || !preview) return;
    if (!window.confirm(`Import?\n\nThis will create ${preview.summary.clients} clients, ${preview.summary.sites} sites, and ${preview.summary.installations} installations.`)) return;
    
    submittingRef.current = true;
    setLoading(true);
    
    const byClient: Record<string, string[]> = {};
    for (const [site, client] of Object.entries(clientNames)) {
      if (!byClient[client]) byClient[client] = [];
      byClient[client].push(site);
    }
    const groups = Object.entries(byClient).map(([parentName, siteNames]) => ({ parentName, siteNames }));
    
    try {
      const r = await fetch('/api/import/confirm', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groups, rows: preview.rows, overrides }),
      });
      
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.error || 'Server returned an error');
      }
      
      const out = await r.json();
      toast(`Successfully imported ${out.clientCount} clients and ${out.created} installations!`, 'success');
      setPreview(null); // Go back to dropzone
    } catch (err: any) {
      toast(err.message || 'Import failed', 'error');
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  }

  const reviewRows = (preview?.rows ?? []).filter((r: any) => r.match === 'review');

  return (
    <div className="space-y-4 max-w-5xl">
      <PageHeader title="Import Excel" description="Upload the inventory file to pull in clients and installations." icon={Upload} />

      {!preview && (
        <Card>
          <div 
            className="border-2 border-dashed border-slate-300 rounded-xl p-10 text-center hover:bg-slate-50 transition cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('bg-brand-50', 'border-brand-400'); }}
            onDragLeave={(e) => { e.preventDefault(); e.currentTarget.classList.remove('bg-brand-50', 'border-brand-400'); }}
            onDrop={(e) => {
              e.preventDefault();
              e.currentTarget.classList.remove('bg-brand-50', 'border-brand-400');
              const file = e.dataTransfer.files?.[0];
              if (file && file.name.endsWith('.xlsx')) handleFileUpload(file);
              else toast('Please drop an .xlsx file', 'error');
            }}
          >
            <input 
              type="file" accept=".xlsx" className="hidden" ref={fileInputRef} 
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
                e.target.value = '';
              }} 
            />
            <div className="w-16 h-16 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <FileUp className="w-8 h-8" />
            </div>
            <div className="text-lg font-semibold text-slate-900 mb-1">
              {loading ? 'Reading file...' : 'Click to upload or drag and drop'}
            </div>
            <div className="text-sm text-slate-500">
              Select the "Inventário e controlo de consumo de Clientes.xlsx" file
            </div>
          </div>
        </Card>
      )}

      {preview && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <Card padded={false} className="p-3"><div className="text-[11px] text-slate-500 uppercase">Clients</div><div className="text-xl font-semibold">{preview.summary.clients}</div></Card>
            <Card padded={false} className="p-3"><div className="text-[11px] text-slate-500 uppercase">Sites</div><div className="text-xl font-semibold">{preview.summary.sites}</div></Card>
            <Card padded={false} className="p-3"><div className="text-[11px] text-slate-500 uppercase">Installations</div><div className="text-xl font-semibold">{preview.summary.installations}</div></Card>
            <Card padded={false} className="p-3"><div className="text-[11px] text-slate-500 uppercase">Needs review</div><div className={`text-xl font-semibold ${reviewRows.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>{reviewRows.length}</div></Card>
          </div>

          <Tabs tabs={[{ key: 'preview', label: 'Grouping & sites' }, { key: 'review', label: 'Needs review', count: reviewRows.length }]} active={tab} onChange={(k) => setTab(k as any)} />

          {tab === 'preview' && (
            <Card>
              <div className="font-medium mb-2">Edit client names to merge or split</div>
              <div className="space-y-3 max-h-[500px] overflow-y-auto">
                {preview.groups.map((g: any, i: number) => (
                  <div key={`group-${i}`} className="border border-slate-200 rounded-lg p-2">
                    <div className="font-medium text-slate-900 text-sm mb-1">{g.parentName}</div>
                    {g.siteNames.map((site: string, j: number) => (
                      <div key={`site-${i}-${j}`} className="flex gap-2 items-center ml-2 mt-1">
                        <div className="flex-1 text-xs text-slate-600 truncate">{site}</div>
                        <input value={clientNames[site] ?? g.parentName} onChange={(e) => setClientNames({ ...clientNames, [site]: e.target.value })} className="w-44 border border-slate-300 rounded-lg px-2 py-1 text-xs" />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {tab === 'review' && (
            <Card>
              {reviewRows.length === 0 ? <EmptyState icon={CheckCircle2} title="All matched" description="Every row matched confidently." /> : (
                <div className="space-y-2">
                  {reviewRows.map((r: any, i: number) => (
                    <div key={i} className="flex gap-2 items-center border border-slate-200 rounded-lg p-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{r.rawName}</div>
                        <div className="text-xs text-slate-500">{r.blockHeader} · Qty {r.quantity}</div>
                      </div>
                      <select value={overrides[r.rawName] ?? ''} onChange={(e) => setOverrides({ ...overrides, [r.rawName]: e.target.value })} className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm max-w-[200px]">
                        <option value="">— skip —</option>
                        {dispensers.map((d: any) => <option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          <div className="flex justify-end gap-2">
            <Btn variant="secondary" onClick={() => setPreview(null)} disabled={loading}>Cancel</Btn>
            <Btn size="lg" onClick={confirm} disabled={loading}>Confirm import</Btn>
          </div>
        </>
      )}
    </div>
  );
}
