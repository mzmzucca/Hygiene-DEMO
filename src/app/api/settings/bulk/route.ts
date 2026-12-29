import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { writeAudit } from '@/lib/audit';

const schema = z.object({
  settings: z.record(z.string(), z.string()),
});

export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'settings:manage'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  for (const [key, value] of Object.entries(p.data.settings)) {
    await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }
  await writeAudit({ userId: s!.userId, action: 'settings-update', entity: 'Setting', after: p.data.settings });
  return NextResponse.json({ ok: true });
}
