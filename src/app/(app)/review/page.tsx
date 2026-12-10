import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { can } from '@/lib/permissions';
import { prisma } from '@/lib/db';
import Link from 'next/link';
import { Card, Badge } from '@/components/ui';

export default async function Page() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (!can(s.role as any, 'inspection:review')) redirect('/dashboard');
  const inspections = await prisma.inspection.findMany({
    where: { status: 'SUBMITTED' },
    include: { visit: { include: { site: { include: { client: true } } } }, inspector: true },
    orderBy: { submittedAt: 'asc' },
  });
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">Inspections to review</h1>
      {inspections.length === 0 && <p className="text-slate-500">Nothing waiting.</p>}
      {inspections.map((i) => (
        <Card key={i.id}>
          <div className="flex justify-between items-center">
            <div>
              <div className="font-medium">{i.visit.site.client.name} — {i.visit.site.name}</div>
              <div className="text-sm text-slate-500">By {i.inspector.name} · {i.submittedAt && new Date(i.submittedAt).toLocaleString('pt-MZ')}</div>
              {i.gpsFlag && <Badge color="red">GPS flagged</Badge>}
            </div>
            <Link href={`/review/${i.id}`}><button className="bg-blue-600 text-white px-4 py-2 rounded min-h-[44px]">Review</button></Link>
          </div>
        </Card>
      ))}
    </div>
  );
}
