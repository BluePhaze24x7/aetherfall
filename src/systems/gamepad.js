// Xbox-style gamepad support via the Gamepad API.
// Left stick / dpad: move. Right stick: aim (moves the on-screen cursor).
// A: interact · B: back/cancel · X/Y or RB/LB: skills 1-4 · RT or LT: attack
// Back/View: map · Start/Menu: pause·close · L3/R3: flasks.
const DEAD = 0.22;

const EDGE = {
  // button index -> name (standard mapping)
  0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB',
  8: 'View', 9: 'Start', 10: 'L3', 11: 'R3',
  12: 'Up', 13: 'Down', 14: 'Left', 15: 'Right',
};

export class GamepadInput {
  constructor() {
    this.connected = false;
    this.id = '';
    this._prev = [];            // previous button states for edge detection
    this._pressed = new Set();  // edge events queued for the frame
    this.axis = { mx: 0, mz: 0, ax: 0, az: 0 };
    this.attackHeld = false;    // RT or LT
    this.aiming = false;
    window.addEventListener('gamepadconnected', (e) => {
      this.connected = true;
      this.id = (e.gamepad && e.gamepad.id) || (e.target && e.target.id) || 'Controller';
      console.info('[aetherfall] controller connected:', this.id);
    });
    window.addEventListener('gamepaddisconnected', () => {
      this.connected = false;
      this._prev = [];
      this.axis = { mx: 0, mz: 0, ax: 0, az: 0 };
      this.attackHeld = false;
      this.aiming = false;
    });
  }

  // Call once per frame, BEFORE game logic. Queues edge events; the game
  // drains them via consumed(). Axes are always current.
  poll() {
    this._pressed.clear();
    if (!this.connected || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let gp = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp) { this.connected = false; return; }

    const ax = gp.axes || [];
    const btn = gp.buttons || [];
    const val = (i) => (btn[i] ? (typeof btn[i].value === 'number' ? btn[i].value : (btn[i].pressed ? 1 : 0)) : 0);
    const isDown = (i) => val(i) > 0.5;

    // left stick (0,1) + dpad (12-15)
    let mx = Math.abs(ax[0] || 0) > DEAD ? (ax[0] || 0) : 0;
    let mz = Math.abs(ax[1] || 0) > DEAD ? (ax[1] || 0) : 0;
    if (isDown(14)) mx = -1;
    if (isDown(15)) mx = 1;
    if (isDown(12)) mz = -1;
    if (isDown(13)) mz = 1;
    this.axis.mx = mx; this.axis.mz = mz;

    // right stick (2,3) aim
    const rx = Math.abs(ax[2] || 0) > DEAD ? (ax[2] || 0) : 0;
    const rz = Math.abs(ax[3] || 0) > DEAD ? (ax[3] || 0) : 0;
    this.aiming = rx !== 0 || rz !== 0;
    this.axis.ax = rx; this.axis.az = rz;

    // attack: right trigger primary, left trigger secondary
    this.attackHeld = val(7) > 0.4 || val(6) > 0.4;

    // edge events
    const map = [[0, 'A'], [1, 'B'], [2, 'X'], [3, 'Y'], [4, 'LB'], [5, 'RB'],
      [8, 'View'], [9, 'Start'], [10, 'L3'], [11, 'R3'],
      [12, 'Up'], [13, 'Down'], [14, 'Left'], [15, 'Right']];
    for (const [i, name] of map) {
      const down = isDown(i);
      if (down && !this._prev[i]) this._pressed.add(name);
      this._prev[i] = down;
    }
  }

  pressed(name) { return this._pressed.has(name); }
  get moveActive() { return Math.abs(this.axis.mx) > 0.15 || Math.abs(this.axis.mz) > 0.15; }
}