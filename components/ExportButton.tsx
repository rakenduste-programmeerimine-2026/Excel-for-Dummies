'use client';

import { useId, useRef, useState } from 'react';
import { useStrings } from '@/components/LangProvider';
import { downloadExport, saveFile } from './exportDownload';

type Props = {
  projectId: string;
  projectName: string;
  className?: string;
  errorClassName?: string;
};

/**
 * "Laadi alla Excel". Downloads through the page instead of a plain link, so a failed export
 * (logged out, project gone, too many requests, server error) shows its Estonian message here.
 */
export function ExportButton({ projectId, projectName, className, errorClassName }: Props) {
  const { ui } = useStrings();
  const t = ui.project;
  const errorId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  // A ref, not the pending state: it changes at once, so a quick second click can't start a second export.
  const inFlight = useRef(false);

  async function handleClick() {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError('');
    const result = await downloadExport(`/api/projects/${encodeURIComponent(projectId)}/export`, `${projectName}.xlsx`, {
      failed: t.exportFailed,
      offline: t.exportOffline,
    });
    inFlight.current = false;
    setPending(false);
    if (result.ok) saveFile(result.file, result.fileName);
    else setError(result.error);
  }

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={handleClick}
        aria-disabled={pending} // stays focusable while working; clicks are ignored
        aria-describedby={error ? errorId : undefined}
      >
        {pending ? t.exporting : t.downloadExcel}
      </button>
      <p id={errorId} role="alert" className={errorClassName}>
        {error}
      </p>
    </>
  );
}
