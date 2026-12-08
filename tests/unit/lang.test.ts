import { describe, expect, it } from 'vitest';
import { parseLang } from '@/lib/strings';

describe('parseLang', () => {
  it('is English only for "en"; anything else (missing, forged) is Estonian', () => {
    expect(parseLang('en')).toBe('en');
    expect(parseLang('et')).toBe('et');
    expect(parseLang('fr')).toBe('et');
    expect(parseLang(undefined)).toBe('et');
  });
});
