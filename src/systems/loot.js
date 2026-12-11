// Ground loot: gold coins, potions, items as glowing drops with rarity beams.
import * as THREE from 'three';
import { generateItem } from '../data/items.js';
import { RNG } from '../utils/rng.js';

const RARITY_BEAM = { normal: 0xaaaaaa, magic: 0x4466ff, rare: 0xcccc33, legendary: 0xff8822 };

let beamGeo = null, coinGeo = null, flaskGeo = null;
function geos() {
  if (!beamGeo) {
    beamGeo = new THREE.CylinderGeometry(0.08, 0.22, 4, 8, 1, true);
    coinGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12);
    flaskGeo = new THREE.SphereGeometry(0.24, 10, 10);
  }
}

export class LootSystem {
  constructor(game) {
    this.game = game;
    this.drops = [];
  }

  spawnItem(x, z, opts = {}) {
    geos();
    // rngLocal only exists inside generated areas; fall back for town/overworld drops
    const rng = this.game.rngLocal || new RNG(`loot:${Date.now()}:${Math.random()}`);
    const classId = this.game.player?.def?.id || null;
    const item = generateItem(rng, { ...opts, classId });
    const rarity = item.rarity;

    const g = new THREE.Group();
    const color = RARITY_BEAM[rarity] || 0xffffff;

    // item core
    let core;
    if (item.slot === 'weapon') core = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), new THREE.MeshStandardMaterial({ color: 0xcabfa8, emissive: color, emissiveIntensity: 0.5 }));
    else if (item.slot === 'ring' || item.slot === 'amulet') core = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 8, 16), new THREE.MeshStandardMaterial({ color: 0xffd97a, emissive: color, emissiveIntensity: 0.7 }));
    else core = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: 0x9a9ab8, emissive: color, emissiveIntensity: 0.4 }));
    core.position.y = 0.45;
    g.add(core);

    // rarity beam
    if (rarity !== 'normal') {
      const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 2.2;
      g.add(beam);
    }
    g.position.set(x, 0, z);
    this.game.scene.add(g);

    const drop = { kind: 'item', item, mesh: g, core, x, z, t: Math.random() * 10, magnet: false };
    this.drops.push(drop);
    if (rarity === 'legendary') {
      this.game.hud?.announce?.(`Legendary drop: ${item.name}`, '#ff8822');
      this.game.audio.play('chest');
      this.game._onLegendaryDrop?.(item);
    }
    return drop;
  }

  spawnGold(x, z, amount) {
    geos();
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xaa7700, emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.3 });
    const n = Math.min(3, Math.ceil(amount / 12));
    for (let i = 0; i < n; i++) {
      const coin = new THREE.Mesh(coinGeo, mat);
      coin.position.set((Math.random() - 0.5) * 0.4, 0.1 + i * 0.07, (Math.random() - 0.5) * 0.4);
      coin.rotation.x = Math.random() * 0.5;
      g.add(coin);
    }
    g.position.set(x, 0, z);
    this.game.scene.add(g);
    this.drops.push({ kind: 'gold', amount, mesh: g, x, z, t: Math.random() * 10, magnet: false });
  }

  spawnPotion(x, z, kind = 'health') {
    geos();
    const g = new THREE.Group();
    const color = kind === 'health' ? 0xff3355 : 0x3377ff;
    const flask = new THREE.Mesh(flaskGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, transparent: true, opacity: 0.9 }));
    flask.position.y = 0.4;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd }));
    neck.position.y = 0.68;
    g.add(flask, neck);
    g.position.set(x, 0, z);
    this.game.scene.add(g);
    this.drops.push({ kind: 'potion', potionKind: kind, mesh: g, x, z, t: Math.random() * 10, magnet: false });
  }

  // Called when player holds move near drops or over them — auto pickup radius.
  update(dt) {
    const pl = this.game.player;
    if (!pl) return;
    const px = pl.mesh.position.x, pz = pl.mesh.position.z;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.t += dt;
      d.mesh.position.y = (d.mesh.userData.hoverY || 0) + Math.sin(d.t * 2.5) * 0.08 + 0.05;
      d.mesh.rotation.y += dt * 1.2;

      const dist = Math.hypot(px - d.x, pz - d.z);
      if (dist < 1.1) {
        this._collect(d);
        this.game.scene.remove(d.mesh);
        this.drops.splice(i, 1);
      }
    }
  }

  _collect(d) {
    const game = this.game;
    if (d.kind === 'gold') {
      const amt = Math.round(d.amount * (1 + game.player.stats.goldPct / 100));
      game.player.gold += amt;
      game.hud?.showFloatingText?.(`+${amt} gold`, d.mesh.position.x, d.mesh.position.z, '#ffd24a');
      game.audio.play('gold');
    } else if (d.kind === 'potion') {
      const p = game.player.potions[d.potionKind];
      const max = game.player.maxPotions[d.potionKind];
      if (p < max) {
        game.player.potions[d.potionKind]++;
        game.hud?.showFloatingText?.(`+${d.potionKind === 'health' ? 'Health' : 'Mana'} flask`, d.mesh.position.x, d.mesh.position.z, d.potionKind === 'health' ? '#ff5577' : '#5599ff');
        game.audio.play('pickup');
      } else {
        game.hud?.announce?.('Flasks already full', '#999');
        return; // leave the drop
      }
      game.scene.remove(d.mesh);
      const idx = this.drops.indexOf(d);
      if (idx >= 0) this.drops.splice(idx, 1);
    } else if (d.kind === 'item') {
      if (game.player.addItem(d.item)) {
        game.hud?.showFloatingText?.(d.item.name, d.mesh.position.x, d.mesh.position.z, null, d.item.rarity);
        game.audio.play('pickup');
      } else {
        game.hud?.announce?.('Inventory full!', '#ff5555');
        game.audio.play('uiError');
      }
    }
  }

  clear() {
    for (const d of this.drops) this.game.scene.remove(d.mesh);
    this.drops.length = 0;
  }
}