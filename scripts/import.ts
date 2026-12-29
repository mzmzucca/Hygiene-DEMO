// Run with: npm run import
import path from 'node:path';
import fs from 'node:fs';
import { buildPreview, confirmImport } from '../src/lib/import/runner';
import { prisma } from '../src/lib/db';

async function main() {
  const candidates = [
    path.join(process.cwd(), 'data', 'Inventário_e_controlo_de_consumo_de_Clientes.xlsx'),
    path.join(process.cwd(), 'data', 'Inventario_e_controlo_de_consumo_de_Clientes.xlsx'),
  ];
  const file = candidates.find((c) => fs.existsSync(c));
  if (!file) { console.error('No inventory file found in data/'); process.exit(1); }

  console.log('Parsing', file, '...');
  const preview = await buildPreview(file);
  console.log('Summary:', preview.summary);
  console.log('Groups:', preview.groups);
  console.log('Duplicates:', preview.duplicates);
  console.log('Flagged:', preview.flagged);
  console.log('Review needed:', preview.summary.toReview);
  console.log('Rows to review:');
  for (const r of preview.rows.filter((x) => x.match === 'review')) {
    console.log(' -', r.rawName, '  (best:', r.confidence.toFixed(2), ')');
  }
  if (process.argv.includes('--confirm')) {
    console.log('Confirming...');
    const result = await confirmImport({ groups: preview.groups, rows: preview.rows, overrides: {} }, 'cli');
    console.log('Result:', result);
  } else {
    console.log('\nTo import, run:  npm run import -- --confirm');
  }
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
