// The Game orchestrator: state machine, area management, combat APIs,
// input handling, spawning, progression and save integration.
import * as THREE from 'three';
import { Engine } from '../core/engine.js';
import { Input } from '../core/input.js';
import { audio } from '../core/audio.js';
import { FXSystem } from '../world/fx.js';
import { buildTown } from '../world/town.js';
import { generateDungeon, MAX_DEPTH } from '../world/dungeon.js';
import { buildRegion, buildCaveInterior, REGIONS } from '../world/regions.js';
import { buildKingdom, buildKingdomCave, makeGlobalTerrainFn, gameCellIdAt } from '../world/overworld.js';
import { THEME_PACKS } from '../world/dungeon.js';
import { BIOMES } from '../data/biomes.js';
import { KINGDOMS, KINGDOM_BY_ID, KINGDOM_SIZE, kingdomCenter, kingdomNeighbors } from '../data/worldmap.js';
import { chronicleFor } from '../data/lore.js';
import { CLASSES } from '../data/classes.js';
import { REGION_SERVICES } from '../data/services.js';
import { ALL_FISH } from '../data/fishes.js';
import { MOBS } from '../entities/enemies.js';
import { Player } from '../entities/player.js';
import { Enemy } from '../entities/enemies.js';
import { ProjectileSystem } from '../entities/projectiles.js';
import { MinionSystem } from '../entities/minions.js';
import { LootSystem } from '../systems/loot.js';
import { GamepadInput } from './gamepad.js';
import {
  initAchievements, loadAchievements, achievementsSaveData, updateAchievements, pumpAchievementToasts,
  notifyGuardianFelled, notifyChestOpened, notifyLegendary,
  showAchievementsPanel, hideAchievementsPanel, achPanelOpen,
} from './achievements.js';
import { castSkill } from '../systems/skills.js';
import { buildChest, openChest, updateChests } from '../entities/chests.js';
import { HUD } from '../ui/hud.js';
import { initMinimap, drawMinimap, drawBigMap, toggleBigMap, hideBigMap, bigMapOpen } from '../ui/minimap.js';
import { Screens } from '../ui/screens.js';
import { saveGame, loadSave, loadSettings, saveSettings } from './save.js';
import { siteFor } from '../data/dungeon-loot.js';
import { RNG } from '../utils/rng.js';
import { dist2D, clamp, randomSeedString } from '../utils/math.js';

const PORTAL_LABELS = {
  1: ['Gloomfen Hollow', 'Depth I'],
  2: ['Emberdeep Catacombs', 'Depth II'],
  3: ['Stormspire Ruins', 'Depth III'],
};

// Overworld progression: each region boss opens the next portal.
const REGION_ORDER = ['forest', 'swamp', 'mountain'];
const CAVE_LABELS = ['Skarnroot Warrens', 'Embershaft Hollow', 'The Whispering Deep'];
const REGION_GATE_BOSS = { forest: null, swamp: 'forest', mountain: 'swamp' }; // key whose boss must die
const RIFT_GATE_BOSS = 'mountain'; // Rift of Depths opens after the mountain guardian falls

// Precompute authored kingdom centers once (the continent layout is static).
for (const _k of KINGDOMS) Object.assign(_k, kingdomCenter(_k), { _cx: kingdomCenter(_k).x, _cz: kingdomCenter(_k).z });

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
    this.stats = { kills: 0, deepestDepth: 0, deepestRegion: 0, playtime: 0 };
    // per-session caches so regions stay identical across re-entry
    this.regionSeeds = {};          // regionId -> seed string
    this.regionProgress = {};       // regionId -> { bossKilled, openedChests:Set, clearedSpawns:Set }
    this._kingdomCacheMap = new Map(); // kingdomId -> { heightAt, weightAt }
    this.waystones = new Set();        // attuned fast-travel kingdom ids
    this.cursorWorld = new THREE.Vector3();
    this.cursorDir = new THREE.Vector3(0, 0, 1);

    this.setupLights();

    this.gamepad = new GamepadInput();
    initAchievements(this);
    this.hud = new HUD(this);
    this.screens = new Screens(this);
    initMinimap(this.hud);
    // minimap/big-map drawing runs here in the main loop — _update early-
    // returns while modals are open, but the map should stay live.
    this.engine.addUpdater((dt) => this._updateMap(dt));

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
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -40;
    sun.shadow.camera.far = 140;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    this.engine.scene.add(sun);
    this.sun = sun;
    const amb = new THREE.AmbientLight(0x404060, 0.35);
    this.engine.scene.add(amb);
    this.amb = amb;
  }

  _bindWindow() {
    window.addEventListener('wheel', (e) => {
      if (this.state === 'town' || this.state === 'dungeon' || this.state === 'region' || this.state === 'overworld') this.engine.zoom(e.deltaY * 0.01);
    }, { passive: true });
  }

  // ================= game flow =================
  startNewGame(classId) {
    this.stats = { kills: 0, deepestDepth: 0, deepestRegion: 0, playtime: 0 };
    this.unlockedDepth = 1;
    this.regionSeeds = {};
    this.regionProgress = {};
    this.loreState = { chronicles: {}, relics: {}, readClasses: {} };
    initAchievements(this);
    this.waystones = new Set(['hearthvale']);   // the capital waystone is known from the start
    this.fishingLog = {};
    this.fishingTotal = 0;
    this.bountyClaimed = {};
    this._pendingBounty = null;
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
    this.stats = { kills: save.kills || 0, deepestDepth: save.deepestDepth || 0, deepestRegion: save.deepestRegion || 0, playtime: save.playtime || 0 };
    this.unlockedDepth = save.unlockedDepth || 1;
    // keep progress across save/continue: restore cleared chests from save
    this.regionSeeds = save.regionSeeds || {};
    this.loreState = save.loreState
      ? { chronicles: save.loreState.chronicles || {}, relics: save.loreState.relics || {}, readClasses: save.loreState.readClasses || {} }
      : { chronicles: {}, relics: {}, readClasses: {} };
    loadAchievements(this, save);
    this.regionProgress = {};
    if (save.regionProgress) {
      for (const [k, v] of Object.entries(save.regionProgress)) {
        this.regionProgress[k] = {
          bossKilled: !!v.bossKilled,
          openedChests: new Set(v.openedChests || []),
          clearedGroups: new Set(v.clearedGroups || []),
          caves: Object.fromEntries(Object.entries(v.caves || {}).map(([ck, cv]) => [ck, {
            bossKilled: !!cv.bossKilled,
            openedChests: new Set(cv.openedChests || []),
            clearedGroups: new Set(cv.clearedGroups || []),
          }])),
        };
      }
    }
    this.waystones = new Set(save.waystones || []);
    this.fishingLog = save.fishingLog || {};
    this.fishingTotal = save.fishingTotal || 0;
    this.bountyClaimed = save.bountyClaimed || {};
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

  // A portal/region is open if the gating guardian has fallen.
  regionUnlocked(key) {
    const gate = REGION_GATE_BOSS[key];
    if (!gate) return true;
    const prog = this.regionProgress[gate];
      return !!(prog && prog.bossKilled);
  }

  riftUnlocked() {
    return !!(this.regionProgress[RIFT_GATE_BOSS] && this.regionProgress[RIFT_GATE_BOSS].bossKilled);
  }

  // True once the current region is "complete": its guardian is dead and
  // every cave the player entered has had its guardian toppled.
  regionComplete(key) {
    const prog = this.regionProgress[key || this.currentRegion];
    if (!prog || !prog.bossKilled) return false;
    return Object.values(prog.caves || {}).every((c) => c.clearedGroups && c.clearedGroups.has(99));
  }

  enterArea(desc, isNewGame = false) {
    this.active = false;
    if (this.hud.kingdomMapOpen) this.hud.hideKingdomMap();
    if (this.hud.journalOpen) this.hud.hideJournal();
    this._clearWorld();
    this.currentArea = desc;
    this._hazardAcc = 0;

    if (desc.type === 'town') {
      this.areaDepth = 0;
      this.currentRegion = null;
      this._regionCache = null;
      this.world = buildTown(this);
      this.engine.setFog(0x141c2c, 42, 110);
      this.hemi.color.setHex(0x9aa8d8); this.hemi.intensity = 0.6;
      this.amb.color.setHex(0x505a80); this.amb.intensity = 0.45;
      this.sun.color.setHex(0xcfd8f0); this.sun.intensity = 0.95;
      this.audio.startAmbience(55, 'town');
      this.state = 'town';
    } else if (desc.type === 'kingdom') {
      this.state = 'overworld';
      this.areaDepth = 0;
      const king = KINGDOM_BY_ID[desc.kingdom];
      this.currentRegion = king.id;
      const idOrder = KINGDOMS.findIndex((k) => k.id === king.id);
      this.stats.deepestRegion = Math.max(this.stats.deepestRegion || 0, Math.min(3, Math.ceil(idOrder / 8)));
      this._preserved = desc.preserve || null; // streaming: keep global position
      if (desc.preserve) this.preservedAnnounce = `Entered ${king.name} — ${king.town.lore}`;
      const heightFns = this._kingdomHeightFns(king);
      const worldOpts = { biomes: BIOMES, neighbors: kingdomNeighbors(king).map((id) => KINGDOM_BY_ID[id]) };
      this.world = buildKingdom(king, heightFns, worldOpts);
      // Deterministic spawn plan from the kingdom's families and biomes
      // (needs the village spot + guardian shrine built by the world).
      const spawnRng = new RNG(`spawn:${king.id}`);
      const vspot = this.world.village.spot;
      const gpos = this.world.shrinePos;
      const spawnPlan = [];
      let chestBudget = 4;
      for (let gi = 0; gi < 12; gi++) {
        const a = spawnRng.float(0, Math.PI * 2);
        const r = spawnRng.float(KINGDOM_SIZE * 0.2, KINGDOM_SIZE * 0.46);
        const x = king._cx + Math.cos(a) * r, z = king._cz + Math.sin(a) * r;
        // avoid the village plaza, borders and the guardian arena
        if (dist2D(x, z, vspot.x, vspot.z) < 42) continue;
        if (Math.abs(x - king._cx) > KINGDOM_SIZE / 2 - 18 || Math.abs(z - king._cz) > KINGDOM_SIZE / 2 - 18) continue;
        if (gpos && dist2D(x, z, gpos.x, gpos.z) < 34) continue;
        const y = heightFns[king.id].heightAt(x, z);
        // pick a monster whose family thrives in the dominant biome here
        const w = heightFns[king.id].weightAt(x, z);
        const bi = w > 0.5 ? 0 : spawnRng.chance(0.25) ? 1 : 0;
        const mobId = this._pickKingdomMob(king, bi, spawnRng.fork(gi * 7 + 1));
        if (!mobId) continue;
        const group = spawnPlan.length;
        const elite = spawnRng.chance(0.18);
        const n = spawnRng.int(1, 3) + (elite ? 1 : 0);
        for (let j = 0; j < n; j++) {
          spawnPlan.push({ mob: mobId, x: x + spawnRng.float(-7, 7), z: z + spawnRng.float(-7, 7), y, group, elite: elite && j === 0 });
        }
        // treasure buried near some groups
        if (chestBudget > 0 && spawnRng.chance(0.45)) {
          chestBudget--;
          const cxp = x + spawnRng.float(-14, 14), czp = z + spawnRng.float(-14, 14);
          spawnPlan.push({ mob: mobId, x: cxp, z: czp, y, group, elite: false, chest: true });
        }
      }
      this.world.spawnPlan = spawnPlan;
      const th = this.world.theme;
      const lt = this.world.lighting;
      this.engine.setFog(th.fog, lt.fogNear, lt.fogFar);
      this.hemi.color.setHex(th.ambient).lerp(new THREE.Color(0xffffff), 0.45);
      this.hemi.intensity = 1.1;
      this.hemi.groundColor.setHex(th.ground).lerp(new THREE.Color(0xffffff), 0.2);
      this.amb.color.setHex(th.wall).lerp(new THREE.Color(0xffffff), 0.3);
      this.amb.intensity = lt.ambInt;
      this.sun.color.setHex(th.sunColor);
      this.sun.intensity = lt.sunInt;
      this.audio.startAmbience(48, 'dark');
      this._regionCache = this.regionProgress[king.id] ||
        (this.regionProgress[king.id] = { bossKilled: false, openedChests: new Set(), clearedGroups: new Set(), caves: {} });
      this._regionCache.caves = this._regionCache.caves || {};
      this._subCache = this._getSubCache('main');
      this._spawnRegionEnemies();
    } else if (desc.type === 'region' || desc.type === 'cave') {
      this.state = 'region';
      this.areaDepth = 0;
      const region = desc.region;
      this.stats.deepestRegion = Math.max(this.stats.deepestRegion || 0, REGION_ORDER.indexOf(region) + 1);
      this.currentRegion = region;
      const seed = this.regionSeeds[region] || randomSeedString();
      this.regionSeeds[region] = seed;
      this.rngLocalSeed = seed;
      this.rngLocal = new RNG(seed);
      this.world = desc.type === 'cave'
        ? buildCaveInterior(region, desc.caveIndex, this, seed)
        : buildRegion(region, this, seed);
      // lighting from the region theme — open skies for surfaces, gloom for caves
      const theme = this.world.theme;
      const cave = desc.type === 'cave';
      this.engine.setFog(theme.fog, cave ? 26 : 80, cave ? 100 : 300);
      this.hemi.color.setHex(theme.ambient).lerp(new THREE.Color(0xffffff), 0.55);
      this.hemi.intensity = 1.25;
      this.hemi.groundColor.setHex(theme.ground).lerp(new THREE.Color(0xffffff), 0.25);
      this.amb.color.setHex(theme.wall).lerp(new THREE.Color(0xffffff), 0.35);
      this.amb.intensity = cave ? 0.55 : 1.0;
      this.sun.color.setHex(theme.sunColor);
      this.sun.intensity = cave ? 0.45 : 1.35;
      this.audio.startAmbience(cave ? 38 : 52, 'dark');
      // progress cache for this region (persists for the session)
      this._regionCache = this.regionProgress[region] || (this.regionProgress[region] = { bossKilled: false, openedChests: new Set(), clearedGroups: new Set(), caves: {} });
      this._regionCache.caves = this._regionCache.caves || {};
      const subKey = desc.type === 'cave' ? `cave${desc.caveIndex}` : 'main';
      this._subCache = this._getSubCache(subKey);
      this._spawnRegionEnemies();
    } else if (desc.type === 'kingdomCave') {
      this.state = 'dungeon';
      this.areaDepth = 0;
      const king = KINGDOM_BY_ID[desc.kingdom];
      this.currentRegion = king.id;
      this.rngLocalSeed = `cave:${king.id}`;
      // mobPool: the kingdom's families restricted to its primary biomes
      const fams = new Set([...BIOMES[king.biomes[0]].families, ...BIOMES[king.biomes[1]].families]);
      const mobPool = Object.entries(MOBS).filter(([, m]) => king.families.includes(m.family) && fams.has(m.family)).map(([id]) => id);
      this.world = buildKingdomCave(king, mobPool.length ? mobPool : ['husk']);
      this.engine.setFog(0x0a0e14, 30, 90);
      this.hemi.color.setHex(0x3a4a66); this.hemi.intensity = 0.5;
      this.hemi.groundColor.setHex(0x1a2030);
      this.amb.color.setHex(0x2a3040); this.amb.intensity = 0.55;
      this.sun.color.setHex(0x8a9ac8); this.sun.intensity = 0.35;
      this.audio.startAmbience(38, 'dark');
      this._regionCache = this.regionProgress[king.id] ||
        (this.regionProgress[king.id] = { bossKilled: false, openedChests: new Set(), clearedGroups: new Set(), caves: {} });
      this._regionCache.caves = this._regionCache.caves || {};
      this._subCache = this._getSubCache('cave');
      this._spawnRegionEnemies();
    } else if (desc.type === 'kingdomDungeon') {
      this.state = 'dungeon';
      this.areaDepth = 0;
      const king = KINGDOM_BY_ID[desc.kingdom];
      this.currentRegion = king.id;
      const theme = THEME_PACKS[king.dungeon.theme] || THEME_PACKS.shadow;
      const themed = {
        ...theme,
        name: king.dungeon.name,
        mobs: theme.mobs.filter(([id]) => MOBS[id]).length ? theme.mobs : [['husk', 5], ['stalker', 3], ['wisp', 2]],
      };
      const seed = `kd:${king.id}`;
      this.rngLocalSeed = seed;
      this.rngLocal = new RNG(seed);
      this.world = generateDungeon(this, 1, seed, themed);
      this.world.name = themed.name;
      const th = themed;
      this.engine.setFog(th.fog, 30, 90);
      this.hemi.color.setHex(th.ambient).lerp(new THREE.Color(0xffffff), 0.4);
      this.hemi.intensity = th.ambientIntensity || 0.85;
      this.amb.color.setHex(th.wall).lerp(new THREE.Color(0xffffff), 0.3);
      this.amb.intensity = 1.3;
      this.sun.color.setHex(th.sunColor); this.sun.intensity = 1.1;
      this.audio.startAmbience(42, 'dark');
      this._regionCache = this.regionProgress[king.id] ||
        (this.regionProgress[king.id] = { bossKilled: false, openedChests: new Set(), clearedGroups: new Set(), caves: {} });
      this._regionCache.caves = this._regionCache.caves || {};
      this._subCache = this._getSubCache('dungeon');
      for (const s of this.world.spawnPlan) this.enemies.push(new Enemy(this, s.mob, s.x, s.z, { depth: king.tier * 2, elite: s.elite, group: undefined }));
      for (const pos of this.world.chestPositions) {
        const chest = buildChest();
        chest.position.set(pos.x, 0, pos.z);
        chest.rotation.y = Math.random() * Math.PI * 2;
        this.engine.scene.add(chest);
        this.chests.push(chest);
      }
      this._interactables = (this.world.interactables || []).slice();
    } else {
      this.currentRegion = null;
      this._regionCache = null;
      const depth = clamp(desc.depth, 1, MAX_DEPTH);
      this.areaDepth = depth;
      const seed = desc.seed || randomSeedString();
      this.rngLocalSeed = seed;
      this.rngLocal = new RNG(seed);
      this.world = generateDungeon(this, depth, seed);
      const theme = this.world.theme;
      this.engine.setFog(theme.fog, 30, 260);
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
    this.engine.heightAt = this.world.heightAt || null;
    if (desc.type === 'kingdom') {
      // open continent: camera roams freely past kingdom borders
      this.engine.focusBounds = null;
    } else {
      this.engine.focusBounds = {
        minX: this.world.bounds.minX + 4, maxX: this.world.bounds.maxX - 4,
        minZ: this.world.bounds.minZ + 4, maxZ: this.world.bounds.maxZ - 4,
      };
    }
    // spawn may sit on the exit portal — disarm it until the player walks away
    for (const p of this.world.portals || []) if (desc.type !== 'town') p._armed = false;

    // streaming across a kingdom border keeps the player's global position
    const sp = this._preserved ? { x: this._preserved.x, z: this._preserved.z } : this.world.spawnPoint;
    if (this.preservedAnnounce) { this.hud.announce(this.preservedAnnounce, '#9affd9'); this.preservedAnnounce = null; }
    if (this.player) {
      const gy = this.world.heightAt ? this.world.heightAt(sp.x, sp.z) : 0;
      this.player.mesh.position.set(sp.x, gy, sp.z);
      this.engine.focus.set(sp.x, gy, sp.z);
      this.engine.focusTarget.set(sp.x, gy, sp.z);
      this.engine.baseY = gy;
      // re-anchor camera rig: snap immediately so no swoop from the old area
      const f = this.engine.focus;
      const d = this.engine.camHeight / Math.tan(this.engine.camPitch);
      this.engine.camera.position.set(f.x + Math.sin(this.engine.camYaw) * d, this.engine.baseY + this.engine.camHeight, f.z + Math.cos(this.engine.camYaw) * d);
    }
    this._buildWorldLabels();
    // (re)attach interactables for region worlds handled in _bindRegionWorld
    this.hud.setAreaName(this.world.name);
    this.hud.showGameHUD();
    if ((this.state === 'dungeon' || this.state === 'region' || this.state === 'overworld') && this.currentArea.type !== 'kingdom') {
      this.hud.announce(this.world.name, '#cbbfe8');
    }
    this.active = true;
    if (!isNewGame) this._autosave();
  }

  _clearWorld() {
    for (const e of this.enemies) this.engine.scene.remove(e.mesh);
    this.enemies.length = 0;
    if (this._dying) { for (const d of this._dying) this.engine.scene.remove(d.mesh); this._dying.length = 0; }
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

  // Per-sub-area progress (region 'main' surface vs each cave interior).
  _getSubCache(subKey) {
    return this._regionCache.caves[subKey] ||
      (this._regionCache.caves[subKey] = { openedChests: new Set(), clearedGroups: new Set() });
  }

  // Region enemies/chests respect the per-region progress cache so cleared
  // groups and looted chests stay that way for the session.
  _spawnRegionEnemies() {
    const cache = this._subCache;
    for (let i = 0; i < this.world.spawnPlan.length; i++) {
      if (cache.clearedGroups.has(i)) continue;
      const s = this.world.spawnPlan[i];
      // cave chamber guardians (group 99) are proper mini-bosses
      const d = this.world.mobDepth || 2;
      const opts = s.group === 99 ? { depth: d, boss: 'skarnShard', group: 99 } : { depth: d, elite: s.elite, group: i };
      this.enemies.push(new Enemy(this, s.mob, s.x, s.z, opts));
    }
    for (let i = 0; i < this.world.chestPositions.length; i++) {
      const pos = this.world.chestPositions[i];
      const chest = buildChest();
      const gy = this.world.heightAt ? this.world.heightAt(pos.x, pos.z) : 0;
      chest.position.set(pos.x, gy, pos.z);
      chest.rotation.y = Math.random() * Math.PI * 2;
      chest.userData.chestIndex = i;
      if (cache.openedChests.has(i)) {
        chest.userData.opened = true;
        chest.userData.openT = 1;
        chest.userData.lid.rotation.x = -1.9;
      }
      this.engine.scene.add(chest);
      this.chests.push(chest);
    }
    this._interactables = (this.world.interactables || []).slice();
  }

  _spawnPlanEnemies() {
    this._regionCache = null;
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
      for (const key of REGION_ORDER) {
        const p = this.world.regionPortals[key];
        const meta = REGIONS[key];
        const open = this.regionUnlocked(key);
        labels.push({ x: p.x, z: p.z, y: 4.2, text: open ? `✨ ${meta.name} — ${meta.tagline}` : `🔒 ${meta.name} — defeat the ${REGIONS[REGION_GATE_BOSS[key]].boss.name}`, color: open ? '#9affd9' : '#776a8a' });
      }
      for (const p of this.world.portals) {
        const [name, sub] = PORTAL_LABELS[p.depth] || [`Depth ${p.depth}`, ''];
        const open = this.riftUnlocked();
        labels.push({ x: p.x, z: p.z, y: 3.6, text: open ? `✨ ${name} (${sub})` : p.depth === 1 ? `🔒 ${name} — topple the Skarnweld guardian` : `🔒 Sealed`, color: open ? '#9affd9' : '#776a8a' });
      }
      labels.push({ x: 10, z: 12, y: 2.6, text: '🔥 Hearth Forge — stand close to refill flasks', color: '#ffb37a' });
    } else if (this.currentArea?.type === 'kingdom') {
      const v = this.world.village.spot;
      labels.push({ x: v.x, z: v.z, y: 6.5, text: `🏘 ${this.world.kingdom.town.name}`, color: '#ffd98a' });
      for (const it of this.world.interactables) {
        if (it.kind === 'hearth' || it.kind === 'waystone' || it.kind === 'merchant' || it.kind === 'notice' || it.kind === 'smith' || it.kind === 'healer') {
          labels.push({ x: it.x, z: it.z, y: 3.6, text: it.label, color: it.kind === 'smith' ? '#ffb37a' : it.kind === 'healer' ? '#8affd9' : '#cbbfe8' });
        }
      }
      if (this.world.shrinePos && this.world.kingdom.guardian) {
        const prog = this.regionProgress[this.currentRegion];
        const killed = prog?.bossKilled;
        labels.push({ x: this.world.shrinePos.x, z: this.world.shrinePos.z, y: 8.5, text: killed ? `⚔ ${this.world.kingdom.name} — guardian fell` : `⚔ Shrine of the ${this.world.kingdom.guardian.name} — approach to rouse it`, color: killed ? '#5a7a5a' : '#ff8a7a' });
      }
      for (const lp of this.world.legacyPortals || []) {
        const open = lp.key === 'rift' ? this.riftUnlocked() : this.regionUnlocked(lp.key);
        labels.push({ x: lp.x, z: lp.z, y: 4.0, text: open ? `✨ ${lp.label}` : `🔒 ${lp.label} — sealed`, color: open ? '#9affd9' : '#776a8a' });
      }
      for (const c of this.chests) {
        labels.push({ x: c.position.x, z: c.position.z, y: 1.6, text: '🎁 Chest', color: '#ffd24a' });
      }
    } else {
      const exit = this.world.portals[0];
      labels.push({ x: exit.x, z: exit.z, y: 3.4, text: this.currentArea.type === 'cave' ? '🕳 Back to the slopes' : '🌀 Return to Hearthvale', color: '#7ad9ff' });
      if (this.world.caveEntrances) {
        for (const ce of this.world.caveEntrances) {
          const cc = this._regionCache?.caves?.[`cave${ce.index}`];
          const cleared = cc?.clearedGroups?.has(99);
          labels.push({ x: ce.x, z: ce.z, y: 4.4, text: cleared ? `⛏ ${CAVE_LABELS[ce.index]} — cleared` : `⛏ Cave — ${CAVE_LABELS[ce.index]}`, color: cleared ? '#5a7a5a' : '#7ab8ff' });
        }
      }
      for (const c of this.chests) {
        labels.push({ x: c.position.x, z: c.position.z, y: 1.6, text: '🎁 Chest', color: '#ffd24a' });
      }
    }
    this.hud.setWorldLabels(labels);
  }

  // Snap entities to the terrain height when the current area provides one.
  // Things that animate in local space (bobbing minions, item hover) keep
  // their relative offset; absolute-position writers are adjusted centrally.
  _applyGroundHeight() {
    if (!this.world || !this.world.heightAt) return;
    const h = this.world.heightAt;
    if (this.player.mesh) this.player.mesh.position.y = h(this.player.mesh.position.x, this.player.mesh.position.z);
    for (const c of this.chests) c.position.y = h(c.position.x, c.position.z);
    for (const m of this.minions.minions || []) {
      if (m.mesh) m.mesh.position.y += h(m.mesh.position.x, m.mesh.position.z);
    }
    for (const d of this.loot.drops || []) {
      if (d.mesh) d.mesh.position.y = h(d.mesh.position.x, d.mesh.position.z) + (d.mesh.userData.hoverY || 0);
    }
    for (const pr of this.projectiles.list || []) {
      if (pr.mesh) pr.mesh.position.y = h(pr.mesh.position.x, pr.mesh.position.z) + (pr.yOff || 0.9);
    }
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
    if (this.state !== 'town' && this.state !== 'dungeon' && this.state !== 'region') return;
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
    // skills sometimes pass a rollHit({amount, crit}) result; normalize it
    if (amount !== null && typeof amount === 'object') { crit = amount.crit || crit; amount = amount.amount; }
    if (!enemy || !enemy.alive || !isFinite(amount) || amount <= 0) return;
    // Immolation burns attackers
    if (this.player.buffs.immolate && element !== 'fire' && dist2D(enemy.mesh.position.x, enemy.mesh.position.z, this.player.mesh.position.x, this.player.mesh.position.z) < 4 && !silent) {
      // handled by zone tick instead
    }
    const died = enemy.takeDamage(amount);
    if (!silent) this.hud.damageText(enemy.mesh.position.x, enemy.mesh.position.z, amount, crit, element);
    if (!died && Math.random() < 0.4) this.audio.play('hit');
    // impact sparks on connected hits
    if (!died && !silent && enemy.alive && Math.random() < 0.7) {
      const col = { fire: 0xff6a2a, frost: 0x99e5ff, lightning: 0xcfb6ff, shadow: 0x8a2be2, nature: 0x7dff8a }[element] || 0xffe8b0;
      this.fx.trail(enemy.mesh.position.x, enemy.mesh.position.y + 0.9, enemy.mesh.position.z, col, crit ? 6 : 3, 0.3, 0.5);
      if (crit) this.fx.flash({ x: enemy.mesh.position.x, z: enemy.mesh.position.z, color: col, intensity: 12, distance: 6, life: 0.15 });
    }
    // life on hit
    const loh = this.player.stats.lifeOnHit;
    if (loh > 0) this.player.heal(loh);
  }

  explodeAt(x, z, radius, damage, element = 'fire', source = null) {
    if (damage !== null && typeof damage === 'object') damage = damage.amount;
    const color = { fire: 0xff6a2a, frost: 0x66d9ff, lightning: 0xcfb6ff, shadow: 0x8a2be2, nature: 0x7dff8a }[element] || 0xffffff;
    this.fx.explosion(x, z, color, radius);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = dist2D(x, z, e.mesh.position.x, e.mesh.position.z);
      if (d <= radius + e.radius) this.dealDamageToEnemy(e, damage * (1 - (d / (radius * 2)) * 0.4), { element });
    }
  }

  onProjectileHitPlayer(p, e = null) {
    if (e) {
      // player projectile struck an enemy
      this.dealDamageToEnemy(e, p.damage, { element: p.element, crit: p.crit });
      if (typeof p.onHit === 'function') p.onHit(e, p.damage);
      this.fx.burst({ x: p.x, y: p.y, z: p.z, color: p.color, count: 8, speed: 4, life: 0.3 });
      return;
    }
    // enemy bolt struck the player
    this.player.damage(p.damage, null);
    this.fx.burst({ x: p.x, y: p.y, z: p.z, color: p.color, count: 10, speed: 4, life: 0.3 });
  }

  onProjectileHitEnemyBolt(p) {
    // p.fromPlayer false → hit handled elsewhere; kept for symmetry
  }

  _onLegendaryDrop(item) { notifyLegendary(this, item); }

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
      const lootIlvl = (this.state === 'region' || this.state === 'overworld' ? this.world.ilvl : this.areaDepth * 4) || 1;
    const opts = { ilvl: lootIlvl + Math.floor(this.player.level / 2) + (this.rngLocal?.int(0, 2) || 0) };
      if (enemy.isBoss) opts.forceRarity = Math.random() < 0.5 ? 'legendary' : 'rare';
      else if (enemy.elite) opts.minRarity = 'rare';
      if (enemy.isBoss && Math.random() < 0.6) opts.forceRarity = 'legendary';
      this.loot.spawnItem(pos.x + (Math.random() - 0.5) * 2, pos.z + (Math.random() - 0.5) * 2, opts);
      if (enemy.isBoss) this.loot.spawnItem(pos.x + 1.2, pos.z + 0.8, { ilvl: opts.ilvl, forceRarity: 'legendary' });
    }
    // cave minibosses drop their site's exclusive piece, guaranteed
    if (enemy.group === 99) {
      const site = this._currentSite();
      if (site) {
        this.loot.spawnItem(pos.x + 0.8, pos.z, { ilvl: (this.world.ilvl || 8) + 4, forceRarity: 'legendary', site });
        this.hud.announce(`The ${site.theme} yields its exclusive!`, '#a87bff');
      }
    }

    // mesh sinks and shrinks away instead of popping out
    const idx = this.enemies.indexOf(enemy);
    if (idx >= 0) this.enemies.splice(idx, 1);
    this._beginDeathFade(enemy);
  }

  _beginDeathFade(enemy) {
    const mesh = enemy.mesh;
    this._dying = this._dying || [];
    this._dying.push({ mesh, t: 0, baseY: mesh.position.y, elite: enemy.elite, glowColor: enemy.def.glowColor });
    if (this._dying.length === 1) this._deathUpd = this._deathUpd || this.engine.addUpdater((dt) => this._updateDeathFades(dt));
    if (enemy.elite) this.fx.ring({ x: mesh.position.x, z: mesh.position.z, color: enemy.def.glowColor || 0xffd24a, from: 0.4, to: enemy.radius * 3, life: 0.4 });
    if (enemy.isBoss) this.fx.explosion(mesh.position.x, mesh.position.z, enemy.def.glowColor || 0xff8822, 8);
  }

  _updateDeathFades(dt) {
    if (!this._dying || !this._dying.length) {
      if (this._deathUpd) { this.engine.removeUpdater(this._deathUpd); this._deathUpd = null; }
      return;
    }
    for (let i = this._dying.length - 1; i >= 0; i--) {
      const d = this._dying[i];
      d.t += dt * 2.2;
      const k = Math.min(d.t, 1);
      d.mesh.scale.setScalar(Math.max(0.01, 1 - k * 0.9));
      d.mesh.position.y = d.baseY - k * k * 1.2;
      if (d.t >= 1) {
        this.engine.scene.remove(d.mesh);
        this._dying.splice(i, 1);
      }
    }
  }

  onBossDefeated() {
    // Kingdom guardian: the realm rests; mark progress.
    if (this.state === 'overworld' && this.currentArea?.type === 'kingdom') {
      const prog = this.regionProgress[this.currentRegion];
      if (prog && !prog.bossKilled) {
        prog.bossKilled = true;
        notifyGuardianFelled(this, this.currentRegion);
        this.hud.announce(`${this.world.kingdom.name}'s guardian has fallen`, '#ffd24a');
        this.hud.announce('Find its waystone and attune it — then the roads are yours', '#9affd9');
        this._autosave();
      }
      return;
    }
    // Region guardian: unlock the next portal back in town.
    if (this.state === 'region') {
      if (!this.world.isCave) {
        const prog = this.regionProgress[this.currentRegion];
        if (!prog.bossKilled) {
          prog.bossKilled = true;
          const next = REGION_ORDER[REGION_ORDER.indexOf(this.currentRegion) + 1];
          if (this.regionComplete(this.currentRegion)) {
            // all caves also cleared — special flourish
            this.hud.announce(`${REGIONS[this.currentRegion].name} is truly quiet now`, '#cbbfe8');
          }
          if (next) this.hud.announce(`The ${REGIONS[next].name} portal unseals in Hearthvale`, '#9affd9');
          else this.hud.announce('The Rift of Depths opens in Hearthvale', '#ffd24a');
          this._autosave();
        }
      } else if (this.bossSubCache) {
        this.bossSubCache.bossKilled = true;
        this.hud.announce('The chamber guardian falls — its hoard is yours', '#ffd24a');
      }
      return;
    }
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

  // The current area's exclusive-loot site, if this is a cave or dungeon.
  _currentSite() {
    const t = this.currentArea?.type;
    const kid = this.currentRegion;
    if (!kid) return null;
    if (t === 'kingdomCave' || (this.state === 'dungeon' && t === 'cave')) return siteFor(kid, 'cave');
    if (t === 'kingdomDungeon') return siteFor(kid, 'dungeon');
    return null;
  }

  openChestAt(chest) {
    if (!openChest(chest, this)) return;
    notifyChestOpened(this);
    const n = this.rngLocal ? this.rngLocal.int(2, 3) : 2;
    const ilvl = (this.state === 'region' || this.state === 'overworld' ? this.world.ilvl : this.areaDepth * 4) + Math.floor((this.player?.level || 1) / 2) + 2;
    const site = this._currentSite();
    for (let i = 0; i < n; i++) {
      const opts = { ilvl, minRarity: Math.random() < 0.25 ? 'rare' : 'magic', site };
      if (Math.random() < 0.1) opts.forceRarity = 'legendary';
      const drop = this.loot.spawnItem(chest.position.x + (Math.random() - 0.5) * 2, chest.position.z + 1 + Math.random(), opts);
      if (drop && drop.item && drop.item.siteTheme && site && drop.item.rarity === 'legendary') {
        this.hud.announce(`${drop.item.name} — an exclusive of the ${site.theme}!`, '#a87bff');
      }
    }
    this.loot.spawnGold(chest.position.x, chest.position.z + 0.5, 15 + ((this.state === 'region' || this.state === 'overworld') ? this.world.ilvl * 3 : this.areaDepth * 10) + Math.random() * 20);
    if (Math.random() < 0.5) this.loot.spawnPotion(chest.position.x, chest.position.z + 0.8, Math.random() < 0.5 ? 'health' : 'mana');
  }

  // ================= per-frame =================
  _update(dt) {
    dt = Math.min(dt, 0.05);
    const input = this.input;

    // gamepad: poll axes + queue edge events onto the consumed() channel
    this.gamepad.poll();
    input.injectGamepad(this.gamepad);

    // global keys
    if (input.consumed('KeyM')) {
      const muted = this.audio.toggleMute();
      saveSettings({ muted });
      this.hud.announce(muted ? 'Muted' : 'Unmuted', '#9a8fae');
    }
    if (input.consumed('KeyT')) {
      if (this.state === 'town' || this.state === 'dungeon' || this.state === 'region' || this.state === 'overworld') {
        toggleBigMap(this.hud);
        input.endFrame(); return;
      }
    }
    if (input.consumed('KeyP')) {
      if (achPanelOpen(this.hud)) hideAchievementsPanel(this.hud);
      else showAchievementsPanel(this.hud);
      input.endFrame(); return;
    }
    if (input.consumed('Escape') || input.consumed('Pad:B')) {
      if (achPanelOpen(this.hud)) { hideAchievementsPanel(this.hud); input.endFrame(); return; }
      if (bigMapOpen(this.hud)) { hideBigMap(this.hud); input.endFrame(); return; }
      if (this.hud.waystoneMenuOpen) { this.hud.hideWaystoneMenu(); input.endFrame(); return; }
      if (this.hud.vendorPanelOpen) { this.hud.hideVendorPanel(); input.endFrame(); return; }
      if (this.hud.kingdomMapOpen) { this.hud.hideKingdomMap(); input.endFrame(); return; }
      if (this.hud.loreOverlayOpen) { this.hud.hideJournal(); input.endFrame(); return; }
      if (this.state === 'town' || this.state === 'dungeon' || this.state === 'region' || this.state === 'overworld') this.togglePause();
    }
    if (input.consumed('Tab') && this.state === 'overworld') {
      if (this.hud.kingdomMapOpen) this.hud.hideKingdomMap();
      else this._openKingdomMap();
      input.endFrame(); return;
    }
    // don't feed gameplay while a modal UI is open
    if (achPanelOpen(this.hud) || bigMapOpen(this.hud) || this.hud.waystoneMenuOpen || this.hud.vendorPanelOpen || this.hud.kingdomMapOpen || this.hud.loreOverlayOpen) { input.endFrame(); return; }

    if (this.paused || !this.active || !this.player) {
      input.endFrame();
      return;
    }

    this.stats.playtime += dt;

    const gp = this.gamepad;

    // ---- direct movement: WASD keys / left stick / dpad ----
    // convert screen-relative wish direction into world space using camera yaw
    let upAmt = 0, horizAmt = 0;
    if (input.isDown('KeyW')) upAmt += 1;
    if (input.isDown('KeyS')) upAmt -= 1;
    if (input.isDown('KeyD')) horizAmt += 1;
    if (input.isDown('KeyA')) horizAmt -= 1;
    if (gp.moveActive) { upAmt += -gp.axis.mz; horizAmt += gp.axis.mx; }
    if (upAmt !== 0 || horizAmt !== 0) {
      const yaw = this.engine.camYaw;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);   // screen-up on the ground plane
      const rx2 = -fz, rz2 = fx;                         // screen-right
      this.player.directIntent = { x: fx * upAmt + rx2 * horizAmt, z: fz * upAmt + rz2 * horizAmt };
    } else {
      this.player.directIntent = null;
    }

    // ---- aiming: right stick steers a virtual cursor; mouse otherwise ----
    let ground = null;
    if (gp.aiming) {
      this._padNDC = this._padNDC || { x: input.mouseNDC.x, y: input.mouseNDC.y };
      this._padNDC.x = clamp(this._padNDC.x + gp.axis.ax * dt * 1.5, -1, 1);
      this._padNDC.y = clamp(this._padNDC.y - gp.axis.az * dt * 1.5, -1, 1);
      ground = this.engine.screenToGround(this._padNDC);
    } else {
      ground = this.engine.screenToGround(input.mouseNDC);
    }
    if (ground) {
      this.cursorWorld.copy(ground);
      const d = Math.hypot(ground.x - this.player.mesh.position.x, ground.z - this.player.mesh.position.z) || 1;
      this.cursorDir.set((ground.x - this.player.mesh.position.x) / d, 0, (ground.z - this.player.mesh.position.z) / d);
    }

    const held = this.state === 'town' || this.state === 'dungeon' || this.state === 'region' || this.state === 'overworld';

    // movement/attack: hold LMB, or right/left trigger on the controller
    const attackIntent = (input.mouseDown && input.mouseButton === 0) || gp.attackHeld;
    if (attackIntent && held && !this.player.dead && ground) {
      // clicking/striking an enemy?
      const target = this._enemyUnderCursor(ground);
      if (target) { this.player.attackTarget = target; this.player.moveTarget = target; }
      else { this.player.attackTarget = null; this.player.moveTarget = { x: ground.x, z: ground.z }; }
    }

    // ---- controller button actions ----
    if (held) {
      if (input.consumed('Pad:A')) {
        if (this._nearWaystone) this._openWaystoneTravel();
        else if (this.state === 'town') this.hud.announce('Waystones hum in every village square', '#7ad9ff');
      }
      if (input.consumed('Pad:A') && this._nearVendor) this._openVendor(this._nearVendor);
      if (input.consumed('Pad:A') && this._fishTarget) this._castFishingLine();
      if (input.consumed('Pad:X')) { const sk = this.player.def.skills[0]; if (sk) this._castAtCursor(sk.id); }
      if (input.consumed('Pad:Y')) { const sk = this.player.def.skills[1]; if (sk) this._castAtCursor(sk.id); }
      if (input.consumed('Pad:RB')) { const sk = this.player.def.skills[2]; if (sk) this._castAtCursor(sk.id); }
      if (input.consumed('Pad:LB')) { const sk = this.player.def.skills[3]; if (sk) this._castAtCursor(sk.id); }
      if (input.consumed('Pad:L3')) this.player.usePotion('health');
      if (input.consumed('Pad:R3')) this.player.usePotion('mana');
      if (input.consumed('Pad:View')) toggleBigMap(this.hud);
      if (input.consumed('Pad:Start')) { if (achPanelOpen(this.hud)) hideAchievementsPanel(this.hud); else this.togglePause(); }
      if (this.gamepad.connected && !this._padAnnounced) {
        this._padAnnounced = true;
        this.hud.announce('Controller connected — A interact · X/Y/RB/LB skills · RT attack', '#7ad9ff');
      }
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
      if (input.consumed('KeyJ')) this.hud.toggleJournal();
      if (input.consumed('KeyF')) {
        if (this._nearWaystone) this._openWaystoneTravel();
        else if (this._nearVendor) this._openVendor(this._nearVendor);
        else if (this._fishTarget) this._castFishingLine();
        else if (this.state === 'town') this.hud.announce('Waystones hum in every village square', '#7ad9ff');
      }
      if (input.consumed('Space')) {
        if (this.state === 'dungeon' || this.state === 'region' || (this.state === 'overworld' && this.currentArea.type !== 'kingdom')) {
          this.enterArea({ type: 'town' }); this.audio.play('portal');
        } else if (this.currentArea?.type === 'kingdom') {
          this.hud.announce('Walk onward — or attune a Waystone to fast travel', '#9a8fae');
        } else {
          this.hud.announce('You are already in Hearthvale', '#9a8fae');
        }
      }
    }

    // world sim
    if (this.world) {
      this.world.update(dt, this.engine.time);
      this._updateFishingPrompt(dt);
    } else {
      this._fishTarget = null;
      this.hud.setFishingPrompt(null);
    }
    this.player.update(dt, input, this.enemies);

    for (const e of [...this.enemies]) e.update(dt, this.player);
    this.projectiles.update(dt);
    this.minions.update(dt);
    this.loot.update(dt);
    this.fx.update(dt);
    updateChests(dt, this.chests, this.fx);
    this._applyGroundHeight();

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
    // protective-bubble buffs (iceshroud / aegis)
    for (const key of ['iceshroud', 'aegis']) {
      const shroud = this.player.buffs[key];
      if (shroud && shroud.timeLeft <= 0 && shroud.bubble) {
        this.player.mesh.remove(shroud.bubble);
        shroud.bubble = null;
      }
    }

    // portal / interactable proximity
    this._checkInteractables();

    // boss arena trigger (dungeons and regions)
    if ((this.state === 'dungeon' || this.state === 'region' || this.state === 'overworld') && !this.bossSpawned && this.world.bossPos) {
      if (!this._regionCache || !this._regionCache.bossKilled) {
        const d = dist2D(this.world.bossPos.x, this.world.bossPos.z, this.player.mesh.position.x, this.player.mesh.position.z);
        if (d < this.world.bossArena) this._spawnBoss();
      }
    }
    // region groups stay cleared even if the player flees back to town
    if ((this.state === 'region' || this.state === 'overworld') && this.world.spawnPlan && this._subCache) {
      const cache = this._subCache;
      for (let i = 0; i < this.world.spawnPlan.length; i++) {
        if (cache.clearedGroups.has(i)) continue;
        const alive = this.enemies.some((e) => e.group === i && e.alive);
        if (!alive) cache.clearedGroups.add(i);
      }
      // mini-boss marker (group 99) for region-complete checks
      if (!cache.clearedGroups.has(99) && !this.enemies.some((e) => e.group === 99 && e.alive)) {
        cache.clearedGroups.add(99);
      }
    }
    // hazard pools (swamp poison, ember lava, dune quicksand,...)
    if ((this.state === 'region' || this.state === 'overworld') && this.world.hazards && !this.player.dead) {
      const pp = this.player.mesh.position;
      this._hazardAcc = (this._hazardAcc || 0) + dt;
      for (const pool of this.world.hazards) {
        if (dist2D(pool.x, pool.z, pp.x, pp.z) < pool.r) {
          if (this._hazardAcc > 1) {
            this._hazardAcc = 0;
            this.player.damage(pool.dmg, null);
            this.hud.damageText(pp.x, pp.z, pool.dmg, false, 'nature');
          }
          break;
        }
      }
    }

    // kingdom border streaming: crossing a border rebuilds the world around
    // the player, preserving their global position and all carried progress
    if (this.state === 'overworld' && this.currentArea?.type === 'kingdom') {
      const pp = this.player.mesh.position;
      const cell = gameCellIdAt(pp.x, pp.z);
      if (cell && cell !== this.currentRegion && cell !== this._streamDebounce) {
        this._streamDebounce = cell;
        this.enterArea({ type: 'kingdom', kingdom: cell, preserve: { x: pp.x, z: pp.z } });
      } else if (!cell || cell === this.currentRegion) {
        this._streamDebounce = null;
      }
    }

    // camera focus follows player
    this.engine.setFocusAt(this.player.mesh.position.x, this.player.mesh.position.z);

    // autosave every 20s
    this._saveTimer = (this._saveTimer || 0) + dt;
    if (this._saveTimer > 20) { this._saveTimer = 0; this._autosave(); }

    // achievements: evaluate progress, show queued toasts
    updateAchievements(this, dt);
    pumpAchievementToasts(this);

    this.hud.update();
    input.endFrame();
  }

  // ---- map system: refresh markers ~4×/s, draw minimap + big map ----
  _updateMap(dt) {
    this._mapRefresh = (this._mapRefresh || 0) + dt;
    if (this._mapRefresh > 0.25) {
      this._mapRefresh = 0;
      this.hud.mapMarkers = this._collectMapMarkers();
    }
    const hud = this.hud;
    if (!this.active || !this.player) { hideBigMap(hud); return; }
    drawMinimap(hud);
    if (bigMapOpen(hud)) drawBigMap(hud);
  }

  _collectMapMarkers() {
    const out = [];
    const w = this.world; if (!w) return out;
    // villages & towns: hub
    if (w.village) out.push({ kind: 'hub', x: w.village.spot.x, z: w.village.spot.z, label: this.state === 'town' ? 'Hearthvale' : (w.kingdom?.town?.name || 'Village') });
    // town region portals
    for (const key of REGION_ORDER) {
      const portal = w.regionPortals?.[key];
      if (portal) out.push({ kind: 'entrance', x: portal.x, z: portal.z, label: REGIONS[key]?.name });
    }
    // interactables: waystone, keeper, generic NPC-ish points
    for (const it of (w.interactables || [])) {
      if (it.kind === 'waystone') out.push({ kind: 'waystone', x: it.x, z: it.z });
      else if (it.kind === 'lorekeeper') out.push({ kind: 'keeper', x: it.x, z: it.z });
    }
    // cave & dungeon entrances
    for (const e of (w.entrances || [])) out.push({ kind: 'entrance', x: e.x, z: e.z, label: e.type === 'cave' ? 'Cave' : 'Dungeon' });
    for (const ce of (w.caveEntrances || [])) out.push({ kind: 'entrance', x: ce.x, z: ce.z, label: 'Cave' });
    // treasure: unopened chests
    const cache = this._regionCache;
    (w.chestPositions || []).forEach((pos, i) => {
      if (cache?.openedChests?.has(i)) return;
      out.push({ kind: 'chest', x: pos.x, z: pos.z });
    });
    // relic shrines not yet discovered
    for (const r of (w.loreRelics || [])) {
      if (this.loreState?.relics?.[r.classId]) continue;
      out.push({ kind: 'relic', x: r.x, z: r.z, label: 'Relic' });
    }
    // kingdom guardian (unfelled)
    if (w.shrinePos && !cache?.bossKilled) out.push({ kind: 'guardian', x: w.shrinePos.x, z: w.shrinePos.z, label: 'Guardian' });
    // fishing waters (shack/hut position)
    for (const wb of (w.waterBodies || [])) if (wb.hut) out.push({ kind: 'fish', x: wb.hut.x, z: wb.hut.z, label: wb.name });
    // enemies near the player
    const p = this.player?.mesh?.position;
    if (p) {
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = dist2D(e.mesh.position.x, e.mesh.position.z, p.x, p.z);
        if (d > (this.state === 'dungeon' ? 220 : 320)) continue;
        out.push({ kind: e.isBoss ? 'boss' : e.elite ? 'elite' : 'enemy', x: e.mesh.position.x, z: e.mesh.position.z });
      }
    }
    return out;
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

  // Portals only fire when armed. Exit portals start disarmed (we spawn on
  // them) and arm once the player steps clearly away.
  _portalReady(portal) {
    if (portal._armed === undefined) portal._armed = true;
    const d = dist2D(portal.x, portal.z, this.player.mesh.position.x, this.player.mesh.position.z);
    if (!portal._armed && d > 4.5) portal._armed = true;
    return portal._armed;
  }

  _checkInteractables() {
    const p = this.player.mesh.position;
    // region portals (town only)
    if (this.currentArea.type === 'town' && this.world.regionPortals) {
      for (const key of REGION_ORDER) {
        const portal = this.world.regionPortals[key];
        if (!portal) continue;
        if (this._portalReady(portal) && dist2D(portal.x, portal.z, p.x, p.z) < 2.6) {
          if (!this.regionUnlocked(key)) {
            if (!portal._warned || performance.now() - portal._warned > 3000) {
              portal._warned = performance.now();
              this.hud.announce(`Sealed. Defeat the ${REGIONS[REGION_GATE_BOSS[key]].boss.name} first.`, '#b3202e');
            }
          } else if (!portal._entering) {
            portal._entering = true;
            this.audio.play('portal');
            const region = key;
            this.enterArea({ type: 'region', region });
            setTimeout(() => { if (this.world?.regionPortals?.[region]) this.world.regionPortals[region]._entering = false; }, 500);
            return; // world changed — stop checking old portals
          }
        }
      }
    }
    // cave & dungeon entrances scattered through the kingdom wilds
    if (this.state === 'overworld' && this.world.entrances) {
      for (const ent of this.world.entrances) {
        if (ent._entering || dist2D(ent.x, ent.z, p.x, p.z) > ent.radius) continue;
        ent._entering = true;
        this.audio.play('portal');
        const kid = this.currentRegion;
        if (ent.type === 'cave') {
          this.enterArea({ type: 'kingdomCave', kingdom: kid });
          setTimeout(() => { const e = this.world?.entrances?.find((x) => x.type === 'cave'); if (e) e._entering = false; }, 800);
        } else {
          this.enterArea({ type: 'kingdomDungeon', kingdom: kid });
          setTimeout(() => { const e = this.world?.entrances?.find((x) => x.type === 'dungeon'); if (e) e._entering = false; }, 800);
        }
        return;
      }
    }
    // class relic shrines — walking close reveals the relic's story
    if (this.state === 'overworld' && this.world.loreRelics && this.loreState) {
      for (const r of this.world.loreRelics) {
        if (this.loreState.relics[r.classId]) continue;
        if (dist2D(r.x, r.z, p.x, p.z) < 3.4) {
          this.loreState.relics[r.classId] = true;
          this.audio.play('holy');
          const cls = CLASSES[r.classId];
          this.hud.announce(`${r.relic.name}, relic of the ${cls ? cls.name : r.classId} — its story joins your journal (J).`, '#ffd24a');
          this.fx.burst({ x: r.x, y: r.y + 2, z: r.z, color: 0xffd24a, count: 24, speed: 6, life: 0.9 });
          this.fx.flash({ x: r.x, z: r.z, color: 0xffd24a, intensity: 20, distance: 10, life: 0.7 });
          this._autosave();
          return;
        }
      }
    }
    // legacy gateway portals inside kingdom villages
    if (this.state === 'overworld' && this.world.legacyPortals) {
      for (const lp of this.world.legacyPortals) {
        if (!this._portalReady(lp) || dist2D(lp.x, lp.z, p.x, p.z) > 2.4) continue;
        if (lp.key === 'rift') {
          if (!this.riftUnlocked()) {
            if (!lp._warned || performance.now() - lp._warned > 3000) {
              lp._warned = performance.now();
              this.hud.announce('Sealed. The Skarnweld guardian bars the Rift of Depths.', '#b3202e');
            }
          } else if (!lp._entering) {
            lp._entering = true;
            this.audio.play('portal');
            const seed = randomSeedString();
            this.enterArea({ type: 'dungeon', depth: 1, seed });
            setTimeout(() => { if (this.world?.legacyPortals) this.world.legacyPortals.find((l) => l.key === 'rift')._entering = false; }, 500);
          }
        } else {
          if (!this.regionUnlocked(lp.key)) {
            if (!lp._warned || performance.now() - lp._warned > 3000) {
              lp._warned = performance.now();
              this.hud.announce(`Sealed. Defeat the ${REGIONS[REGION_GATE_BOSS[lp.key]].boss.name} first.`, '#b3202e');
            }
          } else if (!lp._entering) {
            lp._entering = true;
            this.audio.play('portal');
            const region = lp.key;
            this.enterArea({ type: 'region', region });
            setTimeout(() => { const l = this.world?.legacyPortals?.find((x) => x.key === region); if (l) l._entering = false; }, 500);
            return;
          }
        }
      }
    }
    // portals
    for (const portal of this.world.portals) {
      const d = dist2D(portal.x, portal.z, p.x, p.z);
      if (this._portalReady(portal) && d < 2.2) {
        if (this.currentArea.type === 'cave') {
          // step back out of the cave to the mountain surface
          if (!portal._entering) {
            portal._entering = true;
            this.audio.play('portal');
            this.enterArea({ type: 'region', region: this.currentRegion });
            return;
          }
        } else if (this.currentArea.type === 'kingdomCave') {
          if (!portal._entering) {
            portal._entering = true;
            this.audio.play('portal');
            this.enterArea({ type: 'kingdom', kingdom: this.currentRegion });
            return;
          }
        } else if (this.currentArea.type === 'town') {
          const depth = portal.depth;
          if (!this.riftUnlocked()) {
            if (!portal._warned || performance.now() - portal._warned > 3000) {
              portal._warned = performance.now();
              this.hud.announce('Sealed. The Skarnweld guardian bars the Rift of Depths.', '#b3202e');
            }
          } else if (!portal._entering) {
            portal._entering = true;
            this.audio.play('portal');
            const seed = randomSeedString();
            this.enterArea({ type: 'dungeon', depth, seed });
            setTimeout(() => { if (this.world?.portals?.[0]) this.world.portals[0]._entering = false; }, 500);
          }
        } else if (this.currentArea.type === 'kingdomDungeon') {
          // dungeon exit returns to the kingdom's overworld
          if (!portal._entering) {
            portal._entering = true;
            this.audio.play('portal');
            this.enterArea({ type: 'kingdom', kingdom: this.currentRegion });
            return;
          }
        } else {
          // exit portal → town
          if (!portal._entering) {
            portal._entering = true;
            this.audio.play('portal');
            this.enterArea({ type: 'town' });
            return;
          }
        }
      }
    }
    // cave entrances (mountain region)
    if (this.world.caveEntrances) {
      for (const ce of this.world.caveEntrances) {
        if (dist2D(ce.x, ce.z, p.x, p.z) < ce.radius && !ce._entering) {
          ce._entering = true;
          this.audio.play('portal');
          const region = this.currentRegion, idx = ce.index;
          this.enterArea({ type: 'cave', region, caveIndex: idx });
          setTimeout(() => { this.world?.caveEntrances?.[idx] && (this.world.caveEntrances[idx]._entering = false); }, 800);
          return;
        }
      }
    }
    // forge refill
    const interactables = this.world.interactables || [];
    this._nearWaystone = false;
    for (const it of interactables) {
      if (it.action === 'forge' || it.kind === 'hearth') {
        if (dist2D(it.x, it.z, p.x, p.z) < it.radius) {
          const pl = this.player;
          if (pl.potions.health < pl.maxPotions.health || pl.potions.mana < pl.maxPotions.mana) {
            pl.potions = { ...pl.maxPotions };
            pl.potionCd = { health: 0, mana: 0 };
            this.audio.play('potion');
            this.hud.announce(it.action === 'forge' ? 'Flasks refilled at the Hearth Forge' : `Flasks refilled at the ${this.world.kingdom?.town.name || 'village'} hearth`, '#ffb37a');
          }
        }
      } else if (it.kind === 'waystone') {
        if (dist2D(it.x, it.z, p.x, p.z) < it.radius + 2) {
          this._nearWaystone = true;
          const kid = this.currentRegion;
          if (kid && !this.waystones.has(kid)) {
            this.waystones.add(kid);
            this.audio.play('portal');
            this.hud.announce(`Waystone attuned — press F to travel`, '#7ad9ff');
            this._autosave();
          }
        }
      } else if (it.kind === 'merchant' || it.kind === 'smith' || it.kind === 'healer') {
        // vendors open from the F key press (see _handleVendorInteract)
        if (dist2D(it.x, it.z, p.x, p.z) < it.radius) this._nearVendor = it;
        else if (this._nearVendor === it) this._nearVendor = null;
      } else if (it.kind === 'notice') {
        if (dist2D(it.x, it.z, p.x, p.z) < it.radius && !it._read) {
          it._read = true;
          setTimeout(() => { it._read = false; }, 2000);
          const k = KINGDOM_BY_ID[this.currentRegion];
        if (k) {
          this.hud.announce(`${k.name}: ${k.town.lore}`, '#cbbfe8');
          const bounty = this._bountyFor(k);
          if (bounty) {
            this._openFishingBounty(k, bounty);
          }
        }
        }
      } else if (it.kind === 'lorekeeper') {
        if (dist2D(it.x, it.z, p.x, p.z) < it.radius && !it._talking) {
          it._talking = true;
          setTimeout(() => { it._talking = false; }, 1200);
          this._consultLorekeeper(it.kingdom);
        }
      }
    }
  }

  // ---- fishing bounties ----
  // Lake kingdoms post a one-time bounty on the board: land the named species
  // anywhere in the kingdom (waters included) and it pays automatically.
  _rngFor(seed) {
    // tiny stable hash so each kingdom always offers the same bounty species
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return (h % 1000) / 1000;
  }

  _bountyFor(k) {
    const species = ALL_FISH.filter((f) => f.region.includes(k.name));
    if (!species.length) return null;
    const target = species[Math.floor(this._rngFor(k.id) * species.length) % species.length];
    return { speciesId: target.id, speciesName: target.name, reward: 60 + k.tier * 15 };
  }

  _openFishingBounty(k, bounty) {
    if (this.bountyClaimed[k.id]) {
      this.hud.announce(`The board still shows the ${bounty.speciesName} bounty — thank the guild for the ${bounty.reward}g already paid.`, '#8fb8d8');
      return;
    }
    this._pendingBounty = { kingdomId: k.id, speciesId: bounty.speciesId, reward: bounty.reward };
    this.hud.announce(`ANGLER'S BOUNTY — the ${k.town.name} guild pays ${bounty.reward}g for your first ${bounty.speciesName}. Land one and it is paid on the spot. (${this.fishingTotal || 0} fish in your Codex — press J.)`, '#4ab8e8');
  }

  // Called from the fishing resolve path: pays the local bounty if the fish
  // just landed is the one the guild was asking for.
  _checkFishingBounty(speciesId) {
    const b = this._pendingBounty;
    if (!b || this.bountyClaimed[b.kingdomId] || speciesId !== b.speciesId) return;
    const near = this.world.nearestWater && this.world.nearestWater(this.player.mesh.position.x, this.player.mesh.position.z);
    if (!near?.body || near.body.kingdomId !== b.kingdomId) return; // guild only pays for a local catch
    this.bountyClaimed[b.kingdomId] = true;
    this.player.gold += b.reward;
    this._pendingBounty = null;
    this.audio.play('gold');
    this.hud.announce(`Bounty complete! The ${b.reward}g clinks into your purse. Seek the board of another lake kingdom.`, '#ffd24a');
    this._autosave();
  }

  // Speaking with a Lorekeeper records the kingdom chronicle in the lore journal.
  _consultLorekeeper(kingdomId) {
    if (!kingdomId || !this.loreState) return;
    const chronicle = chronicleFor(kingdomId);
    const k = KINGDOM_BY_ID[kingdomId];
    if (!this.loreState.chronicles[kingdomId]) {
      this.loreState.chronicles[kingdomId] = true;
      this.audio.play('holy');
      this.hud.announce(`Chronicle discovered — ${k ? k.name : kingdomId}. Press J to read.`, '#b39aff');
      this._autosave();
    } else {
      this.audio.play('uiClick');
      this.hud.announce(`${k ? k.name : 'This land'}: ${chronicle.text || 'The pages are silent.'}`, '#c9b89a');
      this.hud.showJournal('regions');
    }
  }

  // ---- fishing ----
  // Track the nearest fishable water body; drives the F prompt and the cast.
  _updateFishingPrompt(dt) {
    if (this.hud.fishingActive || !this.world?.waterBodies?.length) { this._fishTarget = null; this.hud.setFishingPrompt(null); return; }
    const pp = this.player?.mesh.position;
    if (!pp) { this.hud.setFishingPrompt(null); return; }
    const { body, dist } = this.world.nearestWater(pp.x, pp.z);
    const near = body && dist < 6 ? body : null;
    this._fishTarget = near;
    this.hud.setFishingPrompt(near ? `🎣 ${near.name} — press F to fish` : null);
    this._fishNudges = this._fishNudges || {};
    if (near && !this._fishNudges[near.name]) {
      this._fishNudges[near.name] = true;
      this.hud.announce(`You found ${near.name} — the fish here bite gladly`, '#6ad9ff');
    }
  }

  _castFishingLine() {
    const body = this._fishTarget;
    if (!body || this.hud.fishingActive) return;
    this.audio.play('potion');
    this.fx.ring({ x: body.x + (this.player.mesh.position.x - body.x) * 0.6, z: body.z + (this.player.mesh.position.z - body.z) * 0.6, color: 0x6ad9ff, from: 0.2, to: 1.4, life: 0.5 });
    const luck = Math.min(0.6, this.player.level * 0.02);
    const bite = this.world.rollBite(body, luck);
    // brief anticipation beat before the strike window opens
    this.hud.announce('The line goes taut…', '#6ad9ff');
    this.hud.showFishingBite(bite.species, bite.windowSec, (res) => this._resolveFishing(res));
  }

  _resolveFishing({ caught, species, quality }) {
    this.fishingTotal = (this.fishingTotal || 0) + 1;
    if (!caught) {
      this.audio.play('uiClick');
      this.hud.announce(`It slipped away… ${species.name} mocks you from the deep`, '#9a8fae');
      return;
    }
    // perfect strikes and rare species pay more
    const bonus = quality > 0.85 ? 2 : 1;
    const gold = Math.max(1, Math.round(species.sell * bonus));
    this.player.gold += gold;
    this.achCounts.fishCaught = (this.achCounts.fishCaught || 0) + 1;
    if (species.rarity === 'legendary') this.achCounts.fishLegendary = (this.achCounts.fishLegendary || 0) + 1;
    this.fishingLog = this.fishingLog || {};
    this.fishingLog[species.id] = (this.fishingLog[species.id] || 0) + 1;
    this._checkFishingBounty(species.id);
    this.audio.play('potion');
    const hex = `#${species.color.toString(16).padStart(6, '0')}`;
    const tag = species.rarity !== 'common' ? ` (${species.rarity})` : '';
    if (quality > 0.85) {
      this.hud.announce(`PERFECT STRIKE! A ${species.name}${tag} — sold for ${gold}g`, hex);
    } else {
      this.hud.announce(`You caught a ${species.name}${tag} — ${species.blurb} (+${gold}g)`, hex);
    }
    this.fx.burst({ x: this.player.mesh.position.x, y: 1.2, z: this.player.mesh.position.z, color: species.color, count: 14, speed: 4, life: 0.5 });
    this._autosave();
  }

  // ---- village services ----
  // One panel for merchant / smith / healer; items differ per region.
  // Owned buffs/consumables are repurchasable (no permanent stock), but the
  // panel disables any buff currently active so effects never silently stack.
  _openVendor(it) {
    const pl = this.player;
    const k = KINGDOM_BY_ID[this.currentRegion] || this.world.kingdom;
    if (!k) return;
    const svc = REGION_SERVICES[k.id] || REGION_SERVICES.default;
    const title = it.kind === 'smith' ? svc.smith : it.kind === 'healer' ? svc.healer : svc.merchant;
    const subtitle = `${k.name} — ${title.name}`;
    let items;
    if (it.kind === 'merchant') {
      items = [
        { ...title.goods[0], key: title.goods[0].id },
        ...(title.goods[1] ? [{ ...title.goods[1], key: title.goods[1].id }] : []),
        { key: 'flaskBelt', name: 'Flask Belt Restock', desc: 'Refill every health & mana flask.', cost: 40 },
      ];
    } else if (it.kind === 'smith') {
      items = title.buffs.map((b) => ({ ...b, owned: !!pl.buffs[b.buff] }));
    } else {
      items = title.rites.map((r) => ({ ...r, owned: r.buff ? !!pl.buffs[r.buff] : false }));
    }
    this.hud.showVendorPanel({
      vendorName: title.name,
      subtitle,
      gold: pl.gold,
      items,
      onBuy: (item) => {
        if (pl.gold < item.cost) {
          this.hud.announce(`Not enough gold — ${item.name} costs ${item.cost}g`, '#c9b89a');
          this.audio.play('uiClick');
          return;
        }
        if (item.key === 'flaskBelt') {
          pl.gold -= 40;
          pl.potions = { ...pl.maxPotions };
          this.audio.play('potion');
          this.hud.announce('Flasks refilled', '#ffd24a');
        } else if (item.buff) {
          pl.gold -= item.cost;
          pl.buffs[item.buff] = { timeLeft: item.seconds };
          this.audio.play('holy');
          this.hud.announce(`${item.name} — ${item.desc}`, '#ffb37a');
        } else if (item.effect) {
          pl.gold -= item.cost;
          const e = item.effect;
          if (e.hpPct) pl.heal(pl.stats.hp * e.hpPct);
          if (e.manaPct) pl.restoreMana(pl.stats.mana * e.manaPct);
          this.audio.play('potion');
          this.hud.announce(`${item.name} — ${item.desc}`, '#9affd9');
        }
        this._autosave();
        this._openVendor(it); // refresh the panel (gold + owned flags)
      },
      onClose: () => {},
    });
  }

  // F at a waystone: open the fast-travel roster of attuned kingdoms.
  _openWaystoneTravel() {
    const entries = KINGDOMS.filter((k) => this.waystones.has(k.id)).map((k) => ({
      id: k.id, name: k.name, tier: k.tier, town: k.town.name, attuned: true,
    }));
    const current = this.currentRegion;
    this.hud.showWaystoneMenu(entries, current, (id) => {
      this.audio.play('portal');
      this.enterArea({ type: 'kingdom', kingdom: id });
    }, () => { /* closed */ });
  }

  // Full-continental map overlay (Tab) while walking the open world.
  _openKingdomMap() {
    let playerCell = null;
    if (this.state === 'overworld' && this.currentArea?.type === 'kingdom' && this.player) {
      const id = gameCellIdAt(this.player.mesh.position.x, this.player.mesh.position.z);
      const here = KINGDOM_BY_ID[id];
      if (here) playerCell = { row: here.row, col: here.col };
    }
    this.hud.showKingdomMap({
      kingdoms: KINGDOMS.map((k) => ({ id: k.id, name: k.name, town: k.town, tier: k.tier, row: k.row, col: k.col, biomes: k.biomes, guardian: k.guardian })),
      currentId: this.currentRegion,
      waystones: this.waystones,
      progress: this.regionProgress,
      playerCell,
    });
  }

  // Terrain samplers for a kingdom: its own cell plus 8-way neighbors, kept
  // for the session so borders stay continuous while walking between cells.
  _kingdomHeightFns(king) {
    const want = [king, ...kingdomNeighbors(king).map((id) => KINGDOM_BY_ID[id])];
    for (const k of want) {
      if (!this._kingdomCacheMap.has(k.id)) {
        const salt = king.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 97;
        this._kingdomCacheMap.set(k.id, makeGlobalTerrainFn(BIOMES[k.biomes[0]], BIOMES[k.biomes[1]], salt));
      }
    }
    return Object.fromEntries(want.map((k) => [k.id, this._kingdomCacheMap.get(k.id)]));
  }

  // Kingdom monsters belong to the kingdom's families AND the local biome's
  // families, so undead don't roam the dunes and beasts don't stalk the lava.
  _pickKingdomMob(kingdom, biomeIndex, rng) {
    const fams = new Set(BIOMES[kingdom.biomes[biomeIndex]].families);
    const pool = Object.entries(MOBS).filter(([, m]) => kingdom.families.includes(m.family) && fams.has(m.family));
    if (!pool.length) return Object.entries(MOBS)[0][0];
    return rng.pick(pool)[0];
  }

  _spawnBoss() {
    this.bossSpawned = true;
    const bossId = this.world.theme?.boss;
    if (!bossId) {
      // caves have no named theme boss — its shard miniboss (group 99) stands in
      if (this.world.bossPos && this.world.collide && !this.enemies.some((e) => e.alive && e.group === 99)) {
        this.enemies.push(new Enemy(this, this.world.spawnPlan?.find((s) => s.group === 99)?.mob || 'skarnShard', this.world.bossPos.x, this.world.bossPos.z, { depth: this.world.mobDepth || 3, boss: 'skarnShard', group: 99 }));
      }
      return;
    }
    const bossDepth = (this.state === 'region' || this.state === 'overworld') ? (this.world.mobDepth || 2) : this.areaDepth;
    const boss = new Enemy(this, null, this.world.bossPos.x, this.world.bossPos.z, { depth: bossDepth, boss: bossId });
    this.enemies.push(boss);
    this.bossEnemy = boss;
    this.audio.play('bossRoar');
    this.hud.announce(boss.def.name, '#ff5533');
    this.engine.shake(0.8, 0.6);
    this.fx.flash({ x: boss.mesh.position.x, z: boss.mesh.position.z, color: boss.def.glowColor, intensity: 80, distance: 30, life: 1 });
  }
}