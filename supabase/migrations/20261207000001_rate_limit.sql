-- Rate limiting for the server actions and the export route (lib/actions/rateLimit.ts).
-- One counter per user, bucket and fixed time window. Only check_rate_limit touches the table.

create table public.rate_limits (
  user_id      uuid not null references auth.users on delete cascade,
  bucket       text not null,
  window_start timestamptz not null,
  count        int not null,
  primary key (user_id, bucket, window_start)
);

-- RLS on with no policies, and no grants: clients can't read or write the table directly.
alter table public.rate_limits enable row level security;
revoke all on table public.rate_limits from public, anon, authenticated;

-- Counts this call in the current window and returns true while the user is within p_max calls.
-- Always the signed-in user (auth.uid()), never a user id parameter. False when signed out.
create function public.check_rate_limit(p_bucket text, p_max int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_start timestamptz;
  v_count int;
begin
  if p_max <= 0 or p_window_seconds <= 0 then
    raise exception 'check_rate_limit: p_max and p_window_seconds must be positive'
      using errcode = '22023';  -- invalid_parameter_value
  end if;
  if v_user is null then
    return false;
  end if;

  v_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  -- Cleanup instead of pg_cron: drop this user's old windows (cheap, the primary key covers it).
  delete from public.rate_limits
  where user_id = v_user and window_start < now() - interval '1 day';

  insert into public.rate_limits as r (user_id, bucket, window_start, count)
  values (v_user, p_bucket, v_start, 1)
  on conflict (user_id, bucket, window_start) do update set count = r.count + 1
  returning r.count into v_count;

  return v_count <= p_max;
end
$$;

revoke execute on function public.check_rate_limit(text, int, int) from public, anon;
grant  execute on function public.check_rate_limit(text, int, int) to authenticated;
