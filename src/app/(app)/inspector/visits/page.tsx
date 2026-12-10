import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import Link from 'next/link';
import { Card, Badge, PageHeader, EmptyState } from '@/components/ui';
import { Calendar, ArrowRight, MapPin, Navigation } from 'lucide-react';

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
  const active = visits.filter((v) => !['APPROVED', 'CANCELLED'].includes(v.status));
  const past = visits.filter((v) => v.status === 'APPROVED');
  const overdue = active.filter((v) => new Date(v.plannedDate) < now && v.status !== 'SUBMITTED');

  return (
    <div className="space-y-4">
      <PageHeader title="My visits" description={`${active.length} to do · ${past.length} done`} icon={Calendar} />

      {overdue.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-wide text-red-600 font-semibold mb-1.5">Overdue</div>
          {overdue.map((v) => <VisitCard key={v.id} v={v} overdue />)}
        </div>
      )}

      {active.filter((v) => !overdue.includes(v)).length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500 font-semibold mb-1.5">Upcoming</div>
          {active.filter((v) => !overdue.includes(v)).map((v) => <VisitCard key={v.id} v={v} />)}
        </div>
      )}

      {active.length === 0 && (
        <Card><EmptyState icon={CheckCircleIcon} title="All caught up" description="You have no pending visits." /></Card>
      )}

      {past.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500 font-semibold mb-1.5 mt-2">Completed</div>
          {past.slice(0, 5).map((v) => <VisitCard key={v.id} v={v} />)}
        </div>
      )}
    </div>
  );
}
function CheckCircleIcon({ className }: { className?: string }) { return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>; }

function VisitCard({ v, overdue }: { v: any; overdue?: boolean }) {
  const mapsUrl = v.site.latitude && v.site.longitude ? `https://www.google.com/maps/dir/?api=1&destination=${v.site.latitude},${v.site.longitude}` : null;
  const actionLabel = v.status === 'REJECTED' ? 'Fix' : v.status === 'SUBMITTED' ? 'View' : v.inspection ? 'Continue' : 'Start';
  const date = new Date(v.plannedDate);
  return (
    <Card className={`mb-2 ${overdue ? 'border-red-200 bg-red-50/30' : ''}`}>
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
            <Link href={`/inspector/visits/${v.id}`} className="inline-flex items-center gap-1 bg-brand-600 hover:bg-brand-700 text-white px-3 py-2 rounded-lg text-sm font-medium min-h-[40px]">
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
