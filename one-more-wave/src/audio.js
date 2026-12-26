'use strict';
/* === sound === medieval and meditative, played by wind and breath, all built here: a wooden flute,
   a low flute that answers it, soft held chords, a few bells, a frame drum. Nothing plucked: no harp, lute or guitar.
   Everything, effects included, keeps to the white notes (D dorian in the old hall, C major in the rainforest) and rings in the same stone hall, so nothing clashes. No sound files.
   Audio.music(level, hour, map) is called every frame. level: 0 silent, 1 calm, 2 battle, 3 late waves, 4 boss; hour: 'morning' | 'noon' | 'evening' | 'night'. */
(function () {
  let ctx = null, out = null, last = {}, noise = null;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12), rand = (a, b) => a + Math.random() * (b - a);
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, note = s => 12 * (+s[1] + 1) + N[s[0]];

  /* the two sliders, 0 to 100; 50 is normal, the rest is there for quiet phones */
  const vol = { sound: 50, music: 50 }, TOP = 2.9, FXTOP = 4.8, bend = v => v / 100, loud = level => (level >= 4 ? 1.35 : level >= 2 ? 1.7 : 2.2) * 2;

  /* ---------- the hall ---------- */
  function build() {
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 2; lim.ratio.value = 18; lim.attack.value = 0.004; lim.release.value = 0.3;
    /* the last inch: loud peaks are rounded off, never cracked */
    const round = ctx.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i <= 1024; i++) { const x = i / 512 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); } round.curve = curve; lim.connect(round); round.connect(ctx.destination);
    const bus = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const music = bus(0), fx = bus(FXTOP * bend(vol.sound)), hall = ctx.createConvolver(), wet = bus(0.55), wash = bus(0.35);
    const rate = ctx.sampleRate, len = Math.floor(rate * 2.6), ir = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len, k = 0.55 - 0.45 * t; lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = lp * Math.pow(1 - t, 3.2) * Math.min(1, i / (rate * 0.012)); } }
    /* played through earphones as a rule: keep the warmth, drop only the rumble, and lift the middle a little, where the flute speaks */
    const deep = ctx.createBiquadFilter(), mid = ctx.createBiquadFilter(); deep.type = 'highpass'; deep.frequency.value = 60; mid.type = 'peaking'; mid.frequency.value = 950; mid.Q.value = 0.5; mid.gain.value = 5; music.connect(deep); deep.connect(mid);
    /* loud and soft notes are evened out first, so that the volume slider after it has room to work */
    const even = ctx.createDynamicsCompressor(), level = bus(TOP * bend(vol.music)); even.threshold.value = -30; even.knee.value = 12; even.ratio.value = 8; even.attack.value = 0.02; even.release.value = 0.35;
    mid.connect(even); even.connect(level);
    hall.buffer = ir; level.connect(lim); level.connect(wet); wet.connect(hall); fx.connect(lim); fx.connect(wash); wash.connect(hall); hall.connect(lim);
    noise = ctx.createBuffer(1, rate * 2, rate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    out = { ctx, music, fx, level };
  }
  function gain(at, peak, attack, dur, to, pan) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + attack); g.gain.setTargetAtTime(0.0001, at + attack, Math.max(0.01, (dur - attack) / 4));
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); return g;
  }
  function osc(type, f, at, dur, to) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.connect(to); o.start(at); o.stop(at + dur + 0.05); return o; }

  /* ---------- instruments ---------- */
  /* a wooden flute: nearly a pure tone, breath around it, notes that lean into each other, vibrato that comes in late. `low`: the wider, darker pipe */
  function flute(m, at, dur, vol, to, low, pan, plain) { /* plain: a voice in the background, without breath or the highest tones, for less work */
    const f = hz(m), g = ctx.createGain(), a = Math.min(low ? 0.24 : 0.16, dur * 0.4), end = at + dur + 0.28; g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol * 0.8, at + a); g.gain.linearRampToValueAtTime(vol, at + Math.max(a + 0.02, dur * 0.45)); g.gain.linearRampToValueAtTime(vol * 0.7, at + dur * 0.92); g.gain.linearRampToValueAtTime(0.0001, end);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to);
    const o = osc('sine', f, at, dur + 0.3, g); o.frequency.setValueAtTime(f * 0.99, at); o.frequency.linearRampToValueAtTime(f, at + 0.12);
    for (const [k, v] of plain ? [[2, 0.42]] : low ? [[2, 0.42], [3, 0.2], [4, 0.07]] : [[2, 0.22], [3, 0.08], [4, 0.025]]) { const h = ctx.createGain(); h.gain.value = v; h.connect(g); osc('sine', f * k, at, dur + 0.3, h); }
    if (dur > 0.9) { const v = ctx.createGain(); v.gain.setValueAtTime(0, at + 0.45); v.gain.linearRampToValueAtTime(f * 0.0042, at + 1.2); v.connect(o.frequency); osc('sine', 4.4, at, dur + 0.3, v); }
    if (plain) return; const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), b = ctx.createGain(); s.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2.2; b.gain.value = low ? 0.1 : 0.06; s.connect(bp); bp.connect(b); b.connect(g); s.loop = true; s.start(at, rand(0, 1)); s.stop(end);
  }
  /* a held chord note, soft as a small organ in the next room */
  function hold(m, at, dur, vol, to, pan, plain) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.3; lp.frequency.value = Math.min(1100, hz(m) * 2.6);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + dur * 0.42); g.gain.linearRampToValueAtTime(vol * 0.85, at + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, at + dur * 1.25);
    lp.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); for (const d of plain ? [1] : [0.9985, 1.0015]) osc('triangle', hz(m) * d, at, dur * 1.25, lp);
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

  /* ---------- the scores ---------- six quavers to the bar, eight bars to a verse. Every song keeps to the white notes, so all effects fit all of them */
  const verse = s => s.split('|').map(b => b.trim().split(' ').map(t => { const [p, l] = t.split(':'); return [p === '-' ? 0 : note(p), +l]; }));
  /* the chords under each tune: low string, then the notes above it */
  const CH = { Dm: 'D3 A3 D4 F4', C: 'C3 G3 C4 E4', Am: 'A2 E3 A3 C4', F: 'F3 C4 F4 A4', G: 'G2 D3 G3 B3', D: 'D3 A3 D4 A4', Em: 'E3 B3 E4 G4', Fl: 'F2 C3 F3 A3' }; for (const k in CH) CH[k] = CH[k].split(' ').map(note);
  const harm = (...a) => a.map(s => s.split(' '));
  /* q: seconds to a quaver. plan: verse by verse, which tune, and whether it is sung; a verse without a tune lets the hall breathe.
     hour: lead is who sings (low pipe or not) and how far from the written octave, other is who answers; pad: how full the chords are */
  const GARDEN = new Set(['temple', 'blossom', 'lagoon']); /* lands that share the warm song */
  const SONGS = {
    /* D dorian, 3/4: the old hall, calm and a little wistful */
    hall: {
      q: 0.62, play: hallBar, tune: [
        verse('A4:3 B4:1 C5:2 | G4:4 E4:2 | F4:2 E4:1 F4:1 G4:2 | A4:5 -:1 | C5:3 A4:1 F4:2 | G4:3 A4:1 G4:1 E4:1 | B4:2 A4:1 G4:3 | D4:5 -:1'),
        verse('A4:2 C5:2 F5:2 | E5:4 D5:1 C5:1 | D5:3 A4:3 | C5:2 B4:1 A4:3 | B4:2 D5:2 B4:2 | C5:3 A4:3 | G4:2 A4:1 G4:1 E4:2 | D4:5 -:1'),
        verse('D5:4 C5:2 | A4:5 -:1 | G4:3 A4:3 | F4:4 -:2 | E4:3 G4:3 | A4:5 -:1 | C5:2 B4:2 G4:2 | A4:5 -:1')],
      harm: harm('Dm C Dm Am F C G D', 'F C Dm Am G Am C D', 'Dm F C Dm C Am G Dm'), plan: [[0, 0], [0, 1], [0, 0], [1, 1], [2, 0], [1, 0], [2, 1], [0, 1]],
      hour: { morning: { lead: [false, 0], other: [true, 0], pad: 0.8, bell: 0 }, noon: { lead: [true, 0], other: [false, 0], pad: 0.9, bell: 0 }, evening: { lead: [false, 0], other: [true, -12], pad: 1.2, bell: 0 }, night: { lead: [true, -12], other: [false, 0], pad: 1.1, bell: 1 } }
    },
    /* C major, a rocking 6/8: the rainforest, warm, cosy and glad. Two flutes sing together over a breath organ */
    jungle: {
      q: 0.44, play: jungleBar, tune: [
        verse('G4:2 C5:1 E5:3 | D5:2 C5:1 A4:3 | G4:2 A4:1 C5:2 E5:1 | D5:5 -:1 | E5:2 D5:1 C5:3 | A4:2 C5:1 D5:2 C5:1 | B4:2 C5:1 D5:2 B4:1 | C5:5 -:1'),
        verse('A4:2 C5:1 F5:3 | E5:2 D5:1 C5:3 | A4:2 C5:1 D5:2 C5:1 | G4:5 -:1 | C5:2 D5:1 E5:3 | F5:2 E5:1 C5:3 | D5:2 E5:1 D5:2 B4:1 | C5:5 -:1'),
        verse('E5:4 D5:2 | D5:3 B4:3 | C5:4 A4:2 | G4:5 -:1 | A4:3 C5:3 | E5:3 D5:1 C5:2 | F5:3 D5:3 | D5:5 -:1')],
      harm: harm('C Fl C G Am Fl G C', 'Fl C Fl C Am Fl G C', 'Am Em Fl C Fl C Dm G'), plan: [[0, 0], [0, 1], [1, 1], [2, 0], [2, 1], [0, 1], [1, 0], [1, 1]],
      hour: { morning: { lead: [false, 0], other: [true, 0], pad: 0.9, bell: 1 }, noon: { lead: [false, 0], other: [true, 0], pad: 1, bell: 0 }, evening: { lead: [true, 0], other: [false, 0], pad: 1.25, bell: 0 }, night: { lead: [true, -12], other: [true, 0], pad: 1.2, bell: 1, hush: 1 } }
    }
  };
  let song = SONGS.hall, step = 0, nextAt = 0, wildAt = 0, turnAt = 0;
  const hum = () => rand(-0.008, 0.012);
  /* where the song stands now: verse, bar, chord */
  function place(at) { const bar = Math.floor(at / 6) % 8, v = Math.floor(at / 48) % song.plan.length, [tune, sings] = song.plan[v]; return { i: at % 6, bar, v, tune, sings, ch: CH[song.harm[tune][bar]] }; }
  function quaver(at, L, H) { song.play(at, L, H, place(step), song.q, out.music); step++; }
  function sing(at, p, H, m, then) { if (p.sings) { let q = 0; for (const [n, l] of song.tune[p.tune][p.bar]) { if (q === p.i && n) then(n, l, p.v % 4 === 3 ? H.other : H.lead); q += l; } } }
  function hallBar(at, L, H, p, Q, m) {
    const { i, bar, v, sings, ch } = p, battle = L >= 2;
    if (i === 0) {
      const len = Q * 6, b = 0.017 * H.pad; hold(ch[1], at, len, b, m, -0.3); hold(ch[2], at, len, b * 0.8, m, 0.3); hold(ch[3], at, len, b * 0.5, m, 0); hold(ch[0], at, len, b * 0.7, m);
      /* the drone, one long breath every two bars */
      if (bar % 2 === 0) { hold(note('D2'), at, len * 2, 0.02 * (L >= 4 ? 1.6 : 1), m); hold(note('A2'), at, len * 2, 0.012 * (L >= 4 ? 1.6 : 1), m, 0.1); }
      if (H.bell && bar % 4 === 0) bell(ch[2] + 12, at + Q * 2, 0.013, 4.5, m, 0.35);
    }
    sing(at, p, H, m, (n, l, [low, oct]) => flute(n + oct, at + hum() + 0.012, l * Q, low ? 0.078 : 0.07, m, low, 0.08));
    /* between verses, and under every second one, a low flute moves slowly through the chord */
    if ((!sings || v % 2) && i === 0) { flute(ch[bar % 2 ? 2 : 3], at + 0.05, Q * (bar % 2 ? 5.4 : 3), sings ? 0.02 : 0.05, m, true, -0.35); if (bar % 2 === 0) flute(ch[2], at + Q * 3, Q * 2.7, sings ? 0.018 : 0.045, m, true, -0.35); }
    /* battle never shouts: a frame drum joins, and for a boss it walks a little closer */
    if (battle) { if (i === 0) drum(at, L >= 4 ? 0.17 : 0.09, 58, m); else if (i === 3) drum(at, L >= 4 ? 0.1 : 0.05, 68, m); else if (L >= 4 && i === 5) drum(at, 0.04, 80, m); }
  }
  function jungleBar(at, L, H, p, Q, m) {
    const { i, bar, v, sings, ch } = p, b = 0.018 * H.pad, up = k => ch[k] < 50 ? ch[k] + 12 : ch[k];
    if (i === 0) { hold(ch[0], at, Q * 6, b * 1.1, m); hold(ch[1], at, Q * 6, b * 1.1, m, 0, true); if (bar % 4 === 0) hold(note('C2'), at, Q * 24, 0.022 * (L >= 4 ? 1.8 : 1), m, 0, true); }
    /* the breath organ rocks: long, short, long, short */
    if (i === 0 || i === 3) { hold(up(2), at, Q * 2.4, b * 1.5, m, 0, true); hold(up(3), at + 0.02, Q * 2.4, b * 1.25, m, 0, true); }
    /* the tune, and on its longer notes a second flute a third or so below, from the same chord */
    sing(at, p, H, m, (n, l, [low, oct]) => {
      const t = at + hum() + 0.012; flute(n + oct, t, l * Q, low ? 0.078 : 0.068, m, low, 0.12); if (l < 2) return;
      let under = 0; for (const c of ch) for (const o of [0, 12, 24]) { const d = n - c - o; if (d >= 3 && d <= 9 && c + o > under) under = c + o; } if (under) flute(under + oct, t + 0.02, l * Q, 0.034, m, true, -0.3, true);
    });
    /* between verses two pipes call to each other through the leaves */
    if (!sings) { if (bar % 2 === 0) { if (i === 0) flute(up(2) + (H.hush ? 0 : 12), at + 0.03, Q * 1.9, 0.045, m, true, -0.4); if (i === 2) flute(up(3) + (H.hush ? 0 : 12), at + 0.03, Q * 3.4, 0.05, m, true, -0.4); } else if (i === 1) flute(up(1) + 12, at + 0.03, Q * 4.4, 0.036, m, !!H.hush, 0.4); }
    if (H.bell && i === 3 && bar % 4 === 3) { bell(note('G5'), at, 0.011, 2.6, m, 0.4); bell(note('C6'), at + Q, 0.009, 3, m, 0.5); }
    /* a hand drum and a seed rattle keep the sway, softer at night; battle only leans on them */
    const k = L >= 4 ? 1.6 : L >= 2 ? 1.05 : H.hush ? 0.45 : 0.75; if (i === 0) drum(at, 0.1 * k, L >= 4 ? 60 : 72, m); else if (i === 3) drum(at, 0.055 * k, 92, m); else if (i === 5 && bar % 2) drum(at, 0.035 * k, 104, m);
    if (!H.hush || L >= 2) { if (i % 3 === 2) puff(at, 0.014, 0.1, 'bandpass', 4200, 3400, m, 0.02, 1); }
  }
  /* birds in the morning, crickets at night, now and then */
  function wild(at, hour) {
    const to = out.fx, pan = rand(-0.8, 0.8);
    if (hour === 'night') for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) { const g = gain(at + k * 0.42 + i * 0.055, 0.006, 0.008, 0.035, to, pan); osc('sine', 4150, at + k * 0.42 + i * 0.055, 0.06, g); }
    else if (hour !== 'evening' || Math.random() < 0.4) { const f = rand(2300, 3300), n = 2 + Math.floor(rand(0, 4)); for (let i = 0; i < n; i++) { const t = at + i * rand(0.13, 0.19), g = gain(t, 0.007, 0.02, 0.1, to, pan), o = osc('sine', f, t, 0.12, g); o.frequency.exponentialRampToValueAtTime(f * rand(0.8, 1.35), t + 0.09); } }
  }

  /* ---------- effects ---------- every pitch is a step of the same scale */
  const SCALE = ['D4', 'F4', 'G4', 'A4', 'C5', 'D5', 'F5', 'G5', 'A5'].map(note); let rung = 0, sigh = 0, crowd = 0, fellAt = -9;
  const FX = {
    tap: (t, o) => { bell(note('A4'), t, 0.05, 0.28, o); puff(t, 0.05, 0.04, 'bandpass', 900, 500, o); },
    buy: (t, o) => { bell(note('D5'), t, 0.05, 0.8, o); bell(note('A5'), t + 0.09, 0.04, 0.9, o); drum(t, 0.12, 95, o); },
    reward: (t, o) => ['D4', 'A4', 'D5', 'F5', 'A5'].forEach((n, i) => flute(note(n), t + i * 0.12, i === 4 ? 0.7 : 0.16, 0.06, o, false, -0.3 + i * 0.15)),
    chain: (t, o) => ['A4', 'C5', 'D5'].forEach((n, i) => bell(note(n) + 12, t + i * 0.06, 0.03, 0.5, o)),
    coin: (t, o) => bell(SCALE[5 + (rung++ % 4)] + 12, t, 0.04, 0.6, o, rand(-0.4, 0.4)),
    /* a foe falls: its last breath, one note of the chord the hall is holding, sinking away. Small ones sigh high, big ones low with a soft thud; a crowd falls quietly */
    die: (t, o, size) => {
      const { ch } = place(Math.max(0, step - 1)), big = (size || 0.26) >= 0.3, small = size && size < 0.24;
      crowd = t - fellAt < 0.6 ? Math.min(4, crowd + 1) : 0; fellAt = t;
      const m = ch[1 + (sigh++ * 2) % 3] + (small ? 12 : 0) - (big ? 12 : 0) + (ch[1] < 52 && !big ? 12 : 0), f = hz(m), dur = big ? 0.85 : small ? 0.4 : 0.6, vol = (big ? 0.2 : 0.16) * (1 - crowd * 0.14), pan = rand(-0.35, 0.35), g = gain(t, vol, 0.045, dur, o, pan);
      for (const [k, w] of [[1, 1], [2, 0.3], [3, 0.1]]) { const h = ctx.createGain(); h.gain.value = w; h.connect(g); const s = osc('sine', f * k, t, dur * 1.2, h); s.frequency.setValueAtTime(f * k, t + dur * 0.22); s.frequency.exponentialRampToValueAtTime(f * k * 0.84, t + dur * 1.1); }
      puff(t, vol * 0.5, dur * 0.7, 'bandpass', f * 2.4, f * 1.3, o, 0.05, 1.4); if (big) drum(t + 0.03, 0.09, 62, o);
    },
    boom: (t, o) => { drum(t, 0.26, 52, o); puff(t, 0.09, 0.45, 'lowpass', 700, 120, o); },
    bolt: (t, o) => { puff(t, 0.05, 0.14, 'bandpass', 3200, 1300, o, 0.004, 1.2); puff(t, 0.05, 0.07, 'lowpass', 500, 200, o); },
    gust: (t, o) => puff(t, 0.26, 0.9, 'bandpass', 380, 900, o, 0.22, 0.9),
    freeze: (t, o) => { ['A5', 'D5', 'G5', 'C5'].forEach((n, i) => bell(note(n) + 12, t + i * 0.055, 0.045, 1.3, o, -0.4 + i * 0.27)); puff(t, 0.035, 0.5, 'highpass', 3000, 5000, o, 0.05); },
    leak: (t, o) => { bell(note('D3'), t, 0.13, 2.6, o); bell(note('A3'), t + 0.02, 0.05, 2, o); drum(t, 0.22, 55, o); },
    horn: (t, o) => { for (const [n, d, v] of [['D3', 0, 0.12], ['A3', 0.02, 0.08], ['D4', 0.5, 0.05]]) bow(note(n), t + d, 1.9, v, o); },
    smite: (t, o) => { drum(t, 0.3, 48, o); bell(note('D4'), t, 0.05, 1.6, o); puff(t, 0.06, 0.5, 'lowpass', 1200, 200, o); },
    fell: (t, o) => { drum(t, 0.34, 44, o); drum(t + 0.3, 0.2, 48, o); for (const [n, d] of [['D3', 0], ['A3', 0.12], ['D4', 0.24], ['F4', 0.36], ['A4', 0.48]]) bell(note(n), t + d, 0.05, 3.2, o); }
  };
  const GAP = { boom: 0.17, bolt: 0.14, coin: 0.16, die: 0.17, freeze: 0.35, gust: 0.5, leak: 0.3, tap: 0.04 };

  const Audio = {
    level: 0, names: Object.keys(FX), vol,
    setVolume(which, v) { vol[which] = Math.max(0, Math.min(100, +v || 0)); if (out && which === 'sound') out.fx.gain.setTargetAtTime(FXTOP * bend(vol.sound), ctx.currentTime, 0.03);
      if (out && which === 'music') { out.level.gain.setTargetAtTime(TOP * bend(vol.music), ctx.currentTime, 0.05); } },
    /* map: the land being played; one with a song of its own gets it, all else has the hall's */
    music(level, hour, map) {
      this.level = vol.music ? level : 0; if (!ctx || ctx.state !== 'running') return; if (!out) build();
      const now = ctx.currentTime, next = GARDEN.has(map) ? SONGS.jungle : SONGS.hall;
      /* one song fades away before the other begins */
      if (next !== song && !turnAt) { turnAt = now + (nextAt ? 1.6 : 0); if (nextAt) out.music.gain.setTargetAtTime(0, now, 0.4); this._want = -1; }
      if (turnAt) { if (now < turnAt) return; turnAt = 0; song = next; step = 0; nextAt = 0; }
      const want = this.level ? loud(this.level) : 0; if (this._want !== want) { this._want = want; out.music.gain.setTargetAtTime(want, now, 0.9); }
      if (vol.sound && level && now > wildAt) { if (wildAt) wild(now + 0.05, hour); wildAt = now + rand(5, 13) * (hour === 'night' ? 0.6 : 1); }
      if (!this.level) { nextAt = 0; return; }
      if (nextAt < now) { nextAt = now + 0.08; step = Math.floor(step / 6) * 6; } /* after a pause, from the start of the bar */
      while (nextAt < now + 1.1) { /* written well ahead: a hiccup of the picture must never be heard */ quaver(nextAt, this.level, song.hour[hour] || song.hour.evening); nextAt += song.q; }
    },
    unlock() {
      if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A({ latencyHint: 0.1, sampleRate: 32000 }); }
      if (ctx && ctx.state === 'suspended' && !document.hidden) ctx.resume();
    },
    /* the phone goes quiet when the game is put away */
    hush(away) { if (ctx) { if (away) ctx.suspend(); else ctx.resume(); } },
    play(name, size) {
      if (!vol.sound || !ctx || ctx.state !== 'running' || !FX[name]) return; if (!out) build();
      const now = ctx.currentTime; if (now - (last[name] === undefined ? -9 : last[name]) < (GAP[name] || 0.06)) return; last[name] = now; FX[name](now + 0.005, out.fx, size);
    },
    /* for checking by ear or by numbers: write some seconds of music, or one effect, into an offline context */
    sketch(c, secs, level, hour, name, map) { const keep = [ctx, out, step, noise, song]; song = GARDEN.has(map) ? SONGS.jungle : SONGS.hall; ctx = c; build(); if (name) FX[name](0.05, out.fx); else { out.music.gain.value = loud(level); step = level > 1 ? 48 : 0; for (let t = 0.1; t < secs; t += song.q) quaver(t, level, song.hour[hour]); } [ctx, out, step, noise, song] = keep; return c.startRendering(); }
  };
  OMW.Audio = Audio;
})();
