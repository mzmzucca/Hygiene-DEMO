import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  if (!s) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const year = parseInt(url.searchParams.get('year') ?? String(new Date().getFullYear()), 10);
  const clientId = url.searchParams.get('clientId');
  const siteId = url.searchParams.get('siteId');

  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1));
  const replacements = await prisma.replacement.findMany({
    where: {
      inspection: { status: 'APPROVED', submittedAt: { gte: yearStart, lt: yearEnd } },
      ...(siteId ? { installation: { area: { siteId } } } : {}),
      ...(clientId ? { installation: { area: { site: { clientId } } } } : {}),
    },
    include: { consumableModel: true },
  });

  // rows = consumables, columns = Jan..Dec
  const matrix: Record<string, number[]> = {};
  for (const r of replacements) {
    const name = r.consumableModel.name;
    matrix[name] ??= Array(12).fill(0);
    const m = new Date(r.inspection ? (r.inspection as any).submittedAt ?? r.createdAt : r.createdAt).getUTCMonth();
    matrix[name][m] += r.quantity;
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Consumption');
  const headers = ['Consumable', 'Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','Total'];
  ws.addRow(headers);
  for (const [name, months] of Object.entries(matrix)) {
    const total = months.reduce((a, b) => a + b, 0);
    ws.addRow([name, ...months, total]);
  }
  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf), {
    headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="consumption-${year}.xlsx"` },
  });
}
