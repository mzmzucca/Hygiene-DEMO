import { prisma } from './db';

export async function writeAudit(params: {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId ?? null,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId ?? null,
        before: params.before !== undefined ? JSON.stringify(params.before) : null,
        after:  params.after  !== undefined ? JSON.stringify(params.after)  : null,
      },
    });
  } catch (err) {
    console.error('Failed to write audit log', err);
  }
}
