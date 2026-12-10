import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';

function rangeFromParams(url: URL) {
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');
  return {
    from: from ? new Date(from) : new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    to: to ? new Date(to) : new Date(),
  };
}

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'dashboard:view:all'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }

  const url = new URL(req.url);
  const { from, to } = rangeFromParams(url);
  const clientId = url.searchParams.get('clientId');
  const siteId = url.searchParams.get('siteId');
  const inspectorId = url.searchParams.get('inspectorId');

  const siteFilter: any = {};
  if (clientId) siteFilter.clientId = clientId;
  if (siteId) siteFilter.id = siteId;

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(startOfDay); endOfDay.setDate(endOfDay.getDate() + 1);

  const [visitsToday, awaitingReview, overdue, openAlerts, badAreasThisMonth] = await Promise.all([
    prisma.visit.count({ where: { plannedDate: { gte: startOfDay, lt: endOfDay }, archivedAt: null, site: siteFilter, ...(inspectorId ? { assignedInspectorId: inspectorId } : {}) } }),
    prisma.inspection.count({ where: { status: 'SUBMITTED', ...(inspectorId ? { inspectorId } : {}) } }),
    prisma.visit.count({ where: { plannedDate: { lt: now }, status: { in: ['SCHEDULED', 'IN_PROGRESS'] }, archivedAt: null, site: siteFilter, ...(inspectorId ? { assignedInspectorId: inspectorId } : {}) } }),
    prisma.alert.count({ where: { status: 'OPEN', archivedAt: null, site: siteFilter } }),
    prisma.areaScore.count({ where: { score: 'BAD', createdAt: { gte: new Date(now.getFullYear(), now.getMonth(), 1) } } }),
  ]);

  // Charts
  const inspectWhere: any = {
    status: 'APPROVED', submittedAt: { gte: from, lte: to },
    ...(inspectorId ? { inspectorId } : {}),
    ...(Object.keys(siteFilter).length > 0 ? { visit: { site: siteFilter } } : {}),
  };
  const allApproved = await prisma.inspection.findMany({
    where: inspectWhere,
    include: { areaScores: true, replacements: true },
  });

  // Inspections per week (last 12 weeks)
  const weeks: { label: string; count: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const start = new Date(); start.setDate(start.getDate() - i * 7); start.setHours(0, 0, 0, 0);
    const end = new Date(start); end.setDate(end.getDate() + 7);
    const count = allApproved.filter((x) => x.submittedAt && x.submittedAt >= start && x.submittedAt < end).length;
    weeks.push({ label: start.toLocaleDateString('pt-MZ', { day: '2-digit', month: 'short' }), count });
  }

  // Score split
  let good = 0, bad = 0, refill = 0;
  for (const i of allApproved) for (const s of i.areaScores) {
    if (s.score === 'GOOD') good++;
    else if (s.score === 'BAD') bad++;
    else refill++;
  }
  const scoreSplit = [{ name: 'Good', value: good, color: '#059669' }, { name: 'Bad', value: bad, color: '#dc2626' }, { name: 'Refill', value: refill, color: '#d97706' }];

  // Consumption by month
  const monthMap: Record<string, number> = {};
  for (let i = 11; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1);
    monthMap[d.toLocaleDateString('pt-MZ', { month: 'short' })] = 0;
  }
  const monthKeys = Object.keys(monthMap);
  for (const i of allApproved) for (const r of i.replacements) {
    const d = new Date(i.submittedAt ?? new Date());
    const k = d.toLocaleDateString('pt-MZ', { month: 'short' });
    if (k in monthMap) monthMap[k] += r.quantity;
  }
  const consumptionByMonth = monthKeys.map((k) => ({ month: k, quantity: monthMap[k] }));

  const newestAlerts = await prisma.alert.findMany({
    where: { status: 'OPEN', archivedAt: null, site: siteFilter },
    include: { site: { include: { client: true } }, installation: { include: { dispenserModel: true } } },
    orderBy: { createdAt: 'desc' }, take: 5,
  });
  const overdueList = await prisma.visit.findMany({
    where: { plannedDate: { lt: now }, status: { in: ['SCHEDULED', 'IN_PROGRESS'] }, archivedAt: null, site: siteFilter, ...(inspectorId ? { assignedInspectorId: inspectorId } : {}) },
    include: { site: { include: { client: true } }, assignedInspector: true },
    orderBy: { plannedDate: 'asc' }, take: 5,
  });

  return NextResponse.json({
    counters: { visitsToday, awaitingReview, overdue, openAlerts, badAreasThisMonth },
    charts: { inspectionsPerWeek: weeks, scoreSplit, consumptionByMonth },
    newestAlerts, overdueList,
  });
}
