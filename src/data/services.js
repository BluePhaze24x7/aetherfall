// Village services: every village runs a merchant, a blacksmith forge and a
// healer shrine. Wares are derived from the kingdom's biomes so no two
// regions stock the same shelves — flavor items with gold costs and effects.
//
// Merchant goods are instant consumables/blessings; the blacksmith sells
// timed forging buffs; the healer sells restorative rites. Costs scale
// gently with the kingdom tier.

const DEFAULT = {
  merchant: {
    name: 'Wandering Trader',
    label: 'Merchant — regional wares (F)',
    goods: [
      { id: 'trailRations', name: 'Trail Rations', cost: 25, desc: 'Restore 30% health and mana.', effect: { hpPct: 0.3, manaPct: 0.3 } },
    ],
  },
  smith: {
    name: 'Forgekeeper',
    label: 'Blacksmith — whetstones & tempering (F)',
    buffs: [
      { id: 'whetstone', name: 'Whetstone Oil', cost: 60, desc: '+20% weapon damage for 120s.', buff: 'whetstone', seconds: 120 },
      { id: 'ironhide', name: 'Ironhide Temper', cost: 80, desc: '+25% armor for 120s.', buff: 'ironhide', seconds: 120 },
    ],
  },
  healer: {
    name: 'Shrine Keeper',
    label: 'Healer — restorative rites (F)',
    rites: [
      { id: 'mend', name: 'Rite of Mending', cost: 35, desc: 'Fully restore health and mana.', effect: { hpPct: 1, manaPct: 1 } },
      { id: 'blessing', name: 'Wellspring Blessing', cost: 90, desc: 'Regenerate 3× health & mana for 90s.', buff: 'wellspring', seconds: 90 },
    ],
  },
};

// region-flavored goods keyed by kingdom id
const REGIONS = {
  northwatch: {
    merchant: { name: 'Frostbrook Provisions', label: 'Ice-fisher\u2019s stall — wares (F)', goods: [
      { id: 'emberRootTea', name: 'Emberroot Tea', cost: 30, desc: 'Warmth in a cup: restore 40% mana.', effect: { manaPct: 0.4 } },
      { id: 'jotunnJerky', name: 'Jotunn Jerky', cost: 35, desc: 'Chew for hours, heal for minutes: +45% health.', effect: { hpPct: 0.45 } },
    ] },
    smith: { name: 'Hrivan\u2019s Anvil', label: 'Frostsmith — northern steel (F)', buffs: [
      { id: 'whetstone', name: 'Rimefall Whetstone', cost: 65, desc: '+20% weapon damage for 120s.', buff: 'whetstone', seconds: 120 },
      { id: 'hoarfrostPlate', name: 'Hoarfrost Plate Polish', cost: 85, desc: '+25% armor for 120s.', buff: 'ironhide', seconds: 120 },
    ] },
    healer: { name: 'Shrine of Still Waters', label: 'Healer — still waters (F)', rites: [
      { id: 'mend', name: 'Rite of Still Waters', cost: 35, desc: 'Fully restore health and mana.', effect: { hpPct: 1, manaPct: 1 } },
      { id: 'breath', name: 'Breath of the North', cost: 90, desc: 'Regenerate 3× health & mana for 90s.', buff: 'wellspring', seconds: 90 },
    ] },
  },
  grimwald: {
    merchant: { name: 'Lantern Market', label: 'Lantern market — wares (F)', goods: [
      { id: 'glowcapSalve', name: 'Glowcap Salve', cost: 30, desc: 'Spore-light knit flesh: +40% health.', effect: { hpPct: 0.4 } },
      { id: 'mothDust', name: 'Moreshade Moth Dust', cost: 30, desc: 'Dreams of clarity: +40% mana.', effect: { manaPct: 0.4 } },
    ] },
    smith: { name: 'Thornfor', label: 'Thornsmith — deepwood iron (F)', buffs: [
      { id: 'whetstone', name: 'Briar Sharpening', cost: 60, desc: '+20% weapon damage for 120s.', buff: 'whetstone', seconds: 120 },
      { id: 'barkplate', name: 'Barkplate Binding', cost: 80, desc: '+25% armor for 120s.', buff: 'ironhide', seconds: 120 },
    ] },
    healer: { name: 'Green Vigil', label: 'Healer — green vigil (F)', rites: [
      { id: 'mend', name: 'Vigil of Leaves', cost: 35, desc: 'Fully restore health and mana.', effect: { hpPct: 1, manaPct: 1 } },
      { id: 'sapblood', name: 'Sapblood Tonic', cost: 90, desc: 'Regenerate 3× health & mana for 90s.', buff: 'wellspring', seconds: 90 },
    ] },
  },
  mirefen: {
    merchant: { name: 'Fenwatch Flotsam', label: 'Stilt market — wares (F)', goods: [
      { id: 'mireTonic', name: 'Fenwatch Tonic', cost: 28, desc: 'Bitter, green, effective: +40% health.', effect: { hpPct: 0.4 } },
      { id: 'dusklureOil', name: 'Dusklure Oil', cost: 32, desc: 'The fog parts for your mind: +40% mana.', effect: { manaPct: 0.4 } },
    ] },
    smith: { name: 'Mud&Marl Forge', label: 'Healer-forged marsh steel (F)', buffs: [
      { id: 'whetstone', name: 'Peat-Quench Oil', cost: 60, desc: '+20% weapon damage for 120s.', buff: 'whetstone', seconds: 120 },
      { id: 'bogplate', name: 'Bog-Iron Plating', cost: 80, desc: '+25% armor for 120s.', buff: 'ironhide', seconds: 120 },
    ] },
    healer: { name: 'Sunken Chapels', label: 'Healer — sunken chapels (F)', rites: [
      { id: 'mend', name: 'Rite of Rising Water', cost: 35, desc: 'Fully restore health and mana.', effect: { hpPct: 1, manaPct: 1 } },
      { id: 'lotus', name: 'Lotus Breath', cost: 90, desc: 'Regenerate 3× health & mana for 90s.', buff: 'wellspring', seconds: 90 },
    ] },
  },
  emberfall: {
    merchant: { name: 'Cinder Bazaar', label: 'Cinder bazaar — wares (F)', goods: [
      { id: 'ashApple', name: 'Ash Orchards Apple', cost: 30, desc: 'Grown in warm ash: +40% health.', effect: { hpPct: 0.4 } },
      { id: 'pyreWine', name: 'Pyre Wine', cost: 34, desc: 'Liquid courage: +40% mana.', effect: { manaPct: 0.4 } },
    ] },
    smith: { name: 'Dragonsleep Forge', label: 'Masterforge — dragon-shadow steel (F)', buffs: [
      { id: 'whetstone', name: 'Cinder Tempering', cost: 70, desc: '+20% weapon damage for 120s.', buff: 'whetstone', seconds: 120 },
      { id: 'scaleplate', name: 'Dragonscale Temper', cost: 95, desc: '+25% armor for 120s.', buff: 'ironhide', seconds: 120 },
    ] },
    healer: { name: 'Warm Spring', label: 'Healer — warm spring (F)', rites: [
      { id: 'mend', name: 'Rite of the Spring', cost: 35, desc: 'Fully restore health and mana.', effect: { hpPct: 1, manaPct: 1 } },
      { id: 'phoenixTears', name: 'Phoenix Tears', cost: 100, desc: 'Regenerate 3× health & mana for 90s.', buff: 'wellspring', seconds: 90 },
    ] },
  },
  dunewastes: {
    merchant: { name: 'Ashreach Cistern', label: 'Cistern market — water is currency (F)', goods: [
      { id: 'cisternFlask', name: 'Cistern Water', cost: 45, desc: 'Priced like gems, heals like it: +50% health.', effect: { hpPct: 0.5 } },
      { id: 'dateCakes', name: 'Date & Salt Cakes', cost: 30, desc: ' caravan staple: +35% health, +15% mana.', effect: { hpPct: 0.35, manaPct: 0.15 } },
    ] },
    smith: { name: 'Zaramed Armory', label: 'Blacksmith — dune steel (F)', buffs: [
      { id: 'whetstone', name: 'Sun-Heat Quench', cost: 65, desc: '+20% weapon damage for 120s.', buff: 'whetstone', seconds: 120 },
      { id: 'duneplate', name: 'Dunalite Plating', cost: 90, desc: '+25% armor for 120s.', buff: 'ironhide', seconds: 120 },
    ] },
    healer: { name: 'Cistern Chapel', label: 'Healer — cistern chapel (F)', rites: [
      { id: 'mend', name: 'Rite of Deep Water', cost: 35, desc: 'Fully restore health and mana.', effect: { hpPct: 1, manaPct: 1 } },
      { id: 'coolBreeze', name: 'Night Breeze Anointing', cost: 90, desc: 'Regenerate 3× health & mana for 90s.', buff: 'wellspring', seconds: 90 },
    ] },
  },
  hearthvale: {
    merchant: { name: 'The Grand Bazaar', label: 'Royal quartermaster — wares (F)', goods: [
      { id: 'royalRations', name: 'Royal Rations', cost: 40, desc: 'The capital\u2019s finest: +45% health, +25% mana.', effect: { hpPct: 0.45, manaPct: 0.25 } },
      { id: 'veteranElixir', name: 'Veteran\u2019s Elixir', cost: 60, desc: 'What the guard drinks before the watch: +60% mana.', effect: { manaPct: 0.6 } },
    ] },
    smith: { name: 'Royal Armory', label: 'Royal armorer — the realm\u2019s steel (F)', buffs: [
      { id: 'whetstone', name: 'Royal Whetstone', cost: 75, desc: '+20% weapon damage for 120s.', buff: 'whetstone', seconds: 120 },
      { id: 'guardplate', name: 'Guard\u2019s Temper', cost: 100, desc: '+25% armor for 120s.', buff: 'ironhide', seconds: 120 },
    ] },
    healer: { name: 'Cathedral of the Flame', label: 'Healer — cathedral (F)', rites: [
      { id: 'mend', name: 'Rite of the Flame', cost: 30, desc: 'Fully restore health and mana.', effect: { hpPct: 1, manaPct: 1 } },
      { id: 'benison', name: 'Flame Benison', cost: 85, desc: 'Regenerate 3× health & mana for 90s.', buff: 'wellspring', seconds: 90 },
    ] },
  },
  serpentGorge: {
    merchant: { name: 'Gorgetown Cliff Market', label: 'Cliff market — wares (F)', goods: [
      { id: 'skyPlum', name: 'Sky Plums', cost: 32, desc: 'Grown on ledges no goat would risk: +40% health.', effect: { hpPct: 0.4 } },
      { id: 'venomAntidote', name: 'Antidote Cordial', cost: 38, desc: 'Clears the head and the humors: +40% mana.', effect: { manaPct: 0.4 } },
    ] },
    smith: { name: 'Laddersmith', label: 'Blacksmith — ladder-forged steel (F)', buffs: [
      { id: 'whetstone', name: 'Gorge-Grind Oil', cost: 65, desc: '+20% weapon damage for 120s.', buff: 'whetstone', seconds: 120 },
      { id: 'cliffplate', name: 'Cliff-Iron Buckling', cost: 90, desc: '+25% armor for 120s.', buff: 'ironhide', seconds: 120 },
    ] },
    healer: { name: 'Canopy Shrines', label: 'Healer — canopy shrines (F)', rites: [
      { id: 'mend', name: 'Rite of High Rain', cost: 35, desc: 'Fully restore health and mana.', effect: { hpPct: 1, manaPct: 1 } },
      { id: 'boughbalm', name: 'Bough Balm', cost: 90, desc: 'Regenerate 3× health & mana for 90s.', buff: 'wellspring', seconds: 90 },
    ] },
  },
};

export const REGION_SERVICES = { ...REGIONS, default: DEFAULT };

// The three services every village runs, in interaction order.
export const SERVICE_KINDS = ['merchant', 'smith', 'healer'];