// In-game HUD: orbs, skill bar, potion belt, boss bar, floating text,
// announcements, world labels, XP bar, resource readouts.
import * as THREE from 'three';
import { skillRankOf } from '../systems/skills.js';
import { RARITY, SLOT_LABELS } from '../data/items.js';
import { CLASSES, CLASS_LIST } from '../data/classes.js';
import { CLASS_LORE, CLASS_RELICS, chronicleFor } from '../data/lore.js';
import { KINGDOMS } from '../data/worldmap.js';
import { ALL_FISH } from '../data/fishes.js';

const SLOT_ICONS = { weapon: '🗡️', helm: '③', chest: '🛡️', boots: '🥾', ring: '💍', amulet: '📿' };
const CLASS_ICONS = { pyromancer: '🔥', frostwarden: '❄️', stormcaller: '⚡', necromancer: '💀', warden: '🏹' };

export class HUD {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('ui-root');
    this.root.innerHTML = `
      <div class="vignette"></div>
      <div class="hit-flash" id="hit-flash"></div>

      <div class="hud-top">
        <div class="hud-area-name" id="area-name"></div>
      </div>

      <div class="minimap-wrap" id="minimap-wrap">
        <canvas id="minimap" width="176" height="176"></canvas>
        <div class="mm-label" id="mm-label"></div>
        <div class="minimap-info" id="info-corner"></div>
      </div>

      <div class="minimap-info" id="info-corner"></div>

      <div class="boss-bar" id="boss-bar">
        <div class="boss-name" id="boss-name"></div>
        <div class="boss-track"><div class="boss-fill" id="boss-fill"></div></div>
      </div>

      <div class="announce" id="announce"></div>

      <div class="fish-prompt" id="fish-prompt" style="display:none"></div>
      <div class="fish-game" id="fish-game" style="display:none"></div>
      <div class="vendor-menu" id="vendor-menu" style="display:none"></div>

      <div class="waystone-menu" id="waystone-menu" style="display:none"></div>
      <div class="kingdom-map" id="kingdom-map" style="display:none"></div>
      <div class="lore-overlay" id="lore-overlay" style="display:none"></div>

      <div class="controls-hint">
        <b>LMB</b> move / attack &nbsp; <b>1-4</b> skills &nbsp; <b>Q/E</b> flasks<br>
        <b>I</b> inventory &amp; gear &nbsp; <b>J</b> lore &nbsp; <b>T</b> map &nbsp; <b>P</b> deeds<br>
        <b>WASD</b> move &nbsp; <b>wheel</b> zoom &nbsp; <b>M</b> mute &nbsp; <b>Space</b> town &nbsp; <b>Esc</b> pause<br>
        <b>F</b> fish at lakes &amp; seas
      </div>

      <div class="hud-bar">
        <div class="orb-wrap">
          <div class="orb orb-hp"><div class="fill" id="hp-fill"></div><div class="label" id="hp-label"></div></div>
          <div class="flask-badge" style="display:none"></div>
        </div>

        <div class="skill-bar" id="skill-bar"></div>

        <div class="potion-belt">
          <div class="potion-btn" id="potion-health" title="Health Flask (Q)">🧪<span class="count" id="potion-health-count"></span><div class="pcd" style="display:none"></div></div>
          <div class="potion-btn" id="potion-mana" title="Mana Flask (E)">🔮<span class="count" id="potion-mana-count"></span><div class="pcd" style="display:none"></div></div>
        </div>

        <div class="orb-wrap">
          <div class="orb orb-mana"><div class="fill" id="mana-fill"></div><div class="label" id="mana-label"></div></div>
        </div>
      </div>

      <div class="level-badge"><span id="level-text"></span> · <span class="hud-resources"><span class="gold" id="gold-text"></span></span></div>
      <div class="xp-bar"><div class="xp-fill" id="xp-fill"></div></div>

      <div class="panel clickable" id="inventory-panel">
        <span class="close-hint">[I] close</span>
        <h2>Inventory</h2>
        <div class="equip-row" id="equip-row"></div>
        <div class="inv-grid" id="inv-grid"></div>
      </div>

      <div id="tooltip"></div>
    `;

    this.$ = (id) => document.getElementById(id);
    this.buildSkillBar();
    this.bindButtons();

    this.worldLabels = [];  // {el, x, z}
    this.floats = [];       // floating combat texts
    this.announceTimer = null;

    this._v3 = new THREE.Vector3();
  }

  bindButtons() {
    this.$('potion-health').addEventListener('click', () => this.game.player?.usePotion('health'));
    this.$('potion-mana').addEventListener('click', () => this.game.player?.usePotion('mana'));
    document.querySelectorAll('.skill-slot').forEach((el) => {
      el.addEventListener('click', () => this.game.castFromHud(el.dataset.skill));
    });
    this.$('equip-row').addEventListener('click', (e) => {
      const slot = e.target.closest('.equip-slot')?.dataset.slot;
      if (slot && this.game.player) {
        this.game.player.unequip(slot);
        this.refreshPanels();
      }
    });
  }

  buildSkillBar() {
    const p = this.game.player;
    if (!p) return;
    const bar = this.$('skill-bar');
    bar.innerHTML = '';
    p.def.skills.forEach((sk, i) => {
      const el = document.createElement('div');
      el.className = 'skill-slot';
      el.dataset.skill = sk.id;
      el.title = `${sk.name} — ${sk.desc}`;
      el.innerHTML = `
        <span class="key">${i + 1}</span>
        <span>${sk.icon}</span>
        <div class="cd-overlay" style="height:0%"></div>
        <div class="cd-text"></div>
        <span class="rank"></span>
      `;
      bar.appendChild(el);
    });
  }

  showGameHUD() {
    this.root.querySelectorAll('.hud-bar, .hud-top, .level-badge, .xp-bar, .controls-hint, .minimap-wrap').forEach(el => el.style.display = '');
    this.buildSkillBar();
    this.setAreaName(this.game.world?.name || '');
  }

  hideGameHUD() {
    this.root.querySelectorAll('.hud-bar, .hud-top, .level-badge, .xp-bar, .controls-hint, .minimap-wrap').forEach(el => el.style.display = 'none');
    this.clearWorldLabels();
    this.clearPanels();
  }

  setAreaName(name) { this.$('area-name').textContent = name; }

  clearPanels() {
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('open'));
  }

  // ---------- per-frame ----------
  update() {
    const g = this.game, p = g.player;
    if (!p) return;

    // orbs
    this.$('hp-fill').style.height = `${Math.max(0, (p.hp / p.stats.hp) * 100)}%`;
    this.$('mana-fill').style.height = `${Math.max(0, (p.mana / p.stats.mana) * 100)}%`;
    this.$('hp-label').textContent = `${Math.ceil(p.hp)}`;
    this.$('mana-label').textContent = `${Math.ceil(p.mana)}`;

    // skills
    const slots = this.$('skill-bar').children;
    p.def.skills.forEach((sk, i) => {
      const el = slots[i]; if (!el) return;
      const locked = p.level < sk.unlock;
      el.classList.toggle('locked', locked);
      el.classList.toggle('nomana', !locked && p.mana < sk.mana);
      const cd = p.skillCooldowns[sk.id] || 0;
      const ov = el.querySelector('.cd-overlay');
      const txt = el.querySelector('.cd-text');
      if (cd > 0) {
        ov.style.height = `${(cd / sk.cooldown) * 100}%`;
        txt.textContent = cd.toFixed(1);
      } else { ov.style.height = '0%'; txt.textContent = locked ? `Lv${sk.unlock}` : ''; }
      el.querySelector('.rank').textContent = locked ? '' : `R${skillRankOf(p, sk.id)}`;
    });

    // potions
    for (const kind of ['health', 'mana']) {
      const btn = this.$(`potion-${kind}`);
      btn.querySelector('.count').textContent = p.potions[kind];
      const cd = p.potionCd[kind];
      const pcd = btn.querySelector('.pcd');
      if (cd > 0) { pcd.style.display = 'flex'; pcd.textContent = Math.ceil(cd); btn.classList.add('oncd'); }
      else { pcd.style.display = 'none'; btn.classList.remove('oncd'); }
    }

    // xp / level / gold
    this.$('xp-fill').style.width = `${Math.min(100, (p.xp / p.xpToNext()) * 100)}%`;
    this.$('level-text').textContent = `Level ${p.level} ${CLASS_ICONS[p.classId] || ''}`;
    this.$('gold-text').textContent = `${p.gold} gold`;

    // boss bar
    const boss = g.bossEnemy?.alive ? g.bossEnemy : null;
    this.$('boss-bar').classList.toggle('visible', !!boss);
    if (boss) {
      this.$('boss-name').textContent = boss.def.name;
      this.$('boss-fill').style.width = `${(boss.hp / boss.maxHp) * 100}%`;
    }

    // floating texts
    this._updateFloats();
    // world labels
    this._updateWorldLabels();
  }

  // ---------- floating combat text ----------
  showFloatingText(text, x, z, color = null, rarity = null) {
    if (rarity) color = RARITY[rarity]?.color;
    const el = document.createElement('div');
    el.className = 'float-text' + (text.includes('!') || color === '#ff4444' ? ' crit' : '');
    el.textContent = text;
    el.style.color = color || '#fff';
    this.root.appendChild(el);
    this.floats.push({ el, x, y: 1.6, z, t: 0, life: 1.1, vy: 1.6 });
    if (this.floats.length > 40) {
      const f = this.floats.shift(); f.el.remove();
    }
  }

  damageText(x, z, amount, crit = false, element = 'physical') {
    if (!isFinite(amount)) return;
    const colors = { fire: '#ff8a4a', frost: '#7ad9ff', lightning: '#cfb6ff', shadow: '#c77aff', nature: '#7dff8a', holy: '#ffe9a0', physical: '#ffe0a8' };
    this.showFloatingText(crit ? `${Math.round(amount)}!` : `${Math.round(amount)}`, x, z, crit ? '#ffcc33' : colors[element]);
  }

  _updateFloats() {
    const cam = this.game.engine.camera;
    const w = window.innerWidth, h = window.innerHeight;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.t += 1 / 60;
      f.y += f.vy / 60;
      if (f.t >= f.life) { f.el.remove(); this.floats.splice(i, 1); continue; }
      this._v3.set(f.x, f.y, f.z).project(cam);
      f.el.style.left = `${(this._v3.x * 0.5 + 0.5) * w}px`;
      f.el.style.top = `${(-this._v3.y * 0.5 + 0.5) * h}px`;
      f.el.style.opacity = `${1 - Math.pow(f.t / f.life, 2)}`;
    }
  }

  // ---------- waystone fast travel ----------
  showWaystoneMenu(entries, currentId, onPick, onClose) {
    const el = this.$('waystone-menu');
    el.innerHTML = `
      <div class="ws-panel">
        <div class="ws-title">✦ Waystone Travel</div>
        <div class="ws-list">
          ${entries.map((e) => `
            <button class="ws-btn" data-id="${e.id}" ${e.id === currentId ? 'disabled' : ''}>
              <span class="ws-name">${e.id === currentId ? '✦ ' : ''}${e.name}</span>
              <span class="ws-meta">${e.id === currentId ? 'you are here' : e.attuned ? `Tier ${e.tier} · ${e.town}` : '🔒 not attuned'}</span>
            </button>`).join('')}
        </div>
        <div class="ws-hint">Walk to a village waystone to attune it · Esc closes</div>
      </div>`;
    el.style.display = 'flex';
    el.querySelectorAll('.ws-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        this.hideWaystoneMenu();
        onPick(btn.dataset.id);
      });
    });
    this._wsClose = onClose;
  }

  hideWaystoneMenu() {
    const el = this.$('waystone-menu');
    el.style.display = 'none';
    el.innerHTML = '';
    const cb = this._wsClose; this._wsClose = null;
    if (cb) cb();
  }

  get waystoneMenuOpen() { return this.$('waystone-menu').style.display !== 'none'; }

  // ---------- world map (Tab) ----------
  // kingdoms: ordered list of {id,name,town,tier,row,col,biomes,guardian}, currentId,
  // waystones:Set, progress:{id:{bossKilled}}, playerCell:{row,col}|null
  showKingdomMap({ kingdoms, currentId, waystones, progress, playerCell }) {
    const el = this.$('kingdom-map');
    const rows = Math.max(...kingdoms.map((k) => k.row)) + 1;
    const cols = Math.max(...kingdoms.map((k) => k.col)) + 1;
    let cells = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const k = kingdoms.find((x) => x.row === r && x.col === c);
        if (!k) { cells += '<div class="km-cell km-empty"></div>'; continue; }
        const isHere = k.id === currentId;
        const attuned = waystones.has(k.id);
        const bossDown = progress[k.id]?.bossKilled;
        const isPlayer = playerCell && playerCell.row === r && playerCell.col === c;
        cells += `
          <div class="km-cell ${isHere ? 'km-here' : ''}" style="--tier:${k.tier}">
            <div class="km-name">${k.name}</div>
            <div class="km-town">${k.town.name} · Tier ${k.tier}</div>
            <div class="km-biomes">${k.biomes.join(' / ')}</div>
            <div class="km-marks">
              ${attuned ? '<span class="km-mark km-ws" title="Waystone attuned">✦</span>' : ''}
              ${!k.guardian ? '' : bossDown ? '<span class="km-mark km-boss" title="Guardian felled">☠</span>' : `<span class="km-mark km-guard" title="${k.guardian.name}">⚔</span>`}
              ${isPlayer ? '<span class="km-you">YOU</span>' : ''}
            </div>
          </div>`;
      }
    }
    el.innerHTML = `
      <div class="km-panel">
        <div class="km-title">The Sundered Realms <span class="km-close">[Tab] close</span></div>
        <div class="km-grid" style="grid-template-columns:repeat(${cols},1fr)">${cells}</div>
        <div class="km-hint">✦ attuned waystone · ☠ guardian felled · ⚔ guardian still roams — walk any border on foot</div>
      </div>`;
    el.style.display = 'flex';
    this.game.audio.play('uiClick');
  }

  hideKingdomMap() {
    const el = this.$('kingdom-map');
    el.style.display = 'none';
    el.innerHTML = '';
  }

  get kingdomMapOpen() { return this.$('kingdom-map').style.display !== 'none'; }

  // ---------- lore journal (J) ----------
  // lore state lives on game: { chronicles: {kingdomId:true}, relics: {classId:true}, readClasses: {classId:true} }
  toggleJournal() {
    if (this.journalOpen) this.hideJournal(); else this.showJournal();
  }

  showJournal(tab = 'regions') {
    this.journalTab = tab;
    const el = this.$('lore-overlay');
    const g = this.game;
    const state = g.loreState || { chronicles: {}, relics: {}, readClasses: {} };
    const playerClassId = g.player?.classId || null;

    const chronCount = Object.keys(state.chronicles).length;
    const relicCount = Object.keys(state.relics).length;
    const readCount = Object.keys(state.readClasses).length;
    const fishCount = Object.keys(g.fishingLog || {}).length;

    let body = '';
    if (tab === 'fish') {
      const log = g.fishingLog || {};
      const species = ALL_FISH;
      body = species.map((sp) => log[sp.id]
        ? `<div class="lj-entry"><div class="lj-entry-title" style="color:#${sp.color.toString(16).padStart(6, '0')}">${sp.name} <span style="font-size:0.8em;color:#8a7a5a">(${sp.rarity}) ×${log[sp.id]}</span></div><div class="lj-entry-text">${sp.blurb}${sp.region ? ` <i>Waters of ${sp.region}.</i>` : ''}</div></div>`
        : `<div class="lj-entry lj-locked"><div class="lj-entry-title">? ???</div><div class="lj-entry-text">An unnamed fin hides in ${sp.region ? `the waters of ${sp.region}` : 'some distant water'}. Cast a line there to record it.</div></div>`
      ).join('');
    } else if (tab === 'regions') {
      body = KINGDOMS.map((k) => {
        const known = !!state.chronicles[k.id];
        const c = chronicleFor(k.id);
        return known
          ? `<div class="lj-entry"><div class="lj-entry-title">${k.name} — ${c.title}</div><div class="lj-entry-text">${c.text}</div></div>`
          : `<div class="lj-entry lj-locked"><div class="lj-entry-title">? ${k.name}</div><div class="lj-entry-text">Speak with the Lorekeeper in ${k.town.name} to record this chronicle.</div></div>`;
      }).join('');
    } else {
      body = CLASS_LIST.map((c) => {
        const self = c.id === playerClassId;
        const discovered = self || state.relics[c.id];
        const lore = CLASS_LORE[c.id];
        if (!discovered) {
          return `<div class="lj-entry lj-locked"><div class="lj-entry-title">? ${c.name}</div><div class="lj-entry-text">A ${c.name.toLowerCase()}'s relic shrine lies hidden somewhere in the wilds of Aetherfall.</div></div>`;
        }
        const read = self || state.readClasses[c.id];
        const frags = read
          ? lore.fragments.map((f) => `<div class="lj-frag"><div class="lj-entry-title">${f.title}</div><div class="lj-entry-text">${f.text}</div></div>`).join('')
          : '<div class="lj-entry-text" style="color:#8a7a5a">Open the folio to read this class\'s full backstory.</div>';
        const relic = CLASS_RELICS[c.id];
        const openBtn = !self && !read
          ? `<button class="lj-open" data-class="${c.id}">Open the folio</button>`
          : '';
        return `<div class="lj-entry${self ? ' lj-self' : ''}">
          <div class="lj-entry-title">${c.name} — ${c.title}${self ? ' <span class="lj-you">(you)</span>' : ''}</div>
          <div class="lj-entry-text">${lore.intro}</div>
          ${relic ? `<div class="lj-entry-text" style="color:#9a8fae;margin-top:4px">Relic: <i>${relic.name}</i> — ${relic.lore}</div>` : ''}
          ${frags}${openBtn}
        </div>`;
      }).join('');
    }

    el.innerHTML = `
      <div class="lj-panel">
        <div class="lj-head">
          <div class="lj-title">Chronicle of Aetherfall <span class="lj-close">[J] close · [Esc] close</span></div>
          <div class="lj-counts">Chronicles ${chronCount}/${KINGDOMS.length} · Relics ${relicCount}/10 · Backstories ${readCount}/10 · Fish ${fishCount}/${ALL_FISH.length}</div>
        </div>
        <div class="lj-tabs">
          <button class="lj-tab${tab === 'regions' ? ' on' : ''}" data-tab="regions">Regions (${chronCount}/24)</button>
          <button class="lj-tab${tab === 'classes' ? ' on' : ''}" data-tab="classes">Classes (${readCount}/10)</button>
          <button class="lj-tab${tab === 'fish' ? ' on' : ''}" data-tab="fish">🎣 Angler\u2019s Codex (${fishCount}/${ALL_FISH.length})</button>
        </div>
        <div class="lj-body">${body}</div>
      </div>`;
    el.style.display = 'flex';
    el.querySelectorAll('.lj-tab').forEach((b) => b.addEventListener('click', () => {
      this.showJournal(b.dataset.tab);
      this.game.audio.play('uiClick');
    }));
    el.querySelectorAll('.lj-open').forEach((b) => b.addEventListener('click', () => {
      const cls = b.dataset.class;
      state.readClasses[cls] = true;
      g._autosave?.();
      this.showJournal('classes');
      this.game.audio.play('holy');
      const c = CLASSES[cls];
      this.announce(`You read the ${c.name}'s folio — their story is now yours`, '#cbbfe8');
    }));
    this.journalOpen = true;
    this.game.audio.play('uiClick');
  }

  hideJournal() {
    const el = this.$('lore-overlay');
    el.style.display = 'none';
    el.innerHTML = '';
    this.journalOpen = false;
  }

  get loreOverlayOpen() { return this.$('lore-overlay').style.display !== 'none'; }

  // ---------- achievement toast ----------
  showAchievementToast(a) {
    let el = document.getElementById('ach-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ach-toast';
      el.className = 'ach-toast';
      this.root.appendChild(el);
    }
    el.innerHTML = `<div class="ach-toast-icon">${a.icon}</div>
      <div class="ach-toast-info"><div class="ach-toast-label">Deed accomplished</div><div class="ach-toast-name">${a.name}</div></div>`;
    el.classList.remove('show');
    void el.offsetWidth;   // restart the animation
    el.classList.add('show');
    clearTimeout(this._achToastTimer);
    this._achToastTimer = setTimeout(() => el.classList.remove('show'), 3400);
  }

  // ---------- village services (merchant / smith / healer) ----------
  showVendorPanel({ vendorName, subtitle, items, gold, onBuy, onClose }) {
    const el = this.$('vendor-menu');
    if (!el) return;
    el.innerHTML = `
      <div class="vd-panel">
        <div class="vd-title">${vendorName}</div>
        ${subtitle ? `<div class="vd-sub">${subtitle}</div>` : ''}
        <div class="vd-gold">🪙 ${gold}</div>
        <div class="vd-list">
          ${items.map((it, i) => `
            <button class="vd-item" data-i="${i}" ${it.owned ? 'disabled' : ''}>
              <span class="vd-item-name">${it.owned ? '✔ ' : ''}${it.name}</span>
              <span class="vd-item-desc">${it.desc}</span>
              <span class="vd-item-cost">${it.owned ? 'acquired' : `${it.cost}g`}</span>
            </button>`).join('')}
        </div>
        <div class="vd-hint">click to buy · Esc closes</div>
      </div>`;
    el.style.display = 'flex';
    el.querySelectorAll('.vd-item').forEach((b) => b.addEventListener('click', () => {
      const item = items[+b.dataset.i];
      if (item.owned) return;
      onBuy(item);
    }));
    this._vdClose = onClose;
  }
  hideVendorPanel() {
    const el = this.$('vendor-menu');
    if (!el) return;
    el.style.display = 'none';
    el.innerHTML = '';
    const cb = this._vdClose; this._vdClose = null;
    if (cb) cb();
  }
  get vendorPanelOpen() { return this.$('vendor-menu')?.style.display === 'flex'; }

  // ---------- fishing ----------
  setFishingPrompt(text) {
    const el = this.$('fish-prompt');
    if (!el) return;
    if (!text || this.fishingActive) { el.style.display = 'none'; return; }
    el.textContent = text;
    el.style.display = 'block';
  }

  // Timing minigame: a marker sweeps a bar; press at the highlight.
  // Returns via onResolve({ caught, species, quality }) — quality 0..1.
  showFishingBite(species, windowSec, onResolve) {
    this.fishingActive = true;
    this.$('fish-prompt').style.display = 'none';
    const el = this.$('fish-game');
    const pct = (w) => Math.min(96, Math.max(8, w)).toFixed(1);
    el.innerHTML = `
      <div class="fg-box">
        <div class="fg-title">A bite! <span class="fg-species" style="color:#${species.color.toString(16).padStart(6, '0')}">${species.name}</span></div>
        <div class="fg-track"><div class="fg-zone" id="fg-zone"></div><div class="fg-marker" id="fg-marker"></div></div>
        <div class="fg-hint">press <b>Space</b> inside the golden band</div>
      </div>`;
    el.style.display = 'flex';
    const zone = el.querySelector('#fg-zone');
    const marker = el.querySelector('#fg-marker');
    // zone center random within the bar
    const zw = Math.max(10, 34 / (species.difficulty || 1));
    const zc = 14 + Math.random() * (72 - zw);
    zone.style.left = `${zc}%`;
    zone.style.width = `${zw}%`;

    let t = 0, dir = 1, pos = 0, done = false;
    const speed = 90 * (species.difficulty || 1); // % per second
    const finish = (caught, quality) => {
      if (done) return;
      done = true;
      cleanup();
      el.style.display = 'none';
      this.fishingActive = false;
      onResolve({ caught, species, quality });
    };
    const onKeyDown = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        const center = zc + zw / 2;
        const dist = Math.abs(pos - center);
        const caught = dist <= zw / 2 + 1.5;
        const quality = caught ? Math.max(0, 1 - dist / (zw / 2)) : 0;
        finish(caught, quality);
      } else if (e.code === 'Escape') {
        finish(false, 0);
      }
    };
    let last = performance.now();
    let raf = 0;
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      pos += dir * speed * dt;
      if (pos >= 100) { pos = 100; dir = -1; }
      if (pos <= 0) { pos = 0; dir = 1; }
      marker.style.left = `${pos}%`;
      if (t > windowSec * 2.4) { finish(false, 0); return; }  // too slow — it slips away
      raf = requestAnimationFrame(step);
    };
    const cleanup = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
    window.addEventListener('keydown', onKeyDown);
    raf = requestAnimationFrame(step);
  }

  get fishingActive() { return !!this._fishingActive; }
  set fishingActive(v) { this._fishingActive = v; }

  // ---------- announcements ----------
  announce(text, color = '#eed9a4') {
    const el = this.$('announce');
    el.textContent = text;
    el.style.color = color;
    el.classList.add('show');
    clearTimeout(this.announceTimer);
    this.announceTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  // ---------- world-space labels (portals, chests) ----------
  setWorldLabels(labels) {
    this.clearWorldLabels();
    for (const l of labels) {
      const el = document.createElement('div');
      el.className = 'float-text';
      el.textContent = l.text;
      el.style.color = l.color || '#cbbfe8';
      el.style.fontSize = '0.8rem';
      el.style.textShadow = '0 0 8px rgba(122,92,255,0.8), 0 1px 3px #000';
      this.root.appendChild(el);
      this.worldLabels.push({ el, x: l.x, z: l.z, y: l.y ?? 3.2 });
    }
  }

  clearWorldLabels() {
    for (const l of this.worldLabels) l.el.remove();
    this.worldLabels.length = 0;
  }

  _updateWorldLabels() {
    const cam = this.game.engine.camera;
    const w = window.innerWidth, h = window.innerHeight;
    const pl = this.game.player?.mesh.position;
    for (const l of this.worldLabels) {
      const dist = pl ? Math.hypot(pl.x - l.x, pl.z - l.z) : 999;
      if (dist > 18) { l.el.style.display = 'none'; continue; }
      l.el.style.display = '';
      this._v3.set(l.x, l.y, l.z).project(cam);
      if (this._v3.z > 1) { l.el.style.display = 'none'; continue; }
      l.el.style.left = `${(this._v3.x * 0.5 + 0.5) * w}px`;
      l.el.style.top = `${(-this._v3.y * 0.5 + 0.5) * h}px`;
      l.el.style.opacity = `${Math.min(1, (18 - dist) / 6)}`;
    }
  }

  // ---------- feedback hooks ----------
  showPlayerHit() {
    const el = this.$('hit-flash');
    el.classList.add('show');
    clearTimeout(this._hitTimer);
    this._hitTimer = setTimeout(() => el.classList.remove('show'), 90);
  }

  flashShield() {}

  // ---------- panels ----------
  openInventory() {
    this.refreshPanels();
    this.$('inventory-panel').classList.add('open');
  }
  closeInventory() { this.$('inventory-panel').classList.remove('open'); }
  toggleInventory() {
    const p = this.$('inventory-panel');
    p.classList.contains('open') ? this.closeInventory() : this.openInventory();
    this.game.audio.play('uiClick');
  }

  refreshPanels() {
    const p = this.game.player;
    if (!p) return;
    // equipment row
    const row = this.$('equip-row');
    row.innerHTML = '';
    for (const slot of ['weapon', 'helm', 'chest', 'boots', 'ring', 'amulet']) {
      const it = p.equipment[slot];
      const el = document.createElement('div');
      el.className = 'equip-slot';
      el.dataset.slot = slot;
      el.innerHTML = `
        <span class="icon" ${it ? `style="color:${RARITY[it.rarity]?.color || '#ccc'}"` : ''}>${SLOT_ICONS[slot]}</span>
        <span class="slot-label">${SLOT_LABELS[slot]}</span>
      `;
      if (it) el.addEventListener('mouseenter', (e) => this.showItemTooltip(it, e));
      el.addEventListener('mouseleave', () => this.hideTooltip());
      el.addEventListener('mousemove', (e) => this.moveTooltip(e));
      row.appendChild(el);
    }
    // inventory grid
    const grid = this.$('inv-grid');
    grid.innerHTML = '';
    for (let i = 0; i < p.INV_SIZE; i++) {
      const el = document.createElement('div');
      el.className = 'inv-cell';
      const it = p.inventory[i];
      if (it) {
        el.innerHTML = `<span style="color:${RARITY[it.rarity]?.color || '#ccc'}">${it.slot === 'weapon' ? '🗡️' : it.slot === 'ring' ? '💍' : it.slot === 'amulet' ? '📿' : it.slot === 'boots' ? '🥾' : it.slot === 'helm' ? '🪖' : '🛡️'}</span>`;
        el.addEventListener('mouseenter', (e) => this.showItemTooltip(it, e));
        el.addEventListener('click', () => { p.equip(it.uid); this.refreshPanels(); this.game.audio.play('uiClick'); });
      }
      el.addEventListener('mouseleave', () => this.hideTooltip());
      el.addEventListener('mousemove', (e) => this.moveTooltip(e));
      grid.appendChild(el);
    }
  }

  showItemTooltip(item, e) {
    const tt = this.$('tooltip');
    const rarity = RARITY[item.rarity];
    let html = `<div class="t-name" style="color:${rarity.color}">${item.name}</div>`;
    html += `<div class="t-type">${rarity.name} ${SLOT_LABELS[item.slot]}${item.legend ? ' ·Legendary Power' : ''}</div>`;
    if (item.damage) html += `<div class="t-line">${item.damage} weapon damage</div>`;
    if (item.aspd) html += `<div class="t-line">${item.aspd.toFixed(2)} attacks per second</div>`;
    if (item.armor) html += `<div class="t-line">${item.armor} armor</div>`;
    const AFFIX_LABEL = {
      damagePct: 'damage', hp: 'maximum Life', mana: 'maximum Mana', armor: 'armor', crit: '% critical chance',
      critDmg: '% critical damage', movePct: '% movement speed', aspdPct: '% attack speed',
      manaRegen: ' mana regenerated per second', hpRegen: ' life regenerated per second', lifeOnHit: ' life on hit',
      fireDmg: ' fire damage', coldDmg: ' frost damage', lightDmg: ' storm damage', shadowDmg: ' shadow damage',
      thorns: ' thorns damage', xpPct: '% experience gained', goldPct: '% gold found', potionPct: '% flask strength',
    };
    for (const [k, v] of Object.entries(item.stats || {})) {
      html += `<div class="t-line">+${v} ${AFFIX_LABEL[k] || k}</div>`;
    }
    if (item.classReq) html += `<div class="t-line" style="color:#d9a05a">Forged for: ${item.classReq.map((c) => CLASSES[c]?.name || c).join(', ')}</div>`;
    if (item.lore) html += `<div class="t-lore">${item.lore}</div>`;
    if (item.flavor) html += `<div class="t-lore" style="color:#8a7f99">${item.flavor}</div>`;
    html += `<div class="t-ilvl">Item Level ${item.ilvl} — click to equip</div>`;
    tt.innerHTML = html;
    tt.style.display = 'block';
    this.moveTooltip(e);
  }

  moveTooltip(e) {
    const tt = this.$('tooltip');
    const x = Math.min(e.clientX + 16, window.innerWidth - 280);
    const y = Math.min(e.clientY + 8, window.innerHeight - 220);
    tt.style.left = `${x}px`;
    tt.style.top = `${y}px`;
  }

  hideTooltip() { this.$('tooltip').style.display = 'none'; }
}