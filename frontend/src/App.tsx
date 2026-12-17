import { lazy, Suspense, useMemo, useState } from 'react';
import { useAnnotations, useAssets } from './api/hooks';
import type { Placement } from './scene/geometry';
import { ErrorMessage } from './ui/ErrorMessage';

// three.js is most of the bundle; loading it separately lets the rest of the page render first.
const Viewer = lazy(() => import('./scene/Viewer').then((m) => ({ default: m.Viewer })));

export function App() {
  const assets = useAssets();
  const asset = assets.data?.[0];
  const annotations = useAnnotations(asset?.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Placement | null>(null);
  const [announcement, setAnnouncement] = useState('');

  // Numbers follow creation order across all annotations, so they stay stable when filtering.
  const pins = useMemo(
    () => (annotations.data ?? []).map((annotation, index) => ({ annotation, number: index + 1 })),
    [annotations.data],
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-amber-400 focus:px-3 focus:py-2 focus:text-slate-950"
      >
        Skip to content
      </a>
      <header className="border-b border-slate-800 px-4 py-3">
        <h1 className="text-lg font-semibold tracking-tight">
          Pinmark <span className="font-normal text-slate-400">· 3D review notes</span>
        </h1>
      </header>
      <main id="main" tabIndex={-1} className="flex flex-1 flex-col lg:flex-row">
        <section aria-label="3D viewer" className="min-h-80 flex-1 bg-slate-900">
          {assets.isPending && (
            <p role="status" className="p-4 text-sm text-slate-300">
              Loading models…
            </p>
          )}
          {assets.isError && (
            <div className="p-4">
              <ErrorMessage
                error={assets.error}
                onRetry={() => {
                  void assets.refetch();
                }}
              />
            </div>
          )}
          {asset && (
            <Suspense
              fallback={
                <p
                  role="status"
                  className="flex h-full min-h-80 items-center justify-center text-sm text-slate-300"
                >
                  Loading 3D viewer…
                </p>
              }
            >
              <Viewer
                asset={asset}
                pins={pins}
                selectedId={selectedId}
                draft={draft}
                onPlace={(placement) => {
                  setDraft(placement);
                  setAnnouncement(`New pin placed on ${placement.partName ?? 'the model'}.`);
                }}
                onSelect={(id) => {
                  setSelectedId(id);
                  setDraft(null);
                }}
                onPlaceMissed={() => {
                  setAnnouncement(
                    'Nothing is at the centre of the view. Turn the model and try again.',
                  );
                }}
              />
            </Suspense>
          )}
        </section>
        <aside aria-label="Annotations" className="border-slate-800 p-4 lg:w-96 lg:border-l">
          <p role="status" className="text-sm text-slate-300">
            {announcement}
          </p>
        </aside>
      </main>
    </div>
  );
}
