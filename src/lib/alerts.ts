import { prisma } from './db';
import { notifyRecipientsOfAlert } from './notifications/inApp';

async function getSetting(key: string, fallback: string): Promise<string> {
  const s = await prisma.setting.findUnique({ where: { key } });
  return s?.value ?? fallback;
}

export async function generateAlertsForInspection(inspectionId: string) {
  const inspection = await prisma.inspection.findUnique({
    where: { id: inspectionId },
    include: {
      visit: { include: { site: true } },
      readings: { include: { installation: { include: { area: true, dispenserModel: true } } } },
      replacements: true,
    },
  });
  if (!inspection) return;

  const batteryBelow = parseInt(await getSetting('battery_alert_below_bars', '2'), 10);
  const daysAtOrBelow = parseInt(await getSetting('days_alert_at_or_below', '10'), 10);

  // 1. Create or update alerts from readings
  for (const r of inspection.readings) {
    const inst = r.installation;
    if (inst.dispenserModel.hasBattery && r.batteryBars != null && r.batteryBars < batteryBelow) {
      await upsertAlert('LOW_BATTERY', inst.id, inst.area.siteId, inst.areaId, r.batteryBars);
    }
    if (inst.dispenserModel.hasCountdown && r.daysRemaining != null && r.daysRemaining <= daysAtOrBelow) {
      await upsertAlert('REFILL_SOON', inst.id, inst.area.siteId, inst.areaId, r.daysRemaining);
    }
  }

  // 2. Auto-resolve: readings above threshold OR replacement logged for installation
  const replacedInstallationIds = new Set(inspection.replacements.map((r) => r.installationId));
  for (const r of inspection.readings) {
    const inst = r.installation;
    // Reading came back above threshold → resolve corresponding alert
    if (inst.dispenserModel.hasBattery && r.batteryBars != null && r.batteryBars >= batteryBelow) {
      await resolveAlert('LOW_BATTERY', inst.id, inspectionId);
    }
    if (inst.dispenserModel.hasCountdown && r.daysRemaining != null && r.daysRemaining > daysAtOrBelow) {
      await resolveAlert('REFILL_SOON', inst.id, inspectionId);
    }
  }
  for (const installationId of replacedInstallationIds) {
    await resolveAlert('LOW_BATTERY', installationId, inspectionId);
    await resolveAlert('REFILL_SOON', installationId, inspectionId);
  }
}

async function upsertAlert(type: 'LOW_BATTERY' | 'REFILL_SOON', installationId: string, siteId: string, areaId: string, value: number) {
  const existing = await prisma.alert.findFirst({
    where: { type, installationId, status: { in: ['OPEN', 'ACKNOWLEDGED'] }, archivedAt: null },
  });
  if (existing) {
    await prisma.alert.update({ where: { id: existing.id }, data: { value } });
    return;
  }
  const alert = await prisma.alert.create({ data: { type, installationId, siteId, areaId, value, status: 'OPEN' } });
  await notifyRecipientsOfAlert(alert.id);
}

async function resolveAlert(type: 'LOW_BATTERY' | 'REFILL_SOON', installationId: string, inspectionId: string) {
  const existing = await prisma.alert.findFirst({
    where: { type, installationId, status: { in: ['OPEN', 'ACKNOWLEDGED'] }, archivedAt: null },
  });
  if (!existing) return;
  await prisma.alert.update({
    where: { id: existing.id },
    data: { status: 'RESOLVED', resolvedAt: new Date(), resolvedByInspectionId: inspectionId },
  });
}
