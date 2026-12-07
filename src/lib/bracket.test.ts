import { describe, expect, it } from 'vitest';
import {
  bracketSize,
  createFirstRound,
  deriveBracket,
  heatKey,
  isValidSlots,
  nextHeat,
  normalizeGrind,
  recordHeat,
  roundName,
  swapSlots,
  type SeedSki,
} from './bracket';
import type { HeatResult } from './types';

/** Deterministisk tilfeldighetsgenerator (mulberry32). */
function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function skis(grinds: string[]): SeedSki[] {
  return grinds.map((grind, i) => ({ id: `s${i + 1}`, grind }));
}

function heatsOf(slots: (string | null)[]): [string | null, string | null][] {
  const out: [string | null, string | null][] = [];
  for (let i = 0; i < slots.length; i += 2) out.push([slots[i], slots[i + 1]]);
  return out;
}

describe('normalizeGrind', () => {
  it('trimmer, gjør om til små bokstaver og slår sammen mellomrom', () => {
    expect(normalizeGrind('  LS2   Kald ')).toBe('ls2 kald');
    expect(normalizeGrind('ls2 kald')).toBe(normalizeGrind('LS2\tKALD'));
    expect(normalizeGrind('Ø-1')).toBe('ø-1');
  });
});

describe('bracketSize og rundenavn', () => {
  it('runder opp til 2/4/8/16', () => {
    expect([2, 3, 4, 5, 8, 9, 16].map(bracketSize)).toEqual([2, 4, 4, 8, 8, 16, 16]);
    expect(() => bracketSize(1)).toThrow();
    expect(() => bracketSize(17)).toThrow();
  });
  it('navngir runder bakover fra finalen', () => {
    expect([0, 1, 2].map((r) => roundName(r, 3))).toEqual(['Kvartfinale', 'Semifinale', 'Finale']);
    expect(roundName(0, 4)).toBe('Åttedelsfinale');
    expect(roundName(0, 1)).toBe('Finale');
  });
});

describe('createFirstRound', () => {
  it('plasserer alle ski nøyaktig én gang, for alle antall 2–16', () => {
    for (let n = 2; n <= 16; n++) {
      for (let seed = 1; seed <= 20; seed++) {
        const input = skis(Array.from({ length: n }, (_, i) => `slip${i % 3}`));
        const slots = createFirstRound(input, seeded(seed));
        expect(slots.length).toBe(bracketSize(n));
        const placed = slots.filter((s): s is string => s !== null).sort();
        expect(placed).toEqual(input.map((s) => s.id).sort());
        expect(isValidSlots(slots)).toBe(true);
        expect(slots.filter((s) => s === null).length).toBe(bracketSize(n) - n);
      }
    }
  });

  it('setter like sliper mot hverandre (normalisert sammenligning)', () => {
    const input = skis(['A1', 'b2', ' a1 ', 'B2', 'c3', 'C3', 'd4', 'D4  ']);
    for (let seed = 1; seed <= 30; seed++) {
      const slots = createFirstRound(input, seeded(seed));
      for (const [a, b] of heatsOf(slots)) {
        const ga = normalizeGrind(input.find((s) => s.id === a)!.grind);
        const gb = normalizeGrind(input.find((s) => s.id === b)!.grind);
        expect(ga).toBe(gb);
      }
    }
  });

  it('parer så mange like sliper som mulig, resten tilfeldig', () => {
    // 3×X, 2×Y, 1×Z, 2 unike → minst 2 like-par (X-X og Y-Y)
    const input = skis(['X', 'X', 'X', 'Y', 'Y', 'Z', 'Q', 'W']);
    for (let seed = 1; seed <= 30; seed++) {
      const slots = createFirstRound(input, seeded(seed));
      const samePairs = heatsOf(slots).filter(
        ([a, b]) => input.find((s) => s.id === a)!.grind === input.find((s) => s.id === b)!.grind,
      ).length;
      expect(samePairs).toBe(2);
    }
  });

  it('gir walkover helst til ski uten slip-partner', () => {
    // 6 ski → størrelse 8, 2 walkover. To par med like sliper + 2 unike.
    const input = skis(['A', 'A', 'B', 'B', 'unik1', 'unik2']);
    for (let seed = 1; seed <= 30; seed++) {
      const slots = createFirstRound(input, seeded(seed));
      const byeSkis = heatsOf(slots)
        .filter(([, b]) => b === null)
        .map(([a]) => a)
        .sort();
      expect(byeSkis).toEqual(['s5', 's6']);
    }
  });

  it('bryter par ved behov når det er mange walkover', () => {
    // 5 ski → størrelse 8, 3 walkover, 1 ekte heat.
    const input = skis(['A', 'A', 'B', 'B', 'C']);
    const slots = createFirstRound(input, seeded(7));
    const hs = heatsOf(slots);
    expect(hs.filter(([, b]) => b === null).length).toBe(3);
    const real = hs.filter(([a, b]) => a !== null && b !== null);
    expect(real.length).toBe(1);
    const [a, b] = real[0];
    expect(input.find((s) => s.id === a)!.grind).toBe(input.find((s) => s.id === b)!.grind);
  });

  it('ingen walkover for 2, 4, 8 og 16 ski', () => {
    for (const n of [2, 4, 8, 16]) {
      const slots = createFirstRound(skis(Array(n).fill('')), seeded(n));
      expect(slots.includes(null)).toBe(false);
    }
  });

  it('tomt slip regnes ikke som likt slip', () => {
    // Fire ski uten slip + to med likt slip → like-paret skal alltid være med
    const input = skis(['', '', '', '', 'K', 'K', '', '']);
    for (let seed = 1; seed <= 10; seed++) {
      const slots = createFirstRound(input, seeded(seed));
      const pairWithK = heatsOf(slots).find(([a, b]) => a === 's5' || b === 's5')!;
      expect(pairWithK.sort()).toEqual(['s5', 's6']);
    }
  });
});

describe('swapSlots', () => {
  it('bytter plass, men tillater ikke heat med to walkover', () => {
    const slots = ['a', null, 'b', 'c'];
    expect(swapSlots(slots, 0, 2)).toEqual(['b', null, 'a', 'c']);
    expect(swapSlots(slots, 0, 1)).toEqual([null, 'a', 'b', 'c']);
    const twoByes = ['a', null, 'b', null, 'c', 'd', 'e', 'f'];
    expect(swapSlots(twoByes, 0, 3)).toBeNull();
  });
});

describe('deriveBracket', () => {
  const slots = ['A', 'B', 'C', 'D', 'E', null, 'G', 'H']; // 7 ski
  const rec = (results: Record<string, HeatResult>, key: string, winner: string, cm: number) => {
    const b = deriveBracket(slots, results);
    const heat = b.rounds.flat().find((h) => h.key === key)!;
    return recordHeat(results, heat, winner, cm, 1);
  };

  it('gir walkover og setter opp neste runde automatisk', () => {
    let r: Record<string, HeatResult> = {};
    let b = deriveBracket(slots, r);
    expect(b.rounds.map((x) => x.length)).toEqual([4, 2, 1]);
    expect(b.rounds[0][2].status).toBe('walkover');
    expect(b.rounds[0][2].winner).toBe('E');
    expect(nextHeat(b)!.key).toBe('0-0');

    r = rec(r, '0-0', 'A', 10);
    r = rec(r, '0-1', 'D', 5);
    b = deriveBracket(slots, r);
    expect(b.rounds[1][0]).toMatchObject({ a: 'A', b: 'D', status: 'klar' });
    expect(b.rounds[1][1]).toMatchObject({ a: 'E', b: null, status: 'venter' });
    expect(nextHeat(b)!.key).toBe('0-3');

    r = rec(r, '0-3', 'H', 0);
    r = rec(r, '1-0', 'D', 12);
    r = rec(r, '1-1', 'E', 3);
    expect(deriveBracket(slots, r).complete).toBe(false);
    r = rec(r, '2-0', 'E', 7);
    b = deriveBracket(slots, r);
    expect(b.complete).toBe(true);
    expect(b.champion).toBe('E');
    expect(nextHeat(b)).toBeNull();
  });

  it('retting av vinner markerer senere heat som utdatert', () => {
    let r: Record<string, HeatResult> = {};
    r = rec(r, '0-0', 'A', 10);
    r = rec(r, '0-1', 'C', 5);
    r = rec(r, '0-3', 'G', 8);
    r = rec(r, '1-0', 'A', 12);
    r = rec(r, '1-1', 'E', 3);
    r = rec(r, '2-0', 'A', 7);
    expect(deriveBracket(slots, r).complete).toBe(true);

    // Rett første heat: B vant egentlig.
    const changed = rec(r, '0-0', 'B', 4);
    const b = deriveBracket(slots, changed);
    expect(b.rounds[1][0]).toMatchObject({ a: 'B', b: 'C', status: 'utdatert' });
    expect(b.rounds[1][0].staleResult?.winner).toBe('A');
    expect(b.final.status).toBe('venter');
    expect(b.final.staleResult).not.toBeNull();
    expect(b.complete).toBe(false);
    expect(nextHeat(b)!.key).toBe('1-0');

    // Rettes tilbake → alt gyldig igjen.
    const back = rec(changed, '0-0', 'A', 10);
    expect(deriveBracket(slots, back).complete).toBe(true);
  });

  it('endret avstand påvirker ikke senere heat', () => {
    let r: Record<string, HeatResult> = {};
    r = rec(r, '0-0', 'A', 10);
    r = rec(r, '0-1', 'C', 5);
    r = rec(r, '1-0', 'A', 12);
    r = rec(r, '0-0', 'A', 99);
    const b = deriveBracket(slots, r);
    expect(b.rounds[1][0].status).toBe('ferdig');
    expect(b.rounds[0][0].distanceCm).toBe(99);
  });

  it('avviser ugyldig avstand og vinner', () => {
    const b = deriveBracket(slots, {});
    const heat = b.rounds[0][0];
    expect(() => recordHeat({}, heat, 'A', -1)).toThrow();
    expect(() => recordHeat({}, heat, 'A', 2.5)).toThrow();
    expect(() => recordHeat({}, heat, 'Z', 2)).toThrow();
    expect(heatKey(2, 0)).toBe('2-0');
  });
});
