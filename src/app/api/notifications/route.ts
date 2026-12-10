import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const list = await prisma.notification.findMany({
    where: { userId: s.userId, archivedAt: null },
    orderBy: { createdAt: 'desc' }, take: 30,
  });
  const unread = await prisma.notification.count({ where: { userId: s.userId, readAt: null, archivedAt: null } });
  return NextResponse.json({ list, unread });
}
