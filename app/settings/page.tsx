import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BackLink } from '@/components/BackLink';
import { getProfile } from '@/lib/queries';
import { getStrings } from '@/lib/lang';
import { createClient } from '@/lib/supabase/server';
import styles from '../projects/page.module.css';
import { SettingsForm } from './SettingsForm';

export async function generateMetadata(): Promise<Metadata> {
  const { ui } = await getStrings();
  return { title: `${ui.settings.title} · ${ui.appName}` };
}

export default async function SettingsPage() {
  const profile = await getProfile(await createClient());
  if (!profile) redirect('/login');
  const { ui } = await getStrings();

  return (
    <>
      <BackLink />
      <div className={styles.header}>
        <h1 className={styles.title}>{ui.settings.title}</h1>
      </div>
      <SettingsForm businessName={profile.business_name ?? ''} defaultTaxRate={profile.default_tax_rate} />
    </>
  );
}
