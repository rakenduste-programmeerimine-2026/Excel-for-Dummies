-- check_rate_limit and the rate_limits table (migration 20261207000001).
-- Run with: npx supabase test db. Uses the seed users (A = 1111…, B = 2222…). Everything is rolled back.
-- now() is fixed inside this transaction, so every call lands in the same window.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- As user A ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select ok(public.check_rate_limit('test', 3, 60), 'call 1 of 3 is allowed');
select ok(public.check_rate_limit('test', 3, 60), 'call 2 of 3 is allowed');
select ok(public.check_rate_limit('test', 3, 60), 'call 3 of 3 is allowed');
select ok(not public.check_rate_limit('test', 3, 60), 'call 4 is over the limit');
select ok(public.check_rate_limit('other', 3, 60), 'another bucket has its own count');

select throws_ok($$ select * from public.rate_limits $$, '42501', null, 'authenticated cannot select rate_limits');
select throws_ok(
  $$ delete from public.rate_limits $$,
  '42501', null, 'authenticated cannot reset its own counter'
);

-- As user B ---------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select ok(public.check_rate_limit('test', 3, 60), 'A''s calls don''t use B''s limit');

-- As anon -----------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$ select public.check_rate_limit('test', 3, 60) $$, '42501', null, 'anon cannot call check_rate_limit');

-- As postgres: move A's window into the past --------------------------------------
reset role;
update public.rate_limits set window_start = window_start - interval '60 seconds'
where user_id = '11111111-1111-1111-1111-111111111111' and bucket = 'test';
insert into public.rate_limits (user_id, bucket, window_start, count)
values ('11111111-1111-1111-1111-111111111111', 'old', now() - interval '2 days', 5);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select ok(public.check_rate_limit('test', 3, 60), 'a new window resets the count');

reset role;
select is(
  (select count::int from public.rate_limits
   where user_id = '11111111-1111-1111-1111-111111111111' and bucket = 'test' and window_start > now() - interval '60 seconds'),
  1, 'the new window starts at 1'
);
select is(
  (select count(*)::int from public.rate_limits where bucket = 'old'),
  0, 'windows older than a day are cleaned up'
);

select * from finish();
rollback;
