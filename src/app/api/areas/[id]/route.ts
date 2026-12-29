import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { areaSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requirePermission(s, 'area:manage');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const p = areaSchema.partial().safeParse(
    await req.json().catch(() => ({}))
  );

  if (!p.success) {
    return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  }

  await prisma.area.update({
    where: { id },
    data: p.data,
  });

  await writeAudit({
    userId: s!.userId,
    action: 'update',
    entity: 'Area',
    entityId: id,
    after: p.data,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requirePermission(s, 'area:manage');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  await prisma.area.update({
    where: { id },
    data: { archivedAt: new Date() },
  });

  await writeAudit({
    userId: s!.userId,
    action: 'archive',
    entity: 'Area',
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
