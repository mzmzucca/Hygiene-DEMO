import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log('Deleting related records (inspections, visits, alerts)...');
  await prisma.notification.deleteMany({});
  await prisma.alert.deleteMany({});
  await prisma.replacement.deleteMany({});
  await prisma.reading.deleteMany({});
  await prisma.itemFlag.deleteMany({});
  await prisma.areaScore.deleteMany({});
  await prisma.inspection.deleteMany({});
  await prisma.visit.deleteMany({});
  
  console.log('Deleting installations, areas, sites, and clients...');
  await prisma.installation.deleteMany({});
  await prisma.area.deleteMany({});
  await prisma.site.deleteMany({});
  await prisma.client.deleteMany({});
  
  console.log('✓ Database completely cleaned.');
}
main().finally(() => prisma.$disconnect());
