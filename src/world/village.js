// Procedural villages: each kingdom gets one. Layout is seeded and stable.
// Contains: hearth fire (refill flasks), merchant stall (region wares),
// waystone (fast travel unlock), notice board (lore), blacksmith forge,
// healer shrine, plus N buildings.
import * as THREE from 'three';
import { stdMat } from './geometry.js';
import { RNG } from '../utils/rng.js';
import { REGION_SERVICES } from '../data/services.js';

const KIND_STYLES = {
  capital: { buildings: 10, wall: true, palette: [0x6a5138, 0x5a6a8a, 0x7a5a3a], roofs: [0x8a4a3a, 0x5a6a8a, 0x7a5a3a], grand: true },
  hold:    { buildings: 8,  wall: true,  palette: [0x6a6248, 0x5a5a52, 0x7a6a4a], roofs: [0x6a5a3a, 0x4a5a6a] },
  village: { buildings: 7,  wall: false, palette: [0x6a5138, 0x74593c], roofs: [0x8a4a3a, 0x6a5a3a] },
  hamlet:  { buildings: 4,  wall: false, palette: [0x5a4a34, 0x6a5138], roofs: [0x5a4632, 0x7a5a3a] },
  port:    { buildings: 6,  wall: false, palette: [0x5a6272, 0x6a5138], roofs: [0x4a5a7a, 0x7a4a3a] },
  oasis:   { buildings: 6,  wall: false, palette: [0xa8845a, 0x9a7a4a], roofs: [0x8a6a3a, 0xb08a5a] },
  stilt:   { buildings: 6,  wall: false, palette: [0x4a4432, 0x5a5238], roofs: [0x5a6a3a, 0x4a5a2a], stilts: true },
  cliff:   { buildings: 5,  wall: false, palette: [0x6a5a44, 0x5a4a3a], roofs: [0x3a6a4a, 0x7a5a3a] },
};

// exitAngles: local (radians) directions the outgoing roads leave the plaza.
// Buildings keep clear of those corridors, the palisade gets gates there, and
// cobble spokes connect the ring road to each gate.
export function buildVillage(kingdom, heightAt, rng, exitAngles = []) {
  const g = new THREE.Group();
  const style = KIND_STYLES[kingdom.town.kind] || KIND_STYLES.village;
  const buildings = [];
  const interactables = [];
  const torches = [];

  const angDist = (a, b) => {
    let d = Math.abs(a - b) % (Math.PI * 2);
    return d > Math.PI ? Math.PI * 2 - d : d;
  };
  const inCorridor = (a, margin = 0.52) => exitAngles.some((ca) => angDist(a, ca) < margin);

  // ---- ring road around the plaza (props sit inside, huts outside) ----
  const ringRoad = new THREE.Mesh(
    new THREE.RingGeometry(7.0, 8.5, 40),
    stdMat(0x8a7a5a, { roughness: 1 })
  );
  ringRoad.rotation.x = -Math.PI / 2;
  ringRoad.position.y = 0.04;
  ringRoad.receiveShadow = true;
  g.add(ringRoad);
  const plazaDisc = new THREE.Mesh(new THREE.CircleGeometry(7.0, 36), stdMat(0x7d7263, { roughness: 1 }));
  plazaDisc.rotation.x = -Math.PI / 2;
  plazaDisc.position.y = 0.03;
  plazaDisc.receiveShadow = true;
  g.add(plazaDisc);

  // cobbled spokes from ring road out to each gate
  const edgeR = style.wall ? 17 : 13.5;
  for (const ca of exitAngles) {
    const spoke = new THREE.Mesh(new THREE.PlaneGeometry(1.2, edgeR - 7.5), stdMat(0x8a7a5a, { roughness: 1 }));
    spoke.rotation.set(-Math.PI / 2, 0, -ca - Math.PI / 2);
    const midR = (7.5 + edgeR) / 2;
    spoke.position.set(Math.cos(ca) * midR, 0.05, Math.sin(ca) * midR);
    spoke.receiveShadow = true;
    g.add(spoke);
  }

  // center plaza: hearth fire
  const hearth = new THREE.Group();
  const fireRing = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.25, 6, 12), stdMat(0x55556a));
  fireRing.rotation.x = Math.PI / 2; fireRing.position.y = 0.15;
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 6), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
  fire.position.y = 0.9;
  const fireLight = new THREE.PointLight(0xff9040, 22, 26, 2);
  fireLight.position.y = 2;
  hearth.add(fireRing, fire, fireLight);
  g.add(hearth);
  g.userData.hearthFire = fire;
  g.userData.hearthLight = fireLight;
  interactables.push({ kind: 'hearth', x: 0, z: 0, radius: 3.0, label: 'Hearth — stand close to refill flasks' });

  // waystone
  const ws = new THREE.Group();
  const stone = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.6, 0.5), stdMat(0x6a6a80));
  stone.position.y = 1.3;
  const glyph = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.0), new THREE.MeshBasicMaterial({ color: 0x7ad9ff, transparent: true, opacity: 0.9 }));
  glyph.position.set(0, 1.5, 0.28);
  const wsLight = new THREE.PointLight(0x7ad9ff, 8, 14, 2);
  wsLight.position.y = 2;
  ws.add(stone, glyph, wsLight);
  ws.position.set(4.5, 0, 3.2);
  g.add(ws);
  g.userData.waystone = ws;
  interactables.push({ kind: 'waystone', x: 4.5, z: 3.2, radius: 2.6, label: 'Waystone — fast travel' });

  // merchant stall
  const stall = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.1), stdMat(0x6a5138));
  counter.position.y = 0.45;
  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.7), stdMat(0xb05a4a));
  awning.position.y = 2.1; awning.rotation.x = 0.12;
  const pole = new THREE.CylinderGeometry(0.06, 0.06, 2.1, 5);
  const poleM = stdMat(0x4a3626);
  const p1 = new THREE.Mesh(pole, poleM); p1.position.set(-1.1, 1.05, 0.7);
  const p2 = new THREE.Mesh(pole, poleM); p2.position.set(1.1, 1.05, 0.7);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.5), stdMat(0x7a5a34));
  crate.position.set(0.6, 0.25, -0.8);
  const flaskGlow = new THREE.PointLight(0xffc46a, 5, 10, 2);
  flaskGlow.position.y = 1.4;
  stall.add(counter, awning, p1, p2, crate, flaskGlow);
  stall.position.set(-4.8, 0, 3.0);
  stall.rotation.y = 0.5;
  g.add(stall);
  // regional wares differ per kingdom (see data/services.js)
  const svc = REGION_SERVICES[kingdom.id] || REGION_SERVICES.default;
  interactables.push({ kind: 'merchant', x: -4.8, z: 3.0, radius: 2.6, label: svc.merchant.label });

  // notice board
  const board = new THREE.Group();
  const bPlank = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.12), stdMat(0x6a5138));
  bPlank.position.y = 1.5;
  const legGeo = new THREE.CylinderGeometry(0.07, 0.07, 1.5, 5);
  const l1 = new THREE.Mesh(legGeo, stdMat(0x4a3626)); l1.position.set(-0.6, 0.75, 0);
  const l2 = l1.clone(); l2.position.x = 0.6;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshBasicMaterial({ color: 0xd8d0b8 }));
  paper.position.set(0, 1.5, 0.075);
  board.add(bPlank, l1, l2, paper);
  board.position.set(-4.3, 0, -6.8);
  board.rotation.y = Math.PI * 0.25;
  g.add(board);
  interactables.push({ kind: 'notice', x: -4.3, z: -6.8, radius: 2.2, label: `Notice board — ${kingdom.name}` });

  // Lorekeeper: robed archivist by the notice board — speaks the kingdom chronicle
  const keeper = new THREE.Group();
  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.25, 7), stdMat(0x3a3450));
  robe.position.y = 0.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), stdMat(0xc8b89a));
  head.position.y = 1.42;
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.42, 7), stdMat(0x2a2440));
  hood.position.y = 1.56;
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.26), stdMat(0x6a4a2a, { emissive: 0xffd24a, emissiveIntensity: 0.5 }));
  book.position.set(0.34, 0.95, 0.1);
  book.rotation.z = -0.4;
  const keeperLight = new THREE.PointLight(0xffd24a, 3, 6, 2);
  keeperLight.position.set(0.3, 1.3, 0.3);
  keeper.add(robe, head, hood, book, keeperLight);
  keeper.position.set(2.6, 0, -6.0);
  keeper.rotation.y = Math.PI * 0.8;
  g.add(keeper);
  g.userData.keeperBook = book;
  interactables.push({ kind: 'lorekeeper', x: 2.6, z: -6.0, radius: 2.6, label: 'Lorekeeper — ask about this land' });

  // blacksmith forge: anvil + brazier by the plaza edge
  const forge = new THREE.Group();
  const anvilBase = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.5, 7), stdMat(0x4a4238));
  anvilBase.position.y = 0.25;
  const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.4), stdMat(0x55565e));
  anvil.position.y = 0.68;
  const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 5), stdMat(0x55565e));
  anvilHorn.rotation.z = -Math.PI / 2;
  anvilHorn.position.set(0.62, 0.7, 0);
  const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.6, 8), stdMat(0x3a3226));
  brazier.position.set(1.5, 0.3, 0.4);
  const forgeFire = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 6), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
  forgeFire.position.set(1.5, 0.85, 0.4);
  const forgeLight = new THREE.PointLight(0xff7a2a, 8, 12, 2);
  forgeLight.position.set(1.5, 1.4, 0.4);
  const quench = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.5, 8), stdMat(0x2a3a4a));
  quench.position.set(-1.4, 0.25, 0.5);
  forge.add(anvilBase, anvil, anvilHorn, brazier, forgeFire, forgeLight, quench);
  forge.position.set(5.2, 0, -3.4);
  forge.rotation.y = -0.6;
  g.add(forge);
  g.userData.forgeFire = forgeFire;
  interactables.push({ kind: 'smith', x: 5.2, z: -3.4, radius: 2.8, label: svc.smith.label });

  // healer shrine: stone basin with floating candle-light
  const shrine = new THREE.Group();
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 0.7, 8), stdMat(0x8a8578));
  basin.position.y = 0.35;
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), new THREE.MeshBasicMaterial({ color: 0x6ad9c9 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.72;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.6, 6), stdMat(0x9a948a));
  pillar.position.set(0, 0.8, -0.95);
  const candle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd9fff2 }));
  candle.position.set(0, 1.85, -0.95);
  const shrineLight = new THREE.PointLight(0x6ad9c9, 5, 10, 2);
  shrineLight.position.set(0, 1.6, 0);
  shrine.add(basin, water, pillar, candle, shrineLight);
  shrine.position.set(-1.5, 0, -3.3);
  g.add(shrine);
  g.userData.shrineCandle = candle;
  interactables.push({ kind: 'healer', x: -1.5, z: -3.3, radius: 2.8, label: svc.healer.label });

  // buildings around the ring road — clear of each other and of road corridors
  const n = style.buildings;
  const placed = [];
  const slot = (Math.PI * 2) / (n + exitAngles.length);
  let placedCount = 0;
  for (let i = 0; placedCount < n && i < n + exitAngles.length; i++) {
    // interleave slots so each road corridor keeps a gap
    const base = i * slot + rng.float(-0.1, 0.1);
    if (inCorridor(base, 0.42)) continue;
    const a = base;
    const r = rng.float(10.5, style.grand ? 15.5 : 13.5);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (placed.some((b) => Math.hypot(b.x - x, b.z - z) < 5.2)) continue;
    placed.push({ x, z });
    placedCount++;
    const hut = buildHut(rng, style);
    hut.position.set(x, 0, z);
    // face the plaza
    hut.rotation.y = -a - Math.PI / 2;
    if (style.stilts) {
      // whole plaza floats: huts and props ride stilts above flat terrain
      for (const [sx, sz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.0, 5), stdMat(0x3a3226));
        leg.position.set(sx, -1.0, sz);
        hut.add(leg);
      }
    }
    g.add(hut);
    buildings.push({ x, z, r: style.stilts ? 3.0 : 2.6 });
    if (placedCount % 2 === 0) {
      const t = buildTorch();
      t.position.set(x * 0.86, 0, z * 0.86);
      g.add(t); torches.push(t);
    }
  }

  // palisade with a gate at every road exit
  if (style.wall) {
    const R = 17;
    const count = 56;
    const seg = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 3.2, 5), stdMat(0x4a3a28), count);
    const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const s = new THREE.Vector3(1, 1, 1); const p = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const hasGate = exitAngles.some((ca) => angDist(a, ca) < 0.17);
      if (hasGate) { p.set(999, -10, 999); } else { p.set(Math.cos(a) * R, 1.4, Math.sin(a) * R); }
      q.identity(); m4.compose(p, q, s);
      seg.setMatrixAt(i, m4);
    }
    g.add(seg);
    // gate posts at each exit
    for (const ca of exitAngles) {
      for (const off of [-0.17, 0.17]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 3.8, 6), stdMat(0x3a2e20));
        post.position.set(Math.cos(ca + off) * R, 1.9, Math.sin(ca + off) * R);
        post.castShadow = true;
        g.add(post);
      }
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc46a }));
      lamp.position.set(Math.cos(ca) * R, 3.4, Math.sin(ca) * R);
      g.add(lamp);
    }
  }

  return {
    group: g,
    buildings,
    interactables,
    torches,
    radius: style.wall ? 18 : 13,
    exitAngles,
    update(dt, time) {
      const f = g.userData.hearthFire;
      f.scale.y = 1 + Math.sin(time * 9) * 0.15;
      g.userData.hearthLight.intensity = 20 + Math.sin(time * 11) * 4;
      for (const t of torches) {
        t.userData.flame.scale.setScalar(1 + Math.sin(time * 8 + t.position.x) * 0.2);
      }
      if (g.userData.keeperBook) {
        const b = g.userData.keeperBook;
        b.material.emissiveIntensity = 0.5 + Math.sin(time * 3) * 0.3;
      }
      if (g.userData.forgeFire) {
        g.userData.forgeFire.scale.y = 1 + Math.sin(time * 12) * 0.25;
      }
      if (g.userData.shrineCandle) {
        g.userData.shrineCandle.position.y = 1.85 + Math.sin(time * 2.2) * 0.08;
      }
    },
  };
}

function buildHut(rng, style) {
  const g = new THREE.Group();
  const w = rng.float(2.6, 3.6), d = rng.float(2.2, 3.0), h = rng.float(2.0, 2.6);
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stdMat(rng.pick(style.palette)));
  base.position.y = h / 2; base.castShadow = true;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, rng.float(1.6, 2.4), 4), stdMat(rng.pick(style.roofs)));
  roof.position.y = h + 0.9; roof.rotation.y = Math.PI / 4; roof.castShadow = true;
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.5), new THREE.MeshBasicMaterial({ color: 0x2a1a0a }));
  door.position.set(0, 0.75, d / 2 + 0.01);
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.24, 8), new THREE.MeshBasicMaterial({ color: 0xffc46a }));
  win.position.set(w * 0.28, h * 0.62, d / 2 + 0.012);
  g.add(base, roof, door, win);
  return g;
}

function buildTorch() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.2, 5), stdMat(0x3a3226));
  pole.position.y = 1.1;
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
  flame.position.y = 2.3;
  const light = new THREE.PointLight(0xff9040, 8, 12, 2);
  light.position.y = 2.3;
  g.add(pole, flame, light);
  g.userData = { flame, light };
  return g;
}

