import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const where: any = { archivedAt: null };
  if (s.role === 'INSPECTOR') {
    const visits = await prisma.visit.findMany({ where: { assignedInspectorId: s.userId }, select: { siteId: true } });
    where.siteId = { in: [...new Set(visits.map((v) => v.siteId))] };
  }
  if (url.searchParams.get('status')) where.status = url.searchParams.get('status');
  if (url.searchParams.get('type')) where.type = url.searchParams.get('type');
  if (url.searchParams.get('siteId')) where.siteId = url.searchParams.get('siteId');
  const alerts = await prisma.alert.findMany({
    where,
    include: { site: { include: { client: true } }, installation: { include: { dispenserModel: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return NextResponse.json({ alerts });
}
