import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { writeAudit } from '@/lib/audit';
import { notifyUser } from '@/lib/notifications/inApp';

const schema = z.object({
  assignedInspectorId: z.string().nullable().optional(),
  plannedDate: z.string().optional(),
  status: z.string().optional(),
  notes: z.string().nullable().optional(),
});

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requirePermission(s, 'visit:assign');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const p = schema.safeParse(
    await req.json().catch(() => ({}))
  );

  if (!p.success) {
    return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  }

  const data: Record<string, unknown> = { ...p.data };

  if (data.plannedDate) {
    data.plannedDate = new Date(data.plannedDate as string);
  }

  const visit = await prisma.visit.update({
    where: { id },
    data,
    include: {
      site: {
        include: { client: true },
      },
    },
  });

  // Notificar o inspector quando uma visita lhe for atribuída.
  if (
    data.assignedInspectorId &&
    data.assignedInspectorId !== s!.userId
  ) {
    await notifyUser(
      data.assignedInspectorId as string,
      'New Visit Assigned',
      `You have a new visit for ${visit.site.client.name} on ${new Date(
        visit.plannedDate
      ).toLocaleDateString('pt-MZ')}.`
    );
  }

  await writeAudit({
    userId: s!.userId,
    action: 'update',
    entity: 'Visit',
    entityId: id,
    after: data,
  });

  return NextResponse.json({ ok: true });
}
