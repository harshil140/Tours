// Fully synthesized audio (no asset files): layered adaptive music, ambience
// and sound effects built on WebAudio.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.intensity = 0;
    this.target = 0;
    this.boss = false;
    this.volumes = { music: 0.5, sfx: 0.8 };
    this.step = 0;
    this.last = {};
  }

  // must be called from a user gesture
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createDynamicsCompressor();
    this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.setVolumes(this.volumes);
    const len = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // drone pad
    this.pad = ctx.createGain();
    this.pad.gain.value = 0.1;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    this.pad.connect(lp).connect(this.musicBus);
    for (const [f, detune] of [[55, -6], [55, 7], [82.4, 3], [110, -4]]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(this.pad);
      o.start();
    }
    // wind ambience
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuf;
    wind.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 330;
    bp.Q.value = 0.7;
    const wg = ctx.createGain();
    wg.gain.value = 0.045;
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 0.09;
    lg.gain.value = 170;
    lfo.connect(lg).connect(bp.frequency);
    wind.connect(bp).connect(wg).connect(this.musicBus);
    wind.start();
    lfo.start();
    this.next = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 90);
  }

  setVolumes(v) {
    this.volumes = { ...v };
    if (!this.ctx) return;
    this.musicBus.gain.value = v.music;
    this.sfxBus.gain.value = v.sfx;
  }

  tone({ f = 220, to, type = 'sine', dur = 0.2, vol = 0.2, at = 0, attack = 0.005, bus }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus ?? this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise({ f = 1200, to, q = 1, dur = 0.15, vol = 0.25, at = 0, type = 'bandpass', bus }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(bus ?? this.sfxBus);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  schedule() {
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    this.intensity += (this.target - this.intensity) * 0.08;
    const i = this.intensity;
    const bus = this.musicBus;
    const beat = this.boss ? 0.16 : 0.2;
    const scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];
    while (this.next < ctx.currentTime + 0.25) {
      const at = Math.max(0, this.next - ctx.currentTime);
      const s = this.step++;
      // sparse bells during stealth
      if (s % 16 === 0 || (s % 16 === 10 && i < 0.5)) {
        const n = scale[(s * 5 + (s >> 4)) % scale.length];
        this.tone({ f: n, type: 'triangle', dur: 2.2, vol: 0.045, at, attack: 0.02, bus });
        this.tone({ f: n * 2.01, dur: 1.6, vol: 0.016, at: at + 0.02, bus });
      }
      // heartbeat pulse when suspicious
      if (i > 0.2 && s % 8 === 0) this.tone({ f: 70, to: 40, dur: 0.22, vol: 0.14 * Math.min(1, i * 2), at, bus });
      if (i > 0.2 && s % 8 === 2) this.tone({ f: 62, to: 38, dur: 0.18, vol: 0.09 * Math.min(1, i * 2), at, bus });
      // combat drums and ostinato
      if (i > 0.55) {
        const k = (i - 0.55) * 2.2;
        if (s % 4 === 0) this.tone({ f: 130, to: 38, dur: 0.18, vol: 0.28 * k, at, bus });
        if (s % 8 === 4) this.noise({ f: 1700, dur: 0.12, vol: 0.16 * k, at, bus });
        if (s % 2 === 1) this.noise({ f: 7000, type: 'highpass', dur: 0.04, vol: 0.06 * k, at, bus });
        const riff = this.boss ? [110, 110, 116.5, 110, 146.8, 138.6, 116.5, 103.8] : [110, 110, 130.8, 110, 164.8, 146.8, 130.8, 123.5];
        if (s % 2 === 0) this.tone({ f: riff[(s >> 1) % 8], type: 'sawtooth', dur: 0.17, vol: 0.055 * k, at, bus });
        if (this.boss && s % 32 === 0) this.tone({ f: 440, to: 415, type: 'sawtooth', dur: 1.4, vol: 0.05, at, attack: 0.2, bus });
      }
      this.next += beat;
    }
  }

  sfx(name, k = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? 0) < 0.035) return;
    this.last[name] = now;
    const r = () => 0.93 + Math.random() * 0.14;
    switch (name) {
      case 'step': this.noise({ f: 320 * r(), q: 1.5, dur: 0.06, vol: 0.09 * k }); break;
      case 'splash': this.noise({ f: 1500 * r(), to: 500, dur: 0.14, vol: 0.12 * k }); break;
      case 'crunch': this.noise({ f: 2600 * r(), q: 3, dur: 0.1, vol: 0.2 * k }); break;
      case 'daggers': case 'frost': case 'mirror': this.noise({ f: 3200 * r(), to: 6500, q: 3, dur: 0.11, vol: 0.2 }); break;
      case 'katana': this.noise({ f: 2000 * r(), to: 5200, q: 4, dur: 0.2, vol: 0.24 }); break;
      case 'spear': this.noise({ f: 900 * r(), to: 3000, q: 2, dur: 0.14, vol: 0.24 }); this.tone({ f: 1400, to: 300, type: 'square', dur: 0.09, vol: 0.03 }); break;
      case 'scythe': this.noise({ f: 500 * r(), to: 2400, q: 2, dur: 0.34, vol: 0.28 }); break;
      case 'chain': this.noise({ f: 2500 * r(), to: 900, q: 6, dur: 0.3, vol: 0.25 }); break;
      case 'hammer': this.noise({ f: 180, to: 700, q: 1, dur: 0.34, vol: 0.3 }); break;
      case 'bow': this.tone({ f: 420 * r(), to: 120, type: 'triangle', dur: 0.14, vol: 0.2 }); this.noise({ f: 4000, dur: 0.12, vol: 0.1 }); break;
      case 'hit': this.noise({ f: 900 * r(), q: 0.8, dur: 0.1, vol: 0.34 }); this.tone({ f: 190 * r(), to: 60, dur: 0.12, vol: 0.26 }); break;
      case 'crit': this.noise({ f: 2200, dur: 0.16, vol: 0.35 }); this.tone({ f: 260, to: 45, type: 'triangle', dur: 0.28, vol: 0.35 }); this.tone({ f: 1320, dur: 0.25, vol: 0.06 }); break;
      case 'spark': this.tone({ f: 2600 * r(), to: 1500, type: 'square', dur: 0.07, vol: 0.035 }); this.noise({ f: 5200, q: 3, dur: 0.06, vol: 0.14 }); break;
      case 'thud': this.tone({ f: 85 * r(), to: 34, dur: 0.2, vol: 0.3 }); this.noise({ f: 220, q: 0.7, dur: 0.14, vol: 0.22 }); break;
      case 'clang': this.tone({ f: 1250 * r(), type: 'square', dur: 0.14, vol: 0.07 }); this.tone({ f: 1870 * r(), type: 'square', dur: 0.2, vol: 0.05 }); this.noise({ f: 3500, dur: 0.07, vol: 0.2 }); break;
      case 'slam': this.tone({ f: 100, to: 26, dur: 0.55, vol: 0.5 }); this.noise({ f: 260, q: 0.5, dur: 0.4, vol: 0.45 }); break;
      case 'hurt': this.tone({ f: 160, to: 80, type: 'sawtooth', dur: 0.22, vol: 0.2 }); this.noise({ f: 600, dur: 0.1, vol: 0.2 }); break;
      case 'tele': this.tone({ f: 900, to: 90, dur: 0.22, vol: 0.18 }); this.noise({ f: 300, to: 4000, q: 4, dur: 0.26, vol: 0.2 }); break;
      case 'dodge': this.noise({ f: 500, to: 1600, dur: 0.16, vol: 0.14 }); break;
      case 'magic': this.tone({ f: 330, to: 990, type: 'triangle', dur: 0.3, vol: 0.14 }); this.tone({ f: 495, to: 1480, dur: 0.34, vol: 0.08, at: 0.03 }); break;
      case 'return': this.tone({ f: 700, to: 1400, dur: 0.12, vol: 0.09 }); break;
      case 'zap': this.noise({ f: 5000, to: 800, q: 6, dur: 0.18, vol: 0.3 }); this.tone({ f: 90, type: 'square', dur: 0.14, vol: 0.08 }); break;
      case 'freeze': this.tone({ f: 2100, to: 3400, type: 'triangle', dur: 0.2, vol: 0.08 }); this.noise({ f: 8000, type: 'highpass', dur: 0.2, vol: 0.12 }); break;
      case 'spot': this.tone({ f: 620, type: 'square', dur: 0.12, vol: 0.07 }); this.tone({ f: 930, type: 'square', dur: 0.22, vol: 0.07, at: 0.1 }); break;
      case 'curious': this.tone({ f: 300, to: 420, type: 'triangle', dur: 0.2, vol: 0.09 }); break;
      case 'card': this.tone({ f: 520, type: 'triangle', dur: 0.4, vol: 0.12 }); this.tone({ f: 780, type: 'triangle', dur: 0.5, vol: 0.1, at: 0.08 }); this.tone({ f: 1040, dur: 0.7, vol: 0.09, at: 0.16 }); break;
      case 'ui': this.tone({ f: 660, to: 880, dur: 0.07, vol: 0.08 }); break;
      case 'deny': this.tone({ f: 180, type: 'square', dur: 0.09, vol: 0.05 }); break;
      case 'pickup': this.tone({ f: 880, to: 1760, dur: 0.18, vol: 0.12 }); break;
      case 'boss': this.tone({ f: 55, to: 40, type: 'sawtooth', dur: 1.8, vol: 0.3, attack: 0.3 }); this.noise({ f: 120, q: 0.5, dur: 1.6, vol: 0.25 }); break;
      case 'win': [392, 523, 659, 784].forEach((f, i) => this.tone({ f, type: 'triangle', dur: 0.9, vol: 0.12, at: i * 0.13 })); break;
      case 'lose': [330, 277, 220, 165].forEach((f, i) => this.tone({ f, type: 'sawtooth', dur: 0.8, vol: 0.08, at: i * 0.22 })); break;
    }
  }
}
