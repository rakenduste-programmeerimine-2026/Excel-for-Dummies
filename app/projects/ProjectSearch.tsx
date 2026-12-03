'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { ui } from '@/lib/strings.et';
import styles from './page.module.css';

const t = ui.projects;

/** Search box: puts the text in the URL (?q=…) after a short pause; the server filters and paginates. */
export function ProjectSearch({ query }: { query: string }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function search(text: string) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const q = text.trim();
      // A new search always starts from page 1.
      router.replace(q ? `/projects?q=${encodeURIComponent(q)}` : '/projects', { scroll: false });
    }, 300);
  }

  return (
    <search>
      <label htmlFor="project-search" className={styles.srOnly}>
        {t.search}
      </label>
      <input
        id="project-search"
        type="search"
        className={`${styles.input} ${styles.search}`}
        defaultValue={query}
        placeholder={t.searchPlaceholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        onChange={(e) => search(e.target.value)}
      />
    </search>
  );
}
