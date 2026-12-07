import { deriveBracket, type Bracket } from './bracket';
import { computeRanking, relativePlacement, type RankingEntry } from './ranking';
import type { Conditions, SnowType, Technique, Test } from './types';

export interface TestOutcome {
  bracket: Bracket | null;
  ranking: RankingEntry[] | null;
}

export function testOutcome(test: Test, nameOf?: (id: string) => string): TestOutcome {
  if (test.slots.length === 0) return { bracket: null, ranking: null };
  const bracket = deriveBracket(test.slots, test.results);
  return { bracket, ranking: computeRanking(bracket, nameOf) };
}

export interface SkiTestResult {
  testId: string;
  date: number;
  technique: Technique;
  conditions: Conditions;
  place: number;
  count: number;
  cmBehind: number;
  won: boolean;
  comment: string;
}

/** Alle ferdige tester en ski har vært med i, nyeste først. */
export function skiHistory(skiId: string, tests: Test[]): SkiTestResult[] {
  const out: SkiTestResult[] = [];
  for (const test of tests) {
    if (!test.skiIds.includes(skiId)) continue;
    const { ranking } = testOutcome(test);
    if (!ranking) continue;
    const entry = ranking.find((e) => e.skiId === skiId);
    if (!entry) continue;
    out.push({
      testId: test.id,
      date: test.date,
      technique: test.technique,
      conditions: test.conditions ?? {},
      place: entry.place,
      count: ranking.length,
      cmBehind: entry.cmBehind,
      won: entry.place === 1,
      comment: test.comments?.[skiId] ?? '',
    });
  }
  return out.sort((a, b) => b.date - a.date);
}

export interface ConditionFilter {
  technique: Technique;
  snowTempMin?: number | null;
  snowTempMax?: number | null;
  snowType?: SnowType | null;
  humidityMin?: number | null;
  humidityMax?: number | null;
}

const isSet = (v: number | null | undefined): v is number => v !== null && v !== undefined && !Number.isNaN(v);

/** Om en test passer filteret. Tester uten verdi for et filtrert felt passer ikke. */
export function matchesFilter(test: Test, f: ConditionFilter): boolean {
  if (test.technique !== f.technique) return false;
  const c = test.conditions ?? {};
  if (isSet(f.snowTempMin) || isSet(f.snowTempMax)) {
    if (!isSet(c.snowTemp)) return false;
    if (isSet(f.snowTempMin) && c.snowTemp < f.snowTempMin) return false;
    if (isSet(f.snowTempMax) && c.snowTemp > f.snowTempMax) return false;
  }
  if (f.snowType && c.snowType !== f.snowType) return false;
  if (isSet(f.humidityMin) || isSet(f.humidityMax)) {
    if (!isSet(c.humidity)) return false;
    if (isSet(f.humidityMin) && c.humidity < f.humidityMin) return false;
    if (isSet(f.humidityMax) && c.humidity > f.humidityMax) return false;
  }
  return true;
}

export interface BestSkiRow {
  skiId: string;
  tests: number;
  wins: number;
  avgRelative: number;
  avgPlace: number;
  avgCmBehind: number;
}

export interface BestSkiResult {
  matchingTests: number;
  rows: BestSkiRow[];
}

/** Rangerer ski etter snitt relativ plassering, deretter snitt cm bak vinner. */
export function bestSkis(tests: Test[], filter: ConditionFilter): BestSkiResult {
  const acc = new Map<string, { n: number; wins: number; rel: number; place: number; cm: number }>();
  let matchingTests = 0;
  for (const test of tests) {
    if (!matchesFilter(test, filter)) continue;
    const { ranking } = testOutcome(test);
    if (!ranking) continue;
    matchingTests++;
    for (const e of ranking) {
      const a = acc.get(e.skiId) ?? { n: 0, wins: 0, rel: 0, place: 0, cm: 0 };
      a.n++;
      if (e.place === 1) a.wins++;
      a.rel += relativePlacement(e.place, ranking.length);
      a.place += e.place;
      a.cm += e.cmBehind;
      acc.set(e.skiId, a);
    }
  }
  const rows: BestSkiRow[] = [...acc.entries()].map(([skiId, a]) => ({
    skiId,
    tests: a.n,
    wins: a.wins,
    avgRelative: a.rel / a.n,
    avgPlace: a.place / a.n,
    avgCmBehind: a.cm / a.n,
  }));
  rows.sort((x, y) => x.avgRelative - y.avgRelative || x.avgCmBehind - y.avgCmBehind || y.tests - x.tests);
  return { matchingTests, rows };
}

export const LOW_DATA_LIMIT = 3;
