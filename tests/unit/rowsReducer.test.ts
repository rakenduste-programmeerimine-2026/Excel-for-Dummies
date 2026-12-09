import { describe, expect, it } from 'vitest';
import { calcRows } from '@/lib/calc';
import { emptyRow, rowsReducer, toEditorRow, toRowInput } from '@/components/table/rowsReducer';
import type { RowData } from '@/lib/queries';
import type { EditorRow } from '@/components/table/types';

const row = (id: string, patch: Partial<EditorRow> = {}): EditorRow => ({ ...emptyRow(id), ...patch });
const ids = (rows: EditorRow[]) => rows.map((r) => r.id);

describe('rowsReducer', () => {
  const rows = [row('a'), row('b'), row('c')];

  it('adds an empty fixed row at the end', () => {
    const next = rowsReducer(rows, { type: 'add', id: 'd' });
    expect(ids(next)).toEqual(['a', 'b', 'c', 'd']);
    expect(next[3]).toEqual(emptyRow('d'));
  });

  it('updates only the given row', () => {
    const next = rowsReducer(rows, { type: 'update', id: 'b', patch: { description: 'Tööjõud' } });
    expect(next[1]!.description).toBe('Tööjõud');
    expect(next[0]).toBe(rows[0]);
  });

  it('puts a duplicate directly below the original, with its own extra object', () => {
    const withExtra = [row('a'), row('b', { description: 'Värv', extra: { col: 'Köök' } }), row('c')];
    const next = rowsReducer(withExtra, { type: 'duplicate', id: 'b', newId: 'b2' });
    expect(ids(next)).toEqual(['a', 'b', 'b2', 'c']);
    expect(next[2]).toEqual({ ...withExtra[1], id: 'b2' });
    expect(next[2]!.extra).not.toBe(withExtra[1]!.extra);
  });

  it('deletes a row', () => {
    expect(ids(rowsReducer(rows, { type: 'delete', id: 'b' }))).toEqual(['a', 'c']);
  });

  it('moves rows up and down, and does nothing at the edges', () => {
    expect(ids(rowsReducer(rows, { type: 'move', id: 'b', to: 0 }))).toEqual(['b', 'a', 'c']);
    expect(ids(rowsReducer(rows, { type: 'move', id: 'b', to: 2 }))).toEqual(['a', 'c', 'b']);
    expect(rowsReducer(rows, { type: 'move', id: 'a', to: -1 })).toBe(rows);
    expect(rowsReducer(rows, { type: 'move', id: 'c', to: 3 })).toBe(rows);
    expect(rowsReducer(rows, { type: 'move', id: 'b', to: 1 })).toBe(rows);
  });

  it('drag and drop moves a row several places, keeping the others in order', () => {
    const four = [...rows, row('d')];
    expect(ids(rowsReducer(four, { type: 'move', id: 'a', to: 3 }))).toEqual(['b', 'c', 'd', 'a']);
    expect(ids(rowsReducer(four, { type: 'move', id: 'd', to: 0 }))).toEqual(['d', 'a', 'b', 'c']);
    expect(ids(rowsReducer(four, { type: 'move', id: 'b', to: 2 }))).toEqual(['a', 'c', 'b', 'd']);
  });

  it('returns the same rows for an unknown id', () => {
    expect(rowsReducer(rows, { type: 'duplicate', id: 'x', newId: 'y' })).toBe(rows);
    expect(rowsReducer(rows, { type: 'move', id: 'x', to: 1 })).toBe(rows);
  });
});

describe('toRowInput', () => {
  it('parses comma decimals for calcProject', () => {
    const input = toRowInput(row('a', { calc_type: 'qty_price', quantity: '10', unit_price: '4,50' }));
    expect(input).toEqual({ calc_type: 'qty_price', quantity: 10, unit_price: 4.5, percent: null });
  });

  it('treats invalid input as null so calcProject never throws', () => {
    const input = toRowInput(row('a', { unit_price: '12,555', quantity: 'abc' }));
    expect(input.unit_price).toBeNull();
    expect(input.quantity).toBeNull();
    expect(calcRows([input])).toEqual([0]);
  });

  it('moving a percent row changes its total', () => {
    const rows = [
      row('a', { unit_price: '100' }),
      row('p', { calc_type: 'percent', percent: '-10' }),
      row('b', { unit_price: '50' }),
    ];
    const totals = (r: EditorRow[]) => calcRows(r.map(toRowInput));
    expect(totals(rows)).toEqual([100, -10, 50]);
    expect(totals(rowsReducer(rows, { type: 'move', id: 'p', to: 2 }))).toEqual([100, 50, -15]);
  });
});

describe('toEditorRow', () => {
  const base: RowData = {
    id: 'a',
    project_id: 'p',
    position: 1,
    date: null,
    description: 'Krohv',
    calc_type: 'qty_price',
    quantity: 2.5,
    unit: 'm²',
    unit_price: 4.5,
    percent: null,
    extra: { col: 'Köök' },
  };

  it('shows numbers the Estonian way, money with 2 decimals', () => {
    expect(toEditorRow(base)).toEqual({
      id: 'a',
      date: '',
      description: 'Krohv',
      calc_type: 'qty_price',
      quantity: '2,5',
      unit: 'm²',
      unit_price: '4,50',
      percent: '',
      extra: { col: 'Köök' },
    });
  });

  it('turns nulls into empty fields and keeps negative percents', () => {
    const editor = toEditorRow({ ...base, calc_type: 'percent', quantity: null, unit: null, unit_price: null, percent: -10 });
    expect(editor).toMatchObject({ quantity: '', unit: '', unit_price: '', percent: '-10' });
  });

  it('shows 0 as an empty field, which still counts as 0', () => {
    const editor = toEditorRow({ ...base, quantity: 0, unit_price: 0 });
    expect(editor).toMatchObject({ quantity: '', unit_price: '' });
    expect(toRowInput(editor)).toEqual({ calc_type: 'qty_price', quantity: null, unit_price: null, percent: null });
  });

  it('round-trips through toRowInput', () => {
    expect(toRowInput(toEditorRow(base))).toEqual({ calc_type: 'qty_price', quantity: 2.5, unit_price: 4.5, percent: null });
  });
});

describe("rowsReducer: 'dropColumn'", () => {
  const withExtra = (id: string, extra: Record<string, string>) => ({ ...emptyRow(id), extra });

  it("removes the deleted column's text from every row and keeps the rest", () => {
    const rows = [withExtra('a', { c1: 'Köök', c2: 'Bauhof' }), withExtra('b', { c2: 'Espak' }), withExtra('c', {})];
    expect(rowsReducer(rows, { type: 'dropColumn', columnId: 'c1' }).map((r) => r.extra)).toEqual([{ c2: 'Bauhof' }, { c2: 'Espak' }, {}]);
  });

  it('keeps the same rows (and array) when no row has that column', () => {
    const rows = [withExtra('a', { c2: 'x' }), withExtra('b', {})];
    const next = rowsReducer(rows, { type: 'dropColumn', columnId: 'c1' });
    expect(next).toBe(rows);
  });

  it("leaves untouched rows as the same objects (React doesn't re-render them)", () => {
    const untouched = withExtra('b', { c2: 'x' });
    const next = rowsReducer([withExtra('a', { c1: 'y' }), untouched], { type: 'dropColumn', columnId: 'c1' });
    expect(next[1]).toBe(untouched);
  });
});

describe('row date', () => {
  const stored = (date: string | null): RowData => ({
    id: 'a', project_id: 'p', position: 1, date, description: 'Värv', calc_type: 'fixed',
    quantity: null, unit: null, unit_price: 10, percent: null, extra: {},
  });

  it('a stored date shows as dd.mm.yyyy and no date as an empty field', () => {
    expect(toEditorRow(stored('2026-03-05')).date).toBe('05.03.2026');
    expect(toEditorRow(stored(null)).date).toBe('');
  });

  it('a new row has no date', () => {
    expect(emptyRow('x').date).toBe('');
  });

  it('a duplicated row keeps its date', () => {
    const rows = [{ ...emptyRow('a'), date: '05.03.2026' }];
    expect(rowsReducer(rows, { type: 'duplicate', id: 'a', newId: 'b' })[1]?.date).toBe('05.03.2026');
  });
});
