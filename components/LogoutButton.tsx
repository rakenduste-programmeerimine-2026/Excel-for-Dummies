'use client';

import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { signOut } from '@/app/(auth)/actions';
import { useStrings } from '@/components/LangProvider';
import styles from '@/app/layout.module.css';

function SubmitButton() {
  const { ui } = useStrings();
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={styles.menuItem} disabled={pending}>
      <LogOut size={18} aria-hidden />
      {pending ? ui.auth.pending : ui.auth.logout}
    </button>
  );
}

export function LogoutButton() {
  const { ui } = useStrings();
  const router = useRouter();
  const [error, setError] = useState('');

  async function logout() {
    setError('');
    try {
      const result = await signOut();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push('/login');
      router.refresh(); // re-render the layout so the button disappears
    } catch {
      setError(ui.auth.errors.network);
    }
  }

  return (
    <form action={logout}>
      <SubmitButton />
      <p role="alert" className={styles.logoutError}>
        {error}
      </p>
    </form>
  );
}
