'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { strings, type Lang } from '@/lib/strings';

// Only the language code crosses from the server: the dictionaries contain functions, which can't.
const LangContext = createContext<Lang>('et');

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext value={lang}>{children}</LangContext>;
}

export const useLang = () => useContext(LangContext);
export const useStrings = () => strings[useLang()];
