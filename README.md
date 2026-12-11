# Aetherfall

A Diablo-style action RPG built from scratch with **Three.js** — no game-engine,
no asset files. Every model, texture, sound effect, and musical ambience is
generated procedurally in code.

![genre](https://img.shields.io/badge/genre-Action%20RPG-a87bff) ![stack](https://img.shields.io/badge/stack-Three.js%20%2B%20Vite-4aa8ff)

## Quick start

```bash
npm install
npm run dev        # serve on http://localhost:5173
npm run build      # production build into dist/
```

## The world

You begin in **Hearthvale**, a hand-crafted town hub: a runed plaza, a glowing
aether font, lantern-lit huts, a Hearth Forge that refills your flasks, and
a ring of portals into the wilds.

### Overworld regions

Three vast, procedurally seeded **overworld regions** sit on rolling height
terrain you can traverse freely:

| Region | Flavor | Guardian |
|---|---|---|
| Verdant Heart | An ancient forest of glowing mushrooms, fireflies and a still pond | Rootbound Elder, Heart of the Wilds |
| Mirefen Mire | A poison-swathed bog: mist, reeds, dead trees and damaging pools | Grahanna, Mother of the Mire |
| Skarnweld Peaks | Ridged crags, snow and pines — with **three cave entrances** | Kazgor the Sky-Shatterer |

Each region keeps one seed per save, so its layout, loot spawns and chests are
stable across visits; cleared enemy groups and opened chests stay that way.
The peaks hide **cave interiors** (Skarnroot Warrens, Embershaft Hollow, the
Whispering Deep) — room-chain warrens with crystal light, hoards, and the
mini-boss *Skarnshard, Keeper of the Deep*.

Region guardians unseal the next portal: forest → swamp → peaks → the Rift of
Depths.

### The Rift of Depths

Beyond the sealed fourth portal lie **procedurally generated dungeons** —
rooms and tunnels carved from a seeded RNG, so every run is a different layout:

| Depth | Realm | Guardian |
|---|---|---|
| I | The Gloomfen Hollow | Thornwood, the Hollow Grove |
| II | The Emberdeep Catacombs | Moloch, the Ashen Tyrant |
| III | The Stormspire Ruins | Morrigan, Queen of Static |

Depths unlock by defeating the previous realm's guardian (deeper runs scale
enemy health, damage and loot quality). Elites wander the maps with modifiers
(Swift, Warded, Ember-touched, Rime-bound, Vengeful, Mirror Image).

## Classes & skill families

Five classes, four skills each (unlocked by leveling; skills gain ranks every
few levels):

- **Pyromancer** — Fireball → Meteor → Cinder Step → Immolation
- **Frostwarden** — Frostbolt → Glacial Nova → Ice Shroud → Blizzard
- **Stormcaller** — Chain Lightning → Thunderclap → Spark Step → Static Field
- **Necromancer** — Soul Harvest → Raise Threshold (skeleton minions) → Corpse Burst → Blood Rite
- **Grove Warden** — Piercing Shot → Multishot → Bind Roots → Spirit Companion (spectral stag)

## Genre systems

- **Loot**: 6 equipment slots, 4 rarities (Normal / Magic / Rare / **Legendary**),
  ~19 affixes, hand-written named legendaries with lore. Rarity light-beams,
  gold and flask drops, item tooltips with affix rolls.
- **Progression**: XP curve, level-ups, skill ranks, unlocked depths, autosave
  to `localStorage` (continue from the title screen).
- **Combat**: click-to-move / click-to-attack, hold-LMB streaming, crits,
  armor mitigation, life-on-hit, thorns, crowd control (chill / root / freeze),
  damage numbers, screen shake, knockback, summons.
- **Enemies**: 5 mob archetypes with distinct AI (melee, kiting casters,
  chargers, swarm wisps) plus 3 multi-phase bosses with enrage and arena slam.
- **Audio**: 100% synthesized WebAudio — spell SFX, UI feedback, and adaptive
  ambient pads per area. No audio files.

## Controls

| Input | Action |
|---|---|
| Left mouse (click / hold) | Move. Click an enemy to attack it. |
| 1 2 3 4 | Cast class skills at the cursor |
| Q / E | Health / mana flask |
| I | Inventory & equipment |
| Space | Return to Hearthvale |
| Mouse wheel | Zoom |
| M | Mute |
| Esc | Pause / save & quit |

## Architecture notes

- `src/core` — render loop, isometric camera rig (zoom, shake, raycast), input, synth audio
- `src/world` — town, seeded dungeon generator (rooms/tunnels/instances), effects pools, noise
- `src/entities` — procedural low-poly models, player, enemies + AI, projectiles, minions, loot drops, chests
- `src/systems` — skills, loot generation, save/load, game orchestration
- `src/ui` — HUD (orbs, skill bar, panels), screens (title/select/death/pause)

Everything renders in one WebGL scene with pooled particles (custom shader),
instanced cave walls, and additive-blend spell FX.

## Known limitations

- Session-only balance tuning; enemy count per dungeon is fixed by depth.
- No controller support; keyboard + mouse only.
- Saves store one character slot.