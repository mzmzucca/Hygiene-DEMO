import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { siteSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const site = await prisma.site.findUnique({
    where: { id: params.id },
    include: {
      client: true,
      areas: {
        where: { archivedAt: null },
        include: {
          installations: {
            where: { archivedAt: null },
            include: { dispenserModel: { include: { category: true } } },
          },
        },
      },
    },
  });
  if (!site) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ site });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'site:edit'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const p = siteSchema.partial().safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  const before = await prisma.site.findUnique({ where: { id: params.id } });
  const st = await prisma.site.update({ where: { id: params.id }, data: p.data });
  await writeAudit({ userId: s!.userId, action: 'update', entity: 'Site', entityId: st.id, before, after: st });
  return NextResponse.json({ ok: true });
}
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'site:archive'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  await prisma.site.update({ where: { id: params.id }, data: { archivedAt: new Date() } });
  await writeAudit({ userId: s!.userId, action: 'archive', entity: 'Site', entityId: params.id });
  return NextResponse.json({ ok: true });
}
