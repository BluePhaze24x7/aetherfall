// Shared low-level geometry helpers for world building.
import * as THREE from 'three';

export function groundTexture(size = 256, base = '#3a4a3a', speck = '#2c3a2c', moss = '#4a6a4a') {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 8; i++) {
    g.fillStyle = Math.random() < 0.5 ? speck : moss;
    g.globalAlpha = 0.08 + Math.random() * 0.12;
    const s = 1 + Math.random() * 3;
    g.fillRect(Math.random() * size, Math.random() * size, s, s);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function rockTexture(size = 256, base = '#4a4458', dark = '#332e40') {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 6; i++) {
    g.fillStyle = Math.random() < 0.6 ? dark : '#5a5468';
    g.globalAlpha = 0.1 + Math.random() * 0.15;
    const s = 2 + Math.random() * 5;
    g.fillRect(Math.random() * size, Math.random() * size, s, s);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function stdMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.85,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    map: opts.map ?? null,
  });
}

// A simple flickering torch: pole + flame sprite + optional point light.
export function makeTorch(color = 0xffaa55, withLight = false) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.2, 6), stdMat(0x3a2a1a));
  pole.position.y = 1.1;
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshBasicMaterial({ color })
  );
  flame.position.y = 2.3;
  flame.scale.y = 1.6;
  g.add(pole, flame);
  if (withLight) {
    const light = new THREE.PointLight(color, 12, 12, 2);
    light.position.y = 2.4;
    g.add(light);
    g.userData.light = light;
  }
  g.userData.flame = flame;
  return g;
}

export function animateTorch(torch, t, seed = 0) {
  const f = torch.userData.flame;
  if (!f) return;
  const s = 1 + Math.sin(t * 12 + seed * 7) * 0.18 + Math.sin(t * 23 + seed) * 0.08;
  f.scale.set(s, 1.6 * (2 - s), s);
  if (torch.userData.light) torch.userData.light.intensity = 10 + Math.sin(t * 15 + seed * 3) * 3;
}