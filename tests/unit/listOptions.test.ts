import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, etDateProblem, formatEtDate, isDefault, listHref, parseEtDate, readListOptions } from '@/app/projects/listOptions';

describe('readListOptions', () => {
  it('reads every option from the URL', () => {
    expect(readListOptions({ q: ' õie ', sort: 'name_asc', client: ' Mari ', from: '2026-01-01', to: '2026-12-31' })).toEqual({
      q: 'õie',
      sort: 'name_asc',
      client: 'Mari',
      from: '2026-01-01',
      to: '2026-12-31',
    });
  });

  it('falls back to the defaults for missing or invalid values', () => {
    expect(readListOptions({})).toEqual(DEFAULT_OPTIONS);
    expect(readListOptions({ sort: 'price', from: '31.12.2026', to: '2026-02-30' })).toEqual(DEFAULT_OPTIONS);
  });

  it('takes the first value when a parameter repeats, and caps long text', () => {
    expect(readListOptions({ sort: ['oldest', 'name_asc'], q: 'x'.repeat(300) })).toMatchObject({ sort: 'oldest', q: 'x'.repeat(200) });
  });
});

describe('Estonian dates (pp.kk.aaaa)', () => {
  it('parses dd.mm.yyyy with or without leading zeros', () => {
    expect(parseEtDate('05.03.2026')).toBe('2026-03-05');
    expect(parseEtDate(' 5.3.2026 ')).toBe('2026-03-05');
    expect(parseEtDate('29.02.2028')).toBe('2028-02-29');
  });

  it('rejects anything else, including dates that do not exist', () => {
    for (const text of ['', '31.02.2026', '29.02.2026', '32.1.2026', '1.13.2026', '2026-03-05', '05/03/2026', '5.3.26', '5.3.2026x']) {
      expect(parseEtDate(text), text).toBe('');
    }
  });

  it('tells a wrong format apart from a date that does not exist', () => {
    expect(etDateProblem('31.02.2026')).toBe('missing');
    expect(etDateProblem('29.02.2026')).toBe('missing');
    expect(etDateProblem('32.1.2026')).toBe('missing');
    expect(etDateProblem('5.3.26')).toBe('format');
    expect(etDateProblem('2026-03-05')).toBe('format');
    expect(etDateProblem('05.03.2026')).toBeNull();
    expect(etDateProblem('  ')).toBeNull();
  });

  it('formats yyyy-mm-dd for display and round-trips', () => {
    expect(formatEtDate('2026-03-05')).toBe('05.03.2026');
    expect(formatEtDate('')).toBe('');
    expect(parseEtDate(formatEtDate('2026-12-31'))).toBe('2026-12-31');
  });
});

describe('listHref', () => {
  it('is the plain list for the defaults', () => {
    expect(listHref(DEFAULT_OPTIONS)).toBe('/projects');
    expect(isDefault(DEFAULT_OPTIONS)).toBe(true);
  });

  it('keeps every option on page links and leaves out defaults', () => {
    const options = { ...DEFAULT_OPTIONS, q: 'õie', client: 'Mari Maasikas', to: '2026-12-31' };
    expect(listHref(options, 3)).toBe('/projects?q=%C3%B5ie&client=Mari+Maasikas&to=2026-12-31&page=3');
    expect(listHref(options, 1)).not.toContain('page=');
    expect(isDefault(options)).toBe(false);
  });

  it('round-trips through readListOptions', () => {
    const options = { q: 'a&b', sort: 'edited' as const, client: 'Jüri', from: '2026-01-01', to: '' };
    const params = Object.fromEntries(new URL(listHref(options), 'http://x').searchParams);
    expect(readListOptions(params)).toEqual(options);
  });
});
