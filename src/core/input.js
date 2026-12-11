// Mouse + keyboard input. Movement/skills are classic ARPG-style:
// hold LMB to move (or click an enemy to attack-move), keys 1-4 cast skills.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.mouseNDC = { x: 0, y: 0 };       // -1..1 clip space
    this.mouseDown = false;
    this.mouseButton = 0;
    this.keys = new Set();
    this.keyPressed = new Set();           // edge-triggered, consumed each frame
    this.wheelDelta = 0;

    window.addEventListener('mousemove', (e) => this._onMove(e));
    canvas.addEventListener('mousedown', (e) => {
      this.mouseDown = true; this.mouseButton = e.button; this._onMove(e);
    });
    window.addEventListener('mouseup', (e) => { this.mouseDown = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      // Don't capture keys while typing in inputs (no text inputs exist, but guard anyway)
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Tab') e.preventDefault();
      if (!e.repeat) this.keyPressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; });
  }

  _onMove(e) {
    const r = this.canvas.getBoundingClientRect();
    this.mouseNDC.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.mouseNDC.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
  }

  isDown(code) { return this.keys.has(code); }
  consumed(code) { const had = this.keyPressed.has(code); this.keyPressed.delete(code); return had; }
  endFrame() { this.keyPressed.clear(); this.wheelDelta = 0; }

  // Gamepad edge events ride the same consumed() channel: 'Pad:A', 'Pad:Start', …
  injectGamepad(gp) {
    if (!gp) return;
    for (const name of gp._pressed) this.keyPressed.add('Pad:' + name);
  }
}