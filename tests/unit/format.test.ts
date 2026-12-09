import { describe, expect, it } from 'vitest';
import { formatEur, formatIsoDate, parseDate, parseDecimal } from '@/lib/format';

const NBSP = ' ';

describe('formatEur', () => {
  it('formats with comma decimals and the € sign after the amount', () => {
    expect(formatEur(12.5)).toBe(`12,50${NBSP}€`);
  });

  it('groups thousands, including 4-digit amounts', () => {
    expect(formatEur(1234.5)).toBe(`1${NBSP}234,50${NBSP}€`);
    expect(formatEur(1234567.89)).toBe(`1${NBSP}234${NBSP}567,89${NBSP}€`);
  });

  it('formats zero and negatives', () => {
    expect(formatEur(0)).toBe(`0,00${NBSP}€`);
    expect(formatEur(-41.98)).toBe(`−41,98${NBSP}€`);
  });

  it('always shows 2 decimals', () => {
    expect(formatEur(200)).toBe(`200,00${NBSP}€`);
    expect(formatEur(0.125)).toBe(`0,13${NBSP}€`);
  });
});

describe('parseDecimal', () => {
  it('accepts comma and dot as the decimal separator', () => {
    expect(parseDecimal('12,50', 2)).toBe(12.5);
    expect(parseDecimal('12.50', 2)).toBe(12.5);
  });

  it('accepts thousands spaces, negatives and partial input', () => {
    expect(parseDecimal('1 234,5', 2)).toBe(1234.5);
    expect(parseDecimal('1 234,5', 2)).toBe(1234.5);
    expect(parseDecimal('-10', 2)).toBe(-10);
    expect(parseDecimal('−10', 2)).toBe(-10);
    expect(parseDecimal('12,', 2)).toBe(12);
    expect(parseDecimal(',5', 2)).toBe(0.5);
  });

  it('returns null for an empty field or a lone minus', () => {
    expect(parseDecimal('', 2)).toBeNull();
    expect(parseDecimal('  ', 2)).toBeNull();
    expect(parseDecimal('-', 2)).toBeNull();
  });

  it('rejects too many decimals', () => {
    expect(parseDecimal('12,555', 2)).toBe('invalid');
    expect(parseDecimal('1,2345', 3)).toBe('invalid');
    expect(parseDecimal('1,234', 3)).toBe(1.234);
  });

  it('rejects junk', () => {
    expect(parseDecimal('abc', 2)).toBe('invalid');
    expect(parseDecimal('1,2,3', 2)).toBe('invalid');
    expect(parseDecimal('1.234,5', 2)).toBe('invalid');
    expect(parseDecimal('12€', 2)).toBe('invalid');
  });
});

describe('parseDate', () => {
  it.each([
    ['05.03.2026', '2026-03-05'],
    ['5.3.2026', '2026-03-05'],
    [' 24.12.2026 ', '2026-12-24'],
    ['2026-03-05', '2026-03-05'],
    ['29.02.2028', '2028-02-29'], // leap year
  ])('%j -> %s', (text, iso) => expect(parseDate(text)).toBe(iso));

  it('an empty field means no date', () => {
    expect(parseDate('')).toBeNull();
    expect(parseDate('   ')).toBeNull();
  });

  it.each(['31.02.2026', '29.02.2026', '32.01.2026', '1.13.2026', '05.03.26', '05/03/2026', '5.3', 'eile', '2026-3-5', '0.1.2026'])(
    'rejects %j',
    (text) => expect(parseDate(text)).toBe('invalid'),
  );
});

describe('formatIsoDate', () => {
  it('shows a stored date as dd.mm.yyyy', () => {
    expect(formatIsoDate('2026-03-05')).toBe('05.03.2026');
    expect(formatIsoDate('2026-12-24')).toBe('24.12.2026');
  });
});
