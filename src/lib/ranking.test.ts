import { describe, expect, it } from 'vitest';
import { deriveBracket, recordHeat } from './bracket';
import { computeRanking, relativePlacement } from './ranking';
import type { HeatResult } from './types';

function play(slots: (string | null)[], heats: [key: string, winner: string, cm: number][]) {
  let results: Record<string, HeatResult> = {};
  for (const [key, winner, cm] of heats) {
    const heat = deriveBracket(slots, results)
      .rounds.flat()
      .find((h) => h.key === key)!;
    results = recordHeat(results, heat, winner, cm, 0);
  }
  return deriveBracket(slots, results);
}

const byId = (ranking: ReturnType<typeof computeRanking>) =>
  Object.fromEntries(ranking!.map((e) => [e.skiId, e]));

describe('computeRanking', () => {
  it('eksempelet fra oppgaven: A slår B med 20 i kvartfinalen, A taper finalen med 30', () => {
    // 8 ski: A-B, C-D, E-F, G-H
    const slots = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const b = play(slots, [
      ['0-0', 'A', 20],
      ['0-1', 'C', 10],
      ['0-2', 'E', 15],
      ['0-3', 'G', 5],
      ['1-0', 'A', 8],
      ['1-1', 'G', 12],
      ['2-0', 'G', 30],
    ]);
    const r = computeRanking(b)!;
    const m = byId(r);
    expect(m.G.cmBehind).toBe(0);
    expect(m.A.cmBehind).toBe(30);
    expect(m.B.cmBehind).toBe(50);
    expect(m.C.cmBehind).toBe(38); // 8 + 30
    expect(m.D.cmBehind).toBe(48); // 10 + 38
    expect(m.E.cmBehind).toBe(12); // 12 + 0
    expect(m.F.cmBehind).toBe(27); // 15 + 12
    expect(m.H.cmBehind).toBe(5); // 5 + 0
    expect(r.map((e) => e.skiId)).toEqual(['G', 'H', 'E', 'F', 'A', 'C', 'D', 'B']);
    expect(r.map((e) => e.place)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(m.B.beatenBy).toBe('A');
    expect(m.G.roundReached).toBe(3);
    expect(m.A.roundReached).toBe(2);
  });

  it('ved likhet: lengst i utslaget først, deretter minst egen tapsmargin', () => {
    const slots = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const b = play(slots, [
      ['0-0', 'A', 10], // B: 10 + A
      ['0-1', 'C', 0], // D: 0 + C
      ['0-2', 'E', 10], // F: 10 + E
      ['0-3', 'G', 10], // H: 10 + G
      ['1-0', 'A', 0], // C: 0 + A
      ['1-1', 'E', 10], // G: 10 + E
      ['2-0', 'E', 10], // A: 10
    ]);
    const m = byId(computeRanking(b));
    // A = 10 (finale), F = 10 (kvartfinale), G = 10 (semifinale), C = 10 (semifinale)
    expect([m.A.cmBehind, m.F.cmBehind, m.G.cmBehind, m.C.cmBehind]).toEqual([10, 10, 10, 10]);
    expect(m.A.place).toBe(2); // lengst (finale)
    // C og G tapte i semifinalen; C med 0 cm, G med 10 cm → C foran G
    expect(m.C.place).toBe(3);
    expect(m.G.place).toBe(4);
    expect(m.D.cmBehind).toBe(10);
    // D tapte i kvartfinalen med 0 cm → foran F (10 cm)
    expect(m.D.place).toBe(5);
    expect(m.F.place).toBe(6);
  });

  it('helt like ski deler plass', () => {
    const slots = ['A', 'B', 'C', 'D'];
    const b = play(slots, [
      ['0-0', 'A', 5],
      ['0-1', 'C', 5],
      ['1-0', 'A', 0],
    ]);
    const m = byId(computeRanking(b));
    expect(m.B.cmBehind).toBe(5);
    expect(m.D.cmBehind).toBe(5);
    expect(m.C.place).toBe(2); // C tapte finalen med 0 cm
    expect(m.B.place).toBe(3);
    expect(m.D.place).toBe(3);
  });

  it('håndterer walkover (7 ski)', () => {
    const slots = ['A', 'B', 'C', 'D', 'E', null, 'G', 'H'];
    const b = play(slots, [
      ['0-0', 'A', 10],
      ['0-1', 'C', 5],
      ['0-3', 'H', 2],
      ['1-0', 'A', 3],
      ['1-1', 'E', 4],
      ['2-0', 'E', 6],
    ]);
    const r = computeRanking(b)!;
    expect(r.length).toBe(7);
    const m = byId(r);
    expect(m.E.cmBehind).toBe(0);
    expect(m.H.cmBehind).toBe(4);
    expect(m.G.cmBehind).toBe(6);
    expect(m.A.cmBehind).toBe(6);
    expect(m.C.cmBehind).toBe(9);
    expect(m.B.cmBehind).toBe(16);
    expect(m.D.cmBehind).toBe(14);
    // A og G har 6 cm; A kom lengst (finale)
    expect(m.A.place).toBeLessThan(m.G.place);
  });

  it('to ski: bare finale', () => {
    const b = play(['A', 'B'], [['0-0', 'B', 12]]);
    const r = computeRanking(b)!;
    expect(r.map((e) => [e.skiId, e.cmBehind, e.place])).toEqual([
      ['B', 0, 1],
      ['A', 12, 2],
    ]);
  });

  it('returnerer null for uferdig utslag', () => {
    const b = play(['A', 'B', 'C', 'D'], [['0-0', 'A', 1]]);
    expect(computeRanking(b)).toBeNull();
  });

  it('relativ plassering', () => {
    expect(relativePlacement(1, 8)).toBe(0);
    expect(relativePlacement(8, 8)).toBe(1);
    expect(relativePlacement(3, 5)).toBe(0.5);
  });
});
