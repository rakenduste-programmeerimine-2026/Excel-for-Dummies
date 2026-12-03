'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef } from 'react';
import { ui } from '@/lib/strings.et';
import { isDefault, listHref, SORTS, type ListOptions } from './listOptions';
import styles from './page.module.css';

const t = ui.projects;

type Props = { options: ListOptions; clients: string[] };

/**
 * Search box, sort and filters. Every change goes into the URL straight away (typing after a short
 * pause) and the server searches, sorts, filters and paginates. Any change starts again from page 1.
 */
export function ProjectSearch({ options, clients }: Props) {
  const router = useRouter();
  const id = useId();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const apply = (change: Partial<ListOptions>) =>
    router.replace(listHref({ ...options, ...change }), { scroll: false });

  function search(text: string) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply({ q: text.trim() }), 300);
  }

  // A client saved before the list loaded (or with other spacing) still shows as selected.
  const clientOptions = options.client && !clients.includes(options.client) ? [options.client, ...clients] : clients;

  return (
    <search className={styles.filters}>
      <div className={styles.searchField}>
        <label htmlFor={`${id}-q`} className={styles.srOnly}>
          {t.search}
        </label>
        <input
          id={`${id}-q`}
          type="search"
          className={styles.input}
          defaultValue={options.q}
          placeholder={t.searchPlaceholder}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(e) => search(e.target.value)}
        />
      </div>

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

      <div className={styles.filter}>
        <label htmlFor={`${id}-from`}>{t.createdFrom}</label>
        <input id={`${id}-from`} type="date" className={styles.input} value={options.from} max={options.to || undefined} onChange={(e) => apply({ from: e.target.value })} />
      </div>

      <div className={styles.filter}>
        <label htmlFor={`${id}-to`}>{t.createdTo}</label>
        <input id={`${id}-to`} type="date" className={styles.input} value={options.to} min={options.from || undefined} onChange={(e) => apply({ to: e.target.value })} />
      </div>

      {!isDefault(options) && (
        <Link href="/projects" className={styles.clearFilters}>
          {t.clearFilters}
        </Link>
      )}
    </search>
  );
}
