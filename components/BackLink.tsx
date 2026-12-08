import Link from 'next/link';
import { getStrings } from '@/lib/lang';
import styles from './BackLink.module.css';

/** "Tagasi" button at the top of the project and settings pages. */
export async function BackLink() {
  const { ui } = await getStrings();
  return (
    <Link href="/projects" className={styles.back}>
      {ui.backToProjects}
    </Link>
  );
}
