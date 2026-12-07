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

// Every mutating action, with valid input, and the bucket it counts against.
const actions: [string, 'rows' | 'projects', (c: Client) => Promise<unknown>][] = [
  ['addRow', 'rows', (c) => rows.addRow(c, P1)],
  ['updateRow', 'rows', (c) => rows.updateRow(c, R(1), { description: 'uus' })],
  ['duplicateRow', 'rows', (c) => rows.duplicateRow(c, R(1))],
  ['deleteRow', 'rows', (c) => rows.deleteRow(c, R(1))],
  ['reorderRows', 'rows', (c) => rows.reorderRows(c, P1, [R(2), R(1), R(3), R(4)])],
  ['addColumn', 'rows', (c) => columns.addColumn(c, P1, { name: 'Ruum' })],
  ['renameColumn', 'rows', (c) => columns.renameColumn(c, C1, 'Tuba')],
  ['deleteColumn', 'rows', (c) => columns.deleteColumn(c, C1)],
  ['createProject', 'projects', (c) => projects.createProject(c, { name: 'Uus' })],
  ['updateProject', 'projects', (c) => projects.updateProject(c, P1, { name: 'Uus nimi' })],
  ['deleteProject', 'projects', (c) => projects.deleteProject(c, P1)],
  ['duplicateProject', 'projects', (c) => projects.duplicateProject(c, P1)],
  ['updateProfile', 'projects', (c) => projects.updateProfile(c, { business_name: 'Uus OÜ' })],
];

describe('rate limit', () => {
  it.each(actions)('%s over the limit returns the error and writes nothing', async (_name, bucket, run) => {
    const before = sampleTables();
    const { client, tables, log, rateChecks } = fakeSupabase(sampleTables(), { rateLimited: true });
    expect(await run(client)).toEqual(tooMany);
    expect(rateChecks).toEqual([bucket]);
    expect(log.filter((q) => q.op !== 'select')).toEqual([]);
    expect(tables).toEqual(before);
  });

  it.each(actions)('%s within the limit is counted once', async (_name, bucket, run) => {
    const { client, rateChecks } = fakeSupabase(sampleTables());
    expect(await run(client)).toMatchObject({ ok: true });
    expect(rateChecks).toEqual([bucket]);
  });

  it('signed out: "log in" wins and nothing is counted', async () => {
    const { client, rateChecks } = fakeSupabase(sampleTables(), { user: null, rateLimited: true });
    expect(await rows.addRow(client, P1)).toEqual({ ok: false, error: api.notSignedIn });
    expect(rateChecks).toEqual([]);
  });

  it('lets the call through when the limiter itself fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = fakeSupabase(sampleTables(), { failOn: 'check_rate_limit' });
    expect(await withinLimit(client, 'rows')).toBe(true);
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
