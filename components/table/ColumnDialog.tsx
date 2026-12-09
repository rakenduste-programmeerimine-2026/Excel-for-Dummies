'use client';

import { useEffect, useId, useRef } from 'react';
import { useStrings } from '@/components/LangProvider';
// The project dialogs' styles, so every dialog in the app looks the same.
import dialogStyles from '@/app/projects/page.module.css';
import type { EditorColumn } from './types';

export type ColumnRequest = { kind: 'add' } | { kind: 'rename'; column: EditorColumn } | { kind: 'delete'; column: EditorColumn };

type Props = {
  /** Which dialog to show; null = closed. */
  request: ColumnRequest | null;
  onClose: () => void;
  onAdd: (name: string) => void;
  onRename: (column: EditorColumn, name: string) => void;
  onDelete: (column: EditorColumn) => void;
};

/**
 * "Lisa veerg" (asks for a name only), "Nimeta ümber" and the delete confirmation for the user's
 * extra columns. Saving happens in the background like every other table edit, so the dialog
 * closes at once; a failed save shows in the editor's save status.
 */
export function ColumnDialog({ request, onClose, onAdd, onRename, onDelete }: Props) {
  const t = useStrings().ui.table.extraColumns;
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    if (request && !dialog.current?.open) dialog.current?.showModal();
  }, [request]);

  const close = () => dialog.current?.close(); // fires onClose

  function submitName(form: HTMLFormElement) {
    if (!request || request.kind === 'delete') return;
    const name = String(new FormData(form).get('name') ?? '').trim();
    if (!name) return; // the input's own validation shows the message
    if (request.kind === 'add') onAdd(name);
    else if (name !== request.column.name) onRename(request.column, name);
    close();
  }

  const title = !request ? '' : request.kind === 'add' ? t.addTitle : request.kind === 'rename' ? t.renameTitle : t.deleteTitle;

  return (
    <dialog ref={dialog} className={dialogStyles.dialog} aria-labelledby={`${id}-title`} onClose={onClose}>
      <h1 id={`${id}-title`} className={dialogStyles.dialogTitle}>
        {title}
      </h1>

      {request?.kind === 'delete' ? (
        <>
          <p>{t.deleteText(request.column.name)}</p>
          <div className={dialogStyles.dialogButtons}>
            {/* The safe choice gets focus, so Enter never deletes by accident. */}
            <button type="button" className={dialogStyles.secondary} autoFocus onClick={close}>
              {t.cancel}
            </button>
            <button
              type="button"
              className={dialogStyles.danger}
              onClick={() => {
                onDelete(request.column);
                close();
              }}
            >
              {t.delete}
            </button>
          </div>
        </>
      ) : (
        request && (
          // key: a fresh form (and default value) every time the dialog opens
          <form
            key={request.kind === 'rename' ? `rename-${request.column.id}` : 'add'}
            className={dialogStyles.form}
            onSubmit={(e) => {
              e.preventDefault();
              submitName(e.currentTarget);
            }}
          >
            <div className={dialogStyles.field}>
              <label htmlFor={`${id}-name`}>{t.name}</label>
              <input
                className={dialogStyles.input}
                id={`${id}-name`}
                name="name"
                defaultValue={request.kind === 'rename' ? request.column.name : ''}
                placeholder={t.namePlaceholder}
                maxLength={100}
                autoComplete="off"
                required
                autoFocus
                // Whitespace only counts as empty; the browser's own message follows the browser language.
                pattern=".*\S.*"
                onInvalid={(e) => e.currentTarget.setCustomValidity(t.nameRequired)}
                onInput={(e) => e.currentTarget.setCustomValidity('')}
                aria-describedby={request.kind === 'add' ? `${id}-hint` : undefined}
              />
              {request.kind === 'add' && (
                <p id={`${id}-hint`} className={dialogStyles.hint}>
                  {t.hint}
                </p>
              )}
            </div>
            <div className={dialogStyles.dialogButtons}>
              <button type="button" className={dialogStyles.secondary} onClick={close}>
                {t.cancel}
              </button>
              <button type="submit" className={dialogStyles.primary}>
                {request.kind === 'add' ? t.add : t.save}
              </button>
            </div>
          </form>
        )
      )}
    </dialog>
  );
}
