import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';
import { haversineMetres } from '@/lib/gps';
import { writeAudit } from '@/lib/audit';

const schema = z.object({
  lat: z.number(),
  lng: z.number(),
  accuracy: z.number().optional().nullable(),
});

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

  if (!visit) {
    return NextResponse.json({ error: 'Visit not found' }, { status: 404 });
  }

  if (visit.assignedInspectorId !== s!.userId) {
    return NextResponse.json({ error: 'Not your visit' }, { status: 403 });
  }

  if (visit.inspection?.lockedAt) {
    return NextResponse.json({ error: 'Inspection is locked' }, { status: 400 });
  }

  const p = schema.safeParse(
    await req.json().catch(() => ({}))
  );

  if (!p.success) {
    return NextResponse.json({ error: 'Invalid GPS data' }, { status: 400 });
  }

  const dist =
    visit.site.latitude != null && visit.site.longitude != null
      ? haversineMetres(
          p.data.lat,
          p.data.lng,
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

  const gpsFlag = dist == null ? true : dist > maxDist;
  const now = new Date();

  const inspection = await prisma.inspection.upsert({
    where: { visitId: visit.id },
    create: {
      visitId: visit.id,
      inspectorId: s!.userId,
      startedAt: now,
      startLat: p.data.lat,
      startLng: p.data.lng,
      startAccuracy: p.data.accuracy ?? null,
      startDistanceM: dist,
      gpsFlag,
      status: 'IN_PROGRESS',
    },
    update: {
      startedAt: now,
      startLat: p.data.lat,
      startLng: p.data.lng,
      startAccuracy: p.data.accuracy ?? null,
      startDistanceM: dist,
      gpsFlag,
    },
  });

  await prisma.visit.update({
    where: { id: visit.id },
    data: { status: 'IN_PROGRESS' },
  });

  await writeAudit({
    userId: s!.userId,
    action: 'inspection-start',
    entity: 'Inspection',
    entityId: inspection.id,
    after: { dist, gpsFlag },
  });

  return NextResponse.json({
    inspectionId: inspection.id,
    distance: dist,
    gpsFlag,
  });
}
