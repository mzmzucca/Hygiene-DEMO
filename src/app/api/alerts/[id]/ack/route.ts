import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { writeAudit } from '@/lib/audit';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requirePermission(s, 'alert:acknowledge');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const a = await prisma.alert.update({
    where: { id },
    data: {
      status: 'ACKNOWLEDGED',
      acknowledgedAt: new Date(),
      acknowledgedById: s!.userId,
    },
  });

  await writeAudit({
    userId: s!.userId,
    action: 'alert-ack',
    entity: 'Alert',
    entityId: a.id,
  });

  return NextResponse.json({ ok: true });
}
