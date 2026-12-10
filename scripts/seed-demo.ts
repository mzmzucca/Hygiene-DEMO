import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const clients = [
    { name: 'TV Miramar', sites: [{ name: 'Sede', address: 'Av. Julius Nyerere', city: 'Maputo', lat: -25.969, lng: 32.573 }] },
    { name: 'Hotel Terminus', sites: [{ name: 'Centro', address: 'Av. da Marginal', city: 'Maputo', lat: -25.976, lng: 32.605 }] },
    { name: 'Joaquim Chaves', sites: [
      { name: 'Baixa', address: 'Rua da Sé', city: 'Maputo', lat: -25.968, lng: 32.573 },
      { name: 'Matola', address: 'Av. da OUA', city: 'Matola', lat: -25.962, lng: 32.458 },
    ]},
  ];

  const dispensers = await prisma.dispenserModel.findMany({ take: 4 });

  for (const c of clients) {
    const client = await prisma.client.upsert({
      where: { name: c.name }, create: { name: c.name }, update: {},
    });
    for (const s of c.sites) {
      let site = await prisma.site.findFirst({ where: { name: s.name, clientId: client.id } });
      if (!site) {
        site = await prisma.site.create({
          data: {
            clientId: client.id, name: s.name, address: s.address, city: s.city,
            latitude: s.lat, longitude: s.lng, inspectionFrequency: 'MONTHLY',
          },
        });
      }
      let area = await prisma.area.findFirst({ where: { siteId: site.id, name: 'Unassigned' } });
      if (!area) {
        area = await prisma.area.create({ data: { siteId: site.id, name: 'Unassigned', type: 'OTHER' } });
      }
      for (const d of dispensers) {
        const exists = await prisma.installation.findFirst({ where: { areaId: area.id, dispenserModelId: d.id } });
        if (!exists) {
          await prisma.installation.create({
            data: { areaId: area.id, dispenserModelId: d.id, quantity: 2 + Math.floor(Math.random() * 6) },
          });
        }
      }
    }
  }

  // Also give the inspector a visit today so they see something
  const inspector = await prisma.user.findUnique({ where: { email: 'inspector@local.test' } });
  const firstSite = await prisma.site.findFirst();
  if (inspector && firstSite) {
    const exists = await prisma.visit.findFirst({ where: { siteId: firstSite.id, assignedInspectorId: inspector.id } });
    if (!exists) {
      await prisma.visit.create({
        data: {
          siteId: firstSite.id,
          assignedInspectorId: inspector.id,
          plannedDate: new Date(),
          status: 'SCHEDULED',
        },
      });
    }
  }

  console.log('✓ Demo data seeded: 3 clients, 4 sites, 16 installations, 1 visit for inspector@local.test');
}
main().finally(() => prisma.$disconnect());
