// Instanced prop registry: one template mesh per prop kind, tinted per biome.
// buildPropMesh(kind, def, glow) → THREE.InstancedMesh-ready template {geo, mat}
import * as THREE from 'three';
import { stdMat } from './geometry.js';

// Rotate a geometry so cylinder-like props lie on the ground (Y axis → X).
function lying(g) { g.rotateZ(Math.PI / 2); return g; }

// Each builder returns { geo, mat } where mat respects stdMat options.
const BUILDERS = {
  treeBroad: () => ({ geo: null, mat: null }), // handled specially (trunk+canopy)
  treeDark: () => ({ handled: 'treeDark' }),
  treeJungle: () => ({ handled: 'treeJungle' }),
  pine: () => ({
    trunk: { geo: new THREE.CylinderGeometry(0.2, 0.34, 2.4, 5), mat: stdMat(0x3a2e22) },
    top: { geo: new THREE.ConeGeometry(1.3, 3.4, 6), mat: stdMat(0x2a5a44) },
  }),
  pineSnow: () => ({
    trunk: { geo: new THREE.CylinderGeometry(0.2, 0.34, 2.4, 5), mat: stdMat(0x3a3228) },
    top: { geo: new THREE.ConeGeometry(1.3, 3.4, 6), mat: stdMat(0xc8dce8) },
  }),
  bush: () => ({ single: { geo: new THREE.IcosahedronGeometry(0.9, 0), mat: stdMat(0x3a6a44) } }),
  fern: () => ({ single: { geo: new THREE.ConeGeometry(0.7, 1.4, 5), mat: stdMat(0x2a5a34) } }),
  grassTuft: () => ({ single: { geo: new THREE.ConeGeometry(0.35, 0.9, 4), mat: stdMat(0x6a8a4a) } }),
  mushroom: (glow) => ({ single: { geo: new THREE.CylinderGeometry(0.16, 0.26, 0.6, 6), mat: stdMat(0xcfd8d0, { emissive: glow || 0x2aff9a, emissiveIntensity: 0.5 }) } }),
  orchid: () => ({ single: { geo: new THREE.OctahedronGeometry(0.35, 0), mat: stdMat(0x8a3a6a, { emissive: 0xff5ad9, emissiveIntensity: 0.8 }) } }),
  reed: () => ({ single: { geo: new THREE.ConeGeometry(0.06, 2.4, 4), mat: stdMat(0x5a6a3a) } }),
  seaweed: () => ({ single: { geo: new THREE.ConeGeometry(0.08, 1.6, 4), mat: stdMat(0x2a6a4a) } }),
  deadTree: () => ({
    trunk: { geo: new THREE.CylinderGeometry(0.25, 0.5, 4.4, 5), mat: stdMat(0x3a3226) },
  }),
  cactus: () => ({ single: { geo: new THREE.CapsuleGeometry(0.35, 1.6, 2, 6), mat: stdMat(0x4a7a3a) } }),
  palm: () => ({
    trunk: { geo: new THREE.CylinderGeometry(0.18, 0.3, 3.6, 5), mat: stdMat(0x7a5a34) },
    top: { geo: new THREE.ConeGeometry(1.5, 1.0, 6), mat: stdMat(0x3a8a4a) },
  }),
  rock: () => ({ single: { geo: new THREE.DodecahedronGeometry(1, 0), mat: stdMat(0x5a5a64) } }),
  boulderDesert: () => ({ single: { geo: new THREE.DodecahedronGeometry(1, 0), mat: stdMat(0x9a7a52) } }),
  basalt: () => ({ single: { geo: new THREE.CylinderGeometry(0.8, 1.0, 2.6, 6), mat: stdMat(0x32302e) } }),
  emberRock: (glow) => ({ single: { geo: new THREE.DodecahedronGeometry(0.8, 0), mat: stdMat(0x3a2c28, { emissive: glow || 0xff6a2a, emissiveIntensity: 0.6 }) } }),
  iceShard: (glow) => ({ single: { geo: new THREE.OctahedronGeometry(0.5, 0), mat: stdMat(0xb8d4e8, { emissive: glow || 0x9ad4ff, emissiveIntensity: 0.4 }) } }),
  crystal: (glow) => ({ single: { geo: new THREE.OctahedronGeometry(0.6, 0), mat: stdMat(0x6a6ad8, { emissive: glow || 0x3a6aff, emissiveIntensity: 0.9 }) } }),
  graveStone: () => ({ single: { geo: new THREE.BoxGeometry(0.7, 1.4, 0.25), mat: stdMat(0x55556a) } }),
  mesa: () => ({ single: { geo: new THREE.CylinderGeometry(1.6, 2.2, 3.4, 7), mat: stdMat(0x8a6244) } }),

  // ---- fine ground scatter (pass 3) ----
  flowerPatch: () => ({ single: { geo: new THREE.IcosahedronGeometry(0.28, 0), mat: stdMat(0xd86a9a, { emissive: 0xff4a8a, emissiveIntensity: 0.35 }) } }),
  pebbles: () => ({ single: { geo: new THREE.DodecahedronGeometry(0.32, 0), mat: stdMat(0x6a6a72) } }),
  stump: () => ({ single: { geo: new THREE.CylinderGeometry(0.5, 0.7, 0.8, 7), mat: stdMat(0x4a3a28) } }),
  logFallen: () => ({ single: { geo: lying(new THREE.CylinderGeometry(0.35, 0.4, 2.6, 6)), mat: stdMat(0x3a2e20) } }),
  bonePile: () => ({ single: { geo: new THREE.ConeGeometry(0.5, 0.7, 5), mat: stdMat(0xcfc9b8, { emissive: 0x9ae84a, emissiveIntensity: 0.15 }) } }),
  ruinPillar: () => ({ single: { geo: new THREE.CylinderGeometry(0.5, 0.65, 3.2, 6), mat: stdMat(0x7a7a86, { emissive: 0x3a4aff, emissiveIntensity: 0.08 }) } }),
  glowPod: (glow) => ({ single: { geo: new THREE.SphereGeometry(0.3, 8, 7), mat: stdMat(0x2a4a34, { emissive: glow || 0x4affa8, emissiveIntensity: 0.9 }) } }),
  skullRock: () => ({ single: { geo: new THREE.IcosahedronGeometry(0.55, 0), mat: stdMat(0x5a5a60) } }),
  driftwood: () => ({ single: { geo: lying(new THREE.CylinderGeometry(0.14, 0.22, 1.8, 5)), mat: stdMat(0x8a7a62) } }),
  duneGrass: () => ({ single: { geo: new THREE.ConeGeometry(0.22, 0.8, 4), mat: stdMat(0xa89a5a) } }),
  obsidianShard: (glow) => ({ single: { geo: new THREE.OctahedronGeometry(0.4, 0), mat: stdMat(0x1e1a24, { emissive: glow || 0xff4a2a, emissiveIntensity: 0.5 }) } }),
};

// Default fine-scatter decor per theme key, picked by the overworld from the
// dominant biome's ground family.
export const DECOR_KITS = {
  grassy: [
    { kind: 'flowerPatch', count: 130, scale: [0.5, 1.1] },
    { kind: 'pebbles', count: 110, scale: [0.5, 1.3] },
    { kind: 'stump', count: 26, scale: [0.7, 1.3] },
    { kind: 'logFallen', count: 20, scale: [0.7, 1.4] },
  ],
  darkWood: [
    { kind: 'glowPod', count: 120, scale: [0.5, 1.2], glow: 0x4affa8 },
    { kind: 'stump', count: 30, scale: [0.7, 1.4] },
    { kind: 'logFallen', count: 24, scale: [0.7, 1.4] },
    { kind: 'bonePile', count: 22, scale: [0.6, 1.2] },
  ],
  wetland: [
    { kind: 'driftwood', count: 60, scale: [0.6, 1.3] },
    { kind: 'bonePile', count: 40, scale: [0.6, 1.2] },
    { kind: 'pebbles', count: 70, scale: [0.5, 1.1] },
  ],
  arid: [
    { kind: 'duneGrass', count: 130, scale: [0.6, 1.3] },
    { kind: 'skullRock', count: 40, scale: [0.5, 1.2] },
    { kind: 'ruinPillar', count: 12, scale: [0.7, 1.6] },
  ],
  rocky: [
    { kind: 'pebbles', count: 140, scale: [0.4, 1.4] },
    { kind: 'skullRock', count: 45, scale: [0.5, 1.2] },
    { kind: 'ruinPillar', count: 10, scale: [0.7, 1.5] },
  ],
  volcanic: [
    { kind: 'obsidianShard', count: 90, scale: [0.5, 1.3], glow: 0xff4a2a },
    { kind: 'skullRock', count: 50, scale: [0.5, 1.2] },
  ],
  frozen: [
    { kind: 'pebbles', count: 90, scale: [0.4, 1.2] },
    { kind: 'glowPod', count: 50, scale: [0.4, 1.0], glow: 0x9ad4ff },
    { kind: 'stump', count: 20, scale: [0.6, 1.2] },
  ],
};

// Build the per-instance transforms for a biome prop def at scatter points.
// Returns array of THREE.InstancedMesh (one per instance-group needed).
export function buildPropInstances(kind, points, scaleRange, rng, glow) {
  const factory = BUILDERS[kind];
  if (!factory) return [];
  const spec = typeof factory === 'function' ? factory(glow) : factory;
  if (!spec) return [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const meshes = [];
  const make = (geo, mat, yOffset, xScale = s) => {
    const im = new THREE.InstancedMesh(geo, mat, points.length);
    im.castShadow = true;
    im.receiveShadow = false;
    points.forEach((pt, i) => {
      const sc = scaleRange ? scaleRange[0] + rng.float(0, scaleRange[1] - scaleRange[0]) : 1;
      s.set(sc, sc, sc);
      q.setFromEuler(new THREE.Euler(0, rng.float(0, Math.PI * 2), kind === 'reed' ? rng.float(-0.15, 0.15) : 0));
      p.set(pt.x, pt.y + yOffset * sc, pt.z);
      m4.compose(p, q, s);
      im.setMatrixAt(i, m4);
    });
    meshes.push(im);
    return im;
  };
  if (spec.single) {
    make(spec.single.geo, spec.single.mat, 0.1);
  } else {
    make(spec.trunk.geo, spec.trunk.mat, (spec.trunkH ?? 1.5));
    if (spec.top) make(spec.top.geo, spec.top.mat, (spec.topH ?? 3.6));
  }
  return meshes;
}

// Trees need trunk+canopy pairs with slight variety; handled here.
export function buildTreeInstances(variant, points, scaleRange, rng, palette) {
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const meshes = [];
  const specs = {
    treeBroad: { trunkGeo: new THREE.CylinderGeometry(0.38, 0.6, 3.4, 6), trunkMat: stdMat(0x4a3626), trunkH: 1.7, canopies: [stdMat(palette?.leaf1 || 0x2a6a4a), stdMat(palette?.leaf2 || 0x3a8a5a)] },
    treeDark: { trunkGeo: new THREE.CylinderGeometry(0.42, 0.7, 4.6, 6), trunkMat: stdMat(0x2a2218), trunkH: 2.3, canopies: [stdMat(0x1e3a26), stdMat(0x24462e)] },
    treeJungle: { trunkGeo: new THREE.CylinderGeometry(0.34, 0.56, 5.2, 6), trunkMat: stdMat(0x3a4a2a), trunkH: 2.6, canopies: [stdMat(0x2a7a3a), stdMat(0x3a8a4a)] },
    deadTree: { trunkGeo: new THREE.CylinderGeometry(0.25, 0.5, 4.4, 5), trunkMat: stdMat(0x3a3226), trunkH: 2.2, canopies: [] },
    palm: { trunkGeo: new THREE.CylinderGeometry(0.18, 0.3, 3.6, 5), trunkMat: stdMat(0x7a5a34), trunkH: 1.8, canopies: [stdMat(0x3a8a4a)] },
    pine: { trunkGeo: new THREE.CylinderGeometry(0.22, 0.4, 2.4, 5), trunkMat: stdMat(0x3a2c22), trunkH: 1.2, canopies: [stdMat(0x2a4a3a), stdMat(0x36584a)] },
    pineSnow: { trunkGeo: new THREE.CylinderGeometry(0.22, 0.4, 2.4, 5), trunkMat: stdMat(0x3a2c22), trunkH: 1.2, canopies: [stdMat(0xdfe8ea), stdMat(0x3a5a52)] },
  };
  const spec = specs[variant];
  if (!spec) return meshes;
  if (spec.trunkGeo) {
    const trunk = new THREE.InstancedMesh(spec.trunkGeo, spec.trunkMat, points.length);
    trunk.castShadow = true;
    points.forEach((pt, i) => {
      const sc = scaleRange[0] + rng.float(0, scaleRange[1] - scaleRange[0]);
      s.set(sc, sc, sc); q.identity();
      p.set(pt.x, pt.y + spec.trunkH * sc, pt.z);
      m4.compose(p, q, s);
      trunk.setMatrixAt(i, m4);
    });
    meshes.push(trunk);
  }
  for (const mat of spec.canopies) {
    const geo = variant === 'pine' || variant === 'palm'
      ? new THREE.ConeGeometry(1.3, 3.2, 6)
      : new THREE.IcosahedronGeometry(2.0, 0);
    const canopy = new THREE.InstancedMesh(geo, mat, points.length);
    canopy.castShadow = true;
    points.forEach((pt, i) => {
      const sc = scaleRange[0] + rng.float(0, scaleRange[1] - scaleRange[0]);
      s.set(sc, sc * 1.05, sc); q.identity();
      p.set(pt.x, pt.y + (variant === 'palm' ? 4.0 : variant === 'pine' ? 4.4 : 4.1) * sc, pt.z);
      m4.compose(p, q, s);
      canopy.setMatrixAt(i, m4);
    });
    meshes.push(canopy);
  }
  return meshes;
}

export const TREE_KINDS = new Set(['treeBroad', 'treeDark', 'treeJungle', 'deadTree', 'palm', 'pine', 'pineSnow']);
export { BUILDERS as PROP_KINDS };