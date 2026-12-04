'use client';

import { Copy, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { ActionMenu } from '@/components/ActionMenu';
import { ui, validation } from '@/lib/strings.et';
import { deleteProject, duplicateProject } from './actions';
import { ProjectDialog, type EditableProject } from './ProjectDialog';
import styles from './page.module.css';

const t = ui.projects;

type Props = { id: string; name: string } & ({ project?: never } | { project: EditableProject });

/**
 * The ⋯ menu of a project: "Tee koopia" and "Kustuta" (with a confirmation dialog).
 * On the projects list both refresh the list in place. On the project's own page (with `project`)
 * it also has "Muuda projekti andmeid", a copy opens the new project and a delete goes back to the list.
 */
export function ProjectMenu({ id, name, project }: Props) {
  const onProjectPage = project !== undefined;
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
          ...(project ? [{ label: t.editDetails, icon: Pencil, onSelect: () => editDialog.current?.showModal() }] : []),
          { label: copying ? t.pending : t.copy, icon: Copy, onSelect: copying ? undefined : handleCopy },
          { label: t.delete, icon: Trash2, danger: true, onSelect: () => dialog.current?.showModal() },
        ]}
      />
      {project && <ProjectDialog project={project} dialogRef={editDialog} />}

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
