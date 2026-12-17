import { vi } from 'vitest';
import { ApiError } from '../api/ApiError';
import type { DataSource } from '../api/DataSource';
import type { Annotation, Asset } from '../api/types';
import { makeAnnotation } from './fixtures';

export const testAssets: Asset[] = [
  {
    id: 'pump-skid',
    name: 'Pump skid PS-200',
    description: 'Synthetic.',
    modelUrl: 'models/pump-skid.glb',
  },
  {
    id: 'quadcopter-frame',
    name: 'Quadcopter frame QF-4',
    description: 'Synthetic.',
    modelUrl: 'models/quadcopter-frame.glb',
  },
];

/** An in-memory data source with the API's version checks, wrapped in spies. */
export function memoryDataSource(initial: Annotation[] = []) {
  let rows = [...initial];
  const find = (id: string) => {
    const found = rows.find((a) => a.id === id);
    if (!found) throw new ApiError(404, { title: 'Annotation not found.' });
    return found;
  };

  const source = {
    listAssets: vi.fn<DataSource['listAssets']>(() => Promise.resolve(testAssets)),
    listAnnotations: vi.fn<DataSource['listAnnotations']>((assetId) =>
      Promise.resolve(rows.filter((a) => a.assetId === assetId)),
    ),
    createAnnotation: vi.fn<DataSource['createAnnotation']>((assetId, input) => {
      const created = makeAnnotation({ ...input, assetId, status: 'Open' });
      rows = [...rows, created];
      return Promise.resolve(created);
    }),
    updateAnnotation: vi.fn<DataSource['updateAnnotation']>(async (id, input) => {
      await Promise.resolve();
      const current = find(id);
      if (current.version !== input.version)
        throw new ApiError(409, { title: 'The annotation was changed by someone else.' });
      const updated = { ...current, ...input, version: current.version + 1 };
      rows = rows.map((a) => (a.id === id ? updated : a));
      return updated;
    }),
    deleteAnnotation: vi.fn<DataSource['deleteAnnotation']>(async (id) => {
      await Promise.resolve();
      find(id);
      rows = rows.filter((a) => a.id !== id);
    }),
    /** Simulates another reviewer saving a change. */
    editBehindTheScenes(id: string, change: Partial<Annotation>) {
      rows = rows.map((a) => (a.id === id ? { ...a, ...change, version: a.version + 1 } : a));
    },
  } satisfies DataSource & Record<string, unknown>;
  return source;
}
