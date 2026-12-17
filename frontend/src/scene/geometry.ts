import { type Intersection, Matrix3, Vector3 as ThreeVector3 } from 'three';
import type { Vector3 } from '../api/types';

/** Where a reviewer placed a pin: a world-space surface point, its normal, and the part hit. */
export interface Placement {
  position: Vector3;
  normal: Vector3;
  partName: string | null;
}

// Four decimals is a tenth of a millimetre; `|| 0` turns -0 into 0.
const round = (n: number) => Math.round(n * 10_000) / 10_000 || 0;
const toPlain = (v: ThreeVector3): Vector3 => ({ x: round(v.x), y: round(v.y), z: round(v.z) });

/** Converts a raycast hit on the model into a placement, with the face normal in world space. */
export function placementFromHit(hit: Intersection): Placement | null {
  if (!hit.face) return null;
  // The normal matrix (inverse transpose) keeps normals perpendicular under non-uniform scale.
  const normalMatrix = new Matrix3().getNormalMatrix(hit.object.matrixWorld);
  const normal = hit.face.normal.clone().applyMatrix3(normalMatrix).normalize();
  const partName: unknown = hit.object.userData.partName;
  return {
    position: toPlain(hit.point),
    normal: toPlain(normal),
    partName: typeof partName === 'string' ? partName : null,
  };
}

/** Camera position and target that look at a pin along its surface normal from `distance` away. */
export function focusPose(position: Vector3, normal: Vector3, distance: number) {
  const direction = new ThreeVector3(normal.x, normal.y, normal.z);
  if (direction.lengthSq() === 0) direction.set(0, 1, 0);
  direction.normalize();
  // Looking straight down or up leaves orbit controls without a defined azimuth, and a
  // three-quarter view reads better anyway, so tilt those views towards the front.
  if (Math.abs(direction.y) > 0.95) direction.set(0, Math.sign(direction.y), 0.6).normalize();
  return {
    eye: {
      x: position.x + direction.x * distance,
      y: position.y + direction.y * distance,
      z: position.z + direction.z * distance,
    },
    target: position,
  };
}

export type ViewCommand =
  | { kind: 'rotate'; azimuth: number; polar: number }
  | { kind: 'zoom'; direction: 1 | -1 }
  | { kind: 'reset' };

const STEP = Math.PI / 12; // 15 degrees

/** Keyboard bindings for the viewer; returns null for keys the viewer does not handle. */
export function viewCommandForKey(key: string): ViewCommand | null {
  switch (key) {
    case 'ArrowLeft':
      return { kind: 'rotate', azimuth: STEP, polar: 0 };
    case 'ArrowRight':
      return { kind: 'rotate', azimuth: -STEP, polar: 0 };
    case 'ArrowUp':
      return { kind: 'rotate', azimuth: 0, polar: -STEP };
    case 'ArrowDown':
      return { kind: 'rotate', azimuth: 0, polar: STEP };
    case '+':
    case '=':
      return { kind: 'zoom', direction: 1 };
    case '-':
    case '_':
      return { kind: 'zoom', direction: -1 };
    case '0':
    case 'Home':
      return { kind: 'reset' };
    default:
      return null;
  }
}

/** True when the browser can create a WebGL context. */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Resolves a model URL from the API against the app's base path (needed under GitHub Pages). */
export function resolveModelUrl(url: string, base = import.meta.env.BASE_URL): string {
  return /^([a-z][a-z\d+.-]*:|\/)/i.test(url) ? url : `${base.replace(/\/?$/, '/')}${url}`;
}
