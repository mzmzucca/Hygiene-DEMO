import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { can, requirePermission } from '@/lib/permissions';
import { visitCreateSchema, visitBulkSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const where: any = { archivedAt: null };
  if (s.role === 'INSPECTOR') where.assignedInspectorId = s.userId;
  if (url.searchParams.get('status')) where.status = url.searchParams.get('status');
  if (url.searchParams.get('siteId')) where.siteId = url.searchParams.get('siteId');
  const visits = await prisma.visit.findMany({
    where,
    include: { site: { include: { client: true } }, assignedInspector: true, inspection: true },
    orderBy: { plannedDate: 'desc' },
    take: 200,
  });
  return NextResponse.json({ visits });
}

export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'visit:create'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const raw = await req.json().catch(() => ({}));
  if (Array.isArray(raw.siteIds)) {
    const p = visitBulkSchema.safeParse(raw);
    if (!p.success) return NextResponse.json({ error: 'Invalid' }, { status: 400 });
    const date = new Date(p.data.plannedDate);
    const created = [];
    for (const siteId of p.data.siteIds) {
      const v = await prisma.visit.create({
        data: { siteId, assignedInspectorId: p.data.assignedInspectorId ?? null, plannedDate: date, createdById: s!.userId },
      });
      created.push(v.id);
    }
    await writeAudit({ userId: s!.userId, action: 'bulk-create', entity: 'Visit', after: { count: created.length } });
    return NextResponse.json({ created: created.length });
  }
  const p = visitCreateSchema.safeParse(raw);
  if (!p.success) return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  const v = await prisma.visit.create({
    data: { siteId: p.data.siteId, assignedInspectorId: p.data.assignedInspectorId ?? null, plannedDate: new Date(p.data.plannedDate), notes: p.data.notes, createdById: s!.userId },
  });
  await writeAudit({ userId: s!.userId, action: 'create', entity: 'Visit', entityId: v.id });
  return NextResponse.json({ id: v.id });
}
