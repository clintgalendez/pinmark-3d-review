/** Wire types mirroring the API contract (see docs/decisions/0005-api-contract.md). */

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const STATUSES = ['Open', 'Resolved'] as const;
export type AnnotationStatus = (typeof STATUSES)[number];

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Asset {
  id: string;
  name: string;
  description: string;
  /** glTF binary URL, absolute or relative to the app's base path. */
  modelUrl: string;
}

export interface Annotation {
  id: string;
  assetId: string;
  title: string;
  body: string | null;
  partName: string | null;
  severity: Severity;
  status: AnnotationStatus;
  position: Vector3;
  normal: Vector3;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface CreateAnnotationInput {
  title: string;
  body: string | null;
  partName: string | null;
  severity: Severity;
  position: Vector3;
  normal: Vector3;
}

export interface UpdateAnnotationInput {
  title: string;
  body: string | null;
  severity: Severity;
  status: AnnotationStatus;
  /** The version the user edited; a stale version is rejected with 409. */
  version: number;
}

/** Field limits enforced by the API; the UI uses them for input constraints. */
export const LIMITS = { title: 120, body: 2000 } as const;
