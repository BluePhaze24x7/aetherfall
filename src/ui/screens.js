// Full-screen UI states: title, class select, death, pause.
import { CLASS_LIST } from '../data/classes.js';
import { loadSave, clearSave } from '../systems/save.js';

const CLASS_ICONS = { pyromancer: '🔥', frostwarden: '❄️', stormcaller: '⚡', necromancer: '💀', warden: '🏹', bloodknight: '🗡️', templar: '✳️', wildshaper: '🌿', arcanist: '🔮', duskblade: '🌑' };

export class Screens {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('ui-root');
    this.current = null;
    this.selectedClass = null;

    this.root.insertAdjacentHTML('beforeend', `
      <div class="screen" id="title-screen">
        <div class="game-title">Aetherfall</div>
        <div class="game-subtitle">The realm is dying. The flame remembers.</div>
        <div class="menu-buttons">
          <button id="btn-continue" style="display:none">Continue Journey</button>
          <button id="btn-new">New Journey</button>
          <button id="btn-howto">How to Play</button>
        </div>
      </div>

      <div class="screen" id="select-screen">
        <h1>Choose Your Path</h1>
        <div class="class-grid" id="class-grid"></div>
        <div class="menu-buttons" style="margin-top:28px;">
          <button id="btn-begin" disabled>Begin the Descent</button>
          <button id="btn-back-title">Back</button>
        </div>
      </div>

      <div class="screen" id="death-screen">
        <h1 class="death-title">You Have Perished</h1>
        <p id="death-flavor">The aether forgets your name... for now.</p>
        <div class="menu-buttons">
          <button id="btn-respawn">Rise in Hearthvale</button>
        </div>
      </div>

      <div class="screen" id="pause-screen">
        <h1>Paused</h1>
        <div class="menu-buttons">
          <button id="btn-resume">Resume</button>
          <button id="btn-savequit">Save & Quit to Title</button>
        </div>
      </div>

      <div class="screen" id="howto-screen">
        <h1>How to Play</h1>
        <div style="max-width:560px; line-height:2; color:#b8aec9; font-size:0.95rem;">
          <p><b style="color:#eed9a4">Left-click / hold</b> — move &amp; attack. Click an enemy to focus it.</p>
          <p><b style="color:#eed9a4">1 2 3 4</b> — cast skills at your cursor.</p>
          <p><b style="color:#eed9a4">Q / E</b> — drink health / mana flask.</p>
          <p><b style="color:#eed9a4">I</b> — inventory &amp; equipment. Click items to equip.</p>
          <p><b style="color:#eed9a4">Space</b> — return to Hearthvale via portal.</p>
          <p><b style="color:#eed9a4">Mouse wheel</b> — zoom. <b style="color:#eed9a4">M</b> — mute.</p>
          <p style="margin-top:10px;">Descend through three procedurally-forged depths. Each hides an
          elite guardian, treasure chests, and legendary arms. Death is not the end —
          your progress is kept in the aether (saved automatically).</p>
        </div>
        <div class="menu-buttons" style="margin-top:24px;">
          <button id="btn-howto-back">Back</button>
        </div>
      </div>
    `);

    this.$ = (id) => document.getElementById(id);
    this.$('btn-new').addEventListener('click', () => { this.show('select-screen'); });
    this.$('btn-back-title').addEventListener('click', () => this.show('title-screen'));
    this.$('btn-howto').addEventListener('click', () => this.show('howto-screen'));
    this.$('btn-howto-back').addEventListener('click', () => this.show(this.current === 'howto-screen' ? 'title-screen' : 'title-screen'));
    this.$('btn-resume').addEventListener('click', () => this.game.togglePause(false));
    this.$('btn-savequit').addEventListener('click', () => this.game.quitToTitle());
    this.$('btn-respawn').addEventListener('click', () => this.game.respawn());
    this.$('btn-continue').addEventListener('click', () => this.game.continueFromSave());

    this.buildClassGrid();
  }

  buildClassGrid() {
    const grid = this.$('class-grid');
    for (const c of CLASS_LIST) {
      const el = document.createElement('div');
      el.className = 'class-card';
      el.dataset.classId = c.id;
      el.innerHTML = `
        <div class="icon" style="color:#${c.colors.glow.toString(16).padStart(6, '0')}">${CLASS_ICONS[c.id]}</div>
        <h3>${c.name}</h3>
        <div class="c-title">${c.title}</div>
        <div class="c-blurb">${c.blurb}</div>
        <div class="c-skills">${c.skills.map(s => s.icon).join(' ')}</div>
      `;
      el.addEventListener('click', () => {
        grid.querySelectorAll('.class-card').forEach(x => x.classList.remove('selected'));
        el.classList.add('selected');
        this.selectedClass = c.id;
        this.$('btn-begin').disabled = false;
        this.game.audio.play('uiClick');
      });
      grid.appendChild(el);
    }
    this.$('btn-begin').addEventListener('click', () => {
      if (this.selectedClass) this.game.startNewGame(this.selectedClass);
    });
  }

  show(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('open'));
    if (name) this.$(name).classList.add('open');
    this.current = name;
    if (name === 'title-screen') {
      const save = loadSave();
      this.$('btn-continue').style.display = save ? '' : 'none';
      if (save) this.$('btn-continue').textContent = `Continue — Lv ${save.level} ${CLASS_LIST.find(c => c.id === save.classId)?.name || ''}`;
    }
  }

  hideAll() { this.show(null); }
}