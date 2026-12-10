import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { confirmImport } from '@/lib/import/runner';

export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'import:run'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  const result = await confirmImport(body, s!.userId);
  return NextResponse.json(result);
}
