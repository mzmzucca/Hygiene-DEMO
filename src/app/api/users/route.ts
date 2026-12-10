import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { userCreateSchema } from '@/lib/schemas';
import { writeAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'user:manage'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const users = await prisma.user.findMany({
    where: { archivedAt: null },
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, email: true, role: true, active: true, language: true, createdAt: true },
  });
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'user:manage'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const parsed = userCreateSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid input', issues: parsed.error.issues }, { status: 400 });
  const { name, email, password, role, language } = parsed.data;
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) return NextResponse.json({ error: 'Email already exists' }, { status: 409 });
  const passwordHash = await bcrypt.hash(password, 10);
  const u = await prisma.user.create({ data: { name, email, passwordHash, role, language } });
  await writeAudit({ userId: s!.userId, action: 'create', entity: 'User', entityId: u.id, after: { email, role } });
  return NextResponse.json({ id: u.id });
}
