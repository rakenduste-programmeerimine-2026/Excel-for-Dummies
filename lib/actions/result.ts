import type { ZodError } from 'zod';
import type { Strings } from '@/lib/strings';

/** What every server action returns. Messages are in the user's language and safe to show. */
export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (error: string, fieldErrors?: Record<string, string>): ActionResult<never> =>
  fieldErrors ? { ok: false, error, fieldErrors } : { ok: false, error };

export const notSignedIn = (t: Strings) => fail(t.api.notSignedIn);
export const tooManyRequests = (t: Strings) => fail(t.api.tooManyRequests);

/** One message per field (the first), plus the first message overall for a toast. */
export function fromZodError(t: Strings, error: ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? '_');
    fieldErrors[field] ??= issue.message;
  }
  return fail(error.issues[0]?.message ?? t.validation.saveFailed, fieldErrors);
}

/** Logs the technical error for us and returns a friendly message for the user. */
export function saveFailed(t: Strings, context: string, error: unknown): ActionResult<never> {
  console.error(`Server action failed: ${context}`, error);
  return fail(t.validation.saveFailed);
}
