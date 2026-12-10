import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding...');

  // ---- Categories ----
  const categoryNames = [
    'Air freshener', 'Sanitizer', 'Soap', 'Sanitary', 'Drying', 'Feminine hygiene',
    'Wipes', 'Hygiene bags', 'Multipurpose', 'Paper', 'Towels',
  ];
  const categories: Record<string, string> = {};
  for (const name of categoryNames) {
    const c = await prisma.category.upsert({ where: { name }, create: { name }, update: {} });
    categories[name] = c.id;
  }

  // ---- Dispensers ----
  const dispensers = [
    { code: 'D01', name: 'Microburst 3000',                    cat: 'Air freshener',   trigger: 'Automatic (aerosol)', battery: true,  countdown: true },
    { code: 'D02', name: 'Airmist Dispensador',                cat: 'Air freshener',   trigger: 'Automatic',           battery: true,  countdown: true },
    { code: 'D03', name: 'Dispensador Auto Sanitizer',         cat: 'Sanitizer',       trigger: 'Automatic (sensor)',  battery: true,  countdown: false },
    { code: 'D04', name: 'Ticra Saboneiteira Manual',          cat: 'Soap',            trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D05', name: 'Ticra Saboneiteira Automático',      cat: 'Soap',            trigger: 'Automatic',           battery: true,  countdown: false },
    { code: 'D06', name: 'Saboneiteira Electronic',            cat: 'Soap',            trigger: 'Electric (automatic)',battery: true,  countdown: false },
    { code: 'D07', name: 'Soap Spray Dispensador',             cat: 'Soap',            trigger: 'Spray',               battery: false, countdown: false },
    { code: 'D08', name: 'Dispensador Manual',                 cat: 'Soap',            trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D09', name: 'Foam Soap Dispensador',              cat: 'Soap',            trigger: 'Foam',                battery: false, countdown: false },
    { code: 'D10', name: 'Clean Seat Dispensador',             cat: 'Sanitary',        trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D11', name: 'Secador de Mãos',                    cat: 'Drying',          trigger: 'Electric',            battery: false, countdown: false },
    { code: 'D12', name: 'Secador de Mãos Branco',             cat: 'Drying',          trigger: 'Electric',            battery: false, countdown: false },
    { code: 'D13', name: 'Secador de Mãos Plástico',           cat: 'Drying',          trigger: 'Electric',            battery: false, countdown: false },
    { code: 'D14', name: 'She Bin Dispensador',                cat: 'Feminine hygiene',trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D15', name: 'Sanitary Toilet Seat with Sensor',   cat: 'Sanitary',        trigger: 'Sensor',              battery: true,  countdown: false },
    { code: 'D16', name: 'Eco Wipes Dispensador',              cat: 'Wipes',           trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D17', name: 'Hygiene Bag Dispensador',            cat: 'Hygiene bags',    trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D18', name: 'TR2 Dispensador Branco',             cat: 'Multipurpose',    trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D19', name: 'TR2 Dispensador Stainless Steel',    cat: 'Multipurpose',    trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D20', name: 'Ticra Deca Roll Dispensador',        cat: 'Paper',           trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D21', name: 'Deca Roll Dispensador Eco',          cat: 'Paper',           trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D22', name: 'Chaminé Dispensador',                cat: 'Paper',           trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D23', name: 'Autocorte Dispensador Automático',   cat: 'Paper',           trigger: 'Automatic',           battery: true,  countdown: false },
    { code: 'D24', name: 'Autocorte Dispensador Manual',       cat: 'Paper',           trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D25', name: 'Dispensador Toalhas de Mão ECO',     cat: 'Towels',          trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D26', name: 'Ticra Dispensador Toalhas de Mão',   cat: 'Towels',          trigger: 'Manual',              battery: false, countdown: false },
    { code: 'D27', name: 'Dispensador Jumbo Rolo',             cat: 'Paper',           trigger: 'Manual',              battery: false, countdown: false },
  ];
  const dispenserIds: Record<string, string> = {};
  for (const d of dispensers) {
    const row = await prisma.dispenserModel.upsert({
      where: { code: d.code },
      create: { code: d.code, name: d.name, categoryId: categories[d.cat],
        triggerType: d.trigger, hasBattery: d.battery, hasCountdown: d.countdown },
      update: { name: d.name, categoryId: categories[d.cat],
        triggerType: d.trigger, hasBattery: d.battery, hasCountdown: d.countdown },
    });
    dispenserIds[d.code] = row.id;
  }

  // ---- Consumables ----
  const consumables = [
    { code: 'C01', name: 'Refill Microburst 3000 (aerossol)', cat: 'Air freshener',    compat: ['D01'] },
    { code: 'C02', name: 'Refill Airmist',                    cat: 'Air freshener',    compat: ['D02'] },
    { code: 'C03', name: 'Cartucho Auto Sanitizer',           cat: 'Sanitizer',        compat: ['D03'] },
    { code: 'C04', name: 'Sabonete Líquido 1L',               cat: 'Soap',             compat: ['D04', 'D08'] },
    { code: 'C05', name: 'Sabonete Espuma 1L',                cat: 'Soap',             compat: ['D05', 'D06', 'D09'] },
    { code: 'C06', name: 'Sabonete Spray 500ml',              cat: 'Soap',             compat: ['D07'] },
    { code: 'C07', name: 'Refill Clean Seat',                 cat: 'Sanitary',         compat: ['D10'] },
    { code: 'C09', name: 'Sacos She Bin',                     cat: 'Feminine hygiene', compat: ['D14'] },
    { code: 'C10', name: 'Película Sanitary Seat',            cat: 'Sanitary',         compat: ['D15'] },
    { code: 'C11', name: 'Refill Eco Wipes',                  cat: 'Wipes',            compat: ['D16'] },
    { code: 'C12', name: 'Sacos Hygiene Bag',                 cat: 'Hygiene bags',     compat: ['D17'] },
    { code: 'C13', name: 'Toalhas/Zíper TR2',                 cat: 'Multipurpose',     compat: ['D18', 'D19'] },
    { code: 'C14', name: 'Rolo Deca Roll',                    cat: 'Paper',            compat: ['D20', 'D21'] },
    { code: 'C15', name: 'Rolo Chaminé',                      cat: 'Paper',            compat: ['D22'] },
    { code: 'C16', name: 'Rolo Autocorte',                    cat: 'Paper',            compat: ['D23', 'D24'] },
    { code: 'C17', name: 'Toalhas de Mão ECO',                cat: 'Towels',           compat: ['D25'] },
    { code: 'C18', name: 'Toalhas Ticra',                     cat: 'Towels',           compat: ['D26'] },
    { code: 'C19', name: 'Rolo Jumbo',                        cat: 'Paper',            compat: ['D27'] },
  ];
  for (const c of consumables) {
    const row = await prisma.consumableModel.upsert({
      where: { code: c.code },
      create: { code: c.code, name: c.name, categoryId: categories[c.cat], unit: 'unit' },
      update: { name: c.name, categoryId: categories[c.cat] },
    });
    for (const dc of c.compat) {
      await prisma.compatibility.upsert({
        where: { dispenserModelId_consumableModelId: {
          dispenserModelId: dispenserIds[dc], consumableModelId: row.id } },
        create: { dispenserModelId: dispenserIds[dc], consumableModelId: row.id },
        update: {},
      });
    }
  }

  // ---- Default settings ----
  const settings: Record<string, string> = {
    battery_alert_below_bars: '2',
    days_alert_at_or_below: '10',
    gps_max_distance_m: '200',
    email_notifications: 'false',
    whatsapp_notifications: 'false',
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }

  // ---- Test users ----
  const hash = await bcrypt.hash('ChangeMe123!', 10);
  const users = [
    { email: 'admin@local.test',      name: 'Admin',      role: 'ADMIN' },
    { email: 'supervisor@local.test', name: 'Supervisor', role: 'SUPERVISOR' },
    { email: 'ceo@local.test',        name: 'CEO',        role: 'CEO' },
    { email: 'inspector@local.test',  name: 'Inspector',  role: 'INSPECTOR' },
  ];
  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      create: { email: u.email, name: u.name, role: u.role, passwordHash: hash, active: true, language: 'en' },
      update: { name: u.name, role: u.role, passwordHash: hash, active: true },
    });
  }

  console.log('Seed complete.');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
