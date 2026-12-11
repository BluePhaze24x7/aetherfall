// Richer procedural creature bodies — layered anatomy instead of single
// primitives: jointed limbs, hunches, horns/spikes/plates, multi-eye clusters,
// layered armor, glowing veins. All geometry is still generated in code and
// shared/cached for performance. Rigs expose userData animation handles
// (lLeg/rLeg/lArm/rArm/head/torso/orb/halo/crown) consumed by enemies.js.
import * as THREE from 'three';

// ---------- shared geometry cache ----------
const geoCache = new Map();
function geo(key, make) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}

const sphere = (r, w = 10, h = 8) => geo(`s${r}_${w}_${h}`, () => new THREE.SphereGeometry(r, w, h));
const capsule = (r, l, c = 3, s = 8) => geo(`c${r}_${l}_${c}_${s}`, () => new THREE.CapsuleGeometry(r, l, c, s));
const cone = (r, h, s = 6) => geo(`k${r}_${h}_${s}`, () => new THREE.ConeGeometry(r, h, s));
const box = (w, h, d) => geo(`b${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));
const rock = (r, d = 0) => geo(`r${r}_${d}`, () => new THREE.IcosahedronGeometry(r, d));
const octa = (r) => geo(`o${r}`, () => new THREE.OctahedronGeometry(r, 0));
const dodeca = (r) => geo(`d${r}`, () => new THREE.DodecahedronGeometry(r, 0));

function mesh(g, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// Pivot wrapper so rotation animates around a joint rather than the center.
function limb(mat, upperLen, lowerLen, rad, x, y, z) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  const upper = mesh(capsule(rad, upperLen), mat, 0, -upperLen / 2 - rad, 0);
  pivot.add(upper);
  let knee = null;
  if (lowerLen > 0) {
    knee = new THREE.Group();
    knee.position.y = -upperLen - rad * 2;
    const lower = mesh(capsule(rad * 0.82, lowerLen), mat, 0, -lowerLen / 2 - rad * 0.6, 0);
    knee.add(lower);
    pivot.add(knee);
  }
  pivot.userData.knee = knee;
  return pivot;
}

const shadowGeo = new THREE.CircleGeometry(1, 20);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
function blobShadow(radius) {
  const m = new THREE.Mesh(shadowGeo, shadowMat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.scale.setScalar(radius);
  m.renderOrder = 1;
  return m;
}

// ---------- material factory ----------
// `accent` is used for emissive trim/veins; `belly` slightly lightens underparts.
function mats(def) {
  const glow = def.glowColor || 0xffffff;
  const belly = new THREE.Color(def.color).lerp(new THREE.Color(0xd8cfc0), 0.34).getHex();
  const dark = new THREE.Color(def.color).multiplyScalar(0.55).getHex();
  return {
    body: new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.82, metalness: 0.08 }),
    trim: new THREE.MeshStandardMaterial({ color: dark, roughness: 0.7, metalness: 0.15 }),
    belly: new THREE.MeshStandardMaterial({ color: belly, roughness: 0.9 }),
    glow: new THREE.MeshBasicMaterial({ color: glow }),
    vein: new THREE.MeshStandardMaterial({ color: dark, emissive: glow, emissiveIntensity: 1.1, roughness: 0.5 }),
    horn: new THREE.MeshStandardMaterial({ color: 0x2e2a26, roughness: 0.45, metalness: 0.3 }),
    bone: new THREE.MeshStandardMaterial({ color: 0xcfc9b8, roughness: 0.6 }),
    eye: new THREE.MeshBasicMaterial({ color: def.eyeColor || glow }),
  };
}

const _c = new THREE.Color();
function jitterHex(hex, amt, rng) {
  _c.setHex(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  _c.getHSL(hsl);
  _c.setHSL((hsl.h + rng() * 0.06 - 0.03 + 1) % 1, THREE.MathUtils.clamp(hsl.s + rng() * 0.12 - 0.06, 0, 1), THREE.MathUtils.clamp(hsl.l + amt * (rng() * 2 - 1), 0.05, 0.95));
  return _c.getHex();
}

// ============================================================
//  Biped — humanoids, constructs, giants, bosses with crowns
// ============================================================
function buildBiped(def, M, rng) {
  const g = new THREE.Group();
  const sc = def.bossScale ? Math.max(1, def.bossScale * 0.62) : (def.family === 'giant' ? 1.35 : def.radius > 0.8 ? 1.18 : 1);
  const stocky = def.family === 'construct' || def.family === 'giant' || def.radius >= 0.85;

  const hips = new THREE.Group();
  hips.position.y = 0.78 * sc;
  g.add(hips);

  // legs
  const lLeg = limb(M.body, 0.26 * sc, 0.26 * sc, 0.11 * sc, -0.17 * sc, 0, 0);
  const rLeg = limb(M.body, 0.26 * sc, 0.26 * sc, 0.11 * sc, 0.17 * sc, 0, 0);
  if (stocky) {
    for (const L of [lLeg, rLeg]) {
      const foot = box(0.22 * sc, 0.1 * sc, 0.34 * sc);
      const fm = mesh(foot, M.trim, 0, -0.58 * sc, 0.06 * sc);
      (L.userData.knee || L).add(fm);
    }
  }
  hips.add(lLeg, rLeg);

  // torso: tapered stack — pelvis, belly, chest plates
  const torso = new THREE.Group();
  torso.position.y = 0.78 * sc;
  g.add(torso);
  torso.add(mesh(capsule(0.2 * sc, 0.22 * sc), M.belly, 0, 0.12 * sc, 0));
  const chest = mesh(capsule(0.26 * sc, 0.3 * sc), M.body, 0, 0.52 * sc, 0);
  chest.scale.z = 0.82;
  torso.add(chest);
  // chest plates / armor bands
  if (stocky) {
    const plate = mesh(box(0.46 * sc, 0.3 * sc, 0.14 * sc), M.trim, 0, 0.55 * sc, 0.18 * sc);
    torso.add(plate);
    const band = mesh(geo(`torus${sc}`, () => new THREE.TorusGeometry(0.28 * sc, 0.045 * sc, 6, 18)), M.trim, 0, 0.3 * sc, 0);
    band.rotation.x = Math.PI / 2;
    torso.add(band);
  } else {
    // glowing core seam
    torso.add(mesh(box(0.05 * sc, 0.34 * sc, 0.03 * sc), M.vein, 0, 0.5 * sc, 0.24 * sc));
  }

  // shoulder pauldrons + arms
  const lArm = limb(M.body, 0.28 * sc, 0.26 * sc, 0.085 * sc, -0.34 * sc, 0.66 * sc, 0);
  const rArm = limb(M.body, 0.28 * sc, 0.26 * sc, 0.085 * sc, 0.34 * sc, 0.66 * sc, 0);
  for (const [A, side] of [[lArm, -1], [rArm, 1]]) {
    const pauldron = mesh(stocky ? rock(0.15 * sc, 0) : sphere(0.12 * sc), stocky ? M.trim : M.body, side * 0.02, 0.04 * sc, 0);
    A.add(pauldron);
    // fist
    const knee = A.userData.knee;
    (knee || A).add(mesh(sphere(0.1 * sc, 8, 6), M.trim, 0, -0.08 * sc, 0));
    if (rng() < 0.5) {
      const spike = mesh(cone(0.05 * sc, 0.16 * sc, 5), M.horn, 0, 0.12 * sc, 0);
      A.add(spike);
    }
  }
  torso.add(lArm, rArm);

  // neck + head: skull, jaw, brow, eyes
  const neck = mesh(cylinderLike(0.07 * sc, 0.12 * sc), M.body, 0, 0.8 * sc, 0);
  torso.add(neck);
  const head = new THREE.Group();
  head.position.y = 0.95 * sc;
  torso.add(head);
  const skull = mesh(sphere(0.17 * sc, 10, 8), M.body);
  skull.scale.y = 0.92;
  head.add(skull);
  head.add(mesh(box(0.16 * sc, 0.08 * sc, 0.14 * sc), M.trim, 0, -0.12 * sc, 0.04 * sc)); // jaw
  head.add(mesh(box(0.2 * sc, 0.04 * sc, 0.08 * sc), M.trim, 0, 0.07 * sc, 0.12 * sc));   // brow
  const eyeL = mesh(sphere(0.035 * sc, 6, 6), M.eye, -0.07 * sc, 0.02 * sc, 0.14 * sc);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.07 * sc;
  head.add(eyeL, eyeR);
  if (def.family === 'humanoid' || def.family === 'undead' || rng() < 0.4) {
    const hood = mesh(cone(0.22 * sc, 0.4 * sc, 7), M.trim, 0, 0.14 * sc, -0.02 * sc);
    hood.rotation.x = -0.25;
    head.add(hood);
  }
  if (stocky || def.boss) {
    for (const side of [-1, 1]) {
      const horn = mesh(cone(0.05 * sc, 0.3 * sc, 5), M.horn, side * 0.14 * sc, 0.12 * sc, 0);
      horn.rotation.z = side * -0.55;
      head.add(horn);
    }
  }
  if (def.boss) {
    const crown = mesh(geo(`torusB${sc}`, () => new THREE.TorusGeometry(0.22 * sc, 0.03 * sc, 6, 16)), M.glow, 0, 0.2 * sc, 0);
    crown.rotation.x = Math.PI / 2;
    head.add(crown);
    g.userData.crown = crown;
    // back spikes
    for (let i = 0; i < 4; i++) {
      const sp = mesh(cone(0.07 * sc, 0.28 * sc, 5), M.horn, 0, 0.24 * sc + 0.18 * sc - i * 0.16 * sc, -0.26 * sc);
      sp.rotation.x = 0.9;
      torso.add(sp);
    }
  }

  g.userData = { hips, torso, head, lLeg, rLeg, lArm, rArm };
  g.scale.setScalar(1);
  return g;
}
function cylinderLike(r, h) { return geo(`cy${r}_${h}`, () => new THREE.CylinderGeometry(r, r * 1.2, h, 7)); }

// ============================================================
//  Quadruped — wolves, dogs, serpents, beetles
// ============================================================
function buildQuadruped(def, M, rng) {
  const g = new THREE.Group();
  const sc = def.radius > 0.55 ? 1.15 : 1;
  const bodyY = 0.52 * sc;

  const torso = new THREE.Group();
  torso.position.y = bodyY;
  g.add(torso);
  const chest = mesh(capsule(0.17 * sc, 0.34 * sc), M.body, 0, 0, 0.08 * sc);
  chest.rotation.x = Math.PI / 2;
  torso.add(chest);
  const rear = mesh(sphere(0.15 * sc, 8, 6), M.belly, 0, 0.01 * sc, -0.24 * sc);
  rear.scale.set(0.9, 0.85, 1);
  torso.add(rear);

  // spine spikes/fur ridge
  const spikeCount = rng() < 0.5 ? 3 : 4;
  for (let i = 0; i < spikeCount; i++) {
    const s = mesh(cone(0.04 * sc, (0.16 + rng() * 0.08) * sc, 4), M.trim, 0, 0.15 * sc, 0.16 * sc - i * 0.14 * sc);
    s.rotation.x = -0.35;
    torso.add(s);
  }

  // neck + head (snout)
  const head = new THREE.Group();
  head.position.set(0, 0.16 * sc, 0.34 * sc);
  torso.add(head);
  const nk = mesh(capsule(0.09 * sc, 0.1 * sc), M.body, 0, -0.03 * sc, -0.06 * sc);
  nk.rotation.x = 1.1;
  head.add(nk);
  const skull = mesh(sphere(0.11 * sc, 8, 7), M.body);
  skull.scale.set(0.85, 0.8, 1.2);
  head.add(skull);
  const snout = mesh(box(0.1 * sc, 0.08 * sc, 0.16 * sc), M.trim, 0, -0.03 * sc, 0.14 * sc);
  head.add(snout);
  const jaw = mesh(box(0.08 * sc, 0.04 * sc, 0.12 * sc), M.bone, 0, -0.08 * sc, 0.13 * sc);
  head.add(jaw);
  const eyeL = mesh(sphere(0.026 * sc, 6, 6), M.eye, -0.06 * sc, 0.03 * sc, 0.08 * sc);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.06 * sc;
  head.add(eyeL, eyeR);
  if (rng() < 0.6) {
    for (const side of [-1, 1]) {
      const ear = mesh(cone(0.04 * sc, 0.12 * sc, 4), M.trim, side * 0.07 * sc, 0.12 * sc, -0.02 * sc);
      ear.rotation.z = side * -0.3;
      head.add(ear);
    }
  }

  // legs (front pair + rear pair) as pivots on torso
  const lLeg = limb(M.body, 0.2 * sc, 0.2 * sc, 0.05 * sc, -0.13 * sc, -0.02, 0.2 * sc);
  const rLeg = limb(M.body, 0.2 * sc, 0.2 * sc, 0.05 * sc, 0.13 * sc, -0.02, 0.2 * sc);
  const lArm = limb(M.body, 0.18 * sc, 0.18 * sc, 0.055 * sc, -0.14 * sc, -0.04, -0.22 * sc);
  const rArm = limb(M.body, 0.18 * sc, 0.18 * sc, 0.055 * sc, 0.14 * sc, -0.04, -0.22 * sc);
  torso.add(lLeg, rLeg, lArm, rArm);

  // tail: 2-segment with glowing tip
  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.06 * sc, -0.32 * sc);
  const t1 = mesh(capsule(0.035 * sc, 0.16 * sc), M.body, 0, 0.06 * sc, -0.1 * sc);
  t1.rotation.x = -1.9;
  const t2 = mesh(capsule(0.028 * sc, 0.14 * sc), M.trim, 0, 0.16 * sc, -0.2 * sc);
  t2.rotation.x = -2.2;
  const tip = mesh(sphere(0.04 * sc, 6, 6), M.glow, 0, 0.26 * sc, -0.26 * sc);
  tailBase.add(t1, t2, tip);
  torso.add(tailBase);

  g.userData = { torso, head, lLeg, rLeg, lArm, rArm, tail: tailBase };
  g.scale.setScalar(1);
  return g;
}

// ============================================================
//  Caster — witches, hags, fae: robed figure or floating apparition
// ============================================================
function buildCaster(def, M, rng) {
  const g = new THREE.Group();
  const floating = def.family === 'fae' || def.family === 'elemental';

  if (floating) {
    // wraith: tattered floating shroud + core
    const shroud = mesh(cone(0.3, 0.85, 8), M.body, 0, 0.85, 0);
    shroud.material.side = THREE.DoubleSide;
    // tatter cuts: three smaller cones hanging
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rng();
      const t = mesh(cone(0.07, 0.3, 4), M.trim, Math.cos(a) * 0.16, 0.42, Math.sin(a) * 0.16);
      t.rotation.x = Math.PI;
      g.add(t);
    }
    const head = new THREE.Group(); head.position.y = 1.38; g.add(head);
    head.add(mesh(sphere(0.15, 9, 7), M.belly));
    const visor = mesh(box(0.18, 0.05, 0.06), M.eye, 0, 0.02, 0.12);
    head.add(visor);
    const core = mesh(sphere(0.1, 8, 8), M.glow, 0, 1.0, 0);
    g.add(core);
    // orbiting motes
    const motes = new THREE.Group(); motes.position.y = 0.95;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      motes.add(mesh(sphere(0.035, 5, 5), M.glow, Math.cos(a) * 0.32, rng() * 0.3 - 0.15, Math.sin(a) * 0.32));
    }
    g.add(motes);
    g.userData = { head, torso: shroud, motes, halo: core };
    return g;
  }

  // robed figure
  const robe = mesh(cone(0.34, 1.05, 9), M.body, 0, 0.53, 0);
  g.add(robe);
  const hem = mesh(geo(`torusH`, () => new THREE.TorusGeometry(0.33, 0.035, 6, 16)), M.trim, 0, 0.05, 0);
  hem.rotation.x = Math.PI / 2;
  g.add(hem);
  // sash
  const sash = mesh(box(0.06, 0.5, 0.04), M.vein, 0, 0.55, 0.28);
  sash.rotation.x = 0.12;
  g.add(sash);
  const torso = new THREE.Group(); torso.position.y = 1.02; g.add(torso);
  torso.add(mesh(capsule(0.15, 0.16), M.body, 0, 0.12, 0));
  const head = new THREE.Group(); head.position.y = 0.42; torso.add(head);
  head.add(mesh(sphere(0.145, 9, 7), M.belly));
  const eyeL = mesh(sphere(0.03, 6, 6), M.eye, -0.055, 0.02, 0.12);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.055;
  head.add(eyeL, eyeR);
  const hat = mesh(cone(0.24, 0.62, 7), M.trim, 0, 0.34, -0.01);
  hat.rotation.x = -0.12;
  head.add(hat);
  const brim = mesh(geo(`torusBr`, () => new THREE.TorusGeometry(0.23, 0.03, 5, 14)), M.trim, 0, 0.12, 0);
  brim.rotation.x = Math.PI / 2;
  head.add(brim);
  // arms with sleeves
  const lArm = limb(M.body, 0.2, 0.18, 0.055, -0.26, 0.16, 0);
  const rArm = limb(M.body, 0.2, 0.18, 0.055, 0.26, 0.16, 0);
  torso.add(lArm, rArm);
  // spell orb in right hand
  const orb = mesh(sphere(0.11, 9, 8), M.glow, 0, -0.42, 0.08);
  const orbHalo = mesh(sphere(0.17, 8, 7), new THREE.MeshBasicMaterial({ color: def.glowColor || 0xffffff, transparent: true, opacity: 0.25 }), 0, -0.42, 0.08);
  const handPivot = rArm.userData.knee || rArm;
  handPivot.add(orb, orbHalo);

  g.userData = { torso, head, lArm, rArm, orb, halo: orbHalo };
  return g;
}

// ============================================================
//  Blob — oozes, slimes, swarms of fungus
// ============================================================
function buildBlob(def, M, rng) {
  const g = new THREE.Group();
  const r = def.radius || 0.45;
  const bodyMat = new THREE.MeshStandardMaterial({
    color: def.color, roughness: 0.35, metalness: 0.05,
    transparent: true, opacity: 0.88,
    emissive: def.glowColor || 0x000000, emissiveIntensity: 0.35,
  });
  const main = mesh(sphere(r, 12, 10), bodyMat, 0, r * 0.8, 0);
  main.scale.y = 0.75;
  g.add(main);
  // inner nucleus
  g.add(mesh(sphere(r * 0.4, 8, 7), M.glow, 0, r * 0.8, 0));
  // satellite droplets
  const drops = new THREE.Group();
  const n = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const d = mesh(sphere(r * (0.16 + rng() * 0.18), 7, 6), bodyMat, Math.cos(a) * r * 0.9, r * 0.5, Math.sin(a) * r * 0.9);
    drops.add(d);
  }
  g.add(drops);
  // bubbles pinned to skin
  for (let i = 0; i < 4; i++) {
    const a = rng() * Math.PI * 2, e = rng() * 0.8;
    const b = mesh(sphere(0.045, 5, 5), M.eye, Math.cos(a) * Math.cos(e) * r * 0.8, r * 0.8 + Math.sin(e) * r * 0.55, Math.sin(a) * Math.cos(e) * r * 0.8);
    g.add(b);
  }
  g.userData = { torso: main, drops, nucleus: g.children[1] };
  return g;
}

// ============================================================
//  Golem — construct: rock chunks, crystal cores, heavy fists
// ============================================================
function buildGolem(def, M, rng) {
  const g = new THREE.Group();
  const sc = def.radius > 0.95 ? 1.2 : 1;
  const rocky = def.family === 'giant' ? false : true;

  const baseY = 0.5 * sc;
  const torso = new THREE.Group(); torso.position.y = baseY; g.add(torso);

  const lLeg = limb(M.body, 0.22 * sc, 0.2 * sc, 0.14 * sc, -0.22 * sc, 0, 0);
  const rLeg = limb(M.body, 0.22 * sc, 0.2 * sc, 0.14 * sc, 0.22 * sc, 0, 0);
  torso.add(lLeg, rLeg);

  const chest = mesh(rocky ? rock(0.34 * sc, 0) : dodeca(0.34 * sc), M.body, 0, 0.52 * sc, 0);
  chest.scale.set(1.15, 0.95, 0.85);
  torso.add(chest);
  // crystal core jutting from chest
  const core = mesh(octa(0.13 * sc), M.glow, 0, 0.55 * sc, 0.26 * sc);
  torso.add(core);
  // shoulder rocks + back shards
  for (const side of [-1, 1]) {
    torso.add(mesh(rock(0.16 * sc, 0), M.trim, side * 0.36 * sc, 0.68 * sc, 0));
  }
  for (let i = 0; i < 3; i++) {
    const sh = mesh(octa(0.09 * sc), M.vein, (rng() - 0.5) * 0.3 * sc, (0.35 + rng() * 0.4) * sc, -0.3 * sc);
    sh.rotation.set(rng() * 3, rng() * 3, 0);
    torso.add(sh);
  }
  // arms with big fists
  const lArm = limb(M.body, 0.3 * sc, 0.28 * sc, 0.11 * sc, -0.44 * sc, 0.6 * sc, 0);
  const rArm = limb(M.body, 0.3 * sc, 0.28 * sc, 0.11 * sc, 0.44 * sc, 0.6 * sc, 0);
  for (const A of [lArm, rArm]) {
    (A.userData.knee || A).add(mesh(rock(0.15 * sc, 0), M.trim, 0, -0.12 * sc, 0));
  }
  torso.add(lArm, rArm);

  const head = new THREE.Group(); head.position.y = 0.95 * sc; torso.add(head);
  head.add(mesh(rock(0.14 * sc, 0), M.body));
  const eyeL = mesh(sphere(0.035 * sc, 6, 6), M.eye, -0.05 * sc, 0.02 * sc, 0.12 * sc);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.05 * sc;
  head.add(eyeL, eyeR);

  g.userData = { torso, head, lLeg, rLeg, lArm, rArm, core };
  return g;
}

// ============================================================
//  Insect — spider / carapace crawler: body + head + 6-8 legs
// ============================================================
function buildInsect(def, M, rng) {
  const g = new THREE.Group();
  const sc = def.radius > 0.5 ? 1.2 : 1;
  const y = 0.34 * sc;

  const torso = new THREE.Group(); torso.position.y = y; g.add(torso);
  const abdomen = mesh(sphere(0.24 * sc, 10, 8), M.body, 0, 0.06 * sc, -0.26 * sc);
  abdomen.scale.set(1, 0.85, 1.2);
  torso.add(abdomen);
  // abdomen markings
  torso.add(mesh(octa(0.07 * sc), M.glow, 0, 0.22 * sc, -0.3 * sc));
  const cep = mesh(sphere(0.16 * sc, 9, 7), M.trim, 0, 0, 0.12 * sc);
  torso.add(cep);
  const head = new THREE.Group(); head.position.set(0, 0.02 * sc, 0.3 * sc); torso.add(head);
  head.add(mesh(sphere(0.1 * sc, 8, 6), M.body));
  // eye cluster
  for (let i = 0; i < 4; i++) {
    const a = -0.5 + i * 0.33;
    head.add(mesh(sphere(0.02 * sc, 5, 5), M.eye, Math.sin(a) * 0.07 * sc, 0.03 * sc, Math.cos(a) * 0.09 * sc));
  }
  // fangs
  for (const side of [-1, 1]) {
    const f = mesh(cone(0.02 * sc, 0.08 * sc, 4), M.bone, side * 0.04 * sc, -0.05 * sc, 0.1 * sc);
    f.rotation.x = 2.6;
    head.add(f);
  }
  // legs radially: 4 per side using pivots
  const legs = [];
  for (let side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.14 * sc, 0.02 * sc, 0.14 * sc - i * 0.1 * sc);
      const upper = mesh(capsule(0.022 * sc, 0.2 * sc), M.trim, side * 0.1 * sc, 0.08 * sc, 0);
      upper.rotation.z = side * -0.9;
      pivot.add(upper);
      const lower = mesh(capsule(0.016 * sc, 0.2 * sc), M.trim, side * 0.2 * sc, -0.04 * sc, 0);
      lower.rotation.z = side * 0.5;
      pivot.add(lower);
      pivot.userData.phase = i * 1.1 + (side > 0 ? Math.PI : 0);
      torso.add(pivot);
      legs.push(pivot);
    }
  }
  g.userData = { torso, head, legs, isSpider: true };
  return g;
}

// ---------- treant: walking tree spirit (special-case brute) ----------
function buildTreant(def, M, rng) {
      const g = new THREE.Group();
      const bark = new THREE.MeshStandardMaterial({ color: jitterHex(def.color, 0.07, rng), roughness: 0.95 });
      const torso = new THREE.Group(); torso.position.y = 0.55; g.add(torso);
      const trunk = mesh(capsule(0.3, 0.7), bark, 0, 0.65, 0);
      trunk.scale.z = 0.85;
      torso.add(trunk);
      // knot holes with glow
      for (let i = 0; i < 2; i++) {
        torso.add(mesh(sphere(0.05, 6, 6), M.glow, (rng() - 0.5) * 0.3, 0.55 + rng() * 0.5, 0.28));
      }
      // canopy clusters
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a6a2e, roughness: 0.9 });
      for (let i = 0; i < 4; i++) {
        const a = rng() * Math.PI * 2;
        const cl = mesh(rock(0.28 + rng() * 0.14, 0), leafMat, Math.cos(a) * 0.3, 1.3 + rng() * 0.35, Math.sin(a) * 0.3);
        torso.add(cl);
      }
      torso.add(mesh(rock(0.34, 0), leafMat, 0, 1.55, 0));
      // branch arms
      const lArm = limb(bark, 0.4, 0.35, 0.07, -0.34, 0.95, 0);
      const rArm = limb(bark, 0.4, 0.35, 0.07, 0.34, 0.95, 0);
      torso.add(lArm, rArm);
      // root legs
      const lLeg = limb(bark, 0.24, 0.2, 0.1, -0.18, 0.1, 0);
      const rLeg = limb(bark, 0.24, 0.2, 0.1, 0.18, 0.1, 0);
      torso.add(lLeg, rLeg);
      const head = new THREE.Group(); head.position.set(0, 1.15, 0.22); torso.add(head);
      head.add(mesh(sphere(0.045, 6, 6), M.eye, -0.07, 0, 0.04));
      head.add(mesh(sphere(0.045, 6, 6), M.eye, 0.07, 0, 0.04));
      g.userData = { torso, head, lLeg, rLeg, lArm, rArm };
      return g;
}

// ---------- dispatcher ----------
export function buildCreatureModel(def, rng = Math.random) {
  const g = new THREE.Group();
  const M = mats(def);
  // subtle per-instance color variation so packs never look cloned
  M.body.color.setHex(jitterHex(def.color, 0.06, rng));
  M.belly.color.setHex(jitterHex(M.belly.color.getHex(), 0.05, rng));

    const merge = (built) => { g.add(...built.children); Object.assign(g.userData, built.userData); };
  switch (def.shape) {
    case 'treant': {
      merge(buildTreant(def, M, rng));
      break;
    }
    case 'insect': {
      merge(buildInsect(def, M, rng));
      break;
    }
    case 'husk': case 'boss': case 'brute': {
      if (def.family === 'construct' || def.family === 'elemental' || def.family === 'giant') merge(buildGolem(def, M, rng));
      else merge(buildBiped(def, M, rng));
      break;
    }
    case 'stalker': {
      merge(buildQuadruped(def, M, rng));
      break;
    }
    case 'witch': {
      merge(buildCaster(def, M, rng));
      break;
    }
    case 'wisp': {
      // small glowing swarm-let: glowing core + orbiting shell + sparks
      const glow = def.glowColor || 0x7dff8a;
      const core = mesh(sphere(0.16, 9, 8), new THREE.MeshBasicMaterial({ color: glow }), 0, 0.9, 0);
      const shell = mesh(sphere(0.3, 10, 9), new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.2 }), 0, 0.9, 0);
      g.add(core, shell);
      const motes = new THREE.Group(); motes.position.y = 0.9;
      for (let i = 0; i < 4; i++) {
        const a = rng() * Math.PI * 2;
        motes.add(mesh(sphere(0.03, 5, 5), new THREE.MeshBasicMaterial({ color: def.eyeColor || glow }), Math.cos(a) * 0.38, (rng() - 0.5) * 0.3, Math.sin(a) * 0.38));
      }
      g.add(motes);
      g.userData = { halo: shell, motes, torso: core };
      break;
    }
    default: {
      merge(buildBiped(def, M, rng));
    }
  }
  g.add(blobShadow((def.radius || 0.5) + 0.15));
  return g;
}

// Generic gait animator shared by every rich rig: legs swing with `speed`,
// torso bobs, head tracks; casters hover; golems lumber.
export function animateCreature(g, dt, animT, speed01, kind = 'biped') {
  const u = g.userData;
  const t = animT;
  if (u.lLeg && u.rLeg) {
    const amp = 0.55 * speed01;
    const sw = Math.sin(t * 9) * amp;
    u.lLeg.rotation.x = sw;
    u.rLeg.rotation.x = -sw;
    if (u.lLeg.userData.knee) u.lLeg.userData.knee.rotation.x = Math.max(0, -sw) * 0.7;
    if (u.rLeg.userData.knee) u.rLeg.userData.knee.rotation.x = Math.max(0, sw) * 0.7;
    if (u.lArm && u.rArm && kind === 'biped') {
      u.lArm.rotation.x = -sw * 0.7;
      u.rArm.rotation.x = sw * 0.5;
    }
    if (u.torso) u.torso.position.y = (kind === 'biped' ? 0.78 : 0.95) + Math.abs(Math.sin(t * 9)) * 0.05 * speed01;
  } else if (u.isSpider && u.legs) {
    for (const L of u.legs) L.rotation.y = Math.sin(t * 12 + L.userData.phase) * 0.25 * (0.3 + speed01);
    if (u.torso) u.torso.position.y = 0.34 + Math.sin(t * 12) * 0.015;
  } else if (u.motes || u.drops || u.halo) {
    g.position.y += Math.sin(t * 3) * 0.0015; // handled by caller normally; keep hover via motes
    if (u.motes) u.motes.rotation.y += dt * 2.2;
    if (u.drops) u.drops.rotation.y += dt * 0.8;
  }
  if (u.tail) u.tail.rotation.y = Math.sin(t * 6) * 0.4 * (0.4 + speed01);
  if (u.head) u.head.rotation.y = Math.sin(t * 1.7) * 0.12;
}