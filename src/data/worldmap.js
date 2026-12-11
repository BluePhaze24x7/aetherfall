// The authored continent: 24 kingdoms on a 6×4 grid. Kingdom size (units)
// is uniform; the overworld builder places each at grid coords and derives
// adjacency from the grid. Biomes blend spatially inside every kingdom.
import { BIOMES } from './biomes.js';

export const KINGDOM_SIZE = 460; // edge length in world units
export const GRID_COLS = 6;
export const GRID_ROWS = 4;

// Loot tiers escalate NW → SE across the continent.
// mobDepth follows tier (see ENEMY depth scaling in enemies.js).
export const KINGDOMS = [
  // ---- row 0 (coldest / wildest north) ----
  {
    id: 'northwatch', name: 'Northwatch Reach', row: 0, col: 0, tier: 1,
    biomes: ['tundra', 'snowfield'], town: { name: 'Northwatch', kind: 'hold', lore: 'The last wall of the north.' },
    families: ['beast', 'giant', 'undead'],
    guardian: { id: 'hoarfrost', name: 'Jotunn King Hrivan', title: 'of the Frost throne' },
    cave: { name: 'Icevein Warrens' }, dungeon: { name: 'The Frozen Barrow', theme: 'frost' },
  },
  {
    id: 'grimwald', name: 'The Grimwald', row: 0, col: 1, tier: 1,
    biomes: ['deepwood', 'temperateForest'], town: { name: 'Thornhollow', kind: 'hamlet', lore: 'Lanterns against the living dark.' },
    families: ['plant', 'undead', 'fae', 'insect'],
    guardian: { id: 'widowQueen', name: 'The Widow Queen', title: 'of the Deepwood' },
    cave: { name: 'Sporelight Hollow' }, dungeon: { name: 'Rotroot Warrens', theme: 'plant' },
  },
  {
    id: 'bargains', name: 'Bargainer\u2019s Coast', row: 0, col: 2, tier: 1,
    biomes: ['coast', 'temperateForest'], town: { name: 'Saltreach', kind: 'port', lore: 'Gulls, galleons and quieter cargo.' },
    families: ['aquatic', 'humanoid', 'beast'],
    guardian: { id: 'tideMother', name: 'Morveth the Deepbride', title: 'of the drowned pier' },
    cave: { name: 'Brinegullet Caves' }, dungeon: { name: 'The Drowned Chapel', theme: 'frost' },
  },
  {
    id: 'emberfall', name: 'Emberfall Basin', row: 0, col: 3, tier: 2,
    biomes: ['volcanic', 'badlands'], town: { name: 'Cinderhold', kind: 'hold', lore: 'They forge steel in the dragon\u2019s shadow.' },
    families: ['elemental', 'construct', 'reptile', 'undead'],
    guardian: { id: 'magmaworm', name: 'Pyrrhax the Magmaworm', title: 'who never cools' },
    cave: { name: 'Cinderfist Mines' }, dungeon: { name: 'The Slag Deeps', theme: 'fire' },
  },
  {
    id: 'spirelands', name: 'The Spirelands', row: 0, col: 4, tier: 2,
    biomes: ['crystalField', 'alpine'], town: { name: 'Luminas', kind: 'hold', lore: 'Light bends here, and so do oaths.' },
    families: ['elemental', 'construct', 'fae'],
    guardian: { id: 'prismLord', name: 'The Prism Sovereign', title: 'of a thousand facets' },
    cave: { name: 'Geode Hollows' }, dungeon: { name: 'The Shattered Choir', theme: 'lightning' },
  },
  {
    id: 'thornwoodMarch', name: 'Thornwood Marches', row: 0, col: 5, tier: 1,
    biomes: ['deepwood', 'highlandMeadow'], town: { name: 'Briargate', kind: 'hamlet', lore: 'Every thorn remembers a trespass.' },
    families: ['plant', 'beast', 'fae'],
    guardian: { id: 'thornwood', name: 'Thornwood, the Hollow Grove', title: 'walker of marches' },
    cave: { name: 'Bramblewarrens' }, dungeon: { name: 'The Gloomfen Root', theme: 'plant' },
  },
  // ---- row 1 ----
  {
    id: 'mirefen', name: 'Mirefen Mire', row: 1, col: 0, tier: 2,
    biomes: ['marsh', 'fen'], town: { name: 'Fenwatch', kind: 'stilt', lore: 'The ground here is a rumor.' },
    families: ['insect', 'undead', 'aquatic'],
    guardian: { id: 'mireMother', name: 'Grahanna, Mother of the Mire', title: 'drowned and undying' },
    cave: { name: 'Sunken Halls' }, dungeon: { name: 'The Drowned Warren', theme: 'poison' },
  },
  {
    id: 'verdantHeart', name: 'Verdant Heart', row: 1, col: 1, tier: 1,
    biomes: ['temperateForest', 'highlandMeadow'], town: { name: 'Oakhollow', kind: 'village', lore: 'An ancient woodland, alive and watching.' },
    families: ['beast', 'plant', 'fae'],
    guardian: { id: 'rootElder', name: 'Rootbound Elder', title: 'Heart of the Wilds' },
    cave: { name: 'Skyroot Warrens' }, dungeon: { name: 'The Mossgrave', theme: 'plant' },
  },
  {
    id: 'hearthvale', name: 'The Hearthvale', row: 1, col: 2, tier: 1,
    biomes: ['highlandMeadow', 'temperateForest'], town: { name: 'Hearthvale', kind: 'capital', lore: 'The realm\u2019s memory lives here.' },
    families: ['beast', 'humanoid', 'undead'],
    guardian: null, // the capital is safe; its guardians live in the Rift
    cave: { name: 'Foxden Cave' }, dungeon: { name: 'The Abyssal Rift', theme: 'abyss' }, // legacy depths
    legacy: { rift: true, region: null }, // legacy town portals live here
  },
  {
    id: 'stormcoast', name: 'Storm Coast', row: 1, col: 3, tier: 2,
    biomes: ['coast', 'tundra'], town: { name: 'Gullrock', kind: 'port', lore: 'The sea files complaints nightly.' },
    families: ['aquatic', 'beast', 'giant'],
    guardian: { id: 'krakenSpawn', name: 'Skarrn the Tide-Fury', title: 'of the black strand' },
    cave: { name: 'Tidewrought Caves' }, dungeon: { name: 'The Sunken Bastion', theme: 'frost' },
  },
  {
    id: 'ashespan', name: 'The Ashen Span', row: 1, col: 4, tier: 3,
    biomes: ['volcanic', 'desert'], town: { name: 'Ashreach', kind: 'oasis', lore: 'Water is currency; shade is luxury.' },
    families: ['elemental', 'reptile', 'undead'],
    guardian: { id: 'cinderMatriarch', name: 'Vashtka, Cinder Matriarch', title: 'of the ember throne' },
    cave: { name: 'Embervein Hollow' }, dungeon: { name: 'The Charred Court', theme: 'fire' },
  },
  {
    id: 'dunewastes', name: 'The Dunewastes', row: 1, col: 5, tier: 2,
    biomes: ['desert', 'badlands'], town: { name: 'Zaramed', kind: 'oasis', lore: 'Caravans pray; the dunes listen.' },
    families: ['humanoid', 'reptile', 'undead'],
    guardian: { id: 'duneKing', name: 'The Sandfang Pharaoh', title: 'crowned in dust' },
    cave: { name: 'Sandsipper Warrens' }, dungeon: { name: 'The Bone Meridian', theme: 'shadow' },
  },
  // ---- row 2 ----
  {
    id: 'cragspine', name: 'Cragspine Marches', row: 2, col: 0, tier: 3,
    biomes: ['alpine', 'tundra'], town: { name: 'Holdspine', kind: 'hold', lore: 'The mountains vote; peaks decide.' },
    families: ['giant', 'beast', 'construct'],
    guardian: { id: 'stoneThane', name: 'Thane Borug of Teeth', title: 'lord of the high chair' },
    cave: { name: 'Skarnroot Warrens' }, dungeon: { name: 'The Deep Delve', theme: 'lightning' },
  },
  {
    id: 'skarnweld', name: 'Skarnweld Peaks', row: 2, col: 1, tier: 2,
    biomes: ['alpine', 'crystalField'], town: { name: 'Skarnhold', kind: 'hold', lore: 'Crag, snow, and buried hoards.' },
    families: ['giant', 'construct', 'elemental'],
    guardian: { id: 'skarnWeld', name: 'Kazgor the Sky-Shatterer', title: 'of the summit shrine' },
    cave: { name: 'Embershaft Hollow' }, dungeon: { name: 'The Forge Below', theme: 'fire' },
    legacy: { region: 'mountain' },
  },
  {
    id: 'palesteppe', name: 'The Pale Steppe', row: 2, col: 2, tier: 2,
    biomes: ['tundra', 'highlandMeadow'], town: { name: 'Windmere', kind: 'village', lore: 'Grass goes to bed beneath the snow.' },
    families: ['beast', 'giant', 'undead'],
    guardian: { id: 'hoarStag', name: 'The Hoar-Stag', title: 'antlered and ancient' },
    cave: { name: 'Wyrmlow Caves' }, dungeon: { name: 'The Frozen Reliquary', theme: 'frost' },
  },
  {
    id: 'hollowreach', name: 'The Hollow Reach', row: 2, col: 3, tier: 3,
    biomes: ['fen', 'tundra'], town: { name: 'Duskhollow', kind: 'hamlet', lore: 'The fog keeps better secrets than the people.' },
    families: ['undead', 'giant', 'humanoid'],
    guardian: { id: 'paleSovereign', name: 'The Pale Sovereign', title: 'king of unfinished graves' },
    cave: { name: 'Grinning Deep' }, dungeon: { name: 'The Ossuary Road', theme: 'shadow' },
  },
  {
    id: 'sunscorch', name: 'Sunscorch Expanse', row: 2, col: 4, tier: 3,
    biomes: ['desert', 'badlands'], town: { name: 'Sakhara', kind: 'oasis', lore: 'The sun owns everything here. Including you.' },
    families: ['reptile', 'humanoid', 'beast'],
    guardian: { id: 'ashenCaliph', name: 'The Ashen Caliph', title: 'of the glass mirage' },
    cave: { name: 'Sunken Shafts' }, dungeon: { name: 'The Reliquary of Sand', theme: 'shadow' },
  },
  {
    id: 'serpentGorge', name: 'Serpent Gorge', row: 2, col: 5, tier: 2,
    biomes: ['rainforest', 'badlands'], town: { name: 'Gorgetown', kind: 'cliff', lore: 'Bridges are a luxury. Ladders are the law.' },
    families: ['reptile', 'insect', 'plant'],
    guardian: { id: 'quetzalKing', name: 'The Quetzal Sovereign', title: 'plumed and poisoned' },
    cave: { name: 'Venomfang Warrens' }, dungeon: { name: 'The Molting Hollow', theme: 'poison' },
  },
  // ---- row 3 (deepest / most south) ----
  {
    id: 'whisperfen', name: 'The Whispering Fens', row: 3, col: 0, tier: 3,
    biomes: ['fen', 'marsh'], town: { name: 'Mourtnmere', kind: 'stilt', lore: 'Listen. That is already too late.' },
    families: ['undead', 'insect', 'fae'],
    guardian: { id: 'drownedChoir', name: 'The Drowned Choir', title: 'singing under silt' },
    cave: { name: 'Glowgut Deep' }, dungeon: { name: 'The Whisper Vault', theme: 'shadow' },
  },
  {
    id: 'mossmantle', name: 'The Mossmantle', row: 3, col: 1, tier: 2,
    biomes: ['rainforest', 'deepwood'], town: { name: 'Canopyrest', kind: 'cliff', lore: 'Rooftops instead of roads.' },
    families: ['insect', 'plant', 'fae', 'reptile'],
    guardian: { id: 'queenOfBoughs', name: 'Queen of a Thousand Boughs', title: 'of the emerald crown' },
    cave: { name: 'Rootmaw Depths' }, dungeon: { name: 'The Chlorite Throne', theme: 'plant' },
  },
  {
    id: 'shiftingDunes', name: 'The Shifting Dunes', row: 3, col: 2, tier: 3,
    biomes: ['desert', 'coast'], town: { name: 'Mirageport', kind: 'port', lore: 'The harbor moves. So do the prices.' },
    families: ['reptile', 'aquatic', 'undead'],
    guardian: { id: 'glassIdol', name: 'The Golden Idol', title: 'king of the looking glass' },
    cave: { name: 'Mirrorshaft' }, dungeon: { name: 'The Gilded Tomb', theme: 'lightning' },
  },
  {
    id: 'stormwall', name: 'Stormwall Heights', row: 3, col: 3, tier: 4,
    biomes: ['alpine', 'crystalField'], town: { name: 'Aerie\u2019s Rest', kind: 'hold', lore: 'Clouds bump into the doorframe.' },
    families: ['elemental', 'giant', 'construct'],
    guardian: { id: 'thunderMonarch', name: 'Volkanur the Thunder Monarch', title: 'crown of storm' },
    cave: { name: 'Thundervein Caverns' }, dungeon: { name: 'The Tempest Spire', theme: 'lightning' },
  },
  {
    id: 'glassWastes', name: 'The Glass Wastes', row: 3, col: 4, tier: 4,
    biomes: ['volcanic', 'crystalField'], town: { name: 'Vitrified', kind: 'hold', lore: 'A forest of lightning that hit the ground once.' },
    families: ['elemental', 'construct', 'undead'],
    guardian: { id: 'prismDevourer', name: 'The Prismatic Devourer', title: 'shine, and be hollowed' },
    cave: { name: 'Vitreous Warrens' }, dungeon: { name: 'The Faceted Abyss', theme: 'lightning' },
  },
  {
    id: 'nightshadeVale', name: 'Nightshade Vale', row: 3, col: 5, tier: 4,
    biomes: ['deepwood', 'fen'], town: { name: 'Umberville', kind: 'village', lore: 'The only light is the light they make.' },
    families: ['undead', 'fae', 'humanoid', 'plant'],
    guardian: { id: 'nightmareSylph', name: 'Nightmaress', title: 'the vale\u2019s black bride' },
    cave: { name: 'Umbral Hollow' }, dungeon: { name: 'The Black Bloom', theme: 'shadow' },
  },
];

export const KINGDOM_BY_ID = Object.fromEntries(KINGDOMS.map((k) => [k.id, k]));

// Grid position → world coordinates (kingdom centers).
export function kingdomCenter(kingdom) {
  const x = (kingdom.col - (GRID_COLS - 1) / 2) * KINGDOM_SIZE;
  const z = (kingdom.row - (GRID_ROWS - 1) / 2) * KINGDOM_SIZE;
  return { x, z };
}

// Neighbors share a grid edge; roads connect their village spots.
export function kingdomNeighbors(kingdom) {
  const out = [];
  for (const k of KINGDOMS) {
    const dc = Math.abs(k.col - kingdom.col), dr = Math.abs(k.row - kingdom.row);
    if ((dr === 1 && dc === 0) || (dr === 0 && dc === 1)) out.push(k.id);
  }
  return out;
}

export function biomeOf(kingdom) { return kingdom.biomes.map((b) => BIOMES[b]); }

export function mobDepthForTier(tier) { return tier * 2 + 1; }