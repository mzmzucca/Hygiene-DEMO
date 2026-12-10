import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { buildClientReport } from '@/lib/reports/client';
import { writeAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'report:generate'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const url = new URL(req.url);
  const clientId = url.searchParams.get('clientId');
  const from = url.searchParams.get('from'); const to = url.searchParams.get('to');
  if (!clientId || !from || !to) return NextResponse.json({ error: 'clientId, from, to required' }, { status: 400 });
  const buf = await buildClientReport({ clientId, from: new Date(from), to: new Date(to) });
  await writeAudit({ userId: s!.userId, action: 'report-client', entity: 'Report', after: { clientId, from, to } });
  return new NextResponse(new Uint8Array(buf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="client-report.pdf"' },
  });
}
