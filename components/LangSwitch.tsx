'use client';

import { Languages } from 'lucide-react';
import { useTransition } from 'react';
import { setLang } from '@/app/actions';
import { useLang, useStrings } from './LangProvider';

/** "English" / "Eesti": switches to the other language, named in that language. */
export function LangSwitch({ className }: { className?: string }) {
  const other = useLang() === 'et' ? 'en' : 'et';
  const { ui } = useStrings();
  const [pending, startTransition] = useTransition();
  return (
    // lang: screen readers pronounce the other language's name in that language.
    <button type="button" lang={other} className={className} disabled={pending} onClick={() => startTransition(() => setLang(other))}>
      <Languages size={18} aria-hidden />
      {ui.switchLanguage}
    </button>
  );
}
