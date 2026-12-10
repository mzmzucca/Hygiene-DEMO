import { prisma } from '../db';

export type ReportData = Awaited<ReturnType<typeof gatherApprovedData>>;

export async function gatherApprovedData(opts: { from: Date; to: Date; clientId?: string; siteId?: string }) {
  const where: any = {
    status: 'APPROVED',
    submittedAt: { gte: opts.from, lte: opts.to },
  };
  const inspections = await prisma.inspection.findMany({
    where,
    include: {
      visit: { include: { site: { include: { client: true } } } },
      inspector: true,
      reviewedBy: true,
      areaScores: { include: { area: true } },
      readings: { include: { installation: { include: { dispenserModel: true } } } },
      replacements: { include: { installation: { include: { dispenserModel: true, area: { include: { site: { include: { client: true } } } } } }, consumableModel: true } },
      itemFlags: { include: { installation: { include: { dispenserModel: true } } } },
    },
    orderBy: { submittedAt: 'asc' },
  });
  let filtered = inspections;
  if (opts.clientId) filtered = filtered.filter((i) => i.visit.site.client.id === opts.clientId);
  if (opts.siteId) filtered = filtered.filter((i) => i.visit.site.id === opts.siteId);
  return filtered;
}
