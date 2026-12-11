// Overworld kingdom builder: one walkable kingdom from the world map.
// Terrain is sampled through GLOBAL noise (offset by kingdom center) so the
// land surface continues seamlessly across kingdom borders. Biomes blend
// spatially inside the kingdom via a second global noise field.
import * as THREE from 'three';
import { RNG } from '../utils/rng.js';
import { clamp, noise2D, fbm2D } from '../utils/math.js';
import { KINGDOMS, KINGDOM_SIZE, KINGDOM_BY_ID } from '../data/worldmap.js';
import { BIOMES } from '../data/biomes.js';
import { buildVillage } from './village.js';
import { buildPortal, animatePortal } from '../entities/models.js';
import { buildPropInstances, buildTreeInstances, TREE_KINDS } from './props.js';
import { stdMat } from './geometry.js';

const HALF = KINGDOM_SIZE / 2;
const SKIRT = 12;                        // mesh overlap past the border line

// fbm2D centers around -0.5; normalize to [0,1].
const n01 = (v) => v + 0.5;

// ---------------------------------------------------------------- terrain
// All noise is GLOBAL: kingdom samplers agree exactly on shared coordinate
// space, so terrain, colors and prop heights match across kingdom borders.

export function makeGlobalTerrainFn(biomeA, biomeB, seedSalt) {
  const A = biomeA, B = biomeB;

  // biome weight field: >0.5 → biome A, else biome B, blended over ~30 units
  const weightAt = (x, z) => {
    const w = n01(noise2D(x * 0.004, z * 0.004, 5));
    return clamp((w - 0.5) * 6 + 0.5, 0, 1);
  };

  const heightA = (x, z) => terrainNoise(A, x, z, seedSalt);
  const heightB = (x, z) => terrainNoise(B, x, z, seedSalt);

  const heightAt = (x, z) => {
    const lw = weightAt(x, z);
    return heightA(x, z) * lw + heightB(x, z) * (1 - lw);
  };

  return { heightAt, weightAt, heightA, heightB };
}

function terrainNoise(biome, x, z, salt) {
  const { noise: n } = biome;
  const gx = x * n.scale, gz = z * n.scale;
  let h;
  if (n.ridged) {
    h = Math.abs(fbm2D(gx, gz, n.octaves, 77)) * 2.4;
  } else if (n.dune) {
    h = 1 - Math.abs(fbm2D(gx, gz, n.octaves, 31));
  } else {
    h = n01(fbm2D(gx, gz, n.octaves, 31));
  }
  return h * n.amp - n.amp * 0.45;
}

// Continental dispatcher: blends heights of the containing kingdom's cell with
// adjacent cells within a 26u border fade, so surfaces meet exactly lineally.
export function makeContinentalHeight(samplerFor) {
  // samplerFor(kingdomId) -> { heightAt, weightAt } (may create on demand)
  const FADE = 30;
  return (x, z) => {
    const id = gameCellIdAt(x, z);
    if (!id) return 0;
    const k = KINGDOM_BY_ID[id];
    const cx = k._cx, cz = k._cz;
    const base = samplerFor(id).heightAt(x, z);
    const dxr = HALF - Math.abs(x - cx);  // distance to vertical border
    const dzr = HALF - Math.abs(z - cz);  // distance to horizontal border
    if (dxr >= FADE && dzr >= FADE) return base;
    let blended = base;
    const dirs = [];
    if (dxr < FADE) dirs.push([Math.sign(x - cx), 0]);
    if (dzr < FADE) dirs.push([0, Math.sign(z - cz)]);
    for (const [dcx, dcz] of dirs) {
      const nid = gameIdAtGrid(k.row + dcz, k.col + dcx);
      if (!nid) continue;
      const other = samplerFor(nid).heightAt(x, z);
      const dist = dcx !== 0 ? dxr : dzr;
      const t = clamp((FADE - dist) / FADE, 0, 1);
      const sm = t * t * (3 - 2 * t) * 0.5; // max 50% influence at the seam
      blended = blended * (1 - sm) + other * sm;
    }
    return blended;
  };
}

// --- grid lookup (authored continent layout) ---
const OW_MAX_COL = Math.max(...KINGDOMS.map((k) => k.col));
const OW_MAX_ROW = Math.max(...KINGDOMS.map((k) => k.row));
const OW_GRID = {};
for (const k of KINGDOMS) OW_GRID[k.row + ',' + k.col] = k.id;

export function gameCellIdAt(x, z) {
  // kingdomCenter: coord = (col - (COLS - 1) / 2) * SIZE  →  col = coord/SIZE + (COLS - 1) / 2
  const col = Math.round(x / KINGDOM_SIZE + OW_MAX_COL / 2);
  const row = Math.round(z / KINGDOM_SIZE + OW_MAX_ROW / 2);
  return gameIdAtGrid(row, col);
}
function gameIdAtGrid(row, col) {
  return OW_GRID[row + ',' + col] || null;
}

// ---------------------------------------------------------------- weather

function makeWeather(kind, heightAt, radius, rng, accent) {
  const count = kind === 'snow' ? 320 : kind === 'ash' ? 260 : kind === 'rain' ? 340 : kind === 'mist' ? 300 : 200;
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const spanY = kind === 'rain' ? 24 : kind === 'mist' ? 3 : 8;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radius;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    positions[i * 3] = x;
    positions[i * 3 + 1] = heightAt(x, z) + 0.5 + Math.random() * spanY;
    positions[i * 3 + 2] = z;
    phases[i] = Math.random() * 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const colors = { none: 0xffffff, fireflies: 0x9affd9, mist: 0x8aa86a, snow: 0xe8f2ff, ash: 0xff9a6a, rain: 0x9ab8d8, spores: 0x7dff8a };
  const mat = new THREE.PointsMaterial({
    color: accent && kind === 'spores' ? accent : colors[kind] || 0xffffff,
    size: kind === 'mist' ? 0.6 : kind === 'rain' ? 0.1 : kind === 'snow' ? 0.2 : 0.16,
    transparent: true, opacity: kind === 'mist' ? 0.2 : 0.75, depthWrite: false,
    blending: kind === 'mist' || kind === 'rain' ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.userData.kind = kind;
  points.userData.update = (dt, time) => {
    const arr = geo.attributes.position.array;
    const k = kind;
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      if (k === 'snow' || k === 'ash') {
        arr[j + 1] -= dt * (k === 'ash' ? 1.2 : 1.6) * (1 + (i % 4) * 0.25);
        arr[j] += Math.sin(time * 0.8 + phases[i]) * dt * 0.7;
        if (arr[j + 1] < heightAt(arr[j], arr[j + 2])) arr[j + 1] += spanY;
      } else if (k === 'rain') {
        arr[j + 1] -= dt * 22;
        if (arr[j + 1] < heightAt(arr[j], arr[j + 2])) arr[j + 1] += spanY;
      } else if (k === 'mist') {
        arr[j] += Math.cos(time * 0.12 + phases[i]) * dt * 0.9;
        arr[j + 2] += Math.sin(time * 0.1 + phases[i] * 1.3) * dt * 0.9;
      } else { // fireflies / spores drift
        arr[j + 1] += Math.sin(time * 1.1 + phases[i]) * dt * 0.5;
        arr[j] += Math.cos(time * 0.35 + phases[i]) * dt * 0.35;
        arr[j + 2] += Math.sin(time * 0.3 + phases[i] * 1.4) * dt * 0.35;
      }
    }
    geo.attributes.position.needsUpdate = true;
  };
  return points;
}

// ---------------------------------------------------------------- hazards
// Pooled hazard zones (poison/lava/quicksand/heat/cold) from biome.def.hazard.

export function makeHazards(biome, heightAt, rng, village, exclude, count = 6) {
  const def = biome?.hazard;
  if (!def) return [];
  const out = [];
  for (let i = 0; i < count * 5 && out.length < count; i++) {
    const a = rng.float(0, Math.PI * 2);
    const r = rng.float(HALF * 0.3, HALF - 30);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - village.x, z - village.z) < village.radius + 20) continue;
    if (exclude && !exclude(x, z)) continue;
    out.push({ x, z, r: rng.float(5, 10), dmg: def.dmg, type: def.type, y: heightAt(x, z) });
  }
  return out;
}

export function hazardMeshColor(type) {
  return { poison: 0x4a6a30, lava: 0xff5a2a, heat: 0xc9a84a, cold: 0x9ad4ff, quicksand: 0x8a6a3a }[type] || 0x4a6a30;
}

// ---------------------------------------------------------------- village spot
// Villages sit at kingdom center, snapped to gentle terrain.

export function findVillageSpot(heightAt, centerX, centerZ, rng, neighborSpots) {
  // prefer flat low ground near center; fall back to center itself
  let best = { x: centerX, h: Infinity };
  for (let i = 0; i < 60; i++) {
    const a = rng.float(0, Math.PI * 2);
    const r = rng.float(0, 60);
    const x = centerX + Math.cos(a) * r, z = centerZ + Math.sin(a) * r;
    const h = heightAt(x, z);
    // flatness: sample slope around point
    const e = 6;
    const slope = Math.abs(heightAt(x + e, z) - heightAt(x - e, z)) + Math.abs(heightAt(x, z + e) - heightAt(x, z - e));
    const score = slope + Math.abs(h) * 0.05;
    if (score < best.h) best = { x: centerX + Math.cos(a) * r, z: centerZ + Math.sin(a) * r, h: score };
  }
  return { x: best.x, z: best.z };
}

// ---------------------------------------------------------------- builder

export function buildKingdom(kingdom, heightFns, ctx = {}) {
  // heightFns: { id: { heightAt, weightAt } } for this kingdom and neighbors
  const me = heightFns[kingdom.id];
  // continental height: blends with neighboring cells near the borders so
  // surfaces meet exactly and walking across the seam is smooth
  const heightAt = makeContinentalHeight((id) => heightFns[id] || me);

  const rng = new RNG(`kingdom:${kingdom.id}`);
  const g = new THREE.Group();
  const A = ctx.biomes[kingdom.biomes[0]];
  const B = ctx.biomes[kingdom.biomes[1]];

  const centerX = kingdom._cx, centerZ = kingdom._cz;
  g.position.set(0, 0, 0);

  // ---- terrain mesh (world-space verts, skirted past border to overlap) ----
  const size = KINGDOM_SIZE + SKIRT * 2;
  const geo = new THREE.PlaneGeometry(size, size, Math.round(size / 3), Math.round(size / 3));
  geo.rotateX(-Math.PI / 2);
  const cA = A.ground.map((c) => new THREE.Color(c));
  const cB = B.ground.map((c) => new THREE.Color(c));
  const accA = A.accent ? new THREE.Color(A.accent.color) : null;
  const accB = B.accent ? new THREE.Color(B.accent.color) : null;
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  const tmpB = new THREE.Color();
  // stilt villages float above the ground: keep the plaza terrain dead flat
  const stilts = kingdom.town.kind === 'stilt';
  const villageSpot = findVillageSpot(heightAt, centerX, centerZ, rng.fork());
  kingdom._village = villageSpot;
  const villageY = heightAt(villageSpot.x, villageSpot.z);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + centerX, z = pos.getZ(i) + centerZ;
    let y = heightAt(x, z);
    // skirt sinks slightly so border overlap never z-fights with the neighbor
    const skirtAmt = Math.max(0, Math.max(Math.abs(x - centerX), Math.abs(z - centerZ)) - HALF);
    pos.setY(i, y - Math.min(skirtAmt * 0.06, 0.8));
    const w = me.weightAt(x, z);
    const t = clamp(y / 10 + 0.5, 0, 1);
    tmp.copy(cA[0]).lerp(cA[1], clamp(t * 2 - 1, 0, 1)).lerp(cA[2], clamp((t - 0.6) * 2.5, 0, 1));
    tmpB.copy(cB[0]).lerp(cB[1], clamp(t * 2 - 1, 0, 1)).lerp(cB[2], clamp((t - 0.6) * 2.5, 0, 1));
    tmp.lerp(tmpB, 1 - w);
    // accent patches
    const accKind = w > 0.5 ? accA : accB;
    const accDef = w > 0.5 ? A.accent : B.accent;
    if (accKind && accDef?.thresh) {
      const nPatch = n01(noise2D(x * 0.3 + 5, z * 0.3, 21));
      if (nPatch > accDef.thresh) {
        if (accDef.heightAbove && y >= accDef.heightAbove) tmp.lerp(accKind, 0.55);
        else if (!accDef.heightAbove) tmp.lerp(accKind, 0.5);
      }
    }
    // flatten village plaza
    const dv = Math.hypot(x - villageSpot.x, z - villageSpot.z);
    if (dv < 20) {
      const flat = clamp((20 - dv) / 8, 0, 1);
      pos.setY(i, y * (1 - flat) + villageY * flat);
    }
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  // translate to world coords
  geo.translate(centerX, 0, centerZ);
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  ground.receiveShadow = true;
  ground.userData.heightAt = heightAt;
  g.add(ground);

  // ---- village ----
  const villageRng = new RNG(`village:${kingdom.id}`);
  const village = buildVillage(kingdom, heightAt, villageRng);
  const vY = stilts ? villageY + 2.2 : villageY;
  village.group.position.set(villageSpot.x, vY, villageSpot.z);
  g.add(village.group);
  const vi = village.interactables.map((it) => ({ ...it, x: it.x + villageSpot.x, z: it.z + villageSpot.z, kingdom: kingdom.id }));

  // ---- props: scattered per biome weight, avoiding village + borders ----
  const propRng = new RNG(`props:${kingdom.id}`);
  const inVillage = (x, z) => Math.hypot(x - villageSpot.x, z - villageSpot.z) < village.radius + 6;
  const nearBorder = (x, z) => Math.abs(x - centerX) > HALF - 14 || Math.abs(z - centerZ) > HALF - 14;
  const guardianExcl = kingdom.guardian ? { x: kingdom._guardianPos?.x ?? centerX + 120, z: kingdom._guardianPos?.z ?? centerZ - 120, r: 18 } : null;
  const okSpot = (x, z) => !inVillage(x, z) && !nearBorder(x, z) && (!guardianExcl || Math.hypot(x - guardianExcl.x, z - guardianExcl.z) > guardianExcl.r + 8);

  const scatter = (count, wSel) => {
    const pts = [];
    const r = propRng.fork();
    for (let i = 0; i < count * 3 && pts.length < count; i++) {
      const a = r.float(0, Math.PI * 2);
      const rad = Math.sqrt(r.float(0, 1)) * (HALF - 12);
      const x = centerX + Math.cos(a) * rad, z = centerZ + Math.sin(a) * rad;
      if (!okSpot(x, z)) continue;
      if (!wSel(me.weightAt(x, z))) continue;
      pts.push({ x, z, y: heightAt(x, z) });
    }
    return pts;
  };

  const propMeshes = [];
  for (const [biome, wSel] of [[A, (w) => w > 0.45], [B, (w) => w <= 0.55]]) {
    for (const prop of biome.props) {
      const pts = scatter(prop.count, wSel);
      if (!pts.length) continue;
      if (TREE_KINDS.has(prop.kind)) {
        const variant = prop.kind === 'pineSnow' ? 'pineSnow' : prop.kind === 'pine' ? 'pine' : prop.kind;
        propMeshes.push(...buildTreeInstances(variant, pts, prop.scale || [0.8, 1.5], propRng.fork(), biome.propsPalette));
      } else {
        const insts = buildPropInstances(prop.kind, pts, prop.scale, propRng.fork(), prop.glow);
        propMeshes.push(...insts);
      }
    }
  }
  for (const m of propMeshes) g.add(m);

  // ---- hazards ----
  const primaryHazard = A.hazard ? { biome: A, village: villageSpot } : B.hazard ? { biome: B, village: villageSpot } : null;
  const hazards = [];
  const hazardMeshes = [];
  if (primaryHazard) {
    const hz = makeHazards(primaryHazard.biome, heightAt, rng.fork(), { x: villageSpot.x, z: villageSpot.z, radius: village.radius }, null, 7);
    for (const h of hz) {
      hazards.push(h);
      const col = hazardMeshColor(h.type);
      const m = new THREE.Mesh(
        new THREE.CircleGeometry(h.r, 18),
        new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.8, roughness: 0.35, emissive: h.type === 'lava' ? 0xff3a0a : col, emissiveIntensity: h.type === 'lava' ? 0.8 : 0.25 })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(h.x, h.y + 0.25, h.z);
      g.add(m);
      hazardMeshes.push(m);
    }
  }

  // ---- legacy gateway portals (Hearthvale keeps the old town's doors) ----
  const legacyPortals = [];
  if (kingdom.legacy?.rift) {
    const GATEWAYS = [
      { key: 'forest', color: 0x57ffc2, label: 'Verdant Wilds' },
      { key: 'swamp', color: 0x9fd44a, label: 'Miremoss Deeps' },
      { key: 'mountain', color: 0x7ab8ff, label: 'Skarnslopes' },
      { key: 'rift', color: 0xb07aff, label: 'Abyssal Rift' },
    ];
    GATEWAYS.forEach((gw, i) => {
      const a = -Math.PI / 2 - 0.9 + i * 0.6;
      const r = village.radius + 10;
      const px = villageSpot.x + Math.cos(a) * r;
      const pz = villageSpot.z + Math.sin(a) * r;
      const mesh = buildPortal(gw.color, 1.6);
      mesh.position.set(px, heightAt(px, pz), pz);
      mesh.rotation.y = -a + Math.PI / 2;
      g.add(mesh);
      legacyPortals.push({ key: gw.key, label: gw.label, mesh, x: px, z: pz });
    });
  }

  // ---- roads to neighbors ----
  const roadMeshes = [];
  if (ctx.neighbors) {
    for (const nk of ctx.neighbors) {
      const targetVillage = nk._village || findVillageSpot(heightAt, nk._cx, nk._cz, rng.fork());
      nk._village = targetVillage; // persist so the neighbor's road meets ours
      roadMeshes.push(buildRoad(g, villageSpot, targetVillage, heightAt, rng.fork()));
    }
  }

  // ---- guardian shrine position must be known before roads/chests avoid it;
  // rebuilt per-life so the boss can rise from it ----
  let shrine = null;
  let guardianPos = null;
  if (kingdom.guardian) {
    const r = new RNG(`guardian:${kingdom.id}`);
    const gp = { x: centerX + r.float(-90, 90), z: centerZ + r.float(-140, -90) };
    const gy = heightAt(gp.x, gp.z);
    shrine = buildGuardianShrine(kingdom.guardian);
    shrine.position.set(gp.x, gy, gp.z);
    g.add(shrine);
    guardianPos = { x: gp.x, y: gy, z: gp.z };
    kingdom._guardianPos = guardianPos;
  }

  // ---- weather ----
  const primaryWeather = A.weather !== 'none' ? A.weather : B.weather;
  let weather = null;
  if (primaryWeather && primaryWeather !== 'none') {
    weather = makeWeather(primaryWeather, heightAt, HALF * 1.1, rng.fork(), A.accent?.color);
    g.add(weather);
  }

  const lighting = pickLighting(A, B, me);

  // ---- chests (hidden treasure, deterministic positions) ----
  const chestPositions = [];
  const chestRng = new RNG(`chests:${kingdom.id}`);
  for (let i = 0; i < 4; i++) {
    const a = chestRng.float(0, Math.PI * 2);
    const rad = chestRng.float(HALF * 0.35, HALF - 25);
    const x = centerX + Math.cos(a) * rad, z = centerZ + Math.sin(a) * rad;
    if (!okSpot(x, z)) continue;
    chestPositions.push({ x, y: heightAt(x, z), z, key: `chest${i}` });
  }

  return {
    kingdom,
    name: kingdom.name,
    group: g,
    heightAt,
    bounds: { minX: centerX - HALF, maxX: centerX + HALF, minZ: centerZ - HALF, maxZ: centerZ + HALF },
    village: { spot: villageSpot, interactables: vi, radius: village.radius },
    hazards,
    weather,
    shrine,
    shrinePos: guardianPos,
    shrineArena: kingdom.guardian ? 20 : 0,
    lighting,
    // theme maps region-theme fields onto the blend of both biomes
    theme: {
      boss: kingdom.guardian?.id || null,
      fog: lighting.fog,
      ground: lighting.ground,
      wall: lighting.amb,
      ambient: lighting.hemi,
      sunColor: lighting.sun,
    },
    // interactables for game.js proximity checks
    interactables: vi,
    legacyPortals,
    update(dt, time) {
      village.update(dt, time);
      if (weather) weather.userData.update(dt, time);
      if (shrine?.userData?.update) shrine.userData.update(dt, time);
      for (const lp of legacyPortals) animatePortal(lp.mesh, dt, time);
      for (let i = 0; i < hazardMeshes.length; i++) {
        hazardMeshes[i].material.emissiveIntensity = 0.3 + Math.sin(time * 1.6 + i) * 0.15;
      }
    },
    portals: [],       // overworld has no portals; waystone handles travel
    spawnPoint: { x: villageSpot.x, z: villageSpot.z + village.radius + 6 },
    spawnPlan: [],     // filled by game.js spawn logic from family spawn tables
    chestPositions,
    bossPos: guardianPos, bossArena: kingdom.guardian ? 24 : 0,
    ilvl: kingdom.tier * 4 + 2,
    mobDepth: kingdom.tier * 2 + 1,
  };
}

function pickLighting(A, B, me) {
  const la = A.light, lb = B.light;
  const mix = (ka) => la[ka] * 0.5 + lb[ka] * 0.5;
  return {
    fog: (la.fog + lb.fog) / 2,
    fogNear: Math.min(la.fogNear, lb.fogNear),
    fogFar: Math.max(la.fogFar, lb.fogFar),
    hemi: la.hemi, ground: la.ground, amb: la.amb, sun: la.sun,
    ambInt: mix('ambInt'), sunInt: mix('sunInt'),
  };
}

// Ribbon road with stones along the way; hugs terrain.
function buildRoad(parent, from, to, heightAt, rng) {
  const verts = [];
  const N = 14;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = from.x + (to.x - from.x) * t + rng.float(-6, 6);
    const z = from.z + (to.z - from.z) * t + rng.float(-6, 6);
    pts.push({ x, z, y: heightAt(x, z) + 0.12 });
  }
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len * 1.6, nz = dx / len * 1.6;
    verts.push(
      a.x + nx, a.y, a.z + nz, b.x + nx, b.y, b.z + nz, a.x - nx, a.y, a.z - nz,
      a.x - nx, a.y, a.z - nz, b.x + nx, b.y, b.z + nz, b.x - nx, b.y, b.z - nz,
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 1, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildGuardianShrine(guardian) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 0.9, 8), stdMat(0x5a5a68));
  base.position.y = 0.45;
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.6, 0.9), stdMat(0x6a6a78));
  pillar.position.y = 3.2;
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 10), new THREE.MeshStandardMaterial({ color: guardian.color || 0xffd24a, emissive: guardian.color || 0xffd24a, emissiveIntensity: 1.6, roughness: 0.3 }));
  orb.position.y = 5.9;
  const light = new THREE.PointLight(guardian.color || 0xffd24a, 18, 28, 2);
  light.position.y = 5.9;
  g.add(base, pillar, orb, light);
  g.userData.update = (dt, time) => {
    orb.position.y = 5.9 + Math.sin(time * 1.4) * 0.2;
    light.intensity = 16 + Math.sin(time * 3) * 4;
  };
  return g;
}