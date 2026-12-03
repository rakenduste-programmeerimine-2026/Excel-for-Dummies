-- Check constraints the zod schemas already enforce, so a direct API call
-- can't store what the app would reject. Contract change: issue #70.
-- Row description stays optional: "Lisa rida" saves a row with an empty one.

alter table public.profiles
  add constraint profiles_default_tax_rate_range check (default_tax_rate between 0 and 100);

alter table public.projects
  add constraint projects_tax_rate_range check (tax_rate between 0 and 100),
  add constraint projects_name_not_blank check (btrim(name) <> '');

alter table public.project_columns
  add constraint project_columns_name_not_blank check (btrim(name) <> '');

alter table public.rows
  add constraint rows_extra_is_object check (jsonb_typeof(extra) = 'object');
