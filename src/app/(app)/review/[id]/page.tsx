import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { can } from '@/lib/permissions';
import { prisma } from '@/lib/db';
import { ReviewDetail } from './ReviewDetail';

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function Page({ params }: PageProps) {
  const { id } = await params;
  const s = await getSession();
  if (!s) redirect('/login');
  if (!can(s.role as any, 'inspection:review')) redirect('/dashboard');
  const inspection = await prisma.inspection.findUnique({
    where: { id },
    include: {
      visit: { include: { site: { include: { client: true } } } },
      inspector: true,
      areaScores: { include: { area: true } },
      itemFlags: { include: { installation: { include: { dispenserModel: true } } } },
      readings: { include: { installation: { include: { dispenserModel: true } } } },
      replacements: { include: { installation: { include: { dispenserModel: true } }, consumableModel: true } },
    },
  });
  if (!inspection) redirect('/review');
  return <ReviewDetail inspection={JSON.parse(JSON.stringify(inspection))} />;
}
