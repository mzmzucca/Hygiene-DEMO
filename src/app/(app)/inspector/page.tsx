import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import Link from 'next/link';
import { Card, Badge, PageHeader, EmptyState } from '@/components/ui';
import { MapPin, ArrowRight, CheckCircle2, Clock } from 'lucide-react';

export default async function Page() {
  const s = await getSession();
  if (!s || s.role !== 'INSPECTOR') redirect('/dashboard');

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(startOfDay); endOfDay.setDate(endOfDay.getDate() + 1);
  const weekStart = new Date(startOfDay); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));

  const [todayVisits, weekSubmissions, openAlerts, pendingCount] = await Promise.all([
    prisma.visit.findMany({
      where: { assignedInspectorId: s.userId, archivedAt: null, plannedDate: { gte: startOfDay, lt: endOfDay } },
      include: { site: { include: { client: true } }, inspection: true },
      orderBy: { plannedDate: 'asc' },
    }),
    prisma.inspection.count({ where: { inspectorId: s.userId, submittedAt: { gte: weekStart }, status: { in: ['SUBMITTED', 'APPROVED', 'REJECTED'] } } }),
    prisma.visit.findMany({ where: { assignedInspectorId: s.userId, archivedAt: null }, select: { siteId: true } }).then(async (v) => {
      const ids = [...new Set(v.map((x) => x.siteId))];
      return ids.length === 0 ? 0 : prisma.alert.count({ where: { siteId: { in: ids }, status: 'OPEN', archivedAt: null } });
    }),
    prisma.visit.count({ where: { assignedInspectorId: s.userId, archivedAt: null, status: { in: ['SCHEDULED', 'IN_PROGRESS', 'REJECTED'] } } }),
  ]);

  const firstVisit = todayVisits[0];

  return (
    <div className="space-y-4">
      <PageHeader title={`Hi, ${s.name.split(' ')[0]}`} description={now.toLocaleDateString('pt-MZ', { weekday: 'long', day: 'numeric', month: 'long' })} icon={MapPin} />

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Card padded={false} className="p-3 sm:p-4">
          <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-medium uppercase tracking-wide"><Clock className="w-3.5 h-3.5" />Today</div>
          <div className="text-2xl font-semibold mt-1 tabular-nums">{todayVisits.length}</div>
        </Card>
        <Card padded={false} className="p-3 sm:p-4">
          <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-medium uppercase tracking-wide"><CheckCircle2 className="w-3.5 h-3.5" />This week</div>
          <div className="text-2xl font-semibold mt-1 tabular-nums">{weekSubmissions}</div>
        </Card>
        <Card padded={false} className="p-3 sm:p-4">
          <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-medium uppercase tracking-wide">Alerts</div>
          <div className="text-2xl font-semibold mt-1 tabular-nums">{openAlerts}</div>
        </Card>
      </div>

      {firstVisit && (
        <Link href={`/inspector/visits/${firstVisit.id}`}>
          <Card className="bg-gradient-to-br from-brand-600 to-brand-700 !border-brand-500 text-white hover:shadow-lg transition cursor-pointer">
            <div className="text-xs uppercase tracking-wide text-brand-100 font-medium mb-1">Next visit</div>
            <div className="text-lg font-semibold">{firstVisit.site.client.name}</div>
            <div className="text-sm text-brand-100">{firstVisit.site.name}</div>
            <div className="mt-3 flex items-center justify-between">
              <div className="text-sm">{firstVisit.site.address ?? '—'}</div>
              <span className="bg-white/20 backdrop-blur px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1">
                {firstVisit.status === 'REJECTED' ? 'Fix' : firstVisit.inspection ? 'Continue' : 'Start'}
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </Card>
        </Link>
      )}

      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-slate-900">Today's visits</h2>
          <Link href="/inspector/visits" className="text-sm text-brand-600 hover:text-brand-700 font-medium">See all</Link>
        </div>
        {todayVisits.length === 0 ? (
          <Card><EmptyState icon={CheckCircle2} title="No visits today" description={pendingCount > 0 ? `You have ${pendingCount} pending visit${pendingCount === 1 ? '' : 's'}.` : 'Enjoy your day off.'} /></Card>
        ) : todayVisits.map((v) => (
          <Link key={v.id} href={`/inspector/visits/${v.id}`}>
            <Card className="mb-2 hover:border-brand-300 hover:shadow-md transition cursor-pointer">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-medium text-slate-900">{v.site.client.name} — {v.site.name}</div>
                  <div className="text-sm text-slate-500 mt-0.5">{v.site.address ?? '—'}</div>
                </div>
                <Badge color={v.status === 'APPROVED' ? 'green' : v.status === 'REJECTED' ? 'red' : v.status === 'SUBMITTED' ? 'blue' : 'slate'}>{v.status.replace('_', ' ').toLowerCase()}</Badge>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
