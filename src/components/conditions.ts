import { formatTemp } from '../lib/format';
import { SNOW_TYPE_LABEL, type Conditions } from '../lib/types';

/** Kort tekst om forholdene, f.eks. «Snø −6 °C · Luft −8 °C · 80 % · Nysnø». */
export function conditionsText(c: Conditions | undefined, opts: { place?: boolean } = {}): string {
  if (!c) return '';
  const parts: string[] = [];
  if (opts.place) {
    const where = [c.location, c.track].filter((x) => x && x.trim()).join(', ');
    if (where) parts.push(where);
  }
  if (c.snowTemp !== null && c.snowTemp !== undefined) parts.push(`Snø ${formatTemp(c.snowTemp)}`);
  if (c.airTemp !== null && c.airTemp !== undefined) parts.push(`Luft ${formatTemp(c.airTemp)}`);
  if (c.humidity !== null && c.humidity !== undefined) parts.push(`${String(c.humidity).replace('.', ',')} %`);
  if (c.snowType) parts.push(SNOW_TYPE_LABEL[c.snowType]);
  return parts.join(' · ');
}

export function hasConditions(c: Conditions | undefined): boolean {
  return conditionsText(c, { place: true }) !== '' || !!c?.snowComment?.trim();
}
