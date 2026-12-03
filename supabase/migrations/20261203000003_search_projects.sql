-- Projects list page: search and pagination on the server (issue #82).
-- Search ignores case and accents ("oie" finds "Õie tänav 5"), like the old in-browser search did.

create extension if not exists unaccent with schema extensions;

-- security invoker: RLS still applies, so a user only ever searches their own projects.
-- total_count is the number of matches over all pages (the same on every returned row).
create function public.search_projects(p_query text, p_limit int, p_offset int)
returns table (id uuid, name text, client text, address text, total_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.name, p.client, p.address, count(*) over () as total_count
  from public.projects p
  where coalesce(btrim(p_query), '') = ''
     -- position() instead of like, so % and _ in the search text are plain characters
     or position(
          extensions.unaccent(lower(btrim(p_query)))
          in extensions.unaccent(lower(concat_ws(chr(10), p.name, p.client, p.address)))
        ) > 0
  order by p.created_at desc, p.id
  limit p_limit
  offset p_offset
$$;
