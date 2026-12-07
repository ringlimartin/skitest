import type { Bracket, Heat } from './bracket';

export interface RankingEntry {
  skiId: string;
  place: number;
  /** cm bak vinner. */
  cmBehind: number;
  /** Indeks for runden skien tapte i; totalRounds for finalevinneren. */
  roundReached: number;
  /** Avstanden skien selv tapte med (0 for vinneren). */
  ownMargin: number;
  /** Skien som slo denne (null for vinneren). */
  beatenBy: string | null;
}

/**
 * Beregner «cm bak vinner» for alle ski i et ferdig utslag.
 * - Finalevinneren: 0 cm.
 * - Taperen av et heat: avstanden i heatet + «cm bak vinner» for skien som slo den.
 * Sortering: cm stigende → lengst i utslaget → minst egen tapsmargin → navn.
 * Ski med helt like verdier (cm, runde, margin) deler plass.
 * Returnerer null hvis utslaget ikke er ferdig.
 */
export function computeRanking(bracket: Bracket, nameOf: (id: string) => string = (id) => id): RankingEntry[] | null {
  if (!bracket.complete || !bracket.champion) return null;
  const champion = bracket.champion;

  const lostIn = new Map<string, Heat>();
  for (const heat of bracket.rounds.flat()) {
    if (heat.status === 'ferdig' && heat.loser) lostIn.set(heat.loser, heat);
  }

  const memo = new Map<string, number>();
  const cmBehind = (id: string, depth = 0): number => {
    if (id === champion) return 0;
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    const heat = lostIn.get(id);
    if (!heat || !heat.winner || heat.distanceCm === null) throw new Error(`Mangler tap for ski ${id}`);
    if (depth > 32) throw new Error('Syklus i utslaget');
    const value = heat.distanceCm + cmBehind(heat.winner, depth + 1);
    memo.set(id, value);
    return value;
  };

  const participants = new Set<string>();
  for (const heat of bracket.rounds[0]) {
    if (heat.a) participants.add(heat.a);
    if (heat.b) participants.add(heat.b);
  }

  const entries: RankingEntry[] = [...participants].map((skiId) => {
    const heat = lostIn.get(skiId);
    return {
      skiId,
      place: 0,
      cmBehind: cmBehind(skiId),
      roundReached: skiId === champion ? bracket.totalRounds : (heat?.round ?? -1),
      ownMargin: skiId === champion ? 0 : (heat?.distanceCm ?? 0),
      beatenBy: skiId === champion ? null : (heat?.winner ?? null),
    };
  });

  entries.sort(
    (x, y) =>
      x.cmBehind - y.cmBehind ||
      y.roundReached - x.roundReached ||
      x.ownMargin - y.ownMargin ||
      nameOf(x.skiId).localeCompare(nameOf(y.skiId), 'nb'),
  );

  entries.forEach((e, i) => {
    const prev = entries[i - 1];
    const tied =
      prev && prev.cmBehind === e.cmBehind && prev.roundReached === e.roundReached && prev.ownMargin === e.ownMargin;
    e.place = tied ? prev.place : i + 1;
  });

  return entries;
}

/** Relativ plassering: 0 = best, 1 = dårligst. */
export function relativePlacement(place: number, count: number): number {
  if (count <= 1) return 0;
  return (place - 1) / (count - 1);
}
