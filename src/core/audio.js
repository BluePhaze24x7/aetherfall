// Procedural WebAudio: all SFX and ambience are synthesized, no asset files.

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambient = null;
    this.lastPlay = new Map();
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  _throttled(key, ms) {
    const now = performance.now();
    const last = this.lastPlay.get(key) || 0;
    if (now - last < ms) return false;
    this.lastPlay.set(key, now);
    return true;
  }

  _noiseBuffer(duration) {
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _env(gainNode, t0, attack, peak, decay) {
    gainNode.gain.setValueAtTime(0.0001, t0);
    gainNode.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0001), t0 + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  }

  _osc(type, freqStart, freqEnd, duration, peak = 0.3, attack = 0.005) {
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), t0 + duration);
    this._env(g, t0, attack, peak, duration);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + duration + 0.05);
  }

  _noise(duration, filterType, freqStart, freqEnd, peak = 0.3, q = 1) {
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(duration + 0.05);
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType; filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 20), t0 + duration);
    const g = this.ctx.createGain();
    this._env(g, t0, 0.008, peak, duration);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + duration + 0.05);
  }

  play(name) {
    if (this.muted || !this.ensure()) return;
    try {
      switch (name) {
        case 'swing': this._noise(0.12, 'bandpass', 1600, 400, 0.18, 2); break;
        case 'hit':
          if (!this._throttled('hit', 40)) return;
          this._noise(0.09, 'lowpass', 900, 200, 0.28); this._osc('square', 160, 60, 0.09, 0.16); break;
        case 'playerHurt':
          if (!this._throttled('hurt', 300)) return;
          this._osc('sawtooth', 220, 90, 0.22, 0.25); break;
        case 'enemyDie': this._noise(0.3, 'lowpass', 1200, 100, 0.25); this._osc('triangle', 300, 60, 0.28, 0.2); break;
        case 'fireball': this._noise(0.3, 'lowpass', 2400, 300, 0.22); this._osc('sawtooth', 400, 90, 0.3, 0.14); break;
        case 'ice': this._osc('triangle', 1200, 300, 0.25, 0.2); this._noise(0.2, 'highpass', 3000, 6000, 0.1); break;
        case 'lightning':
          if (!this._throttled('zap', 60)) return;
          this._noise(0.16, 'bandpass', 2500, 800, 0.3, 3); this._osc('square', 900, 200, 0.12, 0.12); break;
        case 'holy': this._osc('sine', 660, 990, 0.35, 0.18); this._osc('sine', 880, 1320, 0.4, 0.1); break;
        case 'shadow': this._osc('sawtooth', 140, 55, 0.4, 0.22); break;
        case 'bow': this._noise(0.1, 'bandpass', 1200, 2600, 0.2, 2); break;
        case 'explosion':
          if (!this._throttled('boom', 120)) return;
          this._noise(0.55, 'lowpass', 1000, 60, 0.45); this._osc('sine', 120, 35, 0.4, 0.3); break;
        case 'levelUp':
          [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this._osc('sine', f, f, 0.4, 0.18), i * 90));
          break;
        case 'pickup': this._osc('sine', 880, 1320, 0.12, 0.15); break;
        case 'gold': this._osc('triangle', 1400, 1800, 0.08, 0.1); this._osc('triangle', 1800, 2200, 0.1, 0.08); break;
        case 'potion': this._osc('sine', 400, 700, 0.25, 0.18); this._osc('sine', 600, 900, 0.2, 0.12); break;
        case 'portal': this._osc('sine', 220, 660, 0.7, 0.15); this._osc('sine', 330, 880, 0.7, 0.1); break;
        case 'uiClick': this._osc('sine', 700, 500, 0.06, 0.1); break;
        case 'uiError': this._osc('square', 200, 150, 0.15, 0.12); break;
        case 'chest': this._noise(0.2, 'bandpass', 500, 1500, 0.2, 2); this._osc('triangle', 500, 800, 0.25, 0.12); break;
        case 'bossRoar':
          this._osc('sawtooth', 90, 40, 1.1, 0.35); this._noise(0.9, 'lowpass', 600, 80, 0.3); break;
        case 'zapDeath': this._osc('sawtooth', 500, 50, 0.15, 0.15); break;
        case 'summon': this._osc('triangle', 180, 420, 0.4, 0.2); this._noise(0.3, 'bandpass', 900, 300, 0.12, 2); break;
        default: break;
      }
    } catch (e) { /* audio must never crash the game */ }
  }

  // Ambient: soft detuned pad + slow shimmer, per-area root frequency.
  startAmbience(root = 55, mood = 'town') {
    if (!this.ensure()) return;
    this.stopAmbience();
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 3);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 600; filter.Q.value = 0.7;
    bus.connect(filter); filter.connect(this.master);

    const scale = mood === 'dark' ? [1, 1.19, 1.5, 1.78, 2.37] : [1, 1.335, 1.5, 2, 2.52];
    const oscs = [];
    const partials = mood === 'dark' ? [1, 2, 4] : [2, 3, 4, 6];
    partials.forEach((p, i) => {
      if (i > 2 && Math.random() < 0.4) return;
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'sine' : 'triangle';
      o.frequency.value = root * p * scale[i % scale.length] * (0.997 + Math.random() * 0.006);
      const g = ctx.createGain();
      g.gain.value = 0.12 / (i + 1);
      // slow amplitude drift
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + Math.random() * 0.1;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.06 / (i + 1);
      lfo.connect(lfoGain); lfoGain.connect(g.gain);
      o.connect(g); g.connect(bus);
      o.start(); lfo.start();
      oscs.push(o, lfo);
    });
    this.ambient = { bus, oscs };
  }

  stopAmbience() {
    if (!this.ambient) return;
    const { bus, oscs } = this.ambient;
    try {
      bus.gain.cancelScheduledValues(this.ctx.currentTime);
      bus.gain.setValueAtTime(bus.gain.value, this.ctx.currentTime);
      bus.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 1.2);
      setTimeout(() => oscs.forEach(o => { try { o.stop(); } catch (e) {} }), 1400);
    } catch (e) {}
    this.ambient = null;
  }
}

export const audio = new AudioEngine();