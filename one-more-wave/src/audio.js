'use strict';
/* === sound === medieval and meditative, played by small instruments built here: harp, lute, wooden flute, bowed strings, bells, a frame drum.
   Everything, effects included, is in D dorian and rings in the same stone hall, so nothing clashes. No sound files.
   Audio.music(level, hour) is called every frame. level: 0 silent, 1 calm, 2 battle, 3 late waves, 4 boss; hour: 'morning' | 'noon' | 'evening' | 'night'. */
(function () {
  let ctx = null, out = null, last = {}, plucked = {}, noise = null;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12), rand = (a, b) => a + Math.random() * (b - a);
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, note = s => 12 * (+s[1] + 1) + N[s[0]];

  /* ---------- the hall ---------- */
  function build() {
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 6; lim.attack.value = 0.01; lim.release.value = 0.3; lim.connect(ctx.destination);
    const bus = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const music = bus(0), fx = bus(1.5), hall = ctx.createConvolver(), wet = bus(0.55), wash = bus(0.35);
    const rate = ctx.sampleRate, len = Math.floor(rate * 1.8), ir = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len, k = 0.55 - 0.45 * t; lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = lp * Math.pow(1 - t, 3.2) * Math.min(1, i / (rate * 0.012)); } }
    hall.buffer = ir; music.connect(lim); music.connect(wet); wet.connect(hall); fx.connect(lim); fx.connect(wash); wash.connect(hall); hall.connect(lim);
    noise = ctx.createBuffer(1, rate * 2, rate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    out = { ctx, music, fx }; plucked = {};
  }
  function gain(at, peak, attack, dur, to, pan) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + attack); g.gain.setTargetAtTime(0.0001, at + attack, Math.max(0.01, (dur - attack) / 4));
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); return g;
  }
  function osc(type, f, at, dur, to) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.connect(to); o.start(at); o.stop(at + dur + 0.05); return o; }

  /* ---------- instruments ---------- */
  /* a plucked string (Karplus-Strong), worked out once for every third semitone and bent to the notes between */
  function string(kind, m) {
    const base = Math.round(m / 3) * 3, key = kind + base; if (plucked[key]) return [plucked[key], Math.pow(2, (m - base) / 12)];
    const rate = ctx.sampleRate, secs = kind === 'harp' ? 3.2 : 1.9, n = Math.floor(rate * secs), b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0), f = hz(base), period = rate / f - 0.5, P = Math.floor(period), frac = period - P, line = new Float32Array(P + 1), soft = kind === 'harp' ? 0.16 : 0.34;
    let lp = 0; for (let i = 0; i <= P; i++) { lp += ((Math.random() * 2 - 1) - lp) * soft; line[i] = lp; }
    let mean = 0; for (const v of line) mean += v; mean /= P + 1; for (let i = 0; i <= P; i++) line[i] -= mean;
    /* struck a fifth of the way along, like a finger near the middle */
    const q = Math.max(1, Math.floor(P / (kind === 'harp' ? 2.4 : 5))), was = line.slice(); for (let i = 0; i <= P; i++) line[i] = was[i] - 0.8 * was[(i + P + 1 - q) % (P + 1)];
    const keep = Math.pow(0.001, 1 / (f * secs * (kind === 'harp' ? 0.95 : 0.8))); let at = 0, prev = 0, peak = 0;
    for (let i = 0; i < n; i++) { const a = line[at], c = line[(at + 1) % (P + 1)], v = a + (c - a) * (1 - frac) , w = keep * (0.5 * v + 0.5 * prev); prev = v; d[i] = a; line[at] = w; at = (at + 1) % (P + 1); peak = Math.max(peak, Math.abs(a)); }
    for (let i = 0; i < n; i++) d[i] *= Math.min(1, i / 60) * Math.min(1, (n - i) / (rate * 0.2)) / (peak || 1);
    plucked[key] = b; return [b, Math.pow(2, (m - base) / 12)];
  }
  function pluck(kind, m, at, vol, to, pan) {
    const [b, bend] = string(kind, m);
    for (const d of kind === 'lute' ? [1, 1.0035] : [1]) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = bend * d; g.gain.value = kind === 'lute' ? vol * 0.6 : vol; s.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); s.start(at + (d > 1 ? 0.012 : 0)); }
  }
  /* a wooden flute: nearly a pure tone, a little breath, vibrato that comes in late */
  function flute(m, at, dur, vol, to) {
    const f = hz(m), g = ctx.createGain(), a = Math.min(0.12, dur * 0.3); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + a); g.gain.linearRampToValueAtTime(vol * 0.78, at + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, at + dur + 0.12); g.connect(to);
    const o = osc('sine', f, at, dur + 0.1, g); o.frequency.setValueAtTime(f * 0.985, at); o.frequency.linearRampToValueAtTime(f, at + 0.09);
    const h = ctx.createGain(); h.gain.value = 0.13; h.connect(g); osc('triangle', f * 2, at, dur + 0.1, h);
    if (dur > 0.8) { const v = ctx.createGain(); v.gain.setValueAtTime(0, at + 0.4); v.gain.linearRampToValueAtTime(f * 0.005, at + 1); v.connect(o.frequency); osc('sine', 4.8, at, dur + 0.1, v); }
    const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), b = ctx.createGain(); s.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 3; b.gain.value = 0.09; s.connect(bp); bp.connect(b); b.connect(g); s.start(at, rand(0, 1)); s.loop = true; s.stop(at + dur + 0.12);
  }
  /* bowed strings that swell and fade */
  function bow(m, at, dur, vol, to, pan) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.2; lp.frequency.setValueAtTime(320, at); lp.frequency.linearRampToValueAtTime(760, at + dur * 0.5); lp.frequency.linearRampToValueAtTime(340, at + dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + dur * 0.4); g.gain.linearRampToValueAtTime(vol * 0.85, at + dur * 0.65); g.gain.linearRampToValueAtTime(0.0001, at + dur * 1.12);
    lp.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); for (const d of [0.9975, 1.0025]) osc('sawtooth', hz(m) * d, at, dur * 1.12, lp);
  }
  function bell(m, at, vol, dur, to, pan) { for (const [k, v, l] of [[1, 1, 1], [2.003, 0.45, 0.7], [2.99, 0.2, 0.45], [4.6, 0.09, 0.22]]) { const g = gain(at, vol * v, 0.004, dur * l, to, pan); osc('sine', hz(m) * k, at, dur * l * 1.2, g); } }
  function drum(at, vol, low, to) {
    const g = gain(at, vol, 0.006, 0.5, to), o = osc('sine', low * 1.7, at, 0.6, g); o.frequency.exponentialRampToValueAtTime(low, at + 0.09);
    puff(at, vol * 0.3, 0.09, 'lowpass', 900, 700, to);
  }
  function puff(at, vol, dur, type, f0, f1, to, attack, q) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(at, vol, attack || 0.004, dur, to); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q || 0.7; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + dur); s.connect(f); f.connect(g); s.start(at, rand(0, 1)); s.stop(at + dur * 1.5);
  }

  /* ---------- the score ---------- 3/4, six quavers to the bar, eight bars to a verse */
  const verse = s => s.split('|').map(b => b.trim().split(' ').map(t => { const [p, l] = t.split(':'); return [p === '-' ? 0 : note(p), +l]; }));
  const TUNE = [
    verse('A4:3 B4:1 C5:2 | G4:4 E4:2 | F4:2 E4:1 F4:1 G4:2 | A4:5 -:1 | C5:3 A4:1 F4:2 | G4:3 A4:1 G4:1 E4:1 | B4:2 A4:1 G4:3 | D4:5 -:1'),
    verse('A4:2 C5:2 F5:2 | E5:4 D5:1 C5:1 | D5:3 A4:3 | C5:2 B4:1 A4:3 | B4:2 D5:2 B4:2 | C5:3 A4:3 | G4:2 A4:1 G4:1 E4:2 | D4:5 -:1'),
    verse('D5:4 C5:2 | A4:5 -:1 | G4:3 A4:3 | F4:4 -:2 | E4:3 G4:3 | A4:5 -:1 | C5:2 B4:2 G4:2 | A4:5 -:1')];
  /* the chords under each tune: low string, then the notes the harp climbs */
  const CH = { Dm: 'D3 A3 D4 F4', C: 'C3 G3 C4 E4', Am: 'A2 E3 A3 C4', F: 'F3 C4 F4 A4', G: 'G2 D3 G3 B3', D: 'D3 A3 D4 A4' }; for (const k in CH) CH[k] = CH[k].split(' ').map(note);
  const HARM = ['Dm C Dm Am F C G D', 'F C Dm Am G Am C D', 'Dm F C Dm C Am G Dm'].map(s => s.split(' '));
  /* who plays the tune, verse by verse; a verse without a tune lets the hall breathe */
  const PLAN = [[0, 0], [0, 1], [0, 0], [1, 1], [2, 0], [1, 0], [2, 1], [0, 1]];
  const HOUR = { morning: { lead: ['flute', 0], other: ['lute', 0], bow: 0.6, bell: 0 }, noon: { lead: ['lute', 0], other: ['flute', 0], bow: 0.7, bell: 0 }, evening: { lead: ['flute', -12], other: ['harp', 0], bow: 1.15, bell: 0 }, night: { lead: ['bell', 0], other: ['flute', -12], bow: 1, bell: 1, sparse: true } };
  let step = 0, nextAt = 0, wildAt = 0;
  const Q = 0.47; /* seconds to a quaver */
  function quaver(at, L, H) {
    const m = out.music, i = step % 6, bar = Math.floor(step / 6) % 8, v = Math.floor(step / 48) % PLAN.length, [tune, sings] = PLAN[v], ch = CH[HARM[tune][bar]], hum = () => rand(-0.008, 0.012), battle = L >= 2;
    /* the harp climbs and comes back; at night only every other note */
    const up = [0, 1, 2, 3, 2, 1][i]; if (!H.sparse || i % 2 === 0) pluck('harp', ch[up] , at + hum() + 0.01, (i === 0 ? 0.2 : 0.12) * rand(0.85, 1.1), m, -0.25);
    if (H.sparse && i === 0 && bar % 2 === 0) pluck('harp', ch[3] + 12, at + Q * 1.5, 0.06, m, 0.3);
    if (i === 0) {
      const len = Q * 6.2, b = 0.02 * H.bow * (battle ? 1.15 : 1); bow(ch[0], at, len, b * 1.3, m, -0.15); bow(ch[1], at, len, b, m, 0.2); if (v % 2 || battle) bow(ch[2], at, len, b * 0.6, m, 0.4);
      /* the drone, one long breath every two bars */
      if (bar % 2 === 0) { bow(note('D2'), at, len * 2, 0.028 * (L >= 4 ? 1.7 : 1), m); bow(note('A2'), at, len * 2, 0.014 * (L >= 4 ? 1.7 : 1), m, 0.1); }
      if (H.bell && bar % 4 === 0) bell(ch[2] + 12, at + Q * 2, 0.018, 4, m, 0.35);
    }
    if (sings) { let q = 0; for (const [p, l] of TUNE[tune][bar]) { if (q === i && p) { const [who, oct] = v % 4 === 3 || v === 7 ? H.other : H.lead, n = p + oct, t = at + hum() + 0.012; if (who === 'flute') flute(n, t, l * Q * 0.94, 0.06, m); else if (who === 'bell') bell(n, t, 0.045, 2.6, m, 0.2); else pluck(who, n, t, 0.26, m, 0.2); } q += l; } }
    /* battle never shouts: a frame drum joins, and for a boss it walks a little closer */
    if (battle) { if (i === 0) drum(at, L >= 4 ? 0.3 : 0.2, 62, m); else if (i === 3) drum(at, L >= 4 ? 0.2 : 0.11, 74, m); else if (L >= 3 && i === 5) drum(at, 0.075, 88, m); else if (L >= 4 && i === 2) drum(at, 0.08, 88, m); }
    step++;
  }
  /* birds in the morning, crickets at night, now and then */
  function wild(at, hour) {
    const to = out.fx, pan = rand(-0.8, 0.8);
    if (hour === 'night') for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) { const g = gain(at + k * 0.42 + i * 0.055, 0.006, 0.008, 0.035, to, pan); osc('sine', 4150, at + k * 0.42 + i * 0.055, 0.06, g); }
    else if (hour !== 'evening' || Math.random() < 0.4) { const f = rand(2300, 3300), n = 2 + Math.floor(rand(0, 4)); for (let i = 0; i < n; i++) { const t = at + i * rand(0.13, 0.19), g = gain(t, 0.007, 0.02, 0.1, to, pan), o = osc('sine', f, t, 0.12, g); o.frequency.exponentialRampToValueAtTime(f * rand(0.8, 1.35), t + 0.09); } }
  }

  /* ---------- effects ---------- every pitch is a step of the same scale */
  const SCALE = ['D4', 'F4', 'G4', 'A4', 'C5', 'D5', 'F5', 'G5', 'A5'].map(note); let rung = 0;
  const FX = {
    tap: (t, o) => { pluck('lute', note('A4'), t, 0.3, o); puff(t, 0.05, 0.03, 'bandpass', 1500, 900, o); },
    buy: (t, o) => { pluck('harp', note('D4'), t, 0.2, o); pluck('harp', note('A4'), t + 0.08, 0.18, o); drum(t, 0.12, 95, o); },
    reward: (t, o) => ['D4', 'A4', 'D5', 'F5', 'A5'].forEach((n, i) => pluck('harp', note(n), t + i * 0.085, 0.24, o, -0.3 + i * 0.15)),
    chain: (t, o) => ['A4', 'C5', 'D5'].forEach((n, i) => pluck('lute', note(n), t + i * 0.06, 0.16, o)),
    coin: (t, o) => bell(SCALE[5 + (rung++ % 4)] + 12, t, 0.04, 0.6, o, rand(-0.4, 0.4)),
    die: (t, o) => { drum(t, 0.11, rand(105, 130), o); },
    boom: (t, o) => { drum(t, 0.26, 52, o); puff(t, 0.09, 0.45, 'lowpass', 700, 120, o); },
    bolt: (t, o) => { puff(t, 0.05, 0.14, 'bandpass', 3200, 1300, o, 0.004, 1.2); pluck('harp', SCALE[6 + (rung++ % 3)], t, 0.1, o, rand(-0.4, 0.4)); },
    gust: (t, o) => puff(t, 0.26, 0.9, 'bandpass', 380, 900, o, 0.22, 0.9),
    freeze: (t, o) => { ['A5', 'D5', 'G5', 'C5'].forEach((n, i) => bell(note(n) + 12, t + i * 0.055, 0.045, 1.3, o, -0.4 + i * 0.27)); puff(t, 0.035, 0.5, 'highpass', 3000, 5000, o, 0.05); },
    leak: (t, o) => { bell(note('D3'), t, 0.13, 2.6, o); bell(note('A3'), t + 0.02, 0.05, 2, o); drum(t, 0.22, 55, o); },
    horn: (t, o) => { for (const [n, d, v] of [['D3', 0, 0.12], ['A3', 0.02, 0.08], ['D4', 0.5, 0.05]]) bow(note(n), t + d, 1.9, v, o); },
    smite: (t, o) => { drum(t, 0.3, 48, o); bell(note('D4'), t, 0.05, 1.6, o); puff(t, 0.06, 0.5, 'lowpass', 1200, 200, o); },
    fell: (t, o) => { drum(t, 0.34, 44, o); drum(t + 0.3, 0.2, 48, o); for (const [n, d] of [['D3', 0], ['A3', 0.12], ['D4', 0.24], ['F4', 0.36], ['A4', 0.48]]) bell(note(n), t + d, 0.05, 3.2, o); }
  };
  const GAP = { boom: 0.17, bolt: 0.14, coin: 0.16, die: 0.12, freeze: 0.35, gust: 0.5, leak: 0.3, tap: 0.04 };

  const Audio = {
    enabled: true, musicEnabled: true, level: 0, names: Object.keys(FX),
    music(level, hour) {
      this.level = this.musicEnabled ? level : 0; if (!ctx || ctx.state !== 'running') return; if (!out) build();
      const now = ctx.currentTime, want = this.level ? (this.level >= 4 ? 1.35 : this.level >= 2 ? 1.7 : 2.2) : 0; if (this._want !== want) { this._want = want; out.music.gain.setTargetAtTime(want, now, 0.9); }
      if (this.enabled && level && now > wildAt) { if (wildAt) wild(now + 0.05, hour); wildAt = now + rand(5, 13) * (hour === 'night' ? 0.6 : 1); }
      if (!this.level) { nextAt = 0; return; }
      if (nextAt < now) { nextAt = now + 0.08; step = Math.floor(step / 6) * 6; } /* after a pause, from the start of the bar */
      while (nextAt < now + 0.3) { quaver(nextAt, this.level, HOUR[hour] || HOUR.evening); nextAt += Q; }
    },
    unlock() {
      if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A({ latencyHint: 'balanced' }); }
      if (ctx && ctx.state === 'suspended' && !document.hidden) ctx.resume();
    },
    /* the phone goes quiet when the game is put away */
    hush(away) { if (ctx) { if (away) ctx.suspend(); else ctx.resume(); } },
    play(name) {
      if (!this.enabled || !ctx || ctx.state !== 'running' || !FX[name]) return; if (!out) build();
      const now = ctx.currentTime; if (now - (last[name] === undefined ? -9 : last[name]) < (GAP[name] || 0.06)) return; last[name] = now; FX[name](now + 0.005, out.fx);
    },
    /* for checking by ear or by numbers: write some seconds of music, or one effect, into an offline context */
    sketch(c, secs, level, hour, name) { const keep = [ctx, out, step, plucked, noise]; ctx = c; build(); if (name) FX[name](0.05, out.fx); else { out.music.gain.value = level >= 4 ? 1.35 : level >= 2 ? 1.7 : 2.2; step = level > 1 ? 48 : 0; for (let t = 0.1; t < secs; t += Q) quaver(t, level, HOUR[hour]); } [ctx, out, step, plucked, noise] = keep; return c.startRendering(); }
  };
  OMW.Audio = Audio;
})();
