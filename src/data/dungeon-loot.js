// Site-exclusive loot: every kingdom cave and dungeon has its own theme,
// accent color, signature affixes, and ONE legendary that can only ever
// drop inside its site (chests there, or its boss).
// Entries are keyed `${kingdomId}:cave` / `${kingdomId}:dungeon`.

const S = (theme, accent, prefix, affixes, legend) => ({ theme, accent, prefix, affixes, legend });

export const SITE_LOOT = {
  // ---- Northwatch Reach ----
  'northwatch:cave': S('Rimerock Deep', 0x9ad4ff, 'Rimebound',
    ['coldDmg', 'hp', 'armor', 'movePct'],
    { name: "Hrivan's Frostfang", slot: 'weapon', lore: 'The Jotunn King keeps his oldest debt in his teeth.', flavor: 'Cold enough to make regret crystallize.', fixed: { coldDmg: 18, hp: 60 }, affixBonus: ['armor', 'movePct'] }),
  'northwatch:dungeon': S('Glacier Tomb', 0xa8e6ff, 'Winterbound',
    ['coldDmg', 'manaRegen', 'armor', 'crit'],
    { name: 'The Wall-Wardens\' Covenant', slot: 'chest', lore: 'Prisoners built the wall; the wall kept their promises.', flavor: 'Every brick is a signature.', fixed: { armor: 55, hp: 90 }, affixBonus: ['hpRegen', 'coldDmg'] }),

  // ---- The Grimwald ----
  'grimwald:cave': S('Sporelight Grotto', 0x7dff8a, 'Sporelit',
    ['hpRegen', 'thorns', 'xpPct', 'mana'],
    { name: 'The Widow Queen\'s Tithe', slot: 'ring', lore: 'Spiders hate spiral light. They do not hate debts.', flavor: 'Eight legs, one signature.', fixed: { crit: 5, lifeOnHit: 6 }, affixBonus: ['thorns', 'xpPct'] }),
  'grimwald:dungeon': S('Rotroot Warrens', 0x9b7a3a, 'Rotgrown',
    ['hp', 'thorns', 'lifeOnHit', 'hpRegen'],
    { name: 'Thorncrow\'s Last Bough', slot: 'weapon', lore: 'The hollow tree that taught the first warden to shoot straight.', flavor: 'It hums when nocked. It has never hummed wrong.', fixed: { damagePct: 24 }, affixBonus: ['crit', 'lifeOnHit'] }),

  // ---- Bargainer's Coast ----
  'bargains:cave': S('Brinegullet Grottos', 0x4ac9c9, 'Brined',
    ['goldPct', 'movePct', 'hp', 'critDmg'],
    { name: 'Morveth\'s Drowned Pearl', slot: 'amulet', lore: 'A drowned promise, rendered wearable.', flavor: 'Sailors pay her in oaths and float home lighter.', fixed: { goldPct: 20, mana: 40 }, affixBonus: ['movePct', 'critDmg'] }),
  'bargains:dungeon': S('The Tide-Chapel', 0x66d9ff, 'Tidewashed',
    ['coldDmg', 'manaRegen', 'goldPct', 'armor'],
    { name: 'Saltreach Charter, Line One', slot: 'ring', lore: '"The sea is also a merchant. Be careful what you sell it."', flavor: 'Signed in brine. Enforceable.', fixed: { goldPct: 25, hp: 50 }, affixBonus: ['goldPct', 'armor'] }),

  // ---- Emberfall Basin ----
  'emberfall:cave': S('Pyrrhax Vein', 0xff5a2a, 'Coalscribed',
    ['fireDmg', 'damagePct', 'armor', 'aspdPct'],
    { name: 'The Coalscribe\'s Gloves', slot: 'chest', lore: 'Fire answers to a will, not a furnace — these are the proof.', flavor: 'The scorch marks are citations.', fixed: { fireDmg: 22, damagePct: 12 }, affixBonus: ['crit', 'aspdPct'] }),
  'emberfall:dungeon': S('The Slag Deeps', 0xff8c42, 'Slagforged',
    ['fireDmg', 'hp', 'critDmg', 'thorns'],
    { name: 'Pyrrhax\'s Answer', slot: 'amulet', lore: 'The magmaworm has never once replied. This is what it meant.', flavor: 'Warm forever. Rude always.', fixed: { fireDmg: 26, hp: 70 }, affixBonus: ['thorns', 'critDmg'] }),

  // ---- The Spirelands ----
  'spirelands:cave': S('Geode Chorus', 0xcfb6ff, 'Resonant',
    ['lightDmg', 'mana', 'crit', 'movePct'],
    { name: 'The Rejection Slip', slot: 'ring', lore: '"On the Instability of Miracles" — rejected by every academy.', flavor: 'Reason given: "the math checks out."', fixed: { mana: 60, crit: 6 }, affixBonus: ['lightDmg', 'xpPct'] }),
  'spirelands:dungeon': S('The Shattered Choir', 0xa87bff, 'Skyfallen',
    ['lightDmg', 'aspdPct', 'crit', 'manaRegen'],
    { name: 'Ilyra\'s First Annotation', slot: 'weapon', lore: 'A lightning bolt annotated like a recipe: "more arc, less apology."', flavor: 'The tomatoes have opinions.', fixed: { lightDmg: 24, aspdPct: 14 }, affixBonus: ['crit', 'movePct'] }),

  // ---- Thornwood Marches ----
  'thornwoodMarch:cave': S('Bramblewarren Heart', 0x8ae04a, 'Brambled',
    ['thorns', 'hp', 'xpPct', 'lifeOnHit'],
    { name: 'The Compact\'s Ninth Feather', slot: 'helm', lore: 'Beasts spare the heartwood; the deepwood spares the beasts.', flavor: 'Nine feathers, nine promises.', fixed: { hp: 70, thorns: 12 }, affixBonus: ['xpPct', 'lifeOnHit'] }),
  'thornwoodMarch:dungeon': S('The Gloomfen Root', 0x5a8a3a, 'Gloomfed',
    ['hpRegen', 'shadowDmg', 'hp', 'thorns'],
    { name: 'Hedge-Witch\'s Verdict', slot: 'amulet', lore: 'Whether spiders love spiral light or hate it, no one agrees.', flavor: 'What everyone agrees on: the lanterns stay lit.', fixed: { shadowDmg: 16, hpRegen: 4 }, affixBonus: ['mana', 'thorns'] }),

  // ---- Mirefen Mire ----
  'mirefen:cave': S('Sunken Halls', 0x4a6a5a, 'Miretouched',
    ['hp', 'hpRegen', 'xpPct', 'goldPct'],
    { name: 'The Fenwatch Bell-Clapper', slot: 'weapon', lore: 'Fenwatch rings it downward, into the water, so the mire hears first.', flavor: 'The mire always answers. Slowly.', fixed: { damagePct: 20, hpRegen: 5 }, affixBonus: ['hp', 'goldPct'] }),
  'mirefen:dungeon': S('The Drowned Warren', 0x5f8a6a, 'Drowned',
    ['hpRegen', 'manaRegen', 'thorns', 'lifeOnHit'],
    { name: 'Morveth\'s Second Promise', slot: 'chest', lore: 'The first one went to the sea. This one never surfaced.', flavor: 'It still floats, underwater.', fixed: { hp: 110 }, affixBonus: ['hpRegen', 'lifeOnHit'] }),

  // ---- Verdant Heart ----
  'verdantHeart:cave': S('Skyroot Warrens', 0xb8d06a, 'Skyrooted',
    ['hpRegen', 'movePct', 'xpPct', 'hp'],
    { name: 'The Borrowing Rubbing', slot: 'helm', lore: 'A rubbing of the original antlers. The rubbing has grown.', flavor: 'He has stopped asking about that too.', fixed: { hp: 80, hpRegen: 5 }, affixBonus: ['movePct', 'xpPct'] }),
  'verdantHeart:dungeon': S('The Mossgrave', 0x6a9a4a, 'Mossgrave',
    ['thorns', 'hp', 'armor', 'lifeOnHit'],
    { name: 'Oakhollow\'s Seed-Vault', slot: 'chest', lore: 'The village planted its treasury instead of guarding it.', flavor: 'Yields interest each spring.', fixed: { hp: 95, armor: 30 }, affixBonus: ['thorns', 'goldPct'] }),

  // ---- The Hearthvale (capital) ----
  'hearthvale:cave': S('Foxden Deep', 0xffe9a0, 'Hearthbound',
    ['hp', 'goldPct', 'potionPct', 'armor'],
    { name: 'The First Hearth-Flame', slot: 'amulet', lore: 'Carried from the old fire by the capital\'s first founder.', flavor: 'It has never gone out. Not once. Not for a king.', fixed: { hp: 60, potionPct: 15 }, affixBonus: ['potionPct', 'hpRegen'] }),
  'hearthvale:dungeon': S('The Abyssal Rift', 0xb44aff, 'Rift-Touched',
    ['shadowDmg', 'critDmg', 'damagePct', 'mana'],
    { name: 'Skarnweld\'s First Bargain', slot: 'ring', lore: 'Nine hundred pages. Clause 940 was a courtesy.', flavor: '"We will consider you paid in full."', fixed: { shadowDmg: 22, critDmg: 20 }, affixBonus: ['damagePct', 'manaRegen'] }),

  // ---- Storm Coast ----
  'stormcoast:cave': S('Tidewrought Caverns', 0x7ad9ff, 'Gullsworn',
    ['lightDmg', 'movePct', 'aspdPct', 'crit'],
    { name: 'Gullrock\'s Weather Ledger', slot: 'weapon', lore: 'Every storm the coast ever collected, balanced against the sea.', flavor: 'The ledger balances. The sea does not.', fixed: { lightDmg: 20, movePct: 8 }, affixBonus: ['aspdPct', 'crit'] }),
  'stormcoast:dungeon': S('The Sunken Bastion', 0x66aaff, 'Bastion-Forged',
    ['armor', 'hp', 'coldDmg', 'thorns'],
    { name: 'The Bastion\'s Last Watchman', slot: 'chest', lore: 'He stood the final watch. No one came to relieve him.', flavor: 'The post was never officially closed.', fixed: { armor: 60, hp: 80 }, affixBonus: ['hpRegen', 'thorns'] }),

  // ---- The Ashen Span ----
  'ashespan:cave': S('Embervein Hollow', 0xff6a2a, 'Ashen',
    ['fireDmg', 'thorns', 'damagePct', 'hpRegen'],
    { name: 'Ashreach\'s Kindling Oath', slot: 'helm', lore: 'The town burns coal drawn from its own regrets.', flavor: 'They burn well.', fixed: { fireDmg: 16, thorns: 14 }, affixBonus: ['thorns', 'hp'] }),
  'ashespan:dungeon': S('The Charred Court', 0xff4a3a, 'Court-Sworn',
    ['fireDmg', 'crit', 'damagePct', 'goldPct'],
    { name: 'The Pyre Judge\'s Gavel', slot: 'weapon', lore: 'In the Charred Court, verdicts are delivered hot.', flavor: 'Sentence: served.', fixed: { damagePct: 28 }, affixBonus: ['crit', 'fireDmg'] }),

  // ---- The Dunewastes ----
  'dunewastes:cave': S('Sandsipper Warrens', 0xe0b86a, 'Dune-etched',
    ['goldPct', 'movePct', 'potionPct', 'damagePct'],
    { name: 'The Last Receipt', slot: 'ring', lore: 'A duskblade without receipts is just a rumor with a knife.', flavor: 'Ren keeps the ash.', fixed: { goldPct: 22, crit: 4 }, affixBonus: ['movePct', 'damagePct'] }),
  'dunewastes:dungeon': S('The Bone Meridian', 0xc9a84a, 'Meridian',
    ['shadowDmg', 'lifeOnHit', 'critDmg', 'xpPct'],
    { name: 'Zaramed\'s Sand-Crowned Scepter', slot: 'helm', lore: 'The dunes vote. The winner wears it.', flavor: 'Unusually clean election.', fixed: { critDmg: 24, shadowDmg: 10 }, affixBonus: ['xpPct', 'goldPct'] }),

  // ---- Cragspine Marches ----
  'cragspine:cave': S('Skarnroot Warrens', 0x9a8a6a, 'Skarnrooted',
    ['armor', 'hp', 'thorns', 'fireDmg'],
    { name: 'The Tally Pauldron', slot: 'chest', lore: 'Casswyn\'s running total, carved in her cramped hand.', flavor: '"Net positive. Barely. Buy her a good day."', fixed: { hp: 100, armor: 35 }, affixBonus: ['lifeOnHit', 'thorns'] }),
  'cragspine:dungeon': S('The Deep Delve', 0xb39a5a, 'Delve-Forged',
    ['damagePct', 'aspdPct', 'crit', 'goldPct'],
    { name: 'Holdspine\'s Delver\'s Pick', slot: 'weapon', lore: 'Every vein in the Deep Delve owes Holdspine a day\'s work.', flavor: 'The vein usually pays.', fixed: { damagePct: 22, aspdPct: 12 }, affixBonus: ['goldPct', 'crit'] }),

  // ---- Skarnweld Peaks ----
  'skarnweld:cave': S('Embershaft Hollow', 0xff7a3a, 'Shaft-Forged',
    ['fireDmg', 'armor', 'damagePct', 'lifeOnHit'],
    { name: 'The Forge Below\'s First Anvil', slot: 'chest', lore: 'Skarnweld\'s smiths did not build on rock. They built on the anvil.', flavor: 'Everything above it was an afterthought.', fixed: { armor: 50, fireDmg: 14 }, affixBonus: ['hp', 'damagePct'] }),
  'skarnweld:dungeon': S('The Forge Below', 0xff5a1f, 'Deep-Forged',
    ['fireDmg', 'critDmg', 'damagePct', 'armor'],
    { name: 'The Unquenched Blade', slot: 'weapon', lore: 'Skarnweld\'s smiths quit. The forge did not.', flavor: 'It still hammers itself. In rhythm.', fixed: { damagePct: 30, fireDmg: 16 }, affixBonus: ['critDmg', 'lifeOnHit'] }),

  // ---- The Pale Steppe ----
  'palesteppe:cave': S('Wyrmlow Caves', 0xaad4e8, 'Steppe-Worn',
    ['movePct', 'coldDmg', 'hp', 'aspdPct'],
    { name: 'Windmere\'s Gallop-Shackle', slot: 'boots', lore: 'Windmere once tied a winter storm to a fencepost. It won.', flavor: 'The fencepost did not.', fixed: { movePct: 12, coldDmg: 12 }, affixBonus: ['movePct', 'aspdPct'] }),
  'palesteppe:dungeon': S('The Frozen Reliquary', 0x9ad4ff, 'Relic-White',
    ['coldDmg', 'mana', 'armor', 'xpPct'],
    { name: 'The Reliquary Key of Frost', slot: 'amulet', lore: 'The steppe freezes what it loves and loves what it freezes.', flavor: 'Everything in here is both.', fixed: { coldDmg: 22, mana: 60 }, affixBonus: ['xpPct', 'armor'] }),

  // ---- The Hollow Reach ----
  'hollowreach:cave': S('The Grinning Deep', 0x8a5aaa, 'Hollow-Given',
    ['shadowDmg', 'lifeOnHit', 'crit', 'hpRegen'],
    { name: 'Clause Nine Hundred Forty', slot: 'amulet', lore: '"In the event of your extinction, we will consider you paid in full."', flavor: 'He underlines it before every casting.', fixed: { shadowDmg: 24, lifeOnHit: 10 }, affixBonus: ['crit', 'hpRegen'] }),
  'hollowreach:dungeon': S('The Ossuary Road', 0x6a4a8a, 'Ossuary',
    ['shadowDmg', 'hp', 'manaRegen', 'critDmg'],
    { name: 'The Ledger of the Dead', slot: 'weapon', lore: 'The dead are creditors. His skeletons are auditors.', flavor: 'Every cast balances the books.', fixed: { shadowDmg: 20, manaRegen: 6 }, affixBonus: ['hp', 'critDmg'] }),

  // ---- Sunscorch Expanse ----
  'sunscorch:cave': S('Sunken Shafts', 0xffd24a, 'Sunken',
    ['fireDmg', 'goldPct', 'potionPct', 'hp'],
    { name: 'Sakhara\'s Cistern Seal', slot: 'ring', lore: 'Sakhara buries its water and trusts the sand to keep secrets.', flavor: 'The sand keeps nothing. That is the secret.', fixed: { goldPct: 18, hp: 60 }, affixBonus: ['potionPct', 'fireDmg'] }),
  'sunscorch:dungeon': S('The Reliquary of Sand', 0xe8b83a, 'Sand-Sealed',
    ['fireDmg', 'armor', 'hpRegen', 'potionPct'],
    { name: 'The Sun-Crowned Urn', slot: 'chest', lore: 'Reliquaries of sand hold what the sun refused to evaporate.', flavor: 'Grief, mostly. Kept warm.', fixed: { armor: 45, hpRegen: 6 }, affixBonus: ['fireDmg', 'potionPct'] }),

  // ---- Serpent Gorge ----
  'serpentGorge:cave': S('Venomfang Warrens', 0x7ab84a, 'Venomed',
    ['lifeOnHit', 'hp', 'crit', 'movePct'],
    { name: 'Gorgetown\'s Milking Gauntlet', slot: 'helm', lore: 'Gorgetown harvests serpent venom for the whole gorge. Politely.', flavor: 'The serpents are paid in applause.', fixed: { crit: 7, lifeOnHit: 8 }, affixBonus: ['movePct', 'hp'] }),
  'serpentGorge:dungeon': S('The Molting Hollow', 0x9ad05a, 'Molted',
    ['hp', 'armor', 'thorns', 'hpRegen'],
    { name: 'The Serpent\'s Cast-Off Scale', slot: 'chest', lore: 'A serpent leaves a piece of itself every time it grows.', flavor: 'The Hollow is paved with outsized versions of yesterday.', fixed: { armor: 55, hp: 70 }, affixBonus: ['thorns', 'hpRegen'] }),

  // ---- The Whispering Fens ----
  'whisperfen:cave': S('Glowgut Deep', 0x5ab8a8, 'Glowgut',
    ['shadowDmg', 'mana', 'manaRegen', 'goldPct'],
    { name: 'Mourtnmere\'s Echo-Jar', slot: 'amulet', lore: 'The fens repeat everything ever said in them, a season late.', flavor: 'Hold a conversation. Wait a year. Applause.', fixed: { mana: 55, manaRegen: 5 }, affixBonus: ['shadowDmg', 'goldPct'] }),
  'whisperfen:dungeon': S('The Whisper Vault', 0x7a8ad0, 'Vaulted',
    ['shadowDmg', 'crit', 'xpPct', 'lifeOnHit'],
    { name: 'The Vault\'s First Secret', slot: 'ring', lore: 'The vault was built to store one thing: a secret nobody survived telling.', flavor: 'It has been very well kept.', fixed: { shadowDmg: 18, crit: 8 }, affixBonus: ['xpPct', 'lifeOnHit'] }),

  // ---- The Mossmantle ----
  'mossmantle:cave': S('Rootmaw Depths', 0x8ae04a, 'Rootbound',
    ['thorns', 'hp', 'hpRegen', 'movePct'],
    { name: 'Canopyrest\'s Grafting Knife', slot: 'weapon', lore: 'The Mossmantle grew over the road. Canopyrest grew it back.', flavor: 'Both directions at once. That is diplomacy.', fixed: { damagePct: 18, thorns: 12 }, affixBonus: ['movePct', 'hpRegen'] }),
  'mossmantle:dungeon': S('The Chlorite Throne', 0x5fc95a, 'Chlorite',
    ['hpRegen', 'thorns', 'mana', 'xpPct'],
    { name: 'The Throne That Chose Tesc', slot: 'chest', lore: 'The wild does not obey Wildshapers — it borrows them.', flavor: 'This throne filed the paperwork.', fixed: { hp: 90, hpRegen: 7 }, affixBonus: ['thorns', 'mana'] }),

  // ---- The Shifting Dunes ----
  'shiftingDunes:cave': S('Mirrorshaft', 0xcfe8ff, 'Mirrored',
    ['crit', 'movePct', 'goldPct', 'xpPct'],
    { name: 'Mirageport\'s Second Map', slot: 'ring', lore: 'The first map was accurate. The dunes found that rude.', flavor: 'The second one is honest about being wrong.', fixed: { crit: 6, movePct: 8 }, affixBonus: ['goldPct', 'xpPct'] }),
  'shiftingDunes:dungeon': S('The Gilded Tomb', 0xffd24a, 'Gilded',
    ['goldPct', 'damagePct', 'critDmg', 'potionPct'],
    { name: 'The Tomb-Bidder\'s Gavel', slot: 'weapon', lore: 'Everything in the Gilded Tomb is for sale. Including the tomb.', flavor: 'Current highest bidder: the dunes.', fixed: { goldPct: 30, damagePct: 10 }, affixBonus: ['critDmg', 'potionPct'] }),

  // ---- Stormwall Heights ----
  'stormwall:cave': S('Thundervein Caverns', 0xcfb6ff, 'Thunderveined',
    ['lightDmg', 'aspdPct', 'movePct', 'crit'],
    { name: 'Aerie\'s Rest Lightning-Rod', slot: 'weapon', lore: 'Aerie\'s Rest is the only town the storms file flight plans with.', flavor: 'They always clear the chimneys.', fixed: { lightDmg: 22, aspdPct: 14 }, affixBonus: ['movePct', 'crit'] }),
  'stormwall:dungeon': S('The Tempest Spire', 0xa8c8ff, 'Spire-Struck',
    ['lightDmg', 'crit', 'manaRegen', 'damagePct'],
    { name: 'The Word the Sky Said', slot: 'amulet', lore: 'Every stormcaller heard the sky say one word during the Second Skyfall.', flavor: 'Ilyra will not say what it was. Her static hums it.', fixed: { lightDmg: 28, manaRegen: 8 }, affixBonus: ['crit', 'damagePct'] }),

  // ---- The Glass Wastes ----
  'glassWastes:cave': S('Vitreous Warrens', 0xd0f0ff, 'Vitreous',
    ['critDmg', 'armor', 'coldDmg', 'crit'],
    { name: 'Vitrified\'s Reflection Tax', slot: 'ring', lore: 'The glass wastes mirror travelers and keep the reflection as toll.', flavor: 'You have met yourself. Twice. Rude.', fixed: { crit: 9, critDmg: 22 }, affixBonus: ['armor', 'coldDmg'] }),
  'glassWastes:dungeon': S('The Faceted Abyss', 0xa8d8ff, 'Faceted',
    ['coldDmg', 'armor', 'thorns', 'mana'],
    { name: 'The Prism That Refused', slot: 'chest', lore: 'Light went in. The abyss considered it. Light came out — opinionated.', flavor: 'Now it objects to being turned off.', fixed: { armor: 50, mana: 60 }, affixBonus: ['thorns', 'coldDmg'] }),

  // ---- Nightshade Vale ----
  'nightshadeVale:cave': S('Umbral Hollow', 0x8a6aff, 'Umbral',
    ['shadowDmg', 'movePct', 'crit', 'lifeOnHit'],
    { name: 'Ren\'s Unseen Invoice', slot: 'weapon', lore: 'The Guild of Evenings burns its pages after reading. Ren keeps the ash.', flavor: 'Invoice enclosed. You will never see it.', fixed: { shadowDmg: 26, movePct: 8 }, affixBonus: ['crit', 'lifeOnHit'] }),
  'nightshadeVale:dungeon': S('The Black Bloom', 0x6a4aaa, 'Blackbloom',
    ['shadowDmg', 'lifeOnHit', 'hp', 'critDmg'],
    { name: 'The Vale\'s Quiet Bell', slot: 'helm', lore: 'Umberville\'s bell rings only for arrivals the valley approves of.', flavor: 'It has never rung for a departure.', fixed: { hp: 85, shadowDmg: 16 }, affixBonus: ['lifeOnHit', 'critDmg'] }),
};

// Look up a site definition; falls back to a generic wandering-vault site.
export function siteFor(kingdomId, kind) {
  return SITE_LOOT[`${kingdomId}:${kind}`] || null;
}