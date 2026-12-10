import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { clientSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const clients = await prisma.client.findMany({
    where: { archivedAt: null }, orderBy: { name: 'asc' },
    include: { sites: { where: { archivedAt: null } } },
  });
  return NextResponse.json({ clients });
}
export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'client:create'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const p = clientSchema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  const c = await prisma.client.create({ data: p.data });
  await writeAudit({ userId: s!.userId, action: 'create', entity: 'Client', entityId: c.id, after: p.data });
  return NextResponse.json({ id: c.id });
}
