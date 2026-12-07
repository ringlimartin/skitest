import { liveQuery } from 'dexie';
import { useMemo, useSyncExternalStore } from 'react';
import { db, LAST_BACKUP_KEY } from './db';
import type { Ski, Test } from './lib/types';

/**
 * Data holdes i minnet og oppdateres automatisk fra databasen.
 * Da er dataene klare med en gang når man bytter skjerm (ingen «Laster …»-blink).
 */
function createStore<T>(query: () => Promise<T>) {
  let value: T | undefined;
  let started = false;
  const listeners = new Set<() => void>();
  const start = () => {
    if (started) return;
    started = true;
    liveQuery(query).subscribe({
      next: (v) => {
        value = v;
        listeners.forEach((l) => l());
      },
      error: (e) => console.error(e),
    });
  };
  return {
    subscribe(l: () => void) {
      start();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    get: () => value,
    start,
  };
}

const skisStore = createStore(() => db.skis.toArray());
const testsStore = createStore(() => db.tests.orderBy('date').reverse().toArray());
const lastBackupStore = createStore(
  async () => ((await db.meta.get(LAST_BACKUP_KEY))?.value as number | undefined) ?? null,
);

/** Start lasting ved oppstart. */
export function preloadData() {
  skisStore.start();
  testsStore.start();
  lastBackupStore.start();
}

export function useSkis(): Ski[] | undefined {
  return useSyncExternalStore(skisStore.subscribe, skisStore.get);
}

export function useTests(): Test[] | undefined {
  return useSyncExternalStore(testsStore.subscribe, testsStore.get);
}

export function useTest(id: string): Test | null | undefined {
  const tests = useTests();
  return useMemo(() => (tests === undefined ? undefined : (tests.find((t) => t.id === id) ?? null)), [tests, id]);
}

export function useSkiMap(skis: Ski[] | undefined): Map<string, Ski> {
  return useMemo(() => new Map((skis ?? []).map((s) => [s.id, s])), [skis]);
}

/** null = aldri, undefined = laster. */
export function useLastBackup(): number | null | undefined {
  return useSyncExternalStore(lastBackupStore.subscribe, lastBackupStore.get);
}

export function sortSkis(skis: Ski[]): Ski[] {
  return [...skis].sort((a, b) => a.name.localeCompare(b.name, 'nb', { numeric: true }));
}
