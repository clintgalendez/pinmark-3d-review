import { useEffect, useRef, useState } from 'react';
import type { NumberedAnnotation } from '../scene/types';
import { buttonClass } from '../ui/buttons';
import { ErrorMessage } from '../ui/ErrorMessage';
import { pinClasses } from '../ui/severity';
import { formatDateTime } from './format';

interface AnnotationDetailProps {
  pin: NumberedAnnotation;
  /** Move focus to the heading when shown, after the user picked this annotation. */
  focusOnMount: boolean;
  busy: boolean;
  error: unknown;
  onEdit: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
}

export function AnnotationDetail({
  pin,
  focusOnMount,
  busy,
  error,
  onEdit,
  onToggleStatus,
  onDelete,
}: AnnotationDetailProps) {
  const { annotation, number } = pin;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // Only move focus back to "Delete…" after the user cancelled, not on first render.
  const wasConfirming = useRef(false);
  const resolved = annotation.status === 'Resolved';

  useEffect(() => {
    if (focusOnMount) headingRef.current?.focus();
  }, [focusOnMount]);

  useEffect(() => {
    if (confirmingDelete) keepRef.current?.focus();
    else if (wasConfirming.current) deleteRef.current?.focus();
    wasConfirming.current = confirmingDelete;
  }, [confirmingDelete]);

  return (
    <article aria-labelledby="detail-heading" className="space-y-3">
      <header className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${pinClasses(annotation)}`}
        >
          {number}
        </span>
        <h2
          id="detail-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-base font-semibold focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          <span className="sr-only">Annotation {number}:</span> {annotation.title}
        </h2>
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-slate-400">Severity</dt>
        <dd>{annotation.severity}</dd>
        <dt className="text-slate-400">Status</dt>
        <dd>{annotation.status}</dd>
        {annotation.partName && (
          <>
            <dt className="text-slate-400">Part</dt>
            <dd>{annotation.partName}</dd>
          </>
        )}
        <dt className="text-slate-400">Created</dt>
        <dd>{formatDateTime(annotation.createdAt)}</dd>
        {annotation.updatedAt !== annotation.createdAt && (
          <>
            <dt className="text-slate-400">Updated</dt>
            <dd>{formatDateTime(annotation.updatedAt)}</dd>
          </>
        )}
      </dl>

      {annotation.body && (
        <p className="whitespace-pre-line text-sm text-slate-200">{annotation.body}</p>
      )}

      {error != null && <ErrorMessage error={error} />}

      {confirmingDelete ? (
        <div className="space-y-2 rounded border border-red-500/60 p-3 text-sm">
          <p>Delete annotation {number}? This cannot be undone.</p>
          <div className="flex gap-2">
            <button type="button" className={buttonClass.danger} disabled={busy} onClick={onDelete}>
              Delete annotation
            </button>
            <button
              ref={keepRef}
              type="button"
              className={buttonClass.secondary}
              onClick={() => {
                setConfirmingDelete(false);
              }}
            >
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass.secondary} onClick={onEdit}>
            Edit
          </button>
          <button
            type="button"
            className={buttonClass.secondary}
            disabled={busy}
            onClick={onToggleStatus}
          >
            {resolved ? 'Reopen' : 'Resolve'}
          </button>
          <button
            ref={deleteRef}
            type="button"
            className={buttonClass.secondary}
            onClick={() => {
              setConfirmingDelete(true);
            }}
          >
            Delete…
          </button>
        </div>
      )}
    </article>
  );
}
