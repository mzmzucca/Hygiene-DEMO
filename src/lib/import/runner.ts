import { prisma } from '../db';
import { parseInventory, type Block } from './parser';
import { matchDispenser } from './matcher';
import { writeAudit } from '../audit';

const norm = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export type GroupSuggestion = {
  parentName: string;
  siteNames: string[];
};

export type PreviewRow = {
  blockHeader: string;
  blockSourceSheet: string;
  blockStartRow: number;
  rawName: string;
  quantity: number;
  unit: string;
  match: 'alias' | 'exact' | 'fuzzy' | 'review';
  dispenserModelId?: string;
  confidence: number;
  bestCandidate?: string;
};

export type PreviewResult = {
  groups: GroupSuggestion[];
  rows: PreviewRow[];
  duplicates: string[];
  flagged: string[];
  excludedDuplicates: {
    name: string;
    sourceSheet: string;
    startRow: number;
  }[];
  skippedBlocks: {
    name: string;
    sourceSheet: string;
    startRow: number;
    reason: string;
  }[];
  warnings: string[];
  summary: {
    totalBlocks: number;
    uniqueBlocks: number;
    clients: number;
    sites: number;
    installations: number;
    totalQuantity: number;
    toReview: number;
    excludedDuplicatesCount: number;
    skippedBlocksCount: number;
  };
};

function createGroups(blocks: Block[]): GroupSuggestion[] {
  const seen = new Set<string>();
  const groups: GroupSuggestion[] = [];

  for (const block of blocks) {
    const key = norm(block.headerName);

    if (!key || seen.has(key)) continue;

    seen.add(key);

    groups.push({
      parentName: block.headerName.trim(),
      siteNames: [block.headerName.trim()],
    });
  }

  return groups;
}

export async function buildPreview(
  filePath: string
): Promise<PreviewResult> {
  const parsed = await parseInventory(filePath);
  const blocks = parsed.blocks;

  const skippedBlocks: PreviewResult['skippedBlocks'] = [];
  const keptBlocks: Block[] = [];

  for (const block of blocks) {
    if (norm(block.headerName) === 'outra') {
      skippedBlocks.push({
        name: block.headerName,
        sourceSheet: block.sourceSheet,
        startRow: block.startRow,
        reason: 'Cabeçalho genérico. Requer identificação manual.',
      });
      continue;
    }

    keptBlocks.push(block);
  }

  const dispensers = await prisma.dispenserModel.findMany({
    where: { archivedAt: null },
    select: {
      id: true,
      code: true,
      name: true,
    },
  });

  const aliases = await prisma.alias.findMany({
    select: {
      alias: true,
      dispenserModelId: true,
    },
  });

  const dispenserNames = new Map(
    dispensers.map((item) => [item.id, item.name])
  );

  const groups = createGroups(keptBlocks);
  const rows: PreviewRow[] = [];

  let toReview = 0;
  let totalQuantity = 0;

  for (const block of keptBlocks) {
    for (const item of block.items) {
      const result = matchDispenser(
        item.rawName,
        dispensers,
        aliases
      );

      const row: PreviewRow = {
        blockHeader: block.headerName,
        blockSourceSheet: block.sourceSheet,
        blockStartRow: block.startRow,
        rawName: item.rawName,
        quantity: item.quantity,
        unit: item.unit,
        match: 'review',
        confidence: 0,
      };

      if (
        result.kind === 'alias' ||
        result.kind === 'exact'
      ) {
        row.match = result.kind;
        row.dispenserModelId = result.dispenserModelId;
        row.confidence = result.confidence;
      } else {
        // Correspondências fuzzy ficam pendentes de confirmação manual.
        row.match = 'review';
        row.confidence =
          result.kind === 'fuzzy'
            ? result.confidence
            : result.bestConfidence;

        if (result.kind === 'fuzzy') {
          row.bestCandidate =
            dispenserNames.get(result.dispenserModelId);
        } else if (result.bestCandidate) {
          row.bestCandidate =
            dispenserNames.get(result.bestCandidate);
        }

        toReview++;
      }

      rows.push(row);
      totalQuantity += item.quantity;
    }
  }

  return {
    groups,
    rows,
    duplicates: [],
    flagged: [],
    excludedDuplicates: [],
    skippedBlocks,
    warnings: parsed.warnings,
    summary: {
      totalBlocks: blocks.length,
      uniqueBlocks: keptBlocks.length,
      clients: groups.length,
      sites: groups.reduce(
        (total, group) => total + group.siteNames.length,
        0
      ),
      installations: rows.length,
      totalQuantity,
      toReview,
      excludedDuplicatesCount: 0,
      skippedBlocksCount: skippedBlocks.length,
    },
  };
}

export type ConfirmPayload = {
  groups: GroupSuggestion[];
  rows: PreviewRow[];
  overrides: Record<string, string>;
};

type PreparedInstallation = {
  blockHeader: string;
  dispenserModelId: string;
  quantity: number;
};

function validatePayload(payload: ConfirmPayload): string[] {
  const errors: string[] = [];

  if (
    !payload ||
    !Array.isArray(payload.groups) ||
    !Array.isArray(payload.rows) ||
    typeof payload.overrides !== 'object' ||
    payload.overrides === null ||
    Array.isArray(payload.overrides)
  ) {
    return ['Estrutura da importação inválida.'];
  }

  const siteToClient = new Map<string, string>();

  for (const group of payload.groups) {
    if (
      typeof group.parentName !== 'string' ||
      !group.parentName.trim() ||
      !Array.isArray(group.siteNames) ||
      group.siteNames.length === 0
    ) {
      errors.push('Existe um grupo de cliente inválido.');
      continue;
    }

    for (const siteName of group.siteNames) {
      if (
        typeof siteName !== 'string' ||
        !siteName.trim()
      ) {
        errors.push('Existe um nome de site inválido.');
        continue;
      }

      const key = norm(siteName);

      if (siteToClient.has(key)) {
        errors.push(
          `O site "${siteName}" está associado mais de uma vez.`
        );
      } else {
        siteToClient.set(key, group.parentName.trim());
      }
    }
  }

  for (const row of payload.rows) {
    if (
      typeof row.blockHeader !== 'string' ||
      !row.blockHeader.trim()
    ) {
      errors.push('Existe uma linha sem site.');
      continue;
    }

    if (!siteToClient.has(norm(row.blockHeader))) {
      errors.push(
        `O site "${row.blockHeader}" não está associado a um cliente.`
      );
    }

    if (
      typeof row.rawName !== 'string' ||
      !row.rawName.trim()
    ) {
      errors.push('Existe um equipamento sem nome.');
    }

    if (
      !Number.isSafeInteger(row.quantity) ||
      row.quantity <= 0
    ) {
      errors.push(
        `Quantidade inválida para "${row.rawName}".`
      );
    }

    if (
      row.match !== 'alias' &&
      row.match !== 'exact'
    ) {
      const override = payload.overrides[row.rawName];

      if (!override || typeof override !== 'string') {
        errors.push(
          `O equipamento "${row.rawName}" ainda requer revisão.`
        );
      }
    }
  }

  return errors;
}

export async function confirmImport(
  payload: ConfirmPayload,
  userId: string,
  filename = 'inventory.xlsx'
) {
  const validationErrors = validatePayload(payload);

  if (validationErrors.length > 0) {
    throw new Error(validationErrors.join(' | '));
  }

  const siteToClient = new Map<string, string>();

  for (const group of payload.groups) {
    for (const siteName of group.siteNames) {
      siteToClient.set(
        norm(siteName),
        group.parentName.trim()
      );
    }
  }

  const resolvedRows = payload.rows.map((row) => ({
    ...row,
    dispenserModelId:
      row.match === 'alias' || row.match === 'exact'
        ? row.dispenserModelId
        : payload.overrides[row.rawName],
  }));

  const modelIds = [
    ...new Set(
      resolvedRows.map((row) => row.dispenserModelId)
    ),
  ].filter((id): id is string => Boolean(id));

  const models = await prisma.dispenserModel.findMany({
    where: {
      id: { in: modelIds },
      archivedAt: null,
    },
    select: { id: true },
  });

  if (models.length !== modelIds.length) {
    throw new Error(
      'Um ou mais modelos seleccionados não existem ou estão arquivados.'
    );
  }

  const installationsBySiteAndModel = new Map<
    string,
    PreparedInstallation
  >();

  for (const row of resolvedRows) {
    if (!row.dispenserModelId) {
      throw new Error(
        `Modelo não identificado: ${row.rawName}`
      );
    }

    const key =
      `${norm(row.blockHeader)}|${row.dispenserModelId}`;

    const existing = installationsBySiteAndModel.get(key);

    if (existing) {
      existing.quantity += row.quantity;
    } else {
      installationsBySiteAndModel.set(key, {
        blockHeader: row.blockHeader,
        dispenserModelId: row.dispenserModelId,
        quantity: row.quantity,
      });
    }
  }

  const result = await prisma.$transaction(
    async (tx) => {
      const batch = await tx.importBatch.create({
        data: {
          filename,
          status: 'RUNNING',
          createdById: userId,
        },
      });

      const clientIds = new Map<string, string>();
      const siteIds = new Map<
        string,
        { siteId: string; areaId: string }
      >();

      for (const group of payload.groups) {
        const clientName = group.parentName.trim();
        const clientKey = norm(clientName);

        let client = await tx.client.findUnique({
          where: { name: clientName },
        });

        if (client?.archivedAt) {
          throw new Error(
            `O cliente "${clientName}" existe, mas está arquivado.`
          );
        }

        if (!client) {
          client = await tx.client.create({
            data: {
              name: clientName,
              createdById: userId,
            },
          });
        }

        clientIds.set(clientKey, client.id);

        for (const siteNameRaw of group.siteNames) {
          const siteName = siteNameRaw.trim();
          const siteKey = norm(siteName);

          const archivedSite = await tx.site.findFirst({
            where: {
              clientId: client.id,
              name: siteName,
              archivedAt: { not: null },
            },
          });

          if (archivedSite) {
            throw new Error(
              `O site "${siteName}" já existe arquivado.`
            );
          }

          let site = await tx.site.findFirst({
            where: {
              clientId: client.id,
              name: siteName,
              archivedAt: null,
            },
          });

          if (!site) {
            site = await tx.site.create({
              data: {
                clientId: client.id,
                name: siteName,
                inspectionFrequency: 'MONTHLY',
                createdById: userId,
              },
            });
          }

          const archivedArea = await tx.area.findFirst({
            where: {
              siteId: site.id,
              name: 'Por identificar',
              archivedAt: { not: null },
            },
          });

          if (archivedArea) {
            throw new Error(
              `A área "Por identificar" do site "${siteName}" está arquivada.`
            );
          }

          let area = await tx.area.findFirst({
            where: {
              siteId: site.id,
              name: 'Por identificar',
              archivedAt: null,
            },
          });

          if (!area) {
            area = await tx.area.create({
              data: {
                siteId: site.id,
                name: 'Por identificar',
                type: 'OTHER',
              },
            });
          }

          siteIds.set(siteKey, {
            siteId: site.id,
            areaId: area.id,
          });
        }
      }

      let created = 0;
      let skippedExisting = 0;

      for (const item of installationsBySiteAndModel.values()) {
        const location = siteIds.get(norm(item.blockHeader));

        if (!location) {
          throw new Error(
            `Não foi possível localizar o site "${item.blockHeader}".`
          );
        }

        const existing = await tx.installation.findFirst({
          where: {
            areaId: location.areaId,
            dispenserModelId: item.dispenserModelId,
            archivedAt: null,
            status: 'ACTIVE',
          },
          select: { id: true },
        });

        if (existing) {
          skippedExisting++;

          await tx.importIssue.create({
            data: {
              batchId: batch.id,
              severity: 'WARNING',
              message:
                'Instalação não criada: já existe uma instalação activa do mesmo modelo nesta área.',
              context: JSON.stringify({
                blockHeader: item.blockHeader,
                dispenserModelId: item.dispenserModelId,
                requestedQuantity: item.quantity,
                existingInstallationId: existing.id,
              }),
            },
          });

          continue;
        }

        await tx.installation.create({
          data: {
            areaId: location.areaId,
            dispenserModelId: item.dispenserModelId,
            quantity: item.quantity,
            contractType: 'NOT_SET',
            status: 'ACTIVE',
            notes: 'Importado do inventário Excel. Localização e contrato por confirmar.',
          },
        });

        created++;
      }

      for (const [rawName, dispenserModelId] of Object.entries(
        payload.overrides
      )) {
        await tx.alias.upsert({
          where: { alias: rawName.trim() },
          create: {
            alias: rawName.trim(),
            dispenserModelId,
          },
          update: {
            dispenserModelId,
          },
        });
      }

      await tx.importBatch.update({
        where: { id: batch.id },
        data: {
          status: 'COMPLETED',
        },
      });

      return {
        batchId: batch.id,
        created,
        skippedExisting,
        clientCount: clientIds.size,
        siteCount: siteIds.size,
        totalModelGroups: installationsBySiteAndModel.size,
      };
    },
    {
      maxWait: 10000,
      timeout: 30000,
    }
  );

  await writeAudit({
    userId,
    action: 'import-confirmed',
    entity: 'ImportBatch',
    entityId: result.batchId,
    after: result,
  });

  return result;
}
