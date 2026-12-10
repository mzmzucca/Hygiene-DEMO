import { NextRequest, NextResponse } from 'next/server';
import path from 'node:path';
import fs from 'node:fs';
import * as ExcelJS from 'exceljs';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';

export async function GET(req: NextRequest) {
  const s = await getSessionFromRequest(req);
  try { requirePermission(s, 'import:run'); } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }

  const candidates = [
    path.join(process.cwd(), 'data', 'Support_Tables_for_the_Hygiene_Management_System_-_for_IT_Submission.xlsx'),
    path.join(process.cwd(), 'data', 'Support Tables for the Hygiene Management System - for IT Submission.xlsx'),
  ];
  const file = candidates.find((c) => fs.existsSync(c));
  if (!file) return NextResponse.json({ error: 'Support Tables file not found in data/' }, { status: 404 });

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const ws = wb.worksheets[0];
  const sheetD: string[] = [];
  const sheetC: string[] = [];
  for (let r = 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const a = String(row.getCell(1).value ?? '').trim();
    const f = String(row.getCell(6).value ?? '').trim();
    if (/^D\d{2}$/.test(a)) sheetD.push(a);
    if (/^C\d{2}$/.test(f)) sheetC.push(f);
  }

  const dbD = (await prisma.dispenserModel.findMany({ select: { code: true } })).map((x) => x.code).sort();
  const dbC = (await prisma.consumableModel.findMany({ select: { code: true } })).map((x) => x.code).sort();

  const missingD = dbD.filter((x) => !sheetD.includes(x));
  const extraD = sheetD.filter((x) => !dbD.includes(x) && x !== 'D08');
  const missingC = dbC.filter((x) => !sheetC.includes(x));
  // C08 in the sheet is "N/A (equipment)" per spec — not a real consumable
  const extraC = sheetC.filter((x) => !dbC.includes(x) && x !== 'C08');

  return NextResponse.json({
    ok: missingD.length === 0 && missingC.length === 0 && extraD.length === 0 && extraC.length === 0,
    dispensers: { inFile: sheetD.length, inDb: dbD.length, missingInFile: missingD, extraInFile: extraD },
    consumables: { inFile: sheetC.length, inDb: dbC.length, missingInFile: missingC, extraInFile: extraC },
  });
}
