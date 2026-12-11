import * as THREE from 'three';
import { buildPlayerModel } from './models.js';
import { clamp, damp, dist2D, angleTo, turnToward } from '../utils/math.js';
import { CLASSES } from '../data/classes.js';
import { startingWeapon } from '../data/items.js';

const SLOTS = ['weapon', 'helm', 'chest', 'boots', 'ring', 'amulet'];

export class Player {
  constructor(game, classId) {
    this.game = game;
    this.classId = classId;
    this.def = CLASSES[classId];

    this.level = 1;
    this.xp = 0;
    this.gold = 0;

    this.equipment = {};
    for (const s of SLOTS) this.equipment[s] = null;
    this.equipment.weapon = startingWeapon(classId);

    this.inventory = [];       // array of item objects
    this.INV_SIZE = 40;

    this.potions = { health: 5, mana: 5 };
    this.maxPotions = { health: 8, mana: 8 };
    this.potionCd = { health: 0, mana: 0 };

    this.skillCooldowns = {};
    this.skillUnlocks = {};    // skillId -> unlock level (from class def)
    for (const sk of this.def.skills) this.skillUnlocks[sk.id] = sk.unlock;
    this.equippedSkills = this.def.skills.map(s => s.id);

    // transient combat state
    this.buffs = {};           // id -> {timeLeft, ...}
    this.shield = 0;
    this.immolateUntil = 0;
    this.attackCd = 0;

    this.moveTarget = null;    // {x,z} or enemy ref
    this.directIntent = null;  // {x,z} world-space wish direction from direct input
    this.attackTarget = null;  // enemy ref
    this.facing = 0;
    this.walkPhase = 0;
    this.dead = false;
    this.castAnim = 0;

    this.mesh = buildPlayerModel(this.def);
    this.game.scene.add(this.mesh);

    this.recomputeStats();
    this.hp = this.stats.hp;
    this.mana = this.stats.mana;
  }

  get position() { return new THREE.Vector3(this.mesh.position.x, 0, this.mesh.position.z); }
  set position(v) { this.mesh.position.set(v.x ?? v[0], 0, v.z ?? v[2]); }

  equippedStatSum(key) {
    let s = 0;
    for (const slot of SLOTS) {
      const it = this.equipment[slot];
      if (it && it.stats && it.stats[key]) s += it.stats[key];
    }
    return s;
  }

  recomputeStats() {
    const b = this.def.base;
    const L = this.level - 1;
    const s = {};
    s.hp = b.hp + this.def.hpPerLevel * L + this.equippedStatSum('hp');
    s.mana = b.mana + this.def.manaPerLevel * L + this.equippedStatSum('mana');
    s.hpRegen = b.hpRegen + L * 0.15 + this.equippedStatSum('hpRegen');
    s.manaRegen = b.manaRegen + L * 0.3 + this.equippedStatSum('manaRegen');
    s.moveSpeed = b.moveSpeed * (1 + this.equippedStatSum('movePct') / 100);
    s.armor = b.armor + Math.round(L * 2) + this.equippedStatSum('armor');

    const wItem = this.equipment.weapon;
    s.weaponDamage = (wItem?.damage || this.def.base.damage) + 2 * L;
    let aspd = wItem?.aspd || 1.0;
    aspd *= 1 + this.equippedStatSum('aspdPct') / 100;
    s.attackSpeed = aspd;

    s.crit = b.crit + this.equippedStatSum('crit') / 100;
    s.critDmg = 0.5 + this.equippedStatSum('critDmg') / 100;
    s.lifeOnHit = this.equippedStatSum('lifeOnHit');
    s.thorns = this.equippedStatSum('thorns');
    s.xpPct = this.equippedStatSum('xpPct');
    s.goldPct = this.equippedStatSum('goldPct');
    s.potionPct = this.equippedStatSum('potionPct');
    s.elemental = {
      fire: this.equippedStatSum('fireDmg'),
      cold: this.equippedStatSum('coldDmg'),
      lightning: this.equippedStatSum('lightDmg'),
      shadow: this.equippedStatSum('shadowDmg'),
    };
    s.damageBonusPct = this.equippedStatSum('damagePct');
    this.stats = s;
    this.hp = Math.min(this.hp, s.hp);
    this.mana = Math.min(this.mana, s.mana);
  }

  xpToNext() { return Math.round(80 * Math.pow(this.level, 1.55)); }

  gainXp(amount) {
    amount = Math.round(amount * (1 + this.stats.xpPct / 100));
    this.xp += amount;
    let leveled = false;
    while (this.xp >= this.xpToNext()) {
      this.xp -= this.xpToNext();
      this.level++;
      leveled = true;
      this.recomputeStats();
      this.hp = this.stats.hp;
      this.mana = this.stats.mana;
    }
    if (leveled) this.game.onPlayerLevelUp();
    return leveled;
  }

  // ---------- potions ----------
  usePotion(kind) {
    if (this.dead) return false;
    if (this.potions[kind] <= 0 || this.potionCd[kind] > 0) { this.game.audio.play('uiError'); return false; }
    this.potions[kind]--;
    this.potionCd[kind] = 8;
    const boost = 1 + this.stats.potionPct / 100;
    if (kind === 'health') this.heal(this.stats.hp * 0.45 * boost);
    else this.restoreMana(this.stats.mana * 0.5 * boost);
    this.game.audio.play('potion');
    this.game.fx.burst({ x: this.mesh.position.x, y: 1.2, z: this.mesh.position.z, color: kind === 'health' ? 0xff3355 : 0x3377ff, count: 14, speed: 3, life: 0.5 });
    return true;
  }

  heal(amount) { const before = this.hp; this.hp = Math.min(this.stats.hp, this.hp + amount); return this.hp - before; }
  restoreMana(amount) { const before = this.mana; this.mana = Math.min(this.stats.mana, this.mana + amount); return this.mana - before; }

  damage(amount, source) {
    if (this.dead) return;
    // shield absorbs first (Ice Shroud)
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, amount);
      this.shield -= absorbed; amount -= absorbed;
      if (absorbed > 0) this.game.hud?.flashShield?.();
    }
    if (amount <= 0) return;
    let armor = this.stats.armor;
    if (this.buffs.ironhide) armor *= 1.25;   // blacksmith temper
    const reduction = armor / (armor + 50 + 12 * (this.game.areaDepth || 1));
    amount *= 1 - reduction * 0.6;
    this.hp -= amount;
    this.game.hud?.showPlayerHit?.();
    this.game.audio.play('playerHurt');
    // thorns
    if (source && source.alive && this.stats.thorns > 0) {
      this.game.dealDamageToEnemy(source, this.stats.thorns, { element: 'physical', silent: true });
    }
    if (this.hp <= 0) { this.hp = 0; this.die(); }
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.moveTarget = null; this.attackTarget = null;
    this.game.onPlayerDeath();
  }

  refill() {
    this.hp = this.stats.hp; this.mana = this.stats.mana;
    this.potions.health = this.maxPotions.health;
    this.potions.mana = this.maxPotions.mana;
    this.potionCd = { health: 0, mana: 0 };
    this.shield = 0; this.buffs = {};
  }

  // ---------- inventory ----------
  addItem(item) {
    if (this.inventory.length >= this.INV_SIZE) return false;
    this.inventory.push(item);
    return true;
  }
  removeItem(uid) {
    const i = this.inventory.findIndex(it => it.uid === uid);
    if (i >= 0) return this.inventory.splice(i, 1)[0];
    return null;
  }
  equip(uid) {
    const item = this.inventory.find(it => it.uid === uid);
    if (!item || !SLOTS.includes(item.slot)) return null;
    const prev = this.equipment[item.slot];
    this.removeItem(uid);
    this.equipment[item.slot] = item;
    if (prev) this.addItem(prev);
    this.recomputeStats();
    return item;
  }
  unequip(slot) {
    const item = this.equipment[slot];
    if (!item || item.slot !== slot) return null;
    if (this.inventory.length >= this.INV_SIZE) return null;
    this.equipment[slot] = null;
    this.inventory.push(item);
    this.recomputeStats();
    return item;
  }

  // ---------- per-frame ----------
  update(dt, input, enemies) {
    if (this.dead) {
      // slump
      this.mesh.rotation.x = damp(this.mesh.rotation.x, -1.35, 5, dt);
      return;
    }
    const pos = this.mesh.position;

    // cooldown / buff clocks
    this.attackCd = Math.max(0, this.attackCd - dt);
    for (const k in this.skillCooldowns) this.skillCooldowns[k] = Math.max(0, this.skillCooldowns[k] - dt);
    this.potionCd.health = Math.max(0, this.potionCd.health - dt);
    this.potionCd.mana = Math.max(0, this.potionCd.mana - dt);
    for (const k in this.buffs) {
      this.buffs[k].timeLeft -= dt;
      if (this.buffs[k].timeLeft <= 0) {
        if (this.buffs[k].bubble) this.mesh.remove(this.buffs[k].bubble);
        delete this.buffs[k];
      }
    }

    // regen (Wellspring Blessing triples regeneration while active)
    const regenMul = this.buffs.wellspring ? 3 : 1;
    this.heal(this.stats.hpRegen * regenMul * dt);
    this.restoreMana(this.stats.manaRegen * regenMul * dt);
    if (this.buffs.bloodrite) this.heal(this.stats.hp * 0.05 * dt * 10);

    // movement intent
    let desiredX = 0, desiredZ = 0, moving = false;
    // direct input intent (WASD, left stick / dpad) overrides click targets
    const intent = this.directIntent;
    if (intent && (intent.x !== 0 || intent.z !== 0)) {
      this.moveTarget = null; this.attackTarget = null;
      const len = Math.hypot(intent.x, intent.z) || 1;
      desiredX = intent.x / len * Math.min(1, len);
      desiredZ = intent.z / len * Math.min(1, len);
      moving = len > 0.15;
      if (moving) this.facing = Math.atan2(desiredX, desiredZ);
    } else if (this.moveTarget) {
      const t = this.moveTarget;
      const tx = t.alive !== undefined ? t.mesh.position.x : t.x;
      const tz = t.alive !== undefined ? t.mesh.position.z : t.z;
      const d = dist2D(pos.x, pos.z, tx, tz);
      const stopRange = t.radius ? t.radius + 1.2 : 0.4;
      if (d > stopRange) {
        const ang = angleTo(pos.x, pos.z, tx, tz);
        desiredX = Math.sin(ang); desiredZ = Math.cos(ang); moving = true;
        this.facing = ang;
      } else {
        this.moveTarget = null;
        if (t.alive !== undefined) this.facing = angleTo(pos.x, pos.z, tx, tz);
      }
    }

    // attacking stops movement when in range
    if (this.attackTarget) {
      if (!this.attackTarget.alive) { this.attackTarget = null; }
      else {
        const e = this.attackTarget;
        const d = dist2D(pos.x, pos.z, e.mesh.position.x, e.mesh.position.z);
        this.facing = angleTo(pos.x, pos.z, e.mesh.position.x, e.mesh.position.z);
        if (d <= this.attackRange()) {
          moving = false;
          this.tryBasicAttack(dt);
        }
        // otherwise movement code above keeps walking toward the target
      }
    }

    const speed = this.stats.moveSpeed;
    if (moving) {
      pos.x += desiredX * speed * dt;
      pos.z += desiredZ * speed * dt;
      this.walkPhase += dt * speed * 1.6;
    }
    if (this.game.world.collide) this.game.world.collide(pos, 0.45);

    // mesh anim
    this.mesh.rotation.y = turnToward(this.mesh.rotation.y, this.facing, 12 * dt);
    const legSwing = moving ? Math.sin(this.walkPhase) * 0.55 : 0;
    const ud = this.mesh.userData;
    ud.legL.rotation.x = legSwing; ud.legR.rotation.x = -legSwing;
    ud.armL.rotation.x = -legSwing * 0.6; ud.armR.rotation.x = legSwing * 0.6;
    ud.torso.position.y = 1.05 + (moving ? Math.abs(Math.sin(this.walkPhase)) * 0.06 : Math.sin(performance.now() / 600) * 0.02);
    // idle weapon sway + cast animation
    this.castAnim = Math.max(0, this.castAnim - dt * 3);
    ud.weapon.rotation.x = Math.sin(performance.now() / 500) * 0.05 - this.castAnim * 1.1;
    ud.mote.position.set(Math.cos(performance.now() / 700) * 0.8, 1.5 + Math.sin(performance.now() / 350) * 0.15, Math.sin(performance.now() / 700) * 0.8);
  }

  attackRange() {
    return this.def.weapon === 'bow' ? 14 : 2.6;
  }

  tryBasicAttack(dt) {
    const interval = 1 / this.stats.attackSpeed;
    if (this.attackCd > 0) return;
    this.attackCd = interval;
    this.castAnim = 1;
    const e = this.attackTarget;
    if (!e || !e.alive) return;
    this.game.audio.play(this.def.weapon === 'bow' ? 'bow' : 'swing');
    const dmgRoll = this.rollAttackDamage('physical', 1.0);
    if (this.def.weapon === 'bow') {
      this.game.spawnProjectile({
        x: this.mesh.position.x, y: 1.4, z: this.mesh.position.z,
        target: e, speed: 34, damage: dmgRoll.amount, element: 'physical',
        color: 0xd9e6a0, radius: 0.25, kind: 'arrow', fromPlayer: true,
      });
    } else {
      this.game.fx.burst({ x: e.mesh.position.x, y: 1.1, z: e.mesh.position.z, color: 0xffe0a8, count: 6, speed: 3, life: 0.25, size: 0.3 });
      this.game.dealDamageToEnemy(e, dmgRoll.amount, { element: 'physical', crit: dmgRoll.crit });
    }
  }

  rollAttackDamage(element, scale = 1) {
    const s = this.stats;
    let base = s.weaponDamage * scale * (1 + s.damageBonusPct / 100);
    const elemBonus = s.elemental?.[element === 'physical' ? 'fire' : element] || 0;
    base += elemBonus * 0.5;
    const crit = Math.random() < s.crit;
    if (crit) base *= 1.5 + s.critDmg;
    base *= 0.9 + Math.random() * 0.2;
    return { amount: base, crit };
  }
}