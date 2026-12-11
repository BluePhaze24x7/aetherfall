// Player summons: skeletons and the spirit stag. Simple ally AI that hunts foes.
import { dist2D, angleTo, turnToward } from '../utils/math.js';
import { buildSkeletonModel, buildStagModel } from './models.js';
import { MAX_SUMMONS } from '../data/classes.js';

let minionUid = 0;

export class MinionSystem {
  constructor(game) {
    this.game = game;
    this.minions = [];
  }

  _count(type) { return this.minions.filter(m => m.type === type && m.alive).length; }

  summon(type, x, z, stats) {
    const cap = MAX_SUMMONS[type] || 2;
    while (this._count(type) >= cap) {
      const oldest = this.minions.find(m => m.type === type && m.alive);
      if (oldest) this._despawn(oldest); else break;
    }
    const mesh = type === 'skeleton' ? buildSkeletonModel() : buildStagModel();
    mesh.position.set(x, 0, z);
    this.game.scene.add(mesh);
    const m = {
      uid: ++minionUid, type, mesh, alive: true,
      damage: stats.minionDamage || 8,
      hp: type === 'skeleton' ? 60 + stats.level * 12 : 140 + stats.level * 20,
      speed: type === 'skeleton' ? 6.5 : 8.5,
      attackRange: type === 'skeleton' ? 1.8 : 2.2,
      attackCd: 0, life: type === 'skeleton' ? 12 : 14,
      facing: Math.random() * 6.28, animT: 0, target: null,
    };
    this.minions.push(m);
    this.game.fx.burst({ x, y: 1, z, color: type === 'skeleton' ? 0x8a2be2 : 0x7dff8a, count: 20, speed: 5, life: 0.5 });
    this.game.audio.play('summon');
    return m;
  }

  _despawn(m, burst = true) {
    m.alive = false;
    if (burst) {
      const c = m.type === 'skeleton' ? 0x8a2be2 : 0x7dff8a;
      this.game.fx.burst({ x: m.mesh.position.x, y: 1, z: m.mesh.position.z, color: c, count: 12, speed: 4, life: 0.4 });
    }
    this.game.scene.remove(m.mesh);
  }

  update(dt) {
    const enemies = this.game.enemies;
    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      if (!m.alive) { this.minions.splice(i, 1); continue; }
      m.life -= dt;
      if (m.life <= 0 || m.hp <= 0) { this._despawn(m); this.minions.splice(i, 1); continue; }

      // nearest enemy
      let best = null, bestD = 26;
      for (const e of enemies) {
        if (!e.alive) continue;
        const d = dist2D(m.mesh.position.x, m.mesh.position.z, e.mesh.position.x, e.mesh.position.z);
        if (d < bestD) { bestD = d; best = e; }
      }
      m.attackCd = Math.max(0, m.attackCd - dt);
      m.animT += dt;

      if (best) {
        const d = bestD;
        if (d > m.attackRange) {
          const ang = angleTo(m.mesh.position.x, m.mesh.position.z, best.mesh.position.x, best.mesh.position.z);
          m.mesh.position.x += Math.sin(ang) * m.speed * dt;
          m.mesh.position.z += Math.cos(ang) * m.speed * dt;
          m.facing = ang;
        } else if (m.attackCd <= 0) {
          m.attackCd = 0.9;
          this.game.dealDamageToEnemy(best, m.damage * (0.85 + Math.random() * 0.3), { element: m.type === 'skeleton' ? 'shadow' : 'nature' });
          this.game.fx.burst({ x: best.mesh.position.x, y: 1, z: best.mesh.position.z, color: m.type === 'skeleton' ? 0x8a2be2 : 0x7dff8a, count: 5, speed: 3, life: 0.25, size: 0.25 });
        }
      } else {
        // follow player loosely
        const pl = this.game.player;
        if (pl) {
          const d = dist2D(m.mesh.position.x, m.mesh.position.z, pl.mesh.position.x, pl.mesh.position.z);
          if (d > 4) {
            const ang = angleTo(m.mesh.position.x, m.mesh.position.z, pl.mesh.position.x, pl.mesh.position.z);
            m.mesh.position.x += Math.sin(ang) * m.speed * 0.8 * dt;
            m.mesh.position.z += Math.cos(ang) * m.speed * 0.8 * dt;
            m.facing = ang;
          }
        }
      }

      // minion takes damage from nearby enemies occasionally
      if (Math.random() < dt * 0.5) {
        for (const e of this.game.enemies) {
          if (!e.alive) continue;
          const d = dist2D(m.mesh.position.x, m.mesh.position.z, e.mesh.position.x, e.mesh.position.z);
          if (d < e.radius + 1.2) { m.hp -= e.damage * 0.5; break; }
        }
      }

      m.mesh.rotation.y = turnToward(m.mesh.rotation.y, m.facing, 10 * dt);
      if (m.type === 'skeleton') {
        m.mesh.position.y = Math.abs(Math.sin(m.animT * 8)) * 0.05 * (best ? 1 : 0.2);
      } else {
        m.mesh.position.y = Math.abs(Math.sin(m.animT * 5)) * 0.08;
      }
    }
  }

  clear() {
    for (const m of this.minions) this.game.scene.remove(m.mesh);
    this.minions.length = 0;
  }
}