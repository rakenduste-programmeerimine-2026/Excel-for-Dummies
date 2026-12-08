import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LangProvider } from '@/components/LangProvider';
import { LangSwitch } from '@/components/LangSwitch';
import { UserMenu } from '@/components/UserMenu';
import { getLang, getStrings } from '@/lib/lang';
import { strings } from '@/lib/strings';
import { createClient } from '@/lib/supabase/server';
import './globals.css';
import styles from './layout.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { ui } = await getStrings();
  return { title: ui.appName, description: ui.appDescription };
}

// <meta name="color-scheme" content="light dark">: the browser paints the right background before the CSS loads.
export const viewport: Viewport = { colorScheme: 'light dark' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const lang = await getLang();
  const { ui } = strings[lang];

  return (
    // lang follows the UI language, so screen readers and browser translation read the page right.
    <html lang={lang}>
      <body>
        <LangProvider lang={lang}>
          <header className={styles.header}>
            <div className={styles.headerInner}>
              <Link href="/projects" className={styles.logo}>
                {ui.appName}
              </Link>
              {/* Signed in, the switch is in the account menu. */}
              {user ? <UserMenu email={user.email} /> : <LangSwitch className={styles.langSwitch} />}
            </div>
          </header>
          <main className={styles.main}>{children}</main>
        </LangProvider>
      </body>
    </html>
  );
}
