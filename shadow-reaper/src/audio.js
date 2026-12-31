// Fully synthesized audio (no asset files): a bamboo-flute melody over a soft
// drone, drums that join in a fight, ambience and sound effects, on WebAudio.

// Bhupali, a calm five-note evening raga, in D
const NOTE = { A: 440, B: 493.9, d: 587.3, e: 659.3, f: 740, a: 880, b: 987.8, D: 1174.7 };
// each phrase is [note, length in beats]; a rest is '-'
const PHRASES = [
  [['d', 3], ['e', 1], ['f', 4], ['e', 2], ['d', 2], ['B', 2], ['A', 6]],
  [['f', 2], ['a', 4], ['b', 2], ['a', 2], ['f', 2], ['e', 6]],
  [['A', 2], ['B', 2], ['d', 4], ['f', 2], ['e', 2], ['d', 8]],
  [['a', 3], ['b', 1], ['D', 6], ['b', 2], ['a', 2], ['f', 6]],
  [['e', 2], ['f', 2], ['a', 2], ['f', 2], ['e', 2], ['d', 2], ['B', 2], ['d', 8]],
];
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

    // a quiet tanpura-like drone: root and fifth, gently beating
    this.pad = ctx.createGain();
    this.pad.gain.value = 0.05;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    this.pad.connect(lp).connect(this.musicBus);
    for (const [f, detune, type] of [[146.8, -3, 'triangle'], [146.8, 4, 'sine'], [220, 2, 'sine'], [293.7, -2, 'sine'], [73.4, 0, 'sine']]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(this.pad);
      o.start();
    }
    // the flute plays into a long soft echo, like a stone hall
    this.flute_ = ctx.createGain();
    this.flute_.connect(this.musicBus);
    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.46;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.38;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 1800;
    this.flute_.connect(delay);
    delay.connect(damp).connect(feedback).connect(delay);
    damp.connect(this.musicBus);
    this.phrase = 0;
    this.noteAt = ctx.currentTime + 1.2;
    this.notes = [];
    // wind ambience
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuf;
    wind.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 330;
    bp.Q.value = 0.7;
    const wg = ctx.createGain();
    wg.gain.value = 0.022;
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

  // one breath of flute: a near-pure tone with vibrato that blooms late, a
  // faint overtone, a little air, and a slide in from the note before
  flute(f, from, at, dur, vol) {
    const ctx = this.ctx;
    const t = ctx.currentTime + at;
    const end = t + dur;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.12);
    g.gain.linearRampToValueAtTime(vol * 0.82, t + Math.max(0.14, dur * 0.7));
    g.gain.linearRampToValueAtTime(0.0001, end + 0.14);
    g.connect(this.flute_);

    const vib = ctx.createOscillator();
    const depth = ctx.createGain();
    vib.frequency.value = 5;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.009, t + Math.min(dur, 0.9));
    vib.connect(depth);
    vib.start(t);
    vib.stop(end + 0.2);

    for (const [mul, level] of [[1, 1], [2, 0.14], [3, 0.04]]) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(from * mul, t);
      o.frequency.exponentialRampToValueAtTime(f * mul, t + 0.09);
      depth.connect(o.frequency);
      og.gain.value = level;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(end + 0.2);
    }
    this.noise({ f: f * 2, q: 6, dur: Math.min(dur, 0.5), vol: vol * 0.22, at, bus: g });
  }

  melody(intensity) {
    const ctx = this.ctx;
    const beat = 0.42;
    while (this.noteAt < ctx.currentTime + 0.3) {
      if (!this.notes.length) {
        const phrase = PHRASES[this.phrase++ % PHRASES.length];
        this.notes = [...phrase, ['-', 4 + Math.floor(Math.random() * 5)]];
        this.prev = null;
      }
      const [name, beats] = this.notes.shift();
      const dur = beats * beat;
      // the flute steps back once blades are out, and leaves the boss to the drums
      const calm = this.boss ? 0 : 1 - Math.min(1, Math.max(0, intensity - 0.45) * 2);
      if (name !== '-' && calm > 0.05) {
        const f = NOTE[name];
        this.flute(f, this.prev ?? f * 0.97, Math.max(0, this.noteAt - ctx.currentTime), dur * 0.94, 0.11 * calm);
        this.prev = f;
      }
      this.noteAt += dur;
    }
  }

  schedule() {
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    this.intensity += (this.target - this.intensity) * 0.08;
    const i = this.intensity;
    const bus = this.musicBus;
    const beat = this.boss ? 0.16 : 0.21;
    // after a pause or a hidden tab, carry on from now
    if (this.next < ctx.currentTime - 0.5) this.next = ctx.currentTime;
    if (this.noteAt < ctx.currentTime - 0.5) this.noteAt = ctx.currentTime;
    this.melody(i);
    while (this.next < ctx.currentTime + 0.25) {
      const at = Math.max(0, this.next - ctx.currentTime);
      const s = this.step++;
      // heartbeat pulse when suspicious
      if (i > 0.2 && s % 8 === 0) this.tone({ f: 70, to: 40, dur: 0.22, vol: 0.1 * Math.min(1, i * 2), at, bus });
      if (i > 0.2 && s % 8 === 2) this.tone({ f: 62, to: 38, dur: 0.18, vol: 0.06 * Math.min(1, i * 2), at, bus });
      // hand drums and a plucked figure in combat, in the flute's own scale
      if (i > 0.55) {
        const k = (i - 0.55) * 2.2;
        if (s % 4 === 0) this.tone({ f: 130, to: 45, dur: 0.2, vol: 0.2 * k, at, bus });
        if (s % 8 === 4 || s % 16 === 14) this.tone({ f: 240, to: 180, dur: 0.1, vol: 0.09 * k, at, bus });
        if (s % 2 === 1) this.noise({ f: 6000, type: 'highpass', dur: 0.03, vol: 0.025 * k, at, bus });
        const riff = this.boss ? [146.8, 146.8, 164.8, 146.8, 220, 185, 164.8, 123.5] : [146.8, 220, 246.9, 220, 293.7, 246.9, 220, 164.8];
        if (s % 2 === 0) this.tone({ f: riff[(s >> 1) % 8], type: 'triangle', dur: 0.24, vol: 0.075 * k, at, bus });
      }
      // a killing streak brings the drums in, fuller with every kill
      const streak = this.streak ?? 0;
      if (streak >= 2 && i <= 0.55) {
        const k = Math.min(1, streak / 6);
        if (s % 4 === 0) this.tone({ f: 130, to: 45, dur: 0.2, vol: 0.14 + 0.12 * k, at, bus });
        if (s % 8 === 4) this.tone({ f: 240, to: 180, dur: 0.1, vol: 0.1 * k, at, bus });
        if (streak >= 3 && s % 2 === 1) this.noise({ f: 6000, type: 'highpass', dur: 0.03, vol: 0.04 * k, at, bus });
        if (streak >= 4 && s % 2 === 0) this.tone({ f: [146.8, 220, 246.9, 220, 293.7, 246.9, 220, 164.8][(s >> 1) % 8], type: 'triangle', dur: 0.24, vol: 0.07 * k, at, bus });
      }
      this.next += beat;
    }
  }

  // wind rising and falling, with the hiss of dry leaves inside it
  gust(k = 1) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    for (const [f, peak, q, type] of [[420, 0.16, 0.8, 'bandpass'], [3800, 0.035, 0.6, 'highpass']]) {
      const s = ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      s.loop = true;
      const fl = ctx.createBiquadFilter();
      fl.type = type;
      fl.Q.value = q;
      fl.frequency.setValueAtTime(f, t);
      fl.frequency.linearRampToValueAtTime(f * 1.9, t + 1.6);
      fl.frequency.linearRampToValueAtTime(f * 0.8, t + 3.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak * k, t + 1.5);
      g.gain.linearRampToValueAtTime(0.0001, t + 3.4);
      s.connect(fl).connect(g).connect(this.sfxBus);
      s.start(t, Math.random() * 0.5);
      s.stop(t + 3.5);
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
      // each kill in a streak rings a step higher
      case 'streak': { const f = 440 * 2 ** (Math.min(k - 1, 10) / 6); this.tone({ f, type: 'triangle', dur: 0.18, vol: 0.13 }); this.tone({ f: f * 1.5, dur: 0.26, vol: 0.07, at: 0.05 }); break; }
      // the blade going through: heavier the longer the streak
      case 'cleave': { const w = Math.min(k, 6); this.noise({ f: 5200, to: 700, q: 1.5, dur: 0.16, vol: 0.34 }); this.tone({ f: 150 - w * 10, to: 30, dur: 0.22 + w * 0.02, vol: 0.34 + w * 0.02 }); this.tone({ f: 2400, to: 1800, dur: 0.18, vol: 0.05, at: 0.02 }); break; }
      case 'card': this.tone({ f: 520, type: 'triangle', dur: 0.4, vol: 0.12 }); this.tone({ f: 780, type: 'triangle', dur: 0.5, vol: 0.1, at: 0.08 }); this.tone({ f: 1040, dur: 0.7, vol: 0.09, at: 0.16 }); break;
      case 'gust': this.gust(k); break;
      case 'rustle': for (let i = 0; i < 4; i++) this.noise({ f: (2600 + Math.random() * 2600) * r(), q: 1.2, dur: 0.05, vol: 0.09 * k, at: i * 0.028 }); break;
      case 'bird': {
        const base = 2300 + Math.random() * 900;
        for (let i = 0; i < 2 + ((Math.random() * 4) | 0); i++) this.tone({ f: base * r(), to: base * (i % 2 ? 1.35 : 0.78), dur: 0.09, vol: 0.028, at: i * 0.14, attack: 0.02 });
        break;
      }
      case 'cricket': for (let i = 0; i < 9; i++) this.tone({ f: 4300, dur: 0.028, vol: 0.016, at: i * 0.052 + (i > 4 ? 0.2 : 0) }); break;
      case 'trickle': this.noise({ f: 900 + Math.random() * 1400, to: 2600, q: 7, dur: 0.12, vol: 0.05 * k }); break;
      case 'ui': this.tone({ f: 660, to: 880, dur: 0.07, vol: 0.08 }); break;
      case 'deny': this.tone({ f: 180, type: 'square', dur: 0.09, vol: 0.05 }); break;
      case 'pickup': this.tone({ f: 880, to: 1760, dur: 0.18, vol: 0.12 }); break;
      case 'vanish': this.noise({ f: 1400, to: 250, q: 0.6, dur: 0.55, vol: 0.2 }); this.tone({ f: 880, to: 1320, dur: 0.45, vol: 0.05, attack: 0.05 }); break;
      case 'boss': this.tone({ f: 55, to: 40, type: 'sawtooth', dur: 1.8, vol: 0.3, attack: 0.3 }); this.noise({ f: 120, q: 0.5, dur: 1.6, vol: 0.25 }); break;
      case 'win': [392, 523, 659, 784].forEach((f, i) => this.tone({ f, type: 'triangle', dur: 0.9, vol: 0.12, at: i * 0.13 })); break;
      case 'lose': [330, 277, 220, 165].forEach((f, i) => this.tone({ f, type: 'sawtooth', dur: 0.8, vol: 0.08, at: i * 0.22 })); break;
    }
  }
}
