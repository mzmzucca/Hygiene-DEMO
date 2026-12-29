import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { clientSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requirePermission(s, 'client:edit');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const p = clientSchema.partial().safeParse(
    await req.json().catch(() => ({}))
  );

  if (!p.success) {
    return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  }

  const before = await prisma.client.findUnique({
    where: { id },
  });

  const c = await prisma.client.update({
    where: { id },
    data: p.data,
  });

  await writeAudit({
    userId: s!.userId,
    action: 'update',
    entity: 'Client',
    entityId: c.id,
    before,
    after: c,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requirePermission(s, 'client:archive');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  await prisma.client.update({
    where: { id },
    data: { archivedAt: new Date() },
  });

  await writeAudit({
    userId: s!.userId,
    action: 'archive',
    entity: 'Client',
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
