'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, Btn, Badge, Textarea, Label, Toast } from '@/components/ui';

export function ReviewDetail({ inspection }: any) {
  const router = useRouter();
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ msg: string; kind: 'info' | 'error' } | null>(null);

  async function decide(decision: 'APPROVED' | 'REJECTED') {
    if (decision === 'REJECTED' && !comment.trim()) { setToast({ msg: 'Comment required for rejection', kind: 'error' }); return; }
    if (!confirm(`${decision}?`)) return;
    setBusy(true);
    const r = await fetch(`/api/inspections/${inspection.visitId}/review`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, comment }),
    });
    if (!r.ok) { const e = await r.json(); setToast({ msg: e.error ?? 'Failed', kind: 'error' }); setBusy(false); return; }
    router.push('/review');
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <h1 className="text-2xl font-semibold">Review inspection</h1>
      <Card>
        <div className="text-lg font-medium">{inspection.visit.site.client.name} — {inspection.visit.site.name}</div>
        <div className="text-sm text-slate-500">Inspector: {inspection.inspector.name}</div>
        <div className="text-sm text-slate-500">Started: {inspection.startedAt && new Date(inspection.startedAt).toLocaleString('pt-MZ')}</div>
        <div className="text-sm text-slate-500">Submitted: {inspection.submittedAt && new Date(inspection.submittedAt).toLocaleString('pt-MZ')}</div>
        <div className="text-sm text-slate-500">Start distance: {inspection.startDistanceM?.toFixed(0) ?? '—'} m · End distance: {inspection.endDistanceM?.toFixed(0) ?? '—'} m</div>
        {inspection.gpsFlag && <div className="text-red-600 font-medium mt-2">⚠ GPS flagged</div>}
      </Card>

      <Card>
        <h2 className="font-semibold mb-2">Area scores</h2>
        {inspection.areaScores.map((s: any) => (
          <div key={s.id} className="flex justify-between border-b last:border-0 py-2">
            <div>{s.area.name} {s.comment && <span className="text-xs text-slate-500">— {s.comment}</span>}</div>
            <Badge color={s.score === 'GOOD' ? 'green' : s.score === 'BAD' ? 'red' : 'amber'}>{s.score}</Badge>
          </div>
        ))}
      </Card>

      {inspection.itemFlags.length > 0 && (
        <Card>
          <h2 className="font-semibold mb-2">Flags</h2>
          {inspection.itemFlags.map((f: any) => (
            <div key={f.id} className="text-sm py-1">
              <strong>{f.installation.dispenserModel.name}</strong> — {f.note}
              {f.photoPath && <div className="text-xs text-slate-500">{f.photoPath}</div>}
            </div>
          ))}
        </Card>
      )}

      {inspection.readings.length > 0 && (
        <Card>
          <h2 className="font-semibold mb-2">Readings</h2>
          {inspection.readings.map((r: any) => (
            <div key={r.id} className="text-sm py-1">
              {r.installation.dispenserModel.name}
              {r.batteryBars != null && ` · battery ${r.batteryBars}/3`}
              {r.daysRemaining != null && ` · ${r.daysRemaining} days`}
            </div>
          ))}
        </Card>
      )}

      {inspection.replacements.length > 0 && (
        <Card>
          <h2 className="font-semibold mb-2">Replacements</h2>
          {inspection.replacements.map((r: any) => (
            <div key={r.id} className="text-sm py-1">
              {r.installation.dispenserModel.name} → {r.consumableModel.name} × {r.quantity}
            </div>
          ))}
        </Card>
      )}

      <Card>
        <Label>Comment</Label>
        <Textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
        <div className="mt-3 flex gap-2">
          <Btn onClick={() => decide('APPROVED')} disabled={busy}>Approve</Btn>
          <Btn variant="danger" onClick={() => decide('REJECTED')} disabled={busy}>Reject</Btn>
        </div>
      </Card>

      {toast && <Toast message={toast.msg} kind={toast.kind} onClose={() => setToast(null)} />}
    </div>
  );
}
