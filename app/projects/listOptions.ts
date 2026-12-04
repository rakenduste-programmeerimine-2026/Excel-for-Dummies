// The projects list's search, sort and filters, as they live in the URL
// (?q=&sort=&client=&page=). Plain code, safe for client components.

export const SORTS = ['newest', 'oldest', 'name_asc', 'name_desc', 'edited'] as const;
export type ProjectSort = (typeof SORTS)[number];

export type ListOptions = {
  q: string;
  sort: ProjectSort;
  client: string;
};

export const DEFAULT_OPTIONS: ListOptions = { q: '', sort: 'newest', client: '' };

type Params = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

/** Reads the options from the URL. Anything invalid falls back to the default, so a hand-edited URL can't break the page. */
export function readListOptions(params: Params): ListOptions {
  const sort = first(params.sort);
  return {
    q: first(params.q).trim().slice(0, 200),
    sort: (SORTS as readonly string[]).includes(sort) ? (sort as ProjectSort) : 'newest',
    client: first(params.client).trim().slice(0, 200),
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
