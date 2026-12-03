import Link from 'next/link';
import type { ProjectListItem } from '@/lib/queries';
import { ui } from '@/lib/strings.et';
import { DeleteProjectButton } from './DeleteProjectButton';
import { pageItems } from './pageItems';
import styles from './page.module.css';

const t = ui.projects;

type Props = {
  projects: ProjectListItem[];
  query: string;
  page: number;
  pageCount: number;
  total: number;
};

const pageHref = (query: string, page: number) => {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (page > 1) params.set('page', String(page));
  const search = params.toString();
  return search ? `/projects?${search}` : '/projects';
};

/** One page of projects (already searched and paginated on the server) with "Eelmine / Järgmine" links. */
export function ProjectList({ projects, query, page, pageCount, total }: Props) {
  return (
    <>
      {/* Tells screen reader users the list changed while they type. */}
      <p role="status" className={styles.srOnly}>
        {query ? t.resultCount(total) : ''}
      </p>

      {projects.length === 0 ? (
        <p className={styles.empty}>{t.noResults}</p>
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
                <DeleteProjectButton id={project.id} name={project.name} />
              </li>
            );
          })}
        </ul>
      )}

      {pageCount > 1 && (
        <nav className={styles.pagination} aria-label={t.pagination}>
          {/* At the first / last page the button stays in place, greyed out, so the layout doesn't jump. */}
          {page > 1 ? (
            <Link href={pageHref(query, page - 1)} className={`${styles.pageButton} ${styles.previous}`}>
              {t.previousPage}
            </Link>
          ) : (
            <span className={`${styles.pageButton} ${styles.previous}`} aria-disabled="true">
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
                    href={pageHref(query, item)}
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
            <Link href={pageHref(query, page + 1)} className={`${styles.pageButton} ${styles.next}`}>
              {t.nextPage}
            </Link>
          ) : (
            <span className={`${styles.pageButton} ${styles.next}`} aria-disabled="true">
              {t.nextPage}
            </span>
          )}
        </nav>
      )}
    </>
  );
}
