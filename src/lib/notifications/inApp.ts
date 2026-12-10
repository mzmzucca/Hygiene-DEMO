import { prisma } from '../db';

export async function notifyUser(userId: string, title: string, message: string, alertId?: string) {
  await prisma.notification.create({
    data: { userId, title, message, alertId: alertId ?? null, channel: 'IN_APP', sentAt: new Date() },
  });
}

export async function notifyRole(role: string, title: string, message: string, alertId?: string) {
  const users = await prisma.user.findMany({ where: { role, active: true, archivedAt: null } });
  for (const u of users) {
    await notifyUser(u.id, title, message, alertId);
  }
}

export async function notifyRecipientsOfAlert(alertId: string) {
  const alert = await prisma.alert.findUnique({
    where: { id: alertId },
    include: { site: { include: { client: true } }, installation: { include: { dispenserModel: true } } },
  });
  if (!alert) return;
  const title = alert.type === 'LOW_BATTERY' ? 'Low battery' : 'Refill soon';
  const message = `${alert.site.client.name} / ${alert.site.name} — ${alert.installation.dispenserModel.name} (value: ${alert.value})`;
  
  const users = await prisma.user.findMany({
    where: { role: { in: ['ADMIN', 'CEO', 'SUPERVISOR'] }, active: true, archivedAt: null },
  });
  for (const u of users) {
    await notifyUser(u.id, title, message, alert.id);
  }
}
