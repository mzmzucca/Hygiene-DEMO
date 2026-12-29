import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';
import { inspectionSubmitSchema } from '@/lib/schemas';
import { haversineMetres } from '@/lib/gps';
import { writeAudit } from '@/lib/audit';
import { generateAlertsForInspection } from '@/lib/alerts';
import { notifyRole } from '@/lib/notifications/inApp';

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
    include: {
      site: { include: { client: true } },
      inspection: true,
    },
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
      { error: 'Invalid data format', issues: p.error.issues },
      { status: 400 }
    );
  }

  // Obter todas as instalações pertencentes à visita.
  const installations = await prisma.installation.findMany({
    where: {
      archivedAt: null,
      area: {
        siteId: visit.siteId,
        archivedAt: null,
      },
    },
    select: {
      id: true,
      quantity: true,
    },
  });

  const installationMap = new Map(
    installations.map((installation) => [
      installation.id,
      installation,
    ])
  );

  // Validar quantidades encontradas.
  const countKeys = new Set<string>();
  const foundQuantityMap = new Map<string, number>();

  for (const count of p.data.equipmentCounts) {
    if (!installationMap.has(count.installationId)) {
      return NextResponse.json(
        {
          error: 'Invalid equipment count',
          message: `Installation ${count.installationId} does not belong to this visit.`,
        },
        { status: 400 }
      );
    }

    if (countKeys.has(count.installationId)) {
      return NextResponse.json(
        {
          error: 'Duplicate equipment count',
          message: `Installation ${count.installationId} was submitted more than once.`,
        },
        { status: 400 }
      );
    }

    countKeys.add(count.installationId);
    foundQuantityMap.set(count.installationId, count.foundQuantity);
  }

  for (const installation of installations) {
    if (!foundQuantityMap.has(installation.id)) {
      return NextResponse.json(
        {
          error: 'Missing equipment count',
          message: `The found quantity for installation ${installation.id} was not submitted.`,
        },
        { status: 400 }
      );
    }
  }

  // Validar avaliações individuais dos dispensadores.
  const assessmentKeys = new Set<string>();

  for (const assessment of p.data.equipmentAssessments) {
    const installation = installationMap.get(
      assessment.installationId
    );

    if (!installation) {
      return NextResponse.json(
        {
          error: 'Invalid equipment assessment',
          message: `Installation ${assessment.installationId} does not belong to this visit.`,
        },
        { status: 400 }
      );
    }

    const foundQuantity =
      foundQuantityMap.get(assessment.installationId) ?? 0;

    if (assessment.unitNumber > foundQuantity) {
      return NextResponse.json(
        {
          error: 'Invalid unit number',
          message: `Unit ${assessment.unitNumber} exceeds the found quantity for installation ${assessment.installationId}.`,
        },
        { status: 400 }
      );
    }

    const key = `${assessment.installationId}:${assessment.unitNumber}`;

    if (assessmentKeys.has(key)) {
      return NextResponse.json(
        {
          error: 'Duplicate equipment assessment',
          message: `Unit ${assessment.unitNumber} of installation ${assessment.installationId} was submitted more than once.`,
        },
        { status: 400 }
      );
    }

    assessmentKeys.add(key);
  }

  // Exigir avaliação de todas as unidades encontradas.
  for (const [installationId, foundQuantity] of foundQuantityMap) {
    for (let unitNumber = 1; unitNumber <= foundQuantity; unitNumber++) {
      const key = `${installationId}:${unitNumber}`;

      if (!assessmentKeys.has(key)) {
        return NextResponse.json(
          {
            error: 'Missing equipment assessment',
            message: `Unit ${unitNumber} of installation ${installationId} has no assessment.`,
          },
          { status: 400 }
        );
      }
    }
  }

  // Validar também as instalações utilizadas nos restantes registos.
  const referencedInstallationIds = [
    ...p.data.itemFlags.map((item) => item.installationId),
    ...p.data.readings.map((item) => item.installationId),
    ...p.data.replacements.map((item) => item.installationId),
  ];

  const invalidInstallation = referencedInstallationIds.find(
    (id) => !installationMap.has(id)
  );

  if (invalidInstallation) {
    return NextResponse.json(
      {
        error: 'Invalid installation',
        message: `Installation ${invalidInstallation} does not belong to this visit.`,
      },
      { status: 400 }
    );
  }

  // Validar se as áreas avaliadas pertencem ao local da visita.
  const areaIds = [
    ...new Set(p.data.areaScores.map((item) => item.areaId)),
  ];

  const validAreas = await prisma.area.findMany({
    where: {
      id: { in: areaIds },
      siteId: visit.siteId,
    },
    select: { id: true },
  });

  if (validAreas.length !== areaIds.length) {
    return NextResponse.json(
      {
        error: 'Invalid area',
        message: 'One or more evaluated areas do not belong to this visit.',
      },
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
    // Remover os registos anteriores da inspecção.
    await tx.areaScore.deleteMany({ where: { inspectionId } });
    await tx.itemFlag.deleteMany({ where: { inspectionId } });
    await tx.reading.deleteMany({ where: { inspectionId } });
    await tx.replacement.deleteMany({ where: { inspectionId } });

    await tx.equipmentAssessment.deleteMany({
      where: { inspectionId },
    });

    await tx.equipmentCount.deleteMany({
      where: { inspectionId },
    });

    // Guardar quantidades previstas e encontradas.
    for (const count of p.data.equipmentCounts) {
      const installation = installationMap.get(count.installationId)!;

      await tx.equipmentCount.create({
        data: {
          inspectionId,
          installationId: count.installationId,
          expectedQuantity: installation.quantity,
          foundQuantity: count.foundQuantity,
        },
      });
    }

    // Guardar avaliações das áreas.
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

    // Guardar equipamentos sinalizados.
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

    // Guardar leituras.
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

    // Guardar substituições de consumíveis.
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

    // Guardar avaliações individuais dos dispensadores.
    for (const a of p.data.equipmentAssessments) {
      await tx.equipmentAssessment.create({
        data: {
          inspectionId,
          installationId: a.installationId,
          unitNumber: a.unitNumber,
          location: a.location.trim(),
          status: a.status,
          note: a.note?.trim() || null,
          photoPath: a.photoPath?.trim() || null,
        },
      });
    }

   // Actualizar a inspecção e guardar as assinaturas.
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

        inspectorSignature: p.data.inspectorSignature,
        clientRepresentativeName:
          p.data.clientRepresentativeName.trim(),
        clientSignature: p.data.clientSignature,
        signedAt: now,
      },
    });

    // Actualizar a visita.
    await tx.visit.update({
      where: { id: visit.id },
      data: { status: 'SUBMITTED' },
    });
  });

  await generateAlertsForInspection(inspectionId);

  await notifyRole(
    'SUPERVISOR',
    'Inspection Submitted',
    `${s!.name} submitted an inspection for ${visit.site.client.name} - ${visit.site.name}.`
  );

  await writeAudit({
    userId: s!.userId,
    action: 'inspection-submit',
    entity: 'Inspection',
    entityId: inspectionId,
  });

  return NextResponse.json({ ok: true });
}
