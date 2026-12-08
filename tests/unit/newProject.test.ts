import { describe, expect, it } from 'vitest';
import { readNewProjectForm, taxRateText } from '@/app/projects/newProject';
import { validation } from '@/lib/strings.et';

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

describe('readNewProjectForm', () => {
  const base = { name: 'Õie tänav 5', client: 'Mari', address: 'Tartu' };

  it('needs no tax rate update when the default is kept', () => {
    expect(readNewProjectForm(form({ ...base, tax_rate: '24' }), 24, 'et')).toEqual({ ok: true, input: base, taxRate: null });
  });

  it('returns a changed rate, accepting a decimal comma', () => {
    expect(readNewProjectForm(form({ ...base, tax_rate: '22,5' }), 24, 'et')).toMatchObject({ ok: true, taxRate: 22.5 });
  });

  it('rejects an empty, out-of-range or non-numeric rate before anything is created', () => {
    for (const tax_rate of ['', '101', '-1', 'abc']) {
      expect(readNewProjectForm(form({ ...base, tax_rate }), 24, 'et')).toMatchObject({ ok: false });
    }
    expect(readNewProjectForm(form({ ...base, tax_rate: '101' }), 24, 'et')).toEqual({ ok: false, error: validation.taxRateRange });
  });

  it('gives the message in the chosen language', () => {
    expect(readNewProjectForm(form({ ...base, tax_rate: '' }), 24, 'en')).toEqual({ ok: false, error: 'The VAT rate must be between 0 and 100 %.' });
  });
});

describe('taxRateText', () => {
  it('shows the default the Estonian way', () => {
    expect(taxRateText(24)).toBe('24');
    expect(taxRateText(22.5)).toBe('22,5');
  });
});
