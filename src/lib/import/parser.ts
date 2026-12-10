import * as ExcelJS from 'exceljs';

export type BlockItem = { rawName: string; quantity: number; unit: string };
export type Block = { headerName: string; items: BlockItem[]; sourceSheet: string; startRow: number };
export type ParseResult = { blocks: Block[] };

function getCellString(row: ExcelJS.Row, col: number): string {
  const cell = row.getCell(col);
  const v = cell.value;
  if (v == null) return '';
  if (typeof v === 'object' && 'text' in v) return String((v as any).text ?? '');
  if (typeof v === 'object' && 'richText' in v) return ((v as any).richText as any[]).map((x) => x.text).join('');
  return String(v);
}
function isHeaderRow(row: ExcelJS.Row): boolean {
  const a = getCellString(row, 1).trim().toLowerCase();
  const b = getCellString(row, 2).trim().toLowerCase();
  return a === 'dispensador' && b.startsWith('quantidade');
}

export async function parseInventory(filePath: string): Promise<ParseResult> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const blocks: Block[] = [];
  for (const ws of wb.worksheets) {
    const rows = ws.rowCount;
    let currentHeader: string | null = null;
    let currentItems: BlockItem[] = [];
    let currentStartRow = 0;
    for (let r = 1; r <= rows; r++) {
      const row = ws.getRow(r);
      const a = getCellString(row, 1).trim();
      const b = getCellString(row, 2).trim();
      const c = getCellString(row, 3).trim();
      if (!a && !b) continue;

      if (isHeaderRow(row)) continue;

      if (a.toLowerCase().startsWith('total')) {
        if (currentHeader && currentItems.length > 0) {
          blocks.push({ headerName: currentHeader, items: currentItems, sourceSheet: ws.name, startRow: currentStartRow });
        }
        currentHeader = null;
        currentItems = [];
        continue;
      }

      // Header row: only column A has value, other columns empty
      if (a && !b && !c) {
        // Flush previous block if there is one
        if (currentHeader && currentItems.length > 0) {
          blocks.push({ headerName: currentHeader, items: currentItems, sourceSheet: ws.name, startRow: currentStartRow });
        }
        currentHeader = a;
        currentItems = [];
        currentStartRow = r;
        continue;
      }

      // Item row
      if (currentHeader && a && b) {
        const qty = parseInt(b.replace(/[^\d]/g, ''), 10);
        if (!isNaN(qty) && qty > 0) {
          currentItems.push({ rawName: a, quantity: qty, unit: c || 'unit' });
        }
      }
    }
    if (currentHeader && currentItems.length > 0) {
      blocks.push({ headerName: currentHeader, items: currentItems, sourceSheet: ws.name, startRow: currentStartRow });
    }
  }
  return { blocks };
}

// Grouping suggestion: same prefix before "(", spaces, or dash
export type GroupSuggestion = { parentName: string; siteNames: string[] };
export function suggestGroups(blocks: Block[]): GroupSuggestion[] {
  const groups = new Map<string, string[]>();
  const nameCount = new Map<string, number>();
  for (const b of blocks) nameCount.set(b.headerName, (nameCount.get(b.headerName) ?? 0) + 1);

  for (const b of blocks) {
    const n = b.headerName;
    // Extract prefix: text before first "(" or last token if the name looks like a site
    const m = n.match(/^([A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+){0,2})/);
    let key = n;
    if (m && m[1] && m[1].length >= 4) {
      // Heuristic: if first word looks like a company (e.g. "Joaquim Chaves", "Nero Itália", "VIP", "Grindrod", "Mira Flores")
      // Use longest prefix shared with another block name.
      const candidates = blocks.filter((x) => x !== b && x.headerName.startsWith(m[1]!));
      if (candidates.length > 0) key = m[1];
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(n);
  }
  const out: GroupSuggestion[] = [];
  for (const [k, v] of groups) {
    out.push({ parentName: k, siteNames: v });
  }
  return out;
}
