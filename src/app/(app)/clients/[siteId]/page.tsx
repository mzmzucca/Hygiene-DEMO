import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { SiteDetail } from './SiteDetail';

export default async function Page({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;

  const s = await getSession();
  if (!s) redirect('/login');

  const site = await prisma.site.findUnique({
    where: { id: siteId },
    include: {
      client: true,
      areas: {
        where: { archivedAt: null },
        orderBy: { name: 'asc' },
        include: {
          installations: {
            where: { archivedAt: null },
            orderBy: { createdAt: 'asc' },
            include: { dispenserModel: { include: { category: true } } },
          },
        },
      },
    },
  });
  if (!site) redirect('/clients');
  const dispensers = await prisma.dispenserModel.findMany({ where: { archivedAt: null }, include: { category: true }, orderBy: { code: 'asc' } });
  return <SiteDetail site={JSON.parse(JSON.stringify(site))} dispensers={JSON.parse(JSON.stringify(dispensers))} role={s.role} />;
}
