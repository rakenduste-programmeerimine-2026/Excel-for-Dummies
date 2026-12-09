import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Autosaver, toRowPatch, type RowActions, type SaveStatus } from '@/components/table/autosave';
import type { ActionResult } from '@/lib/actions/result';
import type { RowData } from '@/lib/queries';
import { validation } from '@/lib/strings.et';

const rowData = (patch: Partial<RowData> = {}): RowData => ({
  id: 'a',
  project_id: 'p',
  position: 1,
  date: null,
  description: '',
  calc_type: 'fixed',
  quantity: null,
  unit: null,
  unit_price: 0,
  percent: null,
  extra: {},
  ...patch,
});

const okRow = (patch?: Partial<RowData>): ActionResult<RowData> => ({ ok: true, data: rowData(patch) });

function setup() {
  const calls: string[] = [];
  const log =
    <T,>(name: string, result: () => ActionResult<T>) =>
    async (...args: unknown[]) => {
      calls.push(`${name} ${JSON.stringify(args)}`);
      return result();
    };
  const actions = {
    addRow: vi.fn(log('add', () => okRow())),
    updateRow: vi.fn(log('update', () => okRow())),
    duplicateRow: vi.fn(log('duplicate', () => okRow())),
    deleteRow: vi.fn(log('delete', () => ({ ok: true, data: null }))),
    reorderRows: vi.fn(log('reorder', () => ({ ok: true, data: null }))),
    addColumn: vi.fn(log('addColumn', () => ({ ok: true, data: null }))),
    renameColumn: vi.fn(log('renameColumn', () => ({ ok: true, data: null }))),
    deleteColumn: vi.fn(log('deleteColumn', () => ({ ok: true, data: null }))),
  } satisfies RowActions;
  const statuses: SaveStatus[] = [];
  const saver = new Autosaver('p', actions, (s) => statuses.push(s), validation.saveFailed, 600);
  const settle = async () => {
    await vi.runAllTimersAsync();
  };
  return { saver, actions, calls, statuses, settle, last: () => statuses.at(-1) };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('toRowPatch', () => {
  it('sends text and numbers as typed, an empty number as 0', () => {
    expect(toRowPatch({ description: 'Värv', unit: 'm²', quantity: '12,5', unit_price: '', percent: ' ' })).toEqual({
      description: 'Värv',
      unit: 'm²',
      quantity: '12,5',
      unit_price: 0,
      percent: 0,
    });
  });

  it("sends the row's whole extra-column text", () => {
    expect(toRowPatch({ extra: { c1: 'Köök', c2: '' } })).toEqual({ extra: { c1: 'Köök', c2: '' } });
    expect(toRowPatch({ description: 'x' })).not.toHaveProperty('extra');
  });

  it('sends a date as yyyy-mm-dd, a cleared one as null, and holds back an invalid one', () => {
    expect(toRowPatch({ date: '5.3.2026' })).toEqual({ date: '2026-03-05' });
    expect(toRowPatch({ date: '' })).toEqual({ date: null });
    expect(toRowPatch({ date: '31.02.2026', description: 'Värv' })).toEqual({ description: 'Värv' });
    expect(toRowPatch({ date: '05.03' })).toEqual({}); // still being typed
  });

  it('leaves out numbers the user left invalid', () => {
    expect(toRowPatch({ description: 'X', quantity: '12,5,0', percent: '1,234' })).toEqual({ description: 'X' });
  });
});

describe('Autosaver', () => {
  it('merges quick edits of one row into one save after the pause', async () => {
    const { saver, actions, settle, last } = setup();
    saver.update('a', { description: 'V' });
    saver.update('a', { description: 'Värv' });
    saver.update('a', { unit_price: '4,50' });
    expect(last()).toEqual({ state: 'saving' });
    expect(actions.updateRow).not.toHaveBeenCalled();

    await settle();
    expect(actions.updateRow).toHaveBeenCalledTimes(1);
    expect(actions.updateRow).toHaveBeenCalledWith('a', { description: 'Värv', unit_price: '4,50' });
    expect(last()).toEqual({ state: 'saved' });
  });

  it('runs saves in order: a new row is created before its edits', async () => {
    const { saver, calls, settle } = setup();
    saver.add('n');
    saver.update('n', { description: 'Uus' });
    saver.reorder(['n', 'a']);
    await settle();
    expect(calls.map((c) => c.split(' ')[0])).toEqual(['add', 'reorder', 'update']);
  });

  it('saves a row’s waiting edits before duplicating it', async () => {
    const { saver, calls, settle } = setup();
    saver.update('a', { description: 'Värv' });
    saver.duplicate('a', 'b');
    await settle();
    expect(calls).toEqual(['update ["a",{"description":"Värv"}]', 'duplicate ["a",{"id":"b"}]']);
  });

  it('drops waiting edits of a deleted row', async () => {
    const { saver, actions, settle } = setup();
    saver.update('a', { description: 'Värv' });
    saver.delete('a');
    await settle();
    expect(actions.updateRow).not.toHaveBeenCalled();
    expect(actions.deleteRow).toHaveBeenCalledWith('a');
  });

  it('skips the request when only invalid numbers changed', async () => {
    const { saver, actions, settle, last } = setup();
    saver.update('a', { quantity: 'abc' });
    await settle();
    expect(actions.updateRow).not.toHaveBeenCalled();
    expect(last()).toEqual({ state: 'saved' });
  });

  it('shows the server error and resends the failed edit with the next one', async () => {
    const { saver, actions, settle, last } = setup();
    actions.updateRow.mockResolvedValueOnce({ ok: false, error: validation.unitPriceRequired });
    saver.update('a', { description: 'Värv', unit_price: '' });
    await settle();
    expect(last()).toEqual({ state: 'error', message: validation.unitPriceRequired });
    expect(saver.hasUnsaved()).toBe(true);

    saver.update('a', { unit_price: '5' });
    await settle();
    expect(actions.updateRow).toHaveBeenLastCalledWith('a', { description: 'Värv', unit_price: '5' });
    expect(last()).toEqual({ state: 'saved' });
    expect(saver.hasUnsaved()).toBe(false);
  });

  it('reports a network failure in Estonian', async () => {
    const { saver, actions, settle, last } = setup();
    actions.deleteRow.mockRejectedValueOnce(new Error('Failed to fetch'));
    saver.delete('a');
    await settle();
    expect(last()).toEqual({ state: 'error', message: validation.saveFailed });
  });

  it('flushAll sends waiting edits without waiting for the pause', async () => {
    const { saver, actions } = setup();
    saver.update('a', { description: 'Värv' });
    saver.flushAll();
    await vi.advanceTimersByTimeAsync(0);
    expect(actions.updateRow).toHaveBeenCalledTimes(1);
  });

  it('saves extra-column text with the row, debounced like other edits', async () => {
    const { saver, calls, settle } = setup();
    saver.update('a', { extra: { c1: 'K' } });
    saver.update('a', { extra: { c1: 'Köök' } });
    await settle();
    expect(calls).toEqual(['update ["a",{"extra":{"c1":"Köök"}}]']);
  });

  it('adds and renames columns right away, in order with the other saves', async () => {
    const { saver, calls, settle } = setup();
    saver.add('a');
    saver.addColumn('c1', 'Ruum');
    saver.renameColumn('c1', 'Tuba');
    await settle();
    expect(calls).toEqual(['add ["p",{"id":"a"}]', 'addColumn ["p",{"id":"c1","name":"Ruum"}]', 'renameColumn ["c1","Tuba"]']);
  });

  it("deleting a column drops its text from a row edit that is still waiting, so it can't come back", async () => {
    const { saver, calls, settle } = setup();
    saver.update('a', { description: 'Värv', extra: { c1: 'Köök', c2: 'Bauhof' } });
    saver.deleteColumn('c1');
    await settle();
    expect(calls).toEqual(['deleteColumn ["c1"]', 'update ["a",{"description":"Värv","extra":{"c2":"Bauhof"}}]']);
  });

  it('a failed column save shows its error', async () => {
    const { saver, actions, settle, last } = setup();
    actions.addColumn.mockResolvedValueOnce({ ok: false, error: 'Sisesta veeru nimi.' });
    saver.addColumn('c1', ' ');
    await settle();
    expect(last()).toEqual({ state: 'error', message: 'Sisesta veeru nimi.' });
  });
});
