import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { aliasSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const aliases = await prisma.alias.findMany({ include: { dispenserModel: true }, orderBy: { alias: 'asc' } });
  return NextResponse.json({ aliases });
}
export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'catalogue:manage'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const p = aliasSchema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  const a = await prisma.alias.upsert({ where: { alias: p.data.alias }, create: p.data, update: { dispenserModelId: p.data.dispenserModelId } });
  await writeAudit({ userId: s!.userId, action: 'upsert', entity: 'Alias', entityId: a.id, after: p.data });
  return NextResponse.json({ id: a.id });
}
