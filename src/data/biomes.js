// Biome packs: terrain flavor, palette, props, hazards and monster families.
// Kingdoms blend two of these spatially (see src/data/worldmap.js).
//
// Fields:
//   noise: { scale, amp, octaves } — terrain height character for this biome
//   ground: [lowColor, midColor, highColor] — vertex-color ramp by height
//   accent: optional rare patch color blended by noise
//   props: [{ kind, count, scale, sink }] — instanced scatter kinds resolved
//        by the overworld builder's prop registry
//   weather: 'none' | 'fireflies' | 'mist' | 'snow' | 'ash' | 'rain' | 'spores'
//   hazard: optional { type, dmg, color } area hazard for the builder to place
//   light: { fog, fogNear, fogFar, hemi, ground, amb, sun, ambInt, sunInt }
//   families: monster family tags that spawn here
//   heightBias: vertical offset added in blended regions (e.g. dunes)

export const BIOMES = {
  temperateForest: {
    name: 'Temperate Forest',
    noise: { scale: 0.014, amp: 7, octaves: 4 },
    ground: [0x2e4a34, 0x3f6a4a, 0x557a4a],
    accent: { color: 0x5a7a4a, thresh: 0.55 },
    props: [
      { kind: 'treeBroad', count: 300, scale: [0.8, 1.5] },
      { kind: 'mushroom', count: 140, scale: [0.6, 1.6], glow: 0x2aff9a },
      { kind: 'bush', count: 160, scale: [0.7, 1.3] },
    ],
    weather: 'fireflies',
    light: { fog: 0x1a2a1e, fogNear: 80, fogFar: 300, hemi: 0x8affc9, ground: 0x2e4a34, amb: 0x3a5a4a, sun: 0xcfe8b0, ambInt: 1.0, sunInt: 1.35 },
    families: ['beast', 'plant', 'fae', 'humanoid'],
  },
  deepwood: {
    name: 'Deepwood',
    noise: { scale: 0.016, amp: 6, octaves: 4 },
    ground: [0x22381f, 0x2e5230, 0x3a5a34],
    accent: { color: 0x2a6a5a, thresh: 0.6 },
    props: [
      { kind: 'treeDark', count: 340, scale: [0.9, 1.7] },
      { kind: 'mushroom', count: 180, scale: [0.7, 2.0], glow: 0x5affd2 },
      { kind: 'fern', count: 200, scale: [0.8, 1.4] },
    ],
    weather: 'spores',
    light: { fog: 0x14241a, fogNear: 60, fogFar: 240, hemi: 0x6affe0, ground: 0x22381f, amb: 0x2a4a3a, sun: 0xb0e8c0, ambInt: 0.9, sunInt: 1.1 },
    families: ['plant', 'fae', 'insect', 'undead'],
  },
  highlandMeadow: {
    name: 'Highland Meadow',
    noise: { scale: 0.012, amp: 5, octaves: 3 },
    ground: [0x4a6a3a, 0x5a7a4a, 0x7a8a5a],
    accent: { color: 0x8a9a4a, thresh: 0.62 },
    props: [
      { kind: 'grassTuft', count: 420, scale: [0.8, 1.4] },
      { kind: 'treeBroad', count: 110, scale: [0.7, 1.2] },
      { kind: 'rock', count: 90, scale: [0.5, 1.4] },
    ],
    weather: 'none',
    light: { fog: 0x2a3428, fogNear: 100, fogFar: 340, hemi: 0xbfe8c9, ground: 0x4a6a3a, amb: 0x4a5a44, sun: 0xf0e8c0, ambInt: 1.1, sunInt: 1.4 },
    families: ['beast', 'humanoid', 'undead'],
  },
  marsh: {
    name: 'Poison Marsh',
    noise: { scale: 0.02, amp: 3.2, octaves: 4 },
    ground: [0x3a4430, 0x4a5a2a, 0x5a6a3a],
    accent: { color: 0x4a6a30, thresh: 0.55 },
    props: [
      { kind: 'reed', count: 420, scale: [0.7, 1.6] },
      { kind: 'deadTree', count: 80, scale: [0.8, 1.6] },
      { kind: 'rock', count: 60, scale: [0.4, 1.0] },
    ],
    weather: 'mist',
    hazard: { type: 'poison', dmg: 6 },
    light: { fog: 0x2a3a20, fogNear: 60, fogFar: 220, hemi: 0xb4ff9a, ground: 0x3a4430, amb: 0x4a5a3a, sun: 0xd8e8a8, ambInt: 0.95, sunInt: 1.15 },
    families: ['insect', 'beast', 'undead', 'aquatic'],
  },
  fen: {
    name: 'Black Fen',
    noise: { scale: 0.018, amp: 3.6, octaves: 4 },
    ground: [0x2e3428, 0x3a4430, 0x4a5438],
    accent: { color: 0x3a4a3a, thresh: 0.58 },
    props: [
      { kind: 'deadTree', count: 180, scale: [0.9, 1.8] },
      { kind: 'reed', count: 260, scale: [0.6, 1.2] },
      { kind: 'graveStone', count: 50, scale: [0.8, 1.2] },
    ],
    weather: 'mist',
    light: { fog: 0x1e2620, fogNear: 50, fogFar: 190, hemi: 0x9ab89a, ground: 0x2e3428, amb: 0x3a4438, sun: 0xb8c8a8, ambInt: 0.85, sunInt: 0.95 },
    families: ['undead', 'humanoid', 'beast'],
  },
  desert: {
    name: 'Sunscorch Desert',
    noise: { scale: 0.015, amp: 6, octaves: 4, dune: true },
    ground: [0x9a7a4a, 0xb08a5a, 0xc9a86a],
    accent: { color: 0xd9b87a, thresh: 0.6 },
    props: [
      { kind: 'cactus', count: 140, scale: [0.7, 1.5] },
      { kind: 'boulderDesert', count: 90, scale: [0.6, 1.6] },
      { kind: 'palm', count: 60, scale: [0.9, 1.4] },
    ],
    weather: 'none',
    hazard: { type: 'heat', dmg: 3 },
    light: { fog: 0x4a4438, fogNear: 120, fogFar: 380, hemi: 0xffe8b0, ground: 0x9a7a4a, amb: 0x8a7a5a, sun: 0xffe0b0, ambInt: 1.2, sunInt: 1.6 },
    families: ['beast', 'reptile', 'humanoid', 'elemental'],
  },
  badlands: {
    name: 'Badlands',
    noise: { scale: 0.02, amp: 11, octaves: 5, ridged: true },
    ground: [0x7a5a3a, 0x8a6444, 0xa8825a],
    accent: { color: 0x6a4a3a, thresh: 0.55 },
    props: [
      { kind: 'mesa', count: 70, scale: [0.8, 2.2] },
      { kind: 'boulderDesert', count: 160, scale: [0.5, 1.8] },
      { kind: 'deadTree', count: 90, scale: [0.7, 1.3] },
    ],
    weather: 'none',
    light: { fog: 0x4a3c30, fogNear: 110, fogFar: 340, hemi: 0xffd9a0, ground: 0x7a5a3a, amb: 0x7a6248, sun: 0xffd090, ambInt: 1.15, sunInt: 1.5 },
    families: ['humanoid', 'beast', 'reptile', 'undead'],
  },
  volcanic: {
    name: 'Emberlands',
    noise: { scale: 0.018, amp: 12, octaves: 5, ridged: true },
    ground: [0x3a2c28, 0x4a3830, 0x5a4438],
    accent: { color: 0xff5a2a, thresh: 0.72, emissive: true },
    props: [
      { kind: 'basalt', count: 180, scale: [0.6, 2.0] },
      { kind: 'deadTree', count: 70, scale: [0.7, 1.2] },
      { kind: 'emberRock', count: 90, scale: [0.5, 1.2], glow: 0xff6a2a },
    ],
    weather: 'ash',
    hazard: { type: 'lava', dmg: 10 },
    light: { fog: 0x2a1a18, fogNear: 70, fogFar: 260, hemi: 0xff8a5a, ground: 0x3a2c28, amb: 0x5a3a2a, sun: 0xffa060, ambInt: 0.9, sunInt: 1.1 },
    families: ['elemental', 'construct', 'reptile', 'undead'],
  },
  tundra: {
    name: 'Frozen Tundra',
    noise: { scale: 0.014, amp: 6, octaves: 4 },
    ground: [0x6a7a72, 0x7a8a80, 0x93a29a],
    accent: { color: 0x8a9aa8, thresh: 0.6 },
    props: [
      { kind: 'pineSnow', count: 240, scale: [0.8, 1.5] },
      { kind: 'rock', count: 130, scale: [0.5, 1.6] },
      { kind: 'iceShard', count: 80, scale: [0.6, 1.8], glow: 0x9ad4ff },
    ],
    weather: 'snow',
    light: { fog: 0x3c4654, fogNear: 90, fogFar: 300, hemi: 0xb8d0e8, ground: 0x6a7a72, amb: 0x5a6a7a, sun: 0xdce8ff, ambInt: 1.05, sunInt: 1.25 },
    families: ['beast', 'giant', 'undead'],
  },
  alpine: {
    name: 'Alpine Crags',
    noise: { scale: 0.012, amp: 16, octaves: 5, ridged: true },
    ground: [0x5a5a64, 0x6a6a72, 0x8a8a92],
    accent: { color: 0xd8e2ea, thresh: 0.62, heightAbove: 9 },
    props: [
      { kind: 'pine', count: 220, scale: [0.8, 1.6], maxHeight: 8 },
      { kind: 'rock', count: 240, scale: [0.5, 2.0] },
      { kind: 'iceShard', count: 70, scale: [0.6, 1.6], glow: 0x7ab8ff },
    ],
    weather: 'snow',
    light: { fog: 0x3a4458, fogNear: 90, fogFar: 300, hemi: 0x9ab8e8, ground: 0x5a5a64, amb: 0x5a6478, sun: 0xe8eeff, ambInt: 1.05, sunInt: 1.35 },
    families: ['giant', 'beast', 'elemental', 'construct'],
  },
  snowfield: {
    name: 'Snowfield',
    noise: { scale: 0.011, amp: 8, octaves: 4 },
    ground: [0xc8d4de, 0xd8e2ea, 0xeaf0f5],
    accent: { color: 0xb8c8d8, thresh: 0.6 },
    props: [
      { kind: 'pineSnow', count: 170, scale: [0.8, 1.4] },
      { kind: 'rock', count: 90, scale: [0.5, 1.4] },
      { kind: 'iceShard', count: 110, scale: [0.7, 2.0], glow: 0x9ad4ff },
    ],
    weather: 'snow',
    hazard: { type: 'cold', dmg: 2 },
    light: { fog: 0x4a5468, fogNear: 80, fogFar: 280, hemi: 0xc8dcf0, ground: 0xc8d4de, amb: 0x7a8a9a, sun: 0xeef4ff, ambInt: 1.1, sunInt: 1.3 },
    families: ['beast', 'giant', 'undead', 'aquatic'],
  },
  coast: {
    name: 'Tidal Coast',
    noise: { scale: 0.015, amp: 5, octaves: 4 },
    ground: [0x8a8a6a, 0x9a9a72, 0xc9b98a],
    accent: { color: 0x3a8aa8, thresh: 0.5, water: true },
    props: [
      { kind: 'palm', count: 90, scale: [0.9, 1.4] },
      { kind: 'rock', count: 150, scale: [0.6, 1.8] },
      { kind: 'seaweed', count: 120, scale: [0.6, 1.2] },
    ],
    weather: 'none',
    light: { fog: 0x33455a, fogNear: 110, fogFar: 360, hemi: 0xa8d0e8, ground: 0x8a8a6a, amb: 0x5a7890, sun: 0xf0ead0, ambInt: 1.15, sunInt: 1.4 },
    families: ['aquatic', 'beast', 'humanoid'],
  },
  rainforest: {
    name: 'Rainforest',
    noise: { scale: 0.016, amp: 7, octaves: 4 },
    ground: [0x2a5230, 0x3a6a3a, 0x4a7a44],
    accent: { color: 0x2a7a5a, thresh: 0.55 },
    props: [
      { kind: 'treeJungle', count: 360, scale: [1.0, 1.9] },
      { kind: 'fern', count: 240, scale: [0.9, 1.6] },
      { kind: 'orchid', count: 120, scale: [0.6, 1.1], glow: 0xff5ad9 },
    ],
    weather: 'rain',
    hazard: { type: 'poison', dmg: 4 },
    light: { fog: 0x1e3324, fogNear: 60, fogFar: 230, hemi: 0x7ad9a0, ground: 0x2a5230, amb: 0x3a6a4a, sun: 0xb0e8b0, ambInt: 0.95, sunInt: 1.1 },
    families: ['insect', 'reptile', 'beast', 'plant', 'fae'],
  },
  crystalField: {
    name: 'Crystal Fields',
    noise: { scale: 0.017, amp: 8, octaves: 4 },
    ground: [0x4a4a62, 0x5a5a7a, 0x6a6a92],
    accent: { color: 0x7ab8ff, thresh: 0.66, emissive: true },
    props: [
      { kind: 'crystal', count: 200, scale: [0.6, 2.2], glow: 0x3a6aff },
      { kind: 'rock', count: 120, scale: [0.5, 1.6] },
      { kind: 'iceShard', count: 90, scale: [0.6, 1.6], glow: 0x7ab8ff },
    ],
    weather: 'fireflies',
    light: { fog: 0x232338, fogNear: 80, fogFar: 280, hemi: 0x9a9aff, ground: 0x4a4a62, amb: 0x4a4a6a, sun: 0xc8c8ff, ambInt: 1.0, sunInt: 1.2 },
    families: ['elemental', 'construct', 'fae', 'undead'],
  },
};

export const BIOME_KEYS = Object.keys(BIOMES);