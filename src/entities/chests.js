// Treasure chests: click or walk near to open; burst loot.
import * as THREE from 'three';
import { stdMat } from '../world/geometry.js';

export function buildChest() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.7), stdMat(0x6a4a2a));
  body.position.y = 0.3;
  body.castShadow = true;
  const lid = new THREE.Group();
  const lidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.1, 8, 1, false, 0, Math.PI), stdMat(0x7a5a34));
  lidMesh.rotation.z = Math.PI / 2;
  lidMesh.position.y = 0;
  lid.position.set(0, 0.6, -0.35);
  lid.add(lidMesh);
  const bands = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 0.74), stdMat(0xd9a94a, { metalness: 0.6, roughness: 0.35 }));
  bands.position.y = 0.62;
  const glow = new THREE.PointLight(0xffd24a, 0, 8, 2);
  glow.position.y = 1;
  g.add(body, lid, bands, glow);
  g.userData = { lid, glow, opened: false, openT: 0 };
  return g;
}

export function openChest(chest, game) {
  if (chest.userData.opened) return false;
  chest.userData.opened = true;
  // mark in the region progress cache so the chest stays looted on re-entry
  const idx = chest.userData.chestIndex;
  if (game._regionCache && idx != null) game._regionCache.openedChests.add(idx);
  game.audio.play('chest');
  game.fx.burst({ x: chest.position.x, y: 1, z: chest.position.z, color: 0xffd24a, count: 26, speed: 6, life: 0.6 });
  game.fx.flash({ x: chest.position.x, z: chest.position.z, color: 0xffd24a, intensity: 30, distance: 10, life: 0.5 });
  return true;
}

export function updateChests(dt, chests, fx = null) {
  for (const c of chests) {
    if (!c.userData.opened) {
      // gentle inviting pulse + drifting gold motes
      const u = c.userData;
      u.pulseT = (u.pulseT || 0) + dt;
      u.glow.intensity = 2.2 + Math.sin(u.pulseT * 2.4) * 1.4;
      u.sparkT = (u.sparkT || Math.random() * 2) - dt;
      if (fx && u.sparkT <= 0) {
        u.sparkT = 1.2 + Math.random() * 1.6;
        fx.trail(c.position.x, c.position.y + 0.9, c.position.z, 0xffd24a, 3, 0.8, 0.5);
      }
      continue;
    }
    c.userData.openT = Math.min(c.userData.openT + dt * 3, 1);
    const t = c.userData.openT;
    c.userData.lid.rotation.x = -t * 1.9;
    c.userData.glow.intensity = 8 * (1 - t * 0.6);
  }
}