export type Technique = 'klassisk' | 'skoyting';

export const TECHNIQUES: Technique[] = ['skoyting', 'klassisk'];

export const TECHNIQUE_LABEL: Record<Technique, string> = {
  klassisk: 'Klassisk',
  skoyting: 'Skøyting',
};

/** Brukes i setninger: «skøyteski», «klassiskski». */
export const TECHNIQUE_SKI: Record<Technique, string> = {
  klassisk: 'klassiskski',
  skoyting: 'skøyteski',
};

export type SnowType = 'nysno' | 'finkornet' | 'grovkornet' | 'kunstsno' | 'hard' | 'vat';

export const SNOW_TYPES: SnowType[] = ['nysno', 'finkornet', 'grovkornet', 'kunstsno', 'hard', 'vat'];

/** Visningsnavn i lister. */
export const SNOW_TYPE_LABEL: Record<SnowType, string> = {
  nysno: 'Nysnø',
  finkornet: 'Finkornet',
  grovkornet: 'Grovkornet/omdannet',
  kunstsno: 'Kunstsnø',
  hard: 'Hard/isete',
  vat: 'Våt snø',
};

/** Substantivform brukt i genererte setninger («kald nysnø»). */
export const SNOW_TYPE_NOUN: Record<SnowType, string> = {
  nysno: 'nysnø',
  finkornet: 'finkornet snø',
  grovkornet: 'grovkornet/omdannet snø',
  kunstsno: 'kunstsnø',
  hard: 'hard/isete snø',
  vat: 'våt snø',
};

export interface Ski {
  id: string;
  /** De tre siste sifrene i serienummeret. */
  name: string;
  technique: Technique;
  /** Slip. */
  grind: string;
  /** Såle. */
  base: string;
  notes: string;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Conditions {
  location?: string;
  snowTemp?: number | null;
  airTemp?: number | null;
  /** Én eller flere snøtyper. */
  snowTypes?: SnowType[];
  snowComment?: string;
}

/** Snøtypene for en test (tåler også eldre data med ett enkelt `snowType`). */
export function snowTypesOf(c: Conditions | undefined): SnowType[] {
  if (!c) return [];
  if (Array.isArray(c.snowTypes)) return c.snowTypes;
  const legacy = (c as { snowType?: SnowType | null }).snowType;
  return legacy ? [legacy] : [];
}

export interface HeatResult {
  /** Deltakerne da heatet ble registrert (b er aldri null for registrerte heat). */
  a: string;
  b: string;
  winner: string;
  distanceCm: number;
  recordedAt: number;
}

export type TestStage = 'forhold' | 'utvalg' | 'oppsett' | 'pagar' | 'ferdig';

export interface Test {
  id: string;
  date: number;
  technique: Technique;
  conditions: Conditions;
  stage: TestStage;
  skiIds: string[];
  /** Første runde. Lengde 2/4/8/16. null = walkover-plass. */
  slots: (string | null)[];
  /** Nøkkel: `${runde}-${indeks}`. */
  results: Record<string, HeatResult>;
  /** Kommentar om følelse per ski i denne testen. */
  comments: Record<string, string>;
  createdAt: number;
  updatedAt: number;
  completedAt?: number | null;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}

export const MIN_SKIS = 2;
export const MAX_SKIS = 16;
