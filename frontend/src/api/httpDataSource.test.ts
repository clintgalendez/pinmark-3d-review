import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeAnnotation } from '../test/fixtures';
import { ApiError } from './ApiError';
import { createHttpDataSource } from './httpDataSource';

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal('fetch', fetchMock);

afterEach(() => {
  fetchMock.mockReset();
});

const json = (status: number, body: unknown, contentType = 'application/json') =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': contentType } });

async function rejection(promise: Promise<unknown>): Promise<ApiError> {
  const error: unknown = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe('createHttpDataSource', () => {
  const api = createHttpDataSource();

  it('lists annotations for an asset with an encoded path', async () => {
    const annotations = [makeAnnotation()];
    fetchMock.mockResolvedValue(json(200, annotations));

    await expect(api.listAnnotations('pump skid')).resolves.toEqual(annotations);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/assets/pump%20skid/annotations',
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    );
  });

  it('posts a JSON body when creating', async () => {
    const created = makeAnnotation();
    fetchMock.mockResolvedValue(json(201, created));
    const input = {
      title: 'Gap',
      body: null,
      partName: null,
      severity: 'High' as const,
      position: { x: 1, y: 2, z: 3 },
      normal: { x: 0, y: 1, z: 0 },
    };

    await expect(api.createAnnotation('pump-skid', input)).resolves.toEqual(created);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/assets/pump-skid/annotations');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({ 'Content-Type': 'application/json' });
    expect(JSON.parse(init?.body as string)).toEqual(input);
  });

  it('resolves deletes that return 204 No Content', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(api.deleteAnnotation('abc')).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith('/api/annotations/abc', {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    });
  });

  it('exposes validation errors by field, matching keys case-insensitively', async () => {
    fetchMock.mockResolvedValue(
      json(
        400,
        {
          title: 'One or more validation errors occurred.',
          status: 400,
          errors: { Title: ['The Title field is required.'] },
        },
        'application/problem+json',
      ),
    );

    const error = await rejection(api.listAssets());

    expect(error.status).toBe(400);
    expect(error.title).toBe('One or more validation errors occurred.');
    expect(error.messagesFor('title')).toEqual(['The Title field is required.']);
    expect(error.messagesFor('body')).toEqual([]);
  });

  it('flags 409 responses as conflicts and keeps the detail', async () => {
    fetchMock.mockResolvedValue(
      json(
        409,
        { title: 'The annotation was changed by someone else.', detail: 'Reload it.' },
        'application/problem+json',
      ),
    );

    const error = await rejection(
      api.updateAnnotation('abc', {
        title: 'x',
        body: null,
        severity: 'Low',
        status: 'Open',
        version: 3,
      }),
    );

    expect(error.isConflict).toBe(true);
    expect(error.detail).toBe('Reload it.');
    expect(error.message).toBe('The annotation was changed by someone else. Reload it.');
  });

  it('falls back to a generic message for a non-JSON error body', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html>Bad gateway</html>', {
        status: 502,
        headers: { 'Content-Type': 'text/html' },
      }),
    );

    const error = await rejection(api.listAssets());

    expect(error.status).toBe(502);
    expect(error.title).toBe('The server had a problem. Please try again.');
    expect(error.isConflict).toBe(false);
  });

  it('reports a network failure as status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await rejection(api.listAssets());

    expect(error.status).toBe(0);
    expect(error.title).toBe('Could not reach the server.');
  });
});
