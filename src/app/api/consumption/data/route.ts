import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const year = parseInt(url.searchParams.get('year') ?? String(new Date().getFullYear()), 10);
  const clientId = url.searchParams.get('clientId');
  const siteId = url.searchParams.get('siteId');

  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1));
  const replacements = await prisma.replacement.findMany({
    where: {
      inspection: { status: 'APPROVED', submittedAt: { gte: yearStart, lt: yearEnd } },
      ...(siteId ? { installation: { area: { siteId } } } : {}),
      ...(clientId && !siteId ? { installation: { area: { site: { clientId } } } } : {}),
    },
    include: { consumableModel: true, inspection: { select: { submittedAt: true } } },
  });

  const matrix: Record<string, { id: string; name: string; months: number[] }> = {};
  for (const r of replacements) {
    const k = r.consumableModel.id;
    if (!matrix[k]) matrix[k] = { id: k, name: r.consumableModel.name, months: Array(12).fill(0) };
    const m = new Date(r.inspection?.submittedAt ?? r.createdAt).getUTCMonth();
    matrix[k].months[m] += r.quantity;
  }
  const rows = Object.values(matrix).sort((a, b) => a.name.localeCompare(b.name)).map((r) => ({
    ...r, total: r.months.reduce((a, b) => a + b, 0),
  }));
  const totals = Array(12).fill(0).map((_, i) => rows.reduce((s, r) => s + r.months[i], 0));

  return NextResponse.json({ rows, totals, year });
}
