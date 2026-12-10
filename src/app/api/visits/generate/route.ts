import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { ensureScheduledVisits } from '@/lib/visits';

export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'visit:create'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const result = await ensureScheduledVisits();
  return NextResponse.json(result);
}
