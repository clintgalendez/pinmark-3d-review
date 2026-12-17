import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createWrapper } from '../test/providers';
import { makeAnnotation } from '../test/fixtures';
import { ApiError } from './ApiError';
import type { DataSource } from './DataSource';
import { useAnnotationMutations, useAnnotations } from './hooks';
import type { Annotation } from './types';

function fakeDataSource(initial: Annotation[]) {
  let rows = [...initial];
  return {
    listAssets: vi.fn<DataSource['listAssets']>(() => Promise.resolve([])),
    listAnnotations: vi.fn<DataSource['listAnnotations']>((assetId) =>
      Promise.resolve(rows.filter((a) => a.assetId === assetId)),
    ),
    createAnnotation: vi.fn<DataSource['createAnnotation']>((assetId, input) => {
      const created = makeAnnotation({ ...input, assetId });
      rows = [...rows, created];
      return Promise.resolve(created);
    }),
    updateAnnotation: vi.fn<DataSource['updateAnnotation']>(),
    deleteAnnotation: vi.fn<DataSource['deleteAnnotation']>((id) => {
      rows = rows.filter((a) => a.id !== id);
      return Promise.resolve();
    }),
  } satisfies DataSource;
}

function renderAnnotations(dataSource: DataSource, assetId = 'pump-skid') {
  return renderHook(
    () => ({ list: useAnnotations(assetId), mutations: useAnnotationMutations(assetId) }),
    { wrapper: createWrapper(dataSource) },
  );
}

describe('annotation hooks', () => {
  it('does not fetch until an asset is selected', () => {
    const dataSource = fakeDataSource([]);

    const { result } = renderHook(() => useAnnotations(undefined), {
      wrapper: createWrapper(dataSource),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(dataSource.listAnnotations).not.toHaveBeenCalled();
  });

  it('refreshes the list after creating an annotation', async () => {
    const dataSource = fakeDataSource([makeAnnotation({ title: 'Existing' })]);
    const { result } = renderAnnotations(dataSource);
    await waitFor(() => {
      expect(result.current.list.data).toHaveLength(1);
    });

    await act(() =>
      result.current.mutations.create.mutateAsync({
        title: 'New',
        body: null,
        partName: null,
        severity: 'Low',
        position: { x: 0, y: 0, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
      }),
    );

    await waitFor(() => {
      expect(result.current.list.data?.map((a) => a.title)).toEqual(['Existing', 'New']);
    });
    expect(dataSource.listAnnotations).toHaveBeenCalledTimes(2);
  });

  it('refreshes the list after updating', async () => {
    const original = makeAnnotation({ title: 'Before', version: 1 });
    const dataSource = fakeDataSource([original]);
    dataSource.updateAnnotation.mockImplementation((id, input) => {
      dataSource.listAnnotations.mockResolvedValue([{ ...original, ...input, id, version: 2 }]);
      return Promise.resolve({ ...original, ...input, version: 2 });
    });
    const { result } = renderAnnotations(dataSource);
    await waitFor(() => {
      expect(result.current.list.data).toHaveLength(1);
    });

    await act(() =>
      result.current.mutations.update.mutateAsync({
        id: original.id,
        input: { title: 'After', body: null, severity: 'Medium', status: 'Resolved', version: 1 },
      }),
    );

    await waitFor(() => {
      expect(result.current.list.data?.[0]).toMatchObject({
        title: 'After',
        status: 'Resolved',
        version: 2,
      });
    });
  });

  it('refreshes the list when an update conflicts', async () => {
    const original = makeAnnotation();
    const dataSource = fakeDataSource([original]);
    dataSource.updateAnnotation.mockRejectedValue(new ApiError(409));
    const { result } = renderAnnotations(dataSource);
    await waitFor(() => {
      expect(result.current.list.isSuccess).toBe(true);
    });

    await act(async () => {
      await result.current.mutations.update
        .mutateAsync({
          id: original.id,
          input: { title: 'Stale', body: null, severity: 'Low', status: 'Open', version: 1 },
        })
        .catch(() => undefined);
    });

    await waitFor(() => {
      expect(dataSource.listAnnotations).toHaveBeenCalledTimes(2);
    });
    expect(result.current.mutations.update.error).toBeInstanceOf(ApiError);
  });

  it('refreshes the list after deleting', async () => {
    const doomed = makeAnnotation({ title: 'Doomed' });
    const dataSource = fakeDataSource([doomed, makeAnnotation({ title: 'Kept' })]);
    const { result } = renderAnnotations(dataSource);
    await waitFor(() => {
      expect(result.current.list.data).toHaveLength(2);
    });

    await act(() => result.current.mutations.remove.mutateAsync(doomed.id));

    await waitFor(() => {
      expect(result.current.list.data?.map((a) => a.title)).toEqual(['Kept']);
    });
  });
});
