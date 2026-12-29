import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getSessionFromRequest } from '@/lib/auth';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

export async function GET(req: NextRequest, { params }: RouteContext) {
  const { path: photoPath } = await params;
  const s = await getSessionFromRequest(req);

  if (!s) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const storageRoot = path.resolve(process.cwd(), 'storage');
  const filepath = path.resolve(storageRoot, ...photoPath);

  // Impedir acesso a ficheiros fora da pasta storage.
  if (!filepath.startsWith(storageRoot + path.sep)) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  try {
    const buf = await fs.readFile(filepath);
    const ext = path.extname(filepath).toLowerCase();

    const contentType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.jpg' || ext === '.jpeg'
            ? 'image/jpeg'
            : 'application/octet-stream';

    return new NextResponse(new Uint8Array(buf), {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
