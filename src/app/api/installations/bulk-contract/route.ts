import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { CONTRACT_TYPES } from '@/lib/constants';
import { writeAudit } from '@/lib/audit';

const schema = z.object({ ids: z.array(z.string()).min(1), contractType: z.enum(CONTRACT_TYPES) });

export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'installation:contract'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: 'Invalid' }, { status: 400 });
  await prisma.installation.updateMany({ where: { id: { in: p.data.ids } }, data: { contractType: p.data.contractType } });
  await writeAudit({ userId: s!.userId, action: 'bulk-contract-update', entity: 'Installation', after: p.data });
  return NextResponse.json({ ok: true });
}
