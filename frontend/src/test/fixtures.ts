import type { Annotation } from '../api/types';

let next = 1;

export function makeAnnotation(overrides: Partial<Annotation> = {}): Annotation {
  const n = next++;
  return {
    id: `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`,
    assetId: 'pump-skid',
    title: `Annotation ${n}`,
    body: null,
    partName: 'Base frame',
    severity: 'Medium',
    status: 'Open',
    position: { x: 0, y: 0.1, z: 0 },
    normal: { x: 0, y: 1, z: 0 },
    createdAt: '2026-12-01T09:00:00Z',
    updatedAt: '2026-12-01T09:00:00Z',
    version: 1,
    ...overrides,
  };
}
