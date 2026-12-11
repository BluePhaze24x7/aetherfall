// Procedural low-poly character models. All geometry is built from primitives —
// no external models. Every entity gets a shadow blob, emissive trim + glow.
import * as THREE from 'three';
import { ELEMENT_COLORS } from '../data/classes.js';

const shadowGeo = new THREE.CircleGeometry(1, 20);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });

function blobShadow(radius) {
  const m = new THREE.Mesh(shadowGeo, shadowMat.clone());
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.scale.setScalar(radius);
  m.renderOrder = 1;
  return m;
}

function stdMat(color, emissive = 0x000000, emissiveIntensity = 0.7, rough = 0.8) {
  return new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity, roughness: rough, metalness: 0.1 });
}

// ---------- humanoid player rig ----------
export function buildPlayerModel(classDef) {
  const c = classDef.colors;
  const g = new THREE.Group();

  const bodyMat = stdMat(c.body);
  const trimMat = stdMat(c.trim, c.glow, 0.9);
  const glowMat = new THREE.MeshBasicMaterial({ color: c.glow });
  const skinMat = stdMat(0xd9b49a);

  // legs
  const legGeo = new THREE.CapsuleGeometry(0.13, 0.4, 3, 8);
  const legL = new THREE.Mesh(legGeo, bodyMat); legL.position.set(-0.16, 0.45, 0);
  const legR = new THREE.Mesh(legGeo, bodyMat); legR.position.set(0.16, 0.45, 0);
  // torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.5, 4, 10), bodyMat);
  torso.position.y = 1.05;
  // shoulder trim
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.4), trimMat);
  shoulders.position.y = 1.38;
  // head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), skinMat);
  head.position.y = 1.62;
  // hood / hat brim
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.42, 8), trimMat);
  hood.position.y = 1.82;
  // arms
  const armGeo = new THREE.CapsuleGeometry(0.09, 0.42, 3, 8);
  const armL = new THREE.Mesh(armGeo, bodyMat); armL.position.set(-0.42, 1.15, 0); armL.rotation.z = 0.25;
  const armR = new THREE.Mesh(armGeo, bodyMat); armR.position.set(0.42, 1.15, 0); armR.rotation.z = -0.25;

  // weapon
  const weapon = buildWeapon(classDef.weapon, c);
  weapon.position.set(0.55, 1.1, 0.1);
  weapon.rotation.z = -0.15;

  // cloak
  const cloak = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1.15, 8, 1, true, Math.PI * 0.6, Math.PI * 0.8),
    stdMat(c.body, c.glow, 0.35)
  );
  cloak.material.side = THREE.DoubleSide;
  cloak.position.set(0, 1.15, -0.12);

  // class sigil glow (orbiting mote)
  const mote = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), glowMat);
  mote.position.set(0.9, 1.6, 0.3);

  for (const m of [legL, legR, torso, shoulders, head, hood, armL, armR]) m.castShadow = true;
  g.add(legL, legR, torso, shoulders, head, hood, armL, armR, weapon, cloak, mote, blobShadow(0.55));

  g.userData = { legL, legR, armL, armR, torso, head, weapon, mote, parts: { bodyMat, trimMat, glowMat } };
  return g;
}

function buildWeapon(kind, colors) {
  const g = new THREE.Group();
  const wood = stdMat(colors.weapon || 0x3a2417);
  const glow = new THREE.MeshBasicMaterial({ color: colors.glow });
  switch (kind) {
    case 'staff': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.7, 6), wood);
      shaft.position.y = 0.4;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), glow);
      orb.position.y = 1.3;
      g.add(shaft, orb);
      break;
    }
    case 'orb': {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), new THREE.MeshStandardMaterial({ color: colors.trim, emissive: colors.glow, emissiveIntensity: 1.4, transparent: true, opacity: 0.85 }));
      orb.position.y = 1.1;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 24), glow);
      ring.position.y = 1.1; ring.rotation.x = 1.2;
      g.add(orb, ring);
      break;
    }
    case 'scythe': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.9, 6), wood);
      shaft.position.y = 0.5;
      const blade = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 6, 16, Math.PI * 0.85), new THREE.MeshStandardMaterial({ color: 0xcabafc, emissive: 0x8a2be2, emissiveIntensity: 0.9 }));
      blade.position.set(0, 1.45, 0); blade.rotation.z = Math.PI * 0.75;
      g.add(shaft, blade);
      break;
    }
    case 'bow': {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 6, 20, Math.PI * 1.1), wood);
      arc.rotation.z = -Math.PI * 0.05; arc.rotation.y = Math.PI / 2;
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.05, 4), new THREE.MeshBasicMaterial({ color: 0xdddddd }));
      string.position.y = 0.0; string.rotation.z = 0.0;
      g.add(arc, string);
      break;
    }
    default: {
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.16), stdMat(0xbfc9d4, colors.glow, 0.4));
      sword.position.y = 0.6;
      g.add(sword);
    }
  }
  return g;
}

// ---------- enemy models ----------
export function buildEnemyModel(def) {
  const g = new THREE.Group();
  const mainMat = stdMat(def.color, def.glowColor || 0x000000, 0.8);
  const eyeMat = new THREE.MeshBasicMaterial({ color: def.eyeColor || def.glowColor || 0xffdd66 });

  switch (def.shape) {
    case 'husk': {
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.6, 3, 8), mainMat);
      torso.position.y = 0.85;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mainMat);
      head.position.y = 1.5;
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), eyeMat); eyeL.position.set(-0.08, 1.54, 0.18);
      const eyeR = eyeL.clone(); eyeR.position.x = 0.08;
      const armGeo = new THREE.CapsuleGeometry(0.08, 0.5, 3, 6);
      const armL = new THREE.Mesh(armGeo, mainMat); armL.position.set(-0.38, 1.0, 0.1); armL.rotation.x = -0.7;
      const armR = armL.clone(); armR.position.x = 0.38;
      g.add(torso, head, eyeL, eyeR, armL, armR, blobShadow(0.5));
      break;
    }
    case 'stalker': {
      const torso = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.3, 6), mainMat);
      torso.position.y = 1.0;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 5), mainMat);
      head.position.set(0, 1.85, 0.1); head.rotation.x = 0.5;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), eyeMat);
      eye.position.set(0, 1.72, 0.28);
      const legGeo = new THREE.CylinderGeometry(0.05, 0.08, 0.7, 5);
      const legL = new THREE.Mesh(legGeo, mainMat); legL.position.set(-0.18, 0.35, 0); legL.rotation.z = 0.35;
      const legR = legL.clone(); legR.position.x = 0.18; legR.rotation.z = -0.35;
      g.add(torso, head, eye, legL, legR, blobShadow(0.45));
      break;
    }
    case 'witch': {
      const robe = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 8), mainMat);
      robe.position.y = 0.75;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), stdMat(0x9a8f9e));
      head.position.y = 1.62;
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 7), mainMat);
      hat.position.y = 1.95;
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), eyeMat); eyeL.position.set(-0.07, 1.64, 0.17);
      const eyeR = eyeL.clone(); eyeR.position.x = 0.07;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: def.glowColor || 0xb44aff }));
      orb.position.set(0.5, 1.2, 0.2);
      g.add(robe, head, hat, eyeL, eyeR, orb, blobShadow(0.5));
      g.userData.orb = orb;
      break;
    }
    case 'brute': {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.6), mainMat);
      torso.position.y = 1.15;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.42), mainMat);
      head.position.y = 1.85;
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), eyeMat); eyeL.position.set(-0.12, 1.88, 0.21);
      const eyeR = eyeL.clone(); eyeR.position.x = 0.12;
      const armGeo = new THREE.BoxGeometry(0.26, 0.85, 0.26);
      const armL = new THREE.Mesh(armGeo, mainMat); armL.position.set(-0.65, 1.1, 0);
      const armR = armL.clone(); armR.position.x = 0.65;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.3), mainMat); legL.position.set(-0.25, 0.35, 0);
      const legR = legL.clone(); legR.position.x = 0.25;
      for (const m of [torso, head, armL, armR, legL, legR]) m.castShadow = true;
      g.add(torso, head, eyeL, eyeR, armL, armR, legL, legR, blobShadow(0.75));
      break;
    }
    case 'wisp': {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), new THREE.MeshBasicMaterial({ color: def.glowColor || 0x7dff8a }));
      core.position.y = 1.1;
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 10), new THREE.MeshBasicMaterial({ color: def.glowColor || 0x7dff8a, transparent: true, opacity: 0.22 }));
      halo.position.y = 1.1;
      g.add(core, halo);
      g.userData.halo = halo;
      break;
    }
    case 'boss': {
      const scale = def.bossScale || 1;
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.55 * scale, 1.1 * scale, 4, 10), mainMat);
      torso.position.y = 1.6 * scale;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.4 * scale, 12, 10), mainMat);
      head.position.y = 2.7 * scale;
      const hornMat = stdMat(0x2a2a2a, def.glowColor || 0xff4400, 0.6);
      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.12 * scale, 0.6 * scale, 6), hornMat);
      hornL.position.set(-0.3 * scale, 3.0 * scale, 0); hornL.rotation.z = 0.5;
      const hornR = hornL.clone(); hornR.position.x = 0.3 * scale; hornR.rotation.z = -0.5;
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08 * scale, 6, 6), eyeMat); eyeL.position.set(-0.16 * scale, 2.75 * scale, 0.34 * scale);
      const eyeR = eyeL.clone(); eyeR.position.x = 0.16 * scale;
      const armGeo = new THREE.CapsuleGeometry(0.16 * scale, 0.9 * scale, 3, 8);
      const armL = new THREE.Mesh(armGeo, mainMat); armL.position.set(-0.75 * scale, 1.7 * scale, 0);
      const armR = armL.clone(); armR.position.x = 0.75 * scale;
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.42 * scale, 0.05 * scale, 6, 16), new THREE.MeshBasicMaterial({ color: def.glowColor || 0xff4400 }));
      crown.position.y = 3.05 * scale; crown.rotation.x = Math.PI / 2;
      for (const m of [torso, head, armL, armR]) m.castShadow = true;
      g.add(torso, head, hornL, hornR, eyeL, eyeR, armL, armR, crown, blobShadow(1.1 * scale));
      g.userData.crown = crown;
      break;
    }
    default: {
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.6, 3, 8), mainMat);
      torso.position.y = 0.9;
      g.add(torso, blobShadow(0.5));
    }
  }
  return g;
}

// ---------- summon models ----------
export function buildSkeletonModel(tint = 0x8a2be2) {
  const g = new THREE.Group();
  const bone = stdMat(0xd8d4c8, tint, 0.25);
  const eyeMat = new THREE.MeshBasicMaterial({ color: tint });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.4, 3, 6), bone);
  torso.position.y = 0.8;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), bone);
  head.position.y = 1.32;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 5, 5), eyeMat); eyeL.position.set(-0.06, 1.35, 0.12);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.06;
  const legGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.5, 5);
  const legL = new THREE.Mesh(legGeo, bone); legL.position.set(-0.09, 0.28, 0);
  const legR = legL.clone(); legR.position.x = 0.09;
  const armGeo = new THREE.CylinderGeometry(0.035, 0.04, 0.45, 5);
  const armL = new THREE.Mesh(armGeo, bone); armL.position.set(-0.24, 0.85, 0);
  const armR = armL.clone(); armR.position.x = 0.24;
  const sword = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.1), stdMat(0xbfc9d4, tint, 0.5));
  sword.position.set(0.32, 0.9, 0.1);
  g.add(torso, head, eyeL, eyeR, legL, legR, armL, armR, sword, blobShadow(0.4));
  return g;
}

export function buildStagModel() {
  const g = new THREE.Group();
  const spirit = new THREE.MeshStandardMaterial({ color: 0xbdffd0, emissive: 0x2aff77, emissiveIntensity: 0.8, transparent: true, opacity: 0.75 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.8, 3, 8), spirit);
  torso.rotation.z = Math.PI / 2; torso.position.y = 0.85;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 6), spirit);
  neck.position.set(0.5, 1.2, 0); neck.rotation.z = -0.5;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 6), spirit);
  head.position.set(0.68, 1.45, 0); head.rotation.z = -1.4;
  const hornMat = new THREE.MeshBasicMaterial({ color: 0xd2ffdd, transparent: true, opacity: 0.9 });
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.5, 5), hornMat);
  hornL.position.set(0.55, 1.72, 0.12); hornL.rotation.z = 0.4;
  const hornR = hornL.clone(); hornR.position.z = -0.12; hornR.rotation.z = -0.1; hornR.rotation.x = 0.3;
  const legGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.7, 5);
  for (const [lx, lz] of [[0.3, 0.15], [0.3, -0.15], [-0.3, 0.15], [-0.3, -0.15]]) {
    const leg = new THREE.Mesh(legGeo, spirit);
    leg.position.set(lx, 0.4, lz);
    g.add(leg);
  }
  g.add(torso, neck, head, hornL, hornR, blobShadow(0.6));
  return g;
}

// Portal effect (town + dungeon transitions)
export function buildPortal(color = 0x7a5cff, radius = 1.6) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.12, 10, 40),
    new THREE.MeshStandardMaterial({ color: 0x444455, emissive: color, emissiveIntensity: 1.2, roughness: 0.4 })
  );
  ring.position.y = radius;
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.92, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
  );
  disc.position.y = radius;
  const swirl = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.55, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
  );
  swirl.position.y = radius;
  g.add(ring, disc, swirl);
  g.userData = { ring, disc, swirl, color };

  const light = new THREE.PointLight(color, 18, 14, 2);
  light.position.y = radius;
  g.add(light);
  return g;
}

export function animatePortal(portal, dt, time) {
  portal.userData.swirl.rotation.z += dt * 1.4;
  portal.userData.disc.rotation.z -= dt * 0.6;
  const p = 1 + Math.sin(time * 2.2) * 0.05;
  portal.userData.disc.scale.setScalar(p);
}