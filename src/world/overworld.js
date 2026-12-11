// Overworld kingdom builder: one walkable kingdom from the world map.
// Terrain is sampled through GLOBAL noise (offset by kingdom center) so the
// land surface continues seamlessly across kingdom borders. Biomes blend
// spatially inside the kingdom via a second global noise field.
import * as THREE from 'three';
import { RNG } from '../utils/rng.js';
import { clamp, noise2D, fbm2D, dist2D } from '../utils/math.js';
import { KINGDOMS, KINGDOM_SIZE, KINGDOM_BY_ID } from '../data/worldmap.js';
import { BIOMES } from '../data/biomes.js';
import { buildVillage } from './village.js';
import { buildPortal, animatePortal } from '../entities/models.js';
import { buildChest } from '../entities/chests.js';
import { buildPropInstances, buildTreeInstances, TREE_KINDS, DECOR_KITS } from './props.js';
import { stdMat } from './geometry.js';
import { relicsInKingdom } from '../data/lore.js';
import { siteFor } from '../data/dungeon-loot.js';
import { CLASSES } from '../data/classes.js';
import { waterKindFor, buildWaterBody, buildFisherHut, rollBite } from './water.js';
import { fishTableFor } from '../data/fishes.js';

const HALF = KINGDOM_SIZE / 2;
const SKIRT = 12;                        // mesh overlap past the border line

const LAKE_NAMES = ['Mistmere', 'Silverpool', 'Glimmerwater', 'Stillfen Lake', 'Moonwell', 'Wander\u2019s Basin', 'Mirrorpool', 'Hush Lake'];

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

  // ---- lake definitions (carved into terrain inside the vertex loop) ----
  const lakeDefs = [];
  {
    const lakeRng = new RNG(`lakes:${kingdom.id}`);
    const kind = waterKindFor(kingdom, me.weightAt(centerX, centerZ));
    const lakesWanted = (kingdom.biomes || []).some((b) => ['marsh', 'fen', 'coast', 'desert'].includes(b)) ? 2 : 1;
    for (let li = 0; li < lakesWanted; li++) {
      for (let tries = 0; tries < 24; tries++) {
        const a = lakeRng.float(0, Math.PI * 2);
        const rad = lakeRng.float(HALF * 0.3, HALF - 34);
        const x = centerX + Math.cos(a) * rad, z = centerZ + Math.sin(a) * rad;
        if (Math.hypot(x - villageSpot.x, z - villageSpot.z) < 52) continue;
        if (lakeDefs.some((L) => Math.hypot(L.x - x, L.z - z) < L.r + 46)) continue;
        const r = lakeRng.float(li === 0 ? 13 : 9, li === 0 ? 18 : 13);
        lakeDefs.push({ x, z, r, kind, y: heightAt(x, z), name: lakeRng.pick(LAKE_NAMES) });
        break;
      }
    }
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + centerX, z = pos.getZ(i) + centerZ;
    let y = heightAt(x, z);
    // carve lake basins
    for (const L of lakeDefs) {
      const d = Math.hypot(x - L.x, z - L.z);
      const ang = Math.atan2(z - L.z, x - L.x);
      const edge = L.r * (1 + (n01(noise2D(Math.cos(ang) * 1.7 + L.x * 0.05, Math.sin(ang) * 1.7 + L.z * 0.05, 91)) - 0.5) * 0.34);
      if (d < edge) {
        const t = 1 - d / edge;
        y -= L.r * 0.14 * t * t - t * L.r * 0.05;
      }
    }
    // skirt sinks slightly so border overlap never z-fights with the neighbor
    const skirtAmt = Math.max(0, Math.max(Math.abs(x - centerX), Math.abs(z - centerZ)) - HALF);
    pos.setY(i, y - Math.min(skirtAmt * 0.06, 0.8));
    const w = me.weightAt(x, z);
    const t = clamp(y / 10 + 0.5, 0, 1);
    tmp.copy(cA[0]).lerp(cA[1], clamp(t * 2 - 1, 0, 1)).lerp(cA[2], clamp((t - 0.6) * 2.5, 0, 1));
    tmpB.copy(cB[0]).lerp(cB[1], clamp(t * 2 - 1, 0, 1)).lerp(cB[2], clamp((t - 0.6) * 2.5, 0, 1));
    tmp.lerp(tmpB, 1 - w);
    // fine mottling: break up flat ground with subtle light/dark patches
    const mote = n01(noise2D(x * 0.55 + 31.7, z * 0.55 - 12.3, 77));
    const moteAmt = (mote - 0.5) * 0.14;
    tmp.offsetHSL(0, 0, moteAmt);
    tmpB.offsetHSL(0, 0, moteAmt);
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
  // Exit angles: local directions outgoing roads leave the plaza (toward each
  // neighbor's village) so buildings keep corridors clear and palisade gates
  // open exactly where the roads pass through.
  const neighborSpots = (ctx.neighbors || []).map((nk) => nk._village || findVillageSpot(heightAt, nk._cx, nk._cz, rng.fork()));
  const exitAngles = neighborSpots.map((s) => Math.atan2(s.z - villageSpot.z, s.x - villageSpot.x));
  const villageRng = new RNG(`village:${kingdom.id}`);
  const village = buildVillage(kingdom, heightAt, villageRng, exitAngles);
  const vY = stilts ? villageY + 2.2 : villageY;
  village.group.position.set(villageSpot.x, vY, villageSpot.z);
  g.add(village.group);
  const vi = village.interactables.map((it) => ({ ...it, x: it.x + villageSpot.x, z: it.z + villageSpot.z, kingdom: kingdom.id }));

  // ---- lakes (terrain already carved in the vertex loop above) ----
  const waterBodies = [];
  const lakeRng2 = new RNG(`lakeprops:${kingdom.id}`);
  const fishTable = fishTableFor(kingdom);
  for (const L of lakeDefs) {
    const body = buildWaterBody(L.kind, { x: L.x, z: L.z, r: L.r, y: L.y, name: L.name });
    body.name = `${L.name}`;
    body.kingdomId = kingdom.id;
    body.fishTable = fishTable;
    g.add(body.group);
    // fisher's shack at a shore point
    const ha = lakeRng2.float(0, Math.PI * 2);
    const hr = body.edgeRadius(ha) + 2.5;
    const hx = L.x + Math.cos(ha) * hr, hz = L.z + Math.sin(ha) * hr;
    const hut = buildFisherHut(null, lakeRng2.fork());
    hut.position.set(hx, heightAt(hx, hz), hz);
    hut.rotation.y = Math.atan2(L.x - hx, L.z - hz);
    g.add(hut);
    body.hut = { x: hx, z: hz };
    waterBodies.push(body);
  }
  const nearestWater = (x, z) => {
    let best = null, bd = Infinity;
    for (const b of waterBodies) {
      const d = dist2D(b.x, b.z, x, z) - b.r;
      if (d < bd) { bd = d; best = b; }
    }
    return { body: best, dist: bd };
  };

  // ---- props: scattered per biome weight, avoiding village + borders ----
  const propRng = new RNG(`props:${kingdom.id}`);
  const inVillage = (x, z) => Math.hypot(x - villageSpot.x, z - villageSpot.z) < village.radius + 6;
  const nearBorder = (x, z) => Math.abs(x - centerX) > HALF - 14 || Math.abs(z - centerZ) > HALF - 14;
  const guardianExcl = kingdom.guardian ? { x: kingdom._guardianPos?.x ?? centerX + 120, z: kingdom._guardianPos?.z ?? centerZ - 120, r: 18 } : null;
  const okSpot = (x, z) => !inVillage(x, z) && !nearBorder(x, z) && (!guardianExcl || Math.hypot(x - guardianExcl.x, z - guardianExcl.z) > guardianExcl.r + 8)
    && waterBodies.every((w) => dist2D(w.x, w.z, x, z) > w.r * 1.25 + 3);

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
  // ---- fine ground scatter (decor kit matched to the dominant biome) ----
  const kitKey = (b) => {
    const n = (b.name || '').toLowerCase();
    if (n.includes('ember') || n.includes('volcan')) return 'volcanic';
    if (n.includes('snow') || n.includes('tundra') || n.includes('alpine')) return 'frozen';
    if (n.includes('desert') || n.includes('badland')) return 'arid';
    if (n.includes('marsh') || n.includes('fen') || n.includes('coast') || n.includes('rain')) return 'wetland';
    if (n.includes('deepwood') || n.includes('crystal')) return 'darkWood';
    if (n.includes('crags') || n.includes('highland')) return 'rocky';
    return 'grassy';
  };
  const kit = DECOR_KITS[kitKey(me.weightAt(centerX, centerZ) > 0.45 ? A : B)] || DECOR_KITS.grassy;
  for (const prop of kit) {
    const pts = scatter(prop.count, () => true);
    if (!pts.length) continue;
    propMeshes.push(...buildPropInstances(prop.kind, pts, prop.scale, propRng.fork(), prop.glow));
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

  // ---- cave + dungeon entrances (rock archways scattered in the wilds) ----
  const entrances = [];
  const entRng = new RNG(`entrances:${kingdom.id}`);
  const entranceDefs = [];
  if (kingdom.cave) entranceDefs.push({ type: 'cave', name: kingdom.cave.name });
  if (kingdom.dungeon) entranceDefs.push({ type: 'dungeon', name: kingdom.dungeon.name, theme: kingdom.dungeon.theme });
  entranceDefs.forEach((def, i) => {
    for (let tries = 0; tries < 30; tries++) {
      const a = entRng.float(0, Math.PI * 2);
      const rr = entRng.float(HALF * 0.45, HALF - 40);
      const x = centerX + Math.cos(a) * rr, z = centerZ + Math.sin(a) * rr;
      if (!okSpot(x, z)) continue;
      if (entrances.some((e) => dist2D(e.x, e.z, x, z) < 60)) continue;
      const y = heightAt(x, z);
      const arch = buildEntranceArch(def.type, y, entRng);
      arch.position.set(x, y, z);
      arch.rotation.y = entRng.float(0, Math.PI * 2);
      g.add(arch);
      const ent = { type: def.type, name: def.name, theme: def.theme, mesh: arch, x, z, y, radius: 3.4 };
      entrances.push(ent);
      break;
    }
  });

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

  // ---- roads to neighbors: plaza ring-road edge → gate → neighbor ring edge ----
  const roadMeshes = [];
  const roadData = []; // { from, to } world points, used for POI paths + water exclusion
  ctx.neighbors?.forEach((nk, i) => {
    const targetVillage = neighborSpots[i] || (nk._village = findVillageSpot(heightAt, nk._cx, nk._cz, rng.fork()));
    nk._village = targetVillage; // persist so the neighbor's road meets ours
    const ca = exitAngles[i] ?? Math.atan2(targetVillage.z - villageSpot.z, targetVillage.x - villageSpot.x);
    const from = { x: villageSpot.x + Math.cos(ca) * 8.0, z: villageSpot.z + Math.sin(ca) * 8.0 };
    const to = { x: targetVillage.x - Math.cos(ca) * 8.0, z: targetVillage.z - Math.sin(ca) * 8.0 };
    roadMeshes.push(buildRoad(g, from, to, heightAt, rng.fork()));
    roadData.push({ from, to });
  });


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

  // ---- foot trails: stone-dust paths from the plaza to every major landmark
  // (cave arch, dungeon arch, guardian shrine) so players always have a
  // visible way to find important places on foot.
  const trailMeshes = [];
  const trailPts = [];
  if (guardianPos) trailPts.push({ x: guardianPos.x, z: guardianPos.z, kind: 'shrine' });
  for (const ent of entrances) trailPts.push({ x: ent.x, z: ent.z, kind: ent.type });
  const trailRng = new RNG(`trails:${kingdom.id}`);
  for (const poi of trailPts) {
    trailMeshes.push(buildTrail(g, { x: villageSpot.x, z: villageSpot.z }, poi, heightAt, trailRng.fork()));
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

  // ---- class relic shrines (one per class that has lore rooted here) ----
  const loreRelics = [];
  const relicRng = new RNG(`relics:${kingdom.id}`);
  for (const [classId, relic] of relicsInKingdom(kingdom.id)) {
    let x = 0, z = 0, found = false;
    for (let t = 0; t < 30 && !found; t++) {
      const a = relicRng.float(0, Math.PI * 2);
      const rad = relicRng.float(HALF * 0.3, HALF - 28);
      x = centerX + Math.cos(a) * rad; z = centerZ + Math.sin(a) * rad;
      found = okSpot(x, z);
    }
    if (!found) continue;
    const glow = CLASSES[classId]?.colors?.glow ?? 0xffd24a;
    const y = heightAt(x, z);
    const mesh = buildRelicShrine(glow, relicRng);
    mesh.position.set(x, y, z);
    g.add(mesh);
    loreRelics.push({ classId, relic, x, y, z, mesh });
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
    entrances,
    waterBodies,
    nearestWater,
    rollBite: (body, luck) => rollBite(body, Math, luck || 0),
    update(dt, time) {
      village.update(dt, time);
      if (weather) weather.userData.update(dt, time);
      if (shrine?.userData?.update) shrine.userData.update(dt, time);
      for (const lp of legacyPortals) animatePortal(lp.mesh, dt, time);
      for (const e of entrances) if (e.mesh.userData.update) e.mesh.userData.update(dt, time);
      for (let i = 0; i < hazardMeshes.length; i++) {
        hazardMeshes[i].material.emissiveIntensity = 0.3 + Math.sin(time * 1.6 + i) * 0.15;
      }
      for (const w of waterBodies) w.update(dt, time);
      for (const r of loreRelics) r.mesh.userData.update(dt, time);
    },
    portals: [],       // overworld has no portals; waystone handles travel
    spawnPoint: { x: villageSpot.x, z: villageSpot.z + village.radius + 6 },
    spawnPlan: [],     // filled by game.js spawn logic from family spawn tables
    chestPositions,
    loreRelics,
    bossPos: guardianPos, bossArena: kingdom.guardian ? 24 : 0,
    ilvl: kingdom.tier * 4 + 2,
    mobDepth: kingdom.tier * 2 + 1,
  };
}

// Ancient shrine marking a class relic's resting place: cracked pedestal,
// floating crystal glowing in the element's color.
function buildRelicShrine(glowColor, rng) {
  const g = new THREE.Group();
  const stone = stdMat(0x8a8578);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.6, 0.5, 6), stone);
  base.position.y = 0.25;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 1.0, 6), stone);
  plinth.position.y = 1.0;
  g.add(base, plinth);
  // broken pillar fragments around the base
  for (let i = 0; i < 3; i++) {
    const a = rng.float(0, Math.PI * 2);
    const frag = new THREE.Mesh(new THREE.BoxGeometry(0.4, rng.float(0.3, 0.8), 0.4), stone);
    frag.position.set(Math.cos(a) * 2.0, 0.2, Math.sin(a) * 2.0);
    frag.rotation.set(rng.float(-0.4, 0.4), a, rng.float(-0.3, 0.3));
    g.add(frag);
  }
  const crystalMat = stdMat(glowColor, { emissive: glowColor, emissiveIntensity: 1.6 });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystalMat);
  crystal.position.y = 2.1;
  g.add(crystal);
  const light = new THREE.PointLight(glowColor, 2.5, 10, 2);
  light.position.y = 2.2;
  g.add(light);
  g.userData.update = (dt, time) => {
    crystal.rotation.y = time * 1.2;
    crystal.position.y = 2.1 + Math.sin(time * 2.2) * 0.12;
    light.intensity = 2.5 + Math.sin(time * 3) * 0.8;
    crystalMat.emissiveIntensity = 1.6 + Math.sin(time * 3) * 0.5;
  };
  return g;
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

// Ribbon road with stones along the way; hugs terrain. Jitter fades near the
// endpoints so the road leaves the plaza in a clean corridor and lands on the
// far village's ring road.
function buildRoad(parent, from, to, heightAt, rng) {
  const verts = [];
  const N = 14;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const jitter = Math.sin(t * Math.PI) * 6;
    const x = from.x + (to.x - from.x) * t + rng.float(-jitter, jitter);
    const z = from.z + (to.z - from.z) * t + rng.float(-jitter, jitter);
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

// Narrow stone-dust foot trail: village plaza → landmark. Cooler tone than
// roads and dotted with stepping stones so it reads as "walk me there".
function buildTrail(parent, from, to, heightAt, rng) {
  const verts = [];
  const N = 12;
  const pts = [];
  const dirX = to.x - from.x, dirZ = to.z - from.z;
  const len = Math.hypot(dirX, dirZ) || 1;
  // start just outside the plaza ring, end just shy of the landmark
  const sx = from.x + (dirX / len) * 8.5, sz = from.z + (dirZ / len) * 8.5;
  const ex = to.x - (dirX / len) * 3.5, ez = to.z - (dirZ / len) * 3.5;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const jitter = Math.sin(t * Math.PI) * 4;
    const x = sx + (ex - sx) * t + rng.float(-jitter, jitter);
    const z = sz + (ez - sz) * t + rng.float(-jitter, jitter);
    pts.push({ x, z, y: heightAt(x, z) + 0.1 });
  }
  const halfW = 0.85;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l * halfW, nz = dx / l * halfW;
    verts.push(
      a.x + nx, a.y, a.z + nz, b.x + nx, b.y, b.z + nz, a.x - nx, a.y, a.z - nz,
      a.x - nx, a.y, a.z - nz, b.x + nx, b.y, b.z + nz, b.x - nx, b.y, b.z - nz,
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x6f6a60, roughness: 1, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  parent.add(mesh);
  // stepping stones along the middle
  const stoneCount = Math.max(3, Math.floor(len / 22));
  const stones = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.42, 0.5, 0.12, 6),
    new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 1, flatShading: true }),
    stoneCount
  );
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  for (let i = 0; i < stoneCount; i++) {
    const t = (i + 1) / (stoneCount + 1);
    const idx = Math.min(N - 1, Math.floor(t * N));
    const pt = pts[idx];
    p.set(pt.x, pt.y + 0.05, pt.z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng.float(0, Math.PI));
    m4.compose(p, q, s);
    stones.setMatrixAt(i, m4);
  }
  parent.add(stones);
  return mesh;
}

// Stone archway marking a cave or dungeon entrance.
function buildEntranceArch(type, y, rng) {
  const g = new THREE.Group();
  const rockMat = stdMat(type === 'cave' ? 0x4a4a54 : 0x5a5468, { flatShading: true });
  const pillarGeo = new THREE.CylinderGeometry(0.7, 1.0, 4.2, 6);
  for (const sx of [-2.4, 2.4]) {
    const pillar = new THREE.Mesh(pillarGeo, rockMat);
    pillar.position.set(sx, 2.1, 0);
    pillar.rotation.z = sx > 0 ? -0.06 : 0.06;
    pillar.castShadow = true;
    g.add(pillar);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 1.2), rockMat);
  lintel.position.y = 4.5;
  g.add(lintel);
  // dark throat
  const throat = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.8), new THREE.MeshBasicMaterial({ color: type === 'cave' ? 0x05070a : 0x0a0614 }));
  throat.position.set(0, 1.9, -0.2);
  g.add(throat);
  // glow hinting at what lies below
  const glowColor = type === 'cave' ? 0x57ffc2 : 0xb07aff;
  const glow = new THREE.PointLight(glowColor, 8, 12, 2);
  glow.position.set(0, 2.2, 0.6);
  g.add(glow);
  const rune = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.72, 6), new THREE.MeshBasicMaterial({ color: glowColor, side: THREE.DoubleSide }));
  rune.position.set(0, 3.4, 0.65);
  g.add(rune);
  g.userData.update = (dt, time) => {
    glow.intensity = 7 + Math.sin(time * 2.2) * 2;
    rune.rotation.z = time * 0.4;
  };
  return g;
}

// ---------------------------------------------------------------- cave interior
// Each kingdom hides one cave: a themed ring chamber with a miniboss shard
// (group 99), chests and an exit portal. Deterministic from the kingdom id.

const CAVE_PALETTES = {
  tundra: { rock: 0x4a5a68, crystal: 0x9ad4ff, light: 0x7ab8ff },
  snowfield: { rock: 0x54626e, crystal: 0xb8dcf8, light: 0x9ac8ff },
  deepwood: { rock: 0x2c3a2a, crystal: 0x5affd2, light: 0x40d8a8 },
  temperateForest: { rock: 0x3a4436, crystal: 0x9affc9, light: 0x7ad9a0 },
  coast: { rock: 0x44525a, crystal: 0x5ad9d9, light: 0x6ac8d8 },
  volcanic: { rock: 0x3e2e28, crystal: 0xff7a3a, light: 0xff8a4a },
  badlands: { rock: 0x5a4636, crystal: 0xd9a86a, light: 0xc99a5a },
  desert: { rock: 0x6a5a3e, crystal: 0xffe08a, light: 0xe8c97a },
  alpine: { rock: 0x4e5464, crystal: 0x8ab8ff, light: 0x7aa8f0 },
  tundraCrystal: { rock: 0x46465e, crystal: 0x3a6aff, light: 0x5a8aff },
  crystalField: { rock: 0x42425e, crystal: 0x6a8aff, light: 0x5a7aff },
  marsh: { rock: 0x3a4230, crystal: 0x8aff5a, light: 0x7ad94a },
  fen: { rock: 0x343c30, crystal: 0x9aff8a, light: 0x88e06a },
  highlandMeadow: { rock: 0x46503e, crystal: 0xaaff7a, light: 0x98e86a },
  rainforest: { rock: 0x2e4434, crystal: 0xff7ad9, light: 0xd968c0 },
};

export function buildKingdomCave(kingdom, mobPool) {
  const rng = new RNG(`cave:${kingdom.id}`);
  const pal = CAVE_PALETTES[kingdom.biomes[0]] || CAVE_PALETTES.tundra;
  const site = siteFor(kingdom.id, 'cave');
  const name = kingdom.cave?.name || `${kingdom.name} Cave`;
  const group = new THREE.Group();
  const R = 26;                     // chamber radius
  const interactables = [];

  // floor: rocky disc with vertex displacement
  const floorGeo = new THREE.CircleGeometry(R + 6, 40);
  floorGeo.rotateX(-Math.PI / 2);
  const fpos = floorGeo.attributes.position;
  for (let i = 0; i < fpos.count; i++) {
    fpos.setY(i, (rng.float(-0.3, 0.3)) * (Math.hypot(fpos.getX(i), fpos.getZ(i)) > R - 2 ? 1.5 : 0.2));
  }
  floorGeo.computeVertexNormals();
  const floor = new THREE.Mesh(floorGeo, stdMat(pal.rock, { roughness: 1, flatShading: true }));
  floor.receiveShadow = true;
  group.add(floor);

  // cave walls: ring of jagged rocks
  const wallGeo = new THREE.DodecahedronGeometry(2.2, 0);
  const wallCount = 46;
  const walls = new THREE.InstancedMesh(wallGeo, stdMat(pal.rock, { flatShading: true }), wallCount);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < wallCount; i++) {
    const a = (i / wallCount) * Math.PI * 2;
    const rr = R + rng.float(0.5, 3);
    p.set(Math.cos(a) * rr, rng.float(0.8, 2.2), Math.sin(a) * rr);
    q.setFromEuler(new THREE.Euler(rng.float(0, 0.4), rng.float(0, Math.PI * 2), rng.float(0, 0.4)));
    const sc = rng.float(1.2, 2.4);
    s.set(sc, sc * rng.float(1.2, 2.2), sc);
    m4.compose(p, q, s);
    walls.setMatrixAt(i, m4);
  }
  walls.castShadow = true;
  group.add(walls);
  // ceiling
  const ceiling = new THREE.Mesh(new THREE.CircleGeometry(R + 8, 24), stdMat(0x0a0c10));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 10;
  group.add(ceiling);

  // glowing crystals
  const accent = site?.accent ?? pal.crystal;
  const crystalGeo = new THREE.OctahedronGeometry(0.7, 0);
  const crystalMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.5, roughness: 0.3, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 14; i++) {
    const a = rng.float(0, Math.PI * 2);
    const rr = rng.float(R * 0.4, R);
    const c = new THREE.Mesh(crystalGeo, crystalMat);
    c.position.set(Math.cos(a) * rr, rng.float(0.3, 1.2), Math.sin(a) * rr);
    c.scale.setScalar(rng.float(0.6, 1.8));
    c.rotation.set(rng.float(0, 0.5), rng.float(0, Math.PI), rng.float(0, 0.5));
    group.add(c);
    if (i % 3 === 0) {
      const l = new THREE.PointLight(pal.light, 6, 14, 2);
      l.position.set(c.position.x, 2, c.position.z);
      group.add(l);
    }
  }

  // exit portal near the rim
  const exitPos = { x: 0, z: R - 2 };
  const exitPortal = buildPortal(0x57c9ff, 1.5);
  exitPortal.position.set(exitPos.x, 0, exitPos.z);
  group.add(exitPortal);

  return {
    name,
    group,
    heightAt: null,
    bounds: { minX: -R + 2, maxX: R - 2, minZ: -R + 2, maxZ: R - 2 },
    collide: (pos, radius = 0.5) => {
      const d = Math.hypot(pos.x, pos.z);
      const max = R - 1 - radius;
      if (d > max) { pos.x = (pos.x / d) * max; pos.z = (pos.z / d) * max; }
    },
    spawnPoint: { x: 0, z: R - 6 },
    bossPos: { x: 0, z: -R * 0.45 }, bossArena: 10,
    spawnPlan: (() => {
      const plan = [];
      for (let i = 0; i < 8; i++) {
        const a = rng.float(0, Math.PI * 2);
        const rr = rng.float(6, R - 6);
        plan.push({ x: Math.cos(a) * rr, z: Math.sin(a) * rr, mob: rng.pick(mobPool), elite: rng.chance(0.2), group: plan.length });
      }
      // miniboss shard
      plan.push({ x: 0, z: -R * 0.45, mob: mobPool[0], elite: true, group: 99 });
      return plan;
    })(),
    chestPositions: (() => {
      const out = [];
      for (let i = 0; i < 3; i++) {
        const a = rng.float(0, Math.PI * 2);
        const rr = rng.float(8, R - 5);
        out.push({ x: Math.cos(a) * rr, z: Math.sin(a) * rr });
      }
      return out;
    })(),
    portals: [{ mesh: exitPortal, depth: 0, x: exitPos.x, z: exitPos.z, to: 'kingdom' }],
    interactables,
    mobDepth: kingdom.tier * 2 + 1,
    ilvl: kingdom.tier * 4,
    update(dt, time) {
      animatePortal(exitPortal, dt, time);
      crystalMat.emissiveIntensity = 1.4 + Math.sin(time * 1.8) * 0.3;
    },
  };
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