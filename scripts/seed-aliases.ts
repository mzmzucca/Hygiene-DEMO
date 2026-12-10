import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

// Every raw name from the Excel → the correct D-code
const MAP: Record<string, string> = {
  // === D01 Microburst 3000 ===
  'Microburst 3000': 'D01',
  'Microburst 3000 (2 tampas broken)': 'D01',
  'Microburst Dispenser 3000': 'D01',

  // === D02 Airmist ===
  'Airmist Dispensador': 'D02',
  'Airmist Dispenser': 'D02',
  'Armist dispensador': 'D02',
  'Armist dispenser': 'D02',

  // === D03 Auto Sanitizer ===
  'Dispensador Auto Sanitizer': 'D03',
  'Auto Sanitizer Dispenser': 'D03',
  'Auto Sanitizer dispenser': 'D03',
  'Auto sanitizer': 'D03',
  'Dispensador auto sanitizer': 'D03',
  'Antibacterial dispenser': 'D03',

  // === D04 Ticra Saboneteira Manual ===
  'Ticra Saboneiteira Manual': 'D04',
  'Ticra saboneteira manual': 'D04',
  'Ticra Soap dispenser manual': 'D04',
  'Ticra Soap Dispenser manual': 'D04',
  'Ticra Soap Dispenser Manual': 'D04',
  'Ticra Sopa Dispenser manual': 'D04',
  'Ticra Sopa Dispenser Manual': 'D04',
  'Ticra Soap dispenser': 'D04',
  'Ticra Soap Dispenser': 'D04',

  // === D05 Ticra Saboneteira Automático ===
  'Ticra Saboneiteira Automático': 'D05',
  'Ticra saboneteira automático': 'D05',
  'Ticra Saboneteira automática': 'D05',
  'Ticra Saboneteira Automática': 'D05',
  'Ticra Soap dispenser auto': 'D05',
  'Saboneteira automática 1100ml': 'D05',
  'Saboneteira automática (regal)': 'D06',

  // === D06 Electronic / automatic soap ===
  'Saboneiteira Electronic': 'D06',
  'Saboneteira electrónica Breeze': 'D06',
  'Saboneteira electrónica regal': 'D06',
  'Soap dispenser Automatic': 'D06',
  'Soap Dispenser Automatic': 'D06',
  'Soap dispenser auto 1100ml': 'D06',
  'Soap Dispenser Auto 1100ml': 'D06',
  'Soap dispenser auto 500ml': 'D06',
  'Soap dispenser Auto 500ml': 'D06',
  'Soap Dispenser Auto 500ml': 'D06',

  // === D07 Soap Spray ===
  'Soap Spray Dispensador': 'D07',
  'Soap spray dispensador': 'D07',
  'Soap spray dispenser': 'D07',
  'Soap Spray dispenser': 'D07',
  'Soap Spray Dispenser': 'D07',

  // === D08 Dispensador Manual (generic) ===
  'Dispensador Manual': 'D08',
  'Saboneteira manual 1400ml': 'D08',
  'Saboneteira manual 1400l': 'D08',
  'Saboneteira manual': 'D08',
  'Soap Dispenser Manual 1400ml': 'D08',
  'Soap dispenser manual 1400ml': 'D08',
  'Soap Dispenser manual 1400ml': 'D08',
  'Soap dispenser manual': 'D08',
  'Soap Dispenser Manual 500ml': 'D08',
  'Soap Dispenser manual 500ml': 'D08',
  'Manual Soap Dispenser 1400ml': 'D08',
  'Soap Dispenser': 'D08',
  'Soap dispenser': 'D08',
  'Body wash dispenser': 'D08',

  // === D09 Foam ===
  'Foam Soap Dispensador': 'D09',
  'Foam Soap Dispenser 1100ml': 'D09',

  // === D10 Clean Seat ===
  'Clean Seat Dispensador': 'D10',
  'Clean seat dispensador': 'D10',
  'Clean Seat dispenser': 'D10',
  'Clean seat dispenser': 'D10',

  // === D11 Hand dryer generic ===
  'Secador de Mãos': 'D11',
  'Secador de mão (2,3W)': 'D11',
  'Secador de mão (2.3W)': 'D11',
  'Secador de mão (2.3)': 'D11',
  'Secador de mão (2.5w)': 'D11',
  'Secador de mãos (2.3)': 'D11',
  'Secador de mãos (2.5w)': 'D11',
  'Secador das mãos (plástico)': 'D13',
  'Secador de mãos (plástico)': 'D13',
  'Hand Dryier de mão (1.8w)': 'D11',

  // === D12 Hand dryer white ===
  'Secador de Mãos Branco': 'D12',
  'Secador de mãos Branco (1.6W)': 'D12',

  // === D13 Hand dryer plastic ===
  'Secador de Mãos Plástico': 'D13',

  // === D14 She Bin ===
  'She Bin Dispensador': 'D14',
  'She bin': 'D14',
  'She Bin': 'D14',

  // === D15 Sanitary Toilet Seat ===
  'Sanitary Toilet Seat with Sensor': 'D15',

  // === D16 Eco Wipes ===
  'Eco Wipes Dispensador': 'D16',

  // === D17 Hygiene Bag ===
  'Hygiene Bag Dispensador': 'D17',

  // === D18 TR2 Branco ===
  'TR2 Dispensador Branco': 'D18',
  'TR2 branco': 'D18',
  'TR2 white': 'D18',
  'TR2 Dispenser branco': 'D18',

  // === D19 TR2 Inox ===
  'TR2 Dispensador Stainless Steel': 'D19',
  'TR2 Inox': 'D19',

  // === D20 Ticra Deca Roll ===
  'Ticra Deca Roll Dispensador': 'D20',
  'Ticra Deca roll dispensador': 'D20',
  'Ticra deca roll dispensador': 'D20',
  'Ticra Deca roll dispenser': 'D20',
  'Ticra deca roll dispenser': 'D20',
  'Ticra Deca Roll Dispenser': 'D20',
  'Ticra Deca Roll dispenser': 'D20',

  // === D21 Deca Roll Eco ===
  'Deca Roll Dispensador Eco': 'D21',
  'Deca Roll Dispenser Eco': 'D21',
  'Deca roll dispensador eco': 'D21',
  'Deca roll dispenser eco': 'D21',
  'Deca Roll dispenser Eco': 'D21',
  'Deca roll dispenser Eco': 'D21',
  'Deca roll Dispenser': 'D21',
  'Deca roll dispenser': 'D21',
  'Deca roll dispensEr eco': 'D21',
  'Deca dispensador eco': 'D21',
  'Deca dispensador Eco': 'D21',
  'Deca dispensador': 'D21',

  // === D22 Chaminé ===
  'Chaminé Dispensador': 'D22',
  'Chaminé dispenser': 'D22',
  'Chaminé Dispenser': 'D22',

  // === D23 Autocorte Automatic ===
  'Autocorte Dispensador Automático': 'D23',
  'Autocorte dispensador automático': 'D23',
  'AutoCorte dispensador automático': 'D23',
  'AutoCorte dispenser auto': 'D23',
  'Auto corte dispenser automantico': 'D23',
  'Dispensador autocorte automático': 'D23',
  'Dispensador autocorte auto': 'D23',
  'AutoCorte dispenser Automatico': 'D23',

  // === D24 Autocorte Manual ===
  'Autocorte Dispensador Manual': 'D24',
  'Autocorte dispenser manual': 'D24',
  'Autocorte dispenser Manual': 'D24',
  'AutoCorte dispenser Manual': 'D24',
  'AutoCorte manual': 'D24',

  // === D25 Toalhas ECO ===
  'Dispensador Toalhas de Mão ECO': 'D25',

  // === D26 Ticra Toalhas ===
  'Ticra Dispensador Toalhas de Mão': 'D26',

  // === D27 Jumbo ===
  'Dispensador Jumbo Rolo': 'D27',
  'Dispensador jumbo papel': 'D27',

  // === D28 Multifold (NEW) ===
  'Multifold Dispenser eco': 'D28',
  'Multifold dispenser Eco': 'D28',
  'Multifold Dispenser Eco': 'D28',
  'Multifold Dispenser': 'D28',
  'Multifold dispenser': 'D28',
  'Dispensador Multifold eco': 'D28',
  'Dispensador multifold eco': 'D28',
  'Ticra dispensador multifold': 'D28',
  'Ticra dispensador Multifold': 'D28',
  'Ticra Dispensador Multifold': 'D28',
  'Dispensador Multifold metallic': 'D28',

  // === D29 / D30 Wall Bins (NEW) ===
  'Wall bin large': 'D29',
  'Wall Bin Large': 'D29',
  'Wall bin small': 'D30',
  'Wall Bin Small': 'D30',
  'Wall Bin': 'D29', // ambiguous size in Hollard → default large

  // === D31 Pedal Bin (NEW) ===
  'Bin pedal plastic (10L)': 'D31',

  // === D32 Auto Janitor (NEW) ===
  'Auto Janitor dispensador': 'D32',
  'Auto Janitor': 'D32',
};

async function main() {
  let added = 0, skipped = 0;
  for (const [alias, code] of Object.entries(MAP)) {
    const d = await prisma.dispenserModel.findUnique({ where: { code } });
    if (!d) { console.warn('  ⚠ missing dispenser', code, 'for alias', alias); skipped++; continue; }
    await prisma.alias.upsert({
      where: { alias },
      create: { alias, dispenserModelId: d.id },
      update: { dispenserModelId: d.id },
    });
    added++;
  }
  console.log(`✓ Seeded ${added} aliases (${skipped} skipped)`);
}
main().finally(() => prisma.$disconnect());
