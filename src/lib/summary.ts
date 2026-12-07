import { formatNumber } from './format';
import { relativePlacement } from './ranking';
import { SNOW_TYPE_NOUN, type SnowType } from './types';

export type TempBucket = 'u10' | 'm10_5' | 'm5_1' | 'mild';

export const TEMP_BUCKETS: TempBucket[] = ['u10', 'm10_5', 'm5_1', 'mild'];

/**
 * Snøtemperaturgrupper:
 *  - under −10:   t < −10
 *  - −10 til −5:  −10 ≤ t < −5
 *  - −5 til −1:   −5 ≤ t < −1
 *  - −1 og varmere: t ≥ −1
 */
export function tempBucket(t: number): TempBucket {
  if (t < -10) return 'u10';
  if (t < -5) return 'm10_5';
  if (t < -1) return 'm5_1';
  return 'mild';
}

const TEMP_ADJ: Record<TempBucket, string> = {
  u10: 'svært kald',
  m10_5: 'kald',
  m5_1: 'moderat kald',
  mild: 'mild',
};

export const TEMP_RANGE: Record<TempBucket, string> = {
  u10: 'under −10 °C',
  m10_5: '−10 til −5 °C',
  m5_1: '−5 til −1 °C',
  mild: '−1 °C og varmere',
};

export interface SummaryInput {
  place: number;
  count: number;
  snowTemp?: number | null;
  snowType?: SnowType | null;
}

export interface GroupStat {
  key: string;
  label: string;
  temp: TempBucket | null;
  snowType: SnowType | null;
  tests: number;
  avgPlace: number;
  avgRelative: number;
}

export const MIN_GROUP_TESTS = 2;
const STRONG = 1 / 3;
const WEAK = 2 / 3;

function groupLabel(temp: TempBucket | null, type: SnowType | null): string {
  if (temp && type) return `${TEMP_ADJ[temp]} ${SNOW_TYPE_NOUN[type]}, ${TEMP_RANGE[temp]}`;
  if (temp) return `${TEMP_ADJ[temp]} snø, ${TEMP_RANGE[temp]}`;
  return SNOW_TYPE_NOUN[type!];
}

/** Statistikk per gruppe (temperatur, snøtype og kombinasjon). Alle grupper, også små. */
export function groupStats(results: SummaryInput[]): GroupStat[] {
  const acc = new Map<string, { temp: TempBucket | null; type: SnowType | null; n: number; place: number; rel: number }>();
  const add = (key: string, temp: TempBucket | null, type: SnowType | null, r: SummaryInput) => {
    const a = acc.get(key) ?? { temp, type, n: 0, place: 0, rel: 0 };
    a.n++;
    a.place += r.place;
    a.rel += relativePlacement(r.place, r.count);
    acc.set(key, a);
  };
  for (const r of results) {
    const hasTemp = r.snowTemp !== null && r.snowTemp !== undefined && !Number.isNaN(r.snowTemp);
    const temp = hasTemp ? tempBucket(r.snowTemp as number) : null;
    const type = r.snowType ?? null;
    if (temp) add(`t:${temp}`, temp, null, r);
    if (type) add(`s:${type}`, null, type, r);
    if (temp && type) add(`ts:${temp}:${type}`, temp, type, r);
  }
  return [...acc.entries()].map(([key, a]) => ({
    key,
    label: groupLabel(a.temp, a.type),
    temp: a.temp,
    snowType: a.type,
    tests: a.n,
    avgPlace: a.place / a.n,
    avgRelative: a.rel / a.n,
  }));
}

function overlaps(a: GroupStat, b: GroupStat): boolean {
  return (a.temp !== null && a.temp === b.temp) || (a.snowType !== null && a.snowType === b.snowType);
}

function specificity(g: GroupStat): number {
  return (g.temp ? 1 : 0) + (g.snowType ? 1 : 0);
}

function pick(groups: GroupStat[], max: number): GroupStat[] {
  const chosen: GroupStat[] = [];
  for (const g of groups) {
    if (chosen.length >= max) break;
    if (chosen.some((c) => overlaps(c, g))) continue;
    chosen.push(g);
  }
  return chosen;
}

function sentence(prefix: string, g: GroupStat): string {
  return `${prefix} ${g.label} (snittplass ${formatNumber(g.avgPlace, 1)} i ${g.tests} tester).`;
}

export interface SkiSummary {
  enoughData: boolean;
  sentences: string[];
  text: string;
}

export const TOO_LITTLE_DATA = 'For lite data ennå.';

/**
 * Regelbasert oppsummering. Uttaler seg bare om grupper med minst 2 tester.
 * Sterk: snitt relativ plassering ≤ 1/3. Svakere: ≥ 2/3.
 * Maks to sterke og to svake utsagn, uten overlapp innen samme type utsagn.
 */
export function summarize(results: SummaryInput[]): SkiSummary {
  const groups = groupStats(results).filter((g) => g.tests >= MIN_GROUP_TESTS);
  if (groups.length === 0) return { enoughData: false, sentences: [TOO_LITTLE_DATA], text: TOO_LITTLE_DATA };

  const strong = groups
    .filter((g) => g.avgRelative <= STRONG + 1e-9)
    .sort((a, b) => a.avgRelative - b.avgRelative || b.tests - a.tests || specificity(b) - specificity(a));
  const weak = groups
    .filter((g) => g.avgRelative >= WEAK - 1e-9)
    .sort((a, b) => b.avgRelative - a.avgRelative || b.tests - a.tests || specificity(b) - specificity(a));

  const sentences = [
    ...pick(strong, 2).map((g) => sentence('Sterk på', g)),
    ...pick(weak, 2).map((g) => sentence('Svakere på', g)),
  ];
  if (sentences.length === 0) {
    const n = results.length;
    const avg = results.reduce((s, r) => s + r.place, 0) / n;
    sentences.push(
      `Ingen tydelige styrker eller svakheter ennå (snittplass ${formatNumber(avg, 1)} i ${n} tester).`,
    );
  }
  return { enoughData: true, sentences, text: sentences.join(' ') };
}
