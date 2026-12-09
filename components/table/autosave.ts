import type { ActionResult } from '@/lib/actions/result';
import type { RowData } from '@/lib/queries';
import { parseDate, parseDecimal } from '@/lib/format';
import type { RowPatchInput } from '@/lib/validation';
import { DECIMALS, withoutColumn, type EditorRow } from './types';

/** The row server actions (app/projects/[id]/actions.ts); passed in so tests can fake them. */
export type RowActions = {
  addRow: (projectId: string, input: { id: string }) => Promise<ActionResult<RowData>>;
  updateRow: (rowId: string, patch: RowPatchInput) => Promise<ActionResult<RowData>>;
  duplicateRow: (rowId: string, input: { id: string }) => Promise<ActionResult<RowData>>;
  deleteRow: (rowId: string) => Promise<ActionResult<unknown>>;
  reorderRows: (projectId: string, rowIds: string[]) => Promise<ActionResult<unknown>>;
  addColumn: (projectId: string, input: { name: string; id: string }) => Promise<ActionResult<unknown>>;
  renameColumn: (columnId: string, name: string) => Promise<ActionResult<unknown>>;
  deleteColumn: (columnId: string) => Promise<ActionResult<unknown>>;
};

export type SaveStatus = { state: 'idle' } | { state: 'saving' } | { state: 'saved' } | { state: 'error'; message: string };

type Patch = Partial<Omit<EditorRow, 'id'>>;

/**
 * What to send for an edit. Numbers go as typed ("12,50"): the server parses them with the same
 * parser. An empty number field means 0 (the database needs a value). A number the user left
 * invalid isn't sent; its field shows the error until it's fixed.
 */
export function toRowPatch(patch: Patch): RowPatchInput {
  const out: RowPatchInput = {};
  if (patch.description !== undefined) out.description = patch.description;
  if (patch.date !== undefined) {
    const date = parseDate(patch.date);
    if (date !== 'invalid') out.date = date; // yyyy-mm-dd, or null to clear; an invalid date waits for a fix
  }
  if (patch.calc_type !== undefined) out.calc_type = patch.calc_type;
  if (patch.unit !== undefined) out.unit = patch.unit;
  if (patch.extra !== undefined) out.extra = patch.extra; // the row's whole extra-column text, it replaces the stored one
  for (const field of ['quantity', 'unit_price', 'percent'] as const) {
    const value = patch[field];
    if (value !== undefined && parseDecimal(value, DECIMALS[field]) !== 'invalid') out[field] = value.trim() === '' ? 0 : value;
  }
  return out;
}

/**
 * Saves the editor's changes in the background. Edits are debounced per row; everything else
 * saves right away. Saves run one at a time, in order, so a row is always created before its
 * edits arrive and two moves can't race. A failed edit is kept and sent again with the row's next edit.
 */
export class Autosaver {
  private queue: Promise<void> = Promise.resolve();
  private pending = new Map<string, { patch: Patch; timer?: ReturnType<typeof setTimeout> }>();
  private running = 0;
  private error: string | null = null;

  constructor(
    private projectId: string,
    private actions: RowActions,
    private onStatus: (status: SaveStatus) => void,
    private saveFailedText: string, // shown when the request itself fails
    private delayMs = 600,
  ) {}

  add(id: string) {
    this.run(() => this.actions.addRow(this.projectId, { id }));
  }

  update(id: string, patch: Patch) {
    const existing = this.pending.get(id);
    if (existing?.timer) clearTimeout(existing.timer);
    this.pending.set(id, { patch: { ...existing?.patch, ...patch }, timer: setTimeout(() => this.flushRow(id), this.delayMs) });
    this.report();
  }

  duplicate(id: string, newId: string) {
    this.flushRow(id); // the server copies the stored row, so save its latest edits first
    this.run(() => this.actions.duplicateRow(id, { id: newId }));
  }

  delete(id: string) {
    clearTimeout(this.pending.get(id)?.timer);
    this.pending.delete(id);
    this.run(() => this.actions.deleteRow(id));
  }

  reorder(rowIds: string[]) {
    this.run(() => this.actions.reorderRows(this.projectId, rowIds));
  }

  addColumn(id: string, name: string) {
    this.run(() => this.actions.addColumn(this.projectId, { id, name }));
  }

  renameColumn(id: string, name: string) {
    this.run(() => this.actions.renameColumn(id, name));
  }

  /**
   * The server removes the column's text from every row. A row edit still waiting to be sent
   * carries the row's whole extra text, so drop the column from it first: otherwise that edit
   * would put the deleted column's text back.
   */
  deleteColumn(id: string) {
    for (const entry of this.pending.values()) {
      if (entry.patch.extra && id in entry.patch.extra) {
        entry.patch = { ...entry.patch, extra: withoutColumn(entry.patch.extra, id) };
      }
    }
    this.run(() => this.actions.deleteColumn(id));
  }

  /** Sends every waiting edit now (leaving the page). */
  flushAll() {
    for (const id of [...this.pending.keys()]) this.flushRow(id);
  }

  hasUnsaved(): boolean {
    return this.running > 0 || this.pending.size > 0;
  }

  private flushRow(id: string) {
    const entry = this.pending.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.pending.delete(id);
    const body = toRowPatch(entry.patch);
    if (Object.keys(body).length === 0) return this.report();

    this.run(async () => {
      const result = await this.actions.updateRow(id, body);
      if (!result.ok) {
        // Keep it for the next try; newer edits of the same fields win.
        const newer = this.pending.get(id);
        this.pending.set(id, { ...newer, patch: { ...entry.patch, ...newer?.patch } });
      }
      return result;
    });
  }

  private run(save: () => Promise<ActionResult<unknown>>) {
    this.running++;
    this.report();
    this.queue = this.queue.then(async () => {
      try {
        const result = await save();
        this.error = result.ok ? null : result.error;
      } catch {
        this.error = this.saveFailedText; // network error or the server action threw
      } finally {
        this.running--;
        this.report();
      }
    });
  }

  private report() {
    const waiting = this.running > 0 || [...this.pending.values()].some((p) => p.timer !== undefined);
    if (waiting) this.onStatus({ state: 'saving' });
    else if (this.error) this.onStatus({ state: 'error', message: this.error });
    else this.onStatus({ state: 'saved' });
  }
}
