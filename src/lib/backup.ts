import { SNOW_TYPES, type Conditions, type SnowType, type HeatResult, type Ski, type Technique, type Test, type TestStage } from './types';

export const BACKUP_FORMAT = 'skipark-backup';
/** 1: ett felt `snowType`, luftfuktighet og løype. 2: `snowTypes` (flere). Versjon 1 kan fortsatt importeres. */
export const BACKUP_VERSION = 2;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  data: { skis: Ski[]; tests: Test[] };
}

export interface BackupSummary {
  exportedAt: string;
  version: number;
  skis: number;
  archivedSkis: number;
  tests: number;
  completedTests: number;
  comments: number;
}

export function createBackup(skis: Ski[], tests: Test[], now: Date = new Date()): BackupFile {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), data: { skis, tests } };
}

export function backupFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `skipark-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;
}

export function summarizeBackup(b: BackupFile): BackupSummary {
  return {
    exportedAt: b.exportedAt,
    version: b.version,
    skis: b.data.skis.length,
    archivedSkis: b.data.skis.filter((s) => s.archived).length,
    tests: b.data.tests.length,
    completedTests: b.data.tests.filter((t) => t.stage === 'ferdig').length,
    comments: b.data.tests.reduce(
      (n, t) => n + Object.values(t.comments).filter((c) => c.trim() !== '').length,
      0,
    ),
  };
}

class ValidationError extends Error {}

const TECHS: Technique[] = ['klassisk', 'skoyting'];
const STAGES: TestStage[] = ['forhold', 'utvalg', 'oppsett', 'pagar', 'ferdig'];

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function str(v: unknown, field: string, required = false): string {
  if (v === undefined || v === null) {
    if (required) throw new ValidationError(`Mangler ${field}`);
    return '';
  }
  if (typeof v !== 'string') throw new ValidationError(`${field} må være tekst`);
  return v;
}
function num(v: unknown, field: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new ValidationError(`${field} må være et tall`);
  return v;
}
function optNum(v: unknown, field: string): number | null {
  if (v === undefined || v === null) return null;
  return num(v, field);
}

function parseSki(v: unknown, i: number): Ski {
  const where = `ski nr. ${i + 1}`;
  if (!isObj(v)) throw new ValidationError(`Ugyldig ${where}`);
  const name = str(v.name, `navn på ${where}`, true);
  if (!/^\d{3}$/.test(name)) throw new ValidationError(`Navnet på ${where} må være tre siffer`);
  if (!TECHS.includes(v.technique as Technique)) throw new ValidationError(`Ugyldig teknikk på ${where}`);
  return {
    id: str(v.id, `id på ${where}`, true),
    name,
    technique: v.technique as Technique,
    grind: str(v.grind, 'slip'),
    base: str(v.base, 'såle'),
    notes: str(v.notes, 'notater'),
    archived: v.archived === true,
    createdAt: optNum(v.createdAt, 'createdAt') ?? 0,
    updatedAt: optNum(v.updatedAt, 'updatedAt') ?? 0,
  };
}

function parseConditions(v: unknown): Conditions {
  if (v === undefined || v === null) return {};
  if (!isObj(v)) throw new ValidationError('Ugyldige forhold');
  // Versjon 1 hadde ett `snowType`; versjon 2 har listen `snowTypes`.
  const raw: unknown[] = Array.isArray(v.snowTypes)
    ? v.snowTypes
    : v.snowType !== undefined && v.snowType !== null
      ? [v.snowType]
      : [];
  if (!raw.every((t) => SNOW_TYPES.includes(t as SnowType))) throw new ValidationError('Ukjent snøtype');
  return {
    location: str(v.location, 'sted'),
    snowTemp: optNum(v.snowTemp, 'snøtemperatur'),
    airTemp: optNum(v.airTemp, 'lufttemperatur'),
    snowTypes: [...new Set(raw as SnowType[])],
    snowComment: str(v.snowComment, 'snøkommentar'),
  };
}

function parseTest(v: unknown, i: number, skiIds: Set<string>): Test {
  const where = `test nr. ${i + 1}`;
  if (!isObj(v)) throw new ValidationError(`Ugyldig ${where}`);
  if (!TECHS.includes(v.technique as Technique)) throw new ValidationError(`Ugyldig teknikk i ${where}`);
  if (!STAGES.includes(v.stage as TestStage)) throw new ValidationError(`Ugyldig status i ${where}`);
  if (!Array.isArray(v.skiIds) || !v.skiIds.every((s) => typeof s === 'string'))
    throw new ValidationError(`Ugyldige deltakere i ${where}`);
  for (const id of v.skiIds as string[])
    if (!skiIds.has(id)) throw new ValidationError(`${where} viser til en ski som ikke finnes i filen`);
  if (!Array.isArray(v.slots) || !v.slots.every((s) => s === null || typeof s === 'string'))
    throw new ValidationError(`Ugyldig oppsett i ${where}`);
  if (v.slots.length !== 0 && ![2, 4, 8, 16].includes(v.slots.length))
    throw new ValidationError(`Ugyldig størrelse på utslaget i ${where}`);
  if (!isObj(v.results ?? {})) throw new ValidationError(`Ugyldige heat i ${where}`);
  const results: Record<string, HeatResult> = {};
  for (const [key, r] of Object.entries((v.results ?? {}) as Record<string, unknown>)) {
    if (!/^\d+-\d+$/.test(key) || !isObj(r)) throw new ValidationError(`Ugyldig heat i ${where}`);
    const dist = num(r.distanceCm, `avstand i ${where}`);
    if (!Number.isInteger(dist) || dist < 0) throw new ValidationError(`Avstand må være heltall ≥ 0 i ${where}`);
    results[key] = {
      a: str(r.a, 'heat', true),
      b: str(r.b, 'heat', true),
      winner: str(r.winner, 'vinner', true),
      distanceCm: dist,
      recordedAt: optNum(r.recordedAt, 'recordedAt') ?? 0,
    };
  }
  const comments: Record<string, string> = {};
  if (v.comments !== undefined) {
    if (!isObj(v.comments)) throw new ValidationError(`Ugyldige kommentarer i ${where}`);
    for (const [k, c] of Object.entries(v.comments)) comments[k] = str(c, 'kommentar');
  }
  return {
    id: str(v.id, `id i ${where}`, true),
    date: num(v.date, `dato i ${where}`),
    technique: v.technique as Technique,
    conditions: parseConditions(v.conditions),
    stage: v.stage as TestStage,
    skiIds: v.skiIds as string[],
    slots: v.slots as (string | null)[],
    results,
    comments,
    createdAt: optNum(v.createdAt, 'createdAt') ?? 0,
    updatedAt: optNum(v.updatedAt, 'updatedAt') ?? 0,
    completedAt: optNum(v.completedAt, 'completedAt'),
  };
}

export type ParseResult = { ok: true; backup: BackupFile; summary: BackupSummary } | { ok: false; error: string };

/** Leser og validerer innholdet i en backupfil. */
export function parseBackup(text: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Filen er ikke gyldig JSON.' };
  }
  try {
    if (!isObj(json) || json.format !== BACKUP_FORMAT) throw new ValidationError('Dette er ikke en backup fra Skipark.');
    const version = num(json.version, 'versjon');
    if (version > BACKUP_VERSION)
      throw new ValidationError(`Backupen er fra en nyere versjon (${version}). Oppdater appen først.`);
    if (!isObj(json.data) || !Array.isArray(json.data.skis) || !Array.isArray(json.data.tests))
      throw new ValidationError('Backupen mangler ski eller tester.');
    const skis = json.data.skis.map(parseSki);
    const ids = new Set(skis.map((s) => s.id));
    if (ids.size !== skis.length) throw new ValidationError('Backupen har ski med samme id.');
    const tests = json.data.tests.map((t, i) => parseTest(t, i, ids));
    const backup: BackupFile = {
      format: BACKUP_FORMAT,
      version,
      exportedAt: str(json.exportedAt, 'eksporttidspunkt'),
      data: { skis, tests },
    };
    return { ok: true, backup, summary: summarizeBackup(backup) };
  } catch (e) {
    if (e instanceof ValidationError) return { ok: false, error: e.message };
    throw e;
  }
}
