import type { Metadata } from 'next';
import Link from 'next/link';
import { getStrings } from '@/lib/lang';
import styles from './status.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { ui } = await getStrings();
  return { title: `${ui.status.notFoundTitle} · ${ui.appName}` };
}

export default async function NotFound() {
  const { ui } = await getStrings();
  return (
    <div className={styles.status}>
      <h1 className={styles.title}>{ui.status.notFoundTitle}</h1>
      <p className={styles.text}>{ui.status.notFoundText}</p>
      <Link href="/projects" className={styles.link}>
        {ui.status.backToProjects}
      </Link>
    </div>
  );
}
