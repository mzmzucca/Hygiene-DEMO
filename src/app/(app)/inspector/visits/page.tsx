import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import Link from 'next/link';
import { Card, Badge, PageHeader } from '@/components/ui';
import { Calendar, ArrowRight, Navigation, AlertTriangle, Clock } from 'lucide-react';

export default async function Page() {
  const s = await getSession();
  if (!s || s.role !== 'INSPECTOR') redirect('/dashboard');
  const visits = await prisma.visit.findMany({
    where: { assignedInspectorId: s.userId, archivedAt: null },
    include: { site: { include: { client: true } }, inspection: true },
    orderBy: [{ plannedDate: 'asc' }],
    take: 100,
  });

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(startOfDay); endOfDay.setDate(endOfDay.getDate() + 1);

  const needsAction = visits.filter((v) => v.status === 'REJECTED' || (v.status === 'IN_PROGRESS' && v.inspection?.reviewComment));
  const overdue = visits.filter((v) => new Date(v.plannedDate) < now && !['APPROVED', 'SUBMITTED', 'CANCELLED', 'REJECTED'].includes(v.status) && new Date(v.plannedDate) < startOfDay);
  const today = visits.filter((v) => new Date(v.plannedDate) >= startOfDay && new Date(v.plannedDate) < endOfDay && !['APPROVED', 'SUBMITTED', 'REJECTED'].includes(v.status));
  const upcoming = visits.filter((v) => new Date(v.plannedDate) >= endOfDay && !['APPROVED', 'SUBMITTED', 'REJECTED'].includes(v.status));
  const completed = visits.filter((v) => ['APPROVED', 'SUBMITTED'].includes(v.status));

  return (
    <div className="space-y-5">
      <PageHeader title="My visits" description={`${today.length} today · ${upcoming.length} upcoming`} icon={Calendar} />

      {needsAction.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-wide text-red-600 font-semibold mb-1.5 flex items-center gap-1"><AlertTriangle className="w-3 h-3"/> Needs Action</div>
          {needsAction.map((v) => <VisitCard key={v.id} v={v} type="rejected" />)}
        </div>
      )}

      {overdue.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-wide text-amber-600 font-semibold mb-1.5 flex items-center gap-1"><Clock className="w-3 h-3"/> Overdue</div>
          {overdue.map((v) => <VisitCard key={v.id} v={v} type="overdue" />)}
        </div>
      )}

      {today.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500 font-semibold mb-1.5">Today</div>
          {today.map((v) => <VisitCard key={v.id} v={v} />)}
        </div>
      )}

      {upcoming.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500 font-semibold mb-1.5">Upcoming</div>
          {upcoming.map((v) => <VisitCard key={v.id} v={v} />)}
        </div>
      )}

      {completed.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500 font-semibold mb-1.5 mt-4">Completed</div>
          {completed.slice(0, 5).map((v) => <VisitCard key={v.id} v={v} />)}
        </div>
      )}
    </div>
  );
}

function VisitCard({ v, type }: { v: any; type?: 'rejected' | 'overdue' }) {
  const mapsUrl = v.site.latitude && v.site.longitude ? `https://www.google.com/maps/dir/?api=1&destination=${v.site.latitude},${v.site.longitude}` : null;
  const actionLabel = v.status === 'REJECTED' ? 'Fix & Resubmit' : v.status === 'SUBMITTED' ? 'View' : v.inspection ? 'Continue' : 'Start';
  const date = new Date(v.plannedDate);
  
  const bg = type === 'rejected' ? 'border-red-200 bg-red-50/30' : type === 'overdue' ? 'border-amber-200 bg-amber-50/30' : '';

  return (
    <Card className={`mb-2 ${bg}`}>
      <div className="flex justify-between items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-medium text-slate-900 truncate">{v.site.client.name}</div>
          <div className="text-sm text-slate-600 truncate">{v.site.name}</div>
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            <Badge color={v.status === 'APPROVED' ? 'green' : v.status === 'REJECTED' ? 'red' : v.status === 'SUBMITTED' ? 'blue' : 'slate'} dot>{v.status.replace('_', ' ').toLowerCase()}</Badge>
            <span className="text-xs text-slate-500">{date.toLocaleDateString('pt-MZ', { day: 'numeric', month: 'short' })}</span>
            {v.inspection?.gpsFlag && <Badge color="amber">GPS flag</Badge>}
          </div>
        </div>
        <div className="flex flex-col gap-1.5 shrink-0">
          {v.status !== 'SUBMITTED' && v.status !== 'APPROVED' && (
            <Link href={`/inspector/visits/${v.id}`} className={`inline-flex items-center gap-1 text-white px-3 py-2 rounded-lg text-sm font-medium min-h-[40px] ${type === 'rejected' ? 'bg-red-600 hover:bg-red-700' : 'bg-brand-600 hover:bg-brand-700'}`}>
              {actionLabel}<ArrowRight className="w-4 h-4" />
            </Link>
          )}
          {mapsUrl && (
            <a href={mapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg text-xs min-h-[40px]">
              <Navigation className="w-3.5 h-3.5" />Map
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}
