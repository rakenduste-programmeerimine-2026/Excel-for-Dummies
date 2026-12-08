import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ProjectListItem } from '@/lib/queries';
import { getStrings } from '@/lib/lang';
import { isDefault, listHref, type ListOptions } from './listOptions';
import { pageItems } from './pageItems';
import { ProjectMenu } from './ProjectMenu';
import styles from './page.module.css';

type Props = {
  projects: ProjectListItem[];
  options: ListOptions;
  page: number;
  pageCount: number;
  total: number;
};


/** One page of projects (already searched and paginated on the server) with "Eelmine / Järgmine" links. */
export async function ProjectList({ projects, options, page, pageCount, total }: Props) {
  const t = (await getStrings()).ui.projects;
  return (
    <>
      {/* Tells screen reader users the list changed while they type. */}
      <p role="status" className={styles.srOnly}>
        {isDefault(options) ? '' : t.resultCount(total)}
      </p>

      {projects.length === 0 ? (
        <p className={styles.empty}>
          {t.noResults} <Link href="/projects">{t.clearFilters}</Link>
        </p>
      ) : (
        // role="list": Safari drops list semantics from a styled <ul> (flex, no bullets).
        <ul className={styles.list} role="list">
          {projects.map((project) => {
            const details = [project.client, project.address].filter(Boolean).join(' · ');
            return (
              <li key={project.id} className={styles.card}>
                <Link href={`/projects/${project.id}`} className={styles.cardLink}>
                  <span className={styles.cardName}>{project.name}</span>
                  {details && <span className={styles.cardDetails}>{details}</span>}
                </Link>
                <ProjectMenu project={project} />
              </li>
            );
          })}
        </ul>
      )}

      {pageCount > 1 && (
        <nav className={styles.pagination} aria-label={t.pagination}>
          {/* At the first / last page the button stays in place, greyed out, so the layout doesn't jump. */}
          {page > 1 ? (
            <Link href={listHref(options, page - 1)} className={`${styles.pageButton} ${styles.previous}`}>
              <ChevronLeft size={18} aria-hidden />
              {t.previousPage}
            </Link>
          ) : (
            <span className={`${styles.pageButton} ${styles.previous}`} aria-disabled="true">
              <ChevronLeft size={18} aria-hidden />
              {t.previousPage}
            </span>
          )}
          <ol className={styles.pageNumbers}>
            {pageItems(page, pageCount).map((item, i) =>
              item === '…' ? (
                <li key={`gap-${i}`} className={styles.pageGap} aria-hidden="true">
                  …
                </li>
              ) : (
                <li key={item}>
                  <Link
                    href={listHref(options, item)}
                    className={styles.pageNumber}
                    aria-label={t.pageLabel(item)}
                    aria-current={item === page ? 'page' : undefined}
                  >
                    {item}
                  </Link>
                </li>
              ),
            )}
          </ol>
          {page < pageCount ? (
            <Link href={listHref(options, page + 1)} className={`${styles.pageButton} ${styles.next}`}>
              {t.nextPage}
              <ChevronRight size={18} aria-hidden />
            </Link>
          ) : (
            <span className={`${styles.pageButton} ${styles.next}`} aria-disabled="true">
              {t.nextPage}
              <ChevronRight size={18} aria-hidden />
            </span>
          )}
        </nav>
      )}
    </>
  );
}
