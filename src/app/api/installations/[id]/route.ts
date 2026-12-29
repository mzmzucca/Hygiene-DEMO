import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { installationSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requirePermission(s, 'installation:manage');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const raw = await req.json().catch(() => ({}));
  const p = installationSchema.partial().safeParse(raw);

  if (!p.success) {
    return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  }

  const before = await prisma.installation.findUnique({
    where: { id },
  });

  const data: Record<string, unknown> = { ...p.data };

  if ('installDate' in data) {
    data.installDate = data.installDate
      ? new Date(data.installDate as string)
      : null;
  }

  if ('contractStartDate' in data) {
    data.contractStartDate = data.contractStartDate
      ? new Date(data.contractStartDate as string)
      : null;
  }

  if (data.contractType && s!.role !== 'ADMIN') {
    return NextResponse.json(
      { error: 'Only Admin can change contract type' },
      { status: 403 }
    );
  }

  const inst = await prisma.installation.update({
    where: { id },
    data,
  });

  await writeAudit({
    userId: s!.userId,
    action: 'update',
    entity: 'Installation',
    entityId: inst.id,
    before,
    after: inst,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requirePermission(s, 'installation:manage');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  await prisma.installation.update({
    where: { id },
    data: { archivedAt: new Date() },
  });

  await writeAudit({
    userId: s!.userId,
    action: 'archive',
    entity: 'Installation',
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
