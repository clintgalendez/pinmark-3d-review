import { ApiError } from './ApiError';
import type { DataSource } from './DataSource';

export function createHttpDataSource(baseUrl = ''): DataSource {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${baseUrl}${path}`, {
        ...init,
        headers: {
          Accept: 'application/json',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
      });
    } catch {
      throw new ApiError(0);
    }

    if (!response.ok) {
      throw new ApiError(response.status, await readProblem(response));
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  const send = (method: string, body: unknown): RequestInit => ({
    method,
    body: JSON.stringify(body),
  });

  return {
    listAssets: () => request('/api/assets'),
    listAnnotations: (assetId) => request(`/api/assets/${encodeURIComponent(assetId)}/annotations`),
    createAnnotation: (assetId, input) =>
      request(`/api/assets/${encodeURIComponent(assetId)}/annotations`, send('POST', input)),
    updateAnnotation: (id, input) =>
      request(`/api/annotations/${encodeURIComponent(id)}`, send('PUT', input)),
    deleteAnnotation: (id) =>
      request(`/api/annotations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  };
}

async function readProblem(response: Response) {
  if (!response.headers.get('Content-Type')?.includes('json')) return undefined;
  try {
    return (await response.json()) as ConstructorParameters<typeof ApiError>[1];
  } catch {
    return undefined;
  }
}
