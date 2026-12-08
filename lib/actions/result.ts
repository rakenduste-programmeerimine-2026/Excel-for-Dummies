import type { ZodError } from 'zod';
import { getStrings } from '@/lib/lang';

/** What every server action returns. Messages are in the user's language and safe to show. */
export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (error: string, fieldErrors?: Record<string, string>): ActionResult<never> =>
  fieldErrors ? { ok: false, error, fieldErrors } : { ok: false, error };

export const notSignedIn = async () => fail((await getStrings()).api.notSignedIn);
export const tooManyRequests = async () => fail((await getStrings()).api.tooManyRequests);

/** One message per field (the first), plus the first message overall for a toast. */
export async function fromZodError(error: ZodError): Promise<ActionResult<never>> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? '_');
    fieldErrors[field] ??= issue.message;
  }
  return fail(error.issues[0]?.message ?? (await getStrings()).validation.saveFailed, fieldErrors);
}

/** Logs the technical error for us and returns a friendly message for the user. */
export async function saveFailed(context: string, error: unknown): Promise<ActionResult<never>> {
  console.error(`Server action failed: ${context}`, error);
  return fail((await getStrings()).validation.saveFailed);
}
