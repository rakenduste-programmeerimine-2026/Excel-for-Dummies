-- Check constraints from migration 20261203000001. Run with: npx supabase test db
-- Uses the seed data. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- Tax rate 0–100 -------------------------------------------------------------------
select throws_ok(
  $$ update public.projects set tax_rate = -0.01 where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'project tax rate below 0 is rejected'
);
select throws_ok(
  $$ update public.projects set tax_rate = 100.01 where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'project tax rate above 100 is rejected'
);
select lives_ok(
  $$ update public.projects set tax_rate = 0 where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'project tax rate 0 is allowed'
);
select lives_ok(
  $$ update public.projects set tax_rate = 100 where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'project tax rate 100 is allowed'
);
select throws_ok(
  $$ update public.profiles set default_tax_rate = -1 where id = '11111111-1111-1111-1111-111111111111' $$,
  '23514', null, 'default tax rate below 0 is rejected'
);
select throws_ok(
  $$ update public.profiles set default_tax_rate = 101 where id = '11111111-1111-1111-1111-111111111111' $$,
  '23514', null, 'default tax rate above 100 is rejected'
);

-- rows.extra is an object ------------------------------------------------------------
select throws_ok(
  $$ update public.rows set extra = '[]' where project_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'extra as an array is rejected'
);
select throws_ok(
  $$ update public.rows set extra = '"x"' where project_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'extra as a string is rejected'
);

-- Names not blank, row description may be empty ------------------------------------------
select throws_ok(
  $$ update public.projects set name = '' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'empty project name is rejected'
);
select throws_ok(
  $$ update public.projects set name = '   ' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'blank project name is rejected'
);
select throws_ok(
  $$ update public.project_columns set name = ' ' where id = 'cccccccc-0000-0000-0000-000000000001' $$,
  '23514', null, 'blank column name is rejected'
);
select lives_ok(
  $$ insert into public.rows (project_id, position, description, unit_price)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 99, '', 0) $$,
  'a new row with an empty description is allowed'
);

select * from finish();
rollback;
