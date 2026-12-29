import { NextRequest, NextResponse } from 'next/server';

import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { confirmImport } from '@/lib/import/runner';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);

  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    requirePermission(session, 'import:run');
  } catch {
    return NextResponse.json(
      { error: 'Forbidden' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json().catch(() => null);

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { error: 'Corpo da requisição inválido.' },
        { status: 400 }
      );
    }

    const filename =
      typeof body.filename === 'string' &&
      body.filename.trim()
        ? body.filename.trim()
        : 'inventory.xlsx';

    const result = await confirmImport(
      body,
      session.userId,
      filename
    );

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    console.error('Import confirmation error:', error);

    const message =
      error instanceof Error
        ? error.message
        : 'Erro desconhecido durante a importação.';

    return NextResponse.json(
      { error: message },
      { status: 400 }
    );
  }
}
