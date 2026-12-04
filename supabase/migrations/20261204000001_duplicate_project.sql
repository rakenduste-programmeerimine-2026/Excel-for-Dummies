-- RPC: copy a project ("Tee koopia" on the projects list, issue #105) in one transaction.
-- The copy keeps the original's client, address and tax_rate (not the user's current default),
-- its extra columns, and its rows in the same order. Rows' `extra` keys are remapped to the new
-- column ids. The name gets p_suffix (" (koopia)", from lib/strings.et.ts), cut to stay within
-- the app's 200-character limit. Security invoker, so RLS applies: someone else's project is
-- invisible and the call raises P0002. Returns the new project's id.
create function public.duplicate_project(p_project_id uuid, p_suffix text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_suffix text := coalesce(p_suffix, '');
  v_new_id uuid;
  v_map    jsonb; -- { "<old column id>": "<new column id>" }
begin
  insert into public.projects (user_id, name, client, address, tax_rate)
  select p.user_id, left(p.name, greatest(200 - length(v_suffix), 1)) || v_suffix, p.client, p.address, p.tax_rate
  from public.projects p
  where p.id = p_project_id
  returning id into v_new_id;

  if v_new_id is null then
    raise exception 'duplicate_project: project % not found', p_project_id
      using errcode = 'P0002';  -- no_data_found
  end if;

  -- src is materialized once (gen_random_uuid() is volatile), so the insert and the map agree.
  with src as (
    select c.id as old_id, gen_random_uuid() as new_id, c.name, c.position
    from public.project_columns c
    where c.project_id = p_project_id
  ), copied as (
    insert into public.project_columns (id, project_id, name, position)
    select src.new_id, v_new_id, src.name, src.position from src
  )
  select coalesce(jsonb_object_agg(src.old_id::text, src.new_id::text), '{}') into v_map from src;

  insert into public.rows (project_id, position, date, description, calc_type, quantity, unit, unit_price, percent, extra)
  select v_new_id, r.position, r.date, r.description, r.calc_type, r.quantity, r.unit, r.unit_price, r.percent,
    coalesce(
      (select jsonb_object_agg(v_map ->> e.key, e.value) from jsonb_each(r.extra) e where v_map ? e.key),
      '{}'
    )
  from public.rows r
  where r.project_id = p_project_id
  order by r.position, r.created_at;

  return v_new_id;
end
$$;

-- Only signed-in users may call it.
revoke execute on function public.duplicate_project(uuid, text) from public, anon;
grant  execute on function public.duplicate_project(uuid, text) to authenticated;
