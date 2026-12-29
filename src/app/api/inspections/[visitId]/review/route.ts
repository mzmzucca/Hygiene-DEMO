import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { reviewSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

type RouteContext = {
  params: Promise<{ visitId: string }>;
};

export async function POST(req: NextRequest, { params }: RouteContext) {
  const { visitId } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requirePermission(s, 'inspection:review');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const p = reviewSchema.safeParse(
    await req.json().catch(() => ({}))
  );

  if (!p.success) {
    return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  }

  const now = new Date();

  const inspection = await prisma.inspection.findUnique({
    where: { visitId },
  });

  if (!inspection) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  if (inspection.lockedAt && s!.role !== 'ADMIN') {
    return NextResponse.json(
      { error: 'Locked. Admin override required.' },
      { status: 403 }
    );
  }

  if (p.data.decision === 'REJECTED' && !p.data.comment) {
    return NextResponse.json(
      { error: 'Rejection requires a comment' },
      { status: 400 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.inspection.update({
      where: { id: inspection.id },
      data: {
        reviewDecision: p.data.decision,
        reviewComment: p.data.comment ?? null,
        reviewedById: s!.userId,
        reviewedAt: now,
        status: p.data.decision,
        lockedAt: p.data.decision === 'APPROVED' ? now : null,
      },
    });

    await tx.visit.update({
      where: { id: inspection.visitId },
      data: { status: p.data.decision },
    });
  });

  await writeAudit({
    userId: s!.userId,
    action: `review-${p.data.decision.toLowerCase()}`,
    entity: 'Inspection',
    entityId: inspection.id,
    after: p.data,
  });

  return NextResponse.json({ ok: true });
}
