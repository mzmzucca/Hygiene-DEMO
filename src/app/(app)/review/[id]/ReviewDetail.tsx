'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, Btn, Badge, Textarea, Label } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { MapPin, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

export function ReviewDetail({ inspection }: any) {
  const router = useRouter();
  const toast = useToast();
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  const allGood = inspection.areaScores.every((s: any) => s.score === 'GOOD') && inspection.itemFlags.length === 0;

  async function decide(decision: 'APPROVED' | 'REJECTED') {
    if (decision === 'REJECTED' && !comment.trim()) { toast('Comment required for rejection', 'error'); return; }
    if (!confirm(`Are you sure you want to ${decision.toLowerCase()}?`)) return;
    setBusy(true);
    const r = await fetch(`/api/inspections/${inspection.visitId}/review`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, comment }),
    });
    if (!r.ok) { 
      const e = await r.json(); 
      toast(e.error ?? 'Failed to review', 'error'); 
      setBusy(false); 
      return; 
    }
    toast(`Inspection ${decision.toLowerCase()}`, 'success');
    router.push('/review');
  }

  async function fixGPS() {
    if (!confirm('Update site GPS to match the inspector\'s start location?')) return;
    setBusy(true);
    const r = await fetch(`/api/sites/${inspection.visit.site.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ latitude: inspection.startLat, longitude: inspection.startLng }),
    });
    setBusy(false);
    if (r.ok) toast('Site GPS updated successfully', 'success');
    else toast('Failed to update GPS', 'error');
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-semibold">{inspection.visit.site.client.name}</h1>
          <p className="text-slate-500">{inspection.visit.site.name}</p>
        </div>
        <Badge color={inspection.status === 'SUBMITTED' ? 'blue' : inspection.status === 'APPROVED' ? 'green' : 'red'} dot>
          {inspection.status.toLowerCase()}
        </Badge>
      </div>

      <Card>
        <div className="text-sm text-slate-600 space-y-1">
          <div><strong>Inspector:</strong> {inspection.inspector.name}</div>
          <div><strong>Submitted:</strong> {new Date(inspection.submittedAt).toLocaleString('pt-MZ')}</div>
          <div><strong>Distance:</strong> Started {inspection.startDistanceM?.toFixed(0) ?? '?'}m away, ended {inspection.endDistanceM?.toFixed(0) ?? '?'}m away.</div>
        </div>
        {inspection.gpsFlag && (
          <div className="mt-3 bg-red-50 border border-red-200 rounded-lg p-3">
            <div className="flex items-center gap-2 text-red-800 text-sm font-medium">
              <AlertTriangle className="w-4 h-4" /> GPS flagged (outside 200m radius)
            </div>
            {inspection.startLat && (
              <button onClick={fixGPS} className="text-xs text-red-700 underline mt-1 font-medium hover:text-red-900">
                Click here to update the site's GPS to this location
              </button>
            )}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="font-semibold mb-3">Area Scores</h2>
        {inspection.areaScores.map((s: any) => (
          <div key={s.id} className="flex justify-between items-center border-b last:border-0 py-2">
            <div>
              <div className="font-medium">{s.area.name}</div>
              {s.comment && <div className="text-xs text-slate-500">"{s.comment}"</div>}
            </div>
            <Badge color={s.score === 'GOOD' ? 'green' : s.score === 'BAD' ? 'red' : 'amber'}>{s.score}</Badge>
          </div>
        ))}
      </Card>

      {(inspection.itemFlags.length > 0 || inspection.replacements.length > 0 || inspection.readings.length > 0) && (
        <Card>
          <h2 className="font-semibold mb-3">Details</h2>
          {inspection.readings.map((r: any) => (
            <div key={r.id} className="text-sm py-1 flex justify-between">
              <span>{r.installation.dispenserModel.name}</span>
              <span className="text-slate-600">
                {r.batteryBars != null && `Battery: ${r.batteryBars}/3 `}
                {r.daysRemaining != null && `· Days: ${r.daysRemaining}`}
              </span>
            </div>
          ))}
          {inspection.replacements.map((r: any) => (
            <div key={r.id} className="text-sm py-1 flex justify-between text-brand-700">
              <span>{r.installation.dispenserModel.name} → {r.consumableModel.name}</span>
              <span>x{r.quantity}</span>
            </div>
          ))}
          {inspection.itemFlags.map((f: any) => (
            <div key={f.id} className="text-sm py-2 border-t mt-2">
              <div className="text-red-700 font-medium">Flag: {f.installation.dispenserModel.name}</div>
              <div>{f.note}</div>
              {f.photoPath && <img src={`/api/photos/${f.photoPath}`} className="h-20 rounded mt-1" alt="flag" />}
            </div>
          ))}
        </Card>
      )}

      <Card>
        <Label>Supervisor Comment</Label>
        <Textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Explain what needs to be fixed if rejecting..." />
        
        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          {allGood && (
            <Btn onClick={() => decide('APPROVED')} disabled={busy} className="flex-1 bg-emerald-600 hover:bg-emerald-700">
              <CheckCircle2 className="w-4 h-4 mr-2" /> Approve All (All Good)
            </Btn>
          )}
          {!allGood && (
            <Btn onClick={() => decide('APPROVED')} disabled={busy} variant="primary" className="flex-1">
              Approve
            </Btn>
          )}
          <Btn onClick={() => decide('REJECTED')} disabled={busy} variant="danger" className="flex-1">
            <XCircle className="w-4 h-4 mr-2" /> Reject
          </Btn>
        </div>
      </Card>
    </div>
  );
}
