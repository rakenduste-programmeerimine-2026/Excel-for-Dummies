'use client';

import { useStrings } from '@/components/LangProvider';
import styles from './status.module.css';

export default function Loading() {
  const { ui } = useStrings();
  return (
    <p role="status" className={styles.text}>
      {ui.status.loading}
    </p>
  );
}
