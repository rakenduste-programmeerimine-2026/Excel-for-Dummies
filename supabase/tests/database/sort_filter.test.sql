-- Sorting, filters and projects.updated_at (migration 20261203000004). Run with: npx supabase test db
-- Uses the seed data (A = 1111…, B = 2222… has 'Pargi 12 vannituba' for client 'Jaan Tamm').
-- Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

-- A's own test projects, with known names, clients and dates (Tallinn is UTC+2 in winter).
delete from public.projects where user_id = '11111111-1111-1111-1111-111111111111';
insert into public.projects (id, user_id, name, client, tax_rate, created_at) values
  ('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Zoo tee 1', 'Mari Maasikas', 24, '2026-01-10 10:00+02'),
  ('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Õie tänav 5', ' mari maasikas ', 24, '2026-02-10 10:00+02'),
  ('a0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'Šaht 3', 'Jüri Kask', 24, '2026-03-10 23:30+02'),
  ('a0000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Ärma 9', null, 24, '2026-04-10 10:00+02');
-- The trigger sets updated_at on every update, so set the "last edited" order as postgres first.
alter table public.projects disable trigger projects_touch;
update public.projects set updated_at = created_at where user_id = '11111111-1111-1111-1111-111111111111';
alter table public.projects enable trigger projects_touch;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

create function pg_temp.sorted(p_sort text) returns text[] language sql as $$
  select array_agg(name) from public.search_projects(null, 10, 0, p_sort, null, null, null)
$$;

-- Sorting -------------------------------------------------------------------------
select is(pg_temp.sorted(null), array['Ärma 9', 'Šaht 3', 'Õie tänav 5', 'Zoo tee 1'], 'default: newest first');
select is(pg_temp.sorted('newest'), array['Ärma 9', 'Šaht 3', 'Õie tänav 5', 'Zoo tee 1'], 'newest first');
select is(pg_temp.sorted('oldest'), array['Zoo tee 1', 'Õie tänav 5', 'Šaht 3', 'Ärma 9'], 'oldest first');
select is(pg_temp.sorted('name_asc'), array['Šaht 3', 'Zoo tee 1', 'Õie tänav 5', 'Ärma 9'], 'name A–Ü in Estonian order (Š after S, Õ Ä after Z)');
select is(pg_temp.sorted('name_desc'), array['Ärma 9', 'Õie tänav 5', 'Zoo tee 1', 'Šaht 3'], 'name Ü–A');
select throws_ok($$ select * from public.search_projects(null, 10, 0, 'price', null, null, null) $$, '22023', null, 'unknown sort is rejected');

-- updated_at: a row edit counts as editing the project ------------------------------
insert into public.rows (project_id, position, description, unit_price) values ('a0000000-0000-0000-0000-000000000001', 1, 'Värv', 10);
select is((pg_temp.sorted('edited'))[1], 'Zoo tee 1', 'adding a row makes the project the most recently edited');
select ok(
  (select updated_at > created_at from public.projects where id = 'a0000000-0000-0000-0000-000000000001'),
  'adding a row updated updated_at'
);
select lives_ok(
  $$ delete from public.projects where id = 'a0000000-0000-0000-0000-000000000001' $$,
  'deleting a project with rows still works (the cascade touches nothing)'
);

-- Filters -------------------------------------------------------------------------
select is(
  (select array_agg(name order by name collate "et-x-icu") from public.search_projects(null, 10, 0, null, 'MARI MAASIKAS', null, null)),
  array['Õie tänav 5'], 'client filter ignores case and spaces'
);
select is(
  (select array_agg(name order by name collate "et-x-icu") from public.search_projects(null, 10, 0, null, null, '2026-02-10', '2026-03-10')),
  array['Šaht 3', 'Õie tänav 5'], 'date range includes both ends, in Tallinn time (23:30 is still 10.03)'
);
select is(
  (select count(*)::int from public.search_projects(null, 10, 0, null, null, '2026-04-11', null)),
  0, 'from after every project: nothing'
);
select is(
  (select count(*)::int from public.search_projects(null, 10, 0, null, 'Jaan Tamm', null, null)),
  0, 'B''s client filter finds nothing for A'
);

-- Client list -----------------------------------------------------------------------
select is(
  (select array_agg(client) from public.project_clients()),
  array['Jüri Kask', 'mari maasikas'], 'distinct clients, case variants merged, only A''s'
);

select * from finish();
rollback;
