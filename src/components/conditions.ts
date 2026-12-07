import { formatTemp } from '../lib/format';
import { SNOW_TYPE_LABEL, snowTypesOf, type Conditions } from '../lib/types';

/** Kort tekst om forholdene, f.eks. «Snø −6 °C · Luft −8 °C · Nysnø, Finkornet». */
export function conditionsText(c: Conditions | undefined, opts: { place?: boolean } = {}): string {
  if (!c) return '';
  const parts: string[] = [];
  if (opts.place) {
    if (c.location?.trim()) parts.push(c.location.trim());
  }
  if (c.snowTemp !== null && c.snowTemp !== undefined) parts.push(`Snø ${formatTemp(c.snowTemp)}`);
  if (c.airTemp !== null && c.airTemp !== undefined) parts.push(`Luft ${formatTemp(c.airTemp)}`);
  const types = snowTypesOf(c);
  if (types.length) parts.push(types.map((t) => SNOW_TYPE_LABEL[t]).join(', '));
  return parts.join(' · ');
}

export function hasConditions(c: Conditions | undefined): boolean {
  return conditionsText(c, { place: true }) !== '' || !!c?.snowComment?.trim();
}
