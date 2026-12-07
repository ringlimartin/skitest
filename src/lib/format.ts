const MINUS = '−';

/** Tall med norsk desimalkomma og ekte minustegn. */
export function formatNumber(value: number, decimals = 1): string {
  const s = Math.abs(value).toFixed(decimals).replace('.', ',');
  return value < 0 && Number(s.replace(',', '.')) !== 0 ? `${MINUS}${s}` : s;
}

/** Formaterer uten unødvendige desimaler (−3, −2,5). */
export function formatTemp(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '–';
  const decimals = Number.isInteger(value) ? 0 : 1;
  return `${formatNumber(value, decimals)} °C`;
}

/** Leser tall skrevet med komma eller punktum, og ulike minustegn. Tom streng → null. */
export function parseDecimal(text: string): number | null {
  const cleaned = text.trim().replace(/[−–—]/g, '-').replace(',', '.').replace(/\s+/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  if (!/^-?\d*\.?\d*$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

const dateFmt = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('nb-NO', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDate(ms: number): string {
  return dateFmt.format(new Date(ms));
}

export function formatDateTime(ms: number): string {
  return dateTimeFmt.format(new Date(ms));
}

/** Verdi for <input type="datetime-local"> i lokal tid. */
export function toLocalInput(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(value: string): number | null {
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : t;
}
