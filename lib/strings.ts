// The UI languages. Estonian is the default and the source of truth; English must have the same keys.
// Safe in the browser: the server reads the choice with lib/lang.ts, client components with useStrings().
import * as en from './strings.en';
import * as et from './strings.et';

export type Lang = 'et' | 'en';
export const LANG_COOKIE = 'lang';

type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => Widen<R>
    : T extends readonly (infer U)[]
      ? readonly Widen<U>[]
      : { readonly [K in keyof T]: Widen<T[K]> };

/** The shape of every dictionary. xlsx is left out: the export stays Estonian. */
export type Strings = Widen<Omit<typeof et, 'xlsx'>>;

// The annotation is the check: a key missing from strings.en.ts fails the typecheck.
export const strings: Record<Lang, Strings> = { et, en };

/** Anything but 'en' (missing cookie, a forged value) means Estonian. */
export const parseLang = (value: string | undefined): Lang => (value === 'en' ? 'en' : 'et');
