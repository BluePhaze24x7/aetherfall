// Skill casting: every class skill implemented against the shared game APIs
// (fx, projectiles, enemies, minions). Damage scales with weapon damage,
// item bonuses and skill rank (rank rises every few levels past unlock).
import * as THREE from 'three';
import { ELEMENT_COLORS } from '../data/classes.js';
import { dist2D, clamp } from '../utils/math.js';

// ---------- helpers ----------
function skillRank(player, skillDef) {
  const past = player.level - skillDef.unlock;
  return 1 + Math.max(0, Math.floor(past / 4));
}

function baseDamage(game, player, mult) {
  const s = player.stats;
  let dmg = s.weaponDamage * mult;
  dmg *= 1 + s.damageBonusPct / 100;
  if (player.buffs.bloodrite) dmg *= 1.35;
  if (player.buffs.whetstone) dmg *= 1.2;   // blacksmith oil
  return dmg;
}

function rollHit(game, player, amount, element) {
  // element affix bonus from items applies to skills of that element
  const map = { fire: 'fire', frost: 'cold', lightning: 'lightning', shadow: 'shadow' };
  const elem = map[element];
  let extra = 0;
  if (elem && player.stats?.elemental) extra = player.stats.elemental[elem] || 0;
  const crit = Math.random() < (player.stats?.crit || 0);
  let out = (amount || 0) + extra * 0.6;
  if (crit) out *= 1.5 + (player.stats?.critDmg || 0.5);
  if (!isFinite(out)) out = 1;
  return { amount: Math.max(1, Math.round(out)), crit };
}

function nearestEnemyTo(game, x, z, maxDist = 999, exclude) {
  let best = null, bd = maxDist;
  for (const e of game.enemies) {
    if (!e.alive || (exclude && exclude.has(e.uid))) continue;
    const d = dist2D(x, z, e.mesh.position.x, e.mesh.position.z);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function enemiesWithin(game, x, z, radius) {
  const out = [];
  for (const e of game.enemies) {
    if (!e.alive) continue;
    if (dist2D(x, z, e.mesh.position.x, e.mesh.position.z) <= radius + e.radius) out.push(e);
  }
  return out;
}

function applyStatus(e, { chill, root, freeze }) {
  const now = performance.now() / 1000;
  if (chill) e.chillUntil = now + chill;
  if (root) e.rootUntil = now + root;
  if (freeze) e.freezeUntil = now + freeze;
}

// ---------- skill implementations ----------
const IMPL = {
  // ---------------- PYROMANCER ----------------
  fireball(game, player, ctx) {
    const color = ELEMENT_COLORS.fire;
    const dmg = rollHit(game, player, baseDamage(game, player, 1.6), 'fire');
    game.audio.play('fireball');
    game.spawnProjectile({
      x: player.mesh.position.x, y: 1.4, z: player.mesh.position.z,
      target: ctx.targetEnemy, dir: ctx.dir, speed: 26,
      damage: dmg.amount, element: 'fire', color, radius: 0.5,
      kind: 'bolt', fromPlayer: true, explodeRadius: 3.6, crit: dmg.crit, homing: ctx.targetEnemy ? 4 : 0, life: 1.6,
    });
  },

  meteor(game, player, ctx) {
    const color = ELEMENT_COLORS.fire;
    const p = ctx.ground;
    game.audio.play('fireball');
    // warning ring
    game.fx.ring({ x: p.x, z: p.z, color, from: 0.5, to: 6.5, life: 0.7 });
    setTimeout(() => {
      if (!game.active) return;
      game.explodeAt(p.x, p.z, 6, rollHit(game, player, baseDamage(game, player, 4.2), 'fire'), 'fire', null);
      game.audio.play('explosion');
      game.engine.shake(0.7, 0.35);
      // lingering blaze
      game.fx.zone({
        x: p.x, z: p.z, radius: 5, color, life: 4, opacity: 0.35,
        tick: (dt, zone) => {
          zone._acc = (zone._acc || 0) + dt;
          if (zone._acc > 0.5) {
            zone._acc = 0;
            for (const e of enemiesWithin(game, zone.x, zone.z, zone.radius)) {
              game.dealDamageToEnemy(e, rollHit(game, player, baseDamage(game, player, 0.5), 'fire'), { element: 'fire' });
            }
          }
          game.fx.trail(zone.x + (Math.random() - 0.5) * 9, 0.4 + Math.random() * 1.5, zone.z + (Math.random() - 0.5) * 9, color, 2, 0.4, 1);
        },
      });
    }, 650);
  },

  cinderstep(game, player, ctx) {
    const pos = player.mesh.position;
    const from = { x: pos.x, z: pos.z };
    const d = Math.hypot(ctx.dir.x, ctx.dir.z) || 1;
    const dist = Math.min(9, 9);
    let nx = from.x + (ctx.dir.x / d) * dist;
    let nz = from.z + (ctx.dir.z / d) * dist;
    // clamp inside bounds & avoid walls: if collide moved us, that's fine
    player.mesh.position.set(nx, 0, nz);
    if (game.world.collide) game.world.collide(player.mesh.position, 0.45);
    game.fx.burst({ x: from.x, y: 1, z: from.z, color: 0xff6a2a, count: 18, speed: 6, life: 0.4 });
    // trail of flame
    const steps = 8;
    const dmg = baseDamage(game, player, 0.7);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = from.x + (player.mesh.position.x - from.x) * t;
      const z = from.z + (player.mesh.position.z - from.z) * t;
      game.fx.trail(x, 0.8, z, 0xff6a2a, 4, 0.5, 1.2);
      for (const e of enemiesWithin(game, x, z, 1.8)) {
        game.dealDamageToEnemy(e, rollHit(game, player, dmg, 'fire'), { element: 'fire' });
      }
    }
    game.fx.burst({ x: pos.x, y: 1, z: pos.z, color: 0xff6a2a, count: 18, speed: 6, life: 0.4 });
    game.audio.play('fireball');
  },

  immolate(game, player, ctx) {
    player.buffs.immolate = { timeLeft: 8 };
    game.audio.play('fireball');
    game.fx.ring({ x: player.mesh.position.x, z: player.mesh.position.z, color: 0xff6a2a, from: 1, to: 4, life: 0.5 });
  },

  // ---------------- FROSTWARDEN ----------------
  frostbolt(game, player, ctx) {
    const color = ELEMENT_COLORS.frost;
    const dmg = rollHit(game, player, baseDamage(game, player, 1.35), 'frost');
    game.audio.play('ice');
    game.spawnProjectile({
      x: player.mesh.position.x, y: 1.4, z: player.mesh.position.z,
      target: ctx.targetEnemy, dir: ctx.dir, speed: 30,
      damage: dmg.amount, element: 'frost', color, radius: 0.35,
      kind: 'bolt', fromPlayer: true, homing: ctx.targetEnemy ? 5 : 0, life: 1.4,
      onHit: (e) => applyStatus(e, { chill: 2.5 }),
    });
  },

  glacialnova(game, player, ctx) {
    const pos = player.mesh.position;
    const radius = 7;
    game.audio.play('ice');
    game.fx.frostburst(pos.x, pos.z, radius);
    game.engine.shake(0.3, 0.2);
    const dmg = baseDamage(game, player, 2.2);
    for (const e of enemiesWithin(game, pos.x, pos.z, radius)) {
      game.dealDamageToEnemy(e, rollHit(game, player, dmg, 'frost'), { element: 'frost' });
      applyStatus(e, { freeze: e.isBoss ? 0.6 : 1.6 });
      game.fx.burst({ x: e.mesh.position.x, y: 1, z: e.mesh.position.z, color: 0x99e5ff, count: 10, speed: 4, life: 0.4 });
    }
  },

  iceshroud(game, player, ctx) {
    player.shield = player.stats.hp * 0.3;
    player.buffs.iceshroud = { timeLeft: 10 };
    game.audio.play('ice');
    game.fx.ring({ x: player.mesh.position.x, z: player.mesh.position.z, color: 0x99e5ff, from: 0.5, to: 3, life: 0.5 });
    // visible shield bubble
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.6, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x99e5ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    bubble.position.y = 1.1;
    player.mesh.add(bubble);
    player.buffs.iceshroud.bubble = bubble;
  },

  blizzard(game, player, ctx) {
    const p = ctx.ground;
    const radius = 6.5;
    game.audio.play('ice');
    game.fx.ring({ x: p.x, z: p.z, color: 0x99e5ff, from: 0.5, to: radius * 1.2, life: 0.5 });
    game.fx.zone({
      x: p.x, z: p.z, radius, color: 0x66d9ff, life: 6, opacity: 0.3,
      tick: (dt, zone) => {
        zone._acc = (zone._acc || 0) + dt;
        if (zone._acc > 0.5) {
          zone._acc = 0;
          for (const e of enemiesWithin(game, zone.x, zone.z, zone.radius)) {
            game.dealDamageToEnemy(e, rollHit(game, player, baseDamage(game, player, 0.55), 'frost'), { element: 'frost' });
            applyStatus(e, { chill: 3 });
          }
        }
        // falling snow motes
        game.fx.trail(zone.x + (Math.random() - 0.5) * radius * 1.8, 5 + Math.random() * 2, zone.z + (Math.random() - 0.5) * radius * 1.8, 0xcfefff, 1, 0.9, 0.8);
      },
    });
  },

  // ---------------- STORMCALLER ----------------
  chainlightning(game, player, ctx) {
    const color = ELEMENT_COLORS.lightning;
    game.audio.play('lightning');
    let first = ctx.targetEnemy && dist2D(player.mesh.position.x, player.mesh.position.z, ctx.targetEnemy.mesh.position.x, ctx.targetEnemy.mesh.position.z) < 14
      ? ctx.targetEnemy
      : nearestEnemyTo(game, ctx.ground.x, ctx.ground.z, 8) || nearestEnemyTo(game, player.mesh.position.x, player.mesh.position.z, 13);
    if (!first) {
      // fizzle bolt toward ground anyway
      game.fx.arc(
        new THREE.Vector3(player.mesh.position.x, 1.5, player.mesh.position.z),
        new THREE.Vector3(ctx.ground.x, 0.3, ctx.ground.z), color, 0.15
      );
      return;
    }
    const maxJumps = 5;
    const hitSet = new Set();
    const from = new THREE.Vector3(player.mesh.position.x, 1.5, player.mesh.position.z);
    let dmgMult = 1.7;
    let cur = first;
    for (let jump = 0; jump < maxJumps && cur; jump++) {
      const to = new THREE.Vector3(cur.mesh.position.x, 1.1, cur.mesh.position.z);
      game.fx.arc(from.clone(), to, color, 0.16 + jump * 0.01);
      const dmg = rollHit(game, player, baseDamage(game, player, dmgMult), 'lightning');
      game.dealDamageToEnemy(cur, dmg, { element: 'lightning', crit: dmg.crit });
      hitSet.add(cur.uid);
      from.copy(to);
      dmgMult *= 0.85;
      cur = nearestEnemyTo(game, cur.mesh.position.x, cur.mesh.position.z, 7, hitSet);
    }
  },

  thunderclap(game, player, ctx) {
    const pos = player.mesh.position;
    const radius = 6;
    game.audio.play('lightning');
    game.audio.play('explosion');
    game.fx.ring({ x: pos.x, z: pos.z, color: 0xcfb6ff, from: 0.5, to: radius * 1.2, life: 0.4 });
    game.fx.burst({ x: pos.x, y: 0.5, z: pos.z, color: 0xcfb6ff, count: 24, speed: 9, life: 0.4 });
    game.engine.shake(0.45, 0.25);
    const dmg = baseDamage(game, player, 1.9);
    for (const e of enemiesWithin(game, pos.x, pos.z, radius)) {
      game.dealDamageToEnemy(e, rollHit(game, player, dmg, 'lightning'), { element: 'lightning' });
      // knockback
      const ang = Math.atan2(e.mesh.position.x - pos.x, e.mesh.position.z - pos.z);
      if (!e.isBoss) {
        e.mesh.position.x += Math.sin(ang) * 5;
        e.mesh.position.z += Math.cos(ang) * 5;
      }
    }
  },

  sparkstep(game, player, ctx) {
    const pos = player.mesh.position;
    const from = { x: pos.x, z: pos.z };
    const d = Math.hypot(ctx.dir.x, ctx.dir.z) || 1;
    const dist = 10;
    player.mesh.position.x += (ctx.dir.x / d) * dist;
    player.mesh.position.z += (ctx.dir.z / d) * dist;
    if (game.world.collide) game.world.collide(player.mesh.position, 0.45);
    game.audio.play('lightning');
    const dmg = baseDamage(game, player, 1.2);
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = from.x + (pos.x - from.x) * t;
      const z = from.z + (pos.z - from.z) * t;
      game.fx.trail(x, 1, z, 0xcfb6ff, 2, 0.35, 0.9);
      for (const e of enemiesWithin(game, x, z, 1.6)) {
        if (!game._sparkHit?.has(e.uid)) {
          game._sparkHit = game._sparkHit || new Set();
          game._sparkHit.add(e.uid);
          game.dealDamageToEnemy(e, rollHit(game, player, dmg, 'lightning'), { element: 'lightning' });
        }
      }
    }
    setTimeout(() => { game._sparkHit = new Set(); }, 100);
    game.fx.burst({ x: pos.x, y: 1, z: pos.z, color: 0xcfb6ff, count: 16, speed: 5, life: 0.35 });
  },

  staticfield(game, player, ctx) {
    const p = ctx.ground;
    const radius = 5;
    const life = 8;
    game.audio.play('lightning');
    game.fx.ring({ x: p.x, z: p.z, color: 0xcfb6ff, from: 0.5, to: radius, life: 0.4 });
    const zone = game.fx.zone({
      x: p.x, z: p.z, radius, color: 0x8a6aff, life, opacity: 0.22, pulse: false,
      tick: () => {},
    });
    zone._zapAcc = 0;
    zone._tick = (dt) => {
      zone._zapAcc += dt;
      if (zone._zapAcc > 0.45) {
        zone._zapAcc = 0;
        const target = nearestEnemyTo(game, zone.x, zone.z, radius);
        if (target) {
          game.audio.play('lightning');
          game.fx.arc(
            new THREE.Vector3(zone.x, 2.2, zone.z),
            new THREE.Vector3(target.mesh.position.x, 1.1, target.mesh.position.z), 0xcfb6ff, 0.14
          );
          game.dealDamageToEnemy(target, rollHit(game, player, baseDamage(game, player, 0.6), 'lightning'), { element: 'lightning' });
        }
      }
      game.fx.trail(zone.x + (Math.random() - 0.5) * radius * 1.6, 0.5 + Math.random() * 2, zone.z + (Math.random() - 0.5) * radius * 1.6, 0xcfb6ff, 1, 0.25, 0.6);
    };
    zone.tick = (dt) => zone._tick(dt);
  },

  // ---------------- NECROMANCER ----------------
  soulharvest(game, player, ctx) {
    const color = ELEMENT_COLORS.shadow;
    game.audio.play('shadow');
    const dmg = rollHit(game, player, baseDamage(game, player, 1.8), 'shadow');
    game.spawnProjectile({
      x: player.mesh.position.x, y: 1.4, z: player.mesh.position.z,
      target: ctx.targetEnemy, dir: ctx.dir, speed: 24,
      damage: dmg.amount, element: 'shadow', color, radius: 0.4,
      kind: 'bolt', fromPlayer: true, homing: ctx.targetEnemy ? 5 : 0, life: 1.5,
      onHit: (e, amount) => {
        player.heal(amount * 0.25);
        game.fx.trail(player.mesh.position.x, 1.6, player.mesh.position.z, 0xff3355, 4, 0.4, 0.7);
      },
    });
  },

  raisethreshold(game, player, ctx) {
    const pos = player.mesh.position;
    const n = 2;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2 + Math.random() * 1.5;
      game.minions.summon('skeleton', pos.x + Math.cos(a) * r, pos.z + Math.sin(a) * r, {
        minionDamage: baseDamage(game, player, 0.8),
        level: player.level,
      });
    }
  },

  corpseburst(game, player, ctx) {
    const p = ctx.ground;
    const radius = 5.5;
    game.audio.play('shadow');
    game.audio.play('explosion');
    game.fx.explosion(p.x, p.z, 0x8a2be2, radius, { light: true });
    game.engine.shake(0.4, 0.25);
    const dmg = baseDamage(game, player, 2.6);
    for (const e of enemiesWithin(game, p.x, p.z, radius)) {
      const r = rollHit(game, player, dmg, 'shadow');
      game.dealDamageToEnemy(e, r, { element: 'shadow', crit: r.crit });
    }
  },

  bloodrite(game, player, ctx) {
    player.buffs.bloodrite = { timeLeft: 8 };
    game.audio.play('summon');
    game.fx.ring({ x: player.mesh.position.x, z: player.mesh.position.z, color: 0xff2244, from: 0.5, to: 3.5, life: 0.5 });
  },

  // ---------------- GROVE WARDEN ----------------
  piercingshot(game, player, ctx) {
    const dmg = rollHit(game, player, baseDamage(game, player, 1.5), 'physical');
    game.audio.play('bow');
    game.spawnProjectile({
      x: player.mesh.position.x, y: 1.4, z: player.mesh.position.z,
      target: ctx.targetEnemy, dir: ctx.dir, speed: 38,
      damage: dmg.amount, element: 'physical', color: 0xd9e6a0, radius: 0.3,
      kind: 'arrow', fromPlayer: true, pierce: true, crit: dmg.crit, homing: 0, life: 0.9,
    });
  },

  multishot(game, player, ctx) {
    const pos = player.mesh.position;
    game.audio.play('bow');
    // fan toward cursor direction; extra arrows seek nearby foes
    const baseAng = Math.atan2(ctx.dir.x, ctx.dir.z);
    const n = 5;
    const dmg = baseDamage(game, player, 1.15);
    for (let i = 0; i < n; i++) {
      const spread = (i - (n - 1) / 2) * 0.16;
      const ang = baseAng + spread;
      const near = nearestEnemyTo(game, pos.x + Math.sin(ang) * 6, pos.z + Math.cos(ang) * 6, 7);
      game.spawnProjectile({
        x: pos.x, y: 1.4, z: pos.z,
        target: near, dir: { x: Math.sin(ang), z: Math.cos(ang) }, speed: 34,
        damage: rollHit(game, player, dmg, 'physical').amount, element: 'physical',
        color: 0xd9e6a0, radius: 0.26, kind: 'arrow', fromPlayer: true, homing: near ? 3 : 0, life: 1.1,
      });
    }
  },

  bindroots(game, player, ctx) {
    const p = ctx.ground;
    const radius = 5;
    game.audio.play('summon');
    game.fx.ring({ x: p.x, z: p.z, color: 0x7dff8a, from: 0.5, to: radius * 1.1, life: 0.55 });
    const dmg = baseDamage(game, player, 0.8);
    for (const e of enemiesWithin(game, p.x, p.z, radius)) {
      game.dealDamageToEnemy(e, rollHit(game, player, dmg, 'nature'), { element: 'nature' });
      applyStatus(e, { root: e.isBoss ? 1.5 : 4 });
      game.fx.burst({ x: e.mesh.position.x, y: 0.5, z: e.mesh.position.z, color: 0x4a9a5a, count: 8, speed: 2, life: 0.5, gravity: -4 });
    }
  },

  spiritcompanion(game, player, ctx) {
    const pos = player.mesh.position;
    game.minions.summon('stag', pos.x + 2, pos.z + 1, {
      minionDamage: baseDamage(game, player, 1.1),
      level: player.level,
    });
  },

  // ---------------- BLOOD KNIGHT ----------------
  sanguinebolt(game, player, ctx) {
    const dmg = rollHit(game, player, baseDamage(game, player, 1.5), 'shadow');
    game.audio.play('swing');
    game.spawnProjectile({
      x: player.mesh.position.x, y: 1.4, z: player.mesh.position.z,
      target: ctx.targetEnemy, dir: ctx.dir, speed: 28,
      damage: dmg.amount, element: 'shadow', color: 0xd84a5a, radius: 0.4,
      kind: 'bolt', fromPlayer: true, homing: ctx.targetEnemy ? 4 : 0, life: 1.3,
      onHit: (e) => { player.heal(dmg.amount * 0.3); },
    });
  },

  sanguinenova(game, player, ctx) {
    const pos = player.mesh.position;
    game.audio.play('explosion');
    game.fx.ring({ x: pos.x, z: pos.z, color: 0xd84a5a, from: 0.5, to: 6.5, life: 0.5 });
    game.fx.frostburst(pos.x, pos.z, 6); // reuse the icy shockwave shape, red tint via ring
    const dmg = baseDamage(game, player, 2.0);
    let dealt = 0;
    for (const e of enemiesWithin(game, pos.x, pos.z, 6)) {
      const hit = rollHit(game, player, dmg, 'shadow');
      game.dealDamageToEnemy(e, hit, { element: 'shadow' });
      dealt += hit.amount;
    }
    player.heal(dealt * 0.25);
  },

  crimsonward(game, player, ctx) {
    player.shield = player.stats.hp * 0.25;
    player.buffs.crimsonward = { timeLeft: 10 };
    game.audio.play('portal');
    game.fx.ring({ x: player.mesh.position.x, z: player.mesh.position.z, color: 0xc22a3a, from: 0.5, to: 3.4, life: 0.5 });
    // thicken stride for the ward's duration
    player._crimsonSpeed = player.stats.moveSpeed;
    player.stats.moveSpeed *= 1.15;
    setTimeout(() => { if (player.stats) player.stats.moveSpeed = player._crimsonSpeed || player.stats.moveSpeed; }, 10000);
  },

  hemomancy(game, player, ctx) {
    const pos = player.mesh.position;
    game.audio.play('shadow');
    game.fx.ring({ x: pos.x, z: pos.z, color: 0xff2a3a, from: 0.5, to: 8.5, life: 0.6 });
    game.engine.shake(0.4, 0.3);
    const dmg = baseDamage(game, player, 3.4);
    for (const e of enemiesWithin(game, pos.x, pos.z, 8)) {
      game.dealDamageToEnemy(e, rollHit(game, player, dmg, 'shadow'), { element: 'shadow' });
      game.fx.burst({ x: e.mesh.position.x, y: 1, z: e.mesh.position.z, color: 0xd84a5a, count: 12, speed: 5, life: 0.5 });
    }
    // the recklessness: a little of the debt comes due
    player.damage(player.stats.hp * 0.06, null);
  },

  // ---------------- TEMPLAR ----------------
  smite(game, player, ctx) {
    const e = ctx.targetEnemy && dist2D(player.mesh.position.x, player.mesh.position.z, ctx.targetEnemy.mesh.position.x, ctx.targetEnemy.mesh.position.z) < 4
      ? ctx.targetEnemy : null;
    game.audio.play('holy');
    const x = e ? e.mesh.position.x : ctx.ground.x;
    const z = e ? e.mesh.position.z : ctx.ground.z;
    game.fx.burst({ x, y: 1.2, z, color: 0xffe9a0, count: 10, speed: 4, life: 0.4 });
    if (e) game.dealDamageToEnemy(e, rollHit(game, player, baseDamage(game, player, 1.6), 'holy'), { element: 'holy' });
  },

  sanctify(game, player, ctx) {
    const pos = player.mesh.position;
    game.audio.play('holy');
    game.fx.ring({ x: pos.x, z: pos.z, color: 0xffe9a0, from: 0.5, to: 5, life: 0.6 });
    game.fx.zone({
      x: pos.x, z: pos.z, radius: 5, color: 0xfff0c0, life: 6, opacity: 0.25,
      tick: (dt) => {
        if (dist2D(game.player.mesh.position.x, game.player.mesh.position.z, pos.x, pos.z) < 5) {
          player.heal(player.stats.hp * 0.035 * dt * 4);
        }
      },
    });
  },

  aegis(game, player, ctx) {
    player.shield = player.stats.hp * 0.45;
    player.buffs.aegis = { timeLeft: 8 };
    game.audio.play('holy');
    game.fx.ring({ x: player.mesh.position.x, z: player.mesh.position.z, color: 0xffe9a0, from: 0.5, to: 3.5, life: 0.5 });
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.7, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    bubble.position.y = 1.1;
    player.mesh.add(bubble);
    player.buffs.aegis.bubble = bubble;
  },

  judgement(game, player, ctx) {
    const p = ctx.ground;
    game.audio.play('holy');
    game.fx.ring({ x: p.x, z: p.z, color: 0xffe9a0, from: 0.5, to: 5.5, life: 0.6 });
    setTimeout(() => {
      if (!game.active) return;
      // pillar of light from the sky
      game.explodeAt(p.x, p.z, 5, rollHit(game, player, baseDamage(game, player, 3.6), 'holy'), 'holy', null);
      game.engine.shake(0.6, 0.3);
      for (let i = 0; i < 8; i++) game.fx.trail(p.x + (Math.random() - 0.5) * 2, 2 + i * 1.4, p.z + (Math.random() - 0.5) * 2, 0xfff0c0, 4, 0.5, 1.4);
    }, 500);
  },

  // ---------------- WILLSHAPER (Wildshaper) ----------------
  thornlash(game, player, ctx) {
    const pos = player.mesh.position;
    game.audio.play('swing');
    const dmg = baseDamage(game, player, 1.3);
    for (const e of enemiesWithin(game, pos.x, pos.z, 5)) {
      game.dealDamageToEnemy(e, rollHit(game, player, dmg, 'nature'), { element: 'nature' });
      game.fx.burst({ x: e.mesh.position.x, y: 0.8, z: e.mesh.position.z, color: 0x8ae04a, count: 6, speed: 3, life: 0.4 });
    }
  },

  verdantsurge(game, player, ctx) {
    const pos = player.mesh.position;
    game.audio.play('explosion');
    game.fx.ring({ x: pos.x, z: pos.z, color: 0x4a9a5a, from: 0.5, to: 6.5, life: 0.5 });
    const dmg = baseDamage(game, player, 1.7);
    for (const e of enemiesWithin(game, pos.x, pos.z, 6.5)) {
      game.dealDamageToEnemy(e, rollHit(game, player, dmg, 'nature'), { element: 'nature' });
      applyStatus(e, { root: e.isBoss ? 1.5 : 3.5 });
      game.fx.burst({ x: e.mesh.position.x, y: 0.5, z: e.mesh.position.z, color: 0x4a9a5a, count: 8, speed: 2, life: 0.5, gravity: -4 });
    }
    player.buffs.feralsurge = { timeLeft: 6 };
  },

  bestialform(game, player, ctx) {
    const pos = player.mesh.position;
    game.audio.play('bossRoar');
    game.fx.burst({ x: pos.x, y: 1, z: pos.z, color: 0x8ae04a, count: 22, speed: 6, life: 0.6 });
    player.buffs.bestialform = { timeLeft: 10 };
    player._bestialSpeed = player.stats.moveSpeed;
    player.stats.moveSpeed *= 1.4;
    setTimeout(() => { if (player.stats && player._bestialSpeed) player.stats.moveSpeed = player._bestialSpeed; }, 10000);
  },

  wrathofgroves(game, player, ctx) {
    const p = ctx.ground;
    const radius = 7;
    game.audio.play('explosion');
    game.fx.ring({ x: p.x, z: p.z, color: 0x4a9a5a, from: 0.5, to: radius * 1.2, life: 0.6 });
    game.engine.shake(0.4, 0.3);
    game.fx.zone({
      x: p.x, z: p.z, radius, color: 0x6ac04a, life: 5, opacity: 0.28,
      tick: (dt, zone) => {
        zone._acc = (zone._acc || 0) + dt;
        if (zone._acc > 0.6) {
          zone._acc = 0;
          for (const e of enemiesWithin(game, zone.x, zone.z, zone.radius)) {
            game.dealDamageToEnemy(e, rollHit(game, player, baseDamage(game, player, 0.5), 'nature'), { element: 'nature' });
          }
        }
        game.fx.trail(zone.x + (Math.random() - 0.5) * radius * 1.8, 1 + Math.random() * 3, zone.z + (Math.random() - 0.5) * radius * 1.8, 0x8ae04a, 2, 0.5, 1);
      },
    });
  },

  // ---------------- ARCANIST ----------------
  arcaneforce(game, player, ctx) {
    const dmg = rollHit(game, player, baseDamage(game, player, 1.45), 'arcane');
    game.audio.play('lightning');
    game.spawnProjectile({
      x: player.mesh.position.x, y: 1.4, z: player.mesh.position.z,
      target: ctx.targetEnemy, dir: ctx.dir, speed: 34,
      damage: dmg.amount, element: 'arcane', color: 0xff7ad9, radius: 0.32,
      kind: 'bolt', fromPlayer: true, homing: ctx.targetEnemy ? 6 : 2, life: 1.3,
    });
  },

  spellweave(game, player, ctx) {
    const e = nearestEnemyTo(game, ctx.ground.x, ctx.ground.z, 10);
    game.audio.play('portal');
    if (!e) { game.fx.burst({ x: ctx.ground.x, y: 1, z: ctx.ground.z, color: 0xff7ad9, count: 8, speed: 4, life: 0.4 }); return; }
    const dmg = rollHit(game, player, baseDamage(game, player, 2.1), 'arcane');
    game.dealDamageToEnemy(e, dmg, { element: 'arcane' });
    game.fx.burst({ x: e.mesh.position.x, y: 1.2, z: e.mesh.position.z, color: 0xff7ad9, count: 16, speed: 6, life: 0.5 });
    // scatter shards at two neighbors
    const others = enemiesWithin(game, e.mesh.position.x, e.mesh.position.z, 8).filter((o) => o !== e).slice(0, 2);
    for (const o of others) {
      game.dealDamageToEnemy(o, rollHit(game, player, baseDamage(game, player, 1.0), 'arcane'), { element: 'arcane' });
      game.fx.trail(o.mesh.position.x, 1, o.mesh.position.z, 0xff7ad9, 3, 0.4, 1);
    }
  },

  manaform(game, player, ctx) {
    player.buffs.manaform = { timeLeft: 3 };
    player.shield = Math.max(player.shield, player.stats.mana * 0.4);
    player.restoreMana(player.stats.mana * 0.3);
    game.audio.play('portal');
    game.fx.ring({ x: player.mesh.position.x, z: player.mesh.position.z, color: 0x7ad9ff, from: 0.5, to: 3, life: 0.5 });
  },

  singularity(game, player, ctx) {
    const p = ctx.ground;
    const radius = 7.5;
    game.audio.play('bossRoar');
    game.fx.ring({ x: p.x, z: p.z, color: 0xb44aff, from: 6, to: 0.5, life: 1.2 });
    setTimeout(() => {
      if (!game.active) return;
      game.explodeAt(p.x, p.z, radius, rollHit(game, player, baseDamage(game, player, 4.0), 'arcane'), 'arcane', null);
      game.engine.shake(0.8, 0.4);
      // drag survivors toward the fold
      for (const e of enemiesWithin(game, p.x, p.z, radius + 3)) {
        const d = Math.hypot(e.mesh.position.x - p.x, e.mesh.position.z - p.z) || 1;
        e.mesh.position.x -= (e.mesh.position.x - p.x) / d * 4;
        e.mesh.position.z -= (e.mesh.position.z - p.z) / d * 4;
      }
    }, 900);
  },

  // ---------------- DUSKBLADE ----------------
  umbralstrike(game, player, ctx) {
    const e = ctx.targetEnemy || nearestEnemyTo(game, ctx.ground.x, ctx.ground.z, 6);
    const dmg = rollHit(game, player, baseDamage(game, player, 1.7), 'shadow');
    const pos = player.mesh.position;
    if (e) {
      // blink behind the target and cut
      const ang = Math.atan2(pos.x - e.mesh.position.x, pos.z - e.mesh.position.z);
      pos.x = e.mesh.position.x + Math.sin(ang) * 1.5;
      pos.z = e.mesh.position.z + Math.cos(ang) * 1.5;
      if (game.world.collide) game.world.collide(pos, 0.45);
      game.dealDamageToEnemy(e, dmg, { element: 'shadow' });
      game.fx.burst({ x: e.mesh.position.x, y: 1, z: e.mesh.position.z, color: 0x8a9aff, count: 10, speed: 5, life: 0.4 });
    } else {
      game.fx.burst({ x: ctx.ground.x, y: 1, z: ctx.ground.z, color: 0x8a9aff, count: 8, speed: 4, life: 0.4 });
    }
    game.audio.play('swing');
  },

  fanofknives(game, player, ctx) {
    const pos = player.mesh.position;
    game.audio.play('swing');
    const dmg = baseDamage(game, player, 1.9);
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      game.spawnProjectile({
        x: pos.x, y: 1.2, z: pos.z,
        dir: { x: Math.sin(a), z: Math.cos(a) }, speed: 24,
        damage: rollHit(game, player, dmg, 'physical').amount, element: 'physical', color: 0xbfc9d4, radius: 0.3,
        kind: 'bolt', fromPlayer: true, life: 0.4, pierce: true,
      });
    }
  },

  shadowveil(game, player, ctx) {
    player.buffs.shadowveil = { timeLeft: 4 };
    player.shield = player.stats.hp * 0.2;
    game.audio.play('portal');
    game.fx.burst({ x: player.mesh.position.x, y: 1, z: player.mesh.position.z, color: 0x1e2230, count: 18, speed: 5, life: 0.5 });
    player._veilSpeed = player.stats.moveSpeed;
    player.stats.moveSpeed *= 1.25;
    setTimeout(() => { if (player.stats && player._veilSpeed) player.stats.moveSpeed = player._veilSpeed; }, 4000);
  },

  eclipsestep(game, player, ctx) {
    const pos = player.mesh.position;
    game.audio.play('bossRoar');
    const dmg = baseDamage(game, player, 2.6);
    for (const e of enemiesWithin(game, pos.x, pos.z, 9)) {
      game.dealDamageToEnemy(e, rollHit(game, player, dmg, 'shadow'), { element: 'shadow' });
      game.fx.burst({ x: e.mesh.position.x, y: 0.6, z: e.mesh.position.z, color: 0x8a9aff, count: 8, speed: 4, life: 0.4 });
    }
    game.fx.ring({ x: pos.x, z: pos.z, color: 0x0e1024, from: 8, to: 1, life: 0.6 });
    game.engine.shake(0.5, 0.3);
  },
};

export function castSkill(game, player, skillId) {
  const def = player.def.skills.find(s => s.id === skillId);
  if (!def || player.dead) return { ok: false, reason: 'nope' };
  if (player.level < def.unlock) return { ok: false, reason: 'locked' };
  if ((player.skillCooldowns[skillId] || 0) > 0) return { ok: false, reason: 'cd' };
  if (player.mana < def.mana) return { ok: false, reason: 'mana' };

  const impl = IMPL[skillId];
  if (!impl) return { ok: false, reason: 'nope' };

  player.mana -= def.mana;
  player.skillCooldowns[skillId] = def.cooldown;
  player.castAnim = 1;

  const ctx = {
    ground: game.cursorWorld.clone(),
    dir: game.cursorDir.clone(),
    targetEnemy: game.cursorWorld ? nearestEnemyTo(game, game.cursorWorld.x, game.cursorWorld.z, 4) : null,
  };
  impl(game, player, ctx);
  return { ok: true };
}

export function skillRankOf(player, skillId) {
  const def = player.def.skills.find(s => s.id === skillId);
  return def ? skillRank(player, def) : 1;
}