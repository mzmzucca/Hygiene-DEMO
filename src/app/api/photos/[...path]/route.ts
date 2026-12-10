import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest, { params }: { params: { path: string[] } }) {
  const s = await getSessionFromRequest(req);
  if (!s) return new NextResponse('Unauthorized', { status: 401 });

  const storageRoot = path.join(process.cwd(), 'storage');
  const filepath = path.join(storageRoot, ...params.path);
  // Prevent path traversal
  if (!filepath.startsWith(storageRoot + path.sep)) return new NextResponse('Forbidden', { status: 403 });

  try {
    const buf = await fs.readFile(filepath);
    const ext = filepath.split('.').pop()?.toLowerCase() ?? '';
    const ct = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'application/octet-stream';
    return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': ct, 'Cache-Control': 'private, max-age=3600' } });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
