import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { areaSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'area:manage'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const p = areaSchema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  const a = await prisma.area.create({ data: p.data });
  await writeAudit({ userId: s!.userId, action: 'create', entity: 'Area', entityId: a.id, after: p.data });
  return NextResponse.json({ id: a.id });
}
