// Procedural dungeon generation: rooms + tunnels on a grid, cave-wall extrusion,
// themed palettes per depth, crystals, torches, treasure chests, spawn plans,
// and a boss arena. Fully deterministic from a seed string.
import * as THREE from 'three';
import { RNG } from '../utils/rng.js';
import { fbm2D, noise2D, lerp } from '../utils/math.js';
import { rockTexture, stdMat, makeTorch, animateTorch } from './geometry.js';
import { buildPortal, animatePortal } from '../entities/models.js';

export const THEMES = [
  {
    id: 'gloomfen', name: 'The Gloomfen Hollow', depth: 1,
    fog: 0x0e1a16, ground: 0x2c4436, groundAlt: 0x385244, wall: 0x3c4f45, wallTop: 0x2c3c34,
    crystal: 0x57ffc2, torch: 0x77ff99, ambient: 0x2c4a3c, ambientIntensity: 0.85, sunColor: 0x9fd4c4,
    mobs: [['husk', 5], ['stalker', 3], ['wisp', 2]], boss: 'thornwood',
  },
  {
    id: 'emberdeep', name: 'The Emberdeep Catacombs', depth: 2,
    fog: 0x1a0e0a, ground: 0x4a3028, groundAlt: 0x583a2e, wall: 0x583a30, wallTop: 0x3c2822,
    crystal: 0xff7a2a, torch: 0xff9944, ambient: 0x54302a, ambientIntensity: 0.8, sunColor: 0xdd9977,
    mobs: [['husk', 4], ['brute', 3], ['witch', 3], ['stalker', 2]], boss: 'moloch',
  },
  {
    id: 'stormspire', name: 'The Stormspire Ruins', depth: 3,
    fog: 0x12101e, ground: 0x343246, groundAlt: 0x403e54, wall: 0x464460, wallTop: 0x323046,
    crystal: 0xa87bff, torch: 0x99aaff, ambient: 0x3a3858, ambientIntensity: 0.8, sunColor: 0xaab4e0,
    mobs: [['witch', 4], ['brute', 3], ['stalker', 3], ['husk', 3]], boss: 'morrigan',
  },
];
export const MAX_DEPTH = 3;

// Theme palettes for each kingdom biome family, keyed by mob-family theme.
// generateDungeon accepts an explicit theme object so kingdoms can author
// their own dungeons and caves from these.
export const THEME_PACKS = {
  frost:  { id: 'frost', name: 'Frozen Depths', fog: 0x101826, ground: 0x34404e, groundAlt: 0x3e4c5c, wall: 0x44566a, wallTop: 0x303c4e, crystal: 0x7ad4ff, torch: 0x9ac8ff, ambient: 0x3a4a66, ambientIntensity: 0.85, sunColor: 0xaec8e8, mobs: [['frostmane', 4], ['shardling', 3], ['husk', 3], ['wisp', 2]], boss: null },
  fire:   { id: 'fire', name: 'Ember Depths', fog: 0x1e0e08, ground: 0x4e3428, groundAlt: 0x5e4030, wall: 0x5e3c2e, wallTop: 0x3e2820, crystal: 0xff8a3a, torch: 0xffa050, ambient: 0x5a3626, ambientIntensity: 0.8, sunColor: 0xe09a6a, mobs: [['emberling', 4], ['brute', 3], ['scalesnapper', 3], ['witch', 2]], boss: null },
  plant:  { id: 'plant', name: 'Verdant Depths', fog: 0x0e1a12, ground: 0x2c4030, groundAlt: 0x38503c, wall: 0x3a5240, wallTop: 0x2a3c30, crystal: 0x6aff9a, torch: 0x88ff9a, ambient: 0x2e4c3a, ambientIntensity: 0.85, sunColor: 0x9ae0b8, mobs: [['thornling', 4], ['stalker', 3], ['webmaw', 3], ['swarmlet', 2]], boss: null },
  shadow: { id: 'shadow', name: 'Umbral Depths', fog: 0x120e1a, ground: 0x343044, groundAlt: 0x3e3a50, wall: 0x443e58, wallTop: 0x302c40, crystal: 0xb07aff, torch: 0x9a8aff, ambient: 0x3c3658, ambientIntensity: 0.8, sunColor: 0xaa9ae0, mobs: [['ghoul', 4], ['cultist', 4], ['revenant', 3], ['wisp', 2]], boss: null },
  lightning: { id: 'lightning', name: 'Tempest Depths', fog: 0x101224, ground: 0x323450, groundAlt: 0x3c3e5e, wall: 0x42466a, wallTop: 0x2e3050, crystal: 0x8ab8ff, torch: 0xaac4ff, ambient: 0x3a3e66, ambientIntensity: 0.85, sunColor: 0xaabcf0, mobs: [['stormling', 4], ['shardling', 3], ['marauder', 3], ['witch', 2]], boss: null },
  poison: { id: 'poison', name: 'Venom Depths', fog: 0x141a0e, ground: 0x3a4430, groundAlt: 0x465238, wall: 0x4a563c, wallTop: 0x343c2a, crystal: 0x9aff5a, torch: 0xb0ff70, ambient: 0x3c4a30, ambientIntensity: 0.8, sunColor: 0xb0d890, mobs: [['webmaw', 4], ['swarmlet', 4], ['murklurker', 3], ['witch', 2]], boss: null },
  abyss:  { id: 'abyss', name: 'The Abyssal Deep', fog: 0x0a0c18, ground: 0x282c40, groundAlt: 0x30344c, wall: 0x363c58, wallTop: 0x242838, crystal: 0x6a7aff, torch: 0x7a8aff, ambient: 0x2c3050, ambientIntensity: 0.75, sunColor: 0x8a94c8, mobs: [['ghoul', 4], ['stalker', 4], ['revenant', 3], ['cultist', 3]], boss: null },
};

const GRID = 96;        // cells per side
const CELL = 2;         // world units per cell

export function generateDungeon(game, depth, seedStr, themeOverride = null) {
  const theme = themeOverride || THEMES[Math.min(depth, MAX_DEPTH) - 1];
  const rng = new RNG(seedStr + ':' + theme.id);
  const group = new THREE.Group();

  // ---------- 1. carve rooms + tunnels ----------
  const solid = new Uint8Array(GRID * GRID).fill(1); // 1 = wall/rock
  const idx = (x, z) => z * GRID + x;
  const rooms = [];

  const roomCount = 12 + rng.int(0, 4);
  for (let attempt = 0; attempt < roomCount * 6 && rooms.length < roomCount; attempt++) {
    const w = rng.int(6, 13), h = rng.int(6, 13);
    const x = rng.int(3, GRID - w - 4), z = rng.int(3, GRID - h - 4);
    let overlap = false;
    for (const r of rooms) {
      if (x < r.x + r.w + 3 && x + w + 3 > r.x && z < r.z + r.h + 3 && z + h + 3 > r.z) { overlap = true; break; }
    }
    if (overlap) continue;
    rooms.push({ x, z, w, h, cx: Math.floor(x + w / 2), cz: Math.floor(z + h / 2) });
    for (let zz = z; zz < z + h; zz++)
      for (let xx = x; xx < x + w; xx++) solid[idx(xx, zz)] = 0;
  }

  // connect rooms with L-shaped tunnels (nearest-neighbor chain for safety + a few extras)
  const connected = [rooms[0]];
  const unconnected = rooms.slice(1);
  while (unconnected.length) {
    let bi = 0, bd = Infinity;
    for (let i = 0; i < unconnected.length; i++) {
      for (const c of connected) {
        const d = Math.abs(unconnected[i].cx - c.cx) + Math.abs(unconnected[i].cz - c.cz);
        if (d < bd) { bd = d; bi = i; }
      }
    }
    const a = unconnected.splice(bi, 1)[0];
    let target = connected[0], td = Infinity;
    for (const c of connected) {
      const d = Math.abs(a.cx - c.cx) + Math.abs(a.cz - c.cz);
      if (d < td) { td = d; target = c; }
    }
    carveTunnel(solid, a.cx, a.cz, target.cx, target.cz, rng);
    connected.push(a);
  }
  // extra loops
  for (let i = 0; i < 3 && rooms.length > 4; i++) {
    const a = rng.pick(rooms), b = rng.pick(rooms);
    if (a !== b) carveTunnel(solid, a.cx, a.cz, b.cx, b.cz, rng);
  }

  function carveTunnel(solid, x0, z0, x1, z1, rng) {
    let x = x0, z = z0;
    const horizFirst = rng.chance(0.5);
    const carve = (xx, zz) => {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const nx = xx + dx, nz = zz + dz;
        if (nx > 1 && nx < GRID - 2 && nz > 1 && nz < GRID - 2) solid[idx(nx, nz)] = 0;
      }
    };
    if (horizFirst) {
      while (x !== x1) { x += Math.sign(x1 - x); carve(x, z); }
      while (z !== z1) { z += Math.sign(z1 - z); carve(x, z); }
    } else {
      while (z !== z1) { z += Math.sign(z1 - z); carve(x, z); }
      while (x !== x1) { x += Math.sign(x1 - x); carve(x, z); }
    }
  }

  // ---------- 2. boss arena: biggest room farthest from spawn ----------
  const spawnRoom = rooms[0];
  let bossRoom = null, bd = -1;
  for (const r of rooms) {
    const d = Math.hypot(r.cx - spawnRoom.cx, r.cz - spawnRoom.cz) + r.w * r.h * 0.05;
    if (d > bd) { bd = d; bossRoom = r; }
  }
  // clear arena circle
  const arenaR = 9;
  for (let zz = bossRoom.cz - arenaR; zz <= bossRoom.cz + arenaR; zz++) {
    for (let xx = bossRoom.cx - arenaR; xx <= bossRoom.cx + arenaR; xx++) {
      if (xx < 1 || xx >= GRID - 1 || zz < 1 || zz >= GRID - 1) continue;
      if (Math.hypot(xx - bossRoom.cx, zz - bossRoom.cz) <= arenaR) solid[idx(xx, zz)] = 0;
    }
  }

  const toWorld = (cx, cz) => ({ x: (cx - GRID / 2) * CELL, z: (cz - GRID / 2) * CELL });
  const spawn = toWorld(spawnRoom.cx, spawnRoom.cz);
  const bossPos = toWorld(bossRoom.cx, bossRoom.cz);

  // ---------- 3. floor mesh (single displaced plane, vertex-colored) ----------
  const worldSize = GRID * CELL;
  const segs = GRID;
  const floorGeo = new THREE.PlaneGeometry(worldSize, worldSize, segs, segs);
  floorGeo.rotateX(-Math.PI / 2);
  const fpos = floorGeo.attributes.position;
  const fcolors = new Float32Array(fpos.count * 3);
  const cA = new THREE.Color(theme.ground), cB = new THREE.Color(theme.groundAlt);
  for (let i = 0; i < fpos.count; i++) {
    const x = fpos.getX(i), z = fpos.getZ(i);
    const cellX = Math.floor(x / CELL + GRID / 2), cellZ = Math.floor(z / CELL + GRID / 2);
    const isFloor = cellX >= 0 && cellX < GRID && cellZ >= 0 && cellZ < GRID && solid[idx(cellX, cellZ)] === 0;
    fpos.setY(i, isFloor ? fbm2D(x * 0.2, z * 0.2, 2, 5) * 0.12 : 0);
    const t = (noise2D(x * 0.35, z * 0.35, 9) + 1) / 2;
    const c = cA.clone().lerp(cB, t);
    fcolors[i * 3] = c.r; fcolors[i * 3 + 1] = c.g; fcolors[i * 3 + 2] = c.b;
  }
  floorGeo.setAttribute('color', new THREE.BufferAttribute(fcolors, 3));
  floorGeo.computeVertexNormals();
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  floor.receiveShadow = true;
  group.add(floor);

  // ---------- 4. walls: instanced boxes on wall cells adjacent to floor ----------
  const wallCells = [];
  for (let cz = 0; cz < GRID; cz++) {
    for (let cx = 0; cx < GRID; cx++) {
      if (solid[idx(cx, cz)] !== 1) continue;
      let adj = false;
      for (let dz = -1; dz <= 1 && !adj; dz++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, nz = cz + dz;
        if (nx >= 0 && nx < GRID && nz >= 0 && nz < GRID && solid[idx(nx, nz)] === 0) { adj = true; break; }
      }
      if (adj) wallCells.push([cx, cz]);
    }
  }
  const wallGeo = new THREE.BoxGeometry(CELL, 4.2, CELL);
  // material color stays white; per-instance tint carries the theme color
  const wallMat = stdMat(0xffffff, { roughness: 0.9 });
  const walls = new THREE.InstancedMesh(wallGeo, wallMat, wallCells.length);
  const m4 = new THREE.Matrix4();
  const colTint = new THREE.Color();
  wallCells.forEach(([cx, cz], i) => {
    const wx = (cx - GRID / 2 + 0.5) * CELL, wz = (cz - GRID / 2 + 0.5) * CELL;
    const h = 3.4 + noise2D(cx * 0.4, cz * 0.4, 3) * 1.4;
    m4.makeScale(1, h / 4.2, 1);
    m4.setPosition(wx, h / 2 - 0.4, wz);
    walls.setMatrixAt(i, m4);
    // brightness variation around the theme color (0.75..1.25 of full color)
    const shade = 0.75 + (noise2D(cx * 0.8, cz * 0.8, 7) + 1) * 0.25;
    colTint.setHex(theme.wall).multiplyScalar(shade);
    walls.setColorAt(i, colTint);
  });
  walls.castShadow = true; walls.receiveShadow = true;
  walls.instanceMatrix.needsUpdate = true;
  if (walls.instanceColor) walls.instanceColor.needsUpdate = true;
  group.add(walls);

  // top rim highlight (glowing crystal seams on some walls)
  // ---------- 5. props: crystals, torches, chests ----------
  const floorCells = [];
  for (let cz = 2; cz < GRID - 2; cz++) for (let cx = 2; cx < GRID - 2; cx++) {
    if (solid[idx(cx, cz)] === 0) floorCells.push([cx, cz]);
  }
  const farFrom = (x, z, px, pz, d) => Math.hypot(x - px, z - pz) > d;

  const crystalGeo = new THREE.OctahedronGeometry(0.5, 0);
  const crystalMat = new THREE.MeshStandardMaterial({ color: theme.crystal, emissive: theme.crystal, emissiveIntensity: 1.6, transparent: true, opacity: 0.92 });
  const crystals = new THREE.Group();
  const crystalSpots = [];
  for (let i = 0; i < 26; i++) {
    const [cx, cz] = rng.pick(floorCells);
    const w = toWorld(cx, cz);
    if (!farFrom(w.x, w.z, spawn.x, spawn.z, 6)) continue;
    crystalSpots.push(w);
    const n = rng.int(2, 4);
    for (let j = 0; j < n; j++) {
      const c = new THREE.Mesh(crystalGeo, crystalMat);
      const s = rng.float(0.4, 1.4);
      c.scale.set(s, s * rng.float(1.4, 2.6), s);
      c.position.set(w.x + rng.float(-1.2, 1.2), s * 0.5, w.z + rng.float(-1.2, 1.2));
      c.rotation.set(rng.float(-0.2, 0.2), rng.float(0, 6), rng.float(-0.2, 0.2));
      crystals.add(c);
    }
    // one light per 2 clusters to keep light count sane
    if (i % 2 === 0) {
      const l = new THREE.PointLight(theme.crystal, 8, 10, 1.8);
      l.position.set(w.x, 2, w.z);
      crystals.add(l);
    }
  }
  group.add(crystals);

  // torches along tunnels
  const torches = [];
  for (let i = 0; i < 18; i++) {
    const [cx, cz] = rng.pick(floorCells);
    const w = toWorld(cx, cz);
    if (!farFrom(w.x, w.z, spawn.x, spawn.z, 5)) continue;
    const t = makeTorch(theme.torch, i % 2 === 0);
    t.position.set(w.x, 0, w.z);
    group.add(t); torches.push(t);
  }

  // chests
  const chestPositions = [];
  for (let i = 0; i < 5 + depth; i++) {
    const room = rng.int(1, rooms.length - 1);
    const r = rooms[Math.min(room, rooms.length - 1)];
    const w = toWorld(r.x + rng.int(1, r.w - 2), r.z + rng.int(1, r.h - 2));
    chestPositions.push(w);
  }

  // ---------- 6. spawn plan ----------
  const spawnPlan = []; // {x, z, mob, elite}
  const mobOptions = theme.mobs;
  const totalMobs = Math.min(14 + depth * 8, 40);
  const safeCells = floorCells.filter(([cx, cz]) => {
    const w = toWorld(cx, cz);
    return farFrom(w.x, w.z, spawn.x, spawn.z, 12) && farFrom(w.x, w.z, bossPos.x, bossPos.z, arenaR * CELL * 0.8);
  });
  for (let i = 0; i < totalMobs && safeCells.length; i++) {
    const [cx, cz] = rng.pick(safeCells);
    const w = toWorld(cx, cz);
    const mob = rng.weighted(mobOptions);
    const elite = rng.chance(0.12 + depth * 0.03);
    spawnPlan.push({ x: w.x + rng.float(-1, 1), z: w.z + rng.float(-1, 1), mob, elite });
  }
  // boss guard (2 elites)
  for (let i = 0; i < 2; i++) {
    const a = rng.float(0, Math.PI * 2), r = rng.float(4, arenaR * CELL * 0.5);
    spawnPlan.push({ x: bossPos.x + Math.cos(a) * r, z: bossPos.z + Math.sin(a) * r, mob: rng.pick(theme.mobs)[0], elite: true });
  }

  // ---------- 7. exit portal (returns to town) ----------
  const exitPos = toWorld(spawnRoom.cx + Math.min(3, spawnRoom.w - 2), spawnRoom.cz);
  const exitPortal = buildPortal(0x57c9ff, 1.5);
  exitPortal.position.set(exitPos.x, 0, exitPos.z);
  group.add(exitPortal);

  // ---------- 8. ambient motes ----------
  const motes = buildDungeonMotes(GRID, CELL, rng, theme.crystal);
  group.add(motes);

  // ---------- 9. collision ----------
  const half = (GRID * CELL) / 2;
  function collide(pos, radius = 0.5) {
    // push out of solid cells around the entity (3x3 check + axis resolution)
    const ccx = Math.floor(pos.x / CELL + GRID / 2);
    const ccz = Math.floor(pos.z / CELL + GRID / 2);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = ccx + dx, nz = ccz + dz;
        if (nx < 0 || nx >= GRID || nz < 0 || nz >= GRID) continue;
        if (solid[idx(nx, nz)] !== 1) continue;
        // cell bounds in world space
        const minX = (nx - GRID / 2) * CELL, maxX = minX + CELL;
        const minZ = (nz - GRID / 2) * CELL, maxZ = minZ + CELL;
        // closest point on cell AABB
        const cx = Math.max(minX, Math.min(pos.x, maxX));
        const cz = Math.max(minZ, Math.min(pos.z, maxZ));
        const ddx = pos.x - cx, ddz = pos.z - cz;
        const d = Math.hypot(ddx, ddz);
        if (d < radius) {
          if (d > 0.0001) {
            pos.x = cx + (ddx / d) * radius;
            pos.z = cz + (ddz / d) * radius;
          } else {
            // center inside cell: push along smallest penetration axis
            const pl = pos.x - minX, pr = maxX - pos.x, pt = pos.z - minZ, pb = maxZ - pos.z;
            const m = Math.min(pl, pr, pt, pb);
            if (m === pl) pos.x = minX - radius;
            else if (m === pr) pos.x = maxX + radius;
            else if (m === pt) pos.z = minZ - radius;
            else pos.z = maxZ + radius;
          }
        }
      }
    }
    // hard bounds
    pos.x = Math.max(-half + 1, Math.min(half - 1, pos.x));
    pos.z = Math.max(-half + 1, Math.min(half - 1, pos.z));
  }

  return {
    theme, name: theme.name, depth, seed: seedStr,
    group,
    bounds: { minX: -half + 2, maxX: half - 2, minZ: -half + 2, maxZ: half - 2 },
    collide,
    spawnPoint: spawn,
    bossPos, bossArena: arenaR * CELL,
    spawnPlan,
    chestPositions,
    portals: [{ mesh: exitPortal, depth: 0, x: exitPos.x, z: exitPos.z, to: 'town' }],
    interactables: chestPositions.map((p, i) => ({ x: p.x, z: p.z, radius: 1.6, label: 'Treasure Chest', action: 'chest', index: i })),
    update(dt, time) {
      for (const t of torches) animateTorch(t, time);
      animatePortal(exitPortal, dt, time);
      motes.userData.update(dt, time);
      crystals.rotation.y = 0; // static; crystal shimmer via material below
      crystalMat.emissiveIntensity = 1.4 + Math.sin(time * 2) * 0.4;
    },
  };
}

function buildDungeonMotes(GRID, CELL, rng, color) {
  const count = 90;
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const half = (GRID * CELL) / 2;
  for (let i = 0; i < count; i++) {
    positions[i * 3] = rng.float(-half, half);
    positions[i * 3 + 1] = rng.float(0.5, 4);
    positions[i * 3 + 2] = rng.float(-half, half);
    phases[i] = rng.float(0, 10);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color, size: 0.12, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geo, mat);
  points.userData.update = (dt, time) => {
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] += Math.sin(time * 0.7 + phases[i]) * dt * 0.5;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return points;
}