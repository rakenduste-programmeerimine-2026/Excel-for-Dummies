import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUserId } from '@/lib/actions/projects';
import { searchProjects, toNumber } from '@/lib/queries';
import { ui } from '@/lib/strings.et';
import { createClient } from '@/lib/supabase/server';
import { ProjectDialog } from './ProjectDialog';
import { ProjectList } from './ProjectList';
import { ProjectSearch } from './ProjectSearch';
import styles from './page.module.css';

export const metadata: Metadata = { title: `${ui.projects.title} · ${ui.appName}` };

const t = ui.projects;

type Props = { searchParams: Promise<{ q?: string | string[]; page?: string | string[] }> };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

export default async function ProjectsPage({ searchParams }: Props) {
  const params = await searchParams;
  const query = first(params.q).trim().slice(0, 200);
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) redirect('/login');

  // RLS returns only this user's projects.
  const [list, profile] = await Promise.all([
    searchProjects(supabase, query, Number(first(params.page)) || 1),
    supabase.from('profiles').select('business_name, default_tax_rate').eq('id', userId).maybeSingle(),
  ]);
  if (profile.error) throw new Error(`Loading profile failed: ${profile.error.message}`);
  // 24 is the column default; a missing profile row makes createProject explain the problem.
  const defaultTaxRate = toNumber(profile.data?.default_tax_rate) ?? 24;

  return (
    <>
      <div className={styles.header}>
        <h1 className={styles.title}>{t.title}</h1>
        <ProjectDialog defaultTaxRate={defaultTaxRate} />
      </div>

      {!profile.data?.business_name?.trim() && (
        <p className={styles.notice}>
          {ui.settings.missingName} <Link href="/settings">{ui.settings.title} →</Link>
        </p>
      )}

      {list.total === 0 && !query ? (
        <div className={styles.empty}>
          <p>{t.empty}</p>
          <p>{t.emptyHint}</p>
        </div>
      ) : (
        <>
          <ProjectSearch query={query} />
          <ProjectList query={query} {...list} />
        </>
      )}
    </>
  );
}
