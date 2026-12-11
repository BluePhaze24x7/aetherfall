# Aetherfall

A Diablo-style action RPG built from scratch with **Three.js** — no game-engine,
no asset files. Every model, texture, sound effect, and musical ambience is
generated procedurally in code.

![genre](https://img.shields.io/badge/genre-Action%20RPG-a87bff) ![stack](https://img.shields.io/badge/stack-Three.js%20%2B%20Vite-4aa8ff) ![world](https://img.shields.io/badge/world-24%20kingdoms-59c98a)

## Quick start

```bash
npm install
npm run dev        # serve on http://localhost:5173
npm run build      # production build into dist/
```

## The world

The continent of **Aetherfall** is a seamless, walkable land of
**24 authored kingdoms**, each the size of a small realm, laid out on a 6×4
grid. Borders fade into one another — you can walk from the frozen coasts of
Northwatch Reach to the Glass Wastes without a single loading screen.

Every kingdom has:

- **A town or village** (holds, hamlets, camps…) laid out around a central
  hearth and plaza, with roads fanning out to every landmark. Each village has
  a hearth that refills flasks, a notice board, an attunable **waystone**, and
  a full service row: a **market stall**, a **blacksmith forge** and a
  **healing shrine**. Every region stocks its own wares — northern tea in
  Northwatch, fen-glass trinkets in Mirefen, phoenix relics in Emberfall —
  along with smith buffs (whetstone damage, plate armor polishing) and
  restorative rites.
- **Two biomes** blended across its terrain (tundra, snowfield, deepwood,
  marsh, volcanic, desert, alpine, crystal field, rainforest, coast and more),
  each with its own props, hazards and weather — snow, ash, mist, rain or
  drifting spores.
- **Fishing and bounties.** Lake kingdoms hide a shoreline lake with a
  fisher's hut; press **F** at the water's edge to cast a line and play the
  strike-timing minigame. Every biome stocks its own **46 fish species** —
  logged in the *Angler's Codex* journal tab — and each lake kingdom posts a
  one-time **angler's bounty** on its village notice board.
- **Biome-fitting monsters.** Mob families are authored per kingdom and gated
  by biome: undead and beasts roam the frosthold, plant terrors the deepwood,
  constructs the spires, elementals the ash.
- **A guardian boss** roaming its shrine arena, plus escalating **tier**
  (1–4) that scales monsters, loot and dungeon depth.
- **A hidden cave** and a **themed dungeon** tucked into the wilds behind
  stone archways. Each site has its own **theme** — and each drops
  **site-exclusive loot**: named legendaries and themed affixes that cannot
  roll anywhere else in Aetherfall (the cave miniboss always yields one;
  chest drops favor the site's pool). Tooltips mark exclusives with
  *"Exclusive to: <theme>"*.

Roads of packed earth connect neighboring villages, treasure chests dot the
wilds, and legacy **gateway portals** circle the capital, Hearthvale, into the
original three wilds and the Abyssal Rift depths.

### Fast travel

Attune a waystone by standing at it in any village square. Press **F** near a
waystone (or **Tab** to open the world map) to hop between every kingdom
you've attuned. Progress — guardians felled, chests opened, cleared spawns —
persists per kingdom.

Press **Tab** anytime in the overworld for **The Sundered Realms** map:
all 24 kingdoms with towns, tiers, biomes, guardian status, attuned waystones
and your current position.

## Classes & skill families

Ten classes, four skills each (unlocked by leveling; skills gain ranks every
few levels):

| Class | Weapon | Skills |
|---|---|---|
| **Pyromancer** | staff | Fireball → Meteor → Cinder Step → Immolation |
| **Frostwarden** | staff | Frostbolt → Glacial Nova → Ice Shroud → Blizzard |
| **Stormcaller** | orb | Chain Lightning → Thunderclap → Spark Step → Static Field |
| **Necromancer** | scythe | Soul Harvest → Raise Threshold → Corpse Burst → Blood Rite |
| **Grove Warden** | bow | Piercing Shot → Multishot → Bind Roots → Spirit Companion |
| **Blood Knight** | sword | Sanguine Bolt → Sanguine Nova → Crimson Ward → Bloodletting |
| **Templar** | sword | Smite → Sanctify → Aegis → Judgement |
| **Wildshaper** | staff | Thornlash → Verdant Surge → Bestial Form → Wrath of Groves |
| **Arcanist** | orb | Arcane Force → Spellweave → Mana Form → Singularity |
| **Duskblade** | sword | Umbral Strike → Fan of Knives → Shadow Veil → Eclipse Step |

## Lore & discovery

Every class and every kingdom has a story, and the world hides all 34 of them:

- **Class backstories** — each of the 10 classes has an intro plus a three-
  fragment folio (origin, discipline, and the fate of their legendary relic).
  Your own class is readable from the start; the other nine unlock when you
  find their **relic shrine**.
- **Chronicles** — every kingdom has a chronicle. Speak with the robed
  **Lorekeeper** beside each village's notice board to record it.
- **Relic shrines** — one ancient shrine per class is scattered through the
  wilds of the kingdom its relic belongs to (glowing crystal over a ruined
  pedestal, colored to the class's element). Walk close to claim the relic.
- **The Chronicle of Aetherfall** — press **J** anywhere to open the lore
  journal: Regions and Classes tabs, discovery counters, and full texts.
  Everything you discover is saved with your character.

## Genre systems

- **Loot**: 6 equipment slots, 4 rarities (Normal / Magic / Rare /
  **Legendary**), ~19 affixes, named legendaries with lore — weapon bases and
  legend pools are **class-aware** (a Duskblade's legendary drop wants a
  Duskblade). Rarity light-beams, gold and flask drops, rich tooltips.
- **Site-exclusive loot**: all 48 caves and dungeons (24 kingdoms × 2) have
  unique themes — from the *Rimerock Deep* to the *Molting Hollow* — with
  their own signature legend, affix pool and color, guaranteed from the
  site's miniboss and favored on chest drops.
- **Progression**: XP curve, level-ups, skill ranks, kingdom guardian
  progress, autosave to `localStorage` (continue from the title screen).
- **Combat**: click-to-move / click-to-attack, hold-LMB streaming, crits,
  armor mitigation, life-on-hit, thorns, shields, crowd control (chill /
  root / freeze), damage numbers, element-tinted hit sparks, screen shake,
  knockback, summons, and death animations (creatures sink away, elites pop
  a soul-ring, bosses explode).
- **Enemies**: 30+ mob archetypes across 11 families with distinct AI
  (melee, kiting casters, chargers, swarm wisps, archers) plus a guardian
  boss per kingdom and multi-phase legacy bosses with enrage and arena slams.
  Bodies are layered procedural rigs — jointed limbs, horns, pauldrons,
  snouts and tails, crystal golems, orbiting caster motes — with animated
  gaits, per-instance color variation and personal glow.
- **Audio**: 100% synthesized WebAudio — spell SFX, UI feedback, and adaptive
  ambient pads per area. No audio files.
- **Fishing**: every kingdom holds procedurally placed water — glacial lakes,
  poison fens, desert oases, lava pools and seacoast inlets — each with a
  fisher's shack on the shore. Walk up and press **F** to cast; a sweeping
  timing bar opens the strike window and landing a perfect hit doubles the
  purse. 46 species across 14 biome tables (common → **legendary**, e.g. the
  Aurora Trout and Kraken Fry), each with its own blurb; catches feed the
  **Angler's Codex** journal tab (J) and persist across saves.
- **Achievements**: 28 "deeds" spanning combat, levels, guardians, dungeon
  depth, waystones, treasure, lore, legendaries, wealth, fishing, and
  playtime.
  Unlock toasts slide in under the minimap; press **P** for the full
  Deeds panel with progress bars. Every unlocked deed can be **shared with
  friends** — native share sheet on supported devices (📣), clipboard
  fallback on desktop, or a rendered PNG share card (🖼️). Achievements
  persist in your save.
- **Mapping**: a live round **minimap** tracks landmarks and threats —
  village hub, waystone, cave/dungeon entrances, the guardian shrine,
  unopened **treasure** caches, undiscovered **relic** shrines, **fishing
  waters**, and nearby enemies (orange dots, elites in red, bosses as red
  triangles). Press **T**
  for the expanded continent map: every kingdom you've walked, scroll to
  zoom, POI labels, and a full legend. Off-screen points of interest clamp
  to the minimap rim so treasures and quests are always findable.

## Controls

The game plays with **mouse & keyboard** or an **Xbox-style controller** —
both are supported at the same time, hot-pluggable.

### Keyboard & mouse

| Input | Action |
|---|---|
| Left mouse (click / hold) | Move. Click an enemy to attack it. |
| W A S D | Direct 8-way movement (screen-relative) |
| 1 2 3 4 | Cast class skills at the cursor |
| Q / E | Health / mana flask |
| I | Inventory & equipment |
| Space | Return to town |
| F | Waystone travel (near a waystone) · fish at water's edge · Space to strike |
| Tab | World map (in the overworld) |
| T | Expanded map — landmarks, treasure & quest indicators |
| J | Lore journal — chronicles, relics, class folios |
| P | Achievements — Deeds panel with sharing |
| Mouse wheel | Zoom |
| M | Mute |
| Esc | Close menus / pause |

### Controller (standard / Xbox mapping)

| Input | Action |
|---|---|
| Left stick / D-pad | Move |
| Right stick | Aim (steers the cursor for skills & attacks) |
| A | Confirm / interact (waystone travel) |
| B | Back — closes any menu or overlay |
| X / Y | Skills 1 / 2 |
| RB / LB | Skills 3 / 4 |
| RT (or LT) | Move / attack (hold to stream) |
| L3 / R3 | Health / mana flask |
| View | Expanded map |
| Start | Pause |

## Architecture notes

- `src/core` — render loop, isometric camera rig (zoom, shake, raycast), input, synth audio
- `src/world` — kingdom builder (global terrain noise + continental border blending + streaming), village and town generators, seeded dungeon generator, prop/tree instancing, effects pools, noise
- `src/entities` — procedural low-poly models, player, enemies + AI, projectiles, minions, loot drops, chests
- `src/systems` — skills (40+ impls), class-aware loot generation, save/load, game orchestration
- `src/data` — 10 classes, 24 kingdoms, 14 biomes, 30+ mobs, guardians, item bases/legends
- `src/ui` — HUD (orbs, skill bar, panels, waystone menu, world map), screens (title/select/death/pause)

Everything renders in one WebGL scene with pooled particles (custom shader),
instanced props and walls, and additive-blend spell FX. The overworld streams
kingdom cells as you cross borders, preserving your position so walking the
continent never breaks stride.

## Known limitations

- Saves store one character slot.
- No controller support; keyboard + mouse only.
- Kingdom interiors (village buildings) are exterior-only.