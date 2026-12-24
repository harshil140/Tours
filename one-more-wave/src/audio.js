'use strict';
/* Tiny synthesised sound effects: no assets, rate limited so big builds stay pleasant. */
(function () {
  let ctx = null;
  const last = {};
  const Audio = {
    enabled: true,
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
      else if (name === 'buy') this.tone(330, 660, 0.14, 'triangle', 0.06);
      else if (name === 'reward') { this.tone(440, 880, 0.3, 'triangle', 0.06); this.tone(660, 1320, 0.45, 'sine', 0.035); }
    }
  };
  OMW.Audio = Audio;
})();
