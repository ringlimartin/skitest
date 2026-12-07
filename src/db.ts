import Dexie, { type Table } from 'dexie';
import { createFirstRound, deriveBracket, recordHeat, type Heat } from './lib/bracket';
import type { BackupFile } from './lib/backup';
import type { Conditions, MetaEntry, Ski, Technique, Test } from './lib/types';

class SkiparkDB extends Dexie {
  skis!: Table<Ski, string>;
  tests!: Table<Test, string>;
  meta!: Table<MetaEntry, string>;

  constructor() {
    super('skipark');
    this.version(1).stores({
      skis: 'id, technique, name',
      tests: 'id, date, technique, stage',
      meta: 'key',
    });
    // v2: snøtype → liste med snøtyper; løype og luftfuktighet er fjernet.
    this.version(2)
      .stores({
        skis: 'id, technique, name',
        tests: 'id, date, technique, stage',
        meta: 'key',
      })
      .upgrade((tx) =>
        tx
          .table('tests')
          .toCollection()
          .modify((t: { conditions?: Record<string, unknown> }) => {
            const c = t.conditions ?? {};
            if (!Array.isArray(c.snowTypes)) c.snowTypes = c.snowType ? [c.snowType] : [];
            delete c.snowType;
            delete c.track;
            delete c.humidity;
            t.conditions = c;
          }),
      );
  }
}

export const db = new SkiparkDB();

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/* ---------- Ski ---------- */

export async function saveSki(input: Omit<Ski, 'id' | 'createdAt' | 'updatedAt' | 'archived'> & { id?: string }) {
  const now = Date.now();
  if (input.id) {
    await db.skis.update(input.id, { ...input, updatedAt: now });
    return input.id;
  }
  const id = newId();
  await db.skis.add({ ...input, id, archived: false, createdAt: now, updatedAt: now });
  return id;
}

export async function setSkiArchived(id: string, archived: boolean) {
  await db.skis.update(id, { archived, updatedAt: Date.now() });
}

/* ---------- Test ---------- */

export async function createTest(technique: Technique): Promise<string> {
  const now = Date.now();
  const id = newId();
  await db.tests.add({
    id,
    date: now,
    technique,
    conditions: {},
    stage: 'forhold',
    skiIds: [],
    slots: [],
    results: {},
    comments: {},
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  });
  return id;
}

export async function patchTest(id: string, patch: Partial<Test>) {
  await db.tests.update(id, { ...patch, updatedAt: Date.now() });
}

export async function updateConditions(id: string, conditions: Conditions, date?: number) {
  await patchTest(id, date !== undefined ? { conditions, date } : { conditions });
}

/** Lagrer utvalget og lager forslag til første runde. */
export async function chooseSkis(id: string, skiIds: string[]) {
  const skis = await db.skis.bulkGet(skiIds);
  const seed = skis.filter((s): s is Ski => !!s).map((s) => ({ id: s.id, grind: s.grind }));
  const slots = createFirstRound(seed);
  await patchTest(id, { skiIds, slots, results: {}, stage: 'oppsett' });
}

export async function reshuffle(id: string) {
  const test = await db.tests.get(id);
  if (test) await chooseSkis(id, test.skiIds);
}

function stageFor(test: Test): Pick<Test, 'stage' | 'completedAt'> {
  const bracket = deriveBracket(test.slots, test.results);
  if (bracket.complete) return { stage: 'ferdig', completedAt: test.completedAt ?? Date.now() };
  return { stage: 'pagar', completedAt: test.completedAt ?? null };
}

/** Registrerer eller retter et heat, og oppdaterer status. Returnerer true hvis testen nettopp ble ferdig. */
export async function saveHeat(testId: string, heat: Heat, winner: string, distanceCm: number): Promise<boolean> {
  return db.transaction('rw', db.tests, async () => {
    const test = await db.tests.get(testId);
    if (!test) throw new Error('Fant ikke testen');
    const results = recordHeat(test.results, heat, winner, distanceCm);
    const wasDone = test.stage === 'ferdig';
    const next = stageFor({ ...test, results });
    await db.tests.update(testId, { results, ...next, updatedAt: Date.now() });
    return !wasDone && next.stage === 'ferdig';
  });
}

export async function setComment(testId: string, skiId: string, text: string) {
  await db.transaction('rw', db.tests, async () => {
    const test = await db.tests.get(testId);
    if (!test) return;
    const comments = { ...test.comments };
    const trimmed = text.trim();
    if (trimmed) comments[skiId] = trimmed;
    else delete comments[skiId];
    await db.tests.update(testId, { comments, updatedAt: Date.now() });
  });
}

export async function deleteTest(id: string) {
  await db.tests.delete(id);
}

/* ---------- Meta / backup ---------- */

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown) {
  await db.meta.put({ key, value });
}

export const LAST_BACKUP_KEY = 'lastBackupAt';

export async function replaceAllData(backup: BackupFile) {
  await db.transaction('rw', db.skis, db.tests, async () => {
    await db.skis.clear();
    await db.tests.clear();
    await db.skis.bulkAdd(backup.data.skis);
    await db.tests.bulkAdd(backup.data.tests);
  });
}
