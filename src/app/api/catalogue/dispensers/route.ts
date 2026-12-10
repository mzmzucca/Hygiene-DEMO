import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { dispenserSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const rows = await prisma.dispenserModel.findMany({
    where: { archivedAt: null }, orderBy: { code: 'asc' },
    include: { category: true, compatibilities: { include: { consumableModel: true } } },
  });
  return NextResponse.json({ dispensers: rows });
}
export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'catalogue:manage'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const p = dispenserSchema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: 'Invalid', issues: p.error.issues }, { status: 400 });
  const d = await prisma.dispenserModel.create({ data: p.data });
  await writeAudit({ userId: s!.userId, action: 'create', entity: 'DispenserModel', entityId: d.id, after: p.data });
  return NextResponse.json({ id: d.id });
}
