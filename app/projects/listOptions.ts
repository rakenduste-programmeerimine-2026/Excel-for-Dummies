// The projects list's search, sort and filters, as they live in the URL
// (?q=&sort=&client=&from=&to=&page=). Plain code, safe for client components.

export const SORTS = ['newest', 'oldest', 'name_asc', 'name_desc', 'edited'] as const;
export type ProjectSort = (typeof SORTS)[number];

export type ListOptions = {
  q: string;
  sort: ProjectSort;
  client: string;
  from: string; // yyyy-mm-dd or ''
  to: string; // yyyy-mm-dd or ''
};

export const DEFAULT_OPTIONS: ListOptions = { q: '', sort: 'newest', client: '', from: '', to: '' };

type Params = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar date in yyyy-mm-dd, or '' (e.g. 2026-02-30 is not). */
function validDate(text: string): string {
  const m = ISO_DATE.exec(text);
  if (!m) return '';
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return date.toISOString().slice(0, 10) === text ? text : '';
}

const ET_DATE = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;

/** "5.3.2026" or "05.03.2026" → "2026-03-05"; '' for anything else, including 31.02.2026. */
export function parseEtDate(text: string): string {
  const m = ET_DATE.exec(text.trim());
  if (!m) return '';
  return validDate(`${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`);
}

/** Why a typed date can't be used: 'format' (not pp.kk.aaaa), 'missing' (e.g. 31.02.2026), or null when it's fine or empty. */
export function etDateProblem(text: string): 'format' | 'missing' | null {
  if (text.trim() === '' || parseEtDate(text)) return null;
  return ET_DATE.test(text.trim()) ? 'missing' : 'format';
}

/** "2026-03-05" → "05.03.2026" (how dates are shown in the app); '' stays ''. */
export function formatEtDate(iso: string): string {
  const m = ISO_DATE.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}

/** Reads the options from the URL. Anything invalid falls back to the default, so a hand-edited URL can't break the page. */
export function readListOptions(params: Params): ListOptions {
  const sort = first(params.sort);
  return {
    q: first(params.q).trim().slice(0, 200),
    sort: (SORTS as readonly string[]).includes(sort) ? (sort as ProjectSort) : 'newest',
    client: first(params.client).trim().slice(0, 200),
    from: validDate(first(params.from)),
    to: validDate(first(params.to)),
  };
}

/** True when nothing is searched, sorted or filtered (the plain list). */
export const isDefault = (options: ListOptions) =>
  (Object.keys(DEFAULT_OPTIONS) as (keyof ListOptions)[]).every((key) => options[key] === DEFAULT_OPTIONS[key]);

/** The URL for these options and page; default values are left out. */
export function listHref(options: ListOptions, page = 1): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(DEFAULT_OPTIONS) as (keyof ListOptions)[]) {
    if (options[key] !== DEFAULT_OPTIONS[key]) params.set(key, options[key]);
  }
  if (page > 1) params.set('page', String(page));
  const search = params.toString();
  return search ? `/projects?${search}` : '/projects';
}
