'use strict';
/* === sound === medieval and meditative, played by wind and breath, all built here: a wooden flute,
   a low flute that answers it, soft held chords, a few bells, a frame drum. Nothing plucked: no harp, lute or guitar.
   Everything, effects included, keeps to the white notes (D dorian in the old hall, C major in the rainforest and on the beach) and rings in the same stone hall, so nothing clashes. No sound files.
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

  /* ---------- the scores ---------- six quavers to the bar (`n` for another count), eight bars to a verse. Every song keeps to the white notes, so all effects fit all of them */
  const verse = s => s.split('|').map(b => b.trim().split(' ').map(t => { const [p, l] = t.split(':'); return [p === '-' ? 0 : note(p), +l]; }));
  /* the chords under each tune: low string, then the notes above it */
  const CH = { Dm: 'D3 A3 D4 F4', C: 'C3 G3 C4 E4', Am: 'A2 E3 A3 C4', F: 'F3 C4 F4 A4', G: 'G2 D3 G3 B3', D: 'D3 A3 D4 A4', Em: 'E3 B3 E4 G4', Fl: 'F2 C3 F3 A3', /* the beach: every chord with a lazy note on top */ Cj: 'C3 G3 B3 E4', Fj: 'F2 C3 A3 E4', Dj: 'D3 A3 C4 F4', Ej: 'E3 B3 D4 G4', Aj: 'A2 E3 C4 G4', Gj: 'G2 D3 B3 E4' }; for (const k in CH) CH[k] = CH[k].split(' ').map(note);
  const harm = (...a) => a.map(s => s.split(' '));
  /* q: seconds to a quaver. plan: verse by verse, which tune, and whether it is sung; a verse without a tune lets the hall breathe.
     hour: lead is who sings (low pipe or not) and how far from the written octave, other is who answers; pad: how full the chords are */
  const OWN = { temple: 'jungle', blossom: 'jungle', lagoon: 'beach', monsoon: 'rain' }, songOf = map => SONGS[OWN[map] || 'hall']; /* lands with a song of their own */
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
    },
    /* C major, a lazy four: on holiday, feet in the sand. Steel drums sing (steel: 1), an organ answers off the beat, a shaker, and the sea breathing in and out */
    beach: {
      n: 8, q: 0.37, play: beachBar, tune: [
        verse('A4:1 C5:2 E5:1 D5:1 C5:3 | B4:3 G4:3 -:2 | A4:1 C5:2 D5:1 C5:1 A4:3 | G4:5 -:3 | A4:1 C5:2 E5:1 G5:1 E5:3 | D5:3 B4:3 G4:2 | F5:1 E5:2 D5:1 A4:1 D5:3 | C5:5 -:3'),
        verse('E5:3 D5:1 C5:4 | G4:1 A4:2 C5:5 | A4:3 C5:1 E5:2 D5:2 | D5:6 -:2 | E5:3 G5:1 E5:4 | D5:1 C5:2 A4:1 C5:4 | A4:2 C5:2 F5:2 E5:2 | D5:2 C5:4 -:2'),
        verse('C5:6 B4:2 | G4:6 -:2 | A4:4 C5:4 | E5:6 -:2 | C5:4 E5:4 | D5:4 B4:4 | A4:3 C5:1 F5:4 | D5:6 -:2')],
      harm: harm('Fj Ej Dj Cj Fj Ej Dj Cj', 'Cj Aj Fj Gj Cj Aj Fj Cj', 'Aj Ej Fj Cj Aj Ej Dj Gj'), plan: [[0, 1], [1, 1], [0, 0], [2, 1], [0, 1], [1, 0], [1, 1], [2, 0]],
      hour: { morning: { lead: [false, 0], other: [true, 0], pad: 0.9, steel: 1 }, noon: { lead: [false, 0], other: [false, 0], pad: 1, steel: 1 }, evening: { lead: [true, 0], other: [false, 0], pad: 1.2, steel: 0.45 }, night: { lead: [true, -12], other: [true, 0], pad: 1.2, steel: 0.3, hush: 1 } }
    }
  };
  /* A minor turning to C, a slow four: indoors while it rains. Low flutes over long bowed chords, and single bells like drops from a roof. One hour only */
  SONGS.rain = {
    n: 8, q: 0.47, play: rainBar, tune: [
      verse('E4:3 G4:1 A4:4 | C5:3 B4:1 G4:4 | A4:2 G4:2 E4:4 | D4:6 -:2 | E4:3 G4:1 A4:4 | C5:2 D5:2 E5:4 | D5:3 C5:1 A4:4 | A4:6 -:2'),
      verse('C5:4 A4:4 | G4:3 A4:1 C5:4 | D5:3 C5:1 A4:4 | B4:6 -:2 | C5:4 E5:4 | D5:3 B4:1 G4:4 | A4:2 C5:2 D5:4 | E5:6 -:2'),
      verse('E5:6 D5:2 | C5:6 -:2 | A4:4 C5:4 | E5:6 -:2 | D5:4 A4:4 | G4:4 B4:4 | C5:4 A4:4 | A4:6 -:2')],
    harm: harm('Aj Cj Fj Gj Aj Cj Dj Aj', 'Fj Cj Dj Gj Fj Gj Dj Aj', 'Cj Aj Fj Cj Dj Ej Fj Aj'), plan: [[0, 1], [0, 0], [1, 1], [2, 0], [0, 1], [2, 1], [1, 0], [1, 1]],
    hour: { evening: { lead: [true, 0], other: [false, 0], pad: 1.15 } }
  };
  let song = SONGS.hall, step = 0, nextAt = 0, wildAt = 0, turnAt = 0;
  const hum = () => rand(-0.008, 0.012);
  /* where the song stands now: verse, bar, chord */
  function place(at) { const n = song.n || 6, bar = Math.floor(at / n) % 8, v = Math.floor(at / (n * 8)) % song.plan.length, [tune, sings] = song.plan[v]; return { i: at % n, bar, v, tune, sings, ch: CH[song.harm[tune][bar]] }; }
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
  /* a steel drum under a soft mallet: the note blooms rather than snaps, its octave rings along and wavers a little */
  function steel(m, at, vol, dur, to, pan) {
    const f = hz(m), g = gain(at, vol, 0.014, dur, to, pan); osc('sine', f, at, dur * 1.1, g);
    for (const [k, v, a, l] of [[2.002, 0.5, 0.035, 0.8], [2.996, 0.14, 0.02, 0.4]]) { const h = ctx.createGain(); h.gain.setValueAtTime(0.0001, at); h.gain.linearRampToValueAtTime(v, at + a); h.gain.setTargetAtTime(0.0001, at + a, dur * l / 3); h.connect(g); osc('sine', f * k, at, dur * l * 1.2, h); }
  }
  /* one wave: rolls up the sand, sighs back */
  function surf(at, vol, dur, to, pan) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.setValueAtTime(260, at); f.frequency.linearRampToValueAtTime(1500, at + dur * 0.42); f.frequency.linearRampToValueAtTime(320, at + dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + dur * 0.42); g.gain.linearRampToValueAtTime(vol * 0.35, at + dur * 0.68); g.gain.linearRampToValueAtTime(0.0001, at + dur); s.connect(f); f.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); s.start(at, rand(0, 1)); s.stop(at + dur + 0.05);
  }
  function beachBar(at, L, H, p, Q, m) {
    const { i, bar, v, sings, ch } = p, b = 0.017 * H.pad, up = k => ch[k] < 52 ? ch[k] + 12 : ch[k], late = i % 2 ? Q * 0.12 : 0, t = at + late; /* the off-beats come a touch late: nobody hurries here */
    if (i === 0) { hold(ch[1], at, Q * 7, b * 1.15, m, -0.25, true); hold(ch[3], at, Q * 7, b, m, 0.25, true); if (bar % 2 === 0) surf(at + rand(0, 0.6), 0.034, Q * rand(13, 16), m, bar % 4 ? 0.35 : -0.35); }
    /* a round bass: home, a small step, the fifth */
    if (i === 0 || i === 3 || i === 5) { const n = i === 5 ? ch[1] - (ch[1] > 52 ? 12 : 0) : ch[0], g = gain(t, i === 3 ? 0.055 : 0.1, 0.03, Q * (i === 0 ? 2.8 : 1.9), m); osc('sine', hz(n), t, Q * 3, g); const h = ctx.createGain(); h.gain.value = 0.3; h.connect(g); osc('sine', hz(n) * 2, t, Q * 3, h); }
    /* the organ, off the beat */
    if (i === 2 || i === 6) { hold(up(2), t, Q * 1.1, b * 1.5, m, -0.2, true); hold(ch[3], t, Q * 1.1, b * 1.4, m, 0.2, true); }
    sing(at, p, H, m, (n, l, [low, oct]) => {
      const w = t + hum() + 0.01; if (H.steel < 1) flute(n + oct, w, l * Q, low ? 0.07 : 0.062, m, low, 0.1);
      steel(n, w, 0.085 * H.steel, Math.min(2, l * Q + 0.8), m, 0.12); if (H.steel === 1 && l > 3 && v % 2) steel(n, w + Q * 1.5, 0.026, 1.4, m, -0.45); /* an echo from across the bay */
    });
    /* between verses the drums dream along the chord, high and far, and a flute hums beneath */
    if (!sings) { const k = [0, 2, 0, 3, 0, 1, 3, 0][i]; if (k && !(H.hush && i % 2)) steel(up(k) + 12, t + hum() + 0.01, H.hush ? 0.026 : 0.042, 1.3, m, (i - 3.5) * 0.1); if (i === 0) flute(up(bar % 2 ? 2 : 3), at + 0.05, Q * 6, 0.036, m, true, -0.3); }
    /* shaker and two hand drums; a battle only leans on them */
    const k = L >= 4 ? 1.7 : L >= 2 ? 1.15 : H.hush ? 0.4 : 0.75; if ((!H.hush || L >= 2) && (i % 2 === 0 || i === 7)) puff(t, i % 4 === 2 ? 0.018 : 0.01, 0.08, 'bandpass', 5200, 4300, m, 0.025, 0.9);
    if (i === 3) drum(t, 0.045 * k, 128, m); else if (i === 6) drum(at, 0.055 * k, 100, m); else if (i === 7 && bar % 2) drum(t, 0.035 * k, 128, m); else if (i === 0 && L >= 2) drum(at, 0.075 * k, 62, m);
  }
  function rainBar(at, L, H, p, Q, m) {
    const { i, bar, v, sings, ch } = p, b = 0.018 * H.pad, up = k => ch[k] < 52 ? ch[k] + 12 : ch[k];
    if (i === 0) { hold(ch[1], at, Q * 8, b * 1.2, m, -0.25, true); hold(ch[2], at, Q * 8, b, m, 0.25, true); hold(ch[3], at, Q * 8, b * 0.7, m, 0, true); hold(ch[0], at, Q * 8, b * (L >= 4 ? 2 : 1.4), m); if (bar % 2 === 0) bow(ch[1], at, Q * 15, 0.007, m, 0.3); }
    if (i === 4) hold(up(2), at, Q * 4, b * 0.9, m, 0.15, true);
    sing(at, p, H, m, (n, l, [low, oct]) => flute(n + oct, at + hum() + 0.012, l * Q, low ? 0.076 : 0.062, m, low, 0.08));
    if (!sings && i === 0) flute(up(bar % 2 ? 2 : 3), at + 0.05, Q * 6.4, 0.042, m, true, -0.3);
    /* drops from the eaves: never two alike, more of them where nobody sings */
    if ((i * 5 + bar * 3 + v) % (sings ? 11 : 6) === 0) bell(up(1 + (i + bar) % 3) + 12, at + rand(0, 0.12), rand(0.008, 0.014), 2.6, m, rand(-0.6, 0.6));
    if (L >= 2) { if (i === 0) drum(at, L >= 4 ? 0.15 : 0.08, 58, m); else if (i === 5) drum(at, L >= 4 ? 0.08 : 0.04, 70, m); }
  }
  /* ---------- the weather ---------- a soft bed of rain that runs as long as the land is up, and thunder far away. Both follow the sound slider */
  let bed = null, drops = null;
  const rainfall = () => { /* eight seconds, joined without a seam: a low wash, a little hiss, and single drops on leaves */
    if (drops) return drops; const rate = ctx.sampleRate, n = rate * 8, fade = rate, b = ctx.createBuffer(2, n, rate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), t = new Float32Array(n + fade); let lp = 0, hp = 0, w = 0; for (let i = 0; i < t.length; i++) { w = Math.random() * 2 - 1; lp += (w - lp) * 0.12; hp += (w - hp) * 0.45; t[i] = lp * 0.9 + (hp - lp) * 0.3; }
      for (let k = 0; k < 230; k++) { const at = Math.floor(Math.random() * (t.length - 900)), f = 0.12 + Math.random() * 0.3, a = 0.05 + Math.random() * 0.14; for (let i = 0; i < 700; i++) t[at + i] += Math.sin(i * f) * a * Math.exp(-i / 110) * Math.min(1, i / 12); }
      for (let i = 0; i < n; i++) d[i] = i < fade ? t[i] * Math.sqrt(i / fade) + t[n + i] * Math.sqrt(1 - i / fade) : t[i]; }
    return (drops = b);
  };
  function shower(to, at) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), slow = ctx.createOscillator(), k = ctx.createGain(); s.buffer = rainfall(); s.loop = true; f.type = 'lowpass'; f.frequency.value = 2600; f.Q.value = 0.2; g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(RAIN, at + 3);
    slow.frequency.value = 0.07; k.gain.value = 500; slow.connect(k); k.connect(f.frequency); slow.start(at); s.connect(f); f.connect(g); g.connect(to); s.start(at); return { s, g, slow };
  }
  const RAIN = 0.12;
  /* lightning first: a soft, far tearing of the air (many small grains, never one bang). Then it rolls: a low swell and slower ones behind it, each with a
     body in the middle pitches so that earphones carry it over the rain. far: 0 near .. 1 only a murmur */
  function rumble(at, far, to) {
    const loud = 0.95 - 0.35 * far, long = 5 + far * 2.5;
    const voice = (t, dur, type, f0, f1, v, attack, rate, pan) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; f.type = type; f.Q.value = 0.7; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.linearRampToValueAtTime(v * 0.5, t + Math.max(attack, dur * 0.55)); g.gain.linearRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); s.start(t, rand(0, 1)); s.stop(t + dur + 0.05); };
    for (let i = 0, t = at; i < 14; i++, t += rand(0.025, 0.075)) voice(t, rand(0.12, 0.24), 'bandpass', rand(1500, 3200) * (1 - 0.35 * far), rand(600, 1100), (0.34 - 0.18 * far) * (0.45 + 0.55 * Math.sin((i + 1) / 15 * Math.PI)) * rand(0.6, 1), 0.02, 1, rand(-0.5, 0.2));
    for (let i = 0; i < 5; i++) {
      const t = at + 0.35 + i * long * rand(0.1, 0.17), dur = long * rand(0.4, 0.6), v = loud * [0.75, 1, 0.75, 0.5, 0.32][i], pan = rand(-0.6, 0.3);
      voice(t, dur, 'lowpass', rand(170, 260) - 60 * far, 75, v, dur * 0.25, 0.5, pan); voice(t, dur * 0.7, 'bandpass', rand(380, 620) - 140 * far, 170, v * (0.75 - 0.3 * far), dur * 0.12, 0.7, pan);
    }
  }
  /* birds in the morning, crickets at night, now and then */
  function wild(at, hour) {
    const to = out.fx, pan = rand(-0.8, 0.8);
    if (hour === 'storm') surf(at, 0.03, rand(5, 8), to, pan); /* a wave on the sand */ else if (hour === 'night') for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) { const g = gain(at + k * 0.42 + i * 0.055, 0.006, 0.008, 0.035, to, pan); osc('sine', 4150, at + k * 0.42 + i * 0.055, 0.06, g); }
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
    /* the mystical heroes: warm and round, never a shriek */
    breath: (t, o) => { puff(t, 0.11, 0.45, 'bandpass', 520, 260, o, 0.07, 0.8); puff(t, 0.03, 0.35, 'lowpass', 1500, 500, o, 0.05); },
    feather: (t, o) => { puff(t, 0.05, 0.2, 'bandpass', 1500, 700, o, 0.03, 1.1); bell(SCALE[3 + (rung++ % 4)] + 12, t + 0.05, 0.012, 0.5, o); },
    fist: (t, o) => { drum(t, 0.13, 70, o); bell(note('D3'), t, 0.022, 0.5, o); puff(t, 0.03, 0.16, 'bandpass', 900, 400, o, 0.02); },
    roar: (t, o) => { for (const [m, v, d] of [['D3', 0.085, 0], ['A3', 0.04, 0.05]]) bow(note(m) - 12, t + d, 1.1, v, o); puff(t + 0.05, 0.13, 0.9, 'bandpass', 240, 420, o, 0.18, 1.2); puff(t + 0.35, 0.1, 1.2, 'lowpass', 1400, 260, o, 0.2); },
    rockets: (t, o) => { for (let i = 0; i < 6; i++) puff(t + i * 0.06, 0.045, 0.55, 'bandpass', 420, 1500, o, 0.05, 1); drum(t, 0.12, 80, o); },
    dome: (t, o) => { drum(t, 0.22, 55, o); ['D4', 'A4', 'D5', 'F5'].forEach((n, i) => bell(note(n), t + 0.08 + i * 0.09, 0.035, 1.6, o, -0.3 + i * 0.2)); puff(t, 0.05, 0.9, 'bandpass', 300, 900, o, 0.3); },
    dive: (t, o) => { puff(t + 0.15, 0.07, 0.4, 'bandpass', 500, 1300, o, 0.15); puff(t + 0.45, 0.13, 0.4, 'bandpass', 1500, 380, o, 0.2, 0.9); drum(t + 0.8, 0.2, 48, o); puff(t + 0.8, 0.07, 0.8, 'lowpass', 1000, 140, o); },
    rebirth: (t, o) => { puff(t, 0.09, 1, 'bandpass', 320, 1000, o, 0.3); ['D4', 'F4', 'A4', 'D5', 'A5'].forEach((n, i) => bell(note(n), t + i * 0.1, 0.035, 1.9, o, -0.3 + i * 0.15)); },
    gust: (t, o) => { puff(t + 0.05, 0.08, 0.32, 'bandpass', 420, 1100, o, 0.09, 0.9); puff(t + 0.12, 0.03, 0.3, 'bandpass', 1500, 800, o, 0.06, 1); },
    dust: (t, o) => { puff(t + 0.06, 0.028, 0.3, 'bandpass', 1900, 1100, o, 0.08, 1.2); bell(SCALE[2 + (rung++ % 5)] + 12, t + 0.12, 0.014, 0.8, o); },
    crystals: (t, o) => { drum(t, 0.16, 58, o); puff(t, 0.06, 0.55, 'lowpass', 300, 700, o, 0.2); drum(t + 0.52, 0.17, 72, o); ['A4', 'D5', 'F5', 'A5'].forEach((n, i) => bell(note(n), t + 0.52 + i * 0.05, 0.03, 1.4, o, -0.3 + i * 0.2)); },
    heart: (t, o) => { for (const d of [0, 0.22, 0.75, 0.97]) drum(t + d, d === 0 || d === 0.75 ? 0.12 : 0.07, 52, o); bow(note('D3'), t + 0.1, 1.3, 0.05, o); puff(t + 0.1, 0.05, 1.1, 'bandpass', 260, 900, o, 0.4); },
    talons: (t, o) => { puff(t + 0.12, 0.09, 0.35, 'bandpass', 420, 1200, o, 0.12); puff(t + 0.45, 0.12, 0.38, 'bandpass', 1500, 420, o, 0.2, 0.9); drum(t + 0.8, 0.18, 60, o); ['D5', 'F5', 'A5'].forEach((n, i) => bell(note(n), t + 0.84 + i * 0.06, 0.026, 1, o, -0.2 + i * 0.2)); },
    wings: (t, o) => { for (const d of [0, 0.28]) puff(t + d, 0.09, 0.35, 'bandpass', 320, 760, o, 0.12); ['F4', 'A4', 'C5', 'F5'].forEach((n, i) => bell(note(n), t + 0.15 + i * 0.1, 0.032, 1.8, o, -0.3 + i * 0.2)); },
    whirl: (t, o) => { puff(t, 0.12, 1.6, 'bandpass', 300, 780, o, 0.45, 1); puff(t + 0.25, 0.06, 1.3, 'bandpass', 900, 500, o, 0.4, 1.2); },
    herd: (t, o) => { puff(t, 0.12, 2.1, 'bandpass', 340, 640, o, 0.7, 0.9); for (let i = 0; i < 12; i++) drum(t + 0.15 + i * 0.14 + (i % 3 === 2 ? 0.03 : 0), 0.03 + 0.035 * Math.sin((i + 1) / 13 * Math.PI), 66 + i % 3 * 6, o); bell(note('A4'), t + 0.2, 0.025, 2, o); bell(note('D5'), t + 0.5, 0.025, 2, o); },
    moonfall: (t, o) => { ['D4', 'F4', 'A4', 'C5'].forEach((n, i) => bell(note(n), t + i * 0.17, 0.026, 1.5, o, -0.3 + i * 0.2)); puff(t + 0.8, 0.08, 0.7, 'bandpass', 1300, 380, o, 0.02); drum(t + 0.8, 0.15, 62, o); bell(note('D5'), t + 0.8, 0.035, 2, o); },
    swarm: (t, o) => { ['A4', 'D5', 'E5', 'A5', 'D6'].forEach((n, i) => bell(note(n), t + i * 0.09, 0.024, 1.6, o, -0.4 + i * 0.2)); puff(t, 0.045, 0.9, 'bandpass', 1100, 2000, o, 0.3, 1.1); },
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
      const now = ctx.currentTime, next = songOf(map);
      /* one song fades away before the other begins */
      if (next !== song && !turnAt) { turnAt = now + (nextAt ? 1.6 : 0); if (nextAt) out.music.gain.setTargetAtTime(0, now, 0.4); this._want = -1; }
      if (turnAt) { if (now < turnAt) return; turnAt = 0; song = next; step = 0; nextAt = 0; }
      const want = this.level ? loud(this.level) : 0; if (this._want !== want) { this._want = want; out.music.gain.setTargetAtTime(want, now, 0.9); }
      if (vol.sound && level && now > wildAt) { if (wildAt) wild(now + 0.05, hour); wildAt = now + rand(5, 13) * (hour === 'night' ? 0.6 : 1); }
      if (!this.level) { nextAt = 0; return; }
      if (nextAt < now) { nextAt = now + 0.08; const n = song.n || 6; step = Math.floor(step / n) * n; } /* after a pause, from the start of the bar */
      while (nextAt < now + 1.1) { /* written well ahead: a hiccup of the picture must never be heard */ quaver(nextAt, this.level, song.hour[hour] || song.hour.evening); nextAt += song.q; }
    },
    rain(want) {
      if (!ctx || ctx.state !== 'running') return; want = !!want && vol.sound > 0; if (want === !!bed) return; if (!out) build();
      if (want) bed = shower(out.fx, ctx.currentTime + 0.05); else { const { s, g, slow } = bed, t = ctx.currentTime; bed = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.5); s.stop(t + 3); slow.stop(t + 3); }
    },
    thunder(far) { if (vol.sound && ctx && ctx.state === 'running') { if (!out) build(); rumble(ctx.currentTime + 0.05, far || 0, out.fx); } },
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
    sketch(c, secs, level, hour, name, map) { const keep = [ctx, out, step, noise, song]; song = songOf(map); ctx = c; build(); if (name === 'rain') { drops = null; shower(out.fx, 0); drops = null; } else if (name === 'thunder') rumble(0.05, 0, out.fx); else if (name) FX[name](0.05, out.fx); else { out.music.gain.value = loud(level); step = level > 1 ? (song.n || 6) * 8 : 0; for (let t = 0.1; t < secs; t += song.q) quaver(t, level, song.hour[hour] || song.hour.evening); } [ctx, out, step, noise, song] = keep; return c.startRendering(); }
  };
  OMW.Audio = Audio;
})();
