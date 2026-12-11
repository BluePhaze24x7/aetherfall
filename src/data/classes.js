// The five playable classes of Aetherfall, their skills and visual identity.

export const ELEMENT_COLORS = {
  fire: 0xff6a2a,
  frost: 0x66d9ff,
  lightning: 0xcfb6ff,
  shadow: 0xb44aff,
  physical: 0xffe0a8,
  nature: 0x7dff8a,
  holy: 0xffe9a0,
  arcane: 0xff7ad9,
};

export const CLASSES = {
  pyromancer: {
    id: 'pyromancer',
    name: 'Pyromancer',
    title: 'Heir of the Ember Court',
    blurb: 'A scholar who bound living flame to her will. Fragile of body, apocalyptic in output.',
    colors: { body: 0x8a2b12, trim: 0xff8c42, glow: 0xff5a1f, weapon: 0x3a2417 },
    weapon: 'staff',
    base: { hp: 90, mana: 120, hpRegen: 1.2, manaRegen: 6, moveSpeed: 7.2, damage: 10, armor: 4, crit: 0.06 },
    hpPerLevel: 8, manaPerLevel: 10,
    skills: [
      { id: 'fireball', name: 'Fireball', icon: '🔥', desc: 'Hurl a searing orb that detonates on impact, scorching all foes nearby.', cooldown: 0.75, mana: 10, element: 'fire', unlock: 1 },
      { id: 'meteor', name: 'Meteor', icon: '☄️', desc: 'Call a meteor from the aether. Massive impact damage and a lingering blaze.', cooldown: 7, mana: 35, element: 'fire', unlock: 3 },
      { id: 'cinderstep', name: 'Cinder Step', icon: '💨', desc: 'Vanish in smoke and reappear ahead, leaving a trail of flame.', cooldown: 5, mana: 18, element: 'fire', unlock: 6 },
      { id: 'immolate', name: 'Immolation', icon: '🌋', desc: 'Wrap yourself in living flame, burning anything that touches you for 8s.', cooldown: 16, mana: 30, element: 'fire', unlock: 10 },
    ],
  },

  frostwarden: {
    id: 'frostwarden',
    name: 'Frostwarden',
    title: 'Warden of the Silent Expanse',
    blurb: 'Keeper of glacier law. Controls the battlefield, chilling and shattering its enemies.',
    colors: { body: 0x2b5c8a, trim: 0xa8e6ff, glow: 0x66d9ff, weapon: 0x27354a },
    weapon: 'staff',
    base: { hp: 110, mana: 110, hpRegen: 1.6, manaRegen: 5.5, moveSpeed: 7.0, damage: 9, armor: 8, crit: 0.05 },
    hpPerLevel: 11, manaPerLevel: 9,
    skills: [
      { id: 'frostbolt', name: 'Frostbolt', icon: '❄️', desc: 'A shard of living ice that chills foes, slowing their limbs and thoughts.', cooldown: 0.6, mana: 8, element: 'frost', unlock: 1 },
      { id: 'glacialnova', name: 'Glacial Nova', icon: '🧊', desc: 'Erupt a ring of jagged ice, damaging and freezing nearby enemies.', cooldown: 8, mana: 30, element: 'frost', unlock: 3 },
      { id: 'iceshroud', name: 'Ice Shroud', icon: '🛡️', desc: 'Conjure a barrier of frost that absorbs damage and chills attackers for 10s.', cooldown: 20, mana: 35, element: 'frost', unlock: 6 },
      { id: 'blizzard', name: 'Blizzard', icon: '🌨️', desc: 'Summon a howling storm at your cursor that pounds a wide area for 6s.', cooldown: 14, mana: 45, element: 'frost', unlock: 10 },
    ],
  },

  stormcaller: {
    id: 'stormcaller',
    name: 'Stormcaller',
    title: 'Voice of the Tempest',
    blurb: 'A tempest given shape. Arcane lightning leaps between foes with devastating speed.',
    colors: { body: 0x3d2b6e, trim: 0xcfb6ff, glow: 0xa87bff, weapon: 0x1d1533 },
    weapon: 'orb',
    base: { hp: 95, mana: 125, hpRegen: 1.2, manaRegen: 7, moveSpeed: 7.6, damage: 11, armor: 5, crit: 0.08 },
    hpPerLevel: 9, manaPerLevel: 11,
    skills: [
      { id: 'chainlightning', name: 'Chain Lightning', icon: '⚡', desc: 'A bolt that arcs between up to 5 enemies, weakening with each leap.', cooldown: 0.9, mana: 14, element: 'lightning', unlock: 1 },
      { id: 'thunderclap', name: 'Thunderclap', icon: '🌩️', desc: 'Slam your focus into the earth, shocking and knocking back all around you.', cooldown: 6, mana: 25, element: 'lightning', unlock: 3 },
      { id: 'sparkstep', name: 'Spark Step', icon: '✨', desc: 'Dissolve into lightning and reform at your cursor, frying foes along the way.', cooldown: 4, mana: 20, element: 'lightning', unlock: 6 },
      { id: 'staticfield', name: 'Static Field', icon: '🌀', desc: 'Suspend a crackling sphere of storm energy that zaps nearby enemies for 8s.', cooldown: 15, mana: 40, element: 'lightning', unlock: 10 },
    ],
  },

  necromancer: {
    id: 'necromancer',
    name: 'Necromancer',
    title: 'Shepherd of the Hollow',
    blurb: 'Bargained with the void and won. Raises the dead and steals vitality from the living.',
    colors: { body: 0x2a1f3d, trim: 0x9b59d0, glow: 0x8a2be2, weapon: 0x14101f },
    weapon: 'scythe',
    base: { hp: 100, mana: 115, hpRegen: 1.4, manaRegen: 6, moveSpeed: 7.0, damage: 10, armor: 6, crit: 0.06 },
    hpPerLevel: 10, manaPerLevel: 10,
    skills: [
      { id: 'soulharvest', name: 'Soul Harvest', icon: '💀', desc: 'Rip a bolt of stolen vitality from an enemy; 25% is returned to you.', cooldown: 0.8, mana: 10, element: 'shadow', unlock: 1 },
      { id: 'raisethreshold', name: 'Raise Threshold', icon: '☠️', desc: 'Bind two skeletal warriors from the soil to fight beside you for 12s.', cooldown: 14, mana: 35, element: 'shadow', unlock: 3 },
      { id: 'corpseburst', name: 'Corpse Burst', icon: '💥', desc: 'Detonate the ground beneath your foes with a shockwave of grave energy.', cooldown: 7, mana: 28, element: 'shadow', unlock: 6 },
      { id: 'bloodrite', name: 'Blood Rite', icon: '🩸', desc: 'A forbidden pact: massive regeneration and strength for 8s.', cooldown: 25, mana: 40, element: 'shadow', unlock: 10 },
    ],
  },

  warden: {
    id: 'warden',
    name: 'Grove Warden',
    title: 'Arrow of the Deepwood',
    blurb: 'Last hunter of the elder forest. Precise, agile, and never alone — the wild fights with them.',
    colors: { body: 0x2e5230, trim: 0xa9d67a, glow: 0x7dff8a, weapon: 0x4a3620 },
    weapon: 'bow',
    base: { hp: 105, mana: 100, hpRegen: 1.8, manaRegen: 5, moveSpeed: 7.8, damage: 11, armor: 6, crit: 0.1 },
    hpPerLevel: 10, manaPerLevel: 8,
    skills: [
      { id: 'piercingshot', name: 'Piercing Shot', icon: '🏹', desc: 'A spectral arrow that punches through every enemy in a line.', cooldown: 0.65, mana: 9, element: 'physical', unlock: 1 },
      { id: 'multishot', name: 'Multishot', icon: '🎯', desc: 'Loose a fan of five arrows that seek out nearby foes.', cooldown: 5, mana: 24, element: 'physical', unlock: 3 },
      { id: 'bindroots', name: 'Bind Roots', icon: '🌿', desc: 'The earth itself seizes your foes, rooting them in place for 4s.', cooldown: 12, mana: 26, element: 'nature', unlock: 6 },
      { id: 'spiritcompanion', name: 'Spirit Companion', icon: '🦌', desc: 'Summon a spectral dire-stag guardian to maul foes at your side for 14s.', cooldown: 20, mana: 40, element: 'nature', unlock: 10 },
    ],
  },
};

export const CLASS_LIST = Object.values(CLASSES);

// Max concurrent minions by class skill.
export const MAX_SUMMONS = { skeleton: 2, stag: 1 };