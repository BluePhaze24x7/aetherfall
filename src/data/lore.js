// All discoverable lore in Aetherfall:
//  - CLASS_LORE: a backstory archive for each of the ten classes
//  - REGION_LORE: a chronicle for each of the 24 kingdoms, found with the village Lorekeeper
//  - CLASS_RELICS: one shrine-borne artifact per class, scattered through the wilds
import { KINGDOMS } from './worldmap.js';

// ---------------------------------------------------------------------------
// Class backstories. Each: intro (shown when chosen), and 3 archive fragments
// discovered by reading the Lorekeeper's class folio in any village.
// ---------------------------------------------------------------------------
export const CLASS_LORE = {
  pyromancer: {
    intro: 'Every pyromancer learns the first law: fire is not a tool, it is a tenant. Serah Voss learned it the hard way — she was nine when the Ember Court\'s grand library burned with her inside her dream, and she woke with the flames listening to her.',
    fragments: [
      { title: 'The Ember Court', text: 'Before the Sundering, the Ember Court kept the realm\'s great Forges burning. Its pyromancers were smiths first, scholars second — heat was a language they argued in. When the Court fell, its last archivist carried nothing out but a coalscribe\'s gloves and the proof that fire answers to a will, not a furnace.' },
      { title: 'The First Binding', text: 'Serah\'s master taught that a flame bound to a soul is a conversation, not a command. Every spell she casts is a sentence mid-argument. The scorch marks on her hands are not burns — they are citations.' },
      { title: 'What Burns Back', text: 'The Ember Court\'s fall was not an accident. The archive\'s final page, which Serah alone remembers, reads: "The fire does not betray us. It merely stops loving us first." She has not slept without a candle since.' },
    ],
  },
  frostwarden: {
    intro: 'Glacier law is simple: what is frozen is owed. Warden Kael of the Silent Expanse has spent forty winters collecting debts from avalanches, and the mountains pay — slowly, and always in weight.',
    fragments: [
      { title: 'The Oath of Stillness', text: 'Frostwardens do not cast ice; they ratify it. A ward engrafted on glacier law lets the warden decide where a winter ends. Kael\'s oath — "I will be the silence between storms" — was spoken once, at the ice gate, and has never been repeated. It only needs to be true.' },
      { title: 'The Thaw Heretics', text: 'Once a year, a rogue sect called the Thaw Heretics melts a sacred glacier "to set the water free." The Wardens have never stopped them. Frozen things keep their debts; melted things forget theirs — and a warden cannot collect from a river.' },
      { title: 'Wintergate', text: 'The legendary staff Wintergate was not carved. It is a finger bone of the first winter, kept cold by disagreement with the sun. Kael carries it the way one carries an apology that is overdue.' },
    ],
  },
  stormcaller: {
    intro: 'Tempests given shape do not ask permission. Ilyra Vane stopped asking the day the sky answered her homework — the thunderclap that followed her answer in class is still ringing somewhere over the Spirelands.',
    fragments: [
      { title: 'The Tempest Tongue', text: 'Stormcallers learn the Tempest Tongue, a language of pressure differentials. Lightning is its most eager speaker. Ilyra\'s earliest surviving sketch is a lightning bolt annotated like a recipe: "more arc, less apology."' },
      { title: 'The Second Skyfall', text: 'When the Second Skyfall tore the clouds open, every stormcaller on the continent heard the sky say one word. Most spent their lives transcribing it. Ilyra claims she already knew the word. She will not say what it was, but her static field hums it.' },
      { title: 'Grounding', text: 'The old discipline teaches that a stormcaller must be grounded — by love, by debt, by routine — or become weather. Ilyra keeps a garden. Nobody has asked what she plants. The lightning, however, has opinions about the tomatoes.' },
    ],
  },
  necromancer: {
    intro: 'The Hollow did not make a deal with Orenthys. It simply stopped denying his invoices. Now he keeps its books: every debt of bone, every arrears of ash, every late payment of breath.',
    fragments: [
      { title: 'The Ledger of the Dead', text: 'Necromancy, Orenthys insists, is accounting. The dead are creditors of the living: they are owed rest, memory, and the correct ending. When a grave is robbed, the balance sheet tears. His skeletons are not slaves — they are auditors.' },
      { title: 'The Bargain\'s Fine Print', text: 'Every necromancer signs something. Orenthys\' contract with the Hollow ran to nine hundred pages, and clause 940 was not a threat but a courtesy: "In the event of your extinction, we will consider you paid in full." He underlines it before every casting.' },
      { title: 'Gravekeeper\'s Contract', text: 'The scythe he carries once reaped grain. The Hollow repossessed it, then gave it back sharper, on the grounds that harvest and requiem are the same verb in two tenses.' },
    ],
  },
  warden: {
    intro: 'The Grove Warden\'s bow was grown, not built — bent from a sapling that chose to be a weapon rather than firewood. Bryn of the Deepwood has never missed. The forest has never forgiven how rarely she shoots.',
    fragments: [
      { title: 'The Elder Compact', text: 'Before there were ranger lodges there was the Elder Compact: beasts would spare the deepwood\'s heartwood, and the deepwood would spare the beasts. Every Grove Warden is the Compact\'s living signature. Bryn\'s is written in arrow fletchings — nine feathers, nine promises.' },
      { title: 'The Hunt That Is Not a Hunt', text: 'A Grove Warden never hunts what the forest has already conceded. When Bryn draws, she is not killing — she is collecting an old debt the animal forgot it owed the grove. The stag spirit that follows her is the Compact\'s witness.' },
      { title: 'Thorncrow\'s Promise', text: 'The bowstring is braided from the last strand of Thorncrow, the hollow tree that taught the first warden to shoot straight. It hums when an arrow is nocked. It has never hummed wrong.' },
    ],
  },
  bloodknight: {
    intro: 'Casswyn of the Crimson Vow traded one cup of her blood for a blade that never asks twice. The oath is simple: it drinks first, she decides later. The debt is not. The debt compounds.',
    fragments: [
      { title: 'The Crimson Vow', text: 'The vow was taken at the Battle of the Nine Bells, when a dying regiment needed a wall that could bleed. Casswyn offered hers. The blade — Oathblade, the veterans called it — accepted, and has been repaying ever since, with interest.' },
      { title: 'The Arithmetic of Thirst', text: 'Blood magic is the only discipline that audits itself: every cast leaves a receipt on the caster. Casswyn keeps a tally carved on her pauldron. It currently reads, in her own cramped hand: "Net positive. Barely. Buy her a good day."' },
      { title: 'Vow of the Crimson Thirst', text: 'Legends say the first blood knight won immortality and lost the ability to refuse a wound. Casswyn disagrees — she says the blade makes refusal impossible, not pain. "There is a difference", she tells no one in particular, "and the difference is the vow."' },
    ],
  },
  templar: {
    intro: 'The Sanctum kept vigil over a god that stopped answering. Brother Aldric kept vigil anyway — because a promise made to the silent is the only kind that cannot be revoked by silence.',
    fragments: [
      { title: 'The Unanswered God', text: 'The god of the Sanctum did not die. It stepped aside — the archives call it "the Adjournment" — and left its last order behind: keep the light lit until called back. Ten generations have kept it lit. Aldric is the tenth. The lamps do not flicker. The faith does.' },
      { title: 'Hope, Forged in Plate', text: 'Templar armor is consecrated by being worn during doubt. The plate that has never doubted is worthless — conviction without contrast is just metal. Aldric\'s armor is dented on the inside. He considers this a decoration.' },
      { title: 'Dawnspeaker, Last Vigil', text: 'The warblade Dawnspeaker rang bells that no longer exist, at hours no longer kept, for a god no longer listening. Aldric hears them anyway. "Vigil", he says, "is a verb. That is the whole doctrine."' },
    ],
  },
  wildshaper: {
    intro: 'The wild does not obey Wildshapers — it borrows them. Tesc the Antlered has been borrowed for eleven years. He has stopped minding. The antlers, at least, are his own.',
    fragments: [
      { title: 'The Borrowing', text: 'Every Wildshaper is borrowed at a crossing place — a place thin between the grove and the storm. The wild takes a shape to walk the world, and the shape gets to walk. Tesc\'s antlers grew through the borrowing. He has decided they are a gift, not a receipt.' },
      { title: 'Voice Between', text: 'The language between antler and root is not words. It is weather with opinions. A Wildshaper does not command the thorn or summon the surge — they agree, in advance, on what the storm will pretend to have decided on its own.' },
      { title: 'Antler of the First Storm', text: 'The first Wildshaper did not wear antlers; they were worn by the forest, who used a walker to reach the sky. Tesc keeps a rubbing of the original antlers in his pack. The rubbing has grown. He has stopped asking about that too.' },
    ],
  },
  arcanist: {
    intro: 'Vael of the Ninth Lens reads the world as an equation and insists on solving it aloud. Reality tolerates this poorly — which is precisely why Vael keeps reading.',
    fragments: [
      { title: 'The Ninth Lens', text: 'Eight lenses showed the world as it was. The Ninth, ground from a fallen star\'s tear, shows the world as it intends to be. Vael carries all nine. The eighth is kept in a lead box, face down, out of politeness to the other eight.' },
      { title: 'Equations of Ruin', text: 'The Arcane discipline holds that every spell is a proof, every casting a citation. Vael\'s dissertation — "On the Instability of Miracles" — was rejected by every academy on the continent for the reason given on each rejection slip: "the math checks out."' },
      { title: 'The Singularity Problem', text: 'Vael\'s forbidden technique is not the pull. It is the argument that follows: that a singularity is a question the universe must answer, and the answer is always less space than the question asked for. Vael tests this every day. The universe, so far, is answering politely.' },
    ],
  },
  duskblade: {
    intro: 'The Duskblade\'s trade is simple: kills are simple. The hard part is being seen. Ren of the Edge of Evening has not been seen in nine years, and the guild has stopped sending reminder notices.',
    fragments: [
      { title: 'The Guild of Evenings', text: 'There is no guild hall. The Guild of Evenings is a correspondence: one page per commission, burned after reading. Ren keeps the ash. "Receipts", she says. "A duskblade without receipts is just a rumor with a knife."' },
      { title: 'Shadowveil Doctrine', text: 'The doctrine has one article: the veil is not invisibility. It is the absence of a reason to be seen. Ren has walked past every guardian on the continent this way — not hidden from their eyes, but from their accounting of what matters.' },
      { title: 'Eveningfall', text: 'The twin blades are named for the two evenings that never end: the one after sunset, and the one before dawn. Ren has witnessed neither. "That", the contract read, "is the point. Close the file."' },
    ],
  },
};

// ---------------------------------------------------------------------------
// Region chronicles — one per kingdom, handed out by that kingdom's
// Lorekeeper when you first speak with them.
// ---------------------------------------------------------------------------
export const REGION_LORE = {
  northwatch: { title: 'The Last Wall', text: 'Northwatch Reach was built by prisoners given a choice: mine the ice or wall it. They walled it. The Jotunn King Hrivan claims the wall was built on his oldest debt — unpaid, he says, since the first winter. The wardens keep his ledger in the hold, and every year add a page of interest in frost.' },
  grimwald: { title: 'Lanterns Against the Living Dark', text: 'The Grimwald was ordinary forest until the deepwood learned to prefer it. Thornhollow strings its lanterns in spirals — the Widow Queen\'s spiders hate spiral light, or love it; even the hedge-witches cannot agree. What everyone agrees on: the lanterns stay lit, and the thorn-choirs stay quiet after dusk.' },
  bargains: { title: 'Everything Has a Price, Especially the Sea', text: 'Saltreach trades in everything — fish, pearl, salvage, secrets. Morveth the Deepbride collects the one currency no ship carries: drowned promises. Sailors pay her in oaths and float home lighter. The town charter, line one: "The sea is also a merchant. Be careful what you sell it."' },
  emberfall: { title: 'The Forge That Would Not Cool', text: 'Emberfall Basin runs on the Pyrrhax vein — a magmaworm the size of a cathedral route, curled around the original forge. Cinderhold mines the heat rather than the rock, and pays the worm in cooled slag it throws back down its throat. Pyrrhax has never once answered. The miners find this rude, and keep going anyway.' },
  spirelands: { title: 'The Prism Sovereign\'s Court', text: 'The Spirelands grow crystal the way wheat grows field — slowly, and in lines. The Prism Sovereign rules from a tower that is less built than convinced into existence. Luminas pays tithes in polished facets. On bright days the whole kingdom argues with its own reflections; the citizens call this "civic duty."' },
  thornwoodMarch: { title: 'The Marches That Remember', text: 'Briargate keeps a hedge-record of every traveler who passes — thorns grow into the shapes of those who walked under. Thornwood, the Hollow Grove, walks the borders at night, checking the record for errors. The village burns no bonfires; the marches provide their own light where the hedges thin.' },
  mirefen: { title: 'The Mire Keeps What It Is Owed', text: 'Fenwatch is built on stilts and patience. The mire gives peat, medicine, and eels — and takes the occasional fool who believes the marsh is shallow. Grahanna, Mother of the Mire, allows the village to exist because bog-oak makes her best furniture. The villagers consider this a warm relationship.' },
  verdantHeart: { title: 'The Heart of the Wilds', text: 'Oakhollow nestles in the Verdant Heart, where the Rootbound Elder remembers every seed that ever fell. The villagers plant in spirals and name each tree after a guest who stayed one night too long — respectfully. The Elder has never asked for a name. The Elder has never needed to.' },
  hearthvale: { title: 'The Realm\'s Memory Lives Here', text: 'Hearthvale keeps no army and claims no throne — it keeps the archive. Every kingdom\'s charter, every debt, every lullaby, burns in the Hearth Forge day and night, so that if Aetherfall ever forgets itself, the capital remembers for it. The waystones were grown from archive-embers. That is why they always know the way home.' },
  stormcoast: { title: 'Gullrock, Where the Sky Collects', text: 'The storm coast\'s people harvest lightning the way farmers harvest rain — eagerly, and while ducking. Skarrn the Tide-Fury holds the strait and taxes every wave that crosses it. Gullrock pays in bells: every bell tolls once when Skarrn is near, and the town has learned to argue in short sentences.' },
  ashespan: { title: 'Ash on the Tongue', text: 'The Ashen Span is what remains of a kingdom that burned so completely the fire left out of habit. Vashtka, Cinder Matriarch, rules the cinders and remembers everything the fire took — she is its only archivist. Ashreach plants gardens in ash-clouds. The harvest tastes of smoke. The harvest does not care.' },
  dunewastes: { title: 'The Sandfang Pharaoh\'s Court', text: 'Zaramed was buried alive with its treasury, and the Sandfang Pharaoh has been ruling the grave ever since — a court of dust, debts, and very old grudges. The living town of Zaramed pays tribute in polished mirrors so the Pharaoh can see herself. "Vanity is a tax," the tomb-tongue reads, "and she is very, very rich."' },
  cragspine: { title: 'Teeth in the Mountain', text: 'Cragspine Marches is the jawline of the continent, and Thane Borug of Teeth rules the fillings. The holds here do not negotiate — they dig in. Every treaty is a tunnel; every border, a load-bearing wall. Borug collects the echoes of oaths spoken in his passes. His hall is the loudest quiet place in Aetherfall.' },
  skarnweld: { title: 'The Sky-Shatterer\'s Anvil', text: 'Skarnweld Peaks are the anvil on which the mountains were hammered. Kazgor the Sky-Shatterer works the peak oaths — oaths broken in high places echo down, and he breaks them further, for sport. Skarnhold mines storm-iron from the old strikes. The miners leave a hammer on the anvil each solstice. Kazgor has never once used it. He keeps it warm.' },
  palesteppe: { title: 'The Hoar-Stag\'s Pasture', text: 'The Pale Steppe belongs to the Hoar-Stag, and the Steppe knows it — the grass grows longer where it walks, and the wind keeps its pace. Windmere\'s herders pay the pasture in silence: one hour per head of cattle, observed exactly. The Hoar-Stag has never asked for more. It has never needed to.' },
  hollowreach: { title: 'The Sovereign of Little Deaths', text: 'Duskhollow sits where the light goes to lie down. The Pale Sovereign rules the reaching dark and collects the little deaths — last fires, last lullabies, last looks back. Duskhollow pays in lanterns, which the Sovereign finds hilarious. The town finds this encouraging. Both sides are wrong about that.' },
  sunscorch: { title: 'Noon Forever', text: 'The Sunscorch Expanse has not seen sunset in eleven years. Sakhara, the Ashen Caliph, holds the noon hostage — or the noon holds Sakhara; the calendars disagree. The Expanse\'s people sleep in shifts and measure wealth in shade. The Caliph\'s treasury is a single, perfect, unbroken shadow. It is not large enough for two.' },
  serpentGorge: { title: 'The Quetzal\'s Ledger of Feathers', text: 'Serpent Gorge steams green under a ceiling of cloud, and the Quetzal Sovereign keeps the gorge\'s ledger in feathers — one per promise made within its sound. Gorgetown pays in songs. The Sovereign has not sung in three hundred years, but it hums when the town is honest, and the town makes a point of being honest, loudly.' },
  whisperfen: { title: 'The Drowned Choir', text: 'The Whispering Fens are the estuary of every prayer ever lost at sea. Mourtnmere hears them — the Drowned Choir sings at low tide, and the fen-folk answer in kind, verse for verse, until the tide forgives the debt. The village bell has no clapper. It does not need one.' },
  mossmantle: { title: 'The Canopy Republic', text: 'Canopyrest lives thirty meters up, where the Queen of a Thousand Boughs grants leases by letting light through. Mossmantle law: no branch without permission, no fire without apology, no descent without news. The Queen has never been seen. Her leaves, however, write back.' },
  shiftingDunes: { title: 'The Golden Idol\'s Appetite', text: 'Mirageport trades in mirages — literally: bottled, catalogued, and sold. The Shifting Dunes move to whatever the Golden Idol desires, and the Idol desires whatever is most convincingly wanted. The port\'s greatest trick, performed nightly, is making the Idol want the port to stay exactly where it is.' },
  stormwall: { title: 'The Thunder Monarch\'s Roost', text: 'Stormwall Heights is the continent\'s highest shelf, and Volkanur the Thunder Monarch roosts on its edge. Aerie\'s Rest pays tribute in static — every kite, every rubbed amber, every angry cat. In return the heights never freeze and never flood. The arrangement is old, loud, and improving.' },
  glassWastes: { title: 'The Prismatic Devourer', text: 'The Glass Wastes are what a prayer becomes when it is answered too completely. Vitrified — the glass town — was once a kingdom; now it is a reflection that remembers being one. The Prismatic Devourer eats light and excretes beauty. Vitrified sells the excreta. Everyone agrees this is fine. Nobody agrees it is fine.' },
  nightshadeVale: { title: 'Umberville, Population: Everyone', text: 'Nightshade Vale grows the deepwood\'s oldest shadow, and Nightmaress — the vale\'s shy sovereign — wears every shadow that is cast within it. Umberville is the only town in Aetherfall that is never dark, because the shadows all leave at noon to visit. They come back before dusk. They always do.' },
};

// Dev-time guard: every kingdom must have a chronicle.
{
  const missing = KINGDOMS.filter((k) => !REGION_LORE[k.id]).map((k) => k.id);
  if (missing.length) console.warn('[lore] missing region chronicles:', missing.join(', '));
}

export function chronicleFor(kingdomId) {
  return REGION_LORE[kingdomId] || { title: 'Unwritten', text: 'This kingdom\'s chronicle has not been written. Perhaps you will be the author.' };
}

// ---------------------------------------------------------------------------
// Class relics — one shrine per class, deterministically scattered through
// the wilds. Discovering a relic shrine unlocks that class's lore archive in
// the journal (J), and grants a small gold + XP tribute.
// ---------------------------------------------------------------------------
export const CLASS_RELICS = {
  pyromancer: { name: 'The Coalscribe\'s Gloves', kingdom: 'emberfall', lore: 'Ember Court relic. The cuffs still smell of the grand library.' },
  frostwarden: { name: 'Wintergate\'s Oath-Stone', kingdom: 'northwatch', lore: 'A finger bone of the first winter, kept cold by disagreement with the sun.' },
  stormcaller: { name: 'The Tempest Transcription', kingdom: 'stormcoast', lore: 'One page of the sky\'s single word, annotated in lightning.' },
  necromancer: { name: 'Clause Nine Hundred Forty', kingdom: 'hollowreach', lore: 'The courtesy clause. "In the event of your extinction, we will consider you paid in full."' },
  warden: { name: 'The Compact\'s Ninth Feather', kingdom: 'grimwald', lore: 'One of nine promises, written in fletching, kept by the deepwood.' },
  bloodknight: { name: 'The Tally Pauldron', kingdom: 'cragspine', lore: '"Net positive. Barely. Buy her a good day."' },
  templar: { name: 'The Adjournment Notice', kingdom: 'hearthvale', lore: 'The god\'s resignation letter, filed and never acted upon.' },
  wildshaper: { name: 'The Borrowing Rubbing', kingdom: 'mossmantle', lore: 'A rubbing of the first antlers. It has grown. Do not ask.' },
  arcanist: { name: 'The Rejection Slip', kingdom: 'spirelands', lore: '"the math checks out." — every academy on the continent.' },
  duskblade: { name: 'The Last Receipt', kingdom: 'dunewastes', lore: 'Ash of a burned commission. A duskblade without receipts is just a rumor with a knife.' },
};

// Relic shrine placement: which kingdoms host a shrine (one per class).
// Derived once; deterministic per save.
export function relicKingdomIds() {
  return Object.values(CLASS_RELICS).map((r) => r.kingdom);
}

// Which class relic belongs to a given kingdom ( kingdoms can host at most
// one relic in the current table; the function tolerates multiples).
export function relicsInKingdom(kingdomId) {
  return Object.entries(CLASS_RELICS).filter(([, r]) => r.kingdom === kingdomId);
}

// Classes whose archive the journal can show for the player: your own class
// plus 2 others per relic discovered (so exploration feeds out-of-class lore).
export function readableClasses(relicsFound, playerClassId) {
  const set = new Set([playerClassId]);
  for (const cls of Object.keys(relicsFound || {})) set.add(cls);
  return set;
}

export const LORE_TOTAL = Object.keys(CLASS_LORE).length + KINGDOMS.length;