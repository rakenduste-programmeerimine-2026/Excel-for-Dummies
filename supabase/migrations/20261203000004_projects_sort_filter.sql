-- Sort and filter the projects list (issue #98).
-- Contract change: new column projects.updated_at ("Viimati muudetud").

alter table public.projects add column updated_at timestamptz not null default now();
update public.projects set updated_at = coalesce(created_at, now());

-- Keeps projects.updated_at current. Editing the project sets it directly; adding, changing,
-- deleting or reordering its rows or extra columns touches the parent project, because that is
-- what "last edited" means to the user. Runs as the user, so RLS still applies.
create function public.touch_project()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_table_name = 'projects' then
    new.updated_at := now();
    return new;
  end if;
  -- After a cascade delete of the project itself this matches no row, which is fine.
  update public.projects
  set updated_at = now()
  where id = case when tg_op = 'DELETE' then old.project_id else new.project_id end;
  return null;
end
$$;

create trigger projects_touch
before update on public.projects
for each row execute function public.touch_project();

create trigger rows_touch_project
after insert or update or delete on public.rows
for each row execute function public.touch_project();

create trigger project_columns_touch_project
after insert or update or delete on public.project_columns
for each row execute function public.touch_project();

-- search_projects gains sort and filters. The old 3-argument version is replaced.
drop function public.search_projects(text, int, int);

-- p_sort: newest (default) | oldest | name_asc | name_desc | edited. Names sort in Estonian
-- alphabet order. p_client matches without regard to case or surrounding spaces. p_from / p_to
-- filter by the creation date in Tallinn time, both ends included; null means no limit.
-- The filters have defaults (and come last), so the app leaves out the ones that aren't set.
create function public.search_projects(
  p_query text,
  p_limit int,
  p_offset int,
  p_sort text default 'newest',
  p_client text default null,
  p_from date default null,
  p_to date default null
)
returns table (id uuid, name text, client text, address text, total_count bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_sort text := coalesce(p_sort, 'newest');
begin
  if v_sort not in ('newest', 'oldest', 'name_asc', 'name_desc', 'edited') then
    raise exception 'search_projects: unknown sort %', p_sort using errcode = '22023';
  end if;

  return query
  select p.id, p.name, p.client, p.address, count(*) over () as total_count
  from public.projects p
  where (
      coalesce(btrim(p_query), '') = ''
      -- position() instead of like, so % and _ in the search text are plain characters
      or position(
           extensions.unaccent(lower(btrim(p_query)))
           in extensions.unaccent(lower(concat_ws(chr(10), p.name, p.client, p.address)))
         ) > 0
    )
    and (coalesce(btrim(p_client), '') = '' or lower(btrim(p.client)) = lower(btrim(p_client)))
    and (p_from is null or (p.created_at at time zone 'Europe/Tallinn')::date >= p_from)
    and (p_to is null or (p.created_at at time zone 'Europe/Tallinn')::date <= p_to)
  order by
    case when v_sort = 'name_asc' then p.name collate "et-x-icu" end asc,
    case when v_sort = 'name_desc' then p.name collate "et-x-icu" end desc,
    case when v_sort = 'oldest' then p.created_at end asc,
    case when v_sort = 'edited' then p.updated_at end desc,
    p.created_at desc,
    p.id
  limit p_limit
  offset p_offset;
end
$$;

-- The user's clients for the "Klient" dropdown: spelling variants that differ only in case or
-- surrounding spaces are merged into one entry, shown as spelled in the most recent project.
-- Estonian alphabet order.
create function public.project_clients()
returns table (client text)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.client
  from (
    select (array_agg(btrim(p.client) order by p.created_at desc, p.id))[1] as client
    from public.projects p
    where coalesce(btrim(p.client), '') <> ''
    group by lower(btrim(p.client))
  ) c
  order by c.client collate "et-x-icu"
$$;
