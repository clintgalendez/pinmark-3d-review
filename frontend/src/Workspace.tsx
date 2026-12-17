import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { useAnnotationMutations, useAnnotations } from './api/hooks';
import type { Annotation, Asset } from './api/types';
import { AnnotationDetail } from './annotations/AnnotationDetail';
import { AnnotationForm, type FormValues } from './annotations/AnnotationForm';
import { AnnotationList, type StatusFilter } from './annotations/AnnotationList';
import type { Placement } from './scene/geometry';
import { ErrorMessage } from './ui/ErrorMessage';

// three.js is most of the bundle; loading it separately lets the panel render first.
const Viewer = lazy(() => import('./scene/Viewer').then((m) => ({ default: m.Viewer })));

type Mode =
  | { kind: 'view' }
  | { kind: 'create'; placement: Placement }
  | { kind: 'edit'; baseVersion: number };

interface WorkspaceProps {
  asset: Asset;
  selectedId: string | null;
  onSelectedIdChange: (id: string | null) => void;
  /** The annotation id the page was opened with, if any. */
  linkedId: string | null;
}

const toBody = (body: string) => (body.trim() ? body : null);

/** The viewer and annotation panel for one asset. Remounted when the asset changes. */
export function Workspace({ asset, selectedId, onSelectedIdChange, linkedId }: WorkspaceProps) {
  const annotations = useAnnotations(asset.id);
  const { create, update, remove } = useAnnotationMutations(asset.id);
  const [mode, setMode] = useState<Mode>({ kind: 'view' });
  const [filter, setFilter] = useState<StatusFilter>('All');
  const [announcement, setAnnouncement] = useState('');
  const [focusDetail, setFocusDetail] = useState(false);
  const listHeadingRef = useRef<HTMLHeadingElement>(null);

  // Numbers follow creation order across all annotations, so they stay stable when filtering.
  const numbered = useMemo(
    () => (annotations.data ?? []).map((annotation, index) => ({ annotation, number: index + 1 })),
    [annotations.data],
  );
  const visible = numbered.filter((p) => filter === 'All' || p.annotation.status === filter);
  const selected = numbered.find((p) => p.annotation.id === selectedId) ?? null;
  const linkMissing =
    annotations.isSuccess && selectedId !== null && selectedId === linkedId && !selected;
  const formOpen = mode.kind !== 'view';

  function select(id: string) {
    if (formOpen) {
      setAnnouncement('Save or cancel the open form before choosing another annotation.');
      return;
    }
    update.reset();
    remove.reset();
    setFocusDetail(true);
    onSelectedIdChange(id);
  }

  function place(placement: Placement) {
    if (mode.kind === 'edit') {
      setAnnouncement('Save or cancel your edit before placing a new pin.');
      return;
    }
    create.reset();
    setMode({ kind: 'create', placement });
    setAnnouncement(
      `Pin placed on ${placement.partName ?? 'the model'}. Add a title to save the annotation.`,
    );
  }

  function closeForm() {
    setMode({ kind: 'view' });
    if (!selected) listHeadingRef.current?.focus();
  }

  function saveNew(values: FormValues) {
    if (mode.kind !== 'create') return;
    create.mutate(
      {
        title: values.title,
        body: toBody(values.body),
        partName: mode.placement.partName,
        severity: values.severity,
        position: mode.placement.position,
        normal: mode.placement.normal,
      },
      {
        onSuccess: (created) => {
          setMode({ kind: 'view' });
          setFocusDetail(true);
          onSelectedIdChange(created.id);
          setAnnouncement(`Annotation “${created.title}” saved.`);
        },
      },
    );
  }

  function saveEdit(annotation: Annotation, values: FormValues, version: number) {
    update.mutate(
      {
        id: annotation.id,
        input: { ...values, body: toBody(values.body), version },
      },
      {
        onSuccess: () => {
          setMode({ kind: 'view' });
          setFocusDetail(true);
          setAnnouncement('Changes saved.');
        },
      },
    );
  }

  function toggleStatus(annotation: Annotation) {
    const status = annotation.status === 'Resolved' ? 'Open' : 'Resolved';
    update.mutate(
      {
        id: annotation.id,
        input: {
          title: annotation.title,
          body: annotation.body,
          severity: annotation.severity,
          status,
          version: annotation.version,
        },
      },
      {
        onSuccess: () => {
          setAnnouncement(status === 'Resolved' ? 'Annotation resolved.' : 'Annotation reopened.');
        },
      },
    );
  }

  function deleteAnnotation(annotation: Annotation) {
    remove.mutate(annotation.id, {
      onSuccess: () => {
        onSelectedIdChange(null);
        setAnnouncement(`Annotation “${annotation.title}” deleted.`);
        listHeadingRef.current?.focus();
      },
    });
  }

  return (
    <>
      <section
        aria-label="3D viewer"
        className="relative h-[55vh] shrink-0 bg-slate-900 lg:h-auto lg:flex-1"
      >
        <Suspense
          fallback={
            <p
              role="status"
              className="flex h-full items-center justify-center text-sm text-slate-300"
            >
              Loading 3D viewer…
            </p>
          }
        >
          <Viewer
            asset={asset}
            pins={visible}
            selectedId={mode.kind === 'create' ? null : selectedId}
            draft={mode.kind === 'create' ? mode.placement : null}
            onPlace={place}
            onSelect={select}
            onPlaceMissed={() => {
              setAnnouncement(
                'Nothing is at the centre of the view. Turn the model and try again.',
              );
            }}
          />
        </Suspense>
      </section>

      <aside
        aria-label="Annotations"
        className="space-y-6 border-slate-800 p-4 lg:w-[26rem] lg:overflow-y-auto lg:border-l"
      >
        <p role="status" aria-live="polite" className="sr-only">
          {announcement}
        </p>

        {mode.kind === 'create' && (
          <AnnotationForm
            mode="create"
            heading="New annotation"
            description={`Pinned to ${mode.placement.partName ?? 'the model'}. Click elsewhere on the model to move the pin.`}
            initial={{ title: '', body: '', severity: 'Medium', status: 'Open' }}
            pending={create.isPending}
            error={create.error}
            onSubmit={saveNew}
            onCancel={() => {
              closeForm();
              setAnnouncement('New annotation discarded.');
            }}
          />
        )}

        {mode.kind === 'edit' && selected && (
          <AnnotationForm
            mode="edit"
            heading={`Edit annotation ${selected.number}`}
            initial={{
              title: selected.annotation.title,
              body: selected.annotation.body ?? '',
              severity: selected.annotation.severity,
              status: selected.annotation.status,
            }}
            pending={update.isPending}
            error={update.error}
            latest={selected.annotation}
            onSubmit={(values) => {
              saveEdit(selected.annotation, values, mode.baseVersion);
            }}
            onOverwrite={(values) => {
              setMode({ kind: 'edit', baseVersion: selected.annotation.version });
              saveEdit(selected.annotation, values, selected.annotation.version);
            }}
            onCancel={() => {
              update.reset();
              setFocusDetail(true);
              closeForm();
            }}
          />
        )}

        {mode.kind === 'view' && selected && (
          <AnnotationDetail
            key={selected.annotation.id}
            pin={selected}
            focusOnMount={focusDetail}
            busy={update.isPending || remove.isPending}
            error={update.error ?? remove.error}
            onEdit={() => {
              update.reset();
              setMode({ kind: 'edit', baseVersion: selected.annotation.version });
            }}
            onToggleStatus={() => {
              toggleStatus(selected.annotation);
            }}
            onDelete={() => {
              deleteAnnotation(selected.annotation);
            }}
          />
        )}

        {linkMissing && (
          <p role="alert" className="rounded border border-slate-600 p-3 text-sm">
            The linked annotation was not found. It may have been deleted.
          </p>
        )}

        {annotations.isPending && <p className="text-sm text-slate-400">Loading annotations…</p>}
        {annotations.isError && (
          <ErrorMessage
            error={annotations.error}
            onRetry={() => {
              void annotations.refetch();
            }}
          />
        )}
        {annotations.isSuccess && (
          <AnnotationList
            headingRef={listHeadingRef}
            items={visible}
            total={numbered.length}
            filter={filter}
            onFilterChange={setFilter}
            selectedId={selectedId}
            onSelect={select}
          />
        )}
      </aside>
    </>
  );
}
