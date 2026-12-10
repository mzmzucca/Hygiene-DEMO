import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { can } from '@/lib/permissions';
import { prisma } from '@/lib/db';
import { Card } from '@/components/ui';

export default async function Page() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (!can(s.role as any, 'audit:view')) redirect('/dashboard');
  const logs = await prisma.auditLog.findMany({
    include: { user: true }, orderBy: { createdAt: 'desc' }, take: 200,
  });
  return (
    <div className="max-w-6xl space-y-4">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <Card>
        <table className="w-full text-sm">
          <thead><tr className="text-left border-b"><th className="py-2">When</th><th>User</th><th>Action</th><th>Entity</th><th>EntityId</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-b last:border-0">
                <td className="py-1">{new Date(l.createdAt).toLocaleString('pt-MZ')}</td>
                <td>{l.user?.name ?? l.userId ?? '—'}</td>
                <td>{l.action}</td>
                <td>{l.entity}</td>
                <td className="font-mono text-xs">{l.entityId}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
