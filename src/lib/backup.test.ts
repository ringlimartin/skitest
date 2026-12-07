import { describe, expect, it } from 'vitest';
import { backupFileName, createBackup, parseBackup } from './backup';
import type { Ski, Test } from './types';

const ski: Ski = {
  id: 's1',
  name: '123',
  technique: 'skoyting',
  grind: 'LS2',
  base: 'Svart',
  notes: '',
  archived: false,
  createdAt: 1,
  updatedAt: 1,
};
const ski2: Ski = { ...ski, id: 's2', name: '456', archived: true };
const test: Test = {
  id: 't1',
  date: 1000,
  technique: 'skoyting',
  conditions: { location: 'Sjusjøen', snowTemp: -4.5, airTemp: -6, snowTypes: ['nysno', 'finkornet'], snowComment: '' },
  stage: 'ferdig',
  skiIds: ['s1', 's2'],
  slots: ['s1', 's2'],
  results: { '0-0': { a: 's1', b: 's2', winner: 's1', distanceCm: 12, recordedAt: 5 } },
  comments: { s1: 'lett å gå på', s2: '' },
  createdAt: 1,
  updatedAt: 2,
  completedAt: 3,
};

describe('backup', () => {
  it('rundtur: eksport → import gir samme data, inkludert kommentarer og versjon', () => {
    const file = createBackup([ski, ski2], [test], new Date('2026-12-01T10:00:00Z'));
    const res = parseBackup(JSON.stringify(file));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.backup.version).toBe(2);
    expect(res.backup.data.tests[0].conditions).toEqual(test.conditions);
    expect(res.backup.data.skis).toEqual([ski, ski2]);
    expect(res.backup.data.tests[0].comments.s1).toBe('lett å gå på');
    expect(res.backup.data.tests[0].results['0-0'].distanceCm).toBe(12);
    expect(res.summary).toMatchObject({ skis: 2, archivedSkis: 1, tests: 1, completedTests: 1, comments: 1 });
  });

  it('avviser ugyldige filer med norsk feilmelding', () => {
    expect(parseBackup('ikke json')).toEqual({ ok: false, error: 'Filen er ikke gyldig JSON.' });
    expect(parseBackup('{"a":1}')).toMatchObject({ ok: false, error: 'Dette er ikke en backup fra Skipark.' });
    const bad = createBackup([{ ...ski, name: '12' }], []);
    expect(parseBackup(JSON.stringify(bad))).toMatchObject({ ok: false });
    const future = { ...createBackup([], []), version: 99 };
    expect(parseBackup(JSON.stringify(future))).toMatchObject({ ok: false });
    const orphan = createBackup([ski], [test]);
    expect(parseBackup(JSON.stringify(orphan))).toMatchObject({ ok: false });
    const negative = createBackup([ski, ski2], [
      { ...test, results: { '0-0': { ...test.results['0-0'], distanceCm: -1 } } },
    ]);
    expect(parseBackup(JSON.stringify(negative))).toMatchObject({ ok: false });
  });

  it('importerer backup fra versjon 1 (én snøtype, løype og luftfuktighet)', () => {
    const v1 = createBackup([ski, ski2], [test]) as unknown as { version: number; data: { tests: Record<string, unknown>[] } };
    v1.version = 1;
    v1.data.tests[0].conditions = { location: 'A', track: '5 km', snowTemp: -3, humidity: 80, snowType: 'vat' };
    const res = parseBackup(JSON.stringify(v1));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.backup.data.tests[0].conditions).toEqual({
      location: 'A',
      snowTemp: -3,
      airTemp: null,
      snowTypes: ['vat'],
      snowComment: '',
    });
  });

  it('lager filnavn med dato', () => {
    expect(backupFileName(new Date(2026, 11, 7, 9, 5))).toBe('skipark-backup-2026-12-07-0905.json');
  });
});
