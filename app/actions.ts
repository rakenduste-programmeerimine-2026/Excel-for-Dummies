'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { LANG_COOKIE, parseLang, type Lang } from '@/lib/strings';

/** Saves the UI language for this browser and re-renders every page in it. */
export async function setLang(lang: Lang): Promise<void> {
  (await cookies()).set(LANG_COOKIE, parseLang(lang), { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', path: '/' });
  revalidatePath('/', 'layout');
}
