'use client';

import { useEffect, useId, useMemo, useReducer, useRef, useState, type DragEvent } from 'react';
import * as rowActions from '@/app/projects/[id]/actions';
import { useStrings } from '@/components/LangProvider';
import { calcProject } from '@/lib/calc';
import { MAX_ROWS } from '@/lib/limits';
import { Autosaver, type SaveStatus } from './autosave';
import { RowEditor } from './RowEditor';
import { rowsReducer, toRowInput, type RowsAction } from './rowsReducer';
import { TotalsBlock } from './TotalsBlock';
import type { EditorRow } from './types';
import styles from './TableEditor.module.css';

// crypto.randomUUID only exists in secure contexts (https, localhost), not when testing a phone over the LAN.
// The fallback still builds a v4 UUID, because the server actions only accept UUIDs as row ids.
const newId = () =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
        (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0]! & (15 >> (Number(c) / 4)))).toString(16),
      );

type Props = {
  projectId: string;
  initialRows: EditorRow[];
  taxRate: number;
};

export function TableEditor({ projectId, initialRows, taxRate }: Props) {
  const { ui, validation } = useStrings();
  const t = ui.table;
  const statusText = (status: SaveStatus) =>
    status.state === 'saving' ? t.saving : status.state === 'saved' ? t.saved : status.state === 'error' ? status.message : '';
  const [rows, dispatch] = useReducer(rowsReducer, initialRows);
  const captionId = useId();
  const [status, setStatus] = useState<SaveStatus>({ state: 'idle' });
  const [saver] = useState(() => new Autosaver(projectId, rowActions, setStatus, validation.saveFailed));
  const full = rows.length >= MAX_ROWS;
  const showQuantity = rows.some((row) => row.calc_type === 'qty_price');
  const totals = useMemo(() => calcProject(rows.map(toRowInput), taxRate), [rows, taxRate]);

  // Leaving the page: send waiting edits now, and let the browser warn while saves are still running.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!saver.hasUnsaved()) return;
      saver.flushAll();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      saver.flushAll(); // navigating inside the app unmounts the editor
    };
  }, [saver]);

  // One polite announcement per move (buttons and drag). Cleared first and set a moment later,
  // so the screen reader doesn't swallow it behind the focus change.
  const [announcement, setAnnouncement] = useState('');
  const announceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(announceTimer.current), []);
  function announceMove(from: number, to: number) {
    const name = rows[from]?.description.trim();
    const message = name ? t.rowMoved(name, to + 1) : t.rowMovedNoName(from + 1, to + 1);
    setAnnouncement('');
    clearTimeout(announceTimer.current);
    announceTimer.current = setTimeout(() => setAnnouncement(message), 500);
  }

  // Drag and drop (mouse): the row being dragged and the index it would move to.
  const [drag, setDrag] = useState<{ id: string; to: number | null } | null>(null);
  const rowIndex = (e: DragEvent) => rows.findIndex((row) => row.id === (e.target as Element).closest('tr')?.dataset.rowId);

  function onDragStart(e: DragEvent) {
    const handle = (e.target as Element).closest('[data-drag-handle]');
    const tr = handle?.closest('tr');
    if (!tr?.dataset.rowId) return; // e.g. dragging selected text out of an input
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', tr.dataset.rowId); // Firefox only starts a drag with data set
    e.dataTransfer.setDragImage(tr, 16, 16);
    setDrag({ id: tr.dataset.rowId, to: null });
  }

  function onDragOver(e: DragEvent) {
    const to = rowIndex(e);
    if (!drag || to === -1) return;
    e.preventDefault(); // allows the drop
    e.dataTransfer.dropEffect = 'move';
    if (to !== drag.to) setDrag({ ...drag, to });
  }

  function onDrop(e: DragEvent) {
    if (!drag || drag.to === null) return;
    e.preventDefault();
    apply({ type: 'move', id: drag.id, to: drag.to });
    setDrag(null);
  }

  const dragFrom = drag ? rows.findIndex((row) => row.id === drag.id) : -1;
  const dropMarker = (index: number) =>
    drag?.to === index && index !== dragFrom ? (index > dragFrom ? 'below' : 'above') : undefined;

  // Every change shows at once and is saved in the background.
  function apply(action: RowsAction) {
    dispatch(action);
    switch (action.type) {
      case 'add':
        return saver.add(action.id);
      case 'update':
        return saver.update(action.id, action.patch);
      case 'duplicate':
        return saver.duplicate(action.id, action.newId);
      case 'delete':
        return saver.delete(action.id);
      case 'move': {
        const next = rowsReducer(rows, action);
        if (next === rows) return;
        saver.reorder(next.map((row) => row.id));
        announceMove(rows.findIndex((row) => row.id === action.id), action.to);
        return;
      }
    }
  }

  return (
    <section className={styles.editor}>
      {/* "Salvestan…" is only shown: announcing it on every edit is noise. "Salvestatud" and errors are announced. */}
      <p role="status" className={status.state === 'error' ? styles.saveError : styles.saveStatus}>
        {status.state === 'saving' ? <span aria-hidden="true">{statusText(status)}</span> : statusText(status)}
      </p>
      <p role="status" className={styles.srOnly}>
        {announcement}
      </p>
      {rows.length === 0 ? (
        <p className={styles.empty}>{t.empty}</p>
      ) : (
        // Focusable named region: keyboard users can scroll the table sideways when it's wider than the screen.
        <div className={styles.scroll} tabIndex={0} role="region" aria-labelledby={captionId}>
          <table className={styles.table}>
            <caption id={captionId} className={styles.srOnly}>
              {t.caption}
            </caption>
            <thead>
              <tr>
                <th scope="col" className={styles.no}>{t.columns.no}</th>
                <th scope="col">{t.columns.description}</th>
                <th scope="col">{t.columns.calcType}</th>
                {showQuantity && (
                  <>
                    <th scope="col">{t.columns.quantity}</th>
                    <th scope="col">{t.columns.unit}</th>
                  </>
                )}
                <th scope="col">{t.columns.unitPrice}</th>
                <th scope="col" className={styles.total}>{t.columns.total}</th>
                <th scope="col">
                  <span className={styles.srOnly}>{t.columns.actions}</span>
                </th>
              </tr>
            </thead>
            <tbody onDragStart={onDragStart} onDragOver={onDragOver} onDrop={onDrop} onDragEnd={() => setDrag(null)}>
              {rows.map((row, index) => (
                <RowEditor
                  key={row.id}
                  row={row}
                  no={index + 1}
                  lineTotal={totals.lineTotals[index] ?? 0}
                  isFirst={index === 0}
                  isLast={index === rows.length - 1}
                  dispatch={apply}
                  onDuplicate={full ? undefined : () => apply({ type: 'duplicate', id: row.id, newId: newId() })}
                  showQuantity={showQuantity}
                  drop={dropMarker(index)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <button type="button" className={styles.addButton} disabled={full} onClick={() => apply({ type: 'add', id: newId() })}>
        + {t.addRow}
      </button>
      {full && <p className={styles.limitNote}>{validation.tooManyRows(MAX_ROWS)}</p>}

      <TotalsBlock totals={totals} taxRate={taxRate} />
    </section>
  );
}
