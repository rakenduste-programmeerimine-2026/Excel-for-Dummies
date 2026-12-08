# Database

How the Supabase (Postgres) database for Excel for Dummies is laid out.

> **Status:** design reference written before the first migration. The schema contract lives in `CLAUDE.md`. Once migrations exist, `supabase/migrations/` is the source of truth. Items marked **(proposed)** are not in the contract yet and need a `contract-change` PR before anyone builds them.
> Owner: **Database**. Update this file in the same PR as any schema change.

## Overview

```mermaid
erDiagram
    auth_users ||--|| profiles : "has one"
    auth_users ||--o{ projects : owns
    projects ||--o{ project_columns : "has extra columns"
    projects ||--o{ rows : "has rows"
    project_columns ||..o{ rows : "value in rows.extra[column id]"

    profiles {
        uuid id PK "= auth.users.id"
        text business_name
        numeric default_tax_rate "5,2 · default 24.00"
    }
    projects {
        uuid id PK
        uuid user_id FK
        text name
        text client
        text address
        numeric tax_rate "5,2 · copied from profile"
        timestamptz created_at
    }
    project_columns {
        uuid id PK
        uuid project_id FK
        text name
        int position
    }
    rows {
        uuid id PK
        uuid project_id FK
        int position "display + calc order"
        date date
        text description
        calc_type calc_type
        numeric quantity "12,3"
        text unit
        numeric unit_price "12,2"
        numeric percent "6,2"
        jsonb extra "{ column_id: text }"
        timestamptz created_at
    }
```

In plain words:
- A **user** (Supabase `auth.users`) has one **profile** with a business name and a default tax rate.
- A user has many **projects**: one per client or address.
- A project has **rows** (the lines of the table) and optionally its own **extra columns**.
- The values of the extra columns live inside each row, in `rows.extra`, keyed by the column's id.
- **Line totals, subtotal, tax and total are never stored.** `lib/calc.ts` computes them.

## Types

```sql
create type calc_type as enum ('fixed', 'qty_price', 'percent');
```

| Value | UI label (et) | Uses |
|---|---|---|
| `fixed` | Kindel summa | `unit_price` |
| `qty_price` | Kogus × hind | `quantity`, `unit`, `unit_price` |
| `percent` | % ülalolevatest ridadest | `percent` |

## Tables

### `profiles`
One row per user, created automatically when the user signs up (see [Triggers](#triggers)).

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `uuid` | no | | PK, references `auth.users(id)` on delete cascade |
| `business_name` | `text` | yes | | Shown in row 1 of the export |
| `default_tax_rate` | `numeric(5,2)` | no | `24.00` | Percent. Copied into each **new** project only |

### `projects`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `uuid` | no | `gen_random_uuid()` | PK |
| `user_id` | `uuid` | no | | References `auth.users(id)` on delete cascade |
| `name` | `text` | no | | Also used in the export filename and sheet name |
| `client` | `text` | yes | | |
| `address` | `text` | yes | | |
| `tax_rate` | `numeric(5,2)` | no | | Percent, e.g. `24.00`. Set from `profiles.default_tax_rate` when the project is created. Never updated when the default changes |
| `created_at` | `timestamptz` | yes | `now()` | |
| `updated_at` | `timestamptz` | no | `now()` | "Viimati muudetud". Kept current by triggers when the project, its rows or its extra columns change (#98) |

Index: `projects (user_id)`.

### `project_columns`
The user's own extra columns. Text only, and never used in calculations.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `uuid` | no | `gen_random_uuid()` | PK. Also the key in `rows.extra` |
| `project_id` | `uuid` | no | | References `projects` **on delete cascade** |
| `name` | `text` | no | | Column header shown in the table and the export |
| `position` | `int` | no | | Left-to-right order between Description and Quantity |

Index: `project_columns (project_id, position)`.

### `rate_limits`
Request counters for rate limiting the server actions and the export route (#107). Only `check_rate_limit`
reads or writes it. Clients have no access at all (RLS on, no policies, no grants).

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `user_id` | `uuid` | no | | References `auth.users` **on delete cascade** |
| `bucket` | `text` | no | | `rows`, `projects` or `export` (limits live in `lib/actions/rateLimit.ts`) |
| `window_start` | `timestamptz` | no | | Start of the fixed window |
| `count` | `int` | no | | Calls in this window |

Primary key: `(user_id, bucket, window_start)`.

### `rows`

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `uuid` | no | `gen_random_uuid()` | PK |
| `project_id` | `uuid` | no | | References `projects` **on delete cascade** |
| `position` | `int` | no | | Display order **and** calculation order (percent rows sum everything above them) |
| `date` | `date` | yes | | Exported as `dd.mm.yyyy` |
| `description` | `text` | no | | |
| `calc_type` | `calc_type` | no | `'fixed'` | |
| `quantity` | `numeric(12,3)` | yes | | `qty_price` only |
| `unit` | `text` | yes | | e.g. `m²`, `h`, `tk` |
| `unit_price` | `numeric(12,2)` | yes | | `fixed` and `qty_price` |
| `percent` | `numeric(6,2)` | yes | | `percent` only. Negative = discount, e.g. `-10.00` |
| `extra` | `jsonb` | no | `'{}'` | `{ "<project_column_id>": "text value" }` |
| `created_at` | `timestamptz` | yes | `now()` | |

Index: `rows (project_id, position)`.

A project holds at most **50 rows** (see [`rows_max_per_project`](#rows_max_per_project)).

#### Check constraint: required fields per type

```sql
alter table rows add constraint rows_required_fields check (
  case calc_type
    when 'fixed'     then unit_price is not null
    when 'qty_price' then quantity is not null and unit_price is not null
    when 'percent'   then percent is not null
  end
);
```

The zod schemas in the server actions enforce the same rules, so the user sees a friendly message in their language instead of a database error.

Fields a type doesn't use may still hold old values, e.g. after the user switches a row from `qty_price` to `fixed`. `lib/calc.ts` ignores them and the export writes only the fields the type uses. Keeping them means switching back restores what the user typed.

#### Example rows

| position | description | calc_type | quantity | unit | unit_price | percent | line total (computed) |
|---|---|---|---|---|---|---|---|
| 1 | Seinte krohvimine | qty_price | 10.000 | m² | 4.50 | | 45.00 |
| 2 | Tööjõud | qty_price | 8.000 | h | 25.00 | | 200.00 |
| 3 | Transport | fixed | | | 30.00 | | 30.00 |
| 4 | Allahindlus | percent | | | | -10.00 | -27.50 |

Subtotal 247.50 → käibemaks 24% = 59.40 → total 306.90.

## Row Level Security

RLS is **enabled on every table**. Every policy targets the `authenticated` role. Anonymous users can't see anything.

| Table | select / insert / update / delete allowed when |
|---|---|
| `profiles` | `id = auth.uid()` (no insert or delete from the client; the trigger creates the row) |
| `projects` | `user_id = auth.uid()` |
| `project_columns` | the parent project belongs to the user |
| `rows` | the parent project belongs to the user |
| `rate_limits` | never (no policies; only `check_rate_limit` touches it) |

Example for the child tables:

```sql
create policy "own project rows" on rows
  for all to authenticated
  using (exists (select 1 from projects p where p.id = rows.project_id and p.user_id = auth.uid()))
  with check (exists (select 1 from projects p where p.id = rows.project_id and p.user_id = auth.uid()));
```

The app always uses the user's session (anon key + cookies). The service-role key is never used in request handling and never reaches the browser.

## Triggers

### `projects_touch`, `rows_touch_project`, `project_columns_touch_project`
All call `touch_project()` (`security invoker`). Updating a project sets its `updated_at`; inserting, updating or
deleting one of its rows or extra columns (including reorders) sets the parent project's `updated_at` to `now()`.

### `on_auth_user_created`
Runs after insert on `auth.users` and creates the matching `profiles` row with the default tax rate.

```sql
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

### `rows_max_per_project`
Runs before insert on `rows` (and before a row's `project_id` changes). If the project already has 50 rows it raises
SQLSTATE `54000` (`program_limit_exceeded`); `addRow` / `duplicateRow` turn that into "Projektis võib olla kuni 50 rida."
A per-project advisory lock stops two parallel inserts from both slipping past the count.
The limit lives in two places: this trigger and `MAX_ROWS` in `lib/limits.ts` (the editor disables "Lisa rida" at 50).

## RPC functions

All run as `security invoker`, so RLS still applies. A user can't touch another user's project through them.
The one exception is `check_rate_limit` (below).

### `reorder_rows(p_project_id uuid, p_row_ids uuid[])`
Rewrites `position` for every row of the project in one transaction. `p_row_ids` is the full new order, and row `p_row_ids[i]` gets `position = i`. It raises an error unless the array contains exactly the project's row ids.

### `delete_column(p_column_id uuid)`
In one transaction it:
1. removes the key from every row of that project: `update rows set extra = extra - p_column_id::text where project_id = …`
2. deletes the `project_columns` row

### `search_projects(p_query text, p_limit int, p_offset int, p_sort text default 'newest', p_client text default null, p_from date default null, p_to date default null)`
One page of the projects list. Returns `id, name, client, address, tax_rate, total_count`, where `total_count` is the
number of matches over all pages. The page asks for 5 at a time (#82, #98, #99). `tax_rate` lets the list's ⋯ menu
open "Muuda projekti andmeid" (#105).
- `p_query` matches the name, client or address, ignoring case and accents (`unaccent` extension, so "oie" finds
  "Õie"); empty or `null` lists everything.
- `p_sort`: `newest` (default), `oldest`, `name_asc`, `name_desc` (Estonian alphabet order, `collate "et-x-icu"`)
  or `edited` (`updated_at`, newest first). Anything else raises `22023`.
- `p_client` matches the client ignoring case and surrounding spaces.
- `p_from` / `p_to` filter by the creation date in Europe/Tallinn, both ends included; `null` means no limit.
  The app no longer passes them (#105 removed the date filters); they stay so no migration is needed.

### `duplicate_project(p_project_id uuid, p_suffix text) returns uuid`
"Tee koopia" for a whole project (#105), in one transaction. Returns the new project's id.
1. inserts a copy of the project with the same `client`, `address` and **the original's `tax_rate`** (not the
   current default). The name gets `p_suffix` (`" (koopia)"` or `" (copy)"`, from the UI language's `lib/strings.*.ts`), with the original cut so the
   result stays within 200 characters
2. copies the `project_columns` with new ids
3. copies the rows with the same `position`, remapping `extra` keys to the new column ids (keys of no column are dropped)

Raises `P0002` when the project doesn't exist or belongs to someone else (RLS hides it).

### `duplicate_row(p_row_id uuid, p_new_id uuid default null) returns uuid`
"Tee koopia" for one row (#113), in one transaction. Returns the copy's id (`p_new_id` when given, so the editor can
create the id itself).
1. locks the project's rows, like `reorder_rows`
2. shifts `position + 1` for every row below the original
3. inserts the copy at `original.position + 1` with the same values (`extra` included)

Raises `P0002` when the row doesn't exist or belongs to someone else (RLS hides it). On a full project the
`rows_max_per_project` trigger raises `54000`.

### `project_clients()`
The user's distinct clients for the "Klient" filter. Names that differ only in case or surrounding spaces are one
entry, spelled as in the most recent project. Estonian alphabet order.

### `check_rate_limit(p_bucket text, p_max int, p_window_seconds int) returns boolean`
Counts one call for the signed-in user (`auth.uid()`, never a parameter) in the current fixed window and returns
`true` while the count is at most `p_max`. Returns `false` when signed out. `security definer`, because users can't
touch `rate_limits` themselves. Only `authenticated` can execute it. Raises `22023` if `p_max` or
`p_window_seconds` isn't positive.

**Cleanup:** each call deletes the caller's windows older than 1 day, so no `pg_cron` job is needed. A user who
stops using the app leaves a few old rows behind until their next call (or until the account is deleted). To clear
everything by hand: `delete from public.rate_limits where window_start < now() - interval '1 day';`

## How things are created

| Action | What happens in the DB |
|---|---|
| Sign up | Trigger creates `profiles` with `default_tax_rate = 24.00` |
| New project | Insert into `projects` with `tax_rate` = the user's current `default_tax_rate` |
| Change default tax rate | Update `profiles` only. Existing projects keep their own `tax_rate` |
| Add row | Insert with `position = max(position) + 1` (or 1 if the project is empty) |
| Delete row | Delete. Gaps in `position` are fine because order is what counts |
| Add column | Insert into `project_columns` with `position = max + 1`. Rows get the key only when the user types a value |
| Rename column | Update `project_columns.name`. `rows.extra` is keyed by id, so nothing else changes |
| Delete column | `delete_column` RPC |
| Copy row | `duplicate_row` RPC |
| Copy project | `duplicate_project` RPC |
| Delete project | Cascades to its rows and columns |

## Money and numbers

- All amounts are `numeric`, **never float**. In TypeScript they arrive as numbers or strings. `lib/calc.ts` converts them to integer cents before doing any math.
- `tax_rate` and `percent` are stored as percents (`24.00`, `-10.00`), not fractions. The export divides them by 100 for the `%`-formatted Excel cells.

## Other check constraints

Added in `20261203000001_check_constraints.sql` (contract change, #70). The zod schemas enforce the same rules, so users only hit these through a direct API call:

| Constraint | Rule |
|---|---|
| `profiles_default_tax_rate_range` | `default_tax_rate between 0 and 100` |
| `projects_tax_rate_range` | `tax_rate between 0 and 100` |
| `projects_name_not_blank` | `btrim(name) <> ''` |
| `project_columns_name_not_blank` | `btrim(name) <> ''` |
| `rows_extra_is_object` | `jsonb_typeof(extra) = 'object'` |

`rows.description` may be empty on purpose: "Lisa rida" saves a new row before the user types anything.

## Workflow

- Every schema change is a new numbered file in `supabase/migrations/`. Never edit a merged migration.
- `npx supabase db reset` re-runs the migrations and `supabase/seed.sql` locally.
- After a change, regenerate the types: `npx supabase gen types typescript --local > lib/types.db.ts`
- Production: `npx supabase db push` to the hosted project.
