-- RLS across users: what user A and anon must NOT be able to do.
-- Run with: npx supabase test db. Uses the seed data (A = 1111…, B = 2222…). Everything is rolled back.
-- Blocked UPDATE/DELETE on invisible rows don't raise, they just touch 0 rows,
-- so those are checked at the end as postgres: B's data must be unchanged.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

-- B's seed project has no extra column, so add one to attack.
insert into public.project_columns (id, project_id, name, position)
values ('dddddddd-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'Ruum', 1);

-- As user A ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- rows (different rows, so a working delete can't hide a broken update)
update public.rows set description = 'hacked'
where project_id = 'bbbbbbbb-0000-0000-0000-000000000001' and position = 1;
delete from public.rows where project_id = 'bbbbbbbb-0000-0000-0000-000000000001' and position = 2;
select throws_ok(
  $$ update public.rows set project_id = 'bbbbbbbb-0000-0000-0000-000000000001'
     where project_id = 'aaaaaaaa-0000-0000-0000-000000000001' and position = 1 $$,
  '42501', null, 'A cannot move own row into B''s project'
);

-- projects
select throws_ok(
  $$ update public.projects set user_id = '22222222-2222-2222-2222-222222222222'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'A cannot hand own project over to B'
);
select throws_ok(
  $$ insert into public.projects (user_id, name, tax_rate)
     values ('22222222-2222-2222-2222-222222222222', 'x', 24) $$,
  '42501', null, 'A cannot create a project for B'
);
delete from public.projects where id = 'bbbbbbbb-0000-0000-0000-000000000001';

-- project_columns
select is(
  (select count(*)::int from public.project_columns
   where project_id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  0, 'A cannot see B''s columns'
);
select throws_ok(
  $$ insert into public.project_columns (project_id, name, position)
     values ('bbbbbbbb-0000-0000-0000-000000000001', 'x', 9) $$,
  '42501', null, 'A cannot add a column to B''s project'
);
update public.project_columns set name = 'hacked' where id = 'dddddddd-0000-0000-0000-000000000001';
select throws_ok(
  $$ select public.delete_column('dddddddd-0000-0000-0000-000000000001') $$,
  'P0002', null, 'delete_column cannot touch B''s column'
);

-- profiles
update public.profiles set business_name = 'hacked', default_tax_rate = 0
where id = '22222222-2222-2222-2222-222222222222';

-- As anon (not signed in) -----------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select is((select count(*)::int from public.projects),        0, 'anon sees no projects');
select is((select count(*)::int from public.rows),            0, 'anon sees no rows');
select is((select count(*)::int from public.project_columns), 0, 'anon sees no columns');
select is((select count(*)::int from public.profiles),        0, 'anon sees no profiles');
select throws_ok(
  $$ select public.reorder_rows('aaaaaaaa-0000-0000-0000-000000000001', array[]::uuid[]) $$,
  '42501', null, 'anon cannot call reorder_rows'
);
select throws_ok(
  $$ select public.delete_column('cccccccc-0000-0000-0000-000000000001') $$,
  '42501', null, 'anon cannot call delete_column'
);

-- B's data is unchanged -----------------------------------------------------------
reset role;

select is(
  (select count(*)::int from public.rows
   where project_id = 'bbbbbbbb-0000-0000-0000-000000000001' and description = 'Juurdehindlus'),
  1, 'A''s delete on B''s rows removed nothing'
);
select is(
  (select count(*)::int from public.rows
   where project_id = 'bbbbbbbb-0000-0000-0000-000000000001' and description = 'hacked'),
  0, 'A''s update on B''s rows changed nothing'
);
select is(
  (select count(*)::int from public.projects where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  1, 'A''s delete on B''s project removed nothing'
);
select is(
  (select name from public.project_columns where id = 'dddddddd-0000-0000-0000-000000000001'),
  'Ruum', 'A''s update on B''s column changed nothing'
);
select is(
  (select business_name from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  'Teine Firma OÜ', 'A''s update on B''s profile left the business name'
);
select is(
  (select default_tax_rate from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  22.00::numeric, 'A''s update on B''s profile left the default tax rate'
);

select * from finish();
rollback;
