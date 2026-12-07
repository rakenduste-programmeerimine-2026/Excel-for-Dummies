import 'server-only';
import type { Supabase } from '@/lib/queries';

// Calls per user per fixed window, counted in Postgres (check_rate_limit, migration *_rate_limit.sql),
// because Vercel runs several server instances. rows is high because autosave sends many updateRow calls.
export const LIMITS = {
  rows: { max: 120, windowSeconds: 60 }, // row and column actions
  projects: { max: 20, windowSeconds: 60 }, // project and profile actions
  export: { max: 20, windowSeconds: 60 },
} as const;

export type Bucket = keyof typeof LIMITS;

/** Counts this call and says whether the signed-in user is still within the bucket's limit. */
export async function withinLimit(supabase: Supabase, bucket: Bucket): Promise<boolean> {
  const { max, windowSeconds } = LIMITS[bucket];
  const { data, error } = await supabase.rpc('check_rate_limit', { p_bucket: bucket, p_max: max, p_window_seconds: windowSeconds });
  if (error) {
    // Let the request through: a broken limiter must never stop the user from saving work.
    console.error('Rate limit check failed', { bucket, error });
    return true;
  }
  return data === true;
}
