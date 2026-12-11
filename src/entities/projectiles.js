// Pooled projectiles: player bolts/arrows and enemy bolts. Homing toward a
// target entity or a fixed ground point.
import * as THREE from 'three';

const _v = new THREE.Vector3();

export class ProjectileSystem {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.pool = [];
    this.geoBall = new THREE.SphereGeometry(1, 8, 8);
    this.geoBolt = new THREE.ConeGeometry(0.5, 1.6, 6);
    this.geoArrow = new THREE.CylinderGeometry(0.04, 0.04, 1.4, 4);
  }

  _getMesh(kind, color, radius) {
    let m = this.pool.pop();
    if (!m) {
      const mat = new THREE.MeshBasicMaterial({ color });
      m = new THREE.Mesh(this.geoBall, mat);
      m.userData.mat = mat;
    }
    m.userData.mat.color.setHex(color);
    let geo = this.geoBall;
    if (kind === 'arrow') geo = this.geoArrow;
    else if (kind === 'enemyBolt') geo = this.geoBolt;
    m.geometry = geo;
    m.scale.setScalar(radius);
    m.visible = true;
    this.game.scene.add(m);
    return m;
  }

  spawn({ x, y, z, target = null, dir = null, speed = 20, damage = 10, element = 'physical', color = 0xffffff, radius = 0.3, kind = 'bolt', fromPlayer = true, pierce = false, crit = false, explodeRadius = 0, life = 2.5, homing = 6, onHit = null }) {
    const mesh = this._getMesh(kind, color, radius);
    let dx, dz;
    if (target && target.mesh) { dx = target.mesh.position.x - x; dz = target.mesh.position.z - z; }
    else if (dir) { dx = dir.x; dz = dir.z; }
    else { dx = 0; dz = 1; }
    const len = Math.hypot(dx, dz) || 1;
    const p = {
      mesh, x, y, z,
      vx: (dx / len) * speed, vz: (dz / len) * speed,
      speed, target, damage, element, fromPlayer, pierce, crit, explodeRadius, radius,
      life, homing, color, onHit, dead: false, hitUids: new Set(),
    };
    this.list.push(p);
    mesh.position.set(x, y, z);
    return p;
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) { this._kill(p, i, false); continue; }

      // gentle homing for player bolts toward moving targets
      if (p.target && p.target.mesh && p.homing > 0) {
        const tx = p.target.mesh.position.x - p.x;
        const tz = p.target.mesh.position.z - p.z;
        const dist = Math.hypot(tx, tz) || 1;
        const desiredVx = (tx / dist) * p.speed;
        const desiredVz = (tz / dist) * p.speed;
        p.vx += (desiredVx - p.vx) * Math.min(p.homing * dt, 1);
        p.vz += (desiredVz - p.vz) * Math.min(p.homing * dt, 1);
        const vlen = Math.hypot(p.vx, p.vz) || 1;
        p.vx = (p.vx / vlen) * p.speed;
        p.vz = (p.vz / vlen) * p.speed;
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      // orient along velocity
      if (p.kind === 'arrow' || p.kind === 'enemyBolt') {
        _v.set(p.vx, 0, p.vz);
        p.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _v.normalize());
        if (p.kind === 'enemyBolt') p.mesh.rotateX(Math.PI / 2);
      }

      // trail particles
      if (Math.random() < dt * 30) this.game.fx.trail(p.x, p.y, p.z, p.color, 1, 0.25, p.radius * 2);

      // collision
      if (p.fromPlayer) {
        for (const e of this.game.enemies) {
          if (!e.alive || p.hitUids.has(e.uid)) continue;
          const d = Math.hypot(e.mesh.position.x - p.x, e.mesh.position.z - p.z);
          if (d < p.radius + e.radius) {
            p.hitUids.add(e.uid);
            this.game.onProjectileHitPlayer(p, e);
            if (!p.pierce) { this._kill(p, i, true); break; }
          }
        }
      } else {
        const pl = this.game.player;
        if (pl && !pl.dead) {
          const d = Math.hypot(pl.mesh.position.x - p.x, pl.mesh.position.z - p.z);
          if (d < p.radius + 0.5) {
            this.game.onProjectileHitPlayer(p);
            this._kill(p, i, true);
            continue;
          }
        }
      }

      if (p.x < this.game.world.bounds.minX - 5 || p.x > this.game.world.bounds.maxX + 5 ||
          p.z < this.game.world.bounds.minZ - 5 || p.z > this.game.world.bounds.maxZ + 5) {
        this._kill(p, i, false);
      }
    }
  }

  _kill(p, i, impact) {
    this.list.splice(i, 1);
    this.game.scene.remove(p.mesh);
    if (this.pool.length < 60) this.pool.push(p.mesh); else p.mesh.geometry.dispose?.();
    if (impact && p.explodeRadius > 0) {
      this.game.explodeAt(p.x, p.z, p.explodeRadius, p.damage, p.element, p);
    }
  }

  clear() {
    for (const p of this.list) { this.game.scene.remove(p.mesh); this.pool.push(p.mesh); }
    this.list.length = 0;
  }
}