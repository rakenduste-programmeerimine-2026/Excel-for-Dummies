import { describe, expect, it, vi } from 'vitest';
import { downloadExport, fileNameFromDisposition } from '@/components/exportDownload';
import { contentDisposition, exportFileName } from '@/lib/excel/fileName';

const messages = { failed: 'Exceli faili loomine ebaõnnestus. Palun proovi uuesti.', offline: 'Ühendus katkes. Kontrolli internetiühendust ja proovi uuesti.' };
const URL_ = '/api/projects/x/export';
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('fileNameFromDisposition', () => {
  it('reads the name the export endpoint sends, Estonian letters included (round trip with the backend)', () => {
    const name = exportFileName('Õie tänav 5', new Date('2026-12-09T10:00:00Z'));
    expect(fileNameFromDisposition(contentDisposition(name))).toBe('Õie tänav 5-2026-12-09.xlsx');
  });

  it('falls back to the plain filename', () => {
    expect(fileNameFromDisposition('attachment; filename="Koogi remont-2026-12-09.xlsx"')).toBe('Koogi remont-2026-12-09.xlsx');
    expect(fileNameFromDisposition('attachment; filename=plain.xlsx')).toBe('plain.xlsx');
    expect(fileNameFromDisposition(`attachment; filename="ok.xlsx"; filename*=UTF-8''%E0%A4%A`)).toBe('ok.xlsx'); // broken encoding
  });

  it('null when there is no name', () => {
    expect(fileNameFromDisposition(null)).toBeNull();
    expect(fileNameFromDisposition('attachment')).toBeNull();
    expect(fileNameFromDisposition('attachment; filename=""')).toBeNull();
  });
});

describe('downloadExport', () => {
  it('returns the file and its name on success', async () => {
    const xlsx = new Uint8Array([80, 75, 3, 4]);
    const fetchImpl = vi.fn(async () =>
      new Response(xlsx, { status: 200, headers: { 'Content-Disposition': contentDisposition('Õie tänav 5-2026-12-09.xlsx') } }),
    );
    const result = await downloadExport(URL_, 'fallback.xlsx', messages, fetchImpl);
    expect(result.ok && result.fileName).toBe('Õie tänav 5-2026-12-09.xlsx');
    expect(result.ok && new Uint8Array(await result.file.arrayBuffer())).toEqual(xlsx);
    expect(fetchImpl).toHaveBeenCalledWith(URL_, { cache: 'no-store' });
  });

  it('uses the fallback name when the header is missing', async () => {
    const result = await downloadExport(URL_, 'Köök.xlsx', messages, async () => new Response('x'));
    expect(result.ok && result.fileName).toBe('Köök.xlsx');
  });

  it.each([
    [401, 'Palun logi sisse.'],
    [404, 'Projekti ei leitud.'],
    [429, 'Liiga palju päringuid. Oota hetk ja proovi uuesti.'],
    [500, 'Exceli faili loomine ebaõnnestus. Palun proovi uuesti.'],
  ])('shows the endpoint’s own message for %i', async (status, error) => {
    expect(await downloadExport(URL_, 'f.xlsx', messages, async () => json(status, { error }))).toEqual({ ok: false, error });
  });

  it('falls back to the generic message when the error has no usable message', async () => {
    for (const response of [new Response('<html>Bad gateway</html>', { status: 502 }), json(500, {}), json(500, { error: '  ' }), json(500, null)]) {
      expect(await downloadExport(URL_, 'f.xlsx', messages, async () => response)).toEqual({ ok: false, error: messages.failed });
    }
  });

  it('says the connection was lost when the request fails or the download breaks off', async () => {
    expect(
      await downloadExport(URL_, 'f.xlsx', messages, async () => {
        throw new TypeError('Failed to fetch');
      }),
    ).toEqual({ ok: false, error: messages.offline });

    const broken = new Response('x');
    vi.spyOn(broken, 'blob').mockRejectedValue(new TypeError('network error'));
    expect(await downloadExport(URL_, 'f.xlsx', messages, async () => broken)).toEqual({ ok: false, error: messages.offline });
  });
});
