'use client';

import { ArrowDown, ArrowUp, Copy, Trash2 } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState, type Dispatch } from 'react';
import { flushSync } from 'react-dom';
import { ActionMenu } from '@/components/ActionMenu';
import type { CalcType } from '@/lib/calc';
import { formatEur, parseDate, parseDecimal } from '@/lib/format';
import { useStrings } from '@/components/LangProvider';
import type { RowsAction } from './rowsReducer';
import { DECIMALS, withoutColumn, type EditorColumn, type EditorRow } from './types';
import styles from './TableEditor.module.css';

/** Field name shown above an input in the phone card layout (where there are no column headers).
 * Hidden from screen readers: each input already has a full name like "Kogus, rida 2". */
const CardLabel = ({ children }: { children: string }) => (
  <span className={styles.cardLabel} aria-hidden="true">
    {children}
  </span>
);
const calcTypes: CalcType[] = ['fixed', 'qty_price', 'percent'];

type Props = {
  row: EditorRow;
  /** The user's own text columns, shown between Kirjeldus and Arvutus. */
  columns: EditorColumn[];
  no: number;
  lineTotal: number;
  isFirst: boolean;
  isLast: boolean;
  dispatch: Dispatch<RowsAction>;
  onDuplicate?: () => void; // missing when the project is full
  /** False when no row is "Kogus × hind": the Kogus and Ühik columns are hidden. */
  showQuantity: boolean;
  /** Where the dragged row would land, shown as a line on this row. */
  drop?: 'above' | 'below';
};

export function RowEditor({ row, columns, no, lineTotal, isFirst, isLast, dispatch, onDuplicate, showQuantity, drop }: Props) {
  const t = useStrings().ui.table;
  const label = (field: string) => `${field}, ${t.rowLabel(no)}`;
  const update = (patch: Partial<Omit<EditorRow, 'id'>>) => dispatch({ type: 'update', id: row.id, patch });

  // Moves keep keyboard focus: moving the row can move its DOM node (which drops focus). The phone ↑/↓
  // buttons hand focus to the other one when they become disabled; the ⋯ menu moves focus back to ⋯.
  const tr = useRef<HTMLTableRowElement>(null);
  const upButton = useRef<HTMLButtonElement>(null);
  const downButton = useRef<HTMLButtonElement>(null);
  const refocus = useRef<'up' | 'down' | 'menu' | null>(null);
  useLayoutEffect(() => {
    const target = refocus.current;
    if (!target) return;
    refocus.current = null;
    if (target === 'menu') return tr.current?.querySelector<HTMLElement>('[popovertarget]')?.focus(); // the ⋯ trigger comes first
    const goUp = target === 'up' ? !isFirst : isLast;
    (goUp ? upButton : downButton).current?.focus();
  });
  const move = (direction: 'up' | 'down', from: 'button' | 'menu') => {
    refocus.current = from === 'menu' ? 'menu' : direction;
    dispatch({ type: 'move', id: row.id, to: direction === 'up' ? no - 2 : no });
  };

  const unitPriceField = (
    <>
      <CardLabel>{t.columns.unitPrice}</CardLabel>
      <NumberField
        value={row.unit_price}
        decimals={DECIMALS.unit_price}
        label={label(t.columns.unitPrice)}
        placeholder="0,00"
        onChange={(unit_price) => update({ unit_price })}
      />
    </>
  );

  return (
    <tr
      ref={tr}
      className={`${styles.row} ${drop === 'above' ? styles.dropAbove : drop === 'below' ? styles.dropBelow : ''}`}
      data-row-id={row.id}
    >
      <td className={styles.no}>
        {/* Drag and drop is mouse only; keyboard and touch users move rows from the ⋯ menu or the phone ↑/↓ buttons. TableEditor handles the events. */}
        <span className={styles.dragHandle} draggable data-drag-handle title={t.dragHandle} aria-hidden="true">
          ⠿
        </span>
        {no}
      </td>
      <td className={styles.cellDate}>
        <CardLabel>{t.columns.date}</CardLabel>
        <DateField value={row.date} label={label(t.columns.date)} onChange={(date) => update({ date })} />
      </td>
      <td className={styles.cellDescription}>
        <input
          className={`${styles.input} ${styles.description}`}
          value={row.description}
          placeholder={t.descriptionPlaceholder}
          onChange={(e) => update({ description: e.target.value })}
          aria-label={label(t.columns.description)}
        />
      </td>
      {columns.map((column) => (
        <td key={column.id} className={styles.cellExtra}>
          <CardLabel>{column.name}</CardLabel>
          <input
            className={`${styles.input} ${styles.extraInput}`}
            value={row.extra[column.id] ?? ''}
            maxLength={500}
            onChange={(e) => {
              // The whole extra text of the row is saved at once; an emptied cell is removed.
              const others = withoutColumn(row.extra, column.id);
              update({ extra: e.target.value === '' ? others : { ...others, [column.id]: e.target.value } });
            }}
            aria-label={label(column.name)}
          />
        </td>
      ))}
      <td>
        <CardLabel>{t.columns.calcType}</CardLabel>
        <select
          className={`${styles.input} ${styles.calcType}`}
          value={row.calc_type}
          onChange={(e) => update({ calc_type: e.target.value as CalcType })}
          aria-label={label(t.columns.calcType)}
        >
          {calcTypes.map((type) => (
            <option key={type} value={type}>
              {t.calcTypes[type]}
            </option>
          ))}
        </select>
      </td>

      {/* Only the inputs this calc type uses; the others are hidden, not disabled. */}
      {row.calc_type === 'qty_price' && (
        <>
          <td className={styles.cellQuantity}>
            <CardLabel>{t.columns.quantity}</CardLabel>
            <NumberField
              value={row.quantity}
              decimals={DECIMALS.quantity}
              label={label(t.columns.quantity)}
              placeholder="0"
              onChange={(quantity) => update({ quantity })}
            />
          </td>
          <td className={styles.cellUnit}>
            <CardLabel>{t.columns.unit}</CardLabel>
            <UnitField value={row.unit} label={label(t.columns.unit)} onChange={(unit) => update({ unit })} />
          </td>
          <td>{unitPriceField}</td>
        </>
      )}
      {row.calc_type === 'fixed' && (
        <>
          {showQuantity && <td colSpan={2} className={styles.cellSpacer} />}
          <td>{unitPriceField}</td>
        </>
      )}
      {row.calc_type === 'percent' && (
        <td colSpan={showQuantity ? 3 : 1}>
          <CardLabel>{t.columns.percent}</CardLabel>
          <div className={styles.percent}>
            <NumberField
              value={row.percent}
              decimals={DECIMALS.percent}
              label={label(t.columns.percent)}
              placeholder="0"
              onChange={(percent) => update({ percent })}
            />
            <span className={styles.percentSuffix}>{t.percentSuffix}</span>
          </div>
        </td>
      )}

      <td className={`${styles.total} ${lineTotal < 0 ? styles.negative : ''}`}>{formatEur(lineTotal)}</td>
      <td className={styles.cellActions}>
        <div className={styles.actions}>
          {/* ↑/↓ buttons only show in the phone card layout; on desktop they're in the ⋯ menu. */}
          <button
            type="button"
            className={`${styles.iconButton} ${styles.moveButton}`}
            ref={upButton}
            disabled={isFirst}
            onClick={() => move('up', 'button')}
            aria-label={label(t.moveUp)}
          >
            ↑
          </button>
          <button
            type="button"
            className={`${styles.iconButton} ${styles.moveButton}`}
            ref={downButton}
            disabled={isLast}
            onClick={() => move('down', 'button')}
            aria-label={label(t.moveDown)}
          >
            ↓
          </button>
          <ActionMenu
            label={label(t.moreActions)}
            items={[
              { label: t.moveUp, icon: ArrowUp, onSelect: isFirst ? undefined : () => move('up', 'menu') },
              { label: t.moveDown, icon: ArrowDown, onSelect: isLast ? undefined : () => move('down', 'menu') },
              { label: t.duplicate, icon: Copy, onSelect: onDuplicate },
              { label: t.delete, icon: Trash2, danger: true, onSelect: () => dispatch({ type: 'delete', id: row.id }) },
            ]}
          />
        </div>
      </td>
    </tr>
  );
}

type NumberFieldProps = {
  value: string;
  decimals: number;
  label: string;
  placeholder: string;
  onChange: (value: string) => void;
};

// Text input, not type="number": number inputs reject "12,50" in some browsers and locales.
function NumberField({ value, decimals, label, placeholder, onChange }: NumberFieldProps) {
  const t = useStrings().ui.table;
  const errorId = useId();
  const invalid = parseDecimal(value, decimals) === 'invalid';
  return (
    <div className={styles.field}>
      <input
        type="text"
        inputMode="decimal"
        className={`${styles.input} ${styles.number}`}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
      />
      {invalid && (
        <p id={errorId} className={styles.error}>
          {t.invalidNumber(decimals)}
        </p>
      )}
    </div>
  );
}

type DateFieldProps = {
  value: string;
  label: string;
  onChange: (value: string) => void;
};

// Text input, not type="date": the date picker shows the browser's own format (e.g. 12/09/2026 in an
// English browser), while the app and the export use dd.mm.yyyy everywhere.
function DateField({ value, label, onChange }: DateFieldProps) {
  const t = useStrings().ui.table;
  const errorId = useId();
  const invalid = parseDate(value) === 'invalid';
  return (
    <div className={styles.field}>
      <input
        type="text"
        inputMode="decimal" // a keypad with digits and a separator on phones
        className={`${styles.input} ${styles.date}`}
        value={value}
        placeholder={t.datePlaceholder}
        maxLength={10}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
      />
      {invalid && (
        <p id={errorId} className={styles.error}>
          {t.invalidDate}
        </p>
      )}
    </div>
  );
}

type UnitFieldProps = {
  value: string;
  label: string;
  onChange: (value: string) => void;
};

const OTHER = '__other__';

/** Unit dropdown with a "Muu…" option that reveals a text input for units not on the list. */
function UnitField({ value, label, onChange }: UnitFieldProps) {
  const t = useStrings().ui.table;
  const customInput = useRef<HTMLInputElement>(null);
  // A saved unit that isn't on the list opens in "Muu…" mode, so nothing is lost.
  const [custom, setCustom] = useState(value !== '' && !t.units.includes(value));

  function pick(selected: string) {
    if (selected !== OTHER) {
      setCustom(false);
      onChange(selected);
      return;
    }
    flushSync(() => setCustom(true)); // render the text input before focusing it
    onChange('');
    customInput.current?.focus();
  }

  return (
    <div className={styles.field}>
      <select className={`${styles.input} ${styles.unit}`} value={custom ? OTHER : value} onChange={(e) => pick(e.target.value)} aria-label={label}>
        <option value="">{t.unitNone}</option>
        {t.units.map((unit) => (
          <option key={unit} value={unit}>
            {unit}
          </option>
        ))}
        <option value={OTHER}>{t.unitOther}</option>
      </select>
      {custom && (
        <input
          ref={customInput}
          className={`${styles.input} ${styles.unit}`}
          value={value}
          maxLength={30}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label}, ${t.unitCustom}`}
        />
      )}
    </div>
  );
}
