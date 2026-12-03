import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LogoutButton } from '@/components/LogoutButton';
import { ui } from '@/lib/strings.et';
import { createClient } from '@/lib/supabase/server';
import './globals.css';
import styles from './layout.module.css';

export const metadata: Metadata = {
  title: ui.appName,
  description: ui.appDescription,
};

// <meta name="color-scheme" content="light dark">: the browser paints the right background before the CSS loads.
export const viewport: Viewport = { colorScheme: 'light dark' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <html lang="et">
      <body>
        <header className={styles.header}>
          <div className={styles.headerInner}>
            <Link href="/projects" className={styles.logo}>
              {ui.appName}
            </Link>
            {user && (
              <nav className={styles.nav}>
                <Link href="/settings" className={styles.navLink}>
                  {ui.settings.title}
                </Link>
                <LogoutButton />
              </nav>
            )}
          </div>
        </header>
        <main className={styles.main}>{children}</main>
      </body>
    </html>
  );
}
