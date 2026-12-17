import { Mesh, type Object3D, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import pumpSkidUrl from '../../public/models/pump-skid.glb?inline';
import quadcopterUrl from '../../public/models/quadcopter-frame.glb?inline';

async function load(dataUrl: string): Promise<Object3D> {
  const buffer = await (await fetch(dataUrl)).arrayBuffer();
  const gltf = await new GLTFLoader().parseAsync(buffer, '');
  gltf.scene.updateMatrixWorld(true);
  return gltf.scene;
}

function partNames(scene: Object3D) {
  const names: string[] = [];
  scene.traverse((o) => {
    if (o instanceof Mesh) names.push(String(o.userData.partName));
  });
  return names;
}

/** Casts a ray towards the surface along -normal and returns the first part it hits, if any. */
function partAt(scene: Object3D, point: Vector3, normal: Vector3) {
  const origin = point.clone().addScaledVector(normal, 0.05);
  const [hit] = new Raycaster(origin, normal.clone().negate()).intersectObject(scene, true);
  return hit && { part: String(hit.object.userData.partName), distance: hit.distance };
}

// Seed points mirror backend/src/Pinmark.Api/Data/SampleData.cs.
type Seed = [part: string, point: Vector3, normal: Vector3];
const UP = new Vector3(0, 1, 0);
const FRONT = new Vector3(0, 0, 1);

const models: [name: string, url: string, seeds: Seed[]][] = [
  [
    'pump skid',
    pumpSkidUrl,
    [
      ['Coupling guard', new Vector3(0.05, 0.525, 0), UP],
      ['Base frame', new Vector3(0.9, 0.1, 0.3), UP],
      ['Motor housing', new Vector3(-0.45, 0.4, 0.22), FRONT],
      ['Discharge flange', new Vector3(0.45, 1.015, 0), UP],
    ],
  ],
  [
    'quadcopter frame',
    quadcopterUrl,
    [
      ['Propeller front-right', new Vector3(0.198, 0.158, 0.198), UP],
      ['Battery pack', new Vector3(0, 0.17, 0), UP],
      ['Camera gimbal', new Vector3(0, 0.05, 0.1), FRONT],
    ],
  ],
];

describe.each(models)('%s sample model', (_, url, seedPoints) => {
  it('loads with a readable, unique name on every part', async () => {
    const names = partNames(await load(url));

    expect(names.length).toBeGreaterThan(5);
    expect(names.every((n) => /^[A-Z][a-z]+( [a-z-]+)*$/.test(n))).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(seedPoints)('has a visible %s surface at its seed point', async (part, point, normal) => {
    const hit = partAt(await load(url), point, normal);

    expect(hit?.part).toBe(part);
    expect(hit?.distance).toBeCloseTo(0.05, 4);
  });
});
