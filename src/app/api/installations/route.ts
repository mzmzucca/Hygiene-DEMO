import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { installationSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'installation:manage'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const raw = await req.json().catch(() => ({}));
  const p = installationSchema.safeParse(raw);
  if (!p.success) return NextResponse.json({ error: 'Invalid', issues: p.error.issues }, { status: 400 });
  const { installDate, contractStartDate, ...rest } = p.data;
  // Supervisor cannot set contractType — only Admin
  let contractType = rest.contractType;
  if (s!.role !== 'ADMIN') contractType = 'NOT_SET';
  const inst = await prisma.installation.create({
    data: {
      ...rest, contractType,
      installDate: installDate ? new Date(installDate) : null,
      contractStartDate: contractStartDate ? new Date(contractStartDate) : null,
    },
  });
  await writeAudit({ userId: s!.userId, action: 'create', entity: 'Installation', entityId: inst.id, after: p.data });
  return NextResponse.json({ id: inst.id });
}
