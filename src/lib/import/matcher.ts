// Name matching: alias → exact (case/accent-insensitive) → fuzzy (Dice).
// Below confidence threshold → review.

function norm(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}
function bigrams(s: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < s.length - 1; i++) out.push(s[i] + s[i + 1]);
  return out;
}
export function diceCoefficient(a: string, b: string): number {
  const A = norm(a), B = norm(b);
  if (A === B) return 1;
  if (A.length < 2 || B.length < 2) return 0;
  const ba = bigrams(A), bb = bigrams(B);
  const map = new Map<string, number>();
  for (const g of ba) map.set(g, (map.get(g) ?? 0) + 1);
  let overlap = 0;
  for (const g of bb) {
    const n = map.get(g) ?? 0;
    if (n > 0) { overlap++; map.set(g, n - 1); }
  }
  return (2 * overlap) / (ba.length + bb.length);
}

export type CatalogueDispenser = { id: string; code: string; name: string };
export type AliasRow = { alias: string; dispenserModelId: string };

export type MatchResult =
  | { kind: 'alias'; dispenserModelId: string; confidence: number }
  | { kind: 'exact'; dispenserModelId: string; confidence: 1 }
  | { kind: 'fuzzy'; dispenserModelId: string; confidence: number }
  | { kind: 'review'; bestCandidate?: string; bestConfidence: number };

export function matchDispenser(
  rawName: string,
  dispensers: CatalogueDispenser[],
  aliases: AliasRow[],
  minConfidence = 0.8,
): MatchResult {
  const trimmed = rawName.trim();
  if (!trimmed) return { kind: 'review', bestConfidence: 0 };

  // 1. Alias (case-insensitive exact)
  const nAlias = norm(trimmed);
  for (const a of aliases) {
    if (norm(a.alias) === nAlias) {
      return { kind: 'alias', dispenserModelId: a.dispenserModelId, confidence: 1 };
    }
  }

  // 2. Exact (case/accent-insensitive) match on name or code
  for (const d of dispensers) {
    if (norm(d.name) === nAlias || norm(d.code) === nAlias) {
      return { kind: 'exact', dispenserModelId: d.id, confidence: 1 };
    }
  }

  // 3. Fuzzy best
  let best = { id: '', conf: 0 };
  for (const d of dispensers) {
    const c = Math.max(diceCoefficient(trimmed, d.name), diceCoefficient(trimmed, d.code));
    if (c > best.conf) best = { id: d.id, conf: c };
  }
  if (best.conf >= minConfidence) {
    return { kind: 'fuzzy', dispenserModelId: best.id, confidence: best.conf };
  }
  return { kind: 'review', bestCandidate: best.id || undefined, bestConfidence: best.conf };
}
