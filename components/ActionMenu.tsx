'use client';

import { Ellipsis, type LucideIcon } from 'lucide-react';
import { useId } from 'react';
import styles from './ActionMenu.module.css';

export type ActionMenuItem = {
  label: string;
  icon: LucideIcon;
  onSelect?: () => void; // missing = disabled
  danger?: boolean;
};

/**
 * The ⋯ button with a dropdown of actions, used for table rows and projects.
 * Native popover: Esc, click outside and focus handling come from the browser. A plain list of
 * buttons you Tab through, not role="menu", which would also need arrow-key navigation.
 */
export function ActionMenu({ label, items }: { label: string; items: ActionMenuItem[] }) {
  const id = useId();
  return (
    <>
      <button type="button" className={styles.trigger} popoverTarget={id} aria-label={label}>
        <Ellipsis size={20} aria-hidden />
      </button>
      <div id={id} popover="auto" className={styles.menu}>
        {items.map(({ label, icon: Icon, onSelect, danger }) => (
          <button
            key={label}
            type="button"
            className={`${styles.item} ${danger ? styles.danger : ''}`}
            popoverTarget={id}
            popoverTargetAction="hide"
            disabled={!onSelect}
            onClick={onSelect}
          >
            <Icon size={18} aria-hidden />
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
