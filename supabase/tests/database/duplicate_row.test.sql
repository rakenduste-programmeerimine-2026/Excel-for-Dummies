-- duplicate_row (migration 20261208000001). Run with: npx supabase test db
-- Uses the seed data: A (1111…) owns project aaaa… with rows 1–4, B (2222…) owns bbbb…. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- As user A ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is(
  public.duplicate_row(
    (select id from public.rows where project_id = 'aaaaaaaa-0000-0000-0000-000000000001' and description = 'Tööjõud'),
    'dddddddd-0000-0000-0000-000000000001'
  ),
  'dddddddd-0000-0000-0000-000000000001'::uuid,
  'returns the id the editor chose'
);
select is(
  (select array_agg(description order by position) from public.rows where project_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  array['Seinte krohvimine', 'Tööjõud', 'Tööjõud', 'Transport', 'Allahindlus'],
  'the copy lands directly below the original'
);
select is(
  (select array_agg(position order by position) from public.rows where project_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  array[1, 2, 3, 4, 5],
  'positions stay 1…n with no gaps'
);
select is(
  (select row(calc_type, quantity, unit, unit_price, extra)::text from public.rows where id = 'dddddddd-0000-0000-0000-000000000001'),
  (select row(calc_type, quantity, unit, unit_price, extra)::text from public.rows
   where project_id = 'aaaaaaaa-0000-0000-0000-000000000001' and position = 2),
  'the copy has the same values'
);
select isnt(
  public.duplicate_row((select id from public.rows where project_id = 'aaaaaaaa-0000-0000-0000-000000000001' and position = 5)),
  null,
  'without p_new_id the database makes the id'
);

-- As user B ---------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select throws_ok(
  $$ select public.duplicate_row((select id from public.rows where description = 'Transport' limit 1)) $$,
  'P0002', null, 'another user''s row is not found'
);

-- As anon -----------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok(
  $$ select public.duplicate_row('dddddddd-0000-0000-0000-000000000001') $$,
  '42501', null, 'anon cannot call duplicate_row'
);

-- Full project: fill A's project to 50 rows as postgres, then copy as A -------------
reset role;
insert into public.rows (project_id, position, description, unit_price)
select 'aaaaaaaa-0000-0000-0000-000000000001', 1000 + g, 'täide', 1
from generate_series(1, 50 - (select count(*) from public.rows where project_id = 'aaaaaaaa-0000-0000-0000-000000000001')) g;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok(
  $$ select public.duplicate_row('dddddddd-0000-0000-0000-000000000001') $$,
  '54000', null, 'the 51st row is rejected'
);

select * from finish();
rollback;
