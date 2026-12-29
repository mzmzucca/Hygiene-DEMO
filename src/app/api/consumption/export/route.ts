import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);

  if (!s) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  const url = new URL(req.url);

  const year = parseInt(
    url.searchParams.get('year') ?? String(new Date().getFullYear()),
    10
  );

  const clientId = url.searchParams.get('clientId');
  const siteId = url.searchParams.get('siteId');

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    return NextResponse.json(
      { error: 'Invalid year' },
      { status: 400 }
    );
  }

  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1));

  const installationFilters = [];

  if (siteId) {
    installationFilters.push({
      area: { siteId },
    });
  }

  if (clientId) {
    installationFilters.push({
      area: {
        site: { clientId },
      },
    });
  }

  const replacements = await prisma.replacement.findMany({
    where: {
      inspection: {
        status: 'APPROVED',
        submittedAt: {
          gte: yearStart,
          lt: yearEnd,
        },
      },
      ...(installationFilters.length > 0
        ? {
            installation: {
              AND: installationFilters,
            },
          }
        : {}),
    },
    include: {
      consumableModel: true,
      inspection: {
        select: {
          submittedAt: true,
        },
      },
    },
  });

  // Organizar os consumíveis por mês.
  const matrix: Record<string, number[]> = {};

  for (const r of replacements) {
    const name = r.consumableModel.name;

    matrix[name] ??= Array(12).fill(0);

    const referenceDate = r.inspection.submittedAt ?? r.createdAt;
    const month = referenceDate.getUTCMonth();

    matrix[name][month] += r.quantity;
  }

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Consumption');

  const headers = [
    'Consumable',
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
    'Total',
  ];

  worksheet.addRow(headers);

  for (const [name, months] of Object.entries(matrix)) {
    const total = months.reduce((a, b) => a + b, 0);

    worksheet.addRow([
      name,
      ...months,
      total,
    ]);
  }

  worksheet.getRow(1).font = { bold: true };
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];

  worksheet.columns = [
    { width: 30 },
    ...Array.from({ length: 12 }, () => ({ width: 12 })),
    { width: 14 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();

  return new NextResponse(Buffer.from(buffer), {
    headers: {
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition':
        `attachment; filename="consumption-${year}.xlsx"`,
    },
  });
}
