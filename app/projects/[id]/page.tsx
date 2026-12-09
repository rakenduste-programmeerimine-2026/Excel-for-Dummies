import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { ProjectMenu } from '@/app/projects/ProjectMenu';
import { TableEditor } from '@/components/table/TableEditor';
import { toEditorRow } from '@/components/table/rowsReducer';
import { currentUserId } from '@/lib/actions/projects';
import { getProjectForEditor } from '@/lib/queries';
import { getStrings } from '@/lib/lang';
import { createClient } from '@/lib/supabase/server';
// shortcut: out of alphabetical order to avoid a merge conflict with fe/57; sort after both merge
import { BackLink } from '@/components/BackLink';
import styles from './page.module.css';

type Params = { params: Promise<{ id: string }> };

// cache(): the page and its <title> share one load per request.
// Runs as the signed-in user, so RLS returns null for someone else's project.
const loadProject = cache(async (id: string) => {
  const data = await getProjectForEditor(await createClient(), id); // null for a malformed or hidden id
  if (!data) return null;
  return {
    name: data.project.name,
    client: data.project.client,
    address: data.project.address,
    taxRate: data.project.tax_rate,
    columns: data.columns.map(({ id: columnId, name }) => ({ id: columnId, name })),
    rows: data.rows.map(toEditorRow),
  };
});

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const project = await loadProject((await params).id);
  const { ui } = await getStrings();
  return { title: `${project?.name ?? ui.project.fallbackTitle} · ${ui.appName}` };
}

export default async function ProjectPage({ params }: Params) {
  const { id } = await params;
  if (!(await currentUserId(await createClient()))) redirect('/login');
  const project = await loadProject(id);
  if (!project) notFound();
  const { ui } = await getStrings();
  const details = [project.client, project.address].filter(Boolean).join(' · ');

  return (
    <>
      <BackLink />
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>{project.name}</h1>
          {details && <p className={styles.details}>{details}</p>}
        </div>
        <div className={styles.buttons}>
          {/* Plain <a>, not <Link>: it's a file download, not a page. Endpoint is the export contract (#7). */}
          <a href={`/api/projects/${encodeURIComponent(id)}/export`} className={styles.download} download>
            {ui.project.downloadExcel}
          </a>
          <ProjectMenu
            project={{ id, name: project.name, client: project.client, address: project.address, tax_rate: project.taxRate }}
            onProjectPage
          />
        </div>
      </div>
      <TableEditor projectId={id} initialRows={project.rows} initialColumns={project.columns} taxRate={project.taxRate} />
    </>
  );
}
