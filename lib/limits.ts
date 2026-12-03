// Plain constants, safe to import in client components (lib/validation.ts pulls in zod).

/** Most rows a project may have (client request). The trigger in supabase/migrations/*_max_rows.sql enforces the same number. */
export const MAX_ROWS = 50;
