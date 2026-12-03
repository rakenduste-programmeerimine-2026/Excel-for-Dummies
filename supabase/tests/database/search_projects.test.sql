-- search_projects RPC (migrations 20261203000003 and 20261203000004). Run with: npx supabase test db
-- Uses the seed data (A = 1111… has 'Õie tänav 5' and 'Tühi projekt', B = 2222… has 'Pargi 12 vannituba').
-- Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is(
  (select count(*)::int from public.search_projects('', 10, 0, null, null, null, null)),
  2, 'an empty search lists all of A''s projects and none of B''s'
);
select is(
  (select name from public.search_projects('OIE', 10, 0, null, null, null, null)),
  'Õie tänav 5', 'search ignores case and accents'
);
select is(
  (select name from public.search_projects('maasikas', 10, 0, null, null, null, null)),
  'Õie tänav 5', 'search looks at the client too'
);
select is(
  (select count(*)::int from public.search_projects('pargi', 10, 0, null, null, null, null)),
  0, 'B''s projects can''t be found'
);
select is(
  (select count(*)::int from public.search_projects('%', 10, 0, null, null, null, null)),
  0, '% is a plain character, not a wildcard'
);
select results_eq(
  $$ select count(*)::int, max(total_count)::int from public.search_projects(null, 1, 0, null, null, null, null) $$,
  $$ values (1, 2) $$,
  'limit cuts the page, total_count still counts every match'
);
select results_eq(
  $$ select name from public.search_projects(null, 1, 1, null, null, null, null) $$,
  $$ select name from public.search_projects(null, 10, 0, null, null, null, null) offset 1 limit 1 $$,
  'offset moves to the next page, in the same order'
);

select * from finish();
rollback;
