import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { userPatchSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requirePermission(s, 'user:manage');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const parsed = userPatchSchema.safeParse(
    await req.json().catch(() => ({}))
  );

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid input' },
      { status: 400 }
    );
  }

  const before = await prisma.user.findUnique({
    where: { id },
  });

  if (!before) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const data: Record<string, unknown> = { ...parsed.data };

  if (data.password) {
    data.passwordHash = await bcrypt.hash(data.password as string, 10);
    delete data.password;
  }

  const u = await prisma.user.update({
    where: { id },
    data,
  });

  await writeAudit({
    userId: s!.userId,
    action: 'update',
    entity: 'User',
    entityId: u.id,
    before: {
      role: before.role,
      active: before.active,
    },
    after: {
      role: u.role,
      active: u.active,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requirePermission(s, 'user:manage');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (s!.userId === id) {
    return NextResponse.json(
      { error: 'Cannot archive yourself' },
      { status: 400 }
    );
  }

  await prisma.user.update({
    where: { id },
    data: {
      active: false,
      archivedAt: new Date(),
    },
  });

  await writeAudit({
    userId: s!.userId,
    action: 'archive',
    entity: 'User',
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
