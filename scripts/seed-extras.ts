import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  // Add "Waste" category
  const waste = await prisma.category.upsert({ where: { name: 'Waste' }, create: { name: 'Waste' }, update: {} });

  const extras = [
    { code: 'D28', name: 'Multifold Dispensador', cat: 'Towels',          trigger: 'Manual' },
    { code: 'D29', name: 'Wall Bin Large',         cat: 'Waste',           trigger: 'Manual' },
    { code: 'D30', name: 'Wall Bin Small',         cat: 'Waste',           trigger: 'Manual' },
    { code: 'D31', name: 'Bin Pedal Plastic 10L',  cat: 'Waste',           trigger: 'Manual' },
    { code: 'D32', name: 'Auto Janitor Dispensador', cat: 'Multipurpose',  trigger: 'Manual' },
  ];

  for (const d of extras) {
    let catId = waste.id;
    if (d.cat !== 'Waste') {
      const c = await prisma.category.findUnique({ where: { name: d.cat } });
      if (!c) { console.warn('missing category', d.cat); continue; }
      catId = c.id;
    }
    await prisma.dispenserModel.upsert({
      where: { code: d.code },
      create: { code: d.code, name: d.name, categoryId: catId, triggerType: d.trigger, hasBattery: false, hasCountdown: false },
      update: { name: d.name, categoryId: catId, triggerType: d.trigger },
    });
  }

  console.log('✓ Added 5 new dispenser models (D28–D32) + Waste category');
}
main().finally(() => prisma.$disconnect());
