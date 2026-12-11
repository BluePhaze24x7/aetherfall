import * as THREE from 'three';
import { buildEnemyModel } from './models.js';
import { buildCreatureModel } from './enemyModels2.js';
import { dist2D, angleTo, turnToward } from '../utils/math.js';

const newModelRng = (() => { let s = (Date.now() % 100000) + 7; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();

function creatureModelFor(def) {
  // Treants get a dedicated walking-tree rig; everything else uses the rich
  // procedural creature builders (old primitives remain as a safety net).
  const d = (def.name && def.name.includes('Treant')) ? { ...def, shape: 'treant', family: def.family || 'plant' } : def;
  try {
    return buildCreatureModel(d, newModelRng);
  } catch (e) {
    console.warn('[models] falling back for', def.name, e);
    return buildEnemyModel(def);
  }
}

// ---------- mob archetypes ----------
export const MOBS = {
  husk: {
    name: 'Hollow Husk', shape: 'husk', hp: 34, damage: 7, speed: 4.2, radius: 0.55,
    xp: 12, gold: [2, 6], attackRange: 1.6, attackCd: 1.4, behavior: 'melee',
    color: 0x4a4458, glowColor: 0x7a6aff, eyeColor: 0xb0a4ff,
    lore: 'Once travelers. Now echoes with hunger.',
  },
  stalker: {
    name: 'Dusk Stalker', shape: 'stalker', hp: 22, damage: 6, speed: 7.4, radius: 0.45,
    xp: 10, gold: [1, 5], attackRange: 1.5, attackCd: 1.0, behavior: 'melee',
    color: 0x1f2d26, glowColor: 0x39ff88, eyeColor: 0x39ff88,
  },
  witch: {
    name: 'Bog Hag', shape: 'witch', hp: 28, damage: 9, speed: 3.4, radius: 0.5,
    xp: 16, gold: [4, 10], attackRange: 13, attackCd: 2.4, behavior: 'caster',
    color: 0x3a2440, glowColor: 0xb44aff, eyeColor: 0xff5ad9,
    projectile: { speed: 14, color: 0xb44aff },
  },
  brute: {
    name: 'Rift Brute', shape: 'brute', hp: 95, damage: 16, speed: 3.1, radius: 0.8,
    xp: 30, gold: [8, 18], attackRange: 2.2, attackCd: 2.2, behavior: 'charger',
    color: 0x54301e, glowColor: 0xff7a2a, eyeColor: 0xff7a2a,
  },
  wisp: {
    name: 'Lost Wisp', shape: 'wisp', hp: 14, damage: 4, speed: 6.2, radius: 0.4,
    xp: 7, gold: [1, 3], attackRange: 1.3, attackCd: 1.1, behavior: 'melee',
    color: 0x7dff8a, glowColor: 0x7dff8a, eyeColor: 0xffffff,
  },
  // ---- overworld mobs (regions) ----
  treant: {
    name: 'Verdant Treant', shape: 'brute', hp: 62, damage: 12, speed: 2.9, radius: 0.85,
    xp: 26, gold: [5, 14], attackRange: 2.4, attackCd: 2.3, behavior: 'melee',
    color: 0x3a5a2a, glowColor: 0x8aff9a, eyeColor: 0xd2ffb0,
  },
  sprite: {
    name: 'Grove Sprite', shape: 'witch', hp: 26, damage: 9, speed: 5.0, radius: 0.45,
    xp: 20, gold: [3, 9], attackRange: 12, attackCd: 2.1, behavior: 'caster',
    color: 0x2a6a5a, glowColor: 0x5affd2, eyeColor: 0xbdfff0,
    projectile: { speed: 16, color: 0x5affd2 },
  },
  direwolf: {
    name: 'Direbark Wolf', shape: 'stalker', hp: 30, damage: 10, speed: 8.0, radius: 0.5,
    xp: 18, gold: [2, 8], attackRange: 1.6, attackCd: 0.9, behavior: 'charger',
    color: 0x4a3a26, glowColor: 0xffc46a, eyeColor: 0xffaa33,
  },
  leech: {
    name: 'Mirefen Leech Swarm', shape: 'wisp', hp: 20, damage: 8, speed: 6.8, radius: 0.42,
    xp: 15, gold: [1, 6], attackRange: 1.4, attackCd: 1.0, behavior: 'melee',
    color: 0x4a5a2a, glowColor: 0xb4ff4a, eyeColor: 0xd2ff8a,
  },
  boggart: {
    name: 'Bog Boggart', shape: 'witch', hp: 42, damage: 12, speed: 3.8, radius: 0.55,
    xp: 28, gold: [6, 14], attackRange: 11, attackCd: 2.2, behavior: 'caster',
    color: 0x3a4a22, glowColor: 0x9aff4a, eyeColor: 0xe0ff8a,
    projectile: { speed: 13, color: 0x9aff4a },
  },
  mudfiend: {
    name: 'Mirefen Mudfiend', shape: 'brute', hp: 110, damage: 17, speed: 2.8, radius: 0.95,
    xp: 40, gold: [10, 22], attackRange: 2.4, attackCd: 2.4, behavior: 'charger',
    color: 0x4a4430, glowColor: 0xc9a84a, eyeColor: 0xffd24a,
  },
  yaoccho: {
    name: 'Fen Stone-Troll', shape: 'brute', hp: 140, damage: 20, speed: 2.6, radius: 1.0,
    xp: 46, gold: [12, 26], attackRange: 2.6, attackCd: 2.6, behavior: 'melee',
    color: 0x5a6a52, glowColor: 0x8affc9, eyeColor: 0xbdffe0,
  },
  frostfang: {
    name: 'Frostfang Yeti Whelp', shape: 'stalker', hp: 44, damage: 13, speed: 7.6, radius: 0.55,
    xp: 30, gold: [5, 12], attackRange: 1.7, attackCd: 1.1, behavior: 'melee',
    color: 0x7a8aa8, glowColor: 0x9ad4ff, eyeColor: 0xe0f2ff,
  },
  stormcaller: {
    name: 'Peak Stormcaller', shape: 'witch', hp: 40, damage: 15, speed: 3.6, radius: 0.5,
    xp: 34, gold: [7, 16], attackRange: 14, attackCd: 2.0, behavior: 'caster',
    color: 0x4a4a7a, glowColor: 0xcfb6ff, eyeColor: 0xe8dcff,
    projectile: { speed: 18, color: 0xcfb6ff },
  },
  skarn: {
    name: 'Skarn Golem', shape: 'brute', hp: 160, damage: 22, speed: 2.5, radius: 1.05,
    xp: 52, gold: [14, 30], attackRange: 2.8, attackCd: 2.7, behavior: 'melee',
    color: 0x6a5a4a, glowColor: 0xff9a4a, eyeColor: 0xffc46a,
  },

  // ---- overworld families (worldmap.js spawn tables) ----
  // undead
  ghoul: { name: 'Fen Ghoul', family: 'undead', shape: 'husk', hp: 48, damage: 11, speed: 5.2, radius: 0.5, xp: 16, gold: [2, 8], attackRange: 1.5, attackCd: 1.2, behavior: 'melee', color: 0x4a4a3c, glowColor: 0x9ae84a, eyeColor: 0xd2ff8a },
  revenant: { name: 'Barrow Revenant', family: 'undead', shape: 'brute', hp: 130, damage: 18, speed: 2.7, radius: 0.9, xp: 44, gold: [10, 24], attackRange: 2.2, attackCd: 2.5, behavior: 'melee', color: 0x3c4250, glowColor: 0x8ab4ff, eyeColor: 0xcfe4ff },
  // beasts
  direbore: { name: 'Direbore', family: 'beast', shape: 'brute', hp: 90, damage: 15, speed: 3.2, radius: 0.85, xp: 32, gold: [6, 16], attackRange: 2.2, attackCd: 2.2, behavior: 'charger', color: 0x4a3a2a, glowColor: 0xff8a4a, eyeColor: 0xffaa55 },
  frostmane: { name: 'Frostmane Alpha', family: 'beast', shape: 'stalker', hp: 55, damage: 14, speed: 7.8, radius: 0.55, xp: 30, gold: [5, 14], attackRange: 1.7, attackCd: 1.0, behavior: 'charger', color: 0x8a9aa8, glowColor: 0x9ad4ff, eyeColor: 0xe0f2ff },
  // insects
  webmaw: { name: 'Web-Maw Matriarch', family: 'insect', shape: 'witch', hp: 60, damage: 13, speed: 3.6, radius: 0.6, xp: 34, gold: [7, 16], attackRange: 9, attackCd: 2.2, behavior: 'caster', color: 0x3a3226, glowColor: 0xd9e8b4, eyeColor: 0xf0ffc8, projectile: { speed: 13, color: 0x9ad45a } },
  swarmlet: { name: 'Glimmer Swarm', family: 'insect', shape: 'wisp', hp: 18, damage: 7, speed: 7.0, radius: 0.4, xp: 12, gold: [1, 5], attackRange: 1.3, attackCd: 0.9, behavior: 'melee', color: 0x5a8a4a, glowColor: 0xffd24a, eyeColor: 0xfff0b4 },
  // reptiles
  scalesnapper: { name: 'Scalesnapper', family: 'reptile', shape: 'stalker', hp: 65, damage: 15, speed: 4.8, radius: 0.6, xp: 28, gold: [5, 13], attackRange: 1.9, attackCd: 1.4, behavior: 'melee', color: 0x4a5a34, glowColor: 0xffd24a, eyeColor: 0xffe8a8 },
  duneserpent: { name: 'Dune Serpent', family: 'reptile', shape: 'stalker', hp: 46, damage: 13, speed: 8.2, radius: 0.5, xp: 26, gold: [4, 12], attackRange: 1.6, attackCd: 1.0, behavior: 'charger', color: 0xb08a5a, glowColor: 0xffc46a, eyeColor: 0xffe0a0 },
  // elementals
  emberling: { name: 'Emberling', family: 'elemental', shape: 'wisp', hp: 24, damage: 10, speed: 6.4, radius: 0.42, xp: 18, gold: [3, 9], attackRange: 12, attackCd: 1.8, behavior: 'caster', color: 0x6a2a1a, glowColor: 0xff6a2a, eyeColor: 0xffd0a0, projectile: { speed: 15, color: 0xff6a2a } },
  stormling: { name: 'Stormling', family: 'elemental', shape: 'wisp', hp: 28, damage: 11, speed: 6.8, radius: 0.44, xp: 20, gold: [3, 10], attackRange: 13, attackCd: 1.7, behavior: 'caster', color: 0x3a3a6a, glowColor: 0xcfb6ff, eyeColor: 0xe8dcff, projectile: { speed: 19, color: 0xcfb6ff } },
  // constructs
  shardling: { name: 'Crystal Shardling', family: 'construct', shape: 'brute', hp: 105, damage: 16, speed: 2.6, radius: 0.9, xp: 40, gold: [10, 22], attackRange: 2.0, attackCd: 2.4, behavior: 'melee', color: 0x5a5a8a, glowColor: 0x7ab8ff, eyeColor: 0xcfe4ff },
  // humanoids
  marauder: { name: 'Dune Marauder', family: 'humanoid', shape: 'stalker', hp: 40, damage: 12, speed: 6.4, radius: 0.48, xp: 22, gold: [5, 13], attackRange: 1.5, attackCd: 1.1, behavior: 'melee', color: 0x8a6a4a, glowColor: 0xffc46a, eyeColor: 0xffe0b4 },
  cultist: { name: 'Ash Cultist', family: 'humanoid', shape: 'witch', hp: 36, damage: 14, speed: 3.8, radius: 0.5, xp: 26, gold: [6, 15], attackRange: 12, attackCd: 2.2, behavior: 'caster', color: 0x4a3434, glowColor: 0xff7a4a, eyeColor: 0xffb48a, projectile: { speed: 14, color: 0xff7a4a } },
  // giants
  frostJotunn: { name: 'Frost Jotunn', family: 'giant', shape: 'brute', hp: 220, damage: 26, speed: 2.4, radius: 1.2, xp: 70, gold: [18, 40], attackRange: 3.0, attackCd: 2.8, behavior: 'melee', color: 0x6a7a8a, glowColor: 0x9ad4ff, eyeColor: 0xe0f2ff },
  // aquatics
  murklurker: { name: 'Murklurker', family: 'aquatic', shape: 'stalker', hp: 50, damage: 12, speed: 5.6, radius: 0.52, xp: 24, gold: [4, 11], attackRange: 1.6, attackCd: 1.2, behavior: 'melee', color: 0x2a4a4a, glowColor: 0x4affd2, eyeColor: 0xb4fff0 },
  // plant
  thornling: { name: 'Thornling', family: 'plant', shape: 'wisp', hp: 22, damage: 9, speed: 5.8, radius: 0.42, xp: 14, gold: [2, 7], attackRange: 1.4, attackCd: 1.1, behavior: 'melee', color: 0x3a5a2a, glowColor: 0x8aff5a, eyeColor: 0xd2ffa8 },
  // fae
  gloamingFae: { name: 'Gloaming Fae', family: 'fae', shape: 'witch', hp: 30, damage: 11, speed: 5.4, radius: 0.46, xp: 24, gold: [5, 13], attackRange: 11, attackCd: 2.0, behavior: 'caster', color: 0x4a3a6a, glowColor: 0xd98aff, eyeColor: 0xf0cfff, projectile: { speed: 16, color: 0xd98aff } },
};

export const ELITE_MODS = [
  { id: 'fast', name: 'Swift', color: 0xffd24a, mult: { speed: 1.5 }, bonus: {} },
  { id: 'warded', name: 'Warded', color: 0x4aa8ff, mult: { hp: 2.2 }, bonus: {} },
  { id: 'fire', name: 'Ember-touched', color: 0xff6a2a, mult: { damage: 1.3 }, bonus: { aura: 'fire' } },
  { id: 'frost', name: 'Rime-bound', color: 0x66d9ff, mult: {}, bonus: { onHitSlow: true } },
  { id: 'vengeful', name: 'Vengeful', color: 0xd94aff, mult: { hp: 1.4, damage: 1.2 }, bonus: { explodeOnDeath: true } },
  { id: 'mirror', name: 'Mirror Image', color: 0xc8c8ff, mult: { speed: 1.2, hp: 1.3 }, bonus: {} },
];

export const BOSSES = {
  moloch: {
    id: 'moloch', name: 'Moloch, the Ashen Tyrant', shape: 'boss', boss: true,
    hp: 1500, damage: 22, speed: 3.6, radius: 1.6, xp: 600, gold: [150, 300],
    attackRange: 3.2, attackCd: 2.6, behavior: 'boss',
    color: 0x3a1410, glowColor: 0xff4400, eyeColor: 0xffaa00, bossScale: 1.5,
  },
  morrigan: {
    id: 'morrigan', name: 'Morrigan, Queen of Static', shape: 'witch', boss: true,
    hp: 1200, damage: 18, speed: 4.2, radius: 1.2, xp: 520, gold: [120, 260],
    attackRange: 16, attackCd: 1.9, behavior: 'bossCaster',
    color: 0x241a4a, glowColor: 0xa87bff, eyeColor: 0xe0c8ff,
  },
  thornwood: {
    id: 'thornwood', name: 'Thornwood, the Hollow Grove', shape: 'brute', boss: true,
    hp: 1700, damage: 20, speed: 3.0, radius: 1.7, xp: 650, gold: [160, 320],
    attackRange: 3.0, attackCd: 2.4, behavior: 'bossCharger',
    color: 0x1e3a22, glowColor: 0x7dff8a, eyeColor: 0xd2ffdd, bossScale: 1.6,
  },
};
export const BOSSES_BY_DEPTH = ['moloch', 'morrigan', 'thornwood'];

// Overworld region guardians.
const REGION_BOSSES = {
  treantKing: {
    id: 'treantKing', name: 'Rootbound Elder, Heart of the Wilds', shape: 'brute', boss: true,
    hp: 1300, damage: 19, speed: 3.0, radius: 1.8, xp: 550, gold: [130, 280],
    attackRange: 3.2, attackCd: 2.4, behavior: 'bossCharger',
    color: 0x2a4a22, glowColor: 0x7dff8a, eyeColor: 0xd2ffb0, bossScale: 1.7,
  },
  mireMother: {
    id: 'mireMother', name: 'Grahanna, Mother of the Mire', shape: 'witch', boss: true,
    hp: 1150, damage: 17, speed: 4.0, radius: 1.3, xp: 500, gold: [110, 250],
    attackRange: 15, attackCd: 1.9, behavior: 'bossCaster',
    color: 0x3a4a20, glowColor: 0xb4ff4a, eyeColor: 0xe0ff8a, bossScale: 1.35,
  },
  skarnWeld: {
    id: 'skarnWeld', name: 'Kazgor the Sky-Shatterer', shape: 'boss', boss: true,
    hp: 1800, damage: 24, speed: 3.4, radius: 1.7, xp: 700, gold: [170, 340],
    attackRange: 3.4, attackCd: 2.5, behavior: 'boss',
    color: 0x4a3a2a, glowColor: 0xff9a4a, eyeColor: 0xffd24a, bossScale: 1.6,
  },
  skarnShard: {
    id: 'skarnShard', name: 'Skarnshard, Keeper of the Deep', shape: 'boss', boss: true,
    hp: 900, damage: 20, speed: 3.2, radius: 1.3, xp: 420, gold: [90, 200],
    attackRange: 3.0, attackCd: 2.4, behavior: 'bossCharger',
    color: 0x3a3a4a, glowColor: 0x7ab8ff, eyeColor: 0xcfe4ff, bossScale: 1.3,
  },

  // ---- kingdom guardians (worldmap.js); scaled by mobDepth at spawn ----
  hoarfrost: { id: 'hoarfrost', name: 'Jotunn King Hrivan', shape: 'boss', boss: true, hp: 1500, damage: 24, speed: 3.2, radius: 1.7, xp: 620, gold: [140, 300], attackRange: 3.2, attackCd: 2.5, behavior: 'boss', color: 0x4a5a6e, glowColor: 0x9ad4ff, eyeColor: 0xe0f2ff, bossScale: 1.7 },
  widowQueen: { id: 'widowQueen', name: 'The Widow Queen', shape: 'witch', boss: true, hp: 1250, damage: 19, speed: 4.2, radius: 1.2, xp: 560, gold: [120, 270], attackRange: 15, attackCd: 1.9, behavior: 'bossCaster', color: 0x2a3a26, glowColor: 0x8aff5a, eyeColor: 0xd2ffa8, bossScale: 1.35 },
  tideMother: { id: 'tideMother', name: 'Morveth the Deepbride', shape: 'witch', boss: true, hp: 1300, damage: 20, speed: 4.0, radius: 1.25, xp: 570, gold: [120, 270], attackRange: 14, attackCd: 2.0, behavior: 'bossCaster', color: 0x2a4a4a, glowColor: 0x4affd2, eyeColor: 0xb4fff0, bossScale: 1.35 },
  magmaworm: { id: 'magmaworm', name: 'Pyrrhax the Magmaworm', shape: 'boss', boss: true, hp: 1900, damage: 26, speed: 3.5, radius: 1.8, xp: 720, gold: [170, 360], attackRange: 3.4, attackCd: 2.5, behavior: 'bossCharger', color: 0x5a2418, glowColor: 0xff5a2a, eyeColor: 0xffd0a0, bossScale: 1.8 },
  prismLord: { id: 'prismLord', name: 'The Prism Sovereign', shape: 'witch', boss: true, hp: 1450, damage: 22, speed: 4.0, radius: 1.3, xp: 650, gold: [150, 320], attackRange: 16, attackCd: 1.8, behavior: 'bossCaster', color: 0x4a4a8a, glowColor: 0x7ab8ff, eyeColor: 0xcfe4ff, bossScale: 1.4 },
  rootElder: { id: 'rootElder', name: 'Rootbound Elder', shape: 'brute', boss: true, hp: 1400, damage: 21, speed: 3.0, radius: 1.8, xp: 600, gold: [130, 290], attackRange: 3.2, attackCd: 2.4, behavior: 'bossCharger', color: 0x2a4a22, glowColor: 0x7dff8a, eyeColor: 0xd2ffb0, bossScale: 1.7 },
  krakenSpawn: { id: 'krakenSpawn', name: 'Skarrn the Tide-Fury', shape: 'brute', boss: true, hp: 1600, damage: 24, speed: 3.2, radius: 1.7, xp: 660, gold: [150, 320], attackRange: 3.0, attackCd: 2.3, behavior: 'bossCharger', color: 0x26424a, glowColor: 0x4affd2, eyeColor: 0xb4fff0, bossScale: 1.6 },
  cinderMatriarch: { id: 'cinderMatriarch', name: 'Vashtka, Cinder Matriarch', shape: 'witch', boss: true, hp: 1500, damage: 24, speed: 4.0, radius: 1.3, xp: 680, gold: [150, 330], attackRange: 15, attackCd: 1.9, behavior: 'bossCaster', color: 0x5a2a1a, glowColor: 0xff6a2a, eyeColor: 0xffd0a0, bossScale: 1.4 },
  duneKing: { id: 'duneKing', name: 'The Sandfang Pharaoh', shape: 'boss', boss: true, hp: 1650, damage: 23, speed: 3.3, radius: 1.6, xp: 640, gold: [150, 320], attackRange: 3.1, attackCd: 2.4, behavior: 'boss', color: 0x8a6a3a, glowColor: 0xffd24a, eyeColor: 0xfff0b4, bossScale: 1.6 },
  stoneThane: { id: 'stoneThane', name: 'Thane Borug of Teeth', shape: 'boss', boss: true, hp: 1950, damage: 26, speed: 3.0, radius: 1.8, xp: 730, gold: [170, 360], attackRange: 3.3, attackCd: 2.6, behavior: 'bossCharger', color: 0x5a5a64, glowColor: 0x9ad4ff, eyeColor: 0xe0f2ff, bossScale: 1.7 },
  hoarStag: { id: 'hoarStag', name: 'The Hoar-Stag', shape: 'brute', boss: true, hp: 1450, damage: 22, speed: 3.6, radius: 1.5, xp: 620, gold: [140, 300], attackRange: 3.0, attackCd: 2.2, behavior: 'bossCharger', color: 0x8a9aa8, glowColor: 0x9ad4ff, eyeColor: 0xe0f2ff, bossScale: 1.9 },
  paleSovereign: { id: 'paleSovereign', name: 'The Pale Sovereign', shape: 'witch', boss: true, hp: 1550, damage: 23, speed: 3.8, radius: 1.3, xp: 660, gold: [150, 320], attackRange: 15, attackCd: 2.0, behavior: 'bossCaster', color: 0x3c4250, glowColor: 0x8ab4ff, eyeColor: 0xcfe4ff, bossScale: 1.4 },
  ashenCaliph: { id: 'ashenCaliph', name: 'The Ashen Caliph', shape: 'witch', boss: true, hp: 1600, damage: 25, speed: 4.0, radius: 1.3, xp: 700, gold: [160, 340], attackRange: 16, attackCd: 1.8, behavior: 'bossCaster', color: 0x8a6a4a, glowColor: 0xffd24a, eyeColor: 0xfff0b4, bossScale: 1.45 },
  quetzalKing: { id: 'quetzalKing', name: 'The Quetzal Sovereign', shape: 'witch', boss: true, hp: 1500, damage: 23, speed: 4.4, radius: 1.25, xp: 660, gold: [150, 320], attackRange: 14, attackCd: 1.9, behavior: 'bossCaster', color: 0x3a6a4a, glowColor: 0x5aff9a, eyeColor: 0xbdffd9, bossScale: 1.4 },
  drownedChoir: { id: 'drownedChoir', name: 'The Drowned Choir', shape: 'witch', boss: true, hp: 1550, damage: 24, speed: 3.9, radius: 1.3, xp: 680, gold: [150, 330], attackRange: 15, attackCd: 1.9, behavior: 'bossCaster', color: 0x2e3428, glowColor: 0x9ae84a, eyeColor: 0xd2ff8a, bossScale: 1.45 },
  queenOfBoughs: { id: 'queenOfBoughs', name: 'Queen of a Thousand Boughs', shape: 'witch', boss: true, hp: 1600, damage: 24, speed: 4.0, radius: 1.3, xp: 690, gold: [155, 330], attackRange: 15, attackCd: 1.9, behavior: 'bossCaster', color: 0x2a5230, glowColor: 0x7dff8a, eyeColor: 0xd2ffb0, bossScale: 1.45 },
  glassIdol: { id: 'glassIdol', name: 'The Golden Idol', shape: 'boss', boss: true, hp: 1850, damage: 25, speed: 3.4, radius: 1.7, xp: 740, gold: [180, 380], attackRange: 3.2, attackCd: 2.4, behavior: 'boss', color: 0x9a7a3a, glowColor: 0xffd24a, eyeColor: 0xfff0b4, bossScale: 1.65 },
  thunderMonarch: { id: 'thunderMonarch', name: 'Volkanur the Thunder Monarch', shape: 'boss', boss: true, hp: 2100, damage: 28, speed: 3.5, radius: 1.8, xp: 820, gold: [200, 420], attackRange: 3.4, attackCd: 2.5, behavior: 'boss', color: 0x3a3a6a, glowColor: 0xcfb6ff, eyeColor: 0xe8dcff, bossScale: 1.75 },
  prismDevourer: { id: 'prismDevourer', name: 'The Prismatic Devourer', shape: 'boss', boss: true, hp: 2200, damage: 28, speed: 3.4, radius: 1.8, xp: 850, gold: [210, 440], attackRange: 3.4, attackCd: 2.5, behavior: 'bossCharger', color: 0x4a4a8a, glowColor: 0xd98aff, eyeColor: 0xf0cfff, bossScale: 1.8 },
  nightmareSylph: { id: 'nightmareSylph', name: 'Nightmaress', shape: 'witch', boss: true, hp: 1900, damage: 27, speed: 4.2, radius: 1.3, xp: 800, gold: [190, 400], attackRange: 16, attackCd: 1.8, behavior: 'bossCaster', color: 0x241a34, glowColor: 0x8a2be2, eyeColor: 0xd2b4ff, bossScale: 1.5 },
};
Object.assign(BOSSES, REGION_BOSSES);

let uidCounter = 0;

export class Enemy {
  constructor(game, mobId, x, z, { depth = 1, elite = false, boss = null, group = -1 } = {}) {
    this.game = game;
    this.uid = ++uidCounter;
    this.def = boss ? BOSSES[boss] : MOBS[mobId];
    this.isBoss = !!boss;
    this.eliteMod = elite ? ELITE_MODS[Math.floor(Math.random() * ELITE_MODS.length)] : null;
    this.elite = this.eliteMod;

    // scale with depth
    const scale = 1 + (depth - 1) * 0.45;
    const m = this.elite ? (this.elite.mult || {}) : {};
    this.maxHp = Math.round(this.def.hp * scale * (this.isBoss ? 1 + (depth - 1) * 0.6 : 1) * (m.hp || 1));
    this.hp = this.maxHp;
    this.damage = Math.round(this.def.damage * scale * (m.damage || 1));
    this.speed = this.def.speed * (m.speed || 1);
    // regions pass depth values > 4; temper scaling a bit for overworld mobs
    const xpScale = depth > 4 ? 1 + (depth - 1) * 0.22 : 1 + (depth - 1) * 0.3;
    this.xpValue = Math.round(this.def.xp * (this.elite ? 3 : 1) * xpScale);
    this.goldValue = this.def.gold;

    this.alive = true;
    this.group = group;
    this.attackCd = 0;
    this.state = 'idle';
    this.spawnX = x; this.spawnZ = z;
    this.wanderT = 0;
    this.wanderDir = 0;
    this.charge = null;          // {dx,dz,t} for chargers/boss
    this.stagger = 0;            // hit flash timer
    this.rng = () => Math.random();

    this.mesh = creatureModelFor(this.def);
    this.rig = this.def.shape;
    this.mesh.position.set(x, game.world?.heightAt ? game.world.heightAt(x, z) : 0, z);
    this.facing = Math.random() * Math.PI * 2;
    this.animT = Math.random() * 10;

    if (this.elite) this._applyEliteVisual();
    if (this.isBoss) this._applyBossAura();

    // a faint personal glow so creatures read against dark caves
    const gl = new THREE.PointLight(this.def.glowColor || this.def.color, 1.6, 7, 2);
    gl.position.y = 1.1;
    this.mesh.add(gl);

    game.scene.add(this.mesh);
  }

  _applyEliteVisual() {
    const mod = this.eliteMod;
    if (!mod) return;
    // pulsing aura ring
    const ringMat = new THREE.MeshBasicMaterial({ color: mod.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(this.def.radius + 0.2, this.def.radius + 0.45, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    this.mesh.add(ring);
    this.eliteRing = ring;
    // subtle tint: recolor designed glow bits, gently wash the rest
    const mc = new THREE.Color(mod.color);
    this.mesh.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.emissive) return;
      o.material = o.material.clone();
      if (o.material.emissiveIntensity > 0.2) o.material.emissive.copy(mc);
      else { o.material.emissive.lerp(mc, 0.3); o.material.emissiveIntensity = 0.28; }
    });
  }

  _applyBossAura() {
    const auraMat = new THREE.MeshBasicMaterial({ color: this.def.glowColor, transparent: true, opacity: 0.16, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const aura = new THREE.Mesh(new THREE.CircleGeometry(this.def.radius * 2.4, 32), auraMat);
    aura.rotation.x = -Math.PI / 2; aura.position.y = 0.05;
    this.mesh.add(aura);
    const light = new THREE.PointLight(this.def.glowColor, 25, 16, 2);
    light.position.y = 4;
    this.mesh.add(light);
  }

  get position() { return this.mesh.position; }
  get radius() { return this.def.radius; }

  takeDamage(amount, source) {
    if (!this.alive) return false;
    this.hp -= amount;
    this.stagger = 0.15;
    // Aggro on hit, even if out of natural aggro range.
    this.state = 'chase';
    if (this.hp <= 0) { this.die(source); return true; }
    return false;
  }

  die(source) {
    this.alive = false;
    this.game.onEnemyKilled(this);
  }

  update(dt, player) {
    if (!this.alive) return;
    this.animT += dt;
    this.dt = dt;
    const pos = this.mesh.position;
    const now = performance.now() / 1000;

    // crowd control: freeze fully stops, root stops movement but allows attacks
    const frozen = (this.freezeUntil || 0) > now;
    const rooted = (this.rootUntil || 0) > now;
    const chilled = (this.chillUntil || 0) > now;
    if (frozen) {
      if (!this.frozenMesh) this._applyFrozenTint(true);
      return;
    }
    if (this.frozenMesh) this._applyFrozenTint(false);
    this.attackCd = Math.max(0, this.attackCd - (frozen ? 0 : dt));
    this.stagger = Math.max(0, this.stagger - dt);
    const slowMul = chilled ? 0.55 : 1;
    const canMove = !rooted;
    const d = dist2D(pos.x, pos.z, player.mesh.position.x, player.mesh.position.z);

    // elite/aura animations
    if (this.eliteRing) this.eliteRing.rotation.z += dt * 1.5;
    if (this.mesh.userData.halo) {
      const s = 1 + Math.sin(this.animT * 5) * 0.15;
      this.mesh.userData.halo.scale.setScalar(s);
    }
    if (this.mesh.userData.crown) this.mesh.userData.crown.rotation.y += dt * 0.8;
    if (this.mesh.userData.orb) this.mesh.userData.orb.position.y = 1.2 + Math.sin(this.animT * 3) * 0.1;

    // rich-rig gait: limbs swing based on how fast we're actually moving
    const spd = this.vel2D ? Math.hypot(this.vel2D.x, this.vel2D.z) : (this.moving ? this.def.speed : 0);
    const u = this.mesh.userData;
    if (u.lLeg || (u.legs && u.isSpider) || u.motes || u.drops) {
      const speed01 = Math.min(1, spd / Math.max(this.def.speed, 1));
      const t = this.animT;
      if (u.isSpider && u.legs) {
        for (const L of u.legs) L.rotation.y = Math.sin(t * 11 + L.userData.phase) * 0.3 * (0.25 + speed01);
        u.torso.position.y = (this.def.radius > 0.5 ? 0.41 : 0.34) * (u.torsoScale || 1) + Math.sin(t * 11) * 0.015;
      } else if (u.lLeg) {
        const amp = 0.5 * speed01;
        const sw = Math.sin(t * 8.5) * amp;
        u.lLeg.rotation.x = sw;
        u.rLeg.rotation.x = -sw;
        if (u.lLeg.userData.knee) u.lLeg.userData.knee.rotation.x = Math.max(0, -sw) * 0.7;
        if (u.rLeg.userData.knee) u.rLeg.userData.knee.rotation.x = Math.max(0, sw) * 0.7;
        if (u.lArm && u.rArm) { u.lArm.rotation.x = -sw * 0.6; u.rArm.rotation.x = sw * 0.45; }
        if (u.tail) u.tail.rotation.y = Math.sin(t * 6) * 0.45 * (0.35 + speed01);
        if (u.head) u.head.rotation.x = Math.sin(t * 8.5) * 0.05 * speed01;
      } else {
        if (u.motes) u.motes.rotation.y += dt * 2.2;
        if (u.drops) u.drops.rotation.y += dt * 0.8;
      }
    }

    // AI behavior
    const engageRange = this.isBoss ? 60 : 22;   // aggro radius
    const leashRange = this.isBoss ? 40 : 34;    // how far from spawn it will chase
    const dSpawn = dist2D(pos.x, pos.z, this.spawnX, this.spawnZ);

    if (player.dead) { this.state = 'idle'; }
    else if (d < engageRange || this.state === 'chase') this.state = 'chase';

    if (canMove) {
      switch (this.def.behavior) {
        case 'melee': this._meleeAI(dt, player, d, pos, slowMul); break;
        case 'caster': this._casterAI(dt, player, d, pos, dSpawn, leashRange, slowMul); break;
        case 'charger': this._chargerAI(dt, player, d, pos, slowMul); break;
        case 'boss': this._bossAI(dt, player, d, pos, slowMul); break;
        case 'bossCaster': this._bossCasterAI(dt, player, d, pos, slowMul); break;
        case 'bossCharger': this._bossChargerAI(dt, player, d, pos, slowMul); break;
        default: break;
      }
    }

    // world collision
    if (this.game.world.collide) this.game.world.collide(pos, this.def.radius * 0.8);

    // face & simple gait
    this.mesh.rotation.y = turnToward(this.mesh.rotation.y, this.facing, 8 * dt);
    const moving = this.state === 'chase';
    const bob = moving ? Math.abs(Math.sin(this.animT * this.speed * 1.7)) * 0.08 : 0;
    const breathe = Math.sin(this.animT * 2) * 0.02;
    if (!this.isBoss) {
      const g = this.game.world;
      pos.y = (g && g.heightAt ? g.heightAt(pos.x, pos.z) : 0) + bob + breathe;
    }

    // fire-aura elite: trail embers
    if (this.elite && this.elite.bonus.aura === 'fire' && Math.random() < dt * 8) {
      this.game.fx.trail(pos.x, 1, pos.z, 0xff6a2a, 1, 0.4, 0.5);
    }
  }

  _meleeAI(dt, player, d, pos, mul = 1) {
    if (this.state === 'chase') {
      if (d > this.def.attackRange) {
        this._moveToward(pos, player.mesh.position, this.speed, mul);
        this.facing = angleTo(pos.x, pos.z, player.mesh.position.x, player.mesh.position.z);
      } else {
        this.facing = angleTo(pos.x, pos.z, player.mesh.position.x, player.mesh.position.z);
        if (this.attackCd <= 0) {
          this.attackCd = this.def.attackCd;
          this._attack(player);
        }
      }
    } else {
      this._wander(dt, pos);
    }
  }

  _casterAI(dt, player, d, pos, dSpawn, leashRange, mul = 1) {
    const preferred = 9;
    if (this.state === 'chase' && dSpawn < leashRange) {
      if (d > preferred + 2) this._moveToward(pos, player.mesh.position, this.speed, mul);
      else if (d < preferred - 3) this._moveAway(pos, player.mesh.position, this.speed * 0.8, mul);
      this.facing = angleTo(pos.x, pos.z, player.mesh.position.x, player.mesh.position.z);
      if (this.attackCd <= 0 && d < this.def.attackRange) {
        this.attackCd = this.def.attackCd;
        this._castAt(player);
      }
    } else {
      this._wander(dt, pos);
    }
  }

  _chargerAI(dt, player, d, pos, mul = 1) {
    if (this.charge) {
      this.charge.t -= dt;
      pos.x += this.charge.dx * 14 * dt;
      pos.z += this.charge.dz * 14 * dt;
      // impact
      if (dist2D(pos.x, pos.z, player.mesh.position.x, player.mesh.position.z) < this.def.radius + 0.8) {
        player.damage(this.damage * 1.3, this);
        this.game.fx.burst({ x: pos.x, y: 1, z: pos.z, color: 0xff7a2a, count: 16, speed: 6, life: 0.4 });
        this.game.engine.shake(0.5, 0.25);
        this.game.audio.play('explosion');
        this.charge = null;
        this.attackCd = this.def.attackCd;
      }
      if (this.charge && this.charge.t <= 0) this.charge = null;
      return;
    }
    if (this.state === 'chase') {
      this.facing = angleTo(pos.x, pos.z, player.mesh.position.x, player.mesh.position.z);
      if (this.attackCd <= 0 && d < 12 && d > 3) {
        // launch charge
        const ang = this.facing;
        this.charge = { dx: Math.sin(ang), dz: Math.cos(ang), t: 0.7 };
        this.game.audio.play('swing');
        this.attackCd = this.def.attackCd + 1.5;
        return;
      }
      if (d > this.def.attackRange) this._moveToward(pos, player.mesh.position, this.speed, mul);
      else if (this.attackCd <= 0) {
        this.attackCd = this.def.attackCd;
        this._attack(player);
      }
    } else this._wander(dt, pos);
  }

  _bossAI(dt, player, d, pos, mul) { this._bossCommon(dt, player, d, pos, 'melee', mul); }
  _bossChargerAI(dt, player, d, pos, mul) { this._bossCommon(dt, player, d, pos, 'charger', mul); }
  _bossCasterAI(dt, player, d, pos, mul) {
    this._bossCommon(dt, player, d, pos, 'caster', mul);
  }

  _bossCommon(dt, player, d, pos, style, mul = 1) {
    // Boss phases: below 50% HP enrage (speed + attack rate)
    const enraged = this.hp < this.maxHp * 0.5;
    const spd = this.speed * (enraged ? 1.35 : 1) * mul;
    this.facing = angleTo(pos.x, pos.z, player.mesh.position.x, player.mesh.position.z);

    if (enraged && Math.random() < dt * 10) this.game.fx.trail(pos.x, 2, pos.z, this.def.glowColor, 1, 0.5, 0.8);

    if (style === 'caster') {
      if (d > 8) this._moveToward(pos, player.mesh.position, spd, 1);
      if (this.attackCd <= 0 && d < this.def.attackRange) {
        this.attackCd = (enraged ? 1.2 : 1.9);
        this._castAt(player, true);
      }
      return;
    }
    if (style === 'charger' && !this.charge && this.attackCd <= 0 && mul >= 1 && d < 14 && d > 4) {
      const ang = this.facing;
      this.charge = { dx: Math.sin(ang), dz: Math.cos(ang), t: 0.9 };
      this.attackCd = 3.5;
      this.game.audio.play('bossRoar');
    }
    if (this.charge) {
      this.charge.t -= dt;
      pos.x += this.charge.dx * 12 * dt;
      pos.z += this.charge.dz * 12 * dt;
      this.game.fx.trail(pos.x, 1, pos.z, this.def.glowColor, 2, 0.4, 0.6);
      if (dist2D(pos.x, pos.z, player.mesh.position.x, player.mesh.position.z) < this.def.radius + 1) {
        player.damage(this.damage * 1.2, this);
        this.game.engine.shake(0.8, 0.4);
        this.game.audio.play('explosion');
        this.charge = null;
      }
      if (this.charge?.t <= 0) this.charge = null;
      else return;
    }
    if (d > this.def.attackRange) this._moveToward(pos, player.mesh.position, spd, 1);
    else if (this.attackCd <= 0) {
      this.attackCd = enraged ? 1.6 : 2.6;
      this._bossSlam(player, pos);
    }
  }

  _bossSlam(player, pos) {
    this.game.fx.ring({ x: pos.x, z: pos.z, color: this.def.glowColor, from: 1, to: 7, life: 0.5 });
    this.game.fx.burst({ x: pos.x, y: 1.5, z: pos.z, color: this.def.glowColor, count: 30, speed: 9, life: 0.6 });
    this.game.engine.shake(0.6, 0.3);
    this.game.audio.play('explosion');
    if (dist2D(pos.x, pos.z, player.mesh.position.x, player.mesh.position.z) < 6.5) player.damage(this.damage, this);
  }

  _attack(player) {
    this.game.audio.play('swing');
    this.game.fx.burst({ x: player.mesh.position.x, y: 1.2, z: player.mesh.position.z, color: this.def.glowColor || 0xff5555, count: 8, speed: 4, life: 0.3, size: 0.3 });
    player.damage(this.damage, this);
    if (this.elite?.bonus.onHitSlow) {
      // chill player briefly via move debuff stored on player
      player._slowUntil = performance.now() / 1000 + 2;
    }
  }

  _castAt(player, big = false) {
    const proj = this.def.projectile || { speed: 12, color: 0xb44aff };
    this.game.audio.play(big ? 'shadow' : 'zapDeath');
    this.game.spawnProjectile({
      x: this.mesh.position.x, y: 1.5, z: this.mesh.position.z,
      target: player, speed: proj.speed, damage: this.damage * (big ? 1.2 : 1),
      color: proj.color, radius: big ? 0.45 : 0.3, kind: 'enemyBolt', fromPlayer: false,
    });
  }

  _applyFrozenTint(on) {
    if (on && !this.frozenMesh) {
      this.frozenMesh = new THREE.Mesh(
        new THREE.SphereGeometry(this.def.radius + 0.35, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x99e5ff, transparent: true, opacity: 0.35, depthWrite: false })
      );
      this.frozenMesh.position.y = 1;
      this.mesh.add(this.frozenMesh);
    } else if (!on && this.frozenMesh) {
      this.mesh.remove(this.frozenMesh);
      this.frozenMesh.geometry.dispose();
      this.frozenMesh.material.dispose();
      this.frozenMesh = null;
    }
  }

  _moveToward(pos, target, speed, mul = 1) {
    const dt = this.dt || 0.016;
    const ang = angleTo(pos.x, pos.z, target.x, target.z);
    pos.x += Math.sin(ang) * speed * mul * dt;
    pos.z += Math.cos(ang) * speed * mul * dt;
  }

  _moveAway(pos, target, speed, mul = 1) {
    const dt = this.dt || 0.016;
    const ang = angleTo(pos.x, pos.z, target.x, target.z) + Math.PI;
    pos.x += Math.sin(ang) * speed * mul * dt;
    pos.z += Math.cos(ang) * speed * mul * dt;
    this.facing = angleTo(pos.x, pos.z, target.x, target.z);
  }

  _wander(dt, pos, mul = 1) {
    this.wanderT -= dt;
    if (this.wanderT <= 0) {
      this.wanderT = 1.5 + Math.random() * 3;
      this.wanderDir = this.rng() < 0.4 ? -1 : Math.random() * Math.PI * 2;
    }
    if (this.wanderDir !== -1) {
      pos.x += Math.sin(this.wanderDir) * this.speed * 0.35 * mul * dt;
      pos.z += Math.cos(this.wanderDir) * this.speed * 0.35 * mul * dt;
      this.facing = this.wanderDir;
    }
  }
}