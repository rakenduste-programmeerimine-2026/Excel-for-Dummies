-- A project holds at most 50 rows (client request, issue #77). Keep in sync with MAX_ROWS in lib/limits.ts.
-- A check constraint can't count rows, so a trigger does it. Raises 54000 (program_limit_exceeded),
-- which lib/actions/rows.ts turns into a friendly message.
create function public.enforce_max_rows()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- serialize inserts per project so two parallel inserts can't both pass the count
  perform pg_advisory_xact_lock(hashtext(new.project_id::text));
  if (select count(*) from public.rows where project_id = new.project_id and id <> new.id) >= 50 then
    raise exception 'project % already has 50 rows', new.project_id
      using errcode = '54000';
  end if;
  return new;
end
$$;

create trigger rows_max_per_project
before insert or update of project_id on public.rows
for each row execute function public.enforce_max_rows();
