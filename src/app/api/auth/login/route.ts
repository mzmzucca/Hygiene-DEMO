import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { createSession, SESSION_COOKIE } from '@/lib/auth';
import { checkRateLimit, recordFailure, recordSuccess } from '@/lib/rate-limit';
import { writeAudit } from '@/lib/audit';

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'local';
  const rlKey = `login:${ip}`;
  const rl = checkRateLimit(rlKey);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user || !user.active || user.archivedAt) {
    recordFailure(rlKey);
    return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    recordFailure(rlKey);
    return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  }
  recordSuccess(rlKey);

  const token = await createSession({
    userId: user.id,
    email: user.email,
    role: user.role as 'ADMIN' | 'CEO' | 'SUPERVISOR' | 'INSPECTOR',
    name: user.name,
  });
  await writeAudit({ userId: user.id, action: 'login', entity: 'User', entityId: user.id });

  const res = NextResponse.json({ ok: true, role: user.role });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  });
  return res;
}
