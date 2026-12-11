// Item generation: bases, affixes, rarities, legends, naming.
import { RNG } from '../utils/rng.js';

export const SLOT_LABELS = {
  weapon: 'Weapon', helm: 'Helm', chest: 'Armor', boots: 'Boots', ring: 'Ring', amulet: 'Amulet',
};

export const RARITY = {
  normal:  { id: 'normal',  name: 'Normal',  color: '#c8c8c8', affixes: 0, weight: 46, mult: 1.00 },
 magic:    { id: 'magic',   name: 'Magic',   color: '#6868ff', affixes: 2, weight: 34, mult: 1.12 },
  rare:    { id: 'rare',    name: 'Rare',    color: '#c8c832', affixes: 4, weight: 16, mult: 1.25 },
  legendary: { id: 'legendary', name: 'Legendary', color: '#d97b1eff', affixes: 3, weight: 4, mult: 1.45 },
};

// stat keys: damagePct, hp, mana, armor, crit, critDmg, movePct, aspdPct,
// manaRegen, hpRegen, lifeOnHit, allRes, fireDmg, coldDmg, lightDmg, shadowDmg, thorns, xpPct, goldPct, potionPct
const AFFIXES = [
  { key: 'damagePct',  label: 'Damage',            format: (v) => `+${v}% damage`,                    min: (l) => 6 + l * 2,  max: (l) => 12 + l * 4,  weight: 10 },
  { key: 'hp',         label: 'Vitality',          format: (v) => `+${v} maximum Life`,               min: (l) => 15 + l * 8,  max: (l) => 30 + l * 16, weight: 9 },
  { key: 'mana',       label: 'Arcana',            format: (v) => `+${v} maximum Mana`,               min: (l) => 10 + l * 6,  max: (l) => 22 + l * 12, weight: 7 },
  { key: 'armor',      label: 'Protection',        format: (v) => `+${v} armor`,                      min: (l) => 8 + l * 4,   max: (l) => 16 + l * 8,  weight: 9 },
  { key: 'crit',       label: 'Precision',         format: (v) => `+${v}% critical chance`,           min: () => 2,           max: (l) => 4 + l * 0.4,  weight: 6 },
  { key: 'critDmg',    label: 'Savagery',          format: (v) => `+${v}% critical damage`,           min: () => 8,           max: (l) => 16 + l * 2,   weight: 5 },
  { key: 'movePct',    label: 'Swiftness',         format: (v) => `+${v}% movement speed`,           min: () => 3,           max: (l) => 6 + l * 0.5,  weight: 4 },
  { key: 'aspdPct',    label: 'Fervor',            format: (v) => `+${v}% attack speed`,              min: () => 4,           max: (l) => 8 + l * 0.6,  weight: 4 },
  { key: 'manaRegen',  label: 'Meditation',        format: (v) => `+${v} mana regenerated per second`, min: (l) => 1 + l * 0.4, max: (l) => 3 + l * 1, weight: 4 },
  { key: 'hpRegen',    label: 'Toughness',         format: (v) => `+${v} life regenerated per second`, min: (l) => 0.5 + l * 0.2, max: (l) => 1.5 + l * 0.5, weight: 4 },
  { key: 'lifeOnHit',  label: 'Siphon',            format: (v) => `+${v} life on hit`,                 min: (l) => 1 + l * 0.5, max: (l) => 3 + l * 1.5, weight: 5 },
  { key: 'fireDmg',    label: 'Ember',             format: (v) => `attacks deal +${v} fire damage`,   min: (l) => 2 + l * 1.2, max: (l) => 6 + l * 3,  weight: 3 },
  { key: 'coldDmg',    label: 'Rime',              format: (v) => `attacks deal +${v} frost damage`,  min: (l) => 2 + l * 1.2, max: (l) => 6 + l * 3,  weight: 3 },
  { key: 'lightDmg',   label: 'Tempest',           format: (v) => `attacks deal +${v} storm damage`,  min: (l) => 2 + l * 1.2, max: (l) => 6 + l * 3,  weight: 3 },
  { key: 'shadowDmg',  label: 'Umbral',            format: (v) => `attacks deal +${v} shadow damage`, min: (l) => 2 + l * 1.2, max: (l) => 6 + l * 3,  weight: 3 },
  { key: 'thorns',     label: 'Bramble',           format: (v) => `reflect ${v} damage when struck`,  min: (l) => 2 + l,      max: (l) => 5 + l * 2,   weight: 3 },
  { key: 'xpPct',      label: 'Enlightenment',     format: (v) => `+${v}% experience gained`,        min: () => 3,           max: (l) => 8 + l,      weight: 2 },
  { key: 'goldPct',    label: 'Greed',             format: (v) => `+${v}% gold found`,                min: () => 5,           max: (l) => 12 + l,     weight: 2 },
  { key: 'potionPct',  label: 'Alchemist',         format: (v) => ` Flask effects +${v}% stronger`,   min: () => 5,           max: (l) => 10 + l,     weight: 2 },
];

const BASES = {
  weapon: [
    { name: 'Warstaff', type: 'staff', dmg: 12, aspd: 1.0 }, { name: 'Grimoire', type: 'orb', dmg: 10, aspd: 1.15 },
    { name: 'Bloodsteel Blade', type: 'sword', dmg: 15, aspd: 0.95 }, { name: 'Skyrend Spear', type: 'spear', dmg: 13, aspd: 1.05 },
    { name: "Hunter's Longbow", type: 'bow', dmg: 11, aspd: 1.2 }, { name: 'Scythe of the Hollow', type: 'scythe', dmg: 14, aspd: 0.9 },
  ],
  helm:  [{ name: 'Great Helm', armor: 14 }, { name: 'Hood of Whisper', armor: 10 }, { name: 'Crown of Thorns', armor: 12 }],
  chest: [{ name: 'Plate Cuirass', armor: 30 }, { name: 'Warden Longcoat', armor: 24 }, { name: 'Shadowweave Robe', armor: 20 }],
  boots: [{ name: 'Marching Greaves', armor: 10 }, { name: 'Swiftstep Boots', armor: 8 }, { name: 'Rootbound Sabatons', armor: 12 }],
  ring:  [{ name: 'Band of Embers', armor: 0 }, { name: 'Signet of the Gale', armor: 0 }, { name: 'Loop of the Deep', armor: 0 }],
  amulet: [{ name: 'Talisman of the Dawn', armor: 0 }, { name: 'Choker of Storms', armor: 0 }, { name: 'Bone Choker', armor: 0 }],
};

const PREFIXES = ['Scorched', 'Glacial', 'Storm-forged', 'Umbral', 'Elder', 'Glowing', 'Runed', 'Ancient', 'Whispering', 'Dire', 'Astral', 'Blighted'];
const SUFFIXES = ['of the Fox', 'of the Bear', 'of Embers', 'of the Tower', 'of the Whale', 'of Vigor', 'of Thorns', 'of the Zephyr', 'of the Grave', 'of the Titan', 'of Winter', 'of the Rift'];

const LEGENDS = [
  { name: 'Emberwrath, the Last Pyre', slot: 'weapon', forClasses: ['pyromancer'], lore: '"Every flame remembers the sun it came from."',
    fixed: { damagePct: 30 }, affixBonus: ['crit', 'fireDmg'], flavor: 'Pyromancers sign their confessions with these.' },
  { name: 'Wintergate', slot: 'weapon', forClasses: ['frostwarden'], lore: '"Silence has teeth here."',
    fixed: { damagePct: 22, coldDmg: 14 }, affixBonus: ['crit'], flavor: 'Frozen mid-swing, the warlord still poses heroically.' },
  { name: 'The Tempest\'s Answer', slot: 'weapon', forClasses: ['stormcaller'], lore: '"You asked. It answered. Loudly."',
    fixed: { damagePct: 26, lightDmg: 16 }, affixBonus: ['aspdPct', 'crit'], flavor: 'Hair standing since the Second Skyfall.' },
  { name: 'Gravekeeper\'s Contract', slot: 'weapon', forClasses: ['necromancer'], lore: '"Debts do not sleep."',
    fixed: { damagePct: 20, lifeOnHit: 6 }, affixBonus: ['shadowDmg', 'hpRegen'], flavor: 'Fine print includes your soul.' },
  { name: 'Thorncrow\'s Promise', slot: 'weapon', forClasses: ['warden'], lore: '"The forest keeps its own hunters."',
    fixed: { damagePct: 24, crit: 6 }, affixBonus: ['aspdPct', 'movePct'], flavor: 'Nine arrows out. Every one accounted for.' },
  { name: 'Vow of the Crimson Thirst', slot: 'weapon', forClasses: ['bloodknight'], lore: '"It drinks first. You drink after."',
    fixed: { damagePct: 26, lifeOnHit: 7 }, affixBonus: ['hpRegen', 'hp'], flavor: 'The oath had fine print. The fine print had teeth.' },
  { name: 'Dawnspeaker, Last Vigil', slot: 'weapon', forClasses: ['templar'], lore: '"Light is a promise. Keep it swinging."',
    fixed: { damagePct: 22, armor: 40 }, affixBonus: ['hp', 'hpRegen'], flavor: 'The Sanctum rang its bells for this one. Once.' },
  { name: 'Antler of the First Storm', slot: 'weapon', forClasses: ['wildshaper'], lore: '"Bent, never broken. Shed, never surrendered."',
    fixed: { damagePct: 24, thorns: 10 }, affixBonus: ['movePct', 'hp'], flavor: 'The grove grew it. The grove misses it.' },
  { name: 'The Ninth Lens', slot: 'weapon', forClasses: ['arcanist'], lore: '"Reality is an equation. This is the solution."',
    fixed: { damagePct: 28, mana: 50 }, affixBonus: ['critDmg', 'manaRegen'], flavor: 'Eight lenses shattered getting here.' },
  { name: 'Eveningfall', slot: 'weapon', forClasses: ['duskblade'], lore: '"You did not hear it come. That was the point."',
    fixed: { damagePct: 20, crit: 8 }, affixBonus: ['critDmg', 'aspdPct'], flavor: 'Two blades. One witness. Zero survivors.' },

  { name: 'Crown of the Pale King', slot: 'helm', lore: '"A king of ash, ruling nothing twice."', fixed: { armor: 40, critDmg: 30 }, affixBonus: ['crit'], flavor: 'It fits. It always fit.' },
  { name: "Seer's Far Sight", slot: 'helm', lore: '"Seen too far. Seen too well."', fixed: { mana: 60, manaRegen: 6 }, affixBonus: ['xpPct'], flavor: 'Blink and it shows you next week.' },
  { name: 'Helm of the Rooted Oath', slot: 'helm', lore: '"Undefeated, unbending, unburied."', fixed: { armor: 45, hp: 80 }, affixBonus: ['thorns', 'hpRegen'], flavor: 'Birds nest in it. The nest bites.' },

  { name: 'Aegis of the Sundered Sky', slot: 'chest', lore: '"The sky broke here first."', fixed: { armor: 70, hp: 120 }, affixBonus: ['armor', 'hpRegen'], flavor: 'Storms still gather inside the folds.' },
  { name: 'Shroud of a Thousand Whispers', slot: 'chest', lore: '"Listen. They are all talking about you."', fixed: { armor: 55, shadowDmg: 18 }, affixBonus: ['manaRegen', 'lifeOnHit'], flavor: 'Complimentary nightmares with purchase.' },
  { name: 'Heartwood Vestment', slot: 'chest', lore: '"Woven by patient things."', fixed: { armor: 60, hpRegen: 6 }, affixBonus: ['hp', 'thorns'], flavor: 'It rustles when danger nears.' },

  { name: 'Striders of the Ninth Wind', slot: 'boots', lore: '"Nine winds. You have met all of them but the ninth."', fixed: { movePct: 18 }, affixBonus: ['aspdPct', 'movePct'], flavor: 'Dust sighs as you pass.' },
  { name: 'Earthfold Stompers', slot: 'boots', lore: '"The ground signs its name when you walk."', fixed: { armor: 40, hp: 90 }, affixBonus: ['thorns'], flavor: 'Seismologists are suspicious.' },

  { name: 'Ring of the Ravening Hour', slot: 'ring', lore: '"Wear it at dusk. Wear it always."', fixed: { lifeOnHit: 8, crit: 4 }, affixBonus: ['damagePct', 'goldPct'], flavor: 'Appetite sold separately.' },
  { name: 'Band of Transient Storms', slot: 'ring', lore: '"Here, gone, here again."', fixed: { lightDmg: 12, movePct: 8 }, affixBonus: ['aspdPct', 'crit'], flavor: 'Do not lose it. It can find you.' },
  { name: 'The Cold Ledger', slot: 'ring', lore: '"Every warmth owed is recorded here."', fixed: { coldDmg: 14, armor: 25 }, affixBonus: ['hp', 'mana'], flavor: 'Balance kept in frost.' },

  { name: 'Amulet of the First Dawn', slot: 'amulet', lore: '"The sun\'s opening line."', fixed: { hp: 100, hpRegen: 5 }, affixBonus: ['manaRegen', 'xpPct'], flavor: 'Mornings come easier now.' },
  { name: 'Eye of the Deep Dream', slot: 'amulet', lore: '"You are the dreamer. Prove it."', fixed: { mana: 80, xpPct: 10 }, affixBonus: ['critDmg', 'shadowDmg'], flavor: 'Blink responsibly.' },
  { name: 'Warden\'s Last Word', slot: 'amulet', lore: '"Speak once. Be heard everywhere."', fixed: { damagePct: 18, crit: 5 }, affixBonus: ['lightDmg', 'movePct'], flavor: 'The grove remembers its voice.' },
];

// Which weapon archetype each class carries (must match classes.js `weapon` values).
const WEAPON_TYPE_BY_CLASS = {
  pyromancer: 'staff', frostwarden: 'staff', stormcaller: 'orb', necromancer: 'scythe',
  warden: 'bow', bloodknight: 'sword', templar: 'sword', wildshaper: 'staff', arcanist: 'orb', duskblade: 'sword',
};

let itemNameCounter = 0;

function scaleAffix(affix, ilvl, rng) {
  const v = rng.float(affix.min(ilvl), affix.max(ilvl));
  return Math.round(v * 10) / 10;
}

export function rollRarity(rng, luck = 0) {
  const entries = Object.values(RARITY).map(r => [r.id, r.weight * (r.id === 'normal' ? 1 : 1 + luck)]);
  const id = rng.weighted(entries);
  // Normal items only show if they carry a strong base; bias toward affixed.
  return RARITY[id];
}

export function generateItem(rng, { ilvl = 1, minRarity = 'normal', forceSlot = null, forceRarity = null, noLegend = false, classId = null, site = null } = {}) {
  ilvl = Math.max(1, Math.round(ilvl));
  // a site's exclusive legend, when it wins the roll, dictates slot + rarity
  const siteLegendRoll = site?.legend && !noLegend && !forceSlot
    && (forceRarity ? forceRarity === 'legendary' : minRarity === 'rare' ? rng.chance(0.4) : rng.chance(0.18));
  const slot = siteLegendRoll ? site.legend.slot : (forceSlot || rng.pick(Object.keys(BASES)));
  let rarity = forceRarity ? RARITY[forceRarity]
    : minRarity === 'rare' && rng.chance(0.5) ? RARITY.rare
    : rollRarity(rng, ilvl * 0.02);
  if (siteLegendRoll && rarity.id !== 'legendary') rarity = RARITY.legendary;

  // weapon bases lean toward the player's weapon type so drops feel personal
  let basePool = BASES[slot];
  if (slot === 'weapon' && classId && WEAPON_TYPE_BY_CLASS[classId]) {
    const matching = basePool.filter((b) => b.type === WEAPON_TYPE_BY_CLASS[classId]);
    if (matching.length) basePool = matching;
  }
  const base = rng.pick(basePool);
  const levelMult = 1 + (ilvl - 1) * 0.12;

  const item = {
    uid: `it${++itemNameCounter}_${Math.floor(rng.next() * 1e9).toString(36)}`,
    slot, rarity: rarity.id, ilvl,
    base: base.name,
    armor: base.armor ? Math.round(base.armor * levelMult) : 0,
    damage: base.dmg ? Math.round(base.dmg * levelMult) : 0,
    aspd: base.aspd || 0,
    stats: {}, affixText: [], legendaries: [],
  };

  let name = base.name;

  // legends: site-exclusive legend first, then class-matched, then any for the slot
  const inSlotLegends = LEGENDS.filter((l) => l.slot === slot);
  const classLegends = classId ? inSlotLegends.filter((l) => !l.forClasses || l.forClasses.includes(classId)) : inSlotLegends;
  const legendPool = classLegends.length ? classLegends : inSlotLegends;
  const siteLegend = siteLegendRoll ? site.legend : null;
  const legendPick = siteLegend
    || (!noLegend && rarity.id === 'legendary' && rng.chance(0.85)
      ? rng.pick(legendPool)
      : (slot === 'weapon' && rarity.id === 'rare' && rng.chance(0.12) ? rng.pick(legendPool) : null));
  if (siteLegend) item.siteTheme = site.theme;
  else if (site) item.siteTheme = site.theme;   // even non-legend gear carries the site's flavor below

  if (legendPick) {
    item.base = legendPick.name;
    item.legend = true;
    item.lore = legendPick.lore;
    item.flavor = legendPick.flavor;
    if (legendPick.forClasses) item.classReq = legendPick.forClasses;
    for (const [k, v] of Object.entries(legendPick.fixed)) {
      item.stats[k] = (item.stats[k] || 0) + v;
    }
    // Bonus legendary-tier affix roll
    const keys = [...new Set(legendPick.affixBonus)];
    for (const k of keys.slice(0, 2)) {
      const affix = AFFIXES.find(a => a.key === k) || (site ? AFFIXES.find(a => site.affixes.includes(a.key)) : null);
      const v = scaleAffix(affix, ilvl * 1.3, rng);
      item.stats[k] = (item.stats[k] || 0) + v;
    }
  } else {
    const count = rarity.affixes;
    if (count > 0) {
      const m = rarity.mult;
      const picked = [];
      // site gear draws its affixes from the site's signature pool
      const pool = site
        ? AFFIXES.filter((a) => site.affixes.includes(a.key))
        : AFFIXES.slice();
      if (!pool.length) pool.push(...AFFIXES.slice());
      for (let i = 0; i < count && pool.length; i++) {
        const affix = rng.weighted(pool.map(a => [a, a.weight]));
        pool.splice(pool.indexOf(affix), 1);
        picked.push(affix);
        const v = Math.round(scaleAffix(affix, ilvl, rng) * m * 10) / 10;
        item.stats[affix.key] = (item.stats[affix.key] || 0) + v;
      }
      item.affixText = picked.map(a => a.format(item.stats[a.key]));
    }
    if (rarity.id !== 'normal') {
      // site gear leans on the site's signature prefix
      const prefixPool = site ? [site.prefix, site.prefix, rng.pick(PREFIXES)] : PREFIXES;
      const prefix = rng.pick(prefixPool);
      const suffix = rng.pick(SUFFIXES);
      name = rarity.id === 'magic'
        ? (rng.chance(0.5) ? `${prefix} ${base.name}` : `${base.name} ${suffix}`)
        : `${prefix} ${base.name} ${suffix}`;
    }
  }

  item.name = item.legend ? item.base : name;
  return item;
}

// Starter weapon flavor per class.
export function startingWeapon(classId) {
  const baseItems = {
    pyromancer: { slot: 'weapon', base: 'Emberwood Staff', damage: 12, aspd: 1.0 },
    frostwarden: { slot: 'weapon', base: 'Glashard Rod', damage: 11, aspd: 1.0 },
    stormcaller: { slot: 'weapon', base: 'Focus of Sparks', damage: 12, aspd: 1.05 },
    necromancer: { slot: 'weapon', base: 'Bone Scythe', damage: 12, aspd: 0.95 },
    warden: { slot: 'weapon', base: 'Heartwood Bow', damage: 12, aspd: 1.15 },
    bloodknight: { slot: 'weapon', base: 'Oathblade of the Crimson Vow', damage: 13, aspd: 0.95 },
    templar: { slot: 'weapon', base: 'Sanctified Warblade', damage: 13, aspd: 0.9 },
    wildshaper: { slot: 'weapon', base: 'Brambleheart Staff', damage: 12, aspd: 1.0 },
    arcanist: { slot: 'weapon', base: 'Ninth Lens Orb', damage: 12, aspd: 1.0 },
    duskblade: { slot: 'weapon', base: 'Nightfall Daggers', damage: 11, aspd: 1.3 },
  };
  const b = baseItems[classId];
  return { uid: `it_start_${classId}`, slot: b.slot, rarity: 'normal', ilvl: 1, base: b.base, name: b.base, armor: 0, damage: b.damage, aspd: b.aspd, stats: {}, affixText: [], legendaries: [] };
}

export function itemPower(item) {
  let p = (item.damage || 0) * 2 + (item.armor || 0) + item.ilvl * 2;
  for (const [k, v] of Object.entries(item.stats || {})) p += v * (['hp', 'mana'].includes(k) ? 0.5 : 2);
  return Math.round(p);
}

export function describeItem(item) {
  const lines = [];
  if (item.siteTheme) lines.push(`Exclusive to: ${item.siteTheme}`);
  if (item.classReq) lines.push(`Forged for: ${item.classReq.join(', ')}`);
  if (item.damage) lines.push(`${item.damage} weapon damage`);
  if (item.aspd) lines.push(`${item.aspd.toFixed(2)} attacks per second`);
  if (item.armor) lines.push(`${item.armor} armor`);
  const AFFIX_LABEL = {
    damagePct: 'damage', hp: 'Life', mana: 'Mana', armor: 'Armor', crit: 'critical chance', critDmg: 'critical damage',
    movePct: 'movement speed', aspdPct: 'attack speed', manaRegen: 'mana/sec', hpRegen: 'life/sec', lifeOnHit: 'life on hit',
    fireDmg: 'fire damage', coldDmg: 'frost damage', lightDmg: 'storm damage', shadowDmg: 'shadow damage', thorns: 'thorns damage',
    xpPct: 'experience', goldPct: 'gold found', potionPct: 'flask strength',
  };
  for (const [k, v] of Object.entries(item.stats || {})) {
    lines.push(`+${v} ${AFFIX_LABEL[k] || k}`);
  }
  return lines;
}