// Hearthvale: the hand-built town hub. Reforge your flask, check your bag,
// then step through the portals into the procedurally generated wilds.
import * as THREE from 'three';
import { stdMat, groundTexture, makeTorch, animateTorch } from './geometry.js';
import { buildPortal, animatePortal } from '../entities/models.js';
import { noise2D, fbm2D } from '../utils/math.js';
import { RNG } from '../utils/rng.js';

export const TOWN_RADIUS = 46;

export function buildTown(game) {
  const g = new THREE.Group();
  const rng = new RNG('hearthvale');
  const torches = [];
  const portals = [];

  // ---- ground: rolling glowing meadow ----
  const groundGeo = new THREE.PlaneGeometry(TOWN_RADIUS * 2.4, TOWN_RADIUS * 2.4, 90, 90);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cGrass = new THREE.Color(0x2e4a34);
  const cMoss = new THREE.Color(0x3f6a4a);
  const cGlow = new THREE.Color(0x5a8a6a);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    // flatten center for the plaza, gentle hills near edges
    const h = dist < 14 ? 0 : fbm2D(x * 0.04, z * 0.04, 3, 7) * Math.min((dist - 14) * 0.06, 2.2);
    pos.setY(i, h);
    const t = (noise2D(x * 0.15, z * 0.15, 3) + 1) / 2;
    const c = cGrass.clone().lerp(cMoss, t);
    if (noise2D(x * 0.5, z * 0.5, 11) > 0.75) c.lerp(cGlow, 0.5);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true;
  g.add(ground);

  // ---- central plaza: runestone ring + aether font ----
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(13, 40), stdMat(0x4a4a5a, { roughness: 0.9 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.02;
  plaza.receiveShadow = true;
  g.add(plaza);

  // glowing rune ring
  const runeRing = new THREE.Mesh(
    new THREE.RingGeometry(6.5, 7, 48),
    new THREE.MeshBasicMaterial({ color: 0x7a5cff, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
  );
  runeRing.rotation.x = -Math.PI / 2; runeRing.position.y = 0.05;
  g.add(runeRing);

  // aether font (center piece)
  const fontBase = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 1, 8), stdMat(0x5a5a70));
  fontBase.position.y = 0.5;
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(2, 24),
    new THREE.MeshBasicMaterial({ color: 0x66c9ff, transparent: true, opacity: 0.8 })
  );
  water.rotation.x = -Math.PI / 2; water.position.y = 1.02;
  const fontLight = new THREE.PointLight(0x66c9ff, 20, 22, 2);
  fontLight.position.y = 2.5;
  g.add(fontBase, water, fontLight);
  g.userData.fontWater = water;

  // runestones around the plaza
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.4 + rng.float(0, 0.8), 0.5), stdMat(0x6a6a80));
    stone.position.set(Math.cos(a) * 10.5, 1.2, Math.sin(a) * 10.5);
    stone.rotation.y = a + rng.float(-0.2, 0.2);
    stone.castShadow = true;
    const glyph = new THREE.Mesh(
      new THREE.PlaneGeometry(0.4, 0.8),
      new THREE.MeshBasicMaterial({ color: 0x9a7aff, transparent: true, opacity: 0.9 })
    );
    glyph.position.set(Math.cos(a) * 10.2, 1.5, Math.sin(a) * 10.2);
    glyph.rotation.y = a + Math.PI;
    g.add(stone, glyph);
  }

  // ---- great tree of hearthvale (the magical centerpiece) ----
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.6, 9, 8), stdMat(0x4a3626));
  trunk.position.y = 4.5;
  trunk.castShadow = true;
  tree.add(trunk);
  const canopyColors = [0x2a6a4a, 0x3a8a5a, 0x2a7a6a];
  for (let i = 0; i < 7; i++) {
    const blob = new THREE.Mesh(
      new THREE.SphereGeometry(rng.float(2.4, 4.2), 8, 7),
      stdMat(rng.pick(canopyColors), { emissive: 0x1a4a3a, emissiveIntensity: 0.35 })
    );
    blob.position.set(rng.float(-3.5, 3.5), rng.float(8.5, 12), rng.float(-3.5, 3.5));
    blob.castShadow = true;
    tree.add(blob);
  }
  // hanging lanterns
  for (let i = 0; i < 10; i++) {
    const a = rng.float(0, Math.PI * 2);
    const r = rng.float(2.5, 5);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffc46a }));
    lantern.position.set(Math.cos(a) * r, rng.float(6.5, 9), Math.sin(a) * r);
    tree.add(lantern);
  }
  const treeLight = new THREE.PointLight(0x6affc9, 16, 30, 2);
  treeLight.position.y = 10;
  tree.add(treeLight);
  tree.position.set(-22, 0, 16);
  g.add(tree);
  g.userData.tree = tree;

  // ---- huts ----
  const hutSpots = [[18, -14], [24, 6], [14, 20], [-16, -20], [-26, -8], [4, -26]];
  for (const [hx, hz] of hutSpots) {
    const hut = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.7, 2.6, 7), stdMat(0x6a5138));
    base.position.y = 1.3; base.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 2.4, 7), stdMat(rng.pick([0x8a4a3a, 0x5a6a8a, 0x7a5a3a])));
    roof.position.y = 3.7; roof.castShadow = true;
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.7), new THREE.MeshBasicMaterial({ color: 0x2a1a0a }));
    const a = Math.atan2(-hz, -hx); // face center
    door.position.set(Math.cos(a) * 2.55, 0.9, Math.sin(a) * 2.55);
    door.rotation.y = -a + Math.PI / 2;
    const window = new THREE.Mesh(new THREE.CircleGeometry(0.3, 8), new THREE.MeshBasicMaterial({ color: 0xffc46a }));
    window.position.set(Math.cos(a + 0.8) * 2.5, 1.8, Math.sin(a + 0.8) * 2.5);
    window.rotation.y = -(a + 0.8) + Math.PI / 2;
    hut.add(base, roof, door, window);
    hut.position.set(hx, 0, hz);
    g.add(hut);
    const torch = makeTorch(0xffaa55, true);
    torch.position.set(hx + Math.cos(a) * 3.4, 0, hz + Math.sin(a) * 3.4);
    g.add(torch); torches.push(torch);
  }

  // ---- forge (potion refill station marker) ----
  const forge = new THREE.Group();
  const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.7), stdMat(0x3a3a44, { metalness: 0.6, roughness: 0.4 }));
  anvil.position.y = 0.4;
  const ember = new THREE.PointLight(0xff7722, 14, 12, 2);
  ember.position.y = 1.2;
  const coals = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff6622 }));
  coals.position.y = 0.2; coals.scale.y = 0.4;
  forge.add(anvil, ember, coals);
  forge.position.set(10, 0, 12);
  g.add(forge);
  g.userData.forgePos = new THREE.Vector3(10, 0, 12);

  // ---- boundary: standing stones + glow fog wall ----
  const stoneCount = 26;
  for (let i = 0; i < stoneCount; i++) {
    const a = (i / stoneCount) * Math.PI * 2;
    const r = TOWN_RADIUS - 2 + rng.float(-1, 1);
    const h = rng.float(3, 6);
    const stone = new THREE.Mesh(new THREE.BoxGeometry(rng.float(1, 1.8), h, rng.float(0.8, 1.4)), stdMat(0x55556a));
    stone.position.set(Math.cos(a) * r, h / 2 - 0.3, Math.sin(a) * r);
    stone.rotation.y = a;
    stone.rotation.z = rng.float(-0.08, 0.08);
    stone.castShadow = true;
    g.add(stone);
  }

  // ---- portals to the wilds: three overworld regions + the Rift of Depths ----
  const REGION_PORTAL_COLORS = { forest: 0x57ffc2, swamp: 0x9fd44a, mountain: 0x7ab8ff };
  const regionPortals = {};
  const regionKeys = ['forest', 'swamp', 'mountain'];
  for (let i = 0; i < regionKeys.length; i++) {
    const a = -Math.PI / 2 - 0.75 + i * 0.5;  // south-west arc
    const px = Math.cos(a) * 17, pz = Math.sin(a) * 17;
    const key = regionKeys[i];
    const portal = buildPortal(REGION_PORTAL_COLORS[key], 1.6);
    portal.position.set(px, 0, pz);
    portal.rotation.y = -a + Math.PI / 2;
    g.add(portal);
    regionPortals[key] = { mesh: portal, key, x: px, z: pz };
  }
  // Rift of Depths (dungeon chain), tucked east
  {
    const a = -Math.PI / 2 + 1.05;
    const px = Math.cos(a) * 17, pz = Math.sin(a) * 17;
    const portal = buildPortal(0x57ffc2, 1.8);
    portal.position.set(px, 0, pz);
    portal.rotation.y = -a + Math.PI / 2;
    g.add(portal);
    portals.push({ mesh: portal, depth: 1, x: px, z: pz });
  }

  // portal name plates are handled by HUD world-labels via game.world.interactables

  // ---- floating motes (ambient magic) ----
  const motes = buildMotes(TOWN_RADIUS, 120, 0x9affd9);
  g.add(motes);

  return {
    name: 'Hearthvale',
    group: g,
    bounds: { minX: -TOWN_RADIUS + 2, maxX: TOWN_RADIUS - 2, minZ: -TOWN_RADIUS + 2, maxZ: TOWN_RADIUS - 2 },
    collide: townCollide,
    portals,
    regionPortals,
    interactables: [
      { x: 10, z: 12, radius: 2.5, label: 'Hearth Forge (stand here to refill flasks)', action: 'forge' },
    ],
    update(dt, time) {
      for (const t of torches) animateTorch(t, time);
      for (const p of portals) animatePortal(p.mesh, dt, time);
      for (const k of regionKeys) if (regionPortals[k]) animatePortal(regionPortals[k].mesh, dt, time);
      g.userData.fontWater.rotation.z += dt * 0.4;
      motes.userData.update(dt, time);
      if (g.userData.tree) g.userData.tree.rotation.y = Math.sin(time * 0.1) * 0.02;
    },
    spawnPoint: { x: 0, z: 8 },
  };
}

// Soft radial collision against fixed obstacles (plaza fountain, tree, huts).
const OBSTACLES = [
  { x: 0, z: 0, r: 3.2 },        // font
  { x: -22, z: 16, r: 3.0 },     // great tree
  { x: 18, z: -14, r: 3.0 }, { x: 24, z: 6, r: 3.0 }, { x: 14, z: 20, r: 3.0 },
  { x: -16, z: -20, r: 3.0 }, { x: -26, z: -8, r: 3.0 }, { x: 4, z: -26, r: 3.0 },
  { x: 10, z: 12, r: 1.4 },      // forge
];

function townCollide(pos, radius = 0.5) {
  for (const o of OBSTACLES) {
    const dx = pos.x - o.x, dz = pos.z - o.z;
    const d = Math.hypot(dx, dz);
    const min = o.r + radius;
    if (d < min && d > 0.001) {
      pos.x = o.x + (dx / d) * min;
      pos.z = o.z + (dz / d) * min;
    }
  }
  // circular boundary
  const d = Math.hypot(pos.x, pos.z);
  const max = TOWN_RADIUS - 2.5;
  if (d > max) { pos.x *= max / d; pos.z *= max / d; }
}

function buildMotes(radius, count, color) {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radius;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = 0.5 + Math.random() * 6;
    positions[i * 3 + 2] = Math.sin(a) * r;
    phases[i] = Math.random() * 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color, size: 0.14, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geo, mat);
  points.userData.update = (dt, time) => {
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] += Math.sin(time * 0.8 + phases[i]) * dt * 0.6;
      arr[i * 3] += Math.cos(time * 0.3 + phases[i]) * dt * 0.4;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return points;
}