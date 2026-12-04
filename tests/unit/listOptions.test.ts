import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, isDefault, listHref, readListOptions } from '@/app/projects/listOptions';

describe('readListOptions', () => {
  it('reads every option from the URL', () => {
    expect(readListOptions({ q: ' õie ', sort: 'name_asc', client: ' Mari ' })).toEqual({ q: 'õie', sort: 'name_asc', client: 'Mari' });
  });

  it('falls back to the defaults for missing or invalid values, and ignores the old date filters', () => {
    expect(readListOptions({})).toEqual(DEFAULT_OPTIONS);
    expect(readListOptions({ sort: 'price', from: '2026-01-01', to: '2026-12-31' })).toEqual(DEFAULT_OPTIONS);
  });

  it('takes the first value when a parameter repeats, and caps long text', () => {
    expect(readListOptions({ sort: ['oldest', 'name_asc'], q: 'x'.repeat(300) })).toMatchObject({ sort: 'oldest', q: 'x'.repeat(200) });
  });
});

describe('listHref', () => {
  it('is the plain list for the defaults', () => {
    expect(listHref(DEFAULT_OPTIONS)).toBe('/projects');
    expect(isDefault(DEFAULT_OPTIONS)).toBe(true);
  });

  it('keeps every option on page links and leaves out defaults', () => {
    const options = { ...DEFAULT_OPTIONS, q: 'õie', client: 'Mari Maasikas' };
    expect(listHref(options, 3)).toBe('/projects?q=%C3%B5ie&client=Mari+Maasikas&page=3');
    expect(listHref(options, 1)).not.toContain('page=');
    expect(isDefault(options)).toBe(false);
  });

  it('round-trips through readListOptions', () => {
    const options = { q: 'a&b', sort: 'edited' as const, client: 'Jüri' };
    const params = Object.fromEntries(new URL(listHref(options), 'http://x').searchParams);
    expect(readListOptions(params)).toEqual(options);
  });
});
