'use strict';
/* Tiny synthesised sound effects: no assets, rate limited so big builds stay pleasant. */
(function () {
  let ctx = null;
  const last = {};
  /* music: a small step sequencer in D minor whose layers build with the battle */
  const BASS = [73.42, 73.42, 58.27, 65.41], ARP = [[293.7, 349.2, 440, 587.3], [293.7, 349.2, 440, 523.3], [233.1, 293.7, 349.2, 466.2], [261.6, 329.6, 392, 523.3]];
  const LEAD = [587.3, 0, 698.5, 659.3, 0, 587.3, 0, 440];
  let bus = null, noise = null, nextAt = 0, step = 0;
  function voice(freq, at, dur, type, vol, attack) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + (attack || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(bus); o.start(at); o.stop(at + dur + 0.02);
    return o;
  }
  function drum(at, vol, dur, hp) {
    if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise; f.type = hp ? 'highpass' : 'lowpass'; f.frequency.value = hp || 220;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f); f.connect(g); g.connect(bus); src.start(at); src.stop(at + dur + 0.02);
  }
  const Audio = {
    enabled: true, musicEnabled: true, level: 0,
    /* call every frame. level: 0 silent, 1 calm, 2 combat, 3 late waves, 4 boss */
    music(level) {
      this.level = this.musicEnabled ? level : 0;
      if (!ctx || ctx.state !== 'running') return;
      if (!bus) { bus = ctx.createGain(); bus.connect(ctx.destination); }
      bus.gain.setTargetAtTime(this.level ? 0.55 : 0, ctx.currentTime, 0.4);
      if (!this.level) { nextAt = 0; return; }
      const len = 60 / (this.level >= 4 ? 126 : this.level >= 2 ? 104 : 80) / 4;
      if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
      while (nextAt < ctx.currentTime + 0.25) {
        const i = step % 16, bar = (step / 16 | 0) % 4, at = nextAt, L = this.level;
        if (i === 0) { voice(BASS[bar], at, len * 15, 'triangle', 0.09, 0.3); voice(BASS[bar] * 3, at, len * 15, 'sine', 0.018, 0.8); }
        if (L === 1 && i % 8 === 4) voice(ARP[bar][(step / 8 | 0) % 4], at, len * 6, 'sine', 0.02, 0.1);
        if (L >= 2) { if (i % 8 === 0) { const o = voice(95, at, 0.16, 'sine', 0.2); o.frequency.exponentialRampToValueAtTime(42, at + 0.14); } if (i === 12) drum(at, 0.07, 0.12, 900); if (i % 4 === 2) voice(BASS[bar] * 2, at, len * 2, 'sawtooth', 0.022); }
        if (L >= 3) { if (i % 2 === 0) voice(ARP[bar][(i / 2) % 4], at, len * 1.8, 'triangle', 0.026); if (i % 2 === 1) drum(at, 0.025, 0.04, 6000); }
        if (L >= 4) { const n = LEAD[(step / 2 | 0) % 8]; if (i % 2 === 0 && n) voice(n, at, len * 3, 'square', 0.014); if (i % 4 === 0) drum(at, 0.09, 0.2); }
        step++; nextAt += len;
      }
    },
    unlock() {
      if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A(); }
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    tone(freq, to, dur, type, vol) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur);
    },
    play(name) {
      if (!this.enabled || !ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime, gap = { boom: 0.12, bolt: 0.1, coin: 0.12, die: 0.07, freeze: 0.2 }[name] || 0.05;
      if (now - (last[name] || 0) < gap) return;
      last[name] = now;
      if (name === 'boom') this.tone(120, 40, 0.25, 'sawtooth', 0.05);
      else if (name === 'bolt') this.tone(900, 220, 0.08, 'square', 0.015);
      else if (name === 'coin') this.tone(990, 1480, 0.09, 'triangle', 0.03);
      else if (name === 'die') this.tone(220, 70, 0.08, 'triangle', 0.035);
      else if (name === 'freeze') this.tone(1600, 700, 0.18, 'sine', 0.03);
      else if (name === 'leak') this.tone(160, 60, 0.35, 'sawtooth', 0.09);
      else if (name === 'tap') this.tone(520, 620, 0.05, 'triangle', 0.04);
      else if (name === 'horn') { this.tone(110, 104, 0.9, 'sawtooth', 0.08); this.tone(165, 156, 0.9, 'sawtooth', 0.05); }
      else if (name === 'fell') { this.tone(200, 35, 0.9, 'sawtooth', 0.1); this.tone(880, 220, 0.7, 'triangle', 0.05); }
      else if (name === 'smite') { this.tone(90, 34, 0.5, 'sawtooth', 0.09); this.tone(700, 140, 0.35, 'triangle', 0.05); }
      else if (name === 'chain') this.tone(440, 1320, 0.25, 'triangle', 0.05);
      else if (name === 'buy') this.tone(330, 660, 0.14, 'triangle', 0.06);
      else if (name === 'reward') { this.tone(440, 880, 0.3, 'triangle', 0.06); this.tone(660, 1320, 0.45, 'sine', 0.035); }
    }
  };
  OMW.Audio = Audio;
})();
