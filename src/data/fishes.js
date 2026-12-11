// Fish species table for the fishing mini-game. Every kingdom gets a stable
// table of species keyed on its dominant biome pair (deterministic per save).
// Rarity drives sell value and catch difficulty; `color` tints the catch toast.
//
// Fields: { id, name, rarity: 'common'|'uncommon'|'rare'|'legendary',
//           sell, color, blurb }

import { KINGDOMS } from './worldmap.js';

export const FISH_RARITY = {
  common:    { label: 'Common',    weight: 62, biteMul: 1.0,  window: 1.0 },
  uncommon:  { label: 'Uncommon',  weight: 26, biteMul: 1.15, window: 0.9 },
  rare:      { label: 'Rare',      weight: 9,  biteMul: 1.35, window: 0.78 },
  legendary: { label: 'Legendary', weight: 3,  biteMul: 1.6,  window: 0.62 },
};

// per-biome species. Keys match BIOMES entries in data/biomes.js
const SPECIES_BY_BIOME = {
  temperateForest: [
    { id: 'speckledTrout',  name: 'Speckled Trout',    rarity: 'common',    sell: 8,  color: 0x8ab4c8, blurb: 'Darts over clean gravel.' },
    { id: 'mossCarper',     name: 'Moss Carp',         rarity: 'common',    sell: 10, color: 0x5a7a3a, blurb: 'Tastes faintly of pine needles.' },
    { id: 'goldfinPickler', name: 'Goldfin Pickler',   rarity: 'uncommon',  sell: 22, color: 0xd8b23a, blurb: 'Snaps anything shiny out of a hook.' },
    { id: 'emeraldEel',     name: 'Emerald Eel',       rarity: 'rare',      sell: 55, color: 0x2aff9a, blurb: 'Slick as a forest oath.' },
  ],
  deepwood: [
    { id: 'lanternMinnow',  name: 'Lantern Minnow',    rarity: 'common',    sell: 11, color: 0x5affd2, blurb: 'Its glow marks the safe pools.' },
    { id: 'gloamChub',      name: 'Gloam Chub',        rarity: 'common',    sell: 9,  color: 0x3a4a5a, blurb: 'Only bites when the canopy is dark.' },
    { id: 'veilRay',        name: 'Veil Ray',          rarity: 'rare',      sell: 58, color: 0x8affea, blurb: 'Half fish, half rumor.' },
    { id: 'whisperingKoi',  name: 'Whispering Koi',    rarity: 'legendary', sell: 150, color: 0xc8fff0, blurb: 'It repeats what the trees say. Do not listen.' },
  ],
  highlandMeadow: [
    { id: 'meadowDace',     name: 'Meadow Dace',       rarity: 'common',    sell: 7,  color: 0xa8c0d8, blurb: 'Fat before every frost.' },
    { id: 'brookPerch',     name: 'Brook Perch',       rarity: 'common',    sell: 9,  color: 0x7a9a5a, blurb: 'The shepherds trade them like coin.' },
    { id: 'cloudTrout',     name: 'Cloud Trout',       rarity: 'uncommon',  sell: 26, color: 0xb8d8f0, blurb: 'Jumps high enough to graze.' },
  ],
  marsh: [
    { id: 'mireEel',        name: 'Mire Eel',          rarity: 'common',    sell: 12, color: 0x4a5a2a, blurb: 'Slithers through poison unbothered.' },
    { id: 'bogLurker',      name: 'Bog Lurker',        rarity: 'common',    sell: 10, color: 0x5a6a30, blurb: 'Nine parts patience, one part teeth.' },
    { id: 'alchemistCarp',  name: 'Alchemist Carp',    rarity: 'uncommon',  sell: 28, color: 0x7a8a3a, blurb: 'Brewers pay for its bile sac.' },
    { id: 'venomPike',      name: 'Venom Pike',        rarity: 'rare',      sell: 62, color: 0x9fd44a, blurb: 'Its spine alone is worth a heal.' },
  ],
  fen: [
    { id: 'fenGudgeon',     name: 'Fen Gudgeon',       rarity: 'common',    sell: 10, color: 0x4a5438, blurb: 'Blind, pale, and everywhere.' },
    { id: 'blackPerch',     name: 'Black Perch',       rarity: 'uncommon',  sell: 24, color: 0x2a2a22, blurb: 'Swims in water too dark to reflect.' },
    { id: 'dusklure',       name: 'Dusklure',          rarity: 'rare',      sell: 60, color: 0x8a7aff, blurb: 'Its light draws more than fish.' },
  ],
  desert: [
    { id: 'sunScale',       name: 'Sun Scale',         rarity: 'common',    sell: 9,  color: 0xe8c86a, blurb: 'Warm to the touch even at midnight.' },
    { id: 'duneBream',      name: 'Dune Bream',        rarity: 'common',    sell: 11, color: 0xd8b47a, blurb: 'Buried for years, surfacing for one week.' },
    { id: 'mirageBass',     name: 'Mirage Bass',       rarity: 'rare',      sell: 57, color: 0x7ad9ff, blurb: 'You may have already caught it. Twice.' },
  ],
  badlands: [
    { id: 'rustfin',        name: 'Rustfin',           rarity: 'common',    sell: 8,  color: 0xb86a3a, blurb: 'Thrives in runoff it shouldn\u2019t.' },
    { id: 'scorchGoby',     name: 'Scorch Goby',       rarity: 'common',    sell: 10, color: 0xc85a3a, blurb: 'Says it has tasted a phoenix. Nobody checks.' },
    { id: 'crystalMinnow',  name: 'Crystal Minnow',    rarity: 'uncommon',  sell: 25, color: 0xd8f0ff, blurb: 'Rings like a glass bell when tossed.' },
  ],
  volcanic: [
    { id: 'emberEel',       name: 'Ember Eel',         rarity: 'common',    sell: 13, color: 0xff6a2a, blurb: 'Swims in steam. Bites like a coal.' },
    { id: 'magmacarp',      name: 'Magmacarp',         rarity: 'uncommon',  sell: 30, color: 0xe85a1a, blurb: 'Its belly glows with the deep forge.' },
    { id: 'phoenixChub',    name: 'Phoenix Chub',      rarity: 'rare',      sell: 68, color: 0xffa040, blurb: 'Dies once, returns to the hook.' },
  ],
  tundra: [
    { id: 'icesmelt',       name: 'Icesmelt',          rarity: 'common',    sell: 9,  color: 0x9ab8d8, blurb: 'Anti-freeze blood. Very polite.' },
    { id: 'frostWhiting',   name: 'Frost Whiting',     rarity: 'common',    sell: 11, color: 0xc8dce8, blurb: 'Best eaten through a window.' },
    { id: 'glacierLice',    name: 'Glacier Loach',     rarity: 'uncommon',  sell: 24, color: 0x7a9ab8, blurb: 'Older than the walls of Northwatch.' },
  ],
  alpine: [
    { id: 'marmotFish',     name: 'Marmot Trout',      rarity: 'common',    sell: 10, color: 0x8a7a5a, blurb: 'Named wrongly. Nobody minds.' },
    { id: 'peakChar',       name: 'Peak Char',         rarity: 'uncommon',  sell: 27, color: 0xd86a5a, blurb: 'Lives above the tree line, judges it.' },
    { id: 'skyfin',         name: 'Skyfin',            rarity: 'rare',      sell: 64, color: 0x7ab8ff, blurb: 'Said to skim the clouds at dawn.' },
  ],
  snowfield: [
    { id: 'snowSmelt',      name: 'Snow Smelt',        rarity: 'common',    sell: 8,  color: 0xe8f0ff, blurb: 'Invisible until it bites.' },
    { id: 'winterKoi',      name: 'Winter Koi',        rarity: 'uncommon',  sell: 25, color: 0xa8c8ff, blurb: 'Beneath the ice, it keeps color.' },
    { id: 'auroraTrout',    name: 'Aurora Trout',      rarity: 'legendary', sell: 160, color: 0x7affc9, blurb: 'Its scales carry the northern lights.' },
  ],
  coast: [
    { id: 'gullbackMackerel', name: 'Gullback Mackerel', rarity: 'common',  sell: 9,  color: 0x6a8ab8, blurb: 'Gulls file complaints about it too.' },
    { id: 'saltPerch',      name: 'Salt Perch',        rarity: 'common',    sell: 11, color: 0x8aa8c8, blurb: 'The harbor\u2019s quiet staple.' },
    { id: 'stormCod',       name: 'Storm Cod',         rarity: 'uncommon',  sell: 26, color: 0x5a7a9a, blurb: 'Bites only when the sea is annoyed.' },
    { id: 'krakenFry',      name: 'Kraken Fry',        rarity: 'legendary', sell: 180, color: 0x9a5aff, blurb: 'Keep it away from squids. Any squids.' },
  ],
  rainforest: [
    { id: 'canopyTetra',    name: 'Canopy Tetra',      rarity: 'common',    sell: 10, color: 0x4ae88a, blurb: 'Lives its whole life in one drop of rain.' },
    { id: 'thornPiranha',   name: 'Thorn Piranha',     rarity: 'uncommon',  sell: 28, color: 0xe85a4a, blurb: 'Gorgetown prices them by the grin.' },
    { id: 'rainSerpent',    name: 'Rain Serpent',      rarity: 'rare',      sell: 66, color: 0x2ad8b8, blurb: 'Swims between the canopy pools.' },
  ],
  crystalField: [
    { id: 'prismGuppy',     name: 'Prism Guppy',       rarity: 'common',    sell: 11, color: 0xe8b8ff, blurb: 'Refracts rumors into facts.' },
    { id: 'geodeTrout',     name: 'Geode Trout',       rarity: 'uncommon',  sell: 29, color: 0xb8a8ff, blurb: 'Its spine is half quartz.' },
    { id: 'luminarEel',     name: 'Luminar Eel',       rarity: 'rare',      sell: 70, color: 0xfff0a8, blurb: 'Skarnhold lamps are named after it.' },
  ],
};

// fallback so an unknown biome still yields bites
const DEFAULT_SPECIES = [
  { id: 'wanderCarp', name: 'Wandering Carp', rarity: 'common', sell: 12, color: 0xb8b8b8, blurb: 'It has no idea where it is either.' },
];

const RARITY_ORDER = ['common', 'uncommon', 'rare', 'legendary'];

// Stable species table for a kingdom (memoized on the kingdom object).
export function fishTableFor(kingdom) {
  if (kingdom._fishTable) return kingdom._fishTable;
  const seen = new Set();
  const pool = [];
  for (const bId of kingdom.biomes || []) {
    for (const sp of SPECIES_BY_BIOME[bId] || DEFAULT_SPECIES) {
      if (!seen.has(sp.id)) { seen.add(sp.id); pool.push(sp); }
    }
  }
  if (!pool.length) pool.push(...DEFAULT_SPECIES);
  // deterministic rarity weights per kingdom: legendary stays possible but
  // the roll is shifted slightly by the kingdom id
  kingdom._fishTable = pool.map((sp) => {
    const base = FISH_RARITY[sp.rarity];
    return { ...sp, weight: Math.max(1, base.weight), window: base.window };
  });
  return kingdom._fishTable;
}

export const FISH_SPECIES_COUNT = Object.values(SPECIES_BY_BIOME).reduce((n, arr) => n + arr.length, 0);

// Flat list of every species with the regions whose waters can yield it —
// powers the Angler's Codex journal tab.
export const ALL_FISH = (() => {
  const home = {}; // speciesId -> [region names]
  for (const k of KINGDOMS) {
    for (const bId of k.biomes || []) {
      for (const sp of SPECIES_BY_BIOME[bId] || []) {
        (home[sp.id] = home[sp.id] || new Set()).add(k.name);
      }
    }
  }
  const out = [];
  const push = (sp) => {
    const regions = [...(home[sp.id] || [])].sort();
    out.push({ ...sp, region: regions.length > 2 ? `${regions.slice(0, 2).join(', ')} +${regions.length - 2}` : regions.join(', ') });
  };
  for (const arr of Object.values(SPECIES_BY_BIOME)) for (const sp of arr) push(sp);
  // unique by id, ordered by rarity then name
  const seen = new Set();
  const uniq = out.filter((sp) => (seen.has(sp.id) ? false : (seen.add(sp.id), true)));
  uniq.sort((a, b) => FISH_RARITY[a.rarity].weight - FISH_RARITY[b.rarity].weight || a.name.localeCompare(b.name));
  return uniq;
})();

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Weighted random pick using a provided rng-like { float(a,b) } or Math.random.
export function rollFish(table, rng = Math, luck = 0) {
  // luck (0..1) nudges rolls away from commons
  let total = 0;
  const w = table.map((sp) => {
    let wt = sp.weight;
    if (rng.float && rng.float(0, 1) < luck * 0.35 && sp.rarity !== 'common') wt *= 1.6;
    total += wt;
    return wt;
  });
  let roll = (rng.float ? rng.float(0, 1) : Math.random()) * total;
  for (let i = 0; i < table.length; i++) {
    roll -= w[i];
    if (roll <= 0) return table[i];
  }
  return table[table.length - 1];
}