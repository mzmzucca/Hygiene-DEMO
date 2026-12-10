import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';

const schema = z.object({
  name: z.string().min(1).optional(),
  language: z.string().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).optional(),
});

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const u = await prisma.user.findUnique({ where: { id: s.userId }, select: { name: true, email: true, role: true, language: true, createdAt: true } });
  return NextResponse.json({ user: u });
}

export async function PATCH(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: 'Invalid' }, { status: 400 });

  const data: any = {};
  if (p.data.name) data.name = p.data.name;
  if (p.data.language) data.language = p.data.language;

  if (p.data.newPassword) {
    const user = await prisma.user.findUnique({ where: { id: s.userId } });
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (!p.data.currentPassword) return NextResponse.json({ error: 'Current password required' }, { status: 400 });
    const ok = await bcrypt.compare(p.data.currentPassword, user.passwordHash);
    if (!ok) return NextResponse.json({ error: 'Current password is wrong' }, { status: 400 });
    data.passwordHash = await bcrypt.hash(p.data.newPassword, 10);
  }

  await prisma.user.update({ where: { id: s.userId }, data });
  await writeAudit({ userId: s.userId, action: 'profile-update', entity: 'User', entityId: s.userId });
  return NextResponse.json({ ok: true });
}
