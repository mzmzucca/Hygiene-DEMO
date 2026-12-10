import { NextRequest, NextResponse } from 'next/server';
import path from 'node:path';
import fs from 'node:fs/promises';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { buildPreview } from '@/lib/import/runner';

export async function POST(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'import:run'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;
    if (!file) return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });

    // Save to the data/ folder so it's there for the future
    const buffer = Buffer.from(await file.arrayBuffer());
    const dataDir = path.join(process.cwd(), 'data');
    await fs.mkdir(dataDir, { recursive: true });
    
    // Save it with both names to prevent encoding issues
    await fs.writeFile(path.join(dataDir, 'Inventário_e_controlo_de_consumo_de_Clientes.xlsx'), buffer);
    await fs.writeFile(path.join(dataDir, 'Inventario_e_controlo_de_consumo_de_Clientes.xlsx'), buffer);

    // Run the parser on the newly uploaded file
    const preview = await buildPreview(path.join(dataDir, 'Inventario_e_controlo_de_consumo_de_Clientes.xlsx'));
    return NextResponse.json(preview);
  } catch (err: any) {
    console.error('Import preview error:', err);
    return NextResponse.json({ error: err.message || 'Failed to parse Excel file' }, { status: 500 });
  }
}
