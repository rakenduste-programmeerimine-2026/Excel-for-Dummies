// Downloading the .xlsx from GET /api/projects/[id]/export (the export contract) through the page,
// so an error response (401, 404, 429, 500) becomes an Estonian message instead of the browser's
// silent "download failed". Plain code, so the tests can pass a fake fetch.

export type ExportResult = { ok: true; file: Blob; fileName: string } | { ok: false; error: string };

export type ExportMessages = {
  failed: string; // the server answered with an error but no message
  offline: string; // the request never reached the server
};

/**
 * The file name from Content-Disposition. Prefers the RFC 5987 `filename*=UTF-8''…` form, which
 * keeps names like "Õie tänav 5"; falls back to the plain `filename="…"`.
 */
export function fileNameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1].trim());
    } catch {
      // malformed percent-encoding: use the plain name below
    }
  }
  const plain = /filename\s*=\s*"([^"]*)"/i.exec(header) ?? /filename\s*=\s*([^;]+)/i.exec(header);
  const name = plain?.[1]?.trim();
  return name ? name : null;
}

export async function downloadExport(
  url: string,
  fallbackFileName: string,
  messages: ExportMessages,
  fetchImpl: typeof fetch = fetch,
): Promise<ExportResult> {
  let response: Response;
  try {
    response = await fetchImpl(url, { cache: 'no-store' });
  } catch {
    return { ok: false, error: messages.offline };
  }

  if (!response.ok) {
    // The endpoint answers errors as { "error": "<Estonian message>" }.
    try {
      const body: unknown = await response.json();
      const error = body && typeof body === 'object' && 'error' in body ? (body as { error: unknown }).error : null;
      if (typeof error === 'string' && error.trim()) return { ok: false, error };
    } catch {
      // not JSON (e.g. a proxy's HTML error page)
    }
    return { ok: false, error: messages.failed };
  }

  try {
    const file = await response.blob();
    return { ok: true, file, fileName: fileNameFromDisposition(response.headers.get('Content-Disposition')) ?? fallbackFileName };
  } catch {
    return { ok: false, error: messages.offline }; // the connection dropped during the download
  }
}

/** Hands the file to the browser as a download. */
export function saveFile(file: Blob, fileName: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoke later: some browsers read the URL after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
