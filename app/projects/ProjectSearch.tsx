'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { ui, validation } from '@/lib/strings.et';
import { etDateProblem, formatEtDate, isDefault, listHref, parseEtDate, SORTS, type ListOptions } from './listOptions';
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

  // The fields follow the URL when it changes from outside (Tühjenda, back button), but a search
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
          value={q}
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

      <DateFilter label={t.createdFrom} value={options.from} resetKey={href} onApply={(from) => apply({ from })} />
      <DateFilter label={t.createdTo} value={options.to} resetKey={href} onApply={(to) => apply({ to })} />

      {!isDefault(options) && (
        <Link href="/projects" className={styles.clearFilters}>
          {t.clearFilters}
        </Link>
      )}
    </search>
  );
}

type DateFilterProps = { label: string; value: string; resetKey: string; onApply: (iso: string) => void };

/**
 * A pp.kk.aaaa text field (not type="date", whose format follows the browser's language and can
 * show mm/dd/yyyy). `value` is yyyy-mm-dd from the URL. A complete, valid date applies at once and
 * an emptied field removes the filter; anything else shows an error once the user leaves the field.
 */
function DateFilter({ label, value, resetKey, onApply }: DateFilterProps) {
  const id = useId();
  const [text, setText] = useState(formatEtDate(value));
  const [problem, setProblem] = useState<'format' | 'missing' | null>(null);
  // Whenever the URL changes (Tühjenda, another filter, or this field's own date) the field shows
  // the URL's value: a normalised date ("5.3.2026" → "05.03.2026"), or empty, dropping invalid text.
  const [seenKey, setSeenKey] = useState(resetKey);
  if (resetKey !== seenKey) {
    setSeenKey(resetKey);
    setText(formatEtDate(value));
    setProblem(null);
  }

  function change(next: string) {
    setText(next);
    const iso = parseEtDate(next);
    if (next.trim() === '' || iso) {
      setProblem(null);
      if (iso !== value) onApply(iso);
    }
  }

  return (
    <div className={styles.filter}>
      <label htmlFor={id}>
        {label} <span className={styles.hint}>{t.dateFormat}</span>
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        className={styles.input}
        value={text}
        autoComplete="off"
        aria-invalid={problem !== null}
        aria-describedby={problem ? `${id}-error` : undefined}
        onChange={(e) => change(e.target.value)}
        onBlur={() => setProblem(etDateProblem(text))}
      />
      {problem && (
        <p id={`${id}-error`} className={styles.error}>
          {problem === 'missing' ? validation.noSuchDate : validation.invalidDate}
        </p>
      )}
    </div>
  );
}
