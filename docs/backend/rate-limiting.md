# Rate limiting

Server actions and the export route are rate limited per user, with a counter in Postgres. Built in #107 (database)
and #108 (actions); row and column actions were taken off the limit again in #115.

## Why

Supabase Auth has its own limits (`[auth.rate_limit]` in `supabase/config.toml`: sign-in, sign-up, token refresh,
emails). Server actions and `GET /api/projects/[id]/export` had none, so a signed-in user could call them without
bound. `config.toml` can't fix that, because the actions run in Next.js on Vercel, not in Supabase. An in-memory
counter doesn't work either, because Vercel runs several server instances. So the counter lives in Postgres.

## How it works

- **Table** `public.rate_limits (user_id, bucket, window_start, count)`, primary key `(user_id, bucket, window_start)`.
  RLS is on with **no policies**, so clients can't read or write it.
- **RPC** `public.check_rate_limit(p_bucket, p_max, p_window_seconds) returns boolean`: `security definer`, uses
  `auth.uid()` (never a user id parameter), counts one call in the current fixed window and returns `count <= p_max`.
  Signed out it returns `false`. Only `authenticated` can execute it. Details: `docs/database.md`.
- **App** `lib/actions/rateLimit.ts`: `LIMITS` per bucket and `withinLimit(supabase, bucket)`, checked at the start
  of the action, right after the "signed in?" check.

| Bucket | Limit | Used by |
|---|---|---|
| `projects` | 20 / 60 s | `createProject`, `updateProject`, `deleteProject`, `duplicateProject`, `updateProfile` |
| `export` | 20 / 60 s | `GET /api/projects/[id]/export` (exceljs is the only CPU-heavy thing we run) |

Row and column actions (autosave) are **not** limited (#115): the extra round trip slowed every edit, and it
protected nothing, see the known limitation below.

Over the limit an action returns `{ ok: false, error: "Liiga palju päringuid. Oota hetk ja proovi uuesti." }` and
changes nothing; the export returns `429` with `{ "error": "…" }` and `Cache-Control: no-store`. The message
follows the UI language.

**If the RPC itself fails**, the action goes ahead and the error is logged: a broken limiter must never stop the user
from saving work.

## Cleanup

Each `check_rate_limit` call deletes the caller's windows older than 1 day, so no `pg_cron` job is needed. To clear
everything by hand: `delete from public.rate_limits where window_start < now() - interval '1 day';`

## Tests

- pgTAP `supabase/tests/database/rate_limit.test.sql`: calls 1…max pass and max + 1 fails, a new window resets the
  count, users don't share a limit, `anon` can't call the RPC, `authenticated` can't touch the table.
- Vitest `tests/unit/rate-limit.test.ts`: every limited action over the limit returns the error and writes nothing;
  the export answers 429 without loading the project.

## Known limitation

This limits only the server actions. The anon key is public and RLS lets a user write their own rows, so they could
still call the Supabase REST API directly with their own session. Closing that means removing direct table write
grants and allowing writes only through RPCs: a larger change, out of scope.
