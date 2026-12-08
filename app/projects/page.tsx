import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUserId } from '@/lib/actions/projects';
import { projectClients, searchProjects, toNumber } from '@/lib/queries';
import { getStrings } from '@/lib/lang';
import { createClient } from '@/lib/supabase/server';
import { ProjectDialog } from './ProjectDialog';
import { ProjectList } from './ProjectList';
import { ProjectSearch } from './ProjectSearch';
import { isDefault, readListOptions } from './listOptions';
import styles from './page.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { ui } = await getStrings();
  return { title: `${ui.projects.title} · ${ui.appName}` };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ProjectsPage({ searchParams }: Props) {
  const { ui } = await getStrings();
  const t = ui.projects;
  const params = await searchParams;
  const options = readListOptions(params);
  const page = Number(Array.isArray(params.page) ? params.page[0] : params.page) || 1;
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) redirect('/login');

  // RLS returns only this user's projects.
  const [list, clients, profile] = await Promise.all([
    searchProjects(supabase, options, page),
    projectClients(supabase),
    supabase.from('profiles').select('business_name, default_tax_rate').eq('id', userId).maybeSingle(),
  ]);
  if (profile.error) throw new Error(`Loading profile failed: ${profile.error.message}`);
  // 24 is the column default; a missing profile row makes createProject explain the problem.
  const defaultTaxRate = toNumber(profile.data?.default_tax_rate) ?? 24;

  return (
    <>
      <div className={styles.header}>
        <h1 className={styles.title}>{t.title}</h1>
        {/* With projects, "Uus projekt" sits in the search row instead. */}
        {list.total === 0 && isDefault(options) && <ProjectDialog defaultTaxRate={defaultTaxRate} />}
      </div>

      {!profile.data?.business_name?.trim() && (
        <p className={styles.notice}>
          {ui.settings.missingName} <Link href="/settings">{ui.settings.title} →</Link>
        </p>
      )}

      {list.total === 0 && isDefault(options) ? (
        <div className={styles.empty}>
          <p>{t.empty}</p>
          <p>{t.emptyHint}</p>
        </div>
      ) : (
        <>
          <ProjectSearch options={options} clients={clients}>
            <ProjectDialog defaultTaxRate={defaultTaxRate} />
          </ProjectSearch>
          <ProjectList options={options} {...list} />
        </>
      )}
    </>
  );
}
