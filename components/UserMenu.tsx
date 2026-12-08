'use client';

import { CircleUser, Settings } from 'lucide-react';
import Link from 'next/link';
import { useId, useRef } from 'react';
import { useStrings } from '@/components/LangProvider';
import { LangSwitch } from '@/components/LangSwitch';
import { LogoutButton } from '@/components/LogoutButton';
import styles from '@/app/layout.module.css';

// Native popover (like RowMenu): Esc, click outside and returning focus come from the browser.
// A plain Tab-through list, not role="menu": that would need arrow-key navigation too.
export function UserMenu({ email }: { email: string | undefined }) {
  const { ui } = useStrings();
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  return (
    <>
      <button type="button" className={styles.accountButton} popoverTarget={id} aria-label={ui.auth.accountMenu}>
        <CircleUser size={26} aria-hidden />
      </button>
      <div ref={menu} id={id} popover="auto" className={styles.accountMenu}>
        {email && <p className={styles.accountEmail}>{email}</p>}
        {/* The layout stays mounted on client navigation, so close the menu by hand. */}
        <Link href="/settings" className={styles.menuItem} onClick={() => menu.current?.hidePopover()}>
          <Settings size={18} aria-hidden />
          {ui.settings.title}
        </Link>
        <LangSwitch className={styles.menuItem} />
        <LogoutButton />
      </div>
    </>
  );
}
