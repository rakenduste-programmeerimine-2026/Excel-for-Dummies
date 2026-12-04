'use client';

import { Copy, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { ui } from '@/lib/strings.et';
import styles from './TableEditor.module.css';

type Props = {
  label: string;
  onDuplicate?: () => void; // missing = disabled (the project has the maximum number of rows)
  onDelete: () => void;
};

// Native popover: Esc, click outside and focus handling come from the browser.
export function RowMenu({ label, onDuplicate, onDelete }: Props) {
  const id = useId();
  return (
    <>
      <button type="button" className={styles.iconButton} popoverTarget={id} aria-label={label}>
        ⋯
      </button>
      <div id={id} popover="auto" className={styles.menu}>
        <button
          type="button"
          className={styles.menuItem}
          popoverTarget={id}
          popoverTargetAction="hide"
          disabled={!onDuplicate}
          onClick={onDuplicate}
        >
          <Copy size={18} aria-hidden />
          {ui.table.duplicate}
        </button>
        <button
          type="button"
          className={`${styles.menuItem} ${styles.danger}`}
          popoverTarget={id}
          popoverTargetAction="hide"
          onClick={onDelete}
        >
          <Trash2 size={18} aria-hidden />
          {ui.table.delete}
        </button>
      </div>
    </>
  );
}
