import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { Card, Badge, PageHeader, EmptyState } from '@/components/ui';
import { History } from 'lucide-react';

export default async function Page() {
  const s = await getSession();
  if (!s || s.role !== 'INSPECTOR') redirect('/dashboard');
  const inspections = await prisma.inspection.findMany({
    where: { inspectorId: s.userId, status: { in: ['SUBMITTED', 'APPROVED', 'REJECTED'] } },
    include: { visit: { include: { site: { include: { client: true } } } } },
    orderBy: { submittedAt: 'desc' },
    take: 100,
  });
  return (
    <div className="space-y-3">
      <PageHeader title="My history" description={`${inspections.length} submission${inspections.length === 1 ? '' : 's'}`} icon={History} />
      {inspections.length === 0 && <Card><EmptyState icon={History} title="No submissions yet" description="Complete a visit to see it here." /></Card>}
      {inspections.map((i) => (
        <Card key={i.id}>
          <div className="flex justify-between items-start gap-3">
            <div className="min-w-0">
              <div className="font-medium truncate">{i.visit.site.client.name}</div>
              <div className="text-sm text-slate-500 truncate">{i.visit.site.name}</div>
              <div className="text-xs text-slate-400 mt-1">{i.submittedAt && new Date(i.submittedAt).toLocaleString('pt-MZ')}</div>
              {i.reviewComment && <div className="text-xs text-amber-700 bg-amber-50 rounded px-2 py-1 mt-1.5">💬 {i.reviewComment}</div>}
            </div>
            <Badge color={i.status === 'APPROVED' ? 'green' : i.status === 'REJECTED' ? 'red' : 'blue'} dot>{i.status.toLowerCase()}</Badge>
          </div>
        </Card>
      ))}
    </div>
  );
}
