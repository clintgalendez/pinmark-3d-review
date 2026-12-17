import { useEffect, useState } from 'react';
import { useAssets } from './api/hooks';
import { readLink, writeLink } from './link';
import { ErrorMessage } from './ui/ErrorMessage';
import { Workspace } from './Workspace';

export function App() {
  const assets = useAssets();
  const [link] = useState(readLink);
  const [assetId, setAssetId] = useState(link.assetId);
  const [selectedId, setSelectedId] = useState(link.annotationId);
  const asset = assets.data?.find((a) => a.id === assetId) ?? assets.data?.[0];

  useEffect(() => {
    if (asset) writeLink({ assetId: asset.id, annotationId: selectedId });
  }, [asset, selectedId]);

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-amber-400 focus:px-3 focus:py-2 focus:text-slate-950"
      >
        Skip to content
      </a>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <h1 className="text-lg font-semibold tracking-tight">
          Pinmark <span className="font-normal text-slate-400">· 3D review notes</span>
        </h1>
        {assets.data && asset && (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-slate-400">Model</span>
            <select
              value={asset.id}
              onChange={(e) => {
                setAssetId(e.target.value);
                setSelectedId(null);
              }}
              className="rounded border border-slate-600 bg-slate-950 px-2 py-1.5 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {assets.data.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      <main id="main" tabIndex={-1} className="flex min-h-0 flex-1 flex-col lg:flex-row">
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
          <Workspace
            key={asset.id}
            asset={asset}
            selectedId={selectedId}
            onSelectedIdChange={setSelectedId}
            linkedId={asset.id === link.assetId ? link.annotationId : null}
          />
        )}
      </main>
    </div>
  );
}
