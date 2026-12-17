// Generates the synthetic sample models in public/models from three.js primitives.
// Run with `npm run models:generate`. Output is deterministic, so CI can check it is up to date.
//
// Units are metres, Y is up, +Z is the front, and each model sits on Y = 0.
// Every mesh carries its display name in userData.partName (exported as glTF `extras`),
// because GLTFLoader rewrites spaces in node names. Part names and surface points used by
// the seed data (backend SampleData.cs and the demo seed) must stay in sync with this file.

import { mkdir, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// shortcut: Node has no FileReader; GLTFExporter only calls readAsArrayBuffer for binary output.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    void blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
};

const QUARTER_TURN = Math.PI / 2;

const material = (name, color, metalness = 0.2, roughness = 0.6) =>
  new THREE.MeshStandardMaterial({ name, color, metalness, roughness });

const palette = {
  steel: material('Painted steel', 0x4b6584, 0.4, 0.5),
  motor: material('Motor blue', 0x2d6cdf, 0.3, 0.45),
  safety: material('Safety yellow', 0xf5b700, 0.1, 0.6),
  cast: material('Cast iron', 0x6b6f76, 0.6, 0.55),
  pipe: material('Pipe grey', 0x9aa5b1, 0.7, 0.35),
  panel: material('Panel grey', 0xd5d8dc, 0.1, 0.7),
  carbon: material('Carbon fibre', 0x22252a, 0.3, 0.4),
  battery: material('Battery red', 0xc0392b, 0.1, 0.6),
  prop: material('Propeller white', 0xecf0f1, 0.0, 0.5),
};

function part(name, geometry, mat, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = name;
  mesh.userData.partName = name;
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  return mesh;
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cylinder = (radius, length, segments = 32) =>
  new THREE.CylinderGeometry(radius, radius, length, segments);

/** A skid-mounted pump: motor on the left, pump on the right, about 2.0 × 1.0 × 0.8 m. */
function pumpSkid() {
  const group = new THREE.Group();
  group.name = 'Pump skid PS-200';
  group.add(
    // Top face at y = 0.1 (seed: "Base frame" at 0.9, 0.1, 0.3).
    part('Base frame', box(2.0, 0.1, 0.8), palette.steel, [0, 0.05, 0]),
    part('Motor feet', box(0.5, 0.08, 0.36), palette.steel, [-0.45, 0.14, 0]),
    // Axis along X at y = 0.4, radius 0.22 (seed: "Motor housing" front at -0.45, 0.4, 0.22).
    part(
      'Motor housing',
      cylinder(0.22, 0.7),
      palette.motor,
      [-0.45, 0.4, 0],
      [0, 0, QUARTER_TURN],
    ),
    part(
      'Motor fan cover',
      cylinder(0.2, 0.12),
      palette.steel,
      [-0.86, 0.4, 0],
      [0, 0, QUARTER_TURN],
    ),
    part(
      'Drive shaft',
      cylinder(0.03, 0.43, 16),
      palette.pipe,
      [0.115, 0.4, 0],
      [0, 0, QUARTER_TURN],
    ),
    // Top face at y = 0.525 (seed: "Coupling guard" at 0.05, 0.525, 0).
    part('Coupling guard', box(0.2, 0.25, 0.3), palette.safety, [0.05, 0.4, 0]),
    part('Pump pedestal', box(0.3, 0.05, 0.3), palette.steel, [0.45, 0.125, 0]),
    part('Pump casing', cylinder(0.25, 0.24), palette.cast, [0.45, 0.4, 0], [0, 0, QUARTER_TURN]),
    part('Discharge pipe', cylinder(0.07, 0.4), palette.pipe, [0.45, 0.785, 0]),
    // Top face at y = 1.015 (seed: "Discharge flange" at 0.45, 1.015, 0).
    part('Discharge flange', cylinder(0.12, 0.03), palette.pipe, [0.45, 1.0, 0]),
    part('Suction pipe', cylinder(0.09, 0.4), palette.pipe, [0.77, 0.4, 0], [0, 0, QUARTER_TURN]),
    part(
      'Suction flange',
      cylinder(0.14, 0.03),
      palette.pipe,
      [0.985, 0.4, 0],
      [0, 0, QUARTER_TURN],
    ),
    part('Control panel post', cylinder(0.025, 0.5, 16), palette.steel, [-0.85, 0.35, -0.3]),
    part('Control panel', box(0.25, 0.3, 0.12), palette.panel, [-0.85, 0.75, -0.3]),
  );
  return group;
}

/** A four-arm drone frame, about 0.6 m across the propeller tips. */
function quadcopterFrame() {
  const group = new THREE.Group();
  group.name = 'Quadcopter frame QF-4';
  // Top face at y = 0.13.
  group.add(part('Center plate', box(0.2, 0.02, 0.2), palette.carbon, [0, 0.12, 0]));
  // Top face at y = 0.17 (seed: "Battery pack" at 0, 0.17, 0).
  group.add(part('Battery pack', box(0.16, 0.04, 0.08), palette.battery, [0, 0.15, 0]));

  // Motors sit on the diagonals, 0.28 m from the centre: (±0.198, ±0.198).
  const reach = 0.198;
  for (const [label, sx, sz] of [
    ['front-right', 1, 1],
    ['front-left', -1, 1],
    ['rear-right', 1, -1],
    ['rear-left', -1, -1],
  ]) {
    const x = sx * reach;
    const z = sz * reach;
    const yaw = Math.atan2(-z, x);
    group.add(
      part(
        `Arm ${label}`,
        box(0.28, 0.02, 0.03),
        palette.carbon,
        [x / 2, 0.12, z / 2],
        [0, yaw, 0],
      ),
      part(`Motor ${label}`, cylinder(0.025, 0.025), palette.cast, [x, 0.1425, z]),
      // Top face at y = 0.158 (seed: "Propeller front-right" at 0.198, 0.158, 0.198).
      part(`Propeller ${label}`, box(0.2, 0.003, 0.02), palette.prop, [x, 0.1565, z], [0, -yaw, 0]),
    );
  }

  for (const [label, sx] of [
    ['left', -1],
    ['right', 1],
  ]) {
    const x = sx * 0.08;
    group.add(
      part(
        `Landing skid ${label}`,
        cylinder(0.008, 0.24, 12),
        palette.carbon,
        [x, 0.008, 0],
        [QUARTER_TURN, 0, 0],
      ),
      part(`Landing strut ${label}`, cylinder(0.006, 0.11, 12), palette.carbon, [x, 0.065, 0]),
    );
  }

  // Front face at z = 0.1 (seed: "Camera gimbal" at 0, 0.05, 0.1).
  group.add(part('Camera gimbal', box(0.06, 0.06, 0.04), palette.carbon, [0, 0.05, 0.08]));
  return group;
}

async function exportGlb(object) {
  const result = await new GLTFExporter().parseAsync(object, { binary: true });
  return Buffer.from(result);
}

const outDir = new URL('../public/models/', import.meta.url);
await mkdir(outDir, { recursive: true });

for (const [file, build] of [
  ['pump-skid.glb', pumpSkid],
  ['quadcopter-frame.glb', quadcopterFrame],
]) {
  const bytes = await exportGlb(build());
  await writeFile(new URL(file, outDir), bytes);
  console.log(`${file}: ${(bytes.length / 1024).toFixed(1)} KB`);
}
