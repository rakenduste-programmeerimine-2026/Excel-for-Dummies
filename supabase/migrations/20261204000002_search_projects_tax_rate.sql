-- search_projects also returns tax_rate, so the projects list's ⋯ menu can open
-- "Muuda projekti andmeid" with the project's own rate (issue #105). A function's result columns
-- can't change with create or replace, so it is dropped and created again. Otherwise unchanged.
drop function public.search_projects(text, int, int, text, text, date, date);

create function public.search_projects(
  p_query text,
  p_limit int,
  p_offset int,
  p_sort text default 'newest',
  p_client text default null,
  p_from date default null,
  p_to date default null
)
returns table (id uuid, name text, client text, address text, tax_rate numeric, total_count bigint)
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
  select p.id, p.name, p.client, p.address, p.tax_rate, count(*) over () as total_count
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
