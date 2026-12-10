'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, Btn, Input, Badge, PageHeader } from '@/components/ui';
import { useToast } from '@/components/Toast';
import {
  Camera, ChevronDown, ChevronUp, MapPin, AlertTriangle, CheckCircle2,
  Plus, Trash2, Battery, Timer, Package,
} from 'lucide-react';

type Visit = {
  id: string; status: string;
  site: { id: string; name: string; latitude?: number | null; longitude?: number | null; address?: string | null; client: { name: string }; areas: any[] };
  inspection: null | {
    id: string; status: string; gpsFlag: boolean; reviewComment?: string | null;
    startDistanceM?: number | null;
    areaScores: any[]; itemFlags: any[]; readings: any[]; replacements: any[];
  };
};

function getGPS(): Promise<{ lat: number; lng: number; accuracy?: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('GPS not available in this browser'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => reject(new Error(e.code === 1 ? 'Location permission denied. Enable GPS to continue.' : 'Unable to get your location. Try again.')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  });
}

export function InspectionForm({ visit }: { visit: Visit }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(!!visit.inspection);
  const [scores, setScores] = useState<Record<string, 'GOOD' | 'BAD' | 'REFILL'>>({});
  const [readings, setReadings] = useState<Record<string, { batteryBars?: number; daysRemaining?: number }>>({});
  const [replacements, setReplacements] = useState<{ installationId: string; consumableModelId: string; quantity: number }[]>([]);
  const [flags, setFlags] = useState<{ installationId: string; note: string; photoPath?: string }[]>([]);

  useEffect(() => {
    if (!visit.inspection) return;
    const s: any = {}; visit.inspection.areaScores.forEach((x: any) => { s[x.areaId] = x.score; });
    setScores(s);
    const r: any = {}; visit.inspection.readings.forEach((x: any) => { r[x.installationId] = { batteryBars: x.batteryBars ?? undefined, daysRemaining: x.daysRemaining ?? undefined }; });
    setReadings(r);
    setReplacements(visit.inspection.replacements.map((x: any) => ({ installationId: x.installationId, consumableModelId: x.consumableModelId, quantity: x.quantity })));
    setFlags(visit.inspection.itemFlags.map((x: any) => ({ installationId: x.installationId, note: x.note, photoPath: x.photoPath ?? undefined })));
  }, [visit.inspection]);

  // Auto-Save Feature
  useEffect(() => {
    if (!started || visit.inspection?.status === 'SUBMITTED' || visit.inspection?.status === 'APPROVED') return;
    const draft = { scores, readings, replacements, flags };
    sessionStorage.setItem(`draft_${visit.id}`, JSON.stringify(draft));
  }, [scores, readings, replacements, flags, started, visit.id]);

  useEffect(() => {
    const draftStr = sessionStorage.getItem(`draft_${visit.id}`);
    if (draftStr && Object.keys(scores).length === 0) {
      const d = JSON.parse(draftStr);
      setScores(d.scores || {});
      setReadings(d.readings || {});
      setReplacements(d.replacements || []);
      setFlags(d.flags || []);
    }
  }, []);

  const scored = Object.keys(scores).length;
  const total = visit.site.areas.length;
  const progress = total === 0 ? 0 : Math.round((scored / total) * 100);

  async function start() {
    setBusy(true);
    try {
      const g = await getGPS();
      const r = await fetch(`/api/inspections/${visit.id}/start`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(g),
      });
      
      if (!r.ok) { 
        if (r.status === 404) { toast('API route missing. Please restart the server.', 'error'); return; }
        const text = await r.text();
        try { const e = JSON.parse(text); toast(e.error ?? 'Failed to start', 'error'); } catch { toast('Server error: ' + r.status, 'error'); }
        return; 
      }
      
      const data = await r.json();
      setStarted(true);
      if (data.gpsFlag) toast('GPS flag set — you may be far from the site', 'error');
      else toast('Inspection started', 'success');
      router.refresh();
    } catch (e: any) { 
      toast(e.message ?? 'GPS required', 'error'); 
    } finally { 
      setBusy(false); 
    }
  }

  async function submit() {
    const missing = visit.site.areas.filter((a: any) => !scores[a.id]);
    if (missing.length > 0) { toast(`Score all areas. Missing: ${missing.map((a: any) => a.name).join(', ')}`, 'error'); return; }
    if (!confirm('Submit inspection? You cannot edit it after this.')) return;
    setBusy(true);
    try {
      const g = await getGPS();
      const payload = {
        areaScores: Object.entries(scores).map(([areaId, score]) => ({ areaId, score })),
        readings: Object.entries(readings).map(([installationId, r]) => ({ installationId, batteryBars: r.batteryBars ?? null, daysRemaining: r.daysRemaining ?? null })),
        replacements: replacements.map((r) => ({ ...r, note: '' })),
        itemFlags: flags.map((f) => ({ ...f, photoPath: f.photoPath ?? null })),
        gps: g,
      };
      const res = await fetch(`/api/inspections/${visit.id}/submit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      
      if (!res.ok) { 
        const text = await res.text();
        try { const e = JSON.parse(text); toast(e.error ?? 'Failed to submit', 'error'); } catch { toast('Server error: ' + res.status, 'error'); }
        return; 
      }
      
      sessionStorage.removeItem(`draft_${visit.id}`);
      toast('Submitted — waiting for supervisor review', 'success');
      router.push('/inspector/visits');
    } catch (e: any) { 
      toast(e.message ?? 'GPS required', 'error'); 
    } finally { 
      setBusy(false); 
    }
  }

  if (!started) {
    return (
      <div className="max-w-lg mx-auto">
        <PageHeader title={visit.site.client.name} description={visit.site.name} icon={MapPin} />
        {visit.inspection?.reviewComment && (
          <Card className="mb-3 border-amber-200 bg-amber-50">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <div className="font-medium text-amber-900 text-sm">Supervisor rejected this inspection</div>
                <div className="text-sm text-amber-800 mt-1">{visit.inspection.reviewComment}</div>
              </div>
            </div>
          </Card>
        )}
        <Card>
          <div className="text-center py-6">
            <div className="mx-auto w-14 h-14 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center mb-3"><MapPin className="w-7 h-7" /></div>
            <div className="font-medium text-slate-900">Location required</div>
            <div className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">We need your GPS position to record where this inspection starts. Your location is only used to verify you're at the site.</div>
            <Btn onClick={start} loading={busy} size="lg" className="mt-4 w-full sm:w-auto">Start inspection</Btn>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader
        title={visit.site.client.name}
        description={`${visit.site.name} · ${visit.site.address ?? ''}`}
        icon={MapPin}
      />

      {visit.inspection?.reviewComment && (
        <Card className="mb-3 border-amber-200 bg-amber-50">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <div className="font-medium text-amber-900 text-sm">Needs fixes</div>
              <div className="text-sm text-amber-800 mt-1">{visit.inspection.reviewComment}</div>
            </div>
          </div>
        </Card>
      )}

      {visit.inspection?.gpsFlag && (
        <Card className="mb-3 border-red-200 bg-red-50">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
            <div>
              <div className="font-medium text-red-900 text-sm">GPS flag</div>
              <div className="text-sm text-red-800 mt-1">
                {visit.inspection.startDistanceM == null
                  ? 'This site has no GPS coordinates set. Ask your supervisor to update the site location.'
                  : `You started ${Math.round(visit.inspection.startDistanceM)}m away from the site (limit 200m).`}
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="sticky top-[56px] md:top-0 z-10 bg-slate-50/95 backdrop-blur pt-2 pb-3 -mx-4 px-4">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-slate-600 font-medium">Progress</span>
          <span className="text-slate-500">{scored}/{total} areas</span>
        </div>
        <div className="w-full bg-slate-200 rounded-full h-2">
          <div className="bg-brand-600 h-2 rounded-full transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="space-y-3">
        {visit.site.areas.map((a: any) => (
          <AreaCard key={a.id} area={a}
            score={scores[a.id]}
            onScore={(s) => setScores({ ...scores, [a.id]: s })}
            readings={readings} setReadings={setReadings}
            replacements={replacements} setReplacements={setReplacements}
            flags={flags} setFlags={setFlags}
          />
        ))}
      </div>

      <div className="sticky bottom-20 md:bottom-4 mt-4 z-10">
        <Btn onClick={submit} loading={busy} size="lg" className="w-full shadow-lg">Submit inspection</Btn>
      </div>
    </div>
  );
}

function AreaCard({ area, score, onScore, readings, setReadings, replacements, setReplacements, flags, setFlags }: any) {
  const [showMore, setShowMore] = useState(false);
  const compat = useMemo(() => {
    const m: any = {};
    for (const i of area.installations) m[i.id] = i.dispenserModel.compatibilities.map((c: any) => c.consumableModel);
    return m;
  }, [area.installations]);
  const withBattery = area.installations.filter((i: any) => i.dispenserModel.hasBattery);
  const withCountdown = area.installations.filter((i: any) => i.dispenserModel.hasCountdown);
  const areaReplacements = replacements.filter((r: any) => area.installations.some((i: any) => i.id === r.installationId));
  const areaFlags = flags.filter((f: any) => area.installations.some((i: any) => i.id === f.installationId));
  const hasDetails = withBattery.length > 0 || withCountdown.length > 0;

  return (
    <Card>
      <div className="flex justify-between items-start mb-3">
        <div className="min-w-0">
          <div className="font-semibold text-slate-900 truncate">{area.name}</div>
          <div className="text-xs text-slate-500">{area.installations.length} item{area.installations.length !== 1 ? 's' : ''}</div>
        </div>
        {score && <Badge color={score === 'GOOD' ? 'green' : score === 'BAD' ? 'red' : 'amber'} dot>{score.toLowerCase()}</Badge>}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button onClick={() => onScore('GOOD')} className={`py-3.5 rounded-lg font-medium transition active:scale-[0.98] min-h-[52px] border-2 ${score === 'GOOD' ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-white border-emerald-200 text-emerald-700 hover:border-emerald-400'}`}>
          <CheckCircle2 className="w-4 h-4 mx-auto mb-0.5" />
          <span className="text-xs">Good</span>
        </button>
        <button onClick={() => onScore('BAD')} className={`py-3.5 rounded-lg font-medium transition active:scale-[0.98] min-h-[52px] border-2 ${score === 'BAD' ? 'bg-red-600 text-white border-red-600 shadow-sm' : 'bg-white border-red-200 text-red-700 hover:border-red-400'}`}>
          <AlertTriangle className="w-4 h-4 mx-auto mb-0.5" />
          <span className="text-xs">Bad</span>
        </button>
        <button onClick={() => onScore('REFILL')} className={`py-3.5 rounded-lg font-medium transition active:scale-[0.98] min-h-[52px] border-2 ${score === 'REFILL' ? 'bg-amber-500 text-white border-amber-500 shadow-sm' : 'bg-white border-amber-200 text-amber-700 hover:border-amber-400'}`}>
          <Package className="w-4 h-4 mx-auto mb-0.5" />
          <span className="text-xs">Refill</span>
        </button>
      </div>

      {(hasDetails || areaFlags.length > 0 || areaReplacements.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {areaFlags.length > 0 && <Badge color="red">{areaFlags.length} flag{areaFlags.length > 1 ? 's' : ''}</Badge>}
          {areaReplacements.length > 0 && <Badge color="amber">{areaReplacements.length} replacement{areaReplacements.length > 1 ? 's' : ''}</Badge>}
        </div>
      )}

      <button onClick={() => setShowMore(!showMore)} className="mt-3 flex items-center gap-1 text-sm text-brand-600 hover:text-brand-700 font-medium">
        {showMore ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        {showMore ? 'Hide details' : 'Readings, replacements & flags'}
      </button>

      {showMore && (
        <div className="mt-4 space-y-4 pt-4 border-t border-slate-100">
          {withBattery.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2"><Battery className="w-4 h-4" />Battery</div>
              {withBattery.map((i: any) => (
                <div key={i.id} className="mb-2">
                  <div className="text-xs text-slate-600 mb-1.5">{i.dispenserModel.name} ×{i.quantity}</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[0, 1, 2, 3].map((b) => (
                      <button key={b} onClick={() => setReadings({ ...readings, [i.id]: { ...readings[i.id], batteryBars: b } })}
                        className={`py-3 rounded-lg border-2 font-semibold transition min-h-[48px] ${readings[i.id]?.batteryBars === b ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-slate-200 text-slate-700 hover:border-brand-300'}`}>
                        {b}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {withCountdown.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2"><Timer className="w-4 h-4" />Days remaining</div>
              {withCountdown.map((i: any) => (
                <div key={i.id} className="flex items-center gap-2 mb-1.5">
                  <span className="text-xs text-slate-600 flex-1 truncate">{i.dispenserModel.name} ×{i.quantity}</span>
                  <Input type="number" min={0} placeholder="days" value={readings[i.id]?.daysRemaining ?? ''}
                    onChange={(e) => setReadings({ ...readings, [i.id]: { ...readings[i.id], daysRemaining: Number(e.target.value) } })}
                    className="max-w-[100px] !py-2 !text-sm" />
                </div>
              ))}
            </div>
          )}

          <ReplacementSection area={area} compat={compat} replacements={replacements} setReplacements={setReplacements} />
          <FlagSection area={area} flags={flags} setFlags={setFlags} />
        </div>
      )}
    </Card>
  );
}

function ReplacementSection({ area, compat, replacements, setReplacements }: any) {
  const [instId, setInstId] = useState('');
  const [consumableId, setConsumableId] = useState('');
  const areaReplacements = replacements.filter((r: any) => area.installations.some((i: any) => i.id === r.installationId));
  const options = instId ? (compat[instId] ?? []) : [];

  function add() {
    if (!instId || !consumableId) return;
    setReplacements([...replacements, { installationId: instId, consumableModelId: consumableId, quantity: 1 }]);
    setConsumableId('');
  }
  function remove(idx: number) {
    const target = areaReplacements[idx];
    setReplacements(replacements.filter((r: any) => r !== target));
  }

  return (
    <div>
      <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2"><Package className="w-4 h-4" />Replacements</div>
      {areaReplacements.map((r: any, idx: number) => {
        const inst = area.installations.find((i: any) => i.id === r.installationId);
        const c = (compat[r.installationId] ?? []).find((x: any) => x.id === r.consumableModelId);
        return (
          <div key={idx} className="flex items-center gap-2 bg-slate-50 rounded-lg px-3 py-2 mb-1.5 text-sm">
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{c?.name}</div>
              <div className="text-xs text-slate-500 truncate">for {inst?.dispenserModel.name}</div>
            </div>
            <input type="number" min={1} value={r.quantity} onChange={(e) => {
              const next = [...replacements]; next[replacements.indexOf(r)] = { ...r, quantity: Number(e.target.value) }; setReplacements(next);
            }} className="w-14 border border-slate-300 rounded px-2 py-1 text-center text-sm" />
            <button onClick={() => remove(idx)} className="p-1.5 text-red-600 hover:bg-red-50 rounded"><Trash2 className="w-4 h-4" /></button>
          </div>
        );
      })}
      {area.installations.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5 mt-2">
          <select value={instId} onChange={(e) => { setInstId(e.target.value); setConsumableId(''); }} className="border border-slate-300 rounded-lg px-2 py-2 text-sm">
            <option value="">+ dispenser</option>
            {area.installations.map((i: any) => <option key={i.id} value={i.id}>{i.dispenserModel.name}</option>)}
          </select>
          <select value={consumableId} onChange={(e) => setConsumableId(e.target.value)} disabled={!instId} className="border border-slate-300 rounded-lg px-2 py-2 text-sm disabled:bg-slate-100">
            <option value="">consumable</option>
            {options.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
      {instId && <Btn size="sm" variant="secondary" onClick={add} icon={Plus} className="mt-1.5 w-full">Add replacement</Btn>}
    </div>
  );
}

function FlagSection({ area, flags, setFlags }: any) {
  const [instId, setInstId] = useState('');
  const [note, setNote] = useState('');
  const [photoPath, setPhotoPath] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const areaFlags = flags.filter((f: any) => area.installations.some((i: any) => i.id === f.installationId));

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast('Max 5 MB', 'error'); return; }
    setUploading(true);
    try {
      const fd = new FormData(); fd.append('file', f);
      const r = await fetch('/api/inspections/upload', { method: 'POST', body: fd });
      if (!r.ok) { const j = await r.json(); toast(j.error ?? 'Upload failed', 'error'); return; }
      const j = await r.json(); setPhotoPath(j.photoPath);
      toast('Photo attached', 'success');
    } finally { setUploading(false); e.target.value = ''; }
  }
  function add() {
    if (!instId || !note.trim()) return;
    setFlags([...flags, { installationId: instId, note: note.trim(), photoPath }]);
    setInstId(''); setNote(''); setPhotoPath(undefined);
  }
  function remove(idx: number) { const target = areaFlags[idx]; setFlags(flags.filter((f: any) => f !== target)); }

  return (
    <div>
      <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-2"><AlertTriangle className="w-4 h-4" />Flag a product</div>
      {areaFlags.map((f: any, idx: number) => (
        <div key={idx} className="flex items-start gap-2 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-1.5 text-sm">
          <div className="flex-1 min-w-0">
            <div className="font-medium text-red-900 truncate">{f.note}</div>
            {f.photoPath && <img src={`/api/photos/${f.photoPath}`} alt="" className="w-14 h-14 object-cover rounded mt-1.5" />}
          </div>
          <button onClick={() => remove(idx)} className="p-1 text-red-600"><Trash2 className="w-4 h-4" /></button>
        </div>
      ))}
      {area.installations.length > 0 && (
        <div className="space-y-1.5 mt-2">
          <select value={instId} onChange={(e) => setInstId(e.target.value)} className="w-full border border-slate-300 rounded-lg px-2 py-2 text-sm">
            <option value="">+ choose dispenser</option>
            {area.installations.map((i: any) => <option key={i.id} value={i.id}>{i.dispenserModel.name}</option>)}
          </select>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (e.g. broken lid)" className="w-full border border-slate-300 rounded-lg px-2 py-2 text-sm" />
          <div className="flex gap-1.5">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} />
            <Btn size="sm" variant="secondary" onClick={() => fileRef.current?.click()} loading={uploading} icon={Camera}>{photoPath ? 'Photo attached' : 'Add photo'}</Btn>
            <Btn size="sm" variant="secondary" onClick={add} icon={Plus} className="flex-1">Add flag</Btn>
          </div>
          {photoPath && <img src={`/api/photos/${photoPath}`} alt="" className="w-20 h-20 object-cover rounded-lg" />}
        </div>
      )}
    </div>
  );
}
