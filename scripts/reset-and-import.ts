import { PrismaClient } from '@prisma/client';
import path from 'node:path';
import fs from 'node:fs';
import { buildPreview, confirmImport } from '../src/lib/import/runner';

const prisma = new PrismaClient();

const ALIASES: Record<string, string> = {
  'Microburst 3000': 'D01', 'Microburst 3000 (2 tampas broken)': 'D01', 'Microburst Dispenser 3000': 'D01',
  'Airmist Dispensador': 'D02', 'Airmist Dispenser': 'D02', 'Armist dispensador': 'D02', 'Armist dispenser': 'D02',
  'Dispensador Auto Sanitizer': 'D03', 'Auto Sanitizer Dispenser': 'D03', 'Auto Sanitizer dispenser': 'D03', 'Auto sanitizer': 'D03', 'Dispensador auto sanitizer': 'D03', 'Antibacterial dispenser': 'D03',
  'Ticra Saboneiteira Manual': 'D04', 'Ticra saboneteira manual': 'D04', 'Ticra Soap dispenser manual': 'D04', 'Ticra Soap Dispenser manual': 'D04', 'Ticra Soap Dispenser Manual': 'D04', 'Ticra Sopa Dispenser manual': 'D04', 'Ticra Sopa Dispenser Manual': 'D04', 'Ticra Soap dispenser': 'D04', 'Ticra Soap Dispenser': 'D04',
  'Ticra Saboneiteira Automático': 'D05', 'Ticra saboneteira automático': 'D05', 'Ticra Saboneteira automática': 'D05', 'Ticra Saboneteira Automática': 'D05', 'Ticra Soap dispenser auto': 'D05', 'Saboneteira automática 1100ml': 'D05',
  'Saboneiteira Electronic': 'D06', 'Saboneteira electrónica Breeze': 'D06', 'Saboneteira electrónica regal': 'D06', 'Saboneteira automática (regal)': 'D06', 'Soap dispenser Automatic': 'D06', 'Soap Dispenser Automatic': 'D06', 'Soap dispenser auto 1100ml': 'D06', 'Soap Dispenser Auto 1100ml': 'D06', 'Soap dispenser auto 500ml': 'D06', 'Soap dispenser Auto 500ml': 'D06', 'Soap Dispenser Auto 500ml': 'D06',
  'Soap Spray Dispensador': 'D07', 'Soap spray dispensador': 'D07', 'Soap spray dispenser': 'D07', 'Soap Spray dispenser': 'D07', 'Soap Spray Dispenser': 'D07',
  'Dispensador Manual': 'D08', 'Saboneteira manual 1400ml': 'D08', 'Saboneteira manual 1400l': 'D08', 'Saboneteira manual': 'D08', 'Soap Dispenser Manual 1400ml': 'D08', 'Soap dispenser manual 1400ml': 'D08', 'Soap Dispenser manual 1400ml': 'D08', 'Soap dispenser manual': 'D08', 'Soap Dispenser Manual 500ml': 'D08', 'Soap Dispenser manual 500ml': 'D08', 'Manual Soap Dispenser 1400ml': 'D08', 'Soap Dispenser': 'D08', 'Soap dispenser': 'D08', 'Body wash dispenser': 'D08',
  'Foam Soap Dispensador': 'D09', 'Foam Soap Dispenser 1100ml': 'D09',
  'Clean Seat Dispensador': 'D10', 'Clean seat dispensador': 'D10', 'Clean Seat dispenser': 'D10', 'Clean seat dispenser': 'D10',
  'Secador de Mãos': 'D11', 'Secador de mão (2,3W)': 'D11', 'Secador de mão (2.3W)': 'D11', 'Secador de mão (2.3)': 'D11', 'Secador de mão (2.5w)': 'D11', 'Secador de mãos (2.3)': 'D11', 'Secador de mãos (2.5w)': 'D11', 'Hand Dryier de mão (1.8w)': 'D11',
  'Secador de Mãos Branco': 'D12', 'Secador de mãos Branco (1.6W)': 'D12',
  'Secador das mãos (plástico)': 'D13', 'Secador de mãos (plástico)': 'D13', 'Secador de Mãos Plástico': 'D13',
  'She Bin Dispensador': 'D14', 'She bin': 'D14', 'She Bin': 'D14',
  'Sanitary Toilet Seat with Sensor': 'D15', 'Eco Wipes Dispensador': 'D16', 'Hygiene Bag Dispensador': 'D17',
  'TR2 Dispensador Branco': 'D18', 'TR2 branco': 'D18', 'TR2 white': 'D18', 'TR2 Dispenser branco': 'D18',
  'TR2 Dispensador Stainless Steel': 'D19', 'TR2 Inox': 'D19',
  'Ticra Deca Roll Dispensador': 'D20', 'Ticra Deca roll dispensador': 'D20', 'Ticra deca roll dispensador': 'D20', 'Ticra Deca roll dispenser': 'D20', 'Ticra deca roll dispenser': 'D20', 'Ticra Deca Roll Dispenser': 'D20', 'Ticra Deca Roll dispenser': 'D20',
  'Deca Roll Dispensador Eco': 'D21', 'Deca Roll Dispenser Eco': 'D21', 'Deca roll dispensador eco': 'D21', 'Deca roll dispenser eco': 'D21', 'Deca Roll dispenser Eco': 'D21', 'Deca roll dispenser Eco': 'D21', 'Deca roll Dispenser': 'D21', 'Deca roll dispenser': 'D21', 'Deca roll dispensEr eco': 'D21', 'Deca dispensador eco': 'D21', 'Deca dispensador Eco': 'D21', 'Deca dispensador': 'D21',
  'Chaminé Dispensador': 'D22', 'Chaminé dispenser': 'D22', 'Chaminé Dispenser': 'D22',
  'Autocorte Dispensador Automático': 'D23', 'Autocorte dispensador automático': 'D23', 'AutoCorte dispensador automático': 'D23', 'AutoCorte dispenser auto': 'D23', 'Auto corte dispenser automantico': 'D23', 'Dispensador autocorte automático': 'D23', 'Dispensador autocorte auto': 'D23', 'AutoCorte dispenser Automatico': 'D23',
  'Autocorte Dispensador Manual': 'D24', 'Autocorte dispenser manual': 'D24', 'Autocorte dispenser Manual': 'D24', 'AutoCorte dispenser Manual': 'D24', 'AutoCorte manual': 'D24',
  'Dispensador Toalhas de Mão ECO': 'D25', 'Ticra Dispensador Toalhas de Mão': 'D26',
  'Dispensador Jumbo Rolo': 'D27', 'Dispensador jumbo papel': 'D27',
  'Multifold Dispenser eco': 'D28', 'Multifold dispenser Eco': 'D28', 'Multifold Dispenser Eco': 'D28', 'Multifold Dispenser': 'D28', 'Multifold dispenser': 'D28', 'Dispensador Multifold eco': 'D28', 'Dispensador multifold eco': 'D28', 'Ticra dispensador multifold': 'D28', 'Ticra dispensador Multifold': 'D28', 'Ticra Dispensador Multifold': 'D28', 'Dispensador Multifold metallic': 'D28',
  'Wall bin large': 'D29', 'Wall Bin Large': 'D29', 'Wall bin small': 'D30', 'Wall Bin Small': 'D30', 'Wall Bin': 'D29',
  'Bin pedal plastic (10L)': 'D31', 'Auto Janitor dispensador': 'D32', 'Auto Janitor': 'D32'
};

async function main() {
  console.log('1. Disabling foreign keys and wiping database...');
  await prisma.$executeRawUnsafe('PRAGMA foreign_keys = OFF;');
  await prisma.installation.deleteMany({});
  await prisma.area.deleteMany({});
  await prisma.site.deleteMany({});
  await prisma.client.deleteMany({});
  await prisma.visit.deleteMany({});
  await prisma.inspection.deleteMany({});
  await prisma.areaScore.deleteMany({});
  await prisma.itemFlag.deleteMany({});
  await prisma.reading.deleteMany({});
  await prisma.replacement.deleteMany({});
  await prisma.alert.deleteMany({});
  await prisma.notification.deleteMany({});
  await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON;');
  console.log('   ✓ Cleared.');

  console.log('2. Ensuring catalogue extras...');
  const waste = await prisma.category.upsert({ where: { name: 'Waste' }, create: { name: 'Waste' }, update: {} });
  const extras = [
    { code: 'D28', name: 'Multifold Dispensador', cat: 'Towels', trigger: 'Manual' },
    { code: 'D29', name: 'Wall Bin Large', cat: 'Waste', trigger: 'Manual' },
    { code: 'D30', name: 'Wall Bin Small', cat: 'Waste', trigger: 'Manual' },
    { code: 'D31', name: 'Bin Pedal Plastic 10L', cat: 'Waste', trigger: 'Manual' },
    { code: 'D32', name: 'Auto Janitor Dispensador', cat: 'Multipurpose', trigger: 'Manual' },
  ];
  for (const d of extras) {
    let catId = waste.id;
    if (d.cat !== 'Waste') {
      const c = await prisma.category.findUnique({ where: { name: d.cat } });
      if (c) catId = c.id;
    }
    await prisma.dispenserModel.upsert({
      where: { code: d.code },
      create: { code: d.code, name: d.name, categoryId: catId, triggerType: d.trigger, hasBattery: false, hasCountdown: false },
      update: { name: d.name, categoryId: catId, triggerType: d.trigger },
    });
  }

  console.log('3. Loading aliases...');
  for (const [alias, code] of Object.entries(ALIASES)) {
    const d = await prisma.dispenserModel.findUnique({ where: { code } });
    if (d) await prisma.alias.upsert({ where: { alias }, create: { alias, dispenserModelId: d.id }, update: { dispenserModelId: d.id } });
  }

  console.log('4. Finding Excel file...');
  const candidates = [
    path.join(process.cwd(), 'data', 'Inventário_e_controlo_de_consumo_de_Clientes.xlsx'),
    path.join(process.cwd(), 'data', 'Inventario_e_controlo_de_consumo_de_Clientes.xlsx'),
  ];
  const file = candidates.find((c) => fs.existsSync(c));
  if (!file) { console.error('❌ File not found in data/ folder'); return; }

  console.log('5. Parsing and Importing...');
  const preview = await buildPreview(file);
  
  if (preview.summary.toReview > 0) {
    console.log('⚠️ Some items need review and will be skipped:');
    preview.rows.filter((r: any) => r.match === 'review').forEach((r: any) => {
      console.log(` - "${r.rawName}" from ${r.blockHeader}`);
    });
  }

  const result = await confirmImport({ groups: preview.groups, rows: preview.rows, overrides: {} }, 'admin-cli');
  console.log(`\n✅ SUCCESS!`);
  console.log(`- Created ${result.clientCount} clients`);
  console.log(`- Created ${result.siteCount} sites`);
  console.log(`- Created ${result.created} installations`);
}

main().finally(() => prisma.$disconnect());
