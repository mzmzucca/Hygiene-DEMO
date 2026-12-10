import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { siteSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const clientId = url.searchParams.get('clientId');
  const where: any = { archivedAt: null };
  if (clientId) where.clientId = clientId;
  // Feature 15 — inspector only sees sites of visits assigned to them
  if (s.role === 'INSPECTOR') {
    const visits = await prisma.visit.findMany({ where: { assignedInspectorId: s.userId, archivedAt: null }, select: { siteId: true } });
    where.id = { in: [...new Set(visits.map((v) => v.siteId))] };
  }
  const sites = await prisma.site.findMany({
    where,
    orderBy: { name: 'asc' },
    include: {
      client: true,
      areas: { where: { archivedAt: null }, include: { installations: { where: { archivedAt: null }, include: { dispenserModel: true } } } },
    },
  });
  return NextResponse.json({ sites });
}

export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'site:create'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const p = siteSchema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: 'Invalid', issues: p.error.issues }, { status: 400 });
  const st = await prisma.site.create({ data: p.data });
  await writeAudit({ userId: s!.userId, action: 'create', entity: 'Site', entityId: st.id, after: p.data });
  return NextResponse.json({ id: st.id });
}
