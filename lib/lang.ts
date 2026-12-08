import 'server-only';
import { cookies } from 'next/headers';
import { LANG_COOKIE, parseLang, strings, type Lang } from './strings';

/** The user's UI language from the `lang` cookie. */
export async function getLang(): Promise<Lang> {
  try {
    return parseLang((await cookies()).get(LANG_COOKIE)?.value);
  } catch {
    return 'et'; // cookies() throws outside a request (unit tests); those get the default
  }
}

export const getStrings = async () => strings[await getLang()];
