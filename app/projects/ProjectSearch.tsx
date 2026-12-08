'use client';

import { Search, SlidersHorizontal } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useStrings } from '@/components/LangProvider';
import { DEFAULT_OPTIONS, listHref, SORTS, type ListOptions } from './listOptions';
import styles from './page.module.css';

type Props = { options: ListOptions; clients: string[]; children?: ReactNode }; // children: buttons after "Filtreeri" ("Uus projekt")

/**
 * Search box, plus a "Filtreeri" dropdown with sort and client. Every change goes into the URL
 * straight away (typing after a short pause) and the server searches, sorts, filters and
 * paginates. Any change starts again from page 1.
 */
export function ProjectSearch({ options, clients, children }: Props) {
  const t = useStrings().ui.projects;
  const router = useRouter();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const apply = (change: Partial<ListOptions>) =>
    router.replace(listHref({ ...options, ...change }), { scroll: false });

  // The field follows the URL when it changes from outside (back button), but a search
  // the user is still typing isn't overwritten by the URL of the text they typed a moment ago.
  const href = listHref(options);
  const [q, setQ] = useState(options.q);
  const [appliedQ, setAppliedQ] = useState(options.q);
  const [seenHref, setSeenHref] = useState(href);
  if (href !== seenHref) {
    setSeenHref(href);
    if (options.q !== appliedQ) {
      setQ(options.q);
      setAppliedQ(options.q);
    }
  }

  function search(text: string) {
    setQ(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setAppliedQ(text.trim());
      apply({ q: text.trim() });
    }, 300);
  }

  // Clears sort and client only; the search text stays.
  function clearFilters() {
    apply({ sort: DEFAULT_OPTIONS.sort, client: DEFAULT_OPTIONS.client });
    panel.current?.hidePopover();
  }

  const active = Number(options.sort !== DEFAULT_OPTIONS.sort) + Number(options.client !== DEFAULT_OPTIONS.client);

  // A client saved before the list loaded (or with other spacing) still shows as selected.
  const clientOptions = options.client && !clients.includes(options.client) ? [options.client, ...clients] : clients;

  return (
    <search className={styles.filters}>
      <div className={styles.searchField}>
        <label htmlFor={`${id}-q`} className={styles.srOnly}>
          {t.search}
        </label>
        <Search size={20} className={styles.searchIcon} aria-hidden />
        <input
          id={`${id}-q`}
          type="search"
          className={`${styles.input} ${styles.searchInput}`}
          value={q}
          placeholder={t.searchPlaceholder}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(e) => search(e.target.value)}
        />
      </div>

      <button type="button" className={styles.filterButton} popoverTarget={`${id}-panel`}>
        <SlidersHorizontal size={18} aria-hidden />
        {t.filter}
        {active > 0 && (
          <>
            <span className={styles.badge} aria-hidden="true">
              {active}
            </span>
            <span className={styles.srOnly}>, {t.activeFilters(active)}</span>
          </>
        )}
      </button>

      {/* Native popover: Esc and click outside close it. It stays open while the selects change. */}
      <div ref={panel} id={`${id}-panel`} popover="auto" className={styles.filterPanel}>
        <div className={styles.filter}>
          <label htmlFor={`${id}-sort`}>{t.sort}</label>
          <select id={`${id}-sort`} className={styles.input} value={options.sort} onChange={(e) => apply({ sort: e.target.value as ListOptions['sort'] })}>
            {SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {t.sorts[sort]}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.filter}>
          <label htmlFor={`${id}-client`}>{t.clientFilter}</label>
          <select id={`${id}-client`} className={styles.input} value={options.client} onChange={(e) => apply({ client: e.target.value })}>
            <option value="">{t.allClients}</option>
            {clientOptions.map((client) => (
              <option key={client} value={client}>
                {client}
              </option>
            ))}
          </select>
        </div>

        {active > 0 && (
          <button type="button" className={styles.primary} onClick={clearFilters}>
            {t.clearFilters}
          </button>
        )}
      </div>

      {children}
    </search>
  );
}
