'use client';

import { Copy, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { ActionMenu } from '@/components/ActionMenu';
import { useStrings } from '@/components/LangProvider';
import { deleteProject, duplicateProject } from './actions';
import { ProjectDialog, type EditableProject } from './ProjectDialog';
import styles from './page.module.css';

/**
 * The ⋯ menu of a project: "Muuda projekti andmeid", "Tee koopia" and "Kustuta" (with a confirmation
 * dialog). On the projects list they refresh the list in place; on the project's own page
 * (`onProjectPage`) a copy opens the new project and a delete goes back to the list.
 */
export function ProjectMenu({ project, onProjectPage = false }: { project: EditableProject; onProjectPage?: boolean }) {
  const { ui, validation } = useStrings();
  const t = ui.projects;
  const { id, name } = project;
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const editDialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [pending, setPending] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [error, setError] = useState('');

  async function handleCopy() {
    setCopying(true);
    setCopyError('');
    try {
      const result = await duplicateProject(id);
      if (!result.ok) setCopyError(result.error);
      else if (onProjectPage) router.push(`/projects/${result.data.id}`);
      else router.refresh(); // the action revalidates /projects; refresh shows the copy without a reload
    } catch {
      setCopyError(validation.saveFailed);
    }
    setCopying(false);
  }

  async function handleDelete() {
    setPending(true);
    setError('');
    try {
      const result = await deleteProject(id);
      if (!result.ok) {
        setError(result.error);
        setPending(false);
        return;
      }
      dialog.current?.close();
      if (onProjectPage) router.push('/projects');
      else router.refresh();
    } catch {
      setError(validation.saveFailed);
      setPending(false);
    }
  }

  return (
    <>
      <p role="alert" className={styles.error}>
        {copyError}
      </p>
      <ActionMenu
        label={t.moreActions(name)}
        items={[
          { label: t.editDetails, icon: Pencil, onSelect: () => editDialog.current?.showModal() },
          { label: copying ? t.pending : t.copy, icon: Copy, onSelect: copying ? undefined : handleCopy },
          { label: t.delete, icon: Trash2, danger: true, onSelect: () => dialog.current?.showModal() },
        ]}
      />
      <ProjectDialog project={project} dialogRef={editDialog} />

      <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onClose={() => setError('')}>
        <h1 id={titleId} className={styles.dialogTitle}>
          {t.deleteTitle}
        </h1>
        <p>{t.deleteText(name)}</p>
        <p role="alert" className={styles.error}>
          {error}
        </p>
        <div className={styles.dialogButtons}>
          {/* The safe choice gets focus, so Enter never deletes by accident. */}
          <button type="button" className={styles.secondary} autoFocus onClick={() => dialog.current?.close()}>
            {t.cancel}
          </button>
          <button type="button" className={styles.danger} disabled={pending} onClick={handleDelete}>
            {pending ? t.pending : t.delete}
          </button>
        </div>
      </dialog>
    </>
  );
}
