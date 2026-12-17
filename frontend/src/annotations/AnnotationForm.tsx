import { type KeyboardEvent, type SubmitEvent, useEffect, useId, useRef, useState } from 'react';
import { ApiError } from '../api/ApiError';
import {
  type Annotation,
  type AnnotationStatus,
  LIMITS,
  SEVERITIES,
  type Severity,
  STATUSES,
} from '../api/types';
import { buttonClass } from '../ui/buttons';
import { ErrorMessage } from '../ui/ErrorMessage';

export interface FormValues {
  title: string;
  body: string;
  severity: Severity;
  status: AnnotationStatus;
}

interface AnnotationFormProps {
  mode: 'create' | 'edit';
  heading: string;
  initial: FormValues;
  /** Context shown under the heading, for example the part a new pin was placed on. */
  description?: string;
  pending: boolean;
  error: unknown;
  /** For edits: the latest saved version, shown when a save conflicts. */
  latest?: Annotation;
  onSubmit: (values: FormValues) => void;
  /** For edits: save again over the latest version after a conflict. */
  onOverwrite?: (values: FormValues) => void;
  onCancel: () => void;
}

const field =
  'w-full rounded border border-slate-600 bg-slate-950 px-2 py-1.5 text-sm aria-invalid:border-red-400 focus-visible:outline-2 focus-visible:outline-amber-400';

export function AnnotationForm({
  mode,
  heading,
  initial,
  description,
  pending,
  error,
  latest,
  onSubmit,
  onOverwrite,
  onCancel,
}: AnnotationFormProps) {
  const id = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState(initial);
  const [titleMissing, setTitleMissing] = useState(false);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const apiError = error instanceof ApiError ? error : null;
  const conflict = apiError?.isConflict ?? false;
  const fieldErrors = {
    title: titleMissing ? ['Enter a title.'] : (apiError?.messagesFor('title') ?? []),
    body: apiError?.messagesFor('body') ?? [],
  };
  const hasFieldErrors = fieldErrors.title.length > 0 || fieldErrors.body.length > 0;

  function set<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (key === 'title') setTitleMissing(false);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!values.title.trim()) {
      setTitleMissing(true);
      titleRef.current?.focus();
      return;
    }
    onSubmit(values);
  }

  // A request cannot be taken back once sent, so cancelling is disabled while one is in flight;
  // otherwise the save could land after the user believes they discarded it.
  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && !pending) {
      event.preventDefault();
      onCancel();
    }
  }

  const describedBy = (name: string, errors: readonly string[]) =>
    errors.length > 0 ? `${id}-${name}-error` : undefined;

  return (
    <form
      aria-labelledby={`${id}-heading`}
      noValidate
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      className="space-y-4"
    >
      <div>
        <h2 id={`${id}-heading`} className="text-base font-semibold">
          {heading}
        </h2>
        {description && <p className="text-sm text-slate-400">{description}</p>}
      </div>

      {conflict && latest ? (
        <div
          role="alert"
          className="space-y-2 rounded border border-amber-400/70 bg-amber-950/60 p-3 text-sm"
        >
          <p className="font-medium">
            Someone else changed this annotation while you were editing.
          </p>
          <p>
            Your edits are still in the form. The latest saved version is titled “{latest.title}”
            with status {latest.status}.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonClass.primary}
              disabled={pending}
              onClick={() => onOverwrite?.(values)}
            >
              Save my version anyway
            </button>
            <button
              type="button"
              className={buttonClass.secondary}
              disabled={pending}
              onClick={onCancel}
            >
              Discard my edits
            </button>
          </div>
        </div>
      ) : (
        error != null && !hasFieldErrors && <ErrorMessage error={error} />
      )}

      <div className="space-y-1">
        <label htmlFor={`${id}-title`} className="block text-sm font-medium">
          Title
        </label>
        <input
          ref={titleRef}
          id={`${id}-title`}
          name="title"
          value={values.title}
          maxLength={LIMITS.title}
          required
          aria-invalid={fieldErrors.title.length > 0}
          aria-describedby={describedBy('title', fieldErrors.title)}
          onChange={(e) => {
            set('title', e.target.value);
          }}
          className={field}
        />
        <FieldErrors id={`${id}-title-error`} errors={fieldErrors.title} />
      </div>

      <div className="space-y-1">
        <label htmlFor={`${id}-body`} className="block text-sm font-medium">
          Details <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <textarea
          id={`${id}-body`}
          name="body"
          rows={4}
          value={values.body}
          maxLength={LIMITS.body}
          aria-invalid={fieldErrors.body.length > 0}
          aria-describedby={describedBy('body', fieldErrors.body)}
          onChange={(e) => {
            set('body', e.target.value);
          }}
          className={field}
        />
        <FieldErrors id={`${id}-body-error`} errors={fieldErrors.body} />
      </div>

      <div className="flex flex-wrap gap-4">
        <div className="space-y-1">
          <label htmlFor={`${id}-severity`} className="block text-sm font-medium">
            Severity
          </label>
          <select
            id={`${id}-severity`}
            name="severity"
            value={values.severity}
            onChange={(e) => {
              set('severity', e.target.value as Severity);
            }}
            className={field}
          >
            {SEVERITIES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        {mode === 'edit' && (
          <div className="space-y-1">
            <label htmlFor={`${id}-status`} className="block text-sm font-medium">
              Status
            </label>
            <select
              id={`${id}-status`}
              name="status"
              value={values.status}
              onChange={(e) => {
                set('status', e.target.value as AnnotationStatus);
              }}
              className={field}
            >
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <button type="submit" className={buttonClass.primary} disabled={pending}>
          {pending ? 'Saving…' : mode === 'create' ? 'Save annotation' : 'Save changes'}
        </button>
        <button
          type="button"
          className={buttonClass.secondary}
          disabled={pending}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function FieldErrors({ id, errors }: { id: string; errors: readonly string[] }) {
  if (errors.length === 0) return null;
  return (
    <p id={id} className="text-sm text-red-300">
      {errors.join(' ')}
    </p>
  );
}
