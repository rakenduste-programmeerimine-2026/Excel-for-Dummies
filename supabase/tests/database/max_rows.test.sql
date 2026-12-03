-- 50-row limit per project (migration 20261203000002). Run with: npx supabase test db
-- Uses the seed data. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

-- Fill A's seed project up to exactly 50 rows.
insert into public.rows (project_id, position, description, unit_price)
select 'aaaaaaaa-0000-0000-0000-000000000001', 1000 + g, 'täide', 1
from generate_series(1, 50 - (select count(*) from public.rows where project_id = 'aaaaaaaa-0000-0000-0000-000000000001')) g;

select is(
  (select count(*)::int from public.rows where project_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  50, 'a project can hold 50 rows'
);
select throws_ok(
  $$ insert into public.rows (project_id, position, description, unit_price)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 2000, 'liiga palju', 1) $$,
  '54000', null, 'the 51st row is rejected'
);
select throws_ok(
  $$ update public.rows set project_id = 'aaaaaaaa-0000-0000-0000-000000000001'
     where id = (select id from public.rows where project_id = 'bbbbbbbb-0000-0000-0000-000000000001' limit 1) $$,
  '54000', null, 'moving a row into a full project is rejected'
);
select lives_ok(
  $$ update public.rows set description = 'muudetud'
     where project_id = 'aaaaaaaa-0000-0000-0000-000000000001' and position = 1001 $$,
  'editing a row of a full project still works'
);

select * from finish();
rollback;
