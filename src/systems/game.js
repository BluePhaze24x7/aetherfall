// The Game orchestrator: state machine, area management, combat APIs,
// input handling, spawning, progression and save integration.
import * as THREE from 'three';
import { Engine } from '../core/engine.js';
import { Input } from '../core/input.js';
import { audio } from '../core/audio.js';
import { FXSystem } from '../world/fx.js';
import { buildTown } from '../world/town.js';
import { generateDungeon, THEMES, MAX_DEPTH } from '../world/dungeon.js';
import { Player } from '../entities/player.js';
import { Enemy, BOSSES_BY_DEPTH } from '../entities/enemies.js';
import { ProjectileSystem } from '../entities/projectiles.js';
import { MinionSystem } from '../entities/minions.js';
import { LootSystem } from '../systems/loot.js';
import { castSkill } from '../systems/skills.js';
import { buildChest, openChest, updateChests } from '../entities/chests.js';
import { HUD } from '../ui/hud.js';
import { Screens } from '../ui/screens.js';
import { saveGame, loadSave, loadSettings, saveSettings } from './save.js';
import { RNG } from '../utils/rng.js';
import { dist2D, clamp, randomSeedString } from '../utils/math.js';

const PORTAL_LABELS = {
  1: ['Gloomfen Hollow', 'Depth I'],
  2: ['Emberdeep Catacombs', 'Depth II'],
  3: ['Stormspire Ruins', 'Depth III'],
};

export class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.engine = new Engine(this.canvas);
    this.scene = this.engine.scene; // convenience alias used by entities
    this.input = new Input(this.canvas);
    this.audio = audio;
    this.fx = new FXSystem(this.engine.scene);
    this.projectiles = new ProjectileSystem(this);
    this.minions = new MinionSystem(this);
    this.loot = new LootSystem(this);

    this.state = 'title';   // title | select | town | dungeon | dead | paused
    this.paused = false;
    this.active = false;    // world simulation running
    this.player = null;
    this.world = null;
    this.enemies = [];
    this.chests = [];
    this.bossEnemy = null;
    this.bossSpawned = false;
    this.currentArea = null;
    this.areaDepth = 0;
    this.seedCounter = 0;

    this.unlockedDepth = 1;
    this.stats = { kills: 0, deepestDepth: 0, playtime: 0 };
    this.cursorWorld = new THREE.Vector3();
    this.cursorDir = new THREE.Vector3(0, 0, 1);

    this.setupLights();

    this.hud = new HUD(this);
    this.screens = new Screens(this);

    const settings = loadSettings();
    this.audio.setMuted(!!settings.muted);

    // Note: the render/tick loop lives in main.js; _update is called from there
    // via engine.updaters so dt clamping stays in one place.
    this.engine.addUpdater((dt) => this._update(dt));
    this._bindWindow();

    this.screens.show('title-screen');
    this.hud.hideGameHUD();
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight(0x8a93b8, 0x2a2438, 0.55);
    this.engine.scene.add(hemi);
    this.hemi = hemi;
    const sun = new THREE.DirectionalLight(0xbfc9e8, 0.9);
    sun.position.set(-30, 50, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
    sun.shadow.camera.far = 140;
    this.engine.scene.add(sun);
    this.sun = sun;
    const amb = new THREE.AmbientLight(0x404060, 0.35);
    this.engine.scene.add(amb);
    this.amb = amb;
  }

  _bindWindow() {
    window.addEventListener('wheel', (e) => {
      if (this.state === 'town' || this.state === 'dungeon') this.engine.zoom(e.deltaY * 0.01);
    }, { passive: true });
  }

  // ================= game flow =================
  startNewGame(classId) {
    this.stats = { kills: 0, deepestDepth: 0, playtime: 0 };
    this.unlockedDepth = 1;
    this.player = new Player(this, classId);
    this.player.mesh.position.set(0, 0, 8);
    this.screens.hideAll();
    this.enterArea({ type: 'town' }, true);
    this.audio.play('portal');
    this.audio.startAmbience(55, 'town');
    this.hud.announce('Welcome to Hearthvale', '#eed9a4');
  }

  continueFromSave() {
    const save = loadSave();
    if (!save) { this.screens.show('select-screen'); return; }
    this.stats = { kills: save.kills || 0, deepestDepth: save.deepestDepth || 0, playtime: save.playtime || 0 };
    this.unlockedDepth = save.unlockedDepth || 1;
    this.player = new Player(this, save.classId);
    this.player.level = save.level;
    this.player.xp = save.xp;
    this.player.gold = save.gold;
    this.player.recomputeStats();
    this.player.equipment = save.equipment;
    this.player.inventory = save.inventory || [];
    this.player.potions = save.potions || this.player.potions;
    this.player.recomputeStats();
    this.player.refill();
    this.player.mesh.position.set(0, 0, 8);
    this.screens.hideAll();
    this.enterArea({ type: 'town' }, true);
    this.hud.announce('The aether remembers you', '#a87bff');
  }

  enterArea(desc, isNewGame = false) {
    this.active = false;
    this._clearWorld();
    this.currentArea = desc;

    if (desc.type === 'town') {
      this.areaDepth = 0;
      this.world = buildTown(this);
      this.engine.setFog(0x141c2c, 42, 110);
      this.hemi.color.setHex(0x9aa8d8); this.hemi.intensity = 0.6;
      this.amb.color.setHex(0x505a80); this.amb.intensity = 0.45;
      this.sun.color.setHex(0xcfd8f0); this.sun.intensity = 0.95;
      this.audio.startAmbience(55, 'town');
      this.state = 'town';
    } else {
      const depth = clamp(desc.depth, 1, MAX_DEPTH);
      this.areaDepth = depth;
      const seed = desc.seed || randomSeedString();
      this.rngLocalSeed = seed;
      this.rngLocal = new RNG(seed);
      this.world = generateDungeon(this, depth, seed);
      const theme = this.world.theme;
      this.engine.setFog(theme.fog, 30, 80);
      // sky light tinted by theme but kept reasonably bright for vertical faces
      this.hemi.color.setHex(theme.ambient).lerp(new THREE.Color(0xffffff), 0.55);
      this.hemi.intensity = 1.15;
      this.hemi.groundColor.setHex(theme.ground).lerp(new THREE.Color(0xffffff), 0.15);
      this.amb.color.setHex(theme.wall).lerp(new THREE.Color(0xffffff), 0.3);
      this.amb.intensity = 1.35;
      this.sun.color.setHex(theme.sunColor); this.sun.intensity = 1.15;
      this.audio.startAmbience(42, 'dark');
      this.state = 'dungeon';
      this.stats.deepestDepth = Math.max(this.stats.deepestDepth, depth);
      this._spawnPlanEnemies();
    }

    this.engine.scene.add(this.world.group);
    this.engine.focusBounds = {
      minX: this.world.bounds.minX + 4, maxX: this.world.bounds.maxX - 4,
      minZ: this.world.bounds.minZ + 4, maxZ: this.world.bounds.maxZ - 4,
    };
    const sp = this.world.spawnPoint;
    if (this.player) {
      this.player.mesh.position.set(sp.x, 0, sp.z);
      this.engine.focus.set(sp.x, 0, sp.z);
      this.engine.focusTarget.set(sp.x, 0, sp.z);
    }
    this._buildWorldLabels();
    this.hud.setAreaName(this.world.name);
    this.hud.showGameHUD();
    if (this.state === 'dungeon') this.hud.announce(this.world.name, '#cbbfe8');
    this.active = true;
    if (!isNewGame) this._autosave();
  }

  _clearWorld() {
    for (const e of this.enemies) this.engine.scene.remove(e.mesh);
    this.enemies.length = 0;
    this.bossEnemy = null;
    this.bossSpawned = false;
    for (const c of this.chests) this.engine.scene.remove(c);
    this.chests.length = 0;
    this.projectiles.clear();
    this.minions.clear();
    this.loot.clear();
    this.fx.update(0.001); // flush transient fx
    if (this.world) this.engine.scene.remove(this.world.group);
    this.world = null;
    this.hud.clearWorldLabels();
  }

  _spawnPlanEnemies() {
    for (const s of this.world.spawnPlan) {
      this.enemies.push(new Enemy(this, s.mob, s.x, s.z, { depth: this.areaDepth, elite: s.elite }));
    }
    // chests
    for (const pos of this.world.chestPositions) {
      const chest = buildChest();
      chest.position.set(pos.x, 0, pos.z);
      chest.rotation.y = Math.random() * Math.PI * 2;
      this.engine.scene.add(chest);
      this.chests.push(chest);
    }
    this._interactables = (this.world.interactables || []).slice();
  }

  _buildWorldLabels() {
    const labels = [];
    if (this.currentArea.type === 'town') {
      for (const p of this.world.portals) {
        const [name, sub] = PORTAL_LABELS[p.depth] || [`Depth ${p.depth}`, ''];
        const locked = p.depth > this.unlockedDepth;
        labels.push({ x: p.x, z: p.z, y: 3.6, text: locked ? `🔒 ${name} — defeat Depth ${p.depth - 1} guardian` : `✨ ${name} (${sub})`, color: locked ? '#776a8a' : '#9affd9' });
      }
      labels.push({ x: 10, z: 12, y: 2.6, text: '🔥 Hearth Forge — stand close to refill flasks', color: '#ffb37a' });
    } else {
      const exit = this.world.portals[0];
      labels.push({ x: exit.x, z: exit.z, y: 3.4, text: '🌀 Return to Hearthvale', color: '#7ad9ff' });
      for (const c of this.chests) {
        labels.push({ x: c.position.x, z: c.position.z, y: 1.6, text: '🎁 Chest', color: '#ffd24a' });
      }
    }
    this.hud.setWorldLabels(labels);
  }

  respawn() {
    const p = this.player;
    p.refill();
    p.mesh.rotation.x = 0;
    this.screens.hideAll();
    this.enterArea({ type: 'town' });
    this.hud.announce('Rise, and try the abyss once more', '#eed9a4');
    this.state = 'town';
  }

  onPlayerDeath() {
    this.state = 'dead';
    this.audio.stopAmbience();
    this.audio.play('bossRoar');
    this.engine.shake(1, 0.6);
    setTimeout(() => this.screens.show('death-screen'), 1200);
    this._autosave();
  }

  quitToTitle() {
    this._autosave();
    this.active = false;
    this.paused = false;
    this.state = 'title';
    this._clearWorld();
    if (this.player) { this.engine.scene.remove(this.player.mesh); this.player = null; }
    this.audio.stopAmbience();
    this.hud.hideGameHUD();
    this.screens.show('title-screen');
  }

  togglePause(force) {
    if (this.state !== 'town' && this.state !== 'dungeon') return;
    this.paused = force !== undefined ? force : !this.paused;
    if (this.paused) this.screens.show('pause-screen');
    else this.screens.hideAll();
  }

  _autosave() { if (this.player && this.state !== 'title') saveGame(this); }

  onPlayerLevelUp() {
    this.audio.play('levelUp');
    this.hud.announce(`Level ${this.player.level}`, '#eed9a4');
    this.fx.ring({ x: this.player.mesh.position.x, z: this.player.mesh.position.z, color: 0xffe9a0, from: 0.5, to: 5, life: 0.8 });
    this.fx.burst({ x: this.player.mesh.position.x, y: 1.5, z: this.player.mesh.position.z, color: 0xffe9a0, count: 30, speed: 7, life: 0.8 });
    this.fx.flash({ x: this.player.mesh.position.x, z: this.player.mesh.position.z, color: 0xffe9a0, intensity: 40, distance: 16, life: 0.6 });
  }

  // ================= combat APIs =================
  spawnProjectile(opts) { return this.projectiles.spawn(opts); }

  dealDamageToEnemy(enemy, amount, { element = 'physical', crit = false, silent = false } = {}) {
    if (!enemy || !enemy.alive || !isFinite(amount) || amount <= 0) return;
    // Immolation burns attackers
    if (this.player.buffs.immolate && element !== 'fire' && dist2D(enemy.mesh.position.x, enemy.mesh.position.z, this.player.mesh.position.x, this.player.mesh.position.z) < 4 && !silent) {
      // handled by zone tick instead
    }
    const died = enemy.takeDamage(amount);
    if (!silent) this.hud.damageText(enemy.mesh.position.x, enemy.mesh.position.z, amount, crit, element);
    if (!died && Math.random() < 0.4) this.audio.play('hit');
    // life on hit
    const loh = this.player.stats.lifeOnHit;
    if (loh > 0) this.player.heal(loh);
  }

  explodeAt(x, z, radius, damage, element = 'fire', source = null) {
    const color = { fire: 0xff6a2a, frost: 0x66d9ff, lightning: 0xcfb6ff, shadow: 0x8a2be2, nature: 0x7dff8a }[element] || 0xffffff;
    this.fx.explosion(x, z, color, radius);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = dist2D(x, z, e.mesh.position.x, e.mesh.position.z);
      if (d <= radius + e.radius) this.dealDamageToEnemy(e, damage * (1 - (d / (radius * 2)) * 0.4), { element });
    }
  }

  onProjectileHitPlayer(p) {
    this.player.damage(p.damage, null);
    this.fx.burst({ x: p.x, y: p.y, z: p.z, color: p.color, count: 10, speed: 4, life: 0.3 });
  }

  onProjectileHitEnemyBolt(p) {
    // p.fromPlayer false → hit handled elsewhere; kept for symmetry
  }

  onEnemyKilled(enemy) {
    this.stats.kills++;
    const pos = enemy.mesh.position;
    // death fx
    const color = enemy.def.glowColor || 0x8a8aa8;
    this.fx.burst({ x: pos.x, y: 1, z: pos.z, color, count: enemy.isBoss ? 60 : 18, speed: enemy.isBoss ? 12 : 6, life: 0.7 });
    this.audio.play(enemy.isBoss ? 'bossRoar' : 'enemyDie');
    if (enemy.isBoss) {
      this.engine.shake(1, 0.7);
      this.hud.announce(`${enemy.def.name} has fallen`, '#ff8822');
      this.onBossDefeated();
    }

    // XP
    this.player.gainXp(enemy.xpValue);

    // gold
    if (Math.random() < 0.75) {
      const amt = Math.round((enemy.goldValue[0] + Math.random() * (enemy.goldValue[1] - enemy.goldValue[0])) * (1 + this.areaDepth * 0.5));
      this.loot.spawnGold(pos.x, pos.z, amt);
    }
    // potion drop
    if (Math.random() < 0.08) this.loot.spawnPotion(pos.x + 0.5, pos.z, Math.random() < 0.5 ? 'health' : 'mana');
    // item drop chance — elites & bosses much higher
    const itemChance = enemy.isBoss ? 1 : enemy.elite ? 0.45 : 0.09;
    if (Math.random() < itemChance) {
      const opts = { ilvl: this.areaDepth * 4 + Math.floor(this.player.level / 2) + this.rngLocal?.int(0, 2) || 1 };
      if (enemy.isBoss) opts.forceRarity = Math.random() < 0.5 ? 'legendary' : 'rare';
      else if (enemy.elite) opts.minRarity = 'rare';
      if (enemy.isBoss && Math.random() < 0.6) opts.forceRarity = 'legendary';
      this.loot.spawnItem(pos.x + (Math.random() - 0.5) * 2, pos.z + (Math.random() - 0.5) * 2, opts);
      if (enemy.isBoss) this.loot.spawnItem(pos.x + 1.2, pos.z + 0.8, { ilvl: opts.ilvl, forceRarity: 'legendary' });
    }

    // remove mesh (fade via scale)
    enemy.mesh.scale.setScalar(0.01);
    enemy.mesh.visible = false;
    const idx = this.enemies.indexOf(enemy);
    if (idx >= 0) this.enemies.splice(idx, 1);
  }

  onBossDefeated() {
    if (this.areaDepth >= MAX_DEPTH) {
      this.hud.announce('The final guardian falls. Aetherfall is complete... for now.', '#ffd24a');
    }
    if (this.unlockedDepth < Math.min(this.areaDepth + 1, MAX_DEPTH) && this.areaDepth < MAX_DEPTH) {
      this.unlockedDepth = this.areaDepth + 1;
      this.hud.announce(`Depth ${this.unlockedDepth} unlocked in Hearthvale`, '#9affd9');
    }
    // descend portal appears at boss position? Simpler: boss drop is enough.
  }

  castFromHud(skillId) { this._castAtCursor(skillId); }

  _castAtCursor(skillId) {
    if (!this.player || this.player.dead || this.paused) return;
    const res = castSkill(this, this.player, skillId);
    if (!res.ok && res.reason === 'mana') this.audio.play('uiError');
  }

  openChestAt(chest) {
    if (!openChest(chest, this)) return;
    const n = this.rngLocal ? this.rngLocal.int(2, 3) : 2;
    const ilvl = this.areaDepth * 4 + Math.floor((this.player?.level || 1) / 2) + 2;
    for (let i = 0; i < n; i++) {
      const opts = { ilvl, minRarity: Math.random() < 0.25 ? 'rare' : 'magic' };
      if (Math.random() < 0.1) opts.forceRarity = 'legendary';
      this.loot.spawnItem(chest.position.x + (Math.random() - 0.5) * 2, chest.position.z + 1 + Math.random(), opts);
    }
    this.loot.spawnGold(chest.position.x, chest.position.z + 0.5, 15 + this.areaDepth * 10 + Math.random() * 20);
    if (Math.random() < 0.5) this.loot.spawnPotion(chest.position.x, chest.position.z + 0.8, Math.random() < 0.5 ? 'health' : 'mana');
  }

  // ================= per-frame =================
  _update(dt) {
    dt = Math.min(dt, 0.05);
    const input = this.input;

    // global keys
    if (input.consumed('KeyM')) {
      const muted = this.audio.toggleMute();
      saveSettings({ muted });
      this.hud.announce(muted ? 'Muted' : 'Unmuted', '#9a8fae');
    }
    if ((input.consumed('Escape')) && (this.state === 'town' || this.state === 'dungeon')) this.togglePause();

    if (this.paused || !this.active || !this.player) {
      input.endFrame();
      return;
    }

    this.stats.playtime += dt;

    // cursor world position + facing direction
    const ground = this.engine.screenToGround(input.mouseNDC);
    if (ground) {
      this.cursorWorld.copy(ground);
      const d = Math.hypot(ground.x - this.player.mesh.position.x, ground.z - this.player.mesh.position.z) || 1;
      this.cursorDir.set((ground.x - this.player.mesh.position.x) / d, 0, (ground.z - this.player.mesh.position.z) / d);
    }

    const held = this.state === 'town' || this.state === 'dungeon';

    // movement: hold LMB
    if (input.mouseDown && input.mouseButton === 0 && held && !this.player.dead) {
      // click on enemy?
      const target = this._enemyUnderCursor(ground);
      if (target) { this.player.attackTarget = target; this.player.moveTarget = target; }
      else { this.player.attackTarget = null; this.player.moveTarget = { x: ground.x, z: ground.z }; }
    }

    // skills
    if (held) {
      const keys = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
      for (let i = 0; i < 4; i++) {
        if (input.consumed(keys[i])) {
          const sk = this.player.def.skills[i];
          if (sk) this._castAtCursor(sk.id);
        }
      }
      if (input.consumed('KeyQ')) this.player.usePotion('health');
      if (input.consumed('KeyE')) this.player.usePotion('mana');
      if (input.consumed('KeyI')) this.hud.toggleInventory();
      if (input.consumed('Space')) {
        if (this.state === 'dungeon') { this.enterArea({ type: 'town' }); this.audio.play('portal'); }
        else this.hud.announce('You are already in Hearthvale', '#9a8fae');
      }
    }

    // world sim
    if (this.world) this.world.update(dt, this.engine.time);
    this.player.update(dt, input, this.enemies);

    for (const e of [...this.enemies]) e.update(dt, this.player);
    this.projectiles.update(dt);
    this.minions.update(dt);
    this.loot.update(dt);
    this.fx.update(dt);
    updateChests(dt, this.chests);

    // immolation burn aura
    if (this.player.buffs.immolate) {
      const p = this.player.mesh.position;
      if (Math.random() < dt * 20) this.fx.trail(p.x, 0.8 + Math.random(), p.z, 0xff6a2a, 2, 0.4, 1.2);
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (dist2D(e.mesh.position.x, e.mesh.position.z, p.x, p.z) < 3.2) {
          e._burnAcc = (e._burnAcc || 0) + dt;
          if (e._burnAcc > 0.5) { e._burnAcc = 0; this.dealDamageToEnemy(e, 6 + this.player.level, { element: 'fire', silent: true }); }
        }
      }
    }
    // ice shroud cleanup
    const shroud = this.player.buffs.iceshroud;
    if (shroud && shroud.timeLeft <= 0) {
      if (shroud.bubble) { this.player.mesh.remove(shroud.bubble); shroud.bubble = null; }
      this.player.shield = 0;
    }

    // portal / interactable proximity
    this._checkInteractables();

    // boss arena trigger
    if (this.state === 'dungeon' && !this.bossSpawned && this.world.bossPos) {
      const d = dist2D(this.world.bossPos.x, this.world.bossPos.z, this.player.mesh.position.x, this.player.mesh.position.z);
      if (d < this.world.bossArena) this._spawnBoss();
    }

    // camera focus follows player
    this.engine.setFocusAt(this.player.mesh.position.x, this.player.mesh.position.z);

    // autosave every 20s
    this._saveTimer = (this._saveTimer || 0) + dt;
    if (this._saveTimer > 20) { this._saveTimer = 0; this._autosave(); }

    this.hud.update();
    input.endFrame();
  }

  _enemyUnderCursor(ground) {
    if (!ground) return null;
    let best = null, bd = 99;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = dist2D(ground.x, ground.z, e.mesh.position.x, e.mesh.position.z);
      if (d < e.radius + 0.9 && d < bd) { bd = d; best = e; }
    }
    return best;
  }

  _checkInteractables() {
    const p = this.player.mesh.position;
    // portals
    for (const portal of this.world.portals) {
      const d = dist2D(portal.x, portal.z, p.x, p.z);
      if (d < 2.2) {
        if (this.currentArea.type === 'town') {
          const depth = portal.depth;
          if (depth > this.unlockedDepth) {
            if (!portal._warned || performance.now() - portal._warned > 3000) {
              portal._warned = performance.now();
              this.hud.announce(`Sealed. Defeat the guardian of Depth ${depth - 1} first.`, '#b3202e');
            }
          } else if (!portal._entering) {
            portal._entering = true;
            this.audio.play('portal');
            const seed = randomSeedString();
            this.enterArea({ type: 'dungeon', depth, seed });
            setTimeout(() => { if (this.world?.portals?.[0]) this.world.portals[0]._entering = false; }, 500);
          }
        } else {
          // exit portal → town
          if (!portal._entering) {
            portal._entering = true;
            this.audio.play('portal');
            this.enterArea({ type: 'town' });
          }
        }
      }
    }
    // forge refill
    const interactables = this.world.interactables || [];
    for (const it of interactables) {
      if (it.action !== 'forge') continue;
      if (dist2D(it.x, it.z, p.x, p.z) < it.radius) {
        const pl = this.player;
        if (pl.potions.health < pl.maxPotions.health || pl.potions.mana < pl.maxPotions.mana) {
          pl.potions = { ...pl.maxPotions };
          pl.potionCd = { health: 0, mana: 0 };
          this.audio.play('potion');
          this.hud.announce('Flasks refilled at the Hearth Forge', '#ffb37a');
        }
      }
    }
  }

  _spawnBoss() {
    this.bossSpawned = true;
    const bossId = this.world.theme.boss;
    const boss = new Enemy(this, null, this.world.bossPos.x, this.world.bossPos.z, { depth: this.areaDepth, boss: bossId });
    this.enemies.push(boss);
    this.bossEnemy = boss;
    this.audio.play('bossRoar');
    this.hud.announce(boss.def.name, '#ff5533');
    this.engine.shake(0.8, 0.6);
    this.fx.flash({ x: boss.mesh.position.x, z: boss.mesh.position.z, color: boss.def.glowColor, intensity: 80, distance: 30, life: 1 });
  }
}