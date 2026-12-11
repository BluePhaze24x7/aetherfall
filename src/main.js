import { Game } from './systems/game.js';

// Boot. WebAudio needs a user gesture; first click resumes the context.
const canvas = document.getElementById('game-canvas');
canvas.addEventListener('pointerdown', () => {
  // lazily touch audio inside a gesture
  import('./core/audio.js').then(m => m.audio.ensure());
}, { once: true });

const game = new Game();
window.__aetherfall = game; // debugging handle