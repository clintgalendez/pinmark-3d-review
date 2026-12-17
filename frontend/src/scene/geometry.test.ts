import { BoxGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { focusPose, placementFromHit, resolveModelUrl, viewCommandForKey } from './geometry';

describe('placementFromHit', () => {
  function hitRotatedBox() {
    // A 1 m cube, turned 90° about Z and moved up, so local and world normals differ.
    const mesh = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial());
    mesh.userData.partName = 'Motor housing';
    mesh.position.set(0, 2, 0);
    mesh.rotation.set(0, 0, Math.PI / 2);
    mesh.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(0.2, 2.1, 5), new Vector3(0, 0, -1));
    const [hit] = ray.intersectObject(mesh);
    if (!hit) throw new Error('expected a hit');
    return hit;
  }

  it('returns the world-space point, world-space normal and part name', () => {
    expect(placementFromHit(hitRotatedBox())).toEqual({
      position: { x: 0.2, y: 2.1, z: 0.5 },
      normal: { x: 0, y: 0, z: 1 },
      partName: 'Motor housing',
    });
  });

  it('keeps the normal perpendicular to the surface under non-uniform scale', () => {
    // A plane tilted 45° about Y, then stretched 2x along X: the surface tilts and the
    // correct normal tilts the other way, which only the normal matrix gets right.
    const geometry = new PlaneGeometry(1, 1).rotateY(Math.PI / 4);
    const mesh = new Mesh(geometry, new MeshBasicMaterial());
    mesh.scale.set(2, 1, 1);
    mesh.updateMatrixWorld(true);
    const [hit] = new Raycaster(new Vector3(0, 0, 5), new Vector3(0, 0, -1)).intersectObject(mesh);
    if (!hit) throw new Error('expected a hit');

    const normal = placementFromHit(hit)?.normal;
    const tangent = new Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2).applyMatrix4(mesh.matrixWorld);

    expect(normal?.x).toBeCloseTo(0.4472, 4);
    expect(normal?.z).toBeCloseTo(0.8944, 4);
    expect(new Vector3(normal?.x, normal?.y, normal?.z).dot(tangent)).toBeCloseTo(0, 4);
  });

  it('reports an unnamed part as null', () => {
    const hit = hitRotatedBox();
    hit.object.userData = {};

    expect(placementFromHit(hit)?.partName).toBeNull();
  });
});

describe('focusPose', () => {
  it('places the camera along the surface normal, looking at the point', () => {
    const pose = focusPose({ x: 1, y: 0.5, z: 0 }, { x: 0, y: 0, z: 2 }, 0.5);

    expect(pose.target).toEqual({ x: 1, y: 0.5, z: 0 });
    expect(pose.eye.x).toBeCloseTo(1);
    expect(pose.eye.y).toBeCloseTo(0.5);
    expect(pose.eye.z).toBeCloseTo(0.5);
  });

  it('tilts a straight-down view towards the front and keeps the distance', () => {
    const { eye } = focusPose({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 1);

    expect(eye.y).toBeGreaterThan(0.8);
    expect(eye.z).toBeGreaterThan(0.3);
    expect(Math.hypot(eye.x, eye.y, eye.z)).toBeCloseTo(1);
  });

  it('falls back to looking from above when the normal is zero', () => {
    const { eye } = focusPose({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1);

    expect(eye.y).toBeGreaterThan(0.8);
  });
});

describe('viewCommandForKey', () => {
  it.each([
    ['ArrowLeft', 'rotate'],
    ['ArrowDown', 'rotate'],
    ['+', 'zoom'],
    ['-', 'zoom'],
    ['0', 'reset'],
    ['Home', 'reset'],
  ])('maps %s to %s', (key, kind) => {
    expect(viewCommandForKey(key)?.kind).toBe(kind);
  });

  it('ignores keys the viewer does not handle', () => {
    expect(viewCommandForKey('Tab')).toBeNull();
    expect(viewCommandForKey('Enter')).toBeNull();
  });
});

describe('resolveModelUrl', () => {
  it('prefixes relative URLs with the base path', () => {
    expect(resolveModelUrl('models/a.glb', '/')).toBe('/models/a.glb');
    expect(resolveModelUrl('models/a.glb', '/pinmark-3d-review')).toBe(
      '/pinmark-3d-review/models/a.glb',
    );
  });

  it('leaves absolute and root-relative URLs alone', () => {
    expect(resolveModelUrl('https://cdn.example.test/a.glb', '/base/')).toBe(
      'https://cdn.example.test/a.glb',
    );
    expect(resolveModelUrl('/models/a.glb', '/base/')).toBe('/models/a.glb');
  });
});
