import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { buildInternalReport } from '@/lib/reports/internal';
import { writeAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'report:generate'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const url = new URL(req.url);
  const from = url.searchParams.get('from'); const to = url.searchParams.get('to');
  if (!from || !to) return NextResponse.json({ error: 'from and to required' }, { status: 400 });
  const clientId = url.searchParams.get('clientId') ?? undefined;
  const siteId = url.searchParams.get('siteId') ?? undefined;
  const buf = await buildInternalReport({ from: new Date(from), to: new Date(to), clientId, siteId });
  await writeAudit({ userId: s!.userId, action: 'report-internal', entity: 'Report', after: { from, to, clientId, siteId } });
  return new NextResponse(new Uint8Array(buf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="internal-report.pdf"' },
  });
}
