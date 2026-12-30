'use strict';
/* The six weapons as they are seen: the hero drawn live with the weapon solid in the hands, and each weapon's own light when it strikes and when its great art is loosed.
   The other weapons keep their painted pictures (they are only hidden, see arts.js) */
(function (LE) {
  const TAU = Math.PI * 2, V = LE.View.prototype, ST = { greatsword: 'pole', hammer: 'heavy', bow: 'bow', voidorb: 'staff', daggers: 'dual', scythe: 'scythe' }, HUE = { greatsword: 'frost', hammer: 'sun', voidorb: 'void', bow: 'leaf', daggers: 'blood', scythe: 'soul' };
  /* the same colours for the painted small lights, and as numbers */
  const PAL = { greatsword: 'snow', hammer: 'star', voidorb: 'shadow', bow: 'wind', daggers: 'rose', scythe: 'ice' }, C = { greatsword: [.55, .84, 1], hammer: [1, .76, .3], voidorb: [.72, .42, 1], bow: [.4, 1, .68], daggers: [1, .3, .5], scythe: [.3, .95, .8] };
  /* the hero is small on purpose (the player's wish): what is large and looked at is the light the weapon leaves */
  const SMALL = .78;
  const rand = (a, b) => a + Math.random() * (b - a), mine = v => v.run_ && ST[v.run_.H.art];
  const plain = {}; for (const k of ['figure', 'piece', 'held', 'shade', 'trail', 'hero', 'impact', 'take', 'dartly', 'zone', 'gauge', 'pointers', 'draw']) plain[k] = V[k];
  /* the two drawers belong to the view; they are made when first needed, and anew if the phone threw the picture away */
  const tools = v => { if (!v.glow) { v.glow = new LE.FX(v.gl); v.h3d = new LE.Hero3D(v.gl); v.gl.cv_ = v.gl.cv_ || v.gl.g.canvas; v.gl.cv_.addEventListener('webglcontextrestored', () => { v.glow = v.h3d = v.twin3d = null; }, { once: true }); } return v.glow; };
  V.draw = function (run, dt, rdt) { this.run_ = run; this.dt_ = rdt; tools(this).step(rdt); return plain.draw.call(this, run, dt, rdt); };
  V.gauge = function (...a) { this.glow.draw(this, true); return plain.gauge.apply(this, a); };
  V.pointers = function (run) { this.glow.draw(this, false); return plain.pointers.call(this, run); };
  /* ---------- the hero ---------- */
  V.piece = function (...a) { if (mine(this)) return; return plain.piece.apply(this, a); };
  V.held = function (run, ...a) { if (ST[run.H.art]) return; return plain.held.call(this, run, ...a); };
  V.trail = function (...a) { if (mine(this)) return; return plain.trail.apply(this, a); };
  V.shade = function (o) { if (o.me && mine(this)) return; return plain.shade.call(this, o); };      // the live hero throws its own
  V.hero = function (run, dt) {
    if (!ST[run.H.art] || run.over !== 'lost') return plain.hero.call(this, run, dt);
    const h = this.h; h.fall += dt; const q = Math.min(1, h.fall / .7), x = this.X(run.x), y = this.Y(run.y); this.again = null;
    this.h3d.draw(x, y + this.s * .04, this.s * SMALL, { st: ST[run.H.art], mode: 'rest', q: 0, ph: 0, face: h.face, legs: null, moving: false, dt, fall: 1.45 * q * q }, Math.max(.35, Math.min(1, 2.6 - h.fall)));
  };
  /* the middle of the swing is when the blow lands */
  const eased = (v, sq) => { const H = v.who.hit; return sq < H ? sq / H * .5 : .5 + .5 * (sq - H) / (1 - H); };
  V.figure = function (run, leg, legs, up, face, x, y, yy, size, o, was) {
    const st = ST[run.H.art]; if (!st) return plain.figure.call(this, run, leg, legs, up, face, x, y, yy, size, o, was);
    const h = this.h; if (h.sw && !h.sw.n) { h.sw.n = 1; h.back = !h.back; h.sw.back = h.back; }
    const twin = !!o.quiet, moving = leg >= 0 ? true : run.moving && h.go > .25; let mode = moving ? 'run' : 'rest', q = 0;
    if (!twin) { if (run.over) { mode = 'rest'; } else if (h.up > 0) mode = 'cast'; else if (h.sw) { mode = 'strike'; q = eased(this, this.swing(h.sw)); } else if (st === 'bow' && h.hold > .14) { mode = 'strike'; q = .72; } else if (st !== 'bow' && h.hold > (moving ? .14 : 0)) { mode = 'strike'; const k = 1 - Math.min(1, h.hold / .3); q = .76 + .24 * k * k * (3 - 2 * k); } else if (st === 'bow' && h.calm > 0) { mode = 'strike'; q = 0; } }
    const d = twin ? this.twin3d || (this.twin3d = new LE.Hero3D(this.gl)) : this.h3d, pal = this.gl.pal; this.gl.pal = 0;
    d.draw(x, y + this.s * .04, this.s * SMALL * size / 1.08, { st, mode, q, ph: h.ph, back: !twin && h.back, face, legs: moving && !twin ? run.face : null, moving: moving && !twin, dt: this.dt_ || 1 / 60, white: o.white || 0 }, (o.alpha === undefined ? 1 : o.alpha) * (twin ? .45 : 1));
    this.gl.pal = pal; if (twin) return; this.tip = d.tip; if (st === 'bow') this.nockAt = d.grip;
    /* what drifts from the weapon while it rests */
    if (Math.random() < (this.dt_ || 0) * 9) { const [wx, wy] = this.at(d.tip); this.bit('dot', wx + rand(-.15, .15), wy + rand(-.15, .15), { c: C[run.H.art], vy: -rand(.25, .7), size: rand(.035, .075), end: 0, life: rand(.5, .9), add: 1 }); }
    if (mode === 'cast') this.pic('glow', d.tip[0], d.tip[1], 1.5, { c: C[run.H.art], add: 1, alpha: .5 });
  };
  /* ---------- the blows ---------- */
  V.impact = function (run) { if (ST[run.H.art]) return; return plain.impact.call(this, run); };
  /* a crescent of flowing light round (x, y): a = where it is aimed, wide = how far it goes, way = to which side it runs */
  V.crescent = function (x, y, r, a, wide, way, hue, life, o = {}) { this.glow.add('slash', x, y, r, hue, life, { h: .32, A: [a - way * wide / 2, way * wide, o.width || .34, o.tail === undefined ? .62 : o.tail], ...o });
    if ((o.width || .34) < .25 || this.calm) return; const c = LE.FXC[hue][1]; for (let i = 1; i <= 7; i++) { const u = i / 7, b = a - way * wide / 2 + way * wide * u, t = b + way * 1.35, v = rand(1.2, 2.8); this.bit(i % 3 ? 'dot' : 'spark', x + Math.cos(b) * r * .9, y - .32 + Math.sin(b) * r * .76, { c: i % 2 ? c : [.92, .96, 1], vx: Math.cos(t) * v, vy: Math.sin(t) * v * .8 - .3, drag: 3.5, size: i % 3 ? rand(.05, .1) : rand(.22, .34), end: 0, life: rand(.25, .55), t: -(o.wait || 0) - u * life * .28, add: 1 }); } };
  V.ringfx = function (x, y, r, hue, life, o = {}) { this.glow.add('ring', x, y, r, hue, life, { low: true, A: [o.width || .075, o.fil || 3, 0, 0], ...o }); };
  V.seal = function (x, y, r, hue, life, n = 7, spin = .9, o = {}) { this.glow.add('seal', x, y, r, hue, life, { low: true, A: [n, spin, 0, 0], ...o }); };
  V.flower = function (x, y, r, hue, life, o = {}) { this.glow.add('burst', x, y, r, hue, life, { h: .35, sq: .9, ...o }); };
  V.slice = function (x, y, r, a, hue, life = .26, o = {}) { this.glow.add('cut', x, y, r, hue, life, { h: .4, a, A: [o.curve || .16, 0, 0, 0], ...o }); };
  V.motes = function (x, y, n, r, c, o = {}) { if (this.calm) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = rand(0, TAU), d = r * Math.sqrt(rand(0, 1)); this.bit(i % 4 ? 'dot' : 'spark', x + Math.cos(a) * d, y + Math.sin(a) * d * .8, { c, vx: -Math.sin(a) * (o.swirl || .4), vy: -rand(.4, 1.5) * (o.up || 1), drag: 1.2, size: i % 4 ? rand(.045, .1) : rand(.18, .3), end: 0, life: rand(.45, 1.1), add: 1 }); } };
  V.shards = function (x, y, a, spread, n, c, v = 5) { if (this.calm) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const b = a + rand(-spread, spread), s = rand(v * .5, v); this.bit('streak', x + Math.cos(b) * .2, y + Math.sin(b) * .2, { c, a: b, vx: Math.cos(b) * s, vy: Math.sin(b) * s, drag: 6, size: rand(.2, .42), sy: .55, end: .2, life: rand(.18, .34), add: .9 }); } };
  V.blow = function (run, e) {
    const k = e.art, hue = HUE[k], c = C[k], way = this.h.back ? 1 : -1 /* the light runs the way the arm does */, x = e.x, y = e.y, R = e.r || 2.4, a = e.a;
    if (k === 'greatsword') { const all = e.all || e.dark; this.crescent(x, y, R * 1.12, a, all ? TAU * .94 : 2.7, way, hue, .42, { width: .4 }); this.crescent(x, y, R * 1.36, a + way * .15, all ? TAU * .8 : 2.2, way, hue, .5, { width: .14, tail: .42, wait: .05, al: .75 }); this.shards(x + Math.cos(a) * R * .8, y - .4 + Math.sin(a) * R * .6, a, 1.1, 7, [.8, .93, 1], 4.5); if (e.dark) this.ringfx(x, y, R * 1.25, hue, .5); }
    else if (k === 'scythe') { for (const [o, wait, r, al] of [[0, 0, 1.14, 1], [Math.PI, .05, .98, .8]]) this.crescent(x, y, R * r, a + o, 3.5, 1, hue, .52, { width: .42, wait, al }); this.crescent(x, y, R * 1.34, a + 1.2, 4.6, 1, 'void', .6, { width: .1, tail: .4, wait: .08, al: .6 }); this.seal(x, y, R * .95, hue, .6, 5, 2.6, { al: .45 }); this.motes(x, y - .2, 8, R, c, { swirl: 1.6 }); }
    else if (k === 'daggers') { const tx = x + Math.cos(a) * R * .55, ty = y + Math.sin(a) * R * .5; for (const [s, wait] of [[1, 0], [-1, .06]]) { this.slice(tx, ty, R * .85, a + Math.PI / 2 + s * .62, hue, .3, { wait }); this.crescent(x, y, R * (.98 + .14 * s), a + s * .4, 2.6, s, hue, .36, { width: .46, wait }); } this.shards(tx, ty - .4, a, .9, 4, [1, .7, .8]); }
  };
  /* the hammer's blow as it felt at first, quick and crisp: a sunburst, a ring that runs out fast, dust; and no broken ground */
  /* the world holds its breath for a moment when something very heavy lands (nothing shakes) */
  V.weigh = function (s) { const A = LE.App; A.slow = Math.max(A.slow || 0, s); };
  V.smite = function (e) {
    if (!e.again && !e.twin) this.weigh(.07);
    const R = e.r, x = e.x, y = e.y, big = e.again ? .8 : 1; this.flower(x, y, R * 1.05 * big, 'sun', .4, { h: .15 }); this.ringfx(x, y, R * 1.25 * big, 'sun', .34, { width: .1 }); this.ringfx(x, y, R * 1.6 * big, 'sun', .5, { width: .03, wait: .05, al: .65 }); this.seal(x, y, R * .85 * big, 'sun', .62, 8, -1.2, { al: .8 });
    this.light(x, y, R * 2.2, 'star', .3, .5); this.puffs(x, y, 6, [1, .86, .5], { up: 1.5, v: 1.2 }); this.motes(x, y, 9, R * .8, C.hammer, { up: 1.4 }); for (let i = 0; i < (this.calm ? 7 : 14); i++) { const b = i / 14 * TAU + rand(-.2, .2); this.shards(x, y, b, .1, 1, [1, .84, .42], 6.5); }
  };
  V.take = function (run) {
    const k = run.H.art; if (!ST[k]) return plain.take.call(this, run); const all = run.events, held = [];
    for (const e of all) {
      if (e.k === 'art') { held.push(e); this.loose(run, e); }
      else if (e.k === 'ult' && String(e.id).startsWith('art_')) { held.push(e); this.h.up = .62; this.h.sw = null; this.seal(run.x, run.y, 2.6, HUE[k], 1.5, 8, 1.1); this.seal(run.x, run.y, 1.5, HUE[k], 1.2, 5, -2); this.ringfx(run.x, run.y, 4, HUE[k], .6); this.light(run.x, run.y, 5, PAL[k], .9, .5); this.motes(run.x, run.y, 30, 2.2, C[k], { up: 2 }); }
      else if (e.k === 'hammer' && e.art === 'hammer' && !e.twin) { held.push(e); this.smite(e); if (e.hot > .5) this.flower(e.x, e.y, e.r * .9, 'sun', .5, { wait: .08 }); }
      else if (e.k === 'wield' && ST[e.art]) { if (!e.late) this.h.aim = e.a; this.blow(run, e); if (e.art === 'greatsword') this.stroke(e, run); /* the snow sweeps the player liked stay */ held.push(e); }
      else if (e.k === 'die' && this.time - (this.slain_ || 0) > .06) { this.slain_ = this.time; this.farewell(k, e); }
      else if (e.k === 'hit' && k === 'greatsword' && e.el === 'shadow') e.el = 'ice';      // snow blue, also where a blow strikes
      else if (e.k === 'hit' && k === 'bow' && e.w && !e.tick && this.time - (this.struck_ || 0) > .05) { this.struck_ = this.time; const a = Math.atan2(e.y - run.y, e.x - run.x); for (const o of [.7, -.7]) this.slice(e.x, e.y, .95, a + o, 'leaf', .26); this.ringfx(e.x, e.y, .85, 'leaf', .28, { width: .12 }); this.motes(e.x, e.y - .3, 4, .4, C.bow); }
    }
    if (!held.length) return plain.take.call(this, run); run.events = all.filter(e => !held.includes(e)); try { plain.take.call(this, run); } finally { run.events = all; }
  };
  /* the slain are parted by a line of the weapon's light, and what was in them rises */
  V.farewell = function (k, e) {
    const big = e.f.boss ? 2.4 : e.f.elite ? 1.6 : 1, a = Math.atan2(e.y - this.run_.y, e.x - this.run_.x) + Math.PI / 2 + rand(-.5, .5); this.slice(e.x, e.y, .85 * big, a, HUE[k], .3, { curve: .06 });
    for (let i = 0; i < (this.calm ? 2 : 4); i++) this.bit(i ? 'dot' : 'glow', e.x + rand(-.2, .2), e.y - rand(.2, .6), { c: C[k], vx: rand(-.4, .4), vy: -rand(1.2, 2.6), drag: 1.6, size: i ? rand(.06, .12) : .42 * big, end: 0, life: rand(.45, .8), add: 1, alpha: i ? 1 : .55 });
    if (big > 1) this.ringfx(e.x, e.y, 1.4 * big, HUE[k], .5);
  };
  /* ---------- the great arts ---------- */
  V.loose = function (run, e) {
    const k = e.art, hue = HUE[k], c = C[k], x = e.x, y = e.y, s = e.step;
    if (k === 'greatsword') {
      if (s === 'ring') { this.ringfx(x, y, e.r * 1.1, hue, .55, { width: .1 }); for (const o of [0, Math.PI]) this.crescent(x, y, e.r, e.a + o + e.i * 1.1, 3.1, e.i % 2 ? -1 : 1, hue, .55, { width: .34 }); this.motes(x, y, 10, e.r, c); this.light(x, y, e.r * 1.6, 'ice', .35, .4); }
      else { this.seal(x, y, 2.4, hue, .8, 6, 2); for (const o of [-.55, 0, .55]) this.crescent(x, y, 3.4, e.a + o, 1.5, o < 0 ? -1 : 1, hue, .5, { width: .46 }); this.shards(x, y - .4, e.a, .9, 16, [.82, .94, 1], 8); }
    } else if (k === 'hammer') {
      if (s === 'raise') { this.seal(x, y, e.r * 1.1, hue, 1.2, 8, .8); this.glow.add('burst', x, y, e.r * .5, hue, .62, { fall: 6, sq: .95, al: .95 }); this.light(x, y, e.r * 2, 'star', .6, .35); }
      else if (s === 'fall') { this.weigh(.16); this.flower(x, y, e.r * 1.25, hue, .75, { h: .3 }); this.ringfx(x, y, e.r * 1.5, hue, .5, { width: .14 }); this.seal(x, y, e.r, hue, 1.3, 7, -.9); this.puffs(x, y, 18, [1, .86, .5], { up: 2, v: 2 }); this.motes(x, y, 34, e.r, c, { up: 2.2 }); this.light(x, y, e.r * 2.8, 'star', .6, .55); }
      else this.ringfx(x, y, e.r * 1.1, hue, .55, { width: .06, al: .85 - e.i * .15 });
    } else if (k === 'voidorb') {
      if (s === 'open') { this.seal(x, y, e.r * 1.2, hue, 2.3, 9, -1.4); this.ringfx(x, y, e.r * 1.3, hue, .7, { width: .05 }); }
      else { this.weigh(.12); this.flower(x, y, e.r * 1.2, hue, .7, { h: .4 }); this.ringfx(x, y, e.r * 1.6, hue, .55, { width: .13 }); this.ringfx(x, y, e.r * 1.2, 'blood', .5, { width: .04, wait: .08 }); for (let i = 0; i < 6; i++) this.slice(x, y, e.r * .9, i * TAU / 6 + .3, hue, .4, { wait: i * .025, curve: .3 }); this.motes(x, y, 36, e.r, c, { swirl: 2 }); this.light(x, y, e.r * 2.8, 'shadow', .6, .6); }
    } else if (k === 'bow') {
      if (s === 'volley') { this.ringfx(x, y, 1.6 + e.i * .2, hue, .35, { width: .06, low: false, h: .4 }); this.shards(x, y - .5, e.a, .55, 6, [.75, 1, .85], 7); for (let i = 0; i < 5; i++) this.bit('petal', x, y - .5, { c: [.55, 1, .5], vx: Math.cos(e.a + rand(-1, 1)) * rand(2, 4), vy: Math.sin(e.a + rand(-1, 1)) * rand(2, 4), drag: 2, size: rand(.35, .6), end: 0, life: .7, add: .7, spin: rand(-7, 7) }); }
      else { this.seal(x, y, e.r * 1.1, hue, 1.8, 6, .7); this.ringfx(x, y, e.r * 1.2, hue, .6); }
    } else if (k === 'daggers') {
      if (s === 'veil') { this.flower(x, y, 1.6, hue, .5, { al: .8 }); this.ringfx(x, y, 3, hue, .5); this.motes(x, y, 20, 1.5, c, { swirl: 1.5 }); }
      else { for (const o of [0, 1.45]) this.slice(e.x, e.y, 1.5, e.a + o, hue, .34, { wait: o * .03 }); this.crescent(e.x, e.y, 1.15, e.a, 4.2, e.i % 2 ? -1 : 1, hue, .3, { width: .3 }); this.shards(e.x, e.y - .4, e.a, 3, 3, [1, .7, .8]); this.light(e.x, e.y, 1.6, 'rose', .25, .4); }
    } else if (k === 'scythe') {
      if (s === 'circle') { const way = e.i % 2 ? -1 : 1; for (const o of [0, Math.PI]) this.crescent(x, y, e.r, e.a + o, 4, way, hue, .8, { width: .42 }); this.crescent(x, y, e.r * 1.18, e.a + 1.6, 5.4, way, 'void', .9, { width: .12, tail: .4, al: .7 }); this.ringfx(x, y, e.r * 1.15, hue, .6, { width: .05 }); this.motes(x, y, 22, e.r, c, { swirl: 2 }); this.light(x, y, e.r * 1.5, 'ice', .5, .35); }
      else { this.seal(x, y, e.r * .7, hue, 1.1, 5, -2.4); for (let i = 0; i < (this.calm ? 14 : 28); i++) { const a = rand(0, TAU), d = rand(.5, 1) * e.r, t = rand(.45, .7); this.bit(i % 3 ? 'dot' : 'glow', x + Math.cos(a) * d, y + Math.sin(a) * d * .8, { c, vx: -Math.cos(a) * d / t, vy: -Math.sin(a) * d * .8 / t - .5, size: i % 3 ? rand(.07, .12) : rand(.25, .4), end: 0, life: t, add: 1 }); } }
    }
  };
  /* ---------- the black sun of the void staff ---------- */
  V.zone = function (z, run, low) {
    if (z.k !== 'rift' || z.art !== 'voidorb') return plain.zone.call(this, z, run, low); if (!low) return;
    if (!z.seen_) {      // it opens: a ring, two crescents that wind about it, a flash of its own colour
      z.seen_ = true; z.from_ = this.tip && !z.big ? this.at(this.tip) : null; const a = z.from_ ? Math.atan2(z.y - z.from_[1], z.x - z.from_[0]) : 0;
      this.ringfx(z.x, z.y, z.r * 1.5, 'void', .42, { width: .07 }); for (const o of [0, Math.PI]) this.crescent(z.x, z.y + .2, z.r * 1.25, a + o, 3.6, 1, 'void', .55, { width: .3, h: .3 }); this.flower(z.x, z.y, z.r * .8, 'void', .34, { al: .8 }); this.shards(z.x, z.y - .3, a, 3.1, 8, C.voidorb, 5);
    }
    /* the beam from the head of the staff: two threads that twist about each other */
    if (z.from_ && z.t < .3) { const fade = 1 - z.t / .3, x0 = this.X(z.from_[0]), y0 = this.Y(z.from_[1]), x1 = this.X(z.x), y1 = this.Y(z.y) - this.s * .25, a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0); this.strip(x0, y0, a, L, this.s * .2 * fade, C.voidorb, .5 * fade, 1); this.strip(x0, y0, a, L, this.s * .06 * fade, [.96, .86, 1], .8 * fade, 1); for (let n = 1; n < 12; n++) for (const m of [-1, 1]) { const d = L * n / 12, w = Math.sin(n * .9 - z.t * 30) * this.s * .2 * m; this.pic('glow', x0 + Math.cos(a) * d - Math.sin(a) * w, y0 + Math.sin(a) * d + Math.cos(a) * w, .2, { c: m > 0 ? C.voidorb : [1, .5, .9], add: 1, alpha: .8 * fade }); } }
    const q = Math.min(1, z.t / z.life), R = z.r * (z.big ? 1.15 : 1.4); this.pic('glow', this.X(z.x), this.Y(z.y), R * 1.7, { c: [.45, .14, 1], add: 1, alpha: .28 * Math.min(1, z.t * 5, (z.life - z.t) * 5) });
    this.glow.now(this, { kind: 3, x: z.x, y: z.y, r: R, c: LE.FXC.void, q, sq: .8, seed: 1, A: [z.big ? 5 : 3, 0, 0, 0] });
    if (Math.random() < (z.big ? .7 : .3)) { const a = rand(0, TAU), t = .4; this.bit('dot', z.x + Math.cos(a) * R, z.y + Math.sin(a) * R * .8, { c: C.voidorb, vx: -Math.cos(a) * R / t * .7 - Math.sin(a), vy: -Math.sin(a) * R / t * .56 + Math.cos(a), size: rand(.06, .11), end: 0, life: t, add: 1 }); }
  };
  /* ---------- the arrow: a long soft wake, two motes winding about it, and a breath of light as it leaves ---------- */
  V.dartly = function (o, x, y, art, pal, k) {
    if (art !== 'bow') return plain.dartly.call(this, o, x, y, art, pal, k);
    const s = this.s, Cs = Math.cos(o.a), D = Math.sin(o.a), off = o.off || [0, 0], f = Math.pow(1 - Math.max(0, Math.min(1, o.t / .2)), 2), X = x + off[0] * f * s, Y = y + off[1] * f * s, L = Math.min(3.4, o.t * 12) * s * k, c = [.34, 1, .72];
    for (const [len, w, col, al] of [[1, .55, c, .17], [.75, .26, c, .42], [.45, .085, [.85, 1, .93], .8]]) if (L > 4) this.strip(X - Cs * L * len, Y - D * L * len, o.a, L * len, s * w * k, col, al, 1);
    for (let i = 1; i < 9; i++) for (const m of [-1, 1]) { const d = L * i / 9, q = Math.sin(o.t * 22 - i * .9) * s * .16 * m * k; this.pic('glow', X - Cs * d - D * q, Y - D * d + Cs * q, .17 * (1 - i / 11) * k, { c: m > 0 ? c : [.7, 1, .5], add: 1, alpha: .8 * (1 - i / 9) }); }
    if (!o.left_) { o.left_ = true; const n = this.nockAt; if (n && !o.child) { const [wx, wy] = this.at([n[0] + Cs * s * .45, n[1] + D * s * .45]); this.ringfx(wx, wy, 1.05, 'leaf', .3, { low: false, width: .1 }); this.crescent(n[0] ? o.x : wx, o.y + .1, 1.35, o.a, 1.9, 1, 'leaf', .28, { width: .3 }); this.shards(wx, wy, o.a, .65, 6, [.7, 1, .85], 5); } }
    if (Math.random() < .35) this.bit('petal', o.x - Cs * .4, o.y - .32 - D * .4, { c: [.55, 1, .5], size: .32, end: 0, life: .55, add: .5, spin: 5, vy: -.3 });
    return plain.dartly.call(this, o, x, y, art, pal, k);
  };
  /* ---------- the pictures of the hero in the menus, taken from the very hero who fights ---------- */
  const App = LE.App, ready = App.ready;
  App.portraits = function () { if (this.posed_ || !this.view) return; this.posed_ = true; tools(this.view); for (const k in ST) { const u = this.view.h3d.portrait(ST[k]); if (u) LE.URL['h_' + k] = u; } };
  App.ready = function () { this.portraits(); return ready.call(this); };
})(globalThis.LE);
