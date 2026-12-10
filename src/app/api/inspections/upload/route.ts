import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { getSessionFromRequest } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requireRole(s, 'INSPECTOR'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: 'No form' }, { status: 400 });
  const file = form.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'No file' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Too large' }, { status: 400 });
  if (!ALLOWED.includes(file.type)) return NextResponse.json({ error: 'Bad type' }, { status: 400 });

  const buf = Buffer.from(await file.arrayBuffer());
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const name = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
  const dir = path.join(process.cwd(), 'storage', 'uploads');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), buf);
  return NextResponse.json({ photoPath: `uploads/${name}` });
}
