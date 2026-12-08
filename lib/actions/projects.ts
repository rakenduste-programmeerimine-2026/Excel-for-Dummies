import 'server-only';
import type { Supabase } from '@/lib/queries';
import { getLang, getStrings } from '@/lib/lang';
import { strings } from '@/lib/strings';
import {
  definedOnly,
  idSchema,
  schemas,
  type CreateProjectInput,
  type UpdateProfileInput,
  type UpdateProjectInput,
} from '@/lib/validation';
import { withinLimit } from './rateLimit';
import { fail, fromZodError, notSignedIn, ok, saveFailed, tooManyRequests, type ActionResult } from './result';

// Logic of the project server actions. Each function gets the user's Supabase client,
// so Row Level Security applies to every query. app/projects/actions.ts wraps them.

export async function currentUserId(supabase: Supabase): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

/** New project. Its tax rate is copied from the user's default; later changes to the default never touch it. */
export async function createProject(supabase: Supabase, input: CreateProjectInput): Promise<ActionResult<{ id: string }>> {
  const lang = await getLang();
  const t = strings[lang];
  const userId = await currentUserId(supabase);
  if (!userId) return notSignedIn(t);
  if (!(await withinLimit(supabase, 'projects'))) return tooManyRequests(t);
  const parsed = schemas[lang].createProjectSchema.safeParse(input);
  if (!parsed.success) return fromZodError(t, parsed.error);

  const { data: profile, error: profileError } = await supabase.from('profiles').select('default_tax_rate').eq('id', userId).maybeSingle();
  if (profileError) return saveFailed(t, 'createProject: load profile', profileError);
  if (!profile) return fail(t.validation.profileMissing);

  const { data, error } = await supabase
    .from('projects')
    .insert({
      user_id: userId,
      name: parsed.data.name,
      client: parsed.data.client ?? null,
      address: parsed.data.address ?? null,
      tax_rate: Number(profile.default_tax_rate),
    })
    .select('id')
    .single();
  if (error) return saveFailed(t, 'createProject: insert', error);
  return ok({ id: data.id });
}

/** Name, client, address and this project's own tax rate. Only the given fields change. */
export async function updateProject(supabase: Supabase, projectId: string, input: UpdateProjectInput): Promise<ActionResult> {
  const lang = await getLang();
  const t = strings[lang];
  const userId = await currentUserId(supabase);
  if (!userId) return notSignedIn(t);
  if (!(await withinLimit(supabase, 'projects'))) return tooManyRequests(t);
  if (!idSchema.safeParse(projectId).success) return fail(t.validation.projectNotFound);
  const parsed = schemas[lang].updateProjectSchema.safeParse(input);
  if (!parsed.success) return fromZodError(t, parsed.error);

  const patch = definedOnly(parsed.data);
  if (Object.keys(patch).length === 0) return ok(null);
  const { data, error } = await supabase.from('projects').update(patch).eq('id', projectId).select('id');
  if (error) return saveFailed(t, 'updateProject', error);
  if (!data?.length) return fail(t.validation.projectNotFound); // missing, or RLS hides it
  return ok(null);
}

/** Deletes a project; its rows and columns go with it (on delete cascade). */
export async function deleteProject(supabase: Supabase, projectId: string): Promise<ActionResult> {
  const t = await getStrings();
  const userId = await currentUserId(supabase);
  if (!userId) return notSignedIn(t);
  if (!(await withinLimit(supabase, 'projects'))) return tooManyRequests(t);
  if (!idSchema.safeParse(projectId).success) return fail(t.validation.projectNotFound);

  const { data, error } = await supabase.from('projects').delete().eq('id', projectId).select('id');
  if (error) return saveFailed(t, 'deleteProject', error);
  if (!data?.length) return fail(t.validation.projectNotFound);
  return ok(null);
}

/** "Tee koopia": copies the project with its columns and rows, keeping its own tax rate (duplicate_project RPC). */
export async function duplicateProject(supabase: Supabase, projectId: string): Promise<ActionResult<{ id: string }>> {
  const t = await getStrings();
  const userId = await currentUserId(supabase);
  if (!userId) return notSignedIn(t);
  if (!(await withinLimit(supabase, 'projects'))) return tooManyRequests(t);
  if (!idSchema.safeParse(projectId).success) return fail(t.validation.projectNotFound);

  const { data, error } = await supabase.rpc('duplicate_project', { p_project_id: projectId, p_suffix: t.ui.projects.copySuffix });
  // P0002 (no_data_found): missing, or RLS hides it.
  if (error?.code === 'P0002') return fail(t.validation.projectNotFound);
  if (error) return saveFailed(t, 'duplicateProject', error);
  return ok({ id: data });
}

/** Business name (row 1 of the export) and the default tax rate for NEW projects. */
export async function updateProfile(supabase: Supabase, input: UpdateProfileInput): Promise<ActionResult> {
  const lang = await getLang();
  const t = strings[lang];
  const userId = await currentUserId(supabase);
  if (!userId) return notSignedIn(t);
  if (!(await withinLimit(supabase, 'projects'))) return tooManyRequests(t);
  const parsed = schemas[lang].updateProfileSchema.safeParse(input);
  if (!parsed.success) return fromZodError(t, parsed.error);

  const patch = definedOnly(parsed.data);
  if (Object.keys(patch).length === 0) return ok(null);
  const { data, error } = await supabase.from('profiles').update(patch).eq('id', userId).select('id');
  if (error) return saveFailed(t, 'updateProfile', error);
  if (!data?.length) return fail(t.validation.profileMissing);
  return ok(null);
}
