import { describe, expect, it } from 'vitest';
import { bestSkis, matchesFilter, skiHistory } from './analysis';
import { deriveBracket, recordHeat } from './bracket';
import type { Conditions, HeatResult, Test } from './types';

function makeTest(id: string, date: number, slots: string[], heats: [string, string, number][], conditions: Conditions): Test {
  let results: Record<string, HeatResult> = {};
  for (const [key, winner, cm] of heats) {
    const heat = deriveBracket(slots, results)
      .rounds.flat()
      .find((h) => h.key === key)!;
    results = recordHeat(results, heat, winner, cm, 0);
  }
  return {
    id,
    date,
    technique: 'skoyting',
    conditions,
    stage: 'ferdig',
    skiIds: slots,
    slots,
    results,
    comments: { A: 'lett å gå på' },
    createdAt: date,
    updatedAt: date,
  };
}

const t1 = makeTest('t1', 1, ['A', 'B', 'C', 'D'], [['0-0', 'A', 10], ['0-1', 'C', 5], ['1-0', 'A', 20]], {
  snowTemp: -8,
  snowTypes: ['nysno', 'finkornet'],
});
const t2 = makeTest('t2', 2, ['A', 'B', 'C', 'D'], [['0-0', 'B', 4], ['0-1', 'C', 5], ['1-0', 'C', 2]], {
  snowTemp: -2,
  snowTypes: ['vat'],
});

describe('skiHistory', () => {
  it('lister tester nyeste først med plass, antall, cm og kommentar', () => {
    const h = skiHistory('A', [t1, t2]);
    expect(h.map((x) => [x.testId, x.place, x.count, x.cmBehind])).toEqual([
      ['t2', 4, 4, 6],
      ['t1', 1, 4, 0],
    ]);
    expect(h[1].comment).toBe('lett å gå på');
    expect(h[1].won).toBe(true);
  });
});

describe('matchesFilter og bestSkis', () => {
  it('filtrerer på snøtemperatur og snøtype (test med flere snøtyper passer hver av dem)', () => {
    expect(matchesFilter(t1, { technique: 'skoyting', snowTempMin: -10, snowTempMax: -5 })).toBe(true);
    expect(matchesFilter(t2, { technique: 'skoyting', snowTempMin: -10, snowTempMax: -5 })).toBe(false);
    expect(matchesFilter(t1, { technique: 'skoyting', snowType: 'vat' })).toBe(false);
    expect(matchesFilter(t1, { technique: 'skoyting', snowType: 'nysno' })).toBe(true);
    expect(matchesFilter(t1, { technique: 'skoyting', snowType: 'finkornet' })).toBe(true);
    expect(matchesFilter(t2, { technique: 'skoyting', snowType: 'vat' })).toBe(true);
    expect(matchesFilter(t1, { technique: 'klassisk' })).toBe(false);
  });

  it('rangerer etter snitt relativ plassering, så cm', () => {
    const res = bestSkis([t1, t2], { technique: 'skoyting' });
    expect(res.matchingTests).toBe(2);
    const c = res.rows.find((r) => r.skiId === 'C')!;
    expect(c.tests).toBe(2);
    expect(c.wins).toBe(1);
    // B: plass 2 og 2, C: plass 3 og 1 → lik snitt relativ plassering (1/3); B har minst snitt cm (6 mot 10)
    expect(res.rows.map((r) => r.skiId)).toEqual(['B', 'C', 'A', 'D']);
    const a = res.rows.find((r) => r.skiId === 'A')!;
    expect(a.avgCmBehind).toBe(3);
  });
});
