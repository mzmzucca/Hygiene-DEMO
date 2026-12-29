import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { InspectionForm } from './InspectionForm';

type PageProps = {
  params: Promise<{
    visitId: string;
  }>;
};

export default async function Page({ params }: PageProps) {
  const { visitId } = await params;

  const s = await getSession();

  if (!s || s.role !== 'INSPECTOR') {
    redirect('/dashboard');
  }

  const visit = await prisma.visit.findUnique({
    where: { id: visitId },
    include: {
      site: {
        include: {
          client: true,
          areas: {
            where: { archivedAt: null },
            include: {
              installations: {
                where: { archivedAt: null },
                include: {
                  dispenserModel: {
                    include: {
                      compatibilities: {
                        include: {
                          consumableModel: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      inspection: {
        include: {
          areaScores: true,
          itemFlags: true,
          readings: true,
          replacements: true,
	  equipmentAssessments: true,
          equipmentCounts: true,
        },
      },
    },
  });

  if (!visit || visit.assignedInspectorId !== s.userId) {
    redirect('/inspector/visits');
  }

  return <InspectionForm visit={JSON.parse(JSON.stringify(visit))} />;
}
