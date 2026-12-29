import { NextRequest, NextResponse } from 'next/server';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { buildPreview } from '@/lib/import/runner';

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

  let temporaryDirectory: string | null = null;

  try {
    const formData = await req.formData();
    const uploadedFile = formData.get('file');

    if (
      !uploadedFile ||
      typeof uploadedFile === 'string' ||
      typeof uploadedFile.arrayBuffer !== 'function'
    ) {
      return NextResponse.json(
        { error: 'Nenhum ficheiro Excel foi enviado.' },
        { status: 400 }
      );
    }

    const filename = uploadedFile.name || 'inventory.xlsx';
    const extension = path.extname(filename).toLowerCase();

    if (extension !== '.xlsx') {
      return NextResponse.json(
        { error: 'Formato inválido. Envie um ficheiro .xlsx.' },
        { status: 400 }
      );
    }

    if (uploadedFile.size <= 0 || uploadedFile.size > 15 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'O ficheiro deve ter entre 1 byte e 15 MB.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(
      await uploadedFile.arrayBuffer()
    );

    // XLSX é um ficheiro ZIP: validar a assinatura básica.
    if (
      buffer.length < 4 ||
      buffer[0] !== 0x50 ||
      buffer[1] !== 0x4b
    ) {
      return NextResponse.json(
        { error: 'O ficheiro enviado não parece ser um Excel XLSX válido.' },
        { status: 400 }
      );
    }

    temporaryDirectory = await fs.mkdtemp(
      path.join(os.tmpdir(), 'hygiene-import-')
    );

    const temporaryFile = path.join(
      temporaryDirectory,
      `${randomUUID()}.xlsx`
    );

    await fs.writeFile(temporaryFile, buffer);

    const preview = await buildPreview(temporaryFile);

    return NextResponse.json({
      filename,
      ...preview,
    });
  } catch (error) {
    console.error('Import preview error:', error);

    return NextResponse.json(
      { error: 'Não foi possível processar o ficheiro Excel.' },
      { status: 500 }
    );
  } finally {
    if (temporaryDirectory) {
      await fs.rm(temporaryDirectory, {
        recursive: true,
        force: true,
      }).catch(() => undefined);
    }
  }
}
