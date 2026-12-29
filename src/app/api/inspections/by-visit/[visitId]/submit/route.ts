import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';
import { inspectionSubmitSchema } from '@/lib/schemas';
import { haversineMetres } from '@/lib/gps';
import { writeAudit } from '@/lib/audit';
import { generateAlertsForInspection } from '@/lib/alerts';

type RouteContext = {
  params: Promise<{ visitId: string }>;
};

export async function POST(req: NextRequest, { params }: RouteContext) {
  const { visitId } = await params;
  const s = await getSessionFromRequest(req);

  try {
    requireRole(s, 'INSPECTOR');
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const visit = await prisma.visit.findUnique({
    where: { id: visitId },
    include: { site: true, inspection: true },
  });

  if (!visit || !visit.inspection) {
    return NextResponse.json({ error: 'Not started' }, { status: 400 });
  }

  if (visit.assignedInspectorId !== s!.userId) {
    return NextResponse.json({ error: 'Not your visit' }, { status: 403 });
  }

  if (visit.inspection.lockedAt) {
    return NextResponse.json({ error: 'Locked' }, { status: 400 });
  }

  const p = inspectionSubmitSchema.safeParse(
    await req.json().catch(() => ({}))
  );

  if (!p.success) {
    return NextResponse.json(
      { error: 'Invalid', issues: p.error.issues },
      { status: 400 }
    );
  }

  const dist =
    visit.site.latitude != null && visit.site.longitude != null
      ? haversineMetres(
          p.data.gps.lat,
          p.data.gps.lng,
          visit.site.latitude,
          visit.site.longitude
        )
      : null;

  const maxDist = parseInt(
    (await prisma.setting.findUnique({
      where: { key: 'gps_max_distance_m' },
    }))?.value ?? '200',
    10
  );

  const endFlag = dist == null ? true : dist > maxDist;
  const now = new Date();
  const inspectionId = visit.inspection.id;

  await prisma.$transaction(async (tx) => {
    await tx.areaScore.deleteMany({ where: { inspectionId } });
    await tx.itemFlag.deleteMany({ where: { inspectionId } });
    await tx.reading.deleteMany({ where: { inspectionId } });
    await tx.replacement.deleteMany({ where: { inspectionId } });

    for (const a of p.data.areaScores) {
      await tx.areaScore.create({
        data: {
          inspectionId,
          areaId: a.areaId,
          score: a.score,
          comment: a.comment ?? null,
        },
      });
    }

    for (const f of p.data.itemFlags) {
      await tx.itemFlag.create({
        data: {
          inspectionId,
          installationId: f.installationId,
          note: f.note,
          photoPath: f.photoPath ?? null,
        },
      });
    }

    for (const r of p.data.readings) {
      await tx.reading.create({
        data: {
          inspectionId,
          installationId: r.installationId,
          batteryBars: r.batteryBars ?? null,
          daysRemaining: r.daysRemaining ?? null,
        },
      });
    }

    for (const r of p.data.replacements) {
      await tx.replacement.create({
        data: {
          inspectionId,
          installationId: r.installationId,
          consumableModelId: r.consumableModelId,
          quantity: r.quantity,
          note: r.note ?? null,
        },
      });
    }

    await tx.inspection.update({
      where: { id: inspectionId },
      data: {
        submittedAt: now,
        endLat: p.data.gps.lat,
        endLng: p.data.gps.lng,
        endAccuracy: p.data.gps.accuracy ?? null,
        endDistanceM: dist,
        gpsFlag: endFlag || visit.inspection!.gpsFlag,
        status: 'SUBMITTED',
      },
    });

    await tx.visit.update({
      where: { id: visit.id },
      data: { status: 'SUBMITTED' },
    });
  });

  await generateAlertsForInspection(inspectionId);

  await writeAudit({
    userId: s!.userId,
    action: 'inspection-submit',
    entity: 'Inspection',
    entityId: inspectionId,
  });

  return NextResponse.json({ ok: true });
}
