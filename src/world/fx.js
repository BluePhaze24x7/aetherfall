// Pooled visual effects: particles, shockwave rings, damaging ground zones,
// lightning arcs, and dynamic light flashes. Everything procedural, zero assets.
import * as THREE from 'three';

const MAX_PARTICLES = 3000;

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

const PARTICLE_VS = `
attribute float size;
attribute float alpha;
attribute vec3 pcolor;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vColor = pcolor;
  vAlpha = alpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * 160.0 / max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
}`;

const PARTICLE_FS = `
uniform sampler2D map;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 tex = texture2D(map, gl_PointCoord);
  if (tex.a < 0.01) discard;
  gl_FragColor = vec4(vColor * tex.rgb, tex.a * vAlpha);
}`;

class ParticlePool {
  constructor(scene, texture) {
    this.count = 0;
    this.capacity = MAX_PARTICLES;
    this.positions = new Float32Array(this.capacity * 3);
    this.colors = new Float32Array(this.capacity * 3);
    this.sizes = new Float32Array(this.capacity);
    this.alphas = new Float32Array(this.capacity);
    this.vel = new Float32Array(this.capacity * 3);
    this.life = new Float32Array(this.capacity);
    this.maxLife = new Float32Array(this.capacity);
    this.gravity = new Float32Array(this.capacity);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('pcolor', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alphas, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: texture } },
      vertexShader: PARTICLE_VS,
      fragmentShader: PARTICLE_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
  }

  spawn(px, py, pz, vx, vy, vz, hex, life, size, gravity = -10) {
    if (this.count >= this.capacity) return;
    const i = this.count++;
    this.positions[i * 3] = px; this.positions[i * 3 + 1] = py; this.positions[i * 3 + 2] = pz;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    const c = _tmpColor.setHex(hex);
    this.colors[i * 3] = c.r; this.colors[i * 3 + 1] = c.g; this.colors[i * 3 + 2] = c.b;
    this.life[i] = this.maxLife[i] = life;
    this.sizes[i] = size;
    this.alphas[i] = 1;
    this.gravity[i] = gravity;
  }

  update(dt) {
    let n = this.count;
    for (let i = 0; i < n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        // swap-remove with the last live particle
        n--;
        for (const arr of [this.positions, this.vel, this.colors]) {
          arr[i * 3] = arr[n * 3]; arr[i * 3 + 1] = arr[n * 3 + 1]; arr[i * 3 + 2] = arr[n * 3 + 2];
        }
        this.sizes[i] = this.sizes[n];
        this.alphas[i] = this.alphas[n];
        this.life[i] = this.life[n]; this.maxLife[i] = this.maxLife[n]; this.gravity[i] = this.gravity[n];
        i--; continue;
      }
      this.vel[i * 3 + 1] += this.gravity[i] * dt;
      this.positions[i * 3] += this.vel[i * 3] * dt;
      this.positions[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.positions[i * 3 + 1] < 0.05) { this.positions[i * 3 + 1] = 0.05; this.vel[i * 3 + 1] *= -0.3; }
      const t = this.life[i] / this.maxLife[i];
      this.alphas[i] = t * t;
    }
    this.count = n;
    this.geo.setDrawRange(0, n);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.pcolor.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
    this.geo.attributes.alpha.needsUpdate = true;
  }
}

const _tmpColor = new THREE.Color();

export class FXSystem {
  constructor(scene) {
    this.scene = scene;
    this.glowTexture = makeGlowTexture();
    this.particles = new ParticlePool(scene, this.glowTexture);
    this.rings = [];
    this.zones = [];
    this.arcs = [];
    this.lightFlashes = [];
    this.time = 0;

    this.ringGeo = new THREE.RingGeometry(0.85, 1, 48);
    this.discGeo = new THREE.CircleGeometry(1, 40);
  }

  // ---------- particles ----------
  burst({ x, y = 1, z, color = 0xffffff, count = 20, speed = 6, life = 0.6, size = 0.4, gravity = -10, spread = 1, up = 0.5 }) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * speed * spread;
      this.particles.spawn(
        x, y, z,
        Math.cos(a) * r, Math.random() * speed * up + 1, Math.sin(a) * r,
        color, life * (0.5 + Math.random() * 0.5), size * (0.6 + Math.random() * 0.8), gravity,
      );
    }
  }

  trail(x, y, z, color, count = 3, life = 0.35, spread = 0.4) {
    for (let i = 0; i < count; i++) {
      this.particles.spawn(
        x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, z + (Math.random() - 0.5) * spread,
        (Math.random() - 0.5) * 1.5, Math.random() * 2, (Math.random() - 0.5) * 1.5,
        color, life * (0.5 + Math.random() * 0.5), 0.3, -2,
      );
    }
  }

  // ---------- ring shockwave ----------
  ring({ x, z, color = 0xffffff, from = 0.5, to = 6, life = 0.4, y = 0.15, opacity = 0.9 }) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.rings.push({ mesh, mat, x, z, from, to, life, maxLife: life });
  }

  // ---------- damaging / recurring ground zone ----------
  zone({ x, z, radius, color, life, tick, onExpire, opacity = 0.45, pulse = true }) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(this.discGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.1, z);
    mesh.scale.setScalar(radius);
    this.scene.add(mesh);
    const zone = { mesh, mat, x, z, radius, life, maxLife: life, tick, onExpire, opacity, pulse, pulseT: Math.random() * 10 };
    this.zones.push(zone);
    return zone;
  }

  // ---------- lightning arc ----------
  arc(from, to, color = 0xcfb6ff, life = 0.18, segments = 8, jitter = 0.6) {
    const pts = [];
    const dir = new THREE.Vector3().subVectors(to, from);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().copy(from).addScaledVector(dir, t);
      if (i > 0 && i < segments) {
        p.x += (Math.random() - 0.5) * jitter;
        p.y += (Math.random() - 0.5) * jitter;
        p.z += (Math.random() - 0.5) * jitter;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.arcs.push({ line, mat, life, maxLife: life });
    // sparks along the path
    for (let i = 0; i < 6; i++) {
      const t = Math.random();
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      this.trail(p.x, p.y, p.z, color, 2, 0.25, 0.5);
    }
  }

  // ---------- light flash ----------
  flash({ x, y = 3, z, color = 0xffaa55, intensity = 40, distance = 18, life = 0.35 }) {
    if (this.lightFlashes.length > 5) return;
    const light = new THREE.PointLight(color, intensity, distance, 2);
    light.position.set(x, y, z);
    this.scene.add(light);
    this.lightFlashes.push({ light, life, maxLife: life, intensity });
  }

  // ---------- composite spells ----------
  explosion(x, z, color = 0xff6a2a, radius = 5, { light = true } = {}) {
    this.burst({ x, y: 1, z, color, count: 34, speed: radius * 2.2, life: 0.55, size: 0.55 });
    this.burst({ x, y: 0.5, z, color: 0xffe0a8, count: 14, speed: radius * 1.2, life: 0.4, size: 0.35 });
    this.ring({ x, z, color, from: 0.5, to: radius * 1.3, life: 0.35 });
    if (light) this.flash({ x, z, color, intensity: 60, distance: radius * 4 });
  }

  frostburst(x, z, radius = 4) {
    this.burst({ x, y: 0.8, z, color: 0x66d9ff, count: 26, speed: radius * 2, life: 0.6, size: 0.45, gravity: -6 });
    this.ring({ x, z, color: 0x99e5ff, from: 0.5, to: radius * 1.2, life: 0.45 });
    this.flash({ x, z, color: 0x66d9ff, intensity: 30, distance: radius * 3.5 });
  }

  update(dt) {
    this.time += dt;
    // Ambient particle field (fireflies / magic motes) is handled by the world;
    // this pool is for transient spell/combat particles.
    this.particles.update(dt);

    // rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh); r.mat.dispose();
        this.rings.splice(i, 1); continue;
      }
      const t = 1 - r.life / r.maxLife;
      const scale = r.from + (r.to - r.from) * (t * t * (3 - 2 * t));
      r.mesh.scale.setScalar(scale);
      r.mat.opacity = 0.9 * (1 - t);
    }

    // zones
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const zn = this.zones[i];
      zn.life -= dt;
      if (zn.life <= 0) {
        this.scene.remove(zn.mesh); zn.mat.dispose();
        if (zn.onExpire) zn.onExpire(zn);
        this.zones.splice(i, 1); continue;
      }
      if (zn.pulse) {
        zn.pulseT += dt;
        const s = 1 + Math.sin(zn.pulseT * 8) * 0.06;
        zn.mesh.scale.setScalar(zn.radius * s);
        zn.mat.opacity = zn.opacity * (0.8 + Math.sin(zn.pulseT * 6) * 0.2) * Math.min(zn.life * 2, 1);
      } else {
        zn.mat.opacity = zn.opacity * Math.min(zn.life * 2, 1);
      }
      if (zn.tick) zn.tick(dt, zn);
    }

    // arcs
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i];
      a.life -= dt;
      if (a.life <= 0) {
        this.scene.remove(a.line); a.line.geometry.dispose(); a.mat.dispose();
        this.arcs.splice(i, 1); continue;
      }
      a.mat.opacity = 0.95 * (a.life / a.maxLife);
    }

    // light flashes
    for (let i = this.lightFlashes.length - 1; i >= 0; i--) {
      const f = this.lightFlashes[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.scene.remove(f.light);
        this.lightFlashes.splice(i, 1); continue;
      }
      f.light.intensity = f.intensity * (f.life / f.maxLife);
    }
  }
}