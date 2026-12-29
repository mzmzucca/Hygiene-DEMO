import * as ExcelJS from 'exceljs';

export type BlockItem = {
  rawName: string;
  quantity: number;
  unit: string;
};

export type Block = {
  headerName: string;
  items: BlockItem[];
  sourceSheet: string;
  startRow: number;
};

export type ParseResult = {
  blocks: Block[];
  warnings: string[];
};

type RichTextPart = {
  text?: string;
};

type CellObjectValue = {
  result?: unknown;
  richText?: RichTextPart[];
  text?: unknown;
  hyperlink?: unknown;
};

function getCellString(
  row: ExcelJS.Row,
  column: number
): string {
  const cell = row.getCell(column);

  // Células unidas: utilizar apenas a célula principal.
  if (
    cell.isMerged &&
    cell.master.address !== cell.address
  ) {
    return '';
  }

  const value = cell.value;

  if (value === null || value === undefined) {
    return '';
  }

  if (typeof value === 'object') {
    const objectValue = value as CellObjectValue;

    // Fórmulas.
    if ('result' in objectValue) {
      return String(objectValue.result ?? '').trim();
    }

    // Texto formatado.
    if (Array.isArray(objectValue.richText)) {
      return objectValue.richText
        .map((part) => part.text ?? '')
        .join('')
        .trim();
    }

    // Hiperligações.
    if ('hyperlink' in objectValue) {
      return String(
        objectValue.text ?? objectValue.hyperlink ?? ''
      ).trim();
    }

    // Outros valores com propriedade text.
    if ('text' in objectValue) {
      return String(objectValue.text ?? '').trim();
    }

    return '';
  }

  return String(value).trim();
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function isHeaderRow(row: ExcelJS.Row): boolean {
  const a = normalize(getCellString(row, 1));
  const b = normalize(getCellString(row, 2));

  return (
    a === 'dispensador' &&
    b.startsWith('quantidade')
  );
}

function parseQuantity(value: string): number | null {
  const cleaned = value
    .replace(/\s/g, '')
    .replace(',', '.');

  const quantity = Number(cleaned);

  if (
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    return null;
  }

  return quantity;
}

function isClientHeader(
  a: string,
  b: string,
  c: string
): boolean {
  return Boolean(a) && !b && !c;
}

function blockSignature(block: Block): string {
  const items = block.items
    .map((item) => ({
      name: normalize(item.rawName),
      quantity: item.quantity,
      unit: normalize(item.unit),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return JSON.stringify({
    name: normalize(block.headerName),
    items,
  });
}

export async function parseInventory(
  filePath: string
): Promise<ParseResult> {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.readFile(filePath);

  const blocks: Block[] = [];
  const warnings: string[] = [];

  const allowedSheets = [
    'UPDATED 1',
    'UPDATED 2',
  ];

  for (const sheetName of allowedSheets) {
    const worksheet = workbook.getWorksheet(sheetName);

    if (!worksheet) {
      warnings.push(
        `Folha não encontrada: ${sheetName}`
      );

      continue;
    }

    let currentHeader: string | null = null;
    let currentItems: BlockItem[] = [];
    let currentStartRow = 0;

    function flushBlock() {
      if (
        currentHeader &&
        currentItems.length > 0
      ) {
        blocks.push({
          headerName: currentHeader,
          items: [...currentItems],
          sourceSheet: worksheet.name,
          startRow: currentStartRow,
        });
      }

      currentHeader = null;
      currentItems = [];
      currentStartRow = 0;
    }

    for (
      let rowNumber = 1;
      rowNumber <= worksheet.rowCount;
      rowNumber++
    ) {
      const row = worksheet.getRow(rowNumber);

      const a = getCellString(row, 1);
      const b = getCellString(row, 2);
      const c = getCellString(row, 3);

      if (!a && !b && !c) {
        continue;
      }

      if (isHeaderRow(row)) {
        continue;
      }

      if (normalize(a).startsWith('total')) {
        flushBlock();
        continue;
      }

      if (isClientHeader(a, b, c)) {
        flushBlock();

        currentHeader = a;
        currentStartRow = rowNumber;

        continue;
      }

      if (!currentHeader || !a || !b) {
        continue;
      }

      const quantity = parseQuantity(b);

      if (quantity === null) {
        warnings.push(
          `${worksheet.name}, linha ${rowNumber}: ` +
          `quantidade inválida para ${a}`
        );

        continue;
      }

      currentItems.push({
        rawName: a,
        quantity,
        unit: c || 'unid.',
      });
    }

    flushBlock();
  }

  // Remover apenas blocos integralmente iguais.
  const seen = new Set<string>();
  const uniqueBlocks: Block[] = [];

  for (const block of blocks) {
    const signature = blockSignature(block);

    if (seen.has(signature)) {
      warnings.push(
        `Bloco duplicado ignorado: ${block.headerName} ` +
        `(${block.sourceSheet})`
      );

      continue;
    }

    seen.add(signature);
    uniqueBlocks.push(block);
  }

  return {
    blocks: uniqueBlocks,
    warnings,
  };
}

// Não inferir relações entre clientes.
// Cada cabeçalho representa inicialmente um cliente/site.
export type GroupSuggestion = {
  parentName: string;
  siteNames: string[];
};

export function suggestGroups(
  blocks: Block[]
): GroupSuggestion[] {
  const groups = new Map<string, GroupSuggestion>();

  for (const block of blocks) {
    const key = normalize(block.headerName);

    if (!groups.has(key)) {
      groups.set(key, {
        parentName: block.headerName,
        siteNames: [block.headerName],
      });
    }
  }

  return Array.from(groups.values());
}
