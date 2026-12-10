import { describe, it, expect } from 'vitest';
import { matchDispenser, diceCoefficient } from '../src/lib/import/matcher';

const dispensers = [
  { id: 'd1', code: 'D01', name: 'Microburst 3000' },
  { id: 'd2', code: 'D02', name: 'Airmist Dispensador' },
  { id: 'd18', code: 'D18', name: 'TR2 Dispensador Branco' },
  { id: 'd21', code: 'D21', name: 'Deca Roll Dispensador Eco' },
];
const aliases = [
  { alias: 'TR2 branco', dispenserModelId: 'd18' },
  { alias: 'Deca Roll dispensador eco', dispenserModelId: 'd21' },
];

describe('matcher', () => {
  it('matches via alias', () => {
    const r = matchDispenser('TR2 branco', dispensers, aliases);
    expect(r.kind).toBe('alias');
    expect((r as any).dispenserModelId).toBe('d18');
  });
  it('matches exact ignoring case and accents', () => {
    const r = matchDispenser('microburst 3000', dispensers, aliases);
    expect(r.kind).toBe('exact');
    expect((r as any).dispenserModelId).toBe('d1');
  });
  it('returns review for very different names', () => {
    const r = matchDispenser('xyz unrelated thing', dispensers, aliases);
    expect(r.kind).toBe('review');
  });
  it('dice coefficient on identical strings is 1', () => {
    expect(diceCoefficient('Microburst 3000', 'Microburst 3000')).toBe(1);
  });
});
