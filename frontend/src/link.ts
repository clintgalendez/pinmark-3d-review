/** The asset and annotation in the query string, so a view can be shared as a link. */
export interface Link {
  assetId: string | null;
  annotationId: string | null;
}

export function readLink(search = window.location.search): Link {
  const params = new URLSearchParams(search);
  return { assetId: params.get('asset'), annotationId: params.get('annotation') };
}

/** Replaces (does not push) the current history entry, so selecting things does not fill history. */
export function writeLink({ assetId, annotationId }: Link) {
  const url = new URL(window.location.href);
  for (const [key, value] of [
    ['asset', assetId],
    ['annotation', annotationId],
  ] as const) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
}
