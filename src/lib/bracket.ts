import type { HeatResult } from './types';

export type Rng = () => number;

/** Slip sammenlignes etter trim, små bokstaver og sammenslåtte mellomrom. */
export function normalizeGrind(grind: string): string {
  return grind.trim().toLocaleLowerCase('nb').replace(/\s+/g, ' ');
}

/** Minste toerpotens ≥ n (2, 4, 8 eller 16). */
export function bracketSize(n: number): number {
  if (n < 2 || n > 16) throw new Error(`Antall ski må være 2–16, fikk ${n}`);
  let size = 2;
  while (size < n) size *= 2;
  return size;
}

export function roundCount(size: number): number {
  return Math.round(Math.log2(size));
}

/** Navn på runden, regnet bakover fra finalen. */
export function roundName(round: number, totalRounds: number): string {
  const fromEnd = totalRounds - 1 - round;
  switch (fromEnd) {
    case 0:
      return 'Finale';
    case 1:
      return 'Semifinale';
    case 2:
      return 'Kvartfinale';
    case 3:
      return 'Åttedelsfinale';
    default:
      return `Runde ${round + 1}`;
  }
}

export function heatKey(round: number, index: number): string {
  return `${round}-${index}`;
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface SeedSki {
  id: string;
  grind: string;
}

/**
 * Lager første runde.
 * - Ski med likt slip settes mot hverandre der det er mulig.
 * - Resten pares tilfeldig.
 * - Hvis antallet ikke er 2/4/8/16, får (størrelse − antall) ski walkover.
 *   Walkover gis helst til ski uten slip-partner, og et heat har aldri to walkover.
 * Returnerer plasser: [a0, b0, a1, b1, …]; null = walkover-plass.
 */
export function createFirstRound(skis: SeedSki[], rng: Rng = Math.random): (string | null)[] {
  const n = skis.length;
  const size = bracketSize(n);
  const byes = size - n;
  const realHeats = n - size / 2;

  // Grupper på normalisert slip (i tilfeldig rekkefølge).
  const groups = new Map<string, string[]>();
  for (const ski of shuffle(skis, rng)) {
    const key = normalizeGrind(ski.grind);
    // Tomt slip regnes ikke som «likt slip».
    const groupKey = key === '' ? `__tom__${ski.id}` : key;
    const list = groups.get(groupKey) ?? [];
    list.push(ski.id);
    groups.set(groupKey, list);
  }

  let pairs: [string, string][] = [];
  let singles: string[] = [];
  for (const ids of groups.values()) {
    for (let i = 0; i + 1 < ids.length; i += 2) pairs.push([ids[i], ids[i + 1]]);
    if (ids.length % 2 === 1) singles.push(ids[ids.length - 1]);
  }
  pairs = shuffle(pairs, rng);
  singles = shuffle(singles, rng);

  // Walkover: først til ski uten partner, deretter brytes par ved behov.
  const byeSkis: string[] = singles.splice(0, Math.min(byes, singles.length));
  while (byeSkis.length < byes) {
    const pair = pairs.pop();
    if (!pair) throw new Error('Uventet: for få ski til walkover');
    byeSkis.push(pair[0]);
    if (byeSkis.length < byes) byeSkis.push(pair[1]);
    else singles.push(pair[1]);
  }

  // Resterende enkeltski pares tilfeldig.
  singles = shuffle(singles, rng);
  for (let i = 0; i + 1 < singles.length; i += 2) pairs.push([singles[i], singles[i + 1]]);
  if (pairs.length !== realHeats) throw new Error('Uventet antall heat i første runde');

  const heats: [string, string | null][] = shuffle(pairs, rng);
  // Spre walkover jevnt utover treet så de ikke møtes tidlig.
  const heatCount = size / 2;
  const byePositions = new Set<number>();
  for (let i = 0; i < byes; i++) byePositions.add(Math.floor((i * heatCount) / byes));

  const slots: (string | null)[] = [];
  let realIdx = 0;
  let byeIdx = 0;
  for (let h = 0; h < heatCount; h++) {
    if (byePositions.has(h)) {
      slots.push(byeSkis[byeIdx++], null);
    } else {
      const [a, b] = heats[realIdx++];
      slots.push(a, b);
    }
  }
  return slots;
}

/** Et heat kan ikke ha to walkover-plasser. */
export function isValidSlots(slots: (string | null)[]): boolean {
  const size = slots.length;
  if (![2, 4, 8, 16].includes(size)) return false;
  for (let i = 0; i < size; i += 2) {
    if (slots[i] === null && slots[i + 1] === null) return false;
  }
  return true;
}

/** Bytter to plasser i første runde. Returnerer null hvis byttet gir et heat uten ski. */
export function swapSlots(slots: (string | null)[], i: number, j: number): (string | null)[] | null {
  const next = [...slots];
  [next[i], next[j]] = [next[j], next[i]];
  return isValidSlots(next) ? next : null;
}

export type HeatStatus =
  /** Venter på vinnere fra forrige runde. */
  | 'venter'
  /** Begge ski klare, ikke registrert. */
  | 'klar'
  /** Registrert og gyldig. */
  | 'ferdig'
  /** Walkover i første runde. */
  | 'walkover'
  /** Deltakerne er endret etter at heatet ble registrert – må registreres på nytt. */
  | 'utdatert';

export interface Heat {
  key: string;
  round: number;
  index: number;
  a: string | null;
  b: string | null;
  status: HeatStatus;
  winner: string | null;
  loser: string | null;
  distanceCm: number | null;
  /** Lagret resultat som ikke lenger gjelder (deltakerne er endret). */
  staleResult: HeatResult | null;
}

export interface Bracket {
  size: number;
  totalRounds: number;
  rounds: Heat[][];
  final: Heat;
  complete: boolean;
  champion: string | null;
}

function sameParticipants(r: HeatResult, a: string, b: string): boolean {
  return (r.a === a && r.b === b) || (r.a === b && r.b === a);
}

/** Utleder hele utslagstreet fra første runde og lagrede resultater. */
export function deriveBracket(slots: (string | null)[], results: Record<string, HeatResult>): Bracket {
  const size = slots.length;
  const totalRounds = roundCount(size);
  const rounds: Heat[][] = [];

  for (let r = 0; r < totalRounds; r++) {
    const heats: Heat[] = [];
    const heatCount = size / 2 ** (r + 1);
    for (let i = 0; i < heatCount; i++) {
      const key = heatKey(r, i);
      let a: string | null;
      let b: string | null;
      if (r === 0) {
        a = slots[2 * i] ?? null;
        b = slots[2 * i + 1] ?? null;
      } else {
        a = rounds[r - 1][2 * i].winner;
        b = rounds[r - 1][2 * i + 1].winner;
      }
      const stored = results[key] ?? null;
      const heat: Heat = {
        key,
        round: r,
        index: i,
        a,
        b,
        status: 'venter',
        winner: null,
        loser: null,
        distanceCm: null,
        staleResult: null,
      };

      if (r === 0 && (a === null || b === null)) {
        // Walkover (eller tomt heat, som ikke skal forekomme).
        heat.status = 'walkover';
        heat.winner = a ?? b;
        if (heat.a === null) {
          heat.a = b;
          heat.b = null;
        }
      } else if (a !== null && b !== null) {
        if (stored && sameParticipants(stored, a, b) && (stored.winner === a || stored.winner === b)) {
          heat.status = 'ferdig';
          heat.winner = stored.winner;
          heat.loser = stored.winner === a ? b : a;
          heat.distanceCm = stored.distanceCm;
        } else if (stored) {
          heat.status = 'utdatert';
          heat.staleResult = stored;
        } else {
          heat.status = 'klar';
        }
      } else if (stored) {
        // Venter, men har et gammelt resultat som ikke lenger gjelder.
        heat.staleResult = stored;
      }
      heats.push(heat);
    }
    rounds.push(heats);
  }

  const final = rounds[totalRounds - 1][0];
  const complete = final.status === 'ferdig';
  return { size, totalRounds, rounds, final, complete, champion: complete ? final.winner : null };
}

/** Neste heat som skal kjøres (i rundefølge). */
export function nextHeat(bracket: Bracket): Heat | null {
  for (const round of bracket.rounds) {
    for (const heat of round) {
      if (heat.status === 'klar' || heat.status === 'utdatert') return heat;
    }
  }
  return null;
}

/** Heat som er påvirket av en retting og må sjekkes. */
export function staleHeats(bracket: Bracket): Heat[] {
  return bracket.rounds.flat().filter((h) => h.staleResult !== null);
}

/** Registrerer (eller retter) et heat. Returnerer nye resultater. */
export function recordHeat(
  results: Record<string, HeatResult>,
  heat: Heat,
  winner: string,
  distanceCm: number,
  now: number = Date.now(),
): Record<string, HeatResult> {
  if (heat.a === null || heat.b === null) throw new Error('Heatet har ikke to ski');
  if (winner !== heat.a && winner !== heat.b) throw new Error('Vinneren er ikke med i heatet');
  if (!Number.isInteger(distanceCm) || distanceCm < 0) throw new Error('Avstand må være et heltall ≥ 0');
  return {
    ...results,
    [heat.key]: { a: heat.a, b: heat.b, winner, distanceCm, recordedAt: now },
  };
}

/** Hvor langt en ski kom: indeks for runden den tapte i, eller totalRounds for vinneren. */
export function roundReached(bracket: Bracket, skiId: string): number {
  if (bracket.champion === skiId) return bracket.totalRounds;
  for (const round of bracket.rounds) {
    for (const heat of round) {
      if (heat.status === 'ferdig' && heat.loser === skiId) return heat.round;
    }
  }
  return -1;
}
