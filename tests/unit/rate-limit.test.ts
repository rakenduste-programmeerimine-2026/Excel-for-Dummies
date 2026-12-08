import { afterEach, describe, expect, it, vi } from 'vitest';
import * as columns from '@/lib/actions/columns';
import * as projects from '@/lib/actions/projects';
import { withinLimit } from '@/lib/actions/rateLimit';
import * as rows from '@/lib/actions/rows';
import { exportProject } from '@/lib/exportProject';
import { api } from '@/lib/strings.et';
import { C1, fakeSupabase, P1, R, sampleTables } from './fake-supabase';

afterEach(() => vi.restoreAllMocks());

type Client = ReturnType<typeof fakeSupabase>['client'];
const tooMany = { ok: false, error: api.tooManyRequests };

// Project and profile actions, with valid input. They count against the 'projects' bucket.
const actions: [string, (c: Client) => Promise<unknown>][] = [
  ['createProject', (c) => projects.createProject(c, { name: 'Uus' })],
  ['updateProject', (c) => projects.updateProject(c, P1, { name: 'Uus nimi' })],
  ['deleteProject', (c) => projects.deleteProject(c, P1)],
  ['duplicateProject', (c) => projects.duplicateProject(c, P1)],
  ['updateProfile', (c) => projects.updateProfile(c, { business_name: 'Uus OÜ' })],
];

// Row and column actions (autosave) aren't limited.
const unlimited: [string, (c: Client) => Promise<unknown>][] = [
  ['addRow', (c) => rows.addRow(c, P1)],
  ['updateRow', (c) => rows.updateRow(c, R(1), { description: 'uus' })],
  ['duplicateRow', (c) => rows.duplicateRow(c, R(1))],
  ['deleteRow', (c) => rows.deleteRow(c, R(1))],
  ['reorderRows', (c) => rows.reorderRows(c, P1, [R(2), R(1), R(3), R(4)])],
  ['addColumn', (c) => columns.addColumn(c, P1, { name: 'Ruum' })],
  ['renameColumn', (c) => columns.renameColumn(c, C1, 'Tuba')],
  ['deleteColumn', (c) => columns.deleteColumn(c, C1)],
];

describe('rate limit', () => {
  it.each(actions)('%s over the limit returns the error and writes nothing', async (_name, run) => {
    const before = sampleTables();
    const { client, tables, log, rateChecks } = fakeSupabase(sampleTables(), { rateLimited: true });
    expect(await run(client)).toEqual(tooMany);
    expect(rateChecks).toEqual(['projects']);
    expect(log.filter((q) => q.op !== 'select')).toEqual([]);
    expect(tables).toEqual(before);
  });

  it.each(actions)('%s within the limit is counted once', async (_name, run) => {
    const { client, rateChecks } = fakeSupabase(sampleTables());
    expect(await run(client)).toMatchObject({ ok: true });
    expect(rateChecks).toEqual(['projects']);
  });

  it.each(unlimited)('%s is never counted, even when the limit is reached', async (_name, run) => {
    const { client, rateChecks } = fakeSupabase(sampleTables(), { rateLimited: true });
    expect(await run(client)).toMatchObject({ ok: true });
    expect(rateChecks).toEqual([]);
  });

  it('signed out: "log in" wins and nothing is counted', async () => {
    const { client, rateChecks } = fakeSupabase(sampleTables(), { user: null, rateLimited: true });
    expect(await projects.createProject(client, { name: 'Uus' })).toEqual({ ok: false, error: api.notSignedIn });
    expect(rateChecks).toEqual([]);
  });

  it('lets the call through when the limiter itself fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = fakeSupabase(sampleTables(), { failOn: 'check_rate_limit' });
    expect(await withinLimit(client, 'projects')).toBe(true);
    expect(error).toHaveBeenCalled();
  });

  it('export over the limit is a 429 with an Estonian message, not cached', async () => {
    const { client, log, rateChecks } = fakeSupabase(sampleTables(), { rateLimited: true });
    const res = await exportProject(client, P1);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: api.tooManyRequests });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(rateChecks).toEqual(['export']);
    expect(log).toEqual([]); // the project isn't even loaded
  });
});
