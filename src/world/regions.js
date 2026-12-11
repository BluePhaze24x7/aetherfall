// Overworld regions: hand-feel, procedural layout. Each region is a large
// terrain area with instanced flora/rocks, spawn groups, chests, a guardian
// arena, and (mountain only) cave entrances leading to interior sub-areas.
import * as THREE from 'three';
import { RNG } from '../utils/rng.js';
import { fbm2D, noise2D, clamp } from '../utils/math.js';

const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};
import { stdMat } from './geometry.js';
import { buildPortal, animatePortal } from '../entities/models.js';

const SEG = 120;      // terrain segments
const SIZE = 260;     // terrain size in world units

// ---------------------------------------------------------------- helpers

function terrainMesh(size, seg, heightFn, colorFn) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, heightFn(x, z));
    colorFn(x, z, c);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  mesh.receiveShadow = true;
  return mesh;
}

function instancedScatter(count, place, mesh) {
  const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, count);
  im.castShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  let n = 0;
  for (let i = 0; i < count * 4 && n < count; i++) {
    const r = place(p, s, q);
    if (!r) continue;
    m.compose(p, q, s);
    im.setMatrixAt(n++, m);
  }
  im.count = n;
  return im;
}

function makeTreeGeoParts() {
  return {
    trunk: new THREE.CylinderGeometry(0.35, 0.55, 3.2, 6),
    leaf: new THREE.IcosahedronGeometry(1.9, 0),
  };
}

function buildForestTree(rng) {
  const g = new THREE.Group();
  const parts = makeTreeGeoParts();
  const trunk = new THREE.Mesh(parts.trunk, stdMat(0x4a3626));
  trunk.position.y = 1.6; trunk.castShadow = true;
  const leafColors = [0x2a6a4a, 0x3a8a5a, 0x2a7a6a, 0x4a9a5a];
  for (let i = 0; i < 3; i++) {
    const blob = new THREE.Mesh(parts.leaf, stdMat(rng.pick(leafColors), { emissive: 0x1a4a3a, emissiveIntensity: 0.25 }));
    blob.position.set(rng.float(-0.8, 0.8), rng.float(3.4, 4.6), rng.float(-0.8, 0.8));
    blob.scale.setScalar(rng.float(0.8, 1.3));
    blob.castShadow = true;
    g.add(blob);
  }
  g.add(trunk);
  return g;
}

function scatterPoints(count, heightFn, radius, rng) {
  const pts = [];
  for (let i = 0; i < count * 3 && pts.length < count; i++) {
    const a = rng.float(0, Math.PI * 2);
    const r = Math.sqrt(rng.float(0, 1)) * radius;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!placeOk(x, z)) continue;
    pts.push({ x, z, y: heightFn(x, z) });
  }
  return pts;
}

function fireflies(count, heightFn, radius, color) {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radius;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    positions[i * 3] = x;
    positions[i * 3 + 1] = heightFn(x, z) + 0.6 + Math.random() * 4;
    positions[i * 3 + 2] = z;
    phases[i] = Math.random() * 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color, size: 0.18, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geo, mat);
  points.userData.update = (dt, time) => {
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] += Math.sin(time * 1.2 + phases[i]) * dt * 0.5;
      arr[i * 3] += Math.cos(time * 0.4 + phases[i]) * dt * 0.3;
      arr[i * 3 + 2] += Math.sin(time * 0.3 + phases[i] * 1.4) * dt * 0.3;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return points;
}

// Each region builder keeps its exclusion mask so props avoid the boss arena
// and clearings. Set by the builder before scattering.
let _placeMask = null;
function setPlaceMask(fn) { _placeMask = fn; }
function placeOk(x, z) { return _placeMask ? _placeMask(x, z) : true; }

// ---------------------------------------------------------------- forest

function buildForest(game, seed) {
  const rng = new RNG(seed + ':forest');
  const g = new THREE.Group();
  const R = SIZE / 2 - 12;                    // playable radius
  const pond = { x: rng.float(-40, 40), z: rng.float(-40, 40), r: 14 };
  const arena = { x: rng.float(-60, 60), z: rng.float(-60, 60), r: 16 };

  const heightFn = (x, z) => {
    // fbm2D centers around -0.5; normalize to [0,1]
    let h = (fbm2D(x * 0.014 + 7, z * 0.014 + 3, 4, 31) + 0.5) * 7 - 2;
    // flatten arena + pond
    const dA = Math.hypot(x - arena.x, z - arena.z);
    h -= smoothstep(arena.r + 10, arena.r - 4, dA) * 3.5;
    const dP = Math.hypot(x - pond.x, z - pond.z);
    h -= smoothstep(pond.r + 8, pond.r - 2, dP) * 4.5;
    return h;
  };

  const cFloor = new THREE.Color(0x2e4a34);
  const cMoss = new THREE.Color(0x3f6a4a);
  const cPath = new THREE.Color(0x5a7a4a);
  const cWater = new THREE.Color(0x2a5a6a);
  const ground = terrainMesh(SIZE, SEG, heightFn, (x, z, c) => {
    const t = (noise2D(x * 0.08, z * 0.08, 9) + 1) / 2;
    c.copy(cFloor).lerp(cMoss, t);
    const patch = noise2D(x * 0.3, z * 0.3, 21);
    if (patch > 0.55) c.lerp(cPath, 0.5);
    const dP = Math.hypot(x - pond.x, z - pond.z);
    if (dP < pond.r) c.lerp(cWater, 0.8);
  });
  g.add(ground);

  // pond water disc
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(pond.r - 1, 28),
    new THREE.MeshStandardMaterial({ color: 0x3a8aa8, transparent: true, opacity: 0.75, roughness: 0.2, metalness: 0.1 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(pond.x, heightFn(pond.x, pond.z) + 0.4, pond.z);
  g.add(water);

  // exclusion: arena, pond, spawn
  const spawn = { x: 0, z: SIZE / 2 - 26 };
  setPlaceMask((x, z) => {
    if (Math.hypot(x - arena.x, z - arena.z) < arena.r + 3) return false;
    if (Math.hypot(x - pond.x, z - pond.z) < pond.r + 3) return false;
    if (Math.hypot(x - spawn.x, z - spawn.z) < 8) return false;
    return true;
  });

  // trees (instanced-ish: two instanced meshes trunk+canopy)
  const treeRng = rng.fork();
  const treePts = scatterPoints(320, heightFn, R, treeRng);
  const trunkGeo = new THREE.CylinderGeometry(0.38, 0.6, 3.4, 6);
  const trunkMat = stdMat(0x4a3626);
  const canopies = [0x2a6a4a, 0x3a8a5a, 0x2a7a6a, 0x4a9a5a].map((c) => ({
    pts: [], i: 0,
    mesh: new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.0, 0), stdMat(c, { emissive: 0x1a4a3a, emissiveIntensity: 0.3 }), 120),
  }));
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treePts.length);
  trunkMesh.castShadow = true;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s3 = new THREE.Vector3();
  const p3 = new THREE.Vector3();
  treePts.forEach((pt, i) => {
    const sc = 0.8 + treeRng.float(0, 0.7);
    p3.set(pt.x, pt.y + 1.7 * sc, pt.z); s3.set(sc, sc, sc); q.identity();
    m4.compose(p3, q, s3); trunkMesh.setMatrixAt(i, m4);
    const bucket = canopies[Math.floor(treeRng.float(0, canopies.length)) % canopies.length];
    if (bucket.i < bucket.mesh.instanceMatrix.count) {
      p3.set(pt.x, pt.y + 3.9 * sc, pt.z); s3.setScalar(sc * (0.9 + treeRng.float(0, 0.4)));
      m4.compose(p3, q, s3); bucket.mesh.setMatrixAt(bucket.i++, m4);
    }
  });
  trunkMesh.count = treePts.length;
  g.add(trunkMesh);
  for (const b of canopies) { b.mesh.count = b.i; b.mesh.castShadow = true; g.add(b.mesh); }

  // glowing mushrooms
  const shroomPts = scatterPoints(160, heightFn, R, rng.fork());
  const shroomMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.26, 0.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x5affd2, emissive: 0x2aff9a, emissiveIntensity: 0.9, roughness: 0.5 }),
    shroomPts.length
  );
  shroomPts.forEach((pt, i) => {
    const sc = 0.6 + Math.random() * 1.4;
    p3.set(pt.x, pt.y + 0.3 * sc, pt.z); s3.set(sc, sc, sc); q.identity();
    m4.compose(p3, q, s3); shroomMesh.setMatrixAt(i, m4);
  });
  g.add(shroomMesh);

  // fairy-light fireflies
  const flies = fireflies(240, heightFn, R, 0x9affd9);
  g.add(flies);

  // spawn groups
  const spawnPlan = [];
  const groupCenters = scatterPoints(9, heightFn, R - 20, rng.fork());
  const forestMobs = ['treant', 'sprite', 'direwolf'];
  groupCenters.forEach((c, gi) => {
    const kind = gi % forestMobs.length;
    const n = gi % 3 === 0 ? 5 : 3;
    const mob = forestMobs[kind];
    for (let k = 0; k < n; k++) {
      const a = rng.float(0, Math.PI * 2), r = rng.float(2, 8);
      const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
      spawnPlan.push({ x, z, mob, elite: rng.chance(0.12), group: spawnPlan.length });
    }
  });
  // re-index groups so each cluster is one group (set in loop above is wrong; redo)
  for (let i = 0; i < spawnPlan.length; i++) spawnPlan[i].group = Math.floor(i / 4);

  // chests
  const chestPositions = scatterPoints(4, heightFn, R - 30, rng.fork()).map((p) => ({ x: p.x, z: p.z }));

  // exit portal near spawn
  const portal = buildPortal(0x57ffc2, 1.5);
  portal.position.set(spawn.x, heightFn(spawn.x, spawn.z), spawn.z);
  g.add(portal);

  // guardian arena shrine
  const shrine = buildShrine(0x7dff8a, heightFn(arena.x, arena.z));
  shrine.position.set(arena.x, heightFn(arena.x, arena.z), arena.z);
  g.add(shrine);

  _placeMask = null;
  return {
    name: 'Verdant Heart',
    group: g,
    bounds: { minX: -R, maxX: R, minZ: -R, maxZ: R },
    heightAt: heightFn,
    collide: makeTerrainCollide(heightFn),
    portals: [{ mesh: portal, x: spawn.x, z: spawn.z }],
    interactables: [],
    spawnPoint: { x: spawn.x, z: spawn.z },
    spawnPlan, chestPositions,
    bossPos: arena, bossArena: arena.r,
    ilvl: 6,
    mobDepth: 2,
    theme: { boss: 'treantKing', fog: 0x1a3a2a, ground: 0x2e4a34, wall: 0x3a5a4a, ambient: 0x8affc9, sunColor: 0xcfe8b0 },
    update(dt, time) {
      flies.userData.update(dt, time);
      animatePortal(portal, dt, time);
      water.position.y = heightFn(pond.x, pond.z) + 0.4 + Math.sin(time * 0.8) * 0.05;
    },
  };
}

// ---------------------------------------------------------------- swamp

function buildSwamp(game, seed) {
  const rng = new RNG(seed + ':swamp');
  const g = new THREE.Group();
  const R = SIZE / 2 - 12;
  const arena = { x: rng.float(-60, 60), z: rng.float(-60, 60), r: 16 };
  const pools = [];
  for (let i = 0; i < 7; i++) pools.push({ x: rng.float(-R + 30, R - 30), z: rng.float(-R + 30, R - 30), r: rng.float(6, 12), dmg: 6 });

  const heightFn = (x, z) => {
    let h = (fbm2D(x * 0.02 + 40, z * 0.02 + 9, 4, 57) + 0.5) * 3.6 - 1.0;
    // sink the bog
    const bog = (noise2D(x * 0.05, z * 0.05, 3) + 1) / 2;
    h -= bog * 1.0;
    for (const p of pools) {
      const d = Math.hypot(x - p.x, z - p.z);
      h -= smoothstep(p.r + 4, p.r - 2, d) * 2.2;
    }
    const dA = Math.hypot(x - arena.x, z - arena.z);
    h -= smoothstep(arena.r + 8, arena.r - 4, dA) * 2.6;
    return h;
  };

  const cMud = new THREE.Color(0x3a4430);
  const cSlime = new THREE.Color(0x4a5a2a);
  const cWater = new THREE.Color(0x2a4a3a);
  const ground = terrainMesh(SIZE, SEG, heightFn, (x, z, c) => {
    const t = (noise2D(x * 0.12, z * 0.12, 13) + 1) / 2;
    c.copy(cMud).lerp(cSlime, t);
    for (const p of pools) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.r) { c.lerp(cWater, 0.85); return; }
    }
    if (noise2D(x * 0.4, z * 0.4, 33) > 0.7) c.lerp(cSlime, 0.4);
  });
  g.add(ground);

  // pool water discs (damage zones handled in update via world.hazards)
  const poolMeshes = [];
  for (const p of pools) {
    const wm = new THREE.Mesh(
      new THREE.CircleGeometry(p.r - 0.5, 20),
      new THREE.MeshStandardMaterial({ color: 0x4a6a30, transparent: true, opacity: 0.8, roughness: 0.3, emissive: 0x2a4a10, emissiveIntensity: 0.4 })
    );
    wm.rotation.x = -Math.PI / 2;
    wm.position.set(p.x, heightFn(p.x, p.z) + 0.35, p.z);
    g.add(wm); poolMeshes.push(wm);
  }

  // reeds + dead trees
  setPlaceMask((x, z) => {
    if (Math.hypot(x - arena.x, z - arena.z) < arena.r + 3) return false;
    for (const p of pools) if (Math.hypot(x - p.x, z - p.z) < p.r + 2) return false;
    if (Math.hypot(x, z - (SIZE / 2 - 26)) < 8) return false;
    return true;
  });
  const spawn = { x: 0, z: SIZE / 2 - 26 };
  const reedPts = scatterPoints(420, heightFn, R, rng.fork());
  const reedMesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.06, 2.4, 4),
    stdMat(0x5a6a3a),
    reedPts.length
  );
  const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const s3 = new THREE.Vector3(); const p3 = new THREE.Vector3();
  reedPts.forEach((pt, i) => {
    const sc = 0.7 + Math.random() * 0.9;
    q.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.2, Math.random() * Math.PI, (Math.random() - 0.5) * 0.2));
    p3.set(pt.x, pt.y + 1.1 * sc, pt.z); s3.set(sc, sc, sc);
    m4.compose(p3, q, s3); reedMesh.setMatrixAt(i, m4);
  });
  g.add(reedMesh);

  // dead trees (croaked cones + trunk)
  const deadPts = scatterPoints(60, heightFn, R, rng.fork());
  const deadTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.5, 4.4, 5), stdMat(0x3a3226), deadPts.length);
  deadTrunk.castShadow = true;
  deadPts.forEach((pt, i) => {
    const sc = 0.8 + Math.random() * 0.8;
    p3.set(pt.x, pt.y + 2.2 * sc, pt.z); s3.set(sc, sc, sc);
    q.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.3, Math.random() * Math.PI, (Math.random() - 0.5) * 0.3));
    m4.compose(p3, q, s3); deadTrunk.setMatrixAt(i, m4);
  });
  g.add(deadTrunk);

  // murky mist layer
  const mist = fireflies(320, heightFn, R, 0x8aa86a);
  mist.material.size = 0.5; mist.material.opacity = 0.22;
  mist.userData.update2 = mist.userData.update; // slower drift below
  mist.userData.update = (dt, time) => {
    const arr = mist.geometry.attributes.position.array;
    for (let i = 0; i < 320; i++) {
      arr[i * 3] += Math.cos(time * 0.15 + i) * dt * 0.8;
      arr[i * 3 + 1] += Math.sin(time * 0.4 + i * 1.7) * dt * 0.2;
    }
    mist.geometry.attributes.position.needsUpdate = true;
  };
  g.add(mist);
  // will-o-wisp sparks
  const wisps = fireflies(120, heightFn, R, 0xb4ff4a);
  g.add(wisps);

  // spawn groups
  const spawnPlan = [];
  const centers = scatterPoints(10, heightFn, R - 20, rng.fork());
  const swampMobs = ['leech', 'boggart', 'mudfiend', 'yaoccho'];
  centers.forEach((c) => {
    const mob = rng.pick(swampMobs);
    const n = mob === 'leech' ? 5 : 3;
    for (let k = 0; k < n; k++) {
      const a = rng.float(0, Math.PI * 2), r = rng.float(2, 7);
      spawnPlan.push({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, mob, elite: rng.chance(0.14), group: -1 });
    }
  });
  for (let i = 0; i < spawnPlan.length; i++) spawnPlan[i].group = Math.floor(i / 4);

  const chestPositions = scatterPoints(4, heightFn, R - 30, rng.fork()).map((p) => ({ x: p.x, z: p.z }));

  const portal = buildPortal(0x9fd44a, 1.5);
  portal.position.set(spawn.x, heightFn(spawn.x, spawn.z), spawn.z);
  g.add(portal);

  const shrine = buildShrine(0xb4ff4a, heightFn(arena.x, arena.z));
  shrine.position.set(arena.x, heightFn(arena.x, arena.z), arena.z);
  g.add(shrine);

  _placeMask = null;
  return {
    name: 'Mirefen Mire',
    group: g,
    bounds: { minX: -R, maxX: R, minZ: -R, maxZ: R },
    heightAt: heightFn,
    collide: makeTerrainCollide(heightFn),
    portals: [{ mesh: portal, x: spawn.x, z: spawn.z }],
    interactables: [],
    spawnPoint: { x: spawn.x, z: spawn.z },
    spawnPlan, chestPositions,
    bossPos: arena, bossArena: arena.r,
    ilvl: 10,
    mobDepth: 3,
    hazards: pools, // poison pools tick damage in game.js
    theme: { boss: 'mireMother', fog: 0x2a3a20, ground: 0x3a4430, wall: 0x4a5a3a, ambient: 0xb4ff9a, sunColor: 0xd8e8a8 },
    update(dt, time) {
      mist.userData.update(dt, time);
      wisps.userData.update(dt, time);
      animatePortal(portal, dt, time);
      for (let i = 0; i < poolMeshes.length; i++) {
        poolMeshes[i].material.emissiveIntensity = 0.35 + Math.sin(time * 1.6 + i) * 0.15;
      }
    },
  };
}

// ---------------------------------------------------------------- mountain

function mountainHeight(seedRng) {
  const ox = seedRng.float(0, 100), oz = seedRng.float(0, 100);
  return (x, z) => {
    // ridged fbm for crags + broad valley falloff at edges
    const r = Math.abs(fbm2D(x * 0.012 + ox, z * 0.012 + oz, 5, 77) + 0.5) * 2;
    let h = (1 - r * 2.0) * 16;
    h += (fbm2D(x * 0.05 + ox, z * 0.05 + oz, 3, 91) + 0.5) * 3;
    const d = Math.max(Math.abs(x), Math.abs(z)) / (SIZE / 2);
    h *= 1 - smoothstep(0.72, 1.0, d); // sink near boundary
    return h;
  };
}

function buildMountain(game, seed) {
  const seedRng = new RNG(seed + ':peaks');
  const rng = seedRng;
  const g = new THREE.Group();
  const R = SIZE / 2 - 14;
  const heightFn = mountainHeight(rng);

  const arena = { x: rng.float(-40, 40), z: rng.float(-70, -20), r: 15 }; // summit-ish
  // carve the summit arena flat
  const arenaBase = heightFn(arena.x, arena.z);
  const flat = (x, z) => {
    let h = heightFn(x, z);
    const d = Math.hypot(x - arena.x, z - arena.z);
    h = h * (1 - smoothstep(arena.r + 6, arena.r - 3, d)) + arenaBase * smoothstep(arena.r + 6, arena.r - 3, d);
    return h;
  };

  // three cave entrances on moderate slopes
  const caveSlots = [];
  for (let i = 0; i < 3 * 6 && caveSlots.length < 3; i++) {
    const a = rng.float(0, Math.PI * 2);
    const r = rng.float(R * 0.45, R - 20);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - arena.x, z - arena.z) < arena.r + 14) continue;
    if (caveSlots.some((c) => Math.hypot(x - c.x, z - c.z) < 40)) continue;
    caveSlots.push({ x, z, y: flat(x, z) });
  }
  const keepFlat = (x, z) => {
    for (const c of caveSlots) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < 7) return flat(x, z) * (1 - smoothstep(7, 3, d)) + c.y * smoothstep(7, 3, d);
    }
    return flat(x, z);
  };

  const cRock = new THREE.Color(0x6a6a72);
  const cSnow = new THREE.Color(0xd8e2ea);
  const cGrass = new THREE.Color(0x4a5a44);
  const ground = terrainMesh(SIZE, SEG, keepFlat, (x, z, c) => {
    const h = keepFlat(x, z);
    c.copy(cGrass).lerp(cRock, clamp((h + 2) / 10, 0, 1));
    if (h > 9) c.lerp(cSnow, clamp((h - 9) / 6, 0, 1));
    if (noise2D(x * 0.2, z * 0.2, 41) > 0.72) c.lerp(cRock, 0.5);
  });
  g.add(ground);

  setPlaceMask((x, z) => {
    if (Math.hypot(x - arena.x, z - arena.z) < arena.r + 3) return false;
    for (const c of caveSlots) if (Math.hypot(x - c.x, z - c.z) < 6) return false;
    if (Math.hypot(x, z - (SIZE / 2 - 30)) < 9) return false;
    return true;
  });
  const spawn = { x: 0, z: SIZE / 2 - 30 };

  // rocks + pines
  const rockPts = scatterPoints(220, keepFlat, R, rng.fork());
  const rockMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stdMat(0x5a5a64, { roughness: 1 }), rockPts.length);
  rockMesh.castShadow = true;
  const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const s3 = new THREE.Vector3(); const p3 = new THREE.Vector3();
  rockPts.forEach((pt, i) => {
    q.setFromEuler(new THREE.Euler(Math.random(), Math.random() * Math.PI * 2, Math.random()));
    p3.set(pt.x, pt.y + 0.3, pt.z); s3.set(0.5 + Math.random() * 1.8, 0.4 + Math.random() * 1.2, 0.5 + Math.random() * 1.8);
    m4.compose(p3, q, s3); rockMesh.setMatrixAt(i, m4);
  });
  g.add(rockMesh);

  // pines only at lower elevations
  const pinePts = [];
  const pineAll = scatterPoints(260, keepFlat, R, rng.fork());
  for (const pt of pineAll) if (keepFlat(pt.x, pt.z) < 8) pinePts.push(pt);
  const pineTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.4, 2.6, 5), stdMat(0x3a2e22), pinePts.length);
  const pineTop = new THREE.InstancedMesh(new THREE.ConeGeometry(1.4, 3.6, 6), stdMat(0x2a5a44), pinePts.length);
  pineTrunk.castShadow = pineTop.castShadow = true;
  pinePts.forEach((pt, i) => {
    const sc = 0.8 + Math.random() * 0.9;
    p3.set(pt.x, pt.y + 1.3 * sc, pt.z); s3.set(sc, sc, sc); q.identity();
    m4.compose(p3, q, s3); pineTrunk.setMatrixAt(i, m4);
    p3.set(pt.x, pt.y + 3.6 * sc, pt.z);
    m4.compose(p3, q, s3); pineTop.setMatrixAt(i, m4);
  });
  g.add(pineTrunk, pineTop);

  // snow flurry ambient
  const snow = fireflies(300, keepFlat, R, 0xe8f2ff);
  snow.userData.update = (dt, time) => {
    const arr = snow.geometry.attributes.position.array;
    for (let i = 0; i < 300; i++) {
      arr[i * 3 + 1] -= dt * (1 + (i % 5) * 0.3);
      arr[i * 3] += Math.sin(time + i) * dt * 0.6;
      if (arr[i * 3 + 1] < keepFlat(arr[i * 3], arr[i * 3 + 2])) arr[i * 3 + 1] = keepFlat(arr[i * 3], arr[i * 3 + 2]) + 6 + Math.random() * 4;
    }
    snow.geometry.attributes.position.needsUpdate = true;
  };
  g.add(snow);

  // spawn groups — keep clear of the cave entrance clearings
  const spawnPlan = [];
  const centersRaw = scatterPoints(12, keepFlat, R - 16, rng.fork());
  const centers = centersRaw.filter((c) => !caveSlots.some((cs) => Math.hypot(c.x - cs.x, c.z - cs.z) < 12));
  const peakMobs = ['frostfang', 'stormcaller', 'skarn'];
  centers.forEach((c) => {
    const mob = rng.pick(peakMobs);
    const n = mob === 'frostfang' ? 4 : 3;
    for (let k = 0; k < n; k++) {
      const a = rng.float(0, Math.PI * 2), r = rng.float(2, 7);
      spawnPlan.push({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, mob, elite: rng.chance(0.16), group: -1 });
    }
  });
  for (let i = 0; i < spawnPlan.length; i++) spawnPlan[i].group = Math.floor(i / 4);

  const chestPositions = scatterPoints(4, keepFlat, R - 24, rng.fork()).map((p) => ({ x: p.x, z: p.z }));

  // cave entrances: dark arch + glow + label handled by game labels
  const caveEntrances = caveSlots.map((c, i) => {
    const eg = new THREE.Group();
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.8, 6, 12, Math.PI), stdMat(0x4a4438));
    arch.position.y = 0.2;
    const dark = new THREE.Mesh(new THREE.CircleGeometry(2.4, 16, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x05060a }));
    dark.position.y = 0.2;
    const glow = new THREE.PointLight(0x7ab8ff, 6, 14, 2);
    glow.position.set(0, 2, -1);
    eg.add(arch, dark, glow);
    eg.position.set(c.x, c.y, c.z);
    eg.rotation.y = rng.float(0, Math.PI * 2);
    g.add(eg);
    return { mesh: eg, x: c.x, z: c.z, y: c.y, index: i, radius: 3.2 };
  });

  const portal = buildPortal(0x7ab8ff, 1.5);
  portal.position.set(spawn.x, keepFlat(spawn.x, spawn.z), spawn.z);
  g.add(portal);

  // summit shrine
  const shrine = buildShrine(0xff9a4a, arenaBase);
  shrine.position.set(arena.x, arenaBase, arena.z);
  g.add(shrine);

  _placeMask = null;
  return {
    name: 'Skarnweld Peaks',
    group: g,
    bounds: { minX: -R, maxX: R, minZ: -R, maxZ: R },
    heightAt: keepFlat,
    collide: makeTerrainCollide(keepFlat),
    portals: [{ mesh: portal, x: spawn.x, z: spawn.z }],
    caveEntrances,
    interactables: [],
    spawnPoint: { x: spawn.x, z: spawn.z },
    spawnPlan, chestPositions,
    bossPos: arena, bossArena: arena.r,
    ilvl: 14,
    mobDepth: 4,
    theme: { boss: 'skarnWeld', fog: 0x3a4458, ground: 0x5a5a64, wall: 0x6a6a72, ambient: 0x9ab8e8, sunColor: 0xe8eeff },
    update(dt, time) {
      snow.userData.update(dt, time);
      animatePortal(portal, dt, time);
    },
  };
}

// ---------------------------------------------------------------- caves

const CAVE_NAMES = ['Skarnroot Warrens', 'Embershaft Hollow', 'The Whispering Deep'];

function buildCaveInteriorRaw(region, index, game, seed) {
  const rng = new RNG(`${seed}:${region}:cave${index}`);
  const g = new THREE.Group();
  const ROOMS = 7;
  const CELL = 16;

  // wandering room chain like dungeons but organic
  const rooms = [];
  let cx = 0, cz = 0;
  rooms.push({ x: 0, z: 0, r: 10 });
  let dir = rng.float(0, Math.PI * 2);
  for (let i = 1; i < ROOMS; i++) {
    dir += rng.float(-0.9, 0.9);
    const d = rng.float(18, 26);
    cx += Math.cos(dir) * d; cz += Math.sin(dir) * d;
    rooms.push({ x: cx, z: cz, r: rng.float(7, 11) });
  }
  const last = rooms[rooms.length - 1];

  const heightFn = (x, z) => {
    // rolling cave floor with ceiling-like rim near room edges
    let h = (fbm2D(x * 0.06, z * 0.06, 3, 61) + 0.5) * 1.4 - 0.3;
    let best = 999;
    for (const r of rooms) {
      const d = Math.hypot(x - r.x, z - r.z) - r.r;
      if (d < best) best = d;
    }
    if (best > 0) h += Math.min(best * 0.8, 6); // walls rise
    return h;
  };

  const cRock = new THREE.Color(0x4a4238);
  const cDeep = new THREE.Color(0x33302c);
  const ground = terrainMesh(360, 100, heightFn, (x, z, c) => {
    const t = (noise2D(x * 0.2, z * 0.2, 51) + 1) / 2;
    c.copy(cRock).lerp(cDeep, t);
    if (noise2D(x * 0.6, z * 0.6, 55) > 0.75) c.lerp(new THREE.Color(0x7ab8ff), 0.15);
  });
  g.add(ground);

  // stalagrites / crystal clusters
  const spikeMesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.6, 3, 5),
    stdMat(0x5a5248),
    220
  );
  const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const s3 = new THREE.Vector3(); const p3 = new THREE.Vector3();
  let sn = 0;
  for (const r of rooms) {
    const n = 20 + Math.floor(Math.random() * 14);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = r.r * (0.55 + Math.random() * 0.4);
      const x = r.x + Math.cos(a) * rr, z = r.z + Math.sin(a) * rr;
      q.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.3, Math.random() * Math.PI, (Math.random() - 0.5) * 0.3));
      const sc = 0.5 + Math.random() * 1.6;
      p3.set(x, heightFn(x, z) + 1.4 * sc, z); s3.set(sc, sc, sc);
      m4.compose(p3, q, s3);
      spikeMesh.setMatrixAt(sn++, m4);
    }
  }
  spikeMesh.count = sn; spikeMesh.castShadow = true;
  g.add(spikeMesh);

  // glowing crystals in a few rooms
  const crystalGeo = new THREE.OctahedronGeometry(0.5, 0);
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x7ab8ff, emissive: 0x3a6aff, emissiveIntensity: 1.2, roughness: 0.3 });
  for (const r of rooms) {
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = r.r * 0.7;
      const x = r.x + Math.cos(a) * rr, z = r.z + Math.sin(a) * rr;
      const cr = new THREE.Mesh(crystalGeo, crystalMat);
      cr.position.set(x, heightFn(x, z) + 0.5, z);
      cr.scale.setScalar(0.6 + Math.random() * 1.1);
      g.add(cr);
    }
    const light = new THREE.PointLight(0x5a8aff, 10, 18, 2);
    light.position.set(r.x, heightFn(r.x, r.z) + 3, r.z);
    g.add(light);
  }

  // spawn groups (cave-themed)
  const caveMobs = region === 'mountain' ? ['frostfang', 'stormcaller', 'skarn'] : ['treant', 'sprite', 'direwolf'];
  const spawnPlan = [];
  for (let i = 1; i < rooms.length; i++) {
    const r = rooms[i];
    const mob = rng.pick(caveMobs);
    const n = 3 + Math.floor(rng.float(0, 2));
    for (let k = 0; k < n; k++) {
      const a = rng.float(0, Math.PI * 2), rr = rng.float(0, r.r * 0.6);
      spawnPlan.push({ x: r.x + Math.cos(a) * rr, z: r.z + Math.sin(a) * rr, mob, elite: rng.chance(0.18), group: -1 });
    }
  }
  for (let i = 0; i < spawnPlan.length; i++) spawnPlan[i].group = Math.floor(i / 4);

  const chestPositions = [rooms[2], rooms[Math.min(3, rooms.length - 1)], rooms[rooms.length - 2]].map((r) => ({ x: r.x + rng.float(-3, 3), z: r.z + rng.float(-3, 3) }));

  // exit portal near the entrance room
  const portal = buildPortal(0x7ab8ff, 1.3);
  portal.position.set(rooms[0].x + 4, heightFn(rooms[0].x + 4, rooms[0].z), rooms[0].z);
  g.add(portal);

  // treasure hoard at the final chamber
  const hoardChest = { x: last.x + 5, z: last.z };
  chestPositions.push(hoardChest);
  // guardian of the deep
  spawnPlan.push({ x: last.x - 3, z: last.z, mob: 'skarn', elite: false, group: 99 });

  let minX = 999, maxX = -999, minZ = 999, maxZ = -999;
  for (const r of rooms) {
    minX = Math.min(minX, r.x - r.r); maxX = Math.max(maxX, r.x + r.r);
    minZ = Math.min(minZ, r.z - r.r); maxZ = Math.max(maxZ, r.z + r.r);
  }

  return {
    name: CAVE_NAMES[index % CAVE_NAMES.length],
    group: g,
    bounds: { minX, maxX, minZ, maxZ },
    heightAt: heightFn,
    collide: makeTerrainCollide(heightFn),
    portals: [{ mesh: portal, x: portal.position.x, z: portal.position.z }],
    interactables: [],
    spawnPoint: { x: rooms[0].x, z: rooms[0].z },
    spawnPlan, chestPositions,
    bossPos: null, bossArena: 0,
    ilvl: 12 + index * 2,
    mobDepth: 3,
    theme: { boss: null, fog: 0x10141e, ground: 0x4a4238, wall: 0x33302c, ambient: 0x6a7a9a, sunColor: 0x8ab8e8 },
    update(dt, time) {
      animatePortal(portal, dt, time);
      crystalMat.emissiveIntensity = 1.0 + Math.sin(time * 2) * 0.4;
    },
  };
}

// ---------------------------------------------------------------- shared

export const REGIONS = {
  forest: { id: 'forest', name: 'Verdant Heart', tagline: 'An ancient woodland, alive and watching', tier: 1, boss: { name: 'Rootbound Elder' } },
  swamp: { id: 'swamp', name: 'Mirefen Mire', tagline: 'Poison mist and hungry water', tier: 2, boss: { name: 'Mother of the Mire' } },
  mountain: { id: 'mountain', name: 'Skarnweld Peaks', tagline: 'Crag, snow, and buried hoards', tier: 3, boss: { name: 'Sky-Shatterer' } },
};

const BUILDERS = { forest: buildForest, swamp: buildSwamp, mountain: buildMountain };

export function buildRegion(region, game, seed) {
  const w = BUILDERS[region](game, seed);
  w.isRegion = true;
  return w;
}

export function buildCaveInterior(region, index, game, seed) {
  const w = buildCaveInteriorRaw(region, index, game, seed);
  w.isCave = true;
  return w;
}

function buildShrine(color, y) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3, 0.8, 8), stdMat(0x5a5a68));
  base.position.y = 0.4 + y * 0;
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.4, 0.8), stdMat(0x6a6a78));
  pillar.position.y = 3;
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.3 }));
  orb.position.y = 5.6;
  const light = new THREE.PointLight(color, 18, 26, 2);
  light.position.y = 5.6;
  g.add(base, pillar, orb, light);
  g.userData.orb = orb;
  g.update = (dt, time) => { orb.position.y = 5.6 + Math.sin(time * 1.4) * 0.2; light.intensity = 16 + Math.sin(time * 3) * 4; };
  return g;
}

// Terrain collision: push back up when slopes get too steep to climb.
function makeTerrainCollide(heightFn) {
  const eps = 0.6;
  return (pos, radius = 0.5) => {
    const h = heightFn(pos.x, pos.z);
    const hx = heightFn(pos.x + eps, pos.z) - heightFn(pos.x - eps, pos.z);
    const hz = heightFn(pos.x, pos.z + eps) - heightFn(pos.x, pos.z - eps);
    const slope = Math.hypot(hx, hz) / (2 * eps);
    return { steep: slope > 1.1, h };
  };
}

