// Display formatting for the UI, Estonian style. Calculations stay in lib/calc.ts.

// 'always' groups 4-digit amounts too (1 234,50 €); et-EE leaves them ungrouped by default.
// The cast is needed because tsconfig's lib (ES2022) types useGrouping as boolean only; 'always' is ES2023.
const eur = new Intl.NumberFormat('et-EE', {
  style: 'currency',
  currency: 'EUR',
  useGrouping: 'always' as unknown as boolean,
});

/** 1234.5 → "1 234,50 €" (non-breaking spaces, "−" for negatives). */
export function formatEur(amount: number): string {
  return eur.format(amount);
}

export type ParsedDecimal = number | null | 'invalid';

/**
 * Parses what the user typed into a number field. Accepts "12,50", "12.50", "1 234,5" and "−10".
 * Returns null for an empty field (or a lone "-" while typing), 'invalid' for anything else
 * that isn't a number with at most `maxDecimals` decimals.
 */
export function parseDecimal(text: string, maxDecimals: number): ParsedDecimal {
  const s = text.replace(/[\s ]/g, '').replace('−', '-').replace(',', '.');
  if (s === '' || s === '-') return null;
  const match = /^-?(?:\d+(?:\.(\d*))?|\.(\d+))$/.exec(s);
  if (!match) return 'invalid';
  const decimals = match[1] ?? match[2] ?? '';
  if (decimals.length > maxDecimals) return 'invalid';
  return Number(s);
}

export type ParsedDate = string | null | 'invalid';

const ET_DATE = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses a date typed into a date field: "5.3.2026", "05.03.2026" or "2026-03-05" → "2026-03-05".
 * Returns null for an empty field and 'invalid' for anything else, including days that don't
 * exist (31.02.2026). Accepts the same input as the server's date validation.
 */
export function parseDate(text: string): ParsedDate {
  const s = text.trim();
  if (s === '') return null;
  const et = ET_DATE.exec(s);
  const iso = ISO_DATE.exec(s);
  const [y, m, d] = et ? [et[3], et[2], et[1]] : iso ? [iso[1], iso[2], iso[3]] : [];
  if (!y || !m || !d) return 'invalid';
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (date.getUTCFullYear() !== Number(y) || date.getUTCMonth() !== Number(m) - 1 || date.getUTCDate() !== Number(d)) return 'invalid';
  return date.toISOString().slice(0, 10);
}

/** "2026-03-05" (a Postgres date) → "05.03.2026". Plain string work, so no time-zone shift. */
export function formatIsoDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return `${day}.${month}.${year}`;
}
