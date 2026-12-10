import { prisma } from '../db';
import { parseInventory, type Block } from './parser';
import { matchDispenser } from './matcher';
import { writeAudit } from '../audit';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function longestCommonPrefixWords(a: string, b: string): { prefix: string; length: number } {
  const wa = a.split(/\s+/).filter(Boolean);
  const wb = b.split(/\s+/).filter(Boolean);
  let n = 0;
  while (n < wa.length && n < wb.length && norm(wa[n]) === norm(wb[n])) n++;
  return { prefix: wa.slice(0, n).join(' '), length: n };
}

export type GroupSuggestion = { parentName: string; siteNames: string[] };

export function suggestGroups(blocks: Block[]): GroupSuggestion[] {
  const seen = new Set<string>();
  const deduped: Block[] = [];
  for (const b of blocks) { if (!seen.has(b.headerName)) { seen.add(b.headerName); deduped.push(b); } }

  const keys = new Map<string, { display: string; sites: string[] }>();
  for (const b of deduped) {
    let bestPrefix = ''; let bestLen = 0;
    for (const other of deduped) {
      if (other.headerName === b.headerName) continue;
      const { prefix, length } = longestCommonPrefixWords(b.headerName, other.headerName);
      if (length > bestLen) { bestPrefix = prefix; bestLen = length; }
    }
    const key = bestLen >= 1 ? norm(bestPrefix) : norm(b.headerName);
    const display = bestLen >= 1 ? bestPrefix : b.headerName;
    if (!keys.has(key)) keys.set(key, { display, sites: [] });
    keys.get(key)!.sites.push(b.headerName);
  }
  return Array.from(keys.values()).map((val) => ({ parentName: val.display, siteNames: val.sites }));
}

export type PreviewRow = {
  blockHeader: string; blockSourceSheet: string; blockStartRow: number;
  rawName: string; quantity: number; unit: string;
  match: 'alias' | 'exact' | 'fuzzy' | 'review';
  dispenserModelId?: string; confidence: number; bestCandidate?: string;
};

export type PreviewResult = {
  groups: GroupSuggestion[];
  rows: PreviewRow[];
  duplicates: string[];
  flagged: string[];
  excludedDuplicates: { name: string; sourceSheet: string; startRow: number }[];
  skippedBlocks: { name: string; sourceSheet: string; startRow: number; reason: string }[];
  summary: {
    totalBlocks: number; uniqueBlocks: number; clients: number; sites: number;
    installations: number; totalQuantity: number; toReview: number;
    excludedDuplicatesCount: number; skippedBlocksCount: number;
  };
};

function blockSignature(b: Block): string {
  const total = b.items.reduce((s, i) => s + i.quantity, 0);
  return `${norm(b.headerName)}|${b.items.length}|${total}`;
}

const SKIP_BLOCK_NAMES = ['outra'];

export async function buildPreview(filePath: string): Promise<PreviewResult> {
  const { blocks } = await parseInventory(filePath);
  const totalBlocks = blocks.length;

  const skippedBlocks: PreviewResult['skippedBlocks'] = [];
  const kept: Block[] = [];
  for (const b of blocks) {
    if (SKIP_BLOCK_NAMES.includes(norm(b.headerName))) skippedBlocks.push({ name: b.headerName, sourceSheet: b.sourceSheet, startRow: b.startRow, reason: 'Skipped rule' });
    else kept.push(b);
  }

  const sigMap = new Set<string>();
  const excludedDuplicates: PreviewResult['excludedDuplicates'] = [];
  const uniqueBlocks: Block[] = [];
  for (const b of kept) {
    const sig = blockSignature(b);
    if (sigMap.has(sig)) { excludedDuplicates.push({ name: b.headerName, sourceSheet: b.sourceSheet, startRow: b.startRow }); continue; }
    sigMap.add(sig); uniqueBlocks.push(b);
  }

  const dispensers = await prisma.dispenserModel.findMany({ where: { archivedAt: null }, select: { id: true, code: true, name: true } });
  const aliases = await prisma.alias.findMany();
  const groups = suggestGroups(uniqueBlocks);

  const rows: PreviewRow[] = [];
  let toReview = 0; let totalQuantity = 0;
  for (const b of uniqueBlocks) {
    for (const item of b.items) {
      const r = matchDispenser(item.rawName, dispensers, aliases);
      const base: PreviewRow = {
        blockHeader: b.headerName, blockSourceSheet: b.sourceSheet, blockStartRow: b.startRow,
        rawName: item.rawName, quantity: item.quantity, unit: item.unit,
        match: r.kind === 'review' ? 'review' : r.kind,
        confidence: r.kind === 'review' ? r.bestConfidence : r.confidence,
      };
      if (r.kind === 'review') { base.bestCandidate = r.bestCandidate; toReview++; }
      else base.dispenserModelId = r.dispenserModelId;
      rows.push(base);
      totalQuantity += item.quantity;
    }
  }

  return {
    groups, rows,
    duplicates: excludedDuplicates.map((d) => `${d.name} (${d.sourceSheet})`),
    flagged: [],
    excludedDuplicates, skippedBlocks,
    summary: {
      totalBlocks, uniqueBlocks: uniqueBlocks.length, clients: groups.length,
      sites: new Set(rows.map((r) => r.blockHeader)).size,
      installations: rows.length, totalQuantity, toReview,
      excludedDuplicatesCount: excludedDuplicates.length, skippedBlocksCount: skippedBlocks.length,
    },
  };
}

export type ConfirmPayload = { groups: GroupSuggestion[]; rows: PreviewRow[]; overrides: Record<string, string>; };

export async function confirmImport(payload: ConfirmPayload, userId: string) {
  const siteToClient = new Map<string, string>();
  for (const g of payload.groups) for (const site of g.siteNames) siteToClient.set(site, g.parentName);

  const batch = await prisma.importBatch.create({ data: { filename: 'inventory.xlsx', status: 'RUNNING', createdById: userId } });
  let created = 0, skipped = 0;

  const clientIds = new Map<string, string>();
  for (const clientName of new Set(siteToClient.values())) {
    let c = await prisma.client.findFirst({ where: { name: clientName, archivedAt: null } });
    if (!c) c = await prisma.client.create({ data: { name: clientName } });
    clientIds.set(clientName, c.id);
  }

  const siteIds = new Map<string, { siteId: string; areaId: string }>();
  for (const blockName of new Set(payload.rows.map((r) => r.blockHeader))) {
    const clientName = siteToClient.get(blockName) ?? blockName;
    const clientId = clientIds.get(clientName);
    if (!clientId) { skipped++; continue; }
    
    let site = await prisma.site.findFirst({ where: { clientId, name: blockName, archivedAt: null } });
    if (!site) site = await prisma.site.create({ data: { clientId, name: blockName, inspectionFrequency: 'MONTHLY' } });
    
    let area = await prisma.area.findFirst({ where: { siteId: site.id, name: 'Unassigned', archivedAt: null } });
    if (!area) area = await prisma.area.create({ data: { siteId: site.id, name: 'Unassigned', type: 'OTHER' } });
    
    // SAFE ARCHIVE instead of delete
    await prisma.installation.updateMany({ where: { areaId: area.id }, data: { archivedAt: new Date() } });
    siteIds.set(blockName, { siteId: site.id, areaId: area.id });
  }

  for (const r of payload.rows) {
    let dmId = r.dispenserModelId;
    if (!dmId && payload.overrides[r.rawName]) {
      dmId = payload.overrides[r.rawName];
      await prisma.alias.upsert({ where: { alias: r.rawName }, create: { alias: r.rawName, dispenserModelId: dmId }, update: { dispenserModelId: dmId } });
    }
    if (!dmId) { skipped++; continue; }
    const site = siteIds.get(r.blockHeader);
    if (!site) { skipped++; continue; }
    
    await prisma.installation.create({
      data: { areaId: site.areaId, dispenserModelId: dmId, quantity: r.quantity, contractType: 'NOT_SET', status: 'ACTIVE' },
    });
    created++;
  }

  await prisma.importBatch.update({ where: { id: batch.id }, data: { status: 'COMPLETED' } });
  await writeAudit({ userId, action: 'import-confirmed', entity: 'ImportBatch', entityId: batch.id, after: { created, skipped } });
  return { batchId: batch.id, created, skipped, clientCount: clientIds.size, siteCount: siteIds.size };
}
