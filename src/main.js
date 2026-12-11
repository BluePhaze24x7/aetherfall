import { Game } from './systems/game.js';

// Boot. WebAudio needs a user gesture; first click resumes the context.
const canvas = document.getElementById('game-canvas');
canvas.addEventListener('pointerdown', () => {
  // lazily touch audio inside a gesture
  import('./core/audio.js').then(m => m.audio.ensure());
}, { once: true });

const game = new Game();
window.__aetherfall = game; // debugging handle

// Main loop: engine.frame runs registered updaters (Game._update) and renders.
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  game.engine.frame(dt, game.player?.mesh || null);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);