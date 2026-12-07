import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db, LAST_BACKUP_KEY } from './db';
import type { Ski, Test } from './lib/types';

export function useSkis(): Ski[] | undefined {
  return useLiveQuery(() => db.skis.toArray(), []);
}

export function useTests(): Test[] | undefined {
  return useLiveQuery(() => db.tests.orderBy('date').reverse().toArray(), []);
}

export function useTest(id: string): Test | null | undefined {
  return useLiveQuery(async () => (await db.tests.get(id)) ?? null, [id]);
}

export function useSkiMap(skis: Ski[] | undefined): Map<string, Ski> {
  return useMemo(() => new Map((skis ?? []).map((s) => [s.id, s])), [skis]);
}

/** null = aldri, undefined = laster. */
export function useLastBackup(): number | null | undefined {
  return useLiveQuery(async () => ((await db.meta.get(LAST_BACKUP_KEY))?.value as number | undefined) ?? null, []);
}

export function sortSkis(skis: Ski[]): Ski[] {
  return [...skis].sort((a, b) => a.name.localeCompare(b.name, 'nb', { numeric: true }));
}
