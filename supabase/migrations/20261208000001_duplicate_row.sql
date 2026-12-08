-- RPC: copy a row ("Tee koopia" in the table editor) directly below the original, in one transaction.
-- Replaces insert + reorder_rows + manual rollback in lib/actions/rows.ts (issue #113).
-- Security invoker, so RLS applies: someone else's row is invisible and the call raises P0002.
-- The max-rows trigger still raises 54000 on the 51st row. p_new_id lets the editor choose the id (optimistic UI).
create function public.duplicate_row(p_row_id uuid, p_new_id uuid default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_project_id uuid;
  v_row        public.rows;
  v_new_id     uuid;
begin
  select r.project_id into v_project_id from public.rows r where r.id = p_row_id;

  -- lock the project's rows (like reorder_rows) so a concurrent reorder or copy can't interleave
  perform 1 from public.rows where project_id = v_project_id for update;

  -- read the row after the lock: its position can't change any more
  select * into v_row from public.rows r where r.id = p_row_id;
  if v_row.id is null then
    raise exception 'duplicate_row: row % not found', p_row_id
      using errcode = 'P0002';  -- no_data_found
  end if;

  update public.rows
  set position = position + 1
  where project_id = v_row.project_id and position > v_row.position;

  insert into public.rows (id, project_id, position, date, description, calc_type, quantity, unit, unit_price, percent, extra)
  values (coalesce(p_new_id, gen_random_uuid()), v_row.project_id, v_row.position + 1, v_row.date, v_row.description,
          v_row.calc_type, v_row.quantity, v_row.unit, v_row.unit_price, v_row.percent, v_row.extra)
  returning id into v_new_id;

  return v_new_id;
end
$$;

-- Only signed-in users may call it.
revoke execute on function public.duplicate_row(uuid, uuid) from public, anon;
grant  execute on function public.duplicate_row(uuid, uuid) to authenticated;
