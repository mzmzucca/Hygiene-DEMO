import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { Card, Badge } from '@/components/ui';

export default async function Page() {
  const s = await getSession();
  if (!s || s.role !== 'INSPECTOR') redirect('/dashboard');
  const visits = await prisma.visit.findMany({ where: { assignedInspectorId: s.userId }, select: { siteId: true } });
  const siteIds = [...new Set(visits.map((v) => v.siteId))];
  const alerts = await prisma.alert.findMany({
    where: { siteId: { in: siteIds }, status: { in: ['OPEN', 'ACKNOWLEDGED'] }, archivedAt: null },
    include: { site: { include: { client: true } }, installation: { include: { dispenserModel: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Alerts on my sites</h1>
      {alerts.length === 0 && <p className="text-slate-500">No open alerts.</p>}
      {alerts.map((a) => (
        <Card key={a.id}>
          <div className="font-medium">{a.site.client.name} — {a.site.name}</div>
          <div className="text-sm text-slate-500">{a.type} — {a.installation.dispenserModel.name} (value {a.value})</div>
          <Badge color="amber">{a.status}</Badge>
        </Card>
      ))}
    </div>
  );
}
