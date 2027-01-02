'use strict';
/* The six weapons as they are seen: the hero drawn live with the weapon solid in the hands, and each weapon's own light when it strikes and when its great art is loosed.
   The other weapons keep their painted pictures (they are only hidden, see arts.js) */
(function (LE) {
  const TAU = Math.PI * 2, V = LE.View.prototype, ST = { greatsword: 'pole', hammer: 'heavy', bow: 'bow', voidorb: 'staff', daggers: 'dual', scythe: 'scythe', kusari: 'chain', fans: 'fan', chakram: 'ring', tonfa: 'claw', mirrors: 'sickle', shadowchain: 'katana', runes: 'ring', book: 'gaunt', soul: 'staff', venombow: 'lash', icebow: 'bow', hourglass: 'glass', tarot: 'deck', celestial: 'pole', riftfang: 'katana', naginata: 'pole', nightstep: 'dual', inkbrush: 'pole' }, HUE = { greatsword: 'frost', hammer: 'sun', voidorb: 'ember', bow: 'leaf', daggers: 'blood', scythe: 'soul', kusari: 'crimson', fans: 'orchid', chakram: 'rose', tonfa: 'void', mirrors: 'ember', shadowchain: 'void', runes: 'void', book: 'ember', soul: 'leaf', venombow: 'leaf', icebow: 'frost', hourglass: 'sun', tarot: 'void', celestial: 'sun', riftfang: 'void', naginata: 'leaf', nightstep: 'void', inkbrush: 'frost' };
  /* the same colours for the painted small lights, and as numbers */
  const PAL = { greatsword: 'snow', hammer: 'star', voidorb: 'fire', bow: 'wind', daggers: 'rose', scythe: 'ice', kusari: 'rose', fans: 'moon', chakram: 'moon', tonfa: 'moon', mirrors: 'moon', shadowchain: 'moon', runes: 'moon', book: 'moon', soul: 'moon', venombow: 'moon', icebow: 'moon', hourglass: 'moon', tarot: 'moon', celestial: 'star', riftfang: 'moon', naginata: 'moon', nightstep: 'moon', inkbrush: 'moon' }, C = { inkbrush: [.45, .66, 1], nightstep: [.66, .5, 1], naginata: [.45, .95, .66], riftfang: [.72, .46, 1], celestial: [1, .78, .42], tarot: [.82, .68, 1], hourglass: [1, .84, .5], icebow: [.62, .86, 1], venombow: [.6, 1, .4], soul: [.55, 1, .8], book: [1, .7, .4], runes: [.62, .66, 1], shadowchain: [.7, .45, 1], mirrors: [1, .72, .5], tonfa: [.66, .45, 1], chakram: [1, .5, .78], fans: [.8, .46, 1], greatsword: [.55, .84, 1], hammer: [1, .76, .3], voidorb: [1, .55, .16], bow: [.4, 1, .68], daggers: [1, .3, .5], scythe: [.3, .95, .8], kusari: [.95, .1, .25] };
  /* the hero is small on purpose (the player's wish): what is large and looked at is the light the weapon leaves */
  const SMALL = .78;
  const rand = (a, b) => a + Math.random() * (b - a), mine = v => v.run_ && ST[v.run_.H.art];
  const plain = {}; for (const k of ['figure', 'piece', 'held', 'shade', 'trail', 'hero', 'impact', 'take', 'dartly', 'gauge', 'pointers', 'draw']) plain[k] = V[k];
  /* the fans have no painted figure of their own: the live hero stands for them, and the old pictures borrow the twin blades' */
  for (const k in LE.HEROSHEETS) { const w = LE.HEROSHEETS[k].w; if (w.daggers) w.fans = w.daggers; }
  /* the two drawers belong to the view; they are made when first needed, and anew if the phone threw the picture away */
  const tools = v => { if (!v.glow) { v.glow = new LE.FX(v.gl); v.h3d = new LE.Hero3D(v.gl); v.gl.cv_ = v.gl.cv_ || v.gl.g.canvas; v.gl.cv_.addEventListener('webglcontextrestored', () => { v.glow = v.h3d = v.twin3d = null; }, { once: true }); } return v.glow; };
  /* the colours a mastered weapon may take instead of its own: 0 its own, 1 and 2 the earned ones */
  const DYE = LE.DYES = { gold: ['sun', [1, .76, .3], 'star', [1, .7, .24]], violet: ['void', [.7, .42, 1], 'moon', [.66, .3, 1]], azure: ['frost', [.55, .84, 1], 'snow', [.4, .76, 1]], jade: ['soul', [.3, .95, .8], 'ice', [.18, .9, .72]] };
  const EARNED = LE.EARNED = { greatsword: ['gold', 'violet'], hammer: ['azure', 'violet'], voidorb: ['violet', 'azure'], bow: ['gold', 'violet'], daggers: ['violet', 'jade'], scythe: ['violet', 'gold'], kusari: ['violet', 'gold'], fans: ['azure', 'jade'], chakram: ['violet', 'gold'], tonfa: ['jade', 'azure'], mirrors: ['jade', 'violet'], shadowchain: ['jade', 'azure'], runes: ['jade', 'violet'], book: ['jade', 'violet'], soul: ['jade', 'violet'], venombow: ['jade', 'violet'], icebow: ['jade', 'violet'], inkbrush: ['jade', 'violet'], hourglass: ['violet', 'azure'], tarot: ['gold', 'azure'], celestial: ['gold', 'violet'], riftfang: ['violet', 'jade'], naginata: ['jade', 'gold'], nightstep: ['violet', 'azure'] };
  const OWN = {}; for (const k in ST) OWN[k] = [HUE[k], C[k], PAL[k], null];
  const dye = (k, t) => { const d = t && EARNED[k] && EARNED[k][t - 1] ? DYE[EARNED[k][t - 1]] : OWN[k]; [HUE[k], C[k], PAL[k]] = d; return d[3]; };
  V.draw = function (run, dt, rdt) { this.run_ = run; this.trailDye = ST[run.H.art] ? dye(run.H.art, run.dye) : null; this.dt_ = rdt; tools(this).step(rdt); return plain.draw.call(this, run, dt, rdt); };
  V.gauge = function (...a) { this.glow.draw(this, true); return plain.gauge.apply(this, a); };
  V.pointers = function (run) { this.blooms(); this.night_life(run); this.inkbrush(run); this.naginata(run); this.nightstep(run); this.riftfang(run); this.celestial(run); this.tarot(run); this.sands(run); this.eden(run); this.rime(run); this.thorns(run); this.spirits(run); this.gems(run); this.stars(run); this.vortexStep(run); this.rings(run); this.glow.draw(this, false); return plain.pointers.call(this, run); };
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
  const AFTER = .76; /* where in the pose's blow the swing leaves off: the rest of the way is the easing back, and nothing is ever played twice */
  const eased = (v, sq, bow) => { const H = v.who.hit; return sq < H ? sq / H * .5 : .5 + ((bow ? 1 : AFTER) - .5) * (sq - H) / (1 - H); };
  /* the sickle away from the hand: it flies out along a wide curve, spinning, and is reeled back; its chain runs to the hero's hand */
  /* the chain is the weapon's trail: a slim ribbon of light with a wave running down it, gold at the hand and crimson at the blade, small bright links, and a glint that travels out along it */
  V.chainTo = function (x0, y0, x1, y1, sag, al = 1) {
    const s = this.s, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < s * .12) return; const n = Math.max(4, Math.min(34, Math.round(L / (s * .17)))), nx = -dy / L, ny = dx / L, T = this.time; let px = x0, py = y0;
    for (let i = 1; i <= n; i++) {
      const u = i / n, m = (i - .5) / n, w = Math.sin(u * 11 - T * 22) * s * .085 * Math.sin(Math.PI * u), x = x0 + dx * u + nx * w, y = y0 + dy * u + ny * w + Math.sin(u * Math.PI) * sag, a = Math.atan2(y - py, x - px), l = Math.hypot(x - px, y - py) * 1.12, c = [1, .8 - .64 * m, .34 - .04 * m];
      this.strip(px, py, a, l, s * .17, c, .26 * al, 1); this.strip(px, py, a, l, s * .05, [1, .9 - .34 * m, .62 - .2 * m], .95 * al, 0);
      if (i < n) { const beat = Math.pow(.5 + .5 * Math.cos((u - T * 2.4) * TAU), 8); this.pic('dot', x, y, (i % 2 ? .075 : .052) + .04 * beat, { c: i % 2 ? [1, .93, .72] : c, a: a + Math.PI / 4, sx: 1.5, sy: .8, alpha: al }); if (beat > .5) this.pic('glow', x, y, .36 * beat, { c, add: 1, alpha: .7 * al }); }
      px = x; py = y;
    }
    let qx = x0, qy = y0; for (let i = 1; i <= n; i++) { const u = i / n, w = -Math.sin(u * 17 - T * 30) * s * .17 * Math.sin(Math.PI * u), x = x0 + dx * u + nx * w, y = y0 + dy * u + ny * w + Math.sin(u * Math.PI) * sag; this.strip(qx, qy, Math.atan2(y - qy, x - qx), Math.hypot(x - qx, y - qy) * 1.12, s * .035, [1, .16, .34], .8 * al, 1); qx = x; qy = y; }
  };
  /* where the flying sickle is now: its bearing from the hero, how far out, and how far through its flight */
  V.flight = function (run, at) { const F = this.fly, u = Math.min(1, (at === undefined ? F.t : at) / F.d), e = u * u * (3 - 2 * u), th = F.a + F.way * (e - .5) * F.sweep, r = F.R * (.25 + .75 * Math.sin(Math.PI * Math.min(.92, u * .96 + .04))); return { u, th, r, w: Math.min(1, .3 + (F.t - F.from) / .09) }; };
  /* Anchor: a red mark opens under the foe and two claws of light close on it from the ground */
  V.claw = function (e) {
    const x = e.x2, y = e.y2; (this.claws || (this.claws = [])).push({ x, y, t: 0, seed: this.claws.length });
    this.seal(x, y, .95, HUE.kusari, .7, 4, 2.4, { al: .8 }); this.ringfx(x, y, 1.05, HUE.kusari, .34, { width: .1 }); this.shards(x, y - .15, -Math.PI / 2, .7, 5, [1, .6, .4], 3.6);
  };
  V.clawing = function () {
    const dt = this.dt_ || 1 / 60; this.claws = this.claws.filter(c => (c.t += dt) < .5);
    for (const c of this.claws) { const u = c.t / .5, al = Math.min(1, u * 8, (1 - u) * 2.2), shut = Math.min(1, u * 1.8), e = 1 - (1 - shut) * (1 - shut);
      for (const m of [-1, 1]) this.glow.now(this, { kind: 0, x: c.x, y: c.y - .2 - .3 * e, r: 1.55 - .6 * e, c: LE.FXC[HUE.kusari], q: .3, sq: .95, seed: c.seed % 9 + 1, al, A: [Math.PI / 2 + m * (.5 + 2 * e), m * 2.2, .6, .55] });
      this.pic('glow', this.X(c.x), this.Y(c.y) - this.s * .4, 1, { c: C.kusari, add: 1, alpha: .5 * al });
    }
  };
  /* the harvest: a claw of light closes on each foe hooked, then what was in it is drawn back to the hero, curving in like a sickle */
  V.reap = function (run, q) {
    const s = this.s, t = q.t, hx = this.X(run.x), hy = this.Y(run.y) - s * .6;
    q.foes.forEach((f, i) => {
      const x = this.X(f.x), y = this.Y(f.y) - s * .35;
      if (t < .34) { const u = t / .34, al = Math.min(1, (1 - u) * 2.5), turn = i * 1.7 + u * 5.2; for (const o of [0, Math.PI]) this.glow.now(this, { kind: 0, x: f.x, y: f.y - .35, r: 1.05 - .5 * u, c: LE.FXC[HUE.kusari], q: .3, sq: .85, seed: i + 1, al, A: [turn + o, 2.4, .5, .55] }); }
      const u = (t - .18 - (i % 4) * .025) / .42; if (u <= 0 || u >= 1) return;
      const dx = hx - x, dy = hy - y, mx = x + dx * .5 - dy * .34, my = y + dy * .5 + dx * .34;
      for (let k = 7; k >= 0; k--) { const v = u * u - k * .035; if (v < 0) continue; const w = 1 - v, px = w * w * x + 2 * w * v * mx + v * v * hx, py = w * w * y + 2 * w * v * my + v * v * hy; this.pic('glow', px, py, (k ? .46 - k * .045 : .62), { c: k ? C.kusari : [1, .72, .5], add: 1, alpha: (k ? .6 - k * .065 : .9) * Math.min(1, (1 - u) * 5) }); }
    });
  };
  V.thrown = function (run, d) {
    const s = this.s, gx = d.grip[0], gy = d.grip[1];
    if (this.lashes) { const q = this.lashes; q.t += this.dt_ || 1 / 60; if (q.t > .75) this.lashes = null; else this.reap(run, q); }
    if (this.claws && this.claws.length) this.clawing();
    if (this.glint && !this.fly) { this.glint = 0; const [wx, wy] = this.at(d.tip); this.bit('spark', wx, wy, { c: [.85, .93, 1], size: .5, end: .2, life: .2, add: 1 }); this.shards(wx, wy + .4, run.aim || 0, TAU / 2, 4, [1, .5, .55], 2.6); }
    const F = this.fly; if (!F) return; const { u, th, r } = this.flight(run), wx = run.x + Math.cos(th) * r, wy = run.y + Math.sin(th) * r * .88, x = this.X(wx), y = this.Y(wy) - s * .42;
    for (let g = 4; g >= 1; g--) { const t = F.t - g * .028; if (t < F.from) continue; const P = this.flight({ x: run.x, y: run.y }, t), X = this.X(run.x + Math.cos(P.th) * P.r), Y = this.Y(run.y + Math.sin(P.th) * P.r * .88) - s * .42; this.strip(gx, gy, Math.atan2(Y - gy, X - gx), Math.hypot(X - gx, Y - gy), s * .2, [1, .26 + .1 * (4 - g), .2], .16 * (1 - g / 5), 1); this.pic('glow', X, Y, .8 - g * .11, { c: C.kusari, add: 1, alpha: .4 * (1 - g / 5) }); }
    this.chainTo(gx, gy, x, y, s * .22 * (1 - Math.sin(Math.PI * u)));
    this.pic('glow', x, y, 1.4, { c: C.kusari, add: 1, alpha: .5 }); this.pic('glow', x, y, .42, { c: [.85, .92, 1], add: 1, alpha: .85 });
    const spin = F.t * 26 * F.way, gx0 = wx, gy0 = wy - .5; this.glow.now(this, { kind: 0, x: gx0, y: gy0, r: .8, c: LE.FXC[HUE.kusari], q: .3, sq: 1, seed: 2, A: [spin, 4.4 * F.way, .5, .3] }); this.glow.now(this, { kind: 0, x: gx0, y: gy0, r: .6, c: LE.FXC.frost, q: .3, sq: 1, seed: 5, A: [spin + .5 * F.way, 3 * F.way, .34, .3] });
  };
  V.figure = function (run, leg, legs, up, face, x, y, yy, size, o, was) {
    const st = ST[run.H.art]; if (!st) return plain.figure.call(this, run, leg, legs, up, face, x, y, yy, size, o, was);
    /* the see-through copy that keeps the hero in sight among foes and light: the very picture just painted, laid on once more.
       Painted anew it stood in another pose than the hero, and showed as a second one beside them */
    if (o.quiet && !this.gl.pal) { if (this.h3d.box) this.h3d.lay((o.alpha === undefined ? 1 : o.alpha) * .4); return; }
    const h = this.h; if (h.sw && !h.sw.n) { h.sw.n = 1; h.back = !h.back; if (st === 'ring') { /* the hand that throws is the one the game gave this ring to */ const now = run.shots.find(q => q.hand !== undefined && q.t < .1); h.back = !!((now ? now.hand : run.strikes + 1) & 1); } h.sw.back = h.back; }
    /* a ring just thrown is gone from its hand, until another gathers there */
    const away = st === 'ring' && run.H.art === 'chakram' ? [0, 1].map(i => run.shots.some(q => q.hand === i && !q.twin && q.t < .46)) : null;
    if (away && !o.quiet) { const was = this.away_ || away; this.away_ = away; away.forEach((v, i) => { if (was[i] && !v && this.h3d.S) this.gather_ = { i, t: .22 }; }); }
    const twin = !!o.quiet, moving = leg >= 0 ? true : run.moving && h.go > .25; let mode = moving ? 'run' : 'rest', q = 0;
    if (h.up > (h.upWas || 0)) h.upMax = h.up; h.upWas = h.up;
    if (!twin) { if (run.over) { mode = 'rest'; } else if (h.up > 0) { mode = 'cast'; q = h.upMax >= .6 ? Math.min(1, 1 - h.up / h.upMax) : -1; } else if (h.sw) { mode = 'strike'; q = eased(this, this.swing(h.sw), st === 'bow'); } else if (st === 'bow' && h.hold > .14) { mode = 'strike'; q = .72; } else if (st !== 'bow' && h.hold > (moving ? .14 : 0)) { mode = 'strike'; const k = 1 - Math.min(1, h.hold / .3); q = AFTER + (1 - AFTER) * k * k * (3 - 2 * k); } else if (st === 'bow' && h.calm > 0) { mode = 'strike'; q = 0; } }
    if (!twin) { const F = this.fly, dt = this.dt_ || 1 / 60; if (this.caught > 0) this.caught -= dt; if (F && (F.t += dt) >= F.d) { this.fly = null; this.caught = .18; this.glint = 1; } }
    /* a little dust where a running foot comes down */
    if (!twin && moving && !this.calm) { const n = Math.floor(h.ph * 2); if (n !== this.step_) { this.step_ = n; this.bit('puff2', run.x + rand(-.1, .1), run.y + .02, { c: [.6, .66, .85], size: .24, end: .5, life: .34, alpha: .3, vy: -.25, vx: rand(-.2, .2), low: true }); } }
    const d = twin ? this.twin3d || (this.twin3d = new LE.Hero3D(this.gl)) : this.h3d, pal = this.gl.pal; this.gl.pal = 0;
    d.draw(x, y + this.s * .04, this.s * SMALL * size / 1.08, { st, mode, q, ph: h.ph, tint: this.trailDye || (run.H.art === 'celestial' ? [.95, .66, .24] : run.H.art === 'naginata' ? [.2, .85, .5] : run.H.art === 'nightstep' ? [.55, .3, .95] : run.H.art === 'inkbrush' ? [.2, .42, .95] : null), back: (st === 'ring' || !twin) && h.back, away, blade: run.H.art === 'runes' ? 'shuriken' : run.H.art === 'soul' ? 'soulstaff' : run.H.art === 'venombow' ? 'whip' : run.H.art === 'icebow' ? 'frostbow' : run.H.art === 'celestial' ? 'ruyi' : run.H.art === 'inkbrush' ? 'inkbrush' : run.H.art === 'riftfang' ? 'riftfang' : run.H.art === 'naginata' ? 'jadeblade' : run.H.art === 'nightstep' ? 'stepblade' : run.H.art === 'voidorb' ? 'staff' : 'ring', face, legs: moving && !twin ? run.face : null, moving: moving && !twin, dt: this.dt_ || 1 / 60, white: o.white || 0, bare: !twin && !!this.fly, reach: !twin && this.fly ? this.flight(run) : null, caught: twin ? 0 : this.caught || 0 }, (o.alpha === undefined ? 1 : o.alpha) * (twin ? .45 : 1));
    this.gl.pal = pal; if (twin) return;
    if (this.gather_ && (this.gather_.t -= this.dt_ || 1 / 60) > 0 && d.S) { const u = 1 - this.gather_.t / .22, [wx, wy] = this.at(this.gather_.i ? d.hand2 || d.grip : d.grip); this.moonring(wx, wy, 0, .75 - .4 * u, 1 - u, u * 6); } this.tip = d.tip; if (st === 'chain') this.thrown(run, d); if (st === 'bow') this.nockAt = d.grip;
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
  V.seal = function (x, y, r, hue, life, n = 7, spin = .9, o = {}) { this.glow.add('seal', x, y, r, hue, life, { low: true, al: .55 /* quiet: the weapon's own mark leads, and the player plays at night */, A: [n, spin, 0, 0], ...o }); };
  V.flower = function (x, y, r, hue, life, o = {}) { this.glow.add('burst', x, y, r, hue, life, { h: .35, sq: .9, ...o }); };
  V.slice = function (x, y, r, a, hue, life = .26, o = {}) { this.glow.add('cut', x, y, r, hue, life, { h: .4, a, A: [o.curve || .16, 0, 0, 0], ...o }); };
  V.motes = function (x, y, n, r, c, o = {}) { if (this.calm) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = rand(0, TAU), d = r * Math.sqrt(rand(0, 1)); this.bit(i % 4 ? 'dot' : 'spark', x + Math.cos(a) * d, y + Math.sin(a) * d * .8, { c, vx: -Math.sin(a) * (o.swirl || .4), vy: -rand(.4, 1.5) * (o.up || 1), drag: 1.2, size: i % 4 ? rand(.045, .1) : rand(.18, .3), end: 0, life: rand(.45, 1.1), add: 1 }); } };
  V.shards = function (x, y, a, spread, n, c, v = 5) { if (this.calm) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const b = a + rand(-spread, spread), s = rand(v * .5, v); this.bit('streak', x + Math.cos(b) * .2, y + Math.sin(b) * .2, { c, a: b, vx: Math.cos(b) * s, vy: Math.sin(b) * s, drag: 6, size: rand(.2, .42), sy: .55, end: .2, life: rand(.18, .34), add: .9 }); } };
  V.blow = function (run, e) {
    const k = e.art, hue = HUE[k], c = C[k], way = this.h.back ? 1 : -1 /* the light runs the way the arm does */, x = e.x, y = e.y, R = e.r || 2.4, a = e.a;
    if (k === 'greatsword') { const all = e.all || e.dark; this.crescent(x, y, R * 1.12, a, all ? TAU * .94 : 2.7, way, hue, .42, { width: .4 }); this.crescent(x, y, R * 1.36, a + way * .15, all ? TAU * .8 : 2.2, way, hue, .5, { width: .14, tail: .42, wait: .05, al: .75 }); this.shards(x + Math.cos(a) * R * .8, y - .4 + Math.sin(a) * R * .6, a, 1.1, 7, [.8, .93, 1], 4.5); if (e.dark) this.ringfx(x, y, R * 1.25, hue, .5); }
    else if (k === 'scythe') { for (const [o, wait, r, al] of [[0, 0, 1.14, 1], [Math.PI, .05, .98, .8]]) this.crescent(x, y, R * r, a + o, 3.5, way, hue, .52, { width: .42, wait, al }); this.crescent(x, y, R * 1.34, a + 1.2 * way, 4.6, way, 'void', .6, { width: .1, tail: .4, wait: .08, al: .6 }); this.seal(x, y, R * .95, hue, .6, 5, 2.6 * way, { al: .45 }); this.motes(x, y - .2, 8, R, c, { swirl: 1.6 }); }
    else if (k === 'fans') { const s = way; this.crescent(x, y, R * 1.02, a - s * .25, 2.5, s, hue, .4, { width: .5 }); this.crescent(x, y, R * .86, a + s * .3, 2.4, -s, hue, .4, { width: .4, wait: .1 }); this.crescent(x, y, R * 1.2, a, 1.9, s, 'blood', .46, { width: .08, tail: .4, wait: .05, al: .6 }); this.leaf_(x + Math.cos(a) * R * .8, y - .4 + Math.sin(a) * R * .6, 6, a); }
    else if (k === 'shadowchain') { this.crescent(x, y, R, a, 2.5, way, 'void', .46, { width: .3, tail: .7 }); this.crescent(x, y, R * .82, a, 2.1, way, 'orchid', .4, { width: .14, tail: .6, wait: .03 }); this.wisps(x + Math.cos(a) * R * .75, y + Math.sin(a) * R * .55, 6, .8); }
    else if (k === 'runes') { const s = (this.flick_ = !this.flick_) ? 1 : -1; this.crescent(x, y, 1.1, a, 1.7, s, 'void', .26, { width: .16, tail: .6 }); }
    else if (k === 'celestial') { const way = run.strikes % 2 ? 1 : -1; this.crescent(x, y, 2.6, a - way * 1.4, 2.8, way, 'sun', .3, { width: .17, tail: .75, al: .55 }); }
    else if (k === 'venombow') { const way = run.strikes % 2 ? 1 : -1; this.crescent(x, y, 2.5, a - way * 1.1, Math.PI * 1.9, way, 'leaf', .42, { width: .2, tail: .7, al: .55 }); }
    else if (k === 'mirrors') { if (e.all) this.twoMoons(x, y, R, a, .5); else { const left = this.h.back; this.crescent(x, y, R * .95, a, 2.7, left ? -1 : 1, left ? 'frost' : 'ember', .42, { width: .2, tail: .6 }); this.shards(x + Math.cos(a) * R * .8, y - .4 + Math.sin(a) * R * .6, a, 1, 4, left ? [.7, .9, 1] : [1, .66, .35], 4); } }
    else if (k === 'tonfa') { const s = (this.paw_ = !this.paw_) ? 1 : -1; for (let i = 0; i < 3; i++) this.crescent(x, y, R * (.74 + .2 * i), a + s * .12, e.all ? TAU * .9 : 2.3, s, hue, .34, { width: .24, tail: .55, wait: i * .018 }); this.shards(x + Math.cos(a) * R * .8, y - .4 + Math.sin(a) * R * .6, a, 1, 4, [.86, .74, 1], 4); }
    else if (k === 'kusari') { const all = e.all, n = this.h.back ? 1 : -1; this.fly = { from: all ? .1 : .11, t: all ? .1 : .11 /* already on its way when the harm is done */, d: all ? .5 : .42, a, R, way: n, sweep: all ? TAU : 2.8 }; this.crescent(x, y, R * 1.02, a, all ? TAU * .94 : 2.8, n, hue, .46, { width: .3, wait: .03 }); this.crescent(x, y, R * .78, a - n * .2, all ? TAU * .8 : 2.2, n, hue, .4, { width: .1, tail: .4, wait: .07, al: .7 }); if (all) this.ringfx(x, y, R * 1.1, hue, .45, { width: .07 }); this.shards(x + Math.cos(a) * R * .85, y - .4 + Math.sin(a) * R * .65, a, 1.2, 6, [1, .55, .5], 4.5); }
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
      else if (e.k === 'ult' && String(e.id).startsWith('art_')) { held.push(e); this.h.up = .85; this.h.sw = null; this.sigil(k, run.x, run.y, HUE[k]); this.ringfx(run.x, run.y, 4, HUE[k], .6); this.light(run.x, run.y, 5, PAL[k], .9, .5); this.motes(run.x, run.y, 30, 2.2, C[k], { up: 2 }); }
      else if (e.k === 'fire' && k === 'voidorb') this.muzzle(e);
      else if (e.k === 'snare' && k === 'mirrors') { held.push(e); this.twoMoons(e.x, e.y, 1.05, e.a, .46); this.twoMoons(e.x, e.y, .62, -e.a, .38); this.motes(e.x, e.y - .25, 4, .6, [1, .66, .35]); this.motes(e.x, e.y - .25, 4, .6, [.6, .85, 1]); }
      else if (e.k === 'moonwave' && k === 'shadowchain') { held.push(e); for (let i = 0; i < 6; i++) { const d = .9 + i * .95; this.crescent(e.x + Math.cos(e.a) * (d - 1.1), e.y + Math.sin(e.a) * (d - 1.1), 1.1, e.a, 2.1, i & 1 ? -1 : 1, i & 1 ? 'orchid' : 'void', .34, { width: .2, tail: .65, wait: i * .045 }); } this.wisps(e.x + Math.cos(e.a) * 3, e.y + Math.sin(e.a) * 3, 8, 1.6); }
      else if (e.k === 'mark' && k === 'shadowchain') { held.push(e); this.wisps(e.x, e.y, 5, .5); }
      else if (e.k === 'phantom' && k === 'shadowchain') { held.push(e); for (const [t, hue, w] of [[0, 'void', 1], [1.9, 'orchid', -1]]) { const b = e.a + t, R = 1.55; this.crescent(e.x - Math.cos(b) * R, e.y - Math.sin(b) * R * .8, R, b, 1.9, w, hue, .5, { width: .24, tail: .65, wait: t ? .09 : 0 }); } this.wisps(e.x, e.y, 4, .6); }
      else if (e.k === 'blackmoon' && k === 'shadowchain') { held.push(e); this.crescent(e.x, e.y, e.r, -1.2, TAU * .94, 1, 'void', .7, { width: .24, tail: .8 }); this.crescent(e.x, e.y, e.r * .76, 2, TAU * .8, 1, 'orchid', .6, { width: .14, tail: .7, wait: .08 }); this.wisps(e.x, e.y, 16, e.r); }
      else if (e.k === 'hit' && k === 'icebow' && e.w && !e.tick && this.time - (this.struck_ || 0) > .06) { this.struck_ = this.time; this.shards(e.x, e.y - .35, rand(0, TAU), Math.PI, 6, [.72, .9, 1], 4); this.flower(e.x, e.y - .2, .55, 'frost', .24, { al: .4 }); }
      else if (e.k === 'nip' && e.look === 'thorn' && k === 'venombow') { held.push(e); this.shards(e.x, e.y - .35, rand(0, TAU), 1.6, 4, [.62, 1, .4], 3.5); if (Math.random() < .5) this.bit('petal', e.x, e.y - .5, { c: [1, .5, .66], size: rand(.3, .45), end: 0, life: .5, vy: -.6, spin: 5, add: .3 }); }
      else if (e.k === 'sandburst' && k === 'hourglass') { held.push(e); this.crescent(e.x, e.y, e.r, rand(0, TAU), TAU * .7, 1, 'sun', .45, { width: .2, tail: .75, al: .5 }); this.motes(e.x, e.y - .2, 14, e.r * .8, [1, .84, .5], { up: 1.8 }); }
      else if (e.k === 'grain' && k === 'hourglass') { held.push(e); this.motes(e.x, e.y - .5, e.big ? 9 : 5, .35, [1, .86, .55], { up: e.big ? 2 : .9 }); this.flower(e.x, e.y - .2, e.big ? .8 : .5, 'sun', e.big ? .5 : 1.2, { al: e.big ? .4 : .28 }); }
      else if (e.k === 'stillness' && k === 'hourglass') { held.push(e); for (let j = 0; j < 2; j++) this.crescent(e.x, e.y, e.r * (1 - j * .25), j * 3, TAU * .8, j ? -1 : 1, 'void', .8, { width: .16, al: .45 }); }
      else if (e.k === 'nip' && e.look === undefined && k === 'tarot') { held.push(e); this.motes(e.x, e.y - .4, 4, .25, [1, .9, .65], { up: .9 }); }
      else if (e.k === 'spread' && k === 'tarot') { held.push(e); this.crescent(e.x, e.y, 1.6, rand(0, TAU), TAU * .8, 1, 'void', .45, { width: .2, al: .5 }); }
      else if (e.k === 'nip' && k === 'celestial') { held.push(e); this.motes(e.x, e.y - .4, 3, .2, [1, .84, .5], { up: .8 }); }
      else if (e.k === 'snap' && k === 'riftfang') { held.push(e); this.shards(e.x, e.y - .35, e.a + Math.PI / 2, .9, 4, [.78, .55, 1], 4); this.shards(e.x, e.y - .35, e.a - Math.PI / 2, .9, 4, [.78, .55, 1], 4); }
      else if (e.k === 'gash' && k === 'riftfang') { held.push(e); }
      else if (e.k === 'nip' && k === 'naginata') { held.push(e); this.shards(e.x, e.y - .35, rand(0, TAU), 1.4, 3, [.6, 1, .75], 3); }
      else if (e.k === 'snap' && k === 'nightstep') { held.push(e); this.shards(e.x, e.y - .35, e.a, .5, 3, [.8, .66, 1], 4); }
      else if (e.k === 'chainhit' && k === 'nightstep') { held.push(e); this.shards(e.x, e.y - .35, rand(0, TAU), 1.6, 7, [.82, .68, 1], 4); this.ringfx(e.x, e.y, .9, 'void', .28, { width: .07 }); }
      else if (e.k === 'thorns' && k === 'venombow') { held.push(e); this.shards(e.x, e.y - .2, -Math.PI / 2, 1.3, 6, [.55, .95, .35], 4); for (let i = 0; i < 3; i++) this.bit('petal', e.x + rand(-.4, .4), e.y - rand(.2, .8), { c: [1, .5, .65], size: rand(.3, .5), end: 0, life: rand(.4, .8), vy: -rand(.2, .7), spin: 5, add: .3 }); }
      else if (e.k === 'bloom' && k === 'venombow') { held.push(e); this.flower(e.x, e.y, .7, 'rose', .45, { al: .5 }); this.motes(e.x, e.y - .2, 6, .4, [1, .8, .5], { up: 1.2 }); }
      else if (e.k === 'rise' && k === 'soul') { held.push(e); this.flower(e.x, e.y, .6, 'leaf', .4, { al: .45 }); this.motes(e.x, e.y - .2, 7, .45, [.55, 1, .8], { up: 2 }); this.wisps(e.x, e.y, 3, .5); }
      else if (e.k === 'fade' && k === 'soul') { held.push(e); this.motes(e.x, e.y - .5, 6, .4, [.55, 1, .8], { up: 1.6 }); }
      else if (e.k === 'nip' && e.look === 'ghost' && k === 'soul') { held.push(e); this.shards(e.x, e.y - .4, rand(0, TAU), Math.PI, 4, [.6, 1, .85], 3); }
      else if (e.k === 'toll' && k === 'soul') { held.push(e); for (let j = 0; j < 3; j++) this.crescent(e.x, e.y, e.r, j * TAU / 3 + (e.i || 0), 1.8, 1, 'leaf', .65, { width: .18, tail: .75 }); this.glow.add('halo', e.x, e.y, e.r * 2, 'leaf', .7, { low: 1, sq: .72, al: .5, A: [1, 4, .014, 1] }); this.motes(e.x, e.y - .2, 14, e.r, [.55, 1, .8], { up: 1.5 }); }
      else if (e.k === 'cast' && k === 'book') { held.push(e); const hue = ['ember', 'frost', 'sun'][e.e], x = e.x + Math.cos(e.a) * .65, y = e.y + Math.sin(e.a) * .45; this.flower(x, y - .35, .55, hue, .26, { al: .55 }); this.shards(x, y - .4, e.a, .6, 5, [[1, .6, .25], [.6, .86, 1], [1, .9, .45]][e.e], 4); }
      else if (e.k === 'prism' && k === 'book') { held.push(e); this.flower(e.x, e.y, .95, e.e ? 'frost' : 'ember', .4, { al: .6 }); this.flower(e.x, e.y, .95, e.e ? 'ember' : 'frost', .4, { al: .6, wait: .16 }); this.motes(e.x, e.y - .3, 6, .6, [1, .9, .6], { up: 1.4 }); }
      else if (e.k === 'starwheel' && k === 'runes') { held.push(e); this.crescent(e.x, e.y, 1.3, 0, TAU * .92, 1, 'void', .45, { width: .18, tail: .75 }); this.wisps(e.x, e.y, 6, 1); }
      else if (e.k === 'nip' && e.look === 'star' && k === 'runes') { held.push(e); this.shards(e.x, e.y - .35, rand(0, TAU), Math.PI, 5, [.72, .7, 1], 3.6); this.bit('spark', e.x, e.y - .35, { c: [.92, .9, 1], size: .5, end: 0, life: .2, add: 1 }); }
      else if (e.k === 'wheel2' && k === 'mirrors') { held.push(e); this.twoMoons(e.x, e.y, e.r, -.6, .65); }
      else if (e.k === 'rake' && k === 'tonfa') { held.push(e); this.rake(e.x, e.y, e.a, 1.6); }
      else if (e.k === 'anchor' && k === 'kusari' && !e.pal) { held.push(e); this.claw(e); }
      else if (e.k === 'siphon' && k === 'kusari') { for (let i = 0; i < 4; i++) { const T = .26 + i * .05, ox = e.x + rand(-.25, .25), oy = e.y - .4 + rand(-.3, .2); this.bit(i ? 'dot' : 'spark', ox, oy, { c: i % 2 ? [1, .16, .3] : [1, .55, .55], vx: (run.x - ox) / T, vy: (run.y - .5 - oy) / T, size: i ? rand(.07, .12) : .24, end: .3, life: T, add: 1 }); } }
      else if (e.k === 'burst' && k === 'voidorb' && (!e.el || e.el === 'fire')) { held.push(e); this.blaze(e); }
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
  /* one ring of moonlight seen in the air: h above the ground, r tiles across its halo */
  V.moonring = function (x, y, h, r, al, turn, moons = 3, sq = .74, w = .07) { this.glow.now(this, { kind: 6, x, y, h, r: r * 1.25, c: LE.FXC[HUE.chakram], q: .3, sq, seed: 1, al, A: [turn, moons, w, 0] }); };
  /* the rings in flight, each with the path it has just drawn: a soft curve of pearl turning to rose, and motes left behind */
  V.rings = function (run) {
    if (run.H.art !== 'chakram') { this.wheel_ = null; return; }
    const s = this.s, T = this.time, dt = this.dt_ || 1 / 60, paths = this.paths_ || (this.paths_ = new Map()), live = new Set();
    for (const o of run.shots) {
      if (o.art !== 'chakram' || o.k !== 'slash') continue; live.add(o.id);
      let p = paths.get(o.id); if (!p) paths.set(o.id, p = []); if (dt > 0 && (!p.length || Math.hypot(o.x - p[0][0], o.y - p[0][1]) > .02)) { p.unshift([o.x, o.y]); if (p.length > 10) p.pop(); }
      const x = this.X(o.x), y = this.Y(o.y) - .36 * s, R = Math.max(.56, o.r * .9), al = Math.min(1, o.t * 14);
      for (let i = 1; i < p.length; i++) { const ax = this.X(p[i - 1][0]), ay = this.Y(p[i - 1][1]) - .36 * s, bx = this.X(p[i][0]), by = this.Y(p[i][1]) - .36 * s, a = Math.atan2(by - ay, bx - ax), l = Math.hypot(bx - ax, by - ay) * 1.15, f = 1 - i / p.length; this.strip(ax, ay, a, l, s * R * .9 * f, [1, .42, .72], .24 * f * al, 1); this.strip(ax, ay, a, l, s * R * .16 * f, [1, .88, .95], .62 * f * al, 1); }
      this.pic('glow', x, y, R * 2.1, { c: [1, .4, .72], add: 1, alpha: .2 * al });
      this.moonring(o.x, o.y, .36, R, .95 * al, T * 13 * (o.curl || 1) + o.id);
      /* inside it a smaller circle of runes turns the other way, about a little star */
      this.glow.now(this, { kind: 6, x: o.x, y: o.y, h: .36, r: R * .82, c: LE.FXC[HUE.chakram], q: .3, sq: .74, seed: 2, al: .6 * al, A: [-T * 6 - o.id, 1, .012, 1] }); this.pic('spark', x, y, .42, { c: [1, .86, .95], add: 1, alpha: .7 * al, a: T * 3 + o.id });
      if (Math.random() < dt * 16) this.bit(Math.random() < .3 ? 'spark' : 'dot', o.x + rand(-.3, .3), o.y - .36 + rand(-.3, .3), { c: Math.random() < .5 ? [1, .86, .95] : [1, .45, .75], vx: rand(-.3, .3), vy: -rand(.1, .6), size: rand(.05, .11), end: 0, life: rand(.4, .8), add: 1 });
    }
    for (const id of paths.keys()) if (!live.has(id)) paths.delete(id);
    const W = this.wheel_; if (W) { W.t += dt; if (W.back) W.back += dt; if (W.t > 1.5) this.wheel_ = null; else { const e = x => 1 - (1 - x) * (1 - x), r = W.back ? W.r * (1 - .82 * e(Math.min(1, W.back / .42))) : W.r * e(Math.min(1, W.t / .55)), al = W.back ? 1 - Math.max(0, W.back - .3) / .2 : 1; if (al > 0) { this.moonring(run.x, run.y, .2, r, .55 * al, T * 5, 6, .8, .022); this.moonring(run.x, run.y, .2, r * .74, .34 * al, -T * 7, 4, .8, .022); } } }
  };
  /* the rings that keep guard round the hero */
  V.halo = function (z) {
    const q = Math.min(1, z.t * 4, (z.life - z.t) * 3); if (q <= 0) return;
    for (let i = 0; i < z.n; i++) { const a = z.t * 4.2 + i * TAU / z.n; for (let j = 3; j >= 1; j--) { const b = a - j * .2; this.pic('glow', this.X(z.x + Math.cos(b) * z.R), this.Y(z.y + Math.sin(b) * z.R * .85) - this.s * .4, .5 - j * .08, { c: [1, .45, .75], add: 1, alpha: (.34 - j * .08) * q }); } this.moonring(z.x + Math.cos(a) * z.R, z.y + Math.sin(a) * z.R * .85, .4, .55 * q, .9 * q, z.t * 11 + i); }
  };
  /* the Moon Gate: a dim heart that winds inward, two halos of runes turning against each other, and light drawn into it */
  V.gate = function (z) {
    const q = Math.min(1, z.t * 3.6, (z.life - z.t) * 3); if (q <= 0) return; const T = this.time, C_ = LE.FXC[HUE.chakram], r = z.r * (.6 + .4 * q);
    this.glow.now(this, { kind: 3, x: z.x, y: z.y, r: r * .7, c: C_, q: .5, sq: .72, seed: 3, al: .7 * q, A: [3, 0, 0, 0] });
    this.glow.now(this, { kind: 6, x: z.x, y: z.y, r: r * 1.2, c: C_, q: .3, sq: .72, seed: 1, al: .72 * q, A: [T * 2.2, 5, .016, 1] });
    this.glow.now(this, { kind: 6, x: z.x, y: z.y, r: r * .8, c: C_, q: .3, sq: .72, seed: 2, al: .55 * q, A: [-T * 3.4, 3, .022, .6] });
    if (Math.random() < .5) { const a = rand(0, TAU); this.bit(Math.random() < .25 ? 'spark' : 'dot', z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * .72, { c: [1, .7, .9], vx: -Math.cos(a) * r * 1.7 - Math.sin(a), vy: -Math.sin(a) * r * 1.2 + Math.cos(a) - .3, size: rand(.06, .12), end: 0, life: .55, add: 1 }); }
  };
  /* the mark of claws across a foe: three cuts side by side */
  V.rake = function (x, y, a, size) { const n = a + Math.PI / 2; for (let i = -1; i <= 1; i++) this.slice(x + Math.cos(n) * i * .26 * size, y - .35 + Math.sin(n) * i * .26 * size, size * (i ? .8 : 1), a, HUE.tonfa, .34, { curve: .12, wait: (i + 1) * .025 }); this.motes(x, y - .3, 3, .4, C.tonfa); };
  /* a circle in two halves, one of ember and one of frost, each chasing the other */
  V.twoMoons = function (x, y, R, a, life) { for (const [o, hue] of [[0, 'ember'], [Math.PI, 'frost']]) this.crescent(x, y, R, a + o, 3.05, 1, hue, life, { width: .15, tail: .75 }); };
  /* the vortex: the two halves wind round and round, closing a little, with sparks of both drawn inward */
  V.vortexStep = function (run) {
    const W = this.vortex_; if (!W) return; if (run.H.art !== 'mirrors' || W.t > 1.7) { this.vortex_ = null; return; } const dt = this.dt_ || 1 / 60; W.t += dt;
    if (W.t >= W.next) { W.next += .11; const a = W.t * 7.5, R = W.r * (1 - .18 * W.t / 1.7); this.twoMoons(run.x, run.y, R, a, .34); this.twoMoons(run.x, run.y, R * .6, -a * 1.2, .3); }
    if (Math.random() < dt * 40) { const a = rand(0, TAU), r = W.r * rand(.7, 1.15); this.bit('dot', run.x + Math.cos(a) * r, run.y - .2 + Math.sin(a) * r * .8, { c: Math.random() < .5 ? [1, .62, .25] : [.55, .85, 1], vx: -Math.cos(a) * r * 1.6 - Math.sin(a) * 2, vy: -Math.sin(a) * r * 1.3 + Math.cos(a) * 1.6, size: rand(.08, .15), end: 0, life: .5, add: 1 }); }
  };
  /* night coming off the blade: slow violet smoke that rises and curls, with a star or two in it */
  V.wisps = function (x, y, n, r) { if (this.calm) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = rand(0, TAU), d = r * Math.sqrt(rand(0, 1)), star = i % 5 === 0; this.bit(star ? 'spark' : 'glow', x + Math.cos(a) * d, y - .3 + Math.sin(a) * d * .75, { c: star ? [.9, .82, 1] : i % 2 ? [.55, .25, .95] : [.3, .12, .7], vx: -Math.sin(a) * .5, vy: -rand(.3, .9), drag: .8, size: star ? rand(.16, .28) : rand(.45, .9), end: star ? 0 : 1.4, life: rand(.45, .9), alpha: star ? 1 : .34, add: star ? 1 : .6 }); } };
  /* a throwing star in the air: four curved blades of dusk wheeling round a cold spark, with a little smoke behind */
  V.stars = function (run) {
    if (run.H.art !== 'runes') return; const T = this.time, s = this.s, dt = this.dt_ || 1 / 60;
    for (const o of run.shots) { if (o.art !== 'runes') continue; const x = this.X(o.x), y = this.Y(o.y) - .36 * s, al = Math.min(1, o.t * 16, (o.life - o.t) * 6), spin = T * 17 + (o.i || 0);
      for (let k = 4; k >= 1; k--) this.pic('glow', x - Math.cos(o.a) * k * .27 * s, y - Math.sin(o.a) * k * .22 * s, .8 - k * .12, { c: [.45, .25, .95], add: 1, alpha: (.42 - k * .08) * al });
      this.glow.now(this, { kind: 7, x: o.x, y: o.y, h: .36, r: .5, c: LE.FXC.void, q: .3, sq: .86, seed: 1, al: al, A: [spin, 0, 0, 0] });
      if (Math.random() < dt * 9) this.bit('dot', o.x, o.y - .36, { c: [.68, .55, 1], vx: rand(-.3, .3), vy: -rand(.1, .5), size: rand(.05, .1), end: 0, life: rand(.3, .55), add: 1 }); }
  };
  /* what the gauntlets throw: a ball of flame with its tongues behind it, or a solid shard of frost that wheels */
  V.gems = function (run) {
    if (run.H.art !== 'book') return; const s = this.s, T = this.time, dt = this.dt_ || 1 / 60;
    for (const o of run.shots) { if (o.art !== 'book') continue; const x = this.X(o.x), y = this.Y(o.y) - .42 * s, al = Math.min(1, o.t * 14), fire = o.el === 'fire', a = Math.atan2(o.vy || Math.sin(o.a), o.vx || Math.cos(o.a));
      for (let k = 4; k >= 1; k--) this.pic('glow', x - Math.cos(o.a) * k * .22 * s, y - Math.sin(o.a) * k * .18 * s, .85 - k * .13, { c: fire ? [1, .34 + .05 * (4 - k), .08] : [.3, .66, 1], add: 1, alpha: (.46 - k * .09) * al });
      if (fire) this.fireTail(x, y, Math.cos(o.a), Math.sin(o.a), this.s * Math.min(1.5, o.t * 9), this.s * .42, o.id || 1, al);
      if (fire) { this.pic('glow', x, y, 1.05, { c: [1, .45, .1], add: 1, alpha: .6 * al }); this.pic('glow', x, y, .5, { c: [1, .82, .4], add: 1, alpha: .85 * al }); }
      else { this.pic('glow', x, y, .95, { c: [.35, .7, 1], add: 1, alpha: .45 * al }); this.glow.now(this, { kind: 7, x: o.x, y: o.y, h: .42, r: .42, c: LE.FXC.frost, q: .3, sq: .9, seed: 2, al: al, A: [T * 9, 0, 0, 0] }); }
      if (Math.random() < dt * 22) this.bit('dot', o.x + rand(-.15, .15), o.y - .42 + rand(-.15, .15), { c: fire ? [1, rand(.4, .75), .15] : [.72, .9, 1], vx: rand(-.4, .4), vy: -rand(.2, .9) * (fire ? 1 : .3), size: rand(.06, .13), end: 0, life: rand(.25, .5), add: 1 }); }
  };
  /* the spirits in flight, and the risen: a fallen foe's own shape, pale and green, afloat on a little mist */
  V.spirits = function (run) {
    if (run.H.art !== 'soul') return; const s = this.s, T = this.time, dt = this.dt_ || 1 / 60;
    for (const o of run.shots) if (o.art === 'soul') this.soul(this.X(o.x), this.Y(o.y) - .36 * s, .6, o.a, o.id, 1);
    const l = run.zones.filter(z => z.k === 'ghost').sort((a, b) => a.y - b.y);
    for (const z of l) { const in_ = Math.min(1, z.t * 3), al = in_ * Math.min(1, (z.life - z.t) * 2.5), lunge = z.hit !== undefined ? Math.max(0, 1 - (z.t - z.hit) / .22) : 0, x = this.X(z.x) + Math.cos(z.face) * lunge * .25 * s, y = this.Y(z.y) + Math.sin(z.face) * lunge * .18 * s, up = (.16 + .07 * Math.sin(T * 3.4 + z.id) - (1 - in_) * .5) * s, type = z.type;
      this.pic('glow', x, y, 1.15, { c: [.2, 1, .6], add: 1, alpha: .34 * al, sy: .55 }); this.pic('glow', x, y - up - .4 * s, 1.25, { c: [.25, .9, .7], add: 1, alpha: .24 * al });
      this.pic('halo', x, y, .42, { c: [.45, 1, .75], add: 1, alpha: .6 * al, sy: .6 }); this.cast(type, z.face, Math.floor(T * 9 + z.id), x, y - up, .9, { c: [.55, 1, .82], white: .7, alpha: .82 * al, add: .3 });
      if (Math.random() < dt * 7) this.bit('dot', z.x + rand(-.25, .25), z.y - rand(0, .5), { c: [.55, 1, .8], vy: -rand(.3, .8), size: rand(.04, .09), end: 0, life: rand(.4, .7), add: 1 }); }
  };
  /* thorn vines: thick green stems that curl up out of the ground, red-tipped thorns along them; and the flowers */
  V.thorns = function (run) {
    if (run.H.art !== 'venombow') return; const s = this.s, T = this.time;
    for (const z of [...run.zones].sort((p, q) => (p.k === 'bloom') - (q.k === 'bloom'))) {
      if (z.k === 'vine' && z.t > 0) { const grow = 1 - (1 - Math.min(1, z.t / .2)) ** 2, al = Math.min(1, z.t * 9, (z.life - z.t) * 3.5), x = this.X(z.x), y = this.Y(z.y), R = z.r * s;
        this.pic('glow', x, y, z.r * 1.7, { c: [.25, .9, .3], add: 1, alpha: .28 * al, sy: .55 });
        for (let v = 0; v < 3; v++) { const a = z.seed * 2.4 + v * TAU / 3, side = Math.cos(a) < 0 ? -1 : 1, H = R * (.75 - v * .13), cr = R * (.34 - v * .04), n = 18, bx = x + Math.cos(a) * R * .34, by = y + Math.sin(a) * R * .2;
          /* up out of the ground, then round into a coil, tighter toward its tip */
          const P = u => { const sway = Math.sin(T * 5 + z.seed + v) * R * .03 * u; if (u < .42) { const k = u / .42; return [bx - side * R * .12 * Math.sin(k * Math.PI) + sway, by - H * k]; } const k = (u - .42) / .58, th = k * 5.1, r = cr * (1 - .62 * k); return [bx + side * (cr - Math.cos(th) * r) + sway, by - H - Math.sin(th) * r]; };
          let p = P(0); for (let i = 1; i <= n; i++) { const u = i / n, q = P(u * grow), ang = Math.atan2(q[1] - p[1], q[0] - p[0]), l = Math.hypot(q[0] - p[0], q[1] - p[1]) * 1.7 + 2, w = s * (.14 - .1 * u), mx = (p[0] + q[0]) / 2 - Math.cos(ang) * l / 2, my = (p[1] + q[1]) / 2 - Math.sin(ang) * l / 2;
            if (i % 2 === 0 && i < n) for (const t_ of [ang + 1.15, ang - 1.15].slice(i % 4 ? 0 : 1, i % 4 ? 1 : 2)) { this.strip(q[0], q[1], t_, w * 1.25, w * .75, [.4, .3, .1], al, 0); this.strip(q[0] + Math.cos(t_) * w, q[1] + Math.sin(t_) * w, t_, w * .8, w * .34, [.9, .3, .2], al, .25); }
            this.strip(mx, my, ang, l, w * 1.45, [.04, .11, .05], .85 * al, 0); this.strip(mx, my, ang, l, w, [.14 + .08 * u, .36 + .14 * u, .13], .96 * al, 0); this.strip(mx, my - w * .2, ang, l, w * .28, [.55, .8, .35], .42 * al, .4);
            if (i === 6) this.pic('petal', q[0] + side * w, q[1] - w * .4, 1.6, { c: [.3, .62, .22], a: ang + side * 1.9, alpha: al, add: .1 });
            p = q; } } }
      else if (z.k === 'bloom') { const open = 1 - (1 - Math.min(1, z.t / .35)) ** 3, al = Math.min(1, z.t * 6, (z.life - z.t) * 3), x = this.X(z.x), y = this.Y(z.y) - .3 * s, k = 1 + .05 * Math.sin(T * 5 + z.seed);
        this.pic('glow', x, y + .3 * s, 1.3, { c: [.3, .9, .35], add: 1, alpha: .35 * al, sy: .55 }); this.pic('glow', x, y, 1.1, { c: [1, .4, .65], add: 1, alpha: .34 * al });
        const R = s * .2 * open * k;
        for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + z.seed + .6; this.pic('disc', x + Math.cos(a) * R * 1.35, y + .1 * s + Math.sin(a) * R * .9, .09 * open, { c: [.22, .55, .2], alpha: .9 * al, add: 0 }); }
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + z.seed + T * .5, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R * .72; this.pic('disc', px, py, .13 * open, { c: [.6, .12, .3], alpha: al, add: 0 }); this.pic('disc', px, py, .1 * open, { c: [1, .5, .7], alpha: al, add: .15 }); }
        this.pic('disc', x, y, .08 * open, { c: [1, .84, .35], alpha: al, add: .35 }); this.pic('glow', x, y, .5, { c: [1, .9, .5], add: 1, alpha: .6 * al }); }
    }
    for (const o of run.shots) { if (o.art !== 'venombow') continue; const x = this.X(o.x), y = this.Y(o.y) - .32 * s; this.pic('glow', x, y, .62, { c: [1, .35, .6], add: 1, alpha: .55 }); this.pic('petal', x, y, 2, { c: [1, .55, .72], a: o.a + Math.sin(T * 9 + o.id) * .6, add: .25 }); this.pic('glow', x - Math.cos(o.a) * .25 * s, y - Math.sin(o.a) * .2 * s, .4, { c: [.6, 1, .5], add: 1, alpha: .4 }); }
  };
  /* a breath of frost behind every frost arrow: a soft cold light and a few flakes */
  V.rime = function (run) {
    if (run.H.art !== 'icebow') return; const s = this.s, dt = this.dt_ || 1 / 60;
    for (const o of run.shots) { if (o.art !== 'icebow' || o.k !== 'arrow') continue; const x = this.X(o.x), y = this.Y(o.y) - .32 * s;
      for (let k = 1; k <= 3; k++) this.pic('glow', x - Math.cos(o.a) * k * .24 * s, y - Math.sin(o.a) * k * .2 * s, .75 - k * .14, { c: [.4, .72, 1], add: 1, alpha: (.3 - k * .06) * Math.min(1, o.t * 12) });
      if (Math.random() < dt * 14) this.bit('flake', o.x + rand(-.2, .2), o.y - .32 + rand(-.2, .2), { c: [.82, .94, 1], size: rand(.09, .17), end: 0, life: rand(.3, .6), add: .8, spin: 4, vy: rand(-.1, .3) }); }
  };
  /* the whip itself: from the hand out to the tip it bends back, the far end coming round late; thorns along it */
  V.eden = function (run) {
    if (run.H.art !== 'venombow') return; const s = this.s, T = this.time;
    for (const z of run.zones) { if (z.k !== 'eden') continue;
      const q = Math.min(1, z.t / z.d), head = z.a0 + z.way * TAU * 1.05 * (q * q * (3 - 2 * q)), al = Math.min(1, z.t * 14, (z.life - z.t) * 7), x = this.X(run.x), y = this.Y(run.y), R = z.R * s, n = 22;
      const P = u => { const ang = head - z.way * 1.7 * u * u * (1 - .45 * q), r = .3 * s + (R - .3 * s) * u * (.55 + .45 * Math.min(1, z.t / .12)) + Math.sin(u * 11 - T * 26) * s * .09 * u; return [x + Math.cos(ang) * r, y + Math.sin(ang) * r * .8 - s * (.6 - .25 * u)]; };
      let p = P(0); for (let i = 1; i <= n; i++) { const u = i / n, c = P(u), ang = Math.atan2(c[1] - p[1], c[0] - p[0]), l = Math.hypot(c[0] - p[0], c[1] - p[1]) * 1.6 + 2, w = s * (.17 - .1 * u), mx = (p[0] + c[0]) / 2 - Math.cos(ang) * l / 2, my = (p[1] + c[1]) / 2 - Math.sin(ang) * l / 2;
        if (i % 2 === 0 && i < n) { const t_ = ang + (i % 4 ? 1.2 : -1.2); this.strip(c[0], c[1], t_, w * 1.3, w * .75, [.45, .32, .1], al, 0); this.strip(c[0] + Math.cos(t_) * w, c[1] + Math.sin(t_) * w, t_, w * .8, w * .34, [.95, .34, .22], al, .3); }
        this.strip(mx, my, ang, l, w * 1.5, [.04, .12, .05], .85 * al, 0); this.strip(mx, my, ang, l, w, [.17 + .1 * u, .44 + .18 * u, .15], .96 * al, 0); this.strip(mx, my - w * .2, ang, l, w * .3, [.66, .92, .42], .5 * al, .5);
        if (i % 7 === 4) this.pic('disc', c[0], c[1], .07, { c: [1, .52, .7], alpha: al, add: .25 });
        p = c; }
      this.pic('glow', p[0], p[1], .55, { c: [.7, 1, .45], add: 1, alpha: .7 * al }); this.pic('petal', p[0], p[1], 2.2, { c: [1, .45, .62], a: head, alpha: al, add: .25 }); }
  };
  /* pools of sand: a low amber light, two slow broken rims, grains circling inwards and a thin fall of sand in the middle; the great dial while time stands */
  V.sands = function (run) {
    if (run.H.art !== 'hourglass') return; const s = this.s, T = this.time, G = [1, .8, .42];
    const arc = (x, y, R, from, span, w, col, al, add) => { const n = Math.ceil(span * R / (s * .22)) + 1; for (let i = 0; i < n; i++) { const a = from + span * i / n, b = from + span * (i + 1) / n, ax = x + Math.cos(a) * R, ay = y + Math.sin(a) * R * .8, bx = x + Math.cos(b) * R, by = y + Math.sin(b) * R * .8; this.strip(ax, ay, Math.atan2(by - ay, bx - ax), Math.hypot(bx - ax, by - ay) * 1.25 + 1, w * (.45 + .55 * Math.sin(Math.PI * (i + .5) / n)), col, al, add); } };
    for (const z of run.zones) {
      if (z.k === 'sand') { const x = this.X(z.x), y = this.Y(z.y), q = z.t / z.life, al = Math.min(1, z.t * 6, (z.life - z.t) * 6 + .3), R = z.r * s * Math.min(1, .4 + z.t * 3.5), turn = T * 1.3 + z.seed;
        for (let j = 0; j < 2; j++) { arc(x, y, R, turn + j * Math.PI, 2.2, s * .1, [.95, .72, .32], .75 * al, .35); arc(x, y, R * .66, -turn * 1.4 + j * Math.PI, 1.5, s * .07, [1, .88, .56], .55 * al, .5); }
        for (let i = 0; i < 16; i++) { const u = (i / 16 + T * .35) % 1, a = i * 2.4 + z.seed + u * 2.6, d = R * (1 - u * .5); this.pic('glow', x + Math.cos(a) * d, y + Math.sin(a) * d * .8, .17 + .1 * (i % 3) / 2, { c: G, add: .2, alpha: .6 * al * Math.min(1, u * 5) * (1 - u) }); }
        }
      else if (z.k === 'clock') { const x = this.X(z.x), y = this.Y(z.y), al = Math.min(1, z.t * 4, (z.life - z.t) * 3), R = z.r * s * .82, e = 1 - (1 - Math.min(1, z.t / 2.2)) ** 3;
        this.pic('glow', x, y, z.r * 2.2, { c: [.62, .5, 1], add: 1, alpha: .14 * al });
        arc(x, y, R, 0, TAU * Math.min(1, z.t * 2.5), s * .09, [.95, .78, .42], .7 * al, .35);
        for (let i = 0; i < 12; i++) { if (i / 12 > z.t * 2.5) break; const a = i * TAU / 12 - Math.PI / 2; this.strip(x + Math.cos(a) * R * .84, y + Math.sin(a) * R * .84 * .8, Math.atan2(Math.sin(a) * .8, Math.cos(a)), R * .1, s * (i % 3 ? .1 : .18), [1, .86, .55], .75 * al, .45); }
        for (const [len, turns, w] of [[.68, 2, .14], [.45, -.5, .2]]) { const a = -Math.PI / 2 + TAU * turns * e; this.strip(x, y, Math.atan2(Math.sin(a) * .8, Math.cos(a)), R * len, s * w, [1, .9, .66], .55 * al, .5); } }
    }
  };
  /* a tarot card: a gold edge, a deep face and its sign; flip: how wide it shows as it turns. x, y: its middle, up: which way its top points */
  V.card_ = function (x, y, h, up, flip, suit, al) {
    const w = h * .64 * flip, ux = Math.cos(up), uy = Math.sin(up), at = d => [x + ux * d, y + uy * d];
    const bar = (len, wide, c, a_, add) => { const p = at(-len / 2); this.strip(p[0], p[1], up, len, wide, c, a_, add || 0); };
    const col = [[1, .72, .25], [.55, .8, 1], [.86, .7, 1]][suit];
    this.pic('glow', x, y, h / this.s * 1.7, { c: col, add: 1, alpha: .3 * al });
    bar(h * 1.06, w * 1.12, [.08, .04, .16], al); bar(h, w, [.96, .76, .34], al, .15); bar(h * .84, w * .76, [[.42, .16, .08], [.07, .14, .38], [.2, .07, .34]][suit], al);
    const sc = h / this.s;
    if (flip < .35) return;
    if (suit === 0) { for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + this.time; this.strip(x + Math.cos(a) * h * .13, y + Math.sin(a) * h * .13, a, h * .13, h * .06, [1, .85, .4], al, .4); } this.pic('disc', x, y, sc * .1, { c: [1, .9, .5], alpha: al, add: .3 }); }
    else if (suit === 1) { this.pic('disc', x, y, sc * .11, { c: [.8, .92, 1], alpha: al, add: .2 }); this.pic('disc', x + h * .09, y - h * .05, sc * .095, { c: [.07, .14, .38], alpha: al }); }
    else { for (let i = 0; i < 4; i++) { const a = i * TAU / 4 - Math.PI / 2; this.strip(x, y, a, h * (i % 2 ? .18 : .27), h * .075, [1, .95, .8], al, .5); } this.pic('glow', x, y, sc * .4, { c: [1, .9, 1], add: 1, alpha: .7 * al }); }
  };
  V.tarot = function (run) {
    if (run.H.art !== 'tarot') return; const s = this.s, T = this.time, dt = this.dt_ || 1 / 60;
    for (const o of run.shots) { if (o.art !== 'tarot') continue; const x = this.X(o.x), y = this.Y(o.y) - .42 * s, al = Math.min(1, o.t * 14, (o.life - o.t) * 7), col = [[1, .66, .25], [.5, .76, 1], [.8, .62, 1]][o.suit];
      for (let k = 1; k <= 3; k++) this.pic('glow', x - Math.cos(o.a) * k * .26 * s, y - Math.sin(o.a) * k * .26 * s, .7 - k * .13, { c: col, add: 1, alpha: (.34 - k * .07) * al });
      this.card_(x, y, s * .86, -Math.PI / 2 + Math.cos(o.a) * .45, .55 + .45 * Math.abs(Math.cos(o.t * 9 + o.i)), o.suit, al);
      if (Math.random() < dt * 10) this.motes(o.x, o.y - .4, 1, .15, col, { up: .3 }); }
  };
  /* a slim staff of red and gold; golden waves; the wheel it makes when it spins */
  V.rodline = function (x0, y0, x1, y1, w, al) {
    const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), ux = Math.cos(a), uy = Math.sin(a), seg = (d, l, wide, c, al_) => this.strip(x0 + ux * d, y0 + uy * d, a, l, wide, c, al_, 0);
    const cap = Math.min(L * .16, w * 3.2);
    seg(0, L, w * 1.35, [.1, .02, .02], .6 * al); seg(0, L, w, [.7, .18, .1], al);
    for (const d of [0, L - cap]) { seg(d, cap, w * 1.15, [.96, .74, .3], al); seg(d + cap * .2, cap * .6, w * .4, [1, .93, .66], al); }
  };
  V.celestial = function (run) {
    if (run.H.art !== 'celestial') return; const s = this.s, T = this.time, x = this.X(run.x), y = this.Y(run.y) - .55 * s;
    const bow = (cx, cy, dir, R, span, w, c, al) => { const n = 10; for (let i = 0; i < n; i++) { const u = (i + .5) / n, a = dir - span / 2 + span * i / n, b = dir - span / 2 + span * (i + 1.25) / n, ax = cx + Math.cos(a) * R, ay = cy + Math.sin(a) * R * .85, bx = cx + Math.cos(b) * R, by = cy + Math.sin(b) * R * .85; this.strip(ax, ay, Math.atan2(by - ay, bx - ax), Math.hypot(bx - ax, by - ay) + 1, w * Math.sin(Math.PI * u), c, al, .35); } };
    for (const o of run.shots) { if (o.art !== 'celestial') continue; const al = Math.min(1, o.t * 12, (o.life - o.t) * 5), ux = Math.cos(o.a), uy = Math.sin(o.a) * .85, R = o.r * s * 1.15, px = this.X(o.x), py = this.Y(o.y) - .4 * s;
      for (let k = 0; k < 3; k++) bow(px - ux * (R + k * s * .26), py - uy * (R + k * s * .26), o.a, R, 2.1 - k * .3, s * (.19 - k * .05), k ? [.95, .6, .22] : [1, .88, .52], al * (.8 - k * .27)); }
    for (const z of run.zones) {
      if (z.k === 'pole' && z.kind === 'thrust') { const q = Math.min(1, z.t / z.d), e = 1 - (1 - q) * (1 - q), al = Math.min(.9, (z.life - z.t) * 5), ux = Math.cos(z.a), uy = Math.sin(z.a) * .8, far = (.7 + (z.R - .7) * e) * s, near = Math.max(.6 * s, far - 2.3 * s);
        this.rodline(x + ux * near, y + uy * near, x + ux * far, y + uy * far, s * .1, al); }
      else if (z.k === 'wheel') { const al = Math.min(1, z.t * 6, (z.life - z.t) * 4), R = z.r * s * .92, turn = T * 9;
        for (let i = 0; i < 2; i++) { const g = turn + i * Math.PI, c = Math.cos(g), d = Math.sin(g) * .8; this.rodline(x + c * R * .42, y + d * R * .42, x + c * R, y + d * R, s * .1, al); bow(x, y, g - .75, R * .9, 1.3, s * .17, [1, .72, .3], .5 * al); } }
    }
  };
  /* riftfang: brush strokes of ink, tears in the air, fangs that clap shut; all of them ribbons, dark in the middle with a violet edge */
  V.riftfang = function (run) {
    if (run.H.art !== 'riftfang') return; const s = this.s, T = this.time, VIO = [.62, .34, 1], PALE_ = [.88, .76, 1], INK = [.05, .01, .1];
    for (const z of run.zones) {
      if (z.k === 'ink') { const q = Math.min(1, z.t / z.d), e = 1 - (1 - q) * (1 - q), dry = Math.max(0, (z.t - z.d) / (z.life - z.d)), x = this.X(z.x), y = this.Y(z.y) - .4 * s, from = z.a - z.way * z.span / 2, R = z.R * s;
        const curve = (k, wob) => u => { const g = dry * .7, v = g + (1 - g) * u * e, ang = from + z.way * z.span * v, r = R * (k + .1 * Math.sin(v * Math.PI) + wob * Math.sin(v * 9 + z.seed)); return [x + Math.cos(ang) * r, y + Math.sin(ang) * r * .82]; };
        const press = u => Math.min(1, u * 3.2) * (1 - .75 * Math.pow(u, 5)), al = u => (1 - dry) * Math.min(1, u * 2.4);
        this.ribbon(26, curve(.76, 0), u => s * 1.05 * press(u), VIO, u => .5 * al(u), .5, 1);
        this.ribbon(26, curve(.78, 0), u => s * .4 * press(u), INK, u => .62 * al(u), 0, 1);
        this.ribbon(26, curve(.9, .012), u => s * .11 * press(u), PALE_, u => .85 * al(u), .4, 0);
        for (const [k, w] of [[.66, .07], [.59, .035]]) this.ribbon(22, curve(k, .022), u => s * w * press(u), INK, u => .8 * al(u) * (u > .25 ? 1 : u * 4), 0, 0); }   /* loose bristles */
      else if (z.k === 'gash') { if (z.t < z.born) continue; const open = Math.min(1, (z.t - z.born) / .16), shut = z.fell ? (z.t - z.wait) / (z.life - z.wait) : 0, x = this.X(z.x), y = this.Y(z.y) - .45 * s, c = Math.cos(z.a), d = Math.sin(z.a) * .82, L = z.len * s * (.5 + .5 * open) * (1 + shut * .5);
        const at = u => [x + c * L * (u - .5), y + d * L * (u - .5)], lens = w => u => s * w * Math.pow(Math.sin(Math.PI * u), 1.3) * open * (1 - shut), al = 1 - shut * shut;
        this.ribbon(16, at, lens(1.05), VIO, () => .55 * al, .55, 1); this.ribbon(16, at, lens(.48), PALE_, () => .8 * al, .35, 0); this.ribbon(16, at, lens(.34), INK, () => .75 * al, 0, 0);
        if (z.fell) this.ribbon(12, u => [x + c * L * 1.25 * (u - .5), y + d * L * 1.25 * (u - .5)], u => s * .09 * Math.sin(Math.PI * u), PALE_, () => .9 * (1 - shut), .5, 0);
        else for (let i = 0; i < 3; i++) { const u = (i / 3 + T * .9) % 1, p = at(u); this.pic('glow', p[0] + Math.sin(T * 7 + i) * s * .1, p[1] - s * .12, .16, { c: PALE_, add: .8, alpha: .5 * open }); } }
      else if (z.k === 'bite') { const q = Math.min(1, z.t / z.wait), shut = z.fell ? (z.t - z.wait) / (z.life - z.wait) : 0, al = Math.min(1, z.t * 9) * (1 - shut * shut), x = this.X(z.x), y = this.Y(z.y) - .4 * s, c = Math.cos(z.a), d = Math.sin(z.a), G = z.g * s;
        const gape = (1 - q * q * q) * 1.25 + .06 - (z.fell ? 0 : 0);   /* wide at first, then faster and faster together */
        for (const k of [-1, 1]) { const P = (along, across) => [x + c * along * G - d * across * G * k, y + (d * along * G + c * across * G * k) * .82];
          const jaw = u => P((u - .5) * 2.3, gape + .6 * (1 - (2 * u - 1) ** 2)), w = m => u => s * m * z.g * Math.pow(Math.sin(Math.PI * u), .8);
          this.ribbon(18, jaw, w(.62), VIO, () => .38 * al, .55, 1); this.ribbon(18, jaw, w(.3), INK, () => .34 * al, 0, 1); this.ribbon(18, u => { const p = P((u - .5) * 2.3, gape + .72 * (1 - (2 * u - 1) ** 2)); return p; }, w(.09), PALE_, () => .55 * al, .45, 1);
          for (const [at_, len] of [[-.55, .42], [0, .6], [.55, .42]]) { const root = gape + .6 * (1 - (at_ / 1.15) ** 2); this.ribbon(8, u => P(at_ * (1 - .25 * u), root - len * u), u => s * .2 * z.g * (1 - u), PALE_, u => .55 * al * (1 - u * .35), .4, 1); } }
        if (z.fell) this.ribbon(12, u => [x + c * (u - .5) * 2.8 * G, y + d * (u - .5) * 2.8 * G * .82], u => s * .12 * Math.sin(Math.PI * u), PALE_, () => .45 * (1 - shut), .55, 1); }
      else if (z.k === 'coil') { const q = Math.min(1, z.t / 1), x = this.X(z.x), y = this.Y(z.y) - .4 * s, al = Math.min(1, (z.life - z.t) * 3);
        for (let arm = 0; arm < 3; arm++) { const at = u => { const v = u * q, ang = arm * TAU / 3 + v * 5.2 + T * .8, r = z.R * s * v; return [x + Math.cos(ang) * r, y + Math.sin(ang) * r * .82]; }, w = u => s * .7 * Math.sin(Math.PI * Math.min(1, .08 + u * .92));
          this.ribbon(34, at, u => w(u) * 1.8, VIO, () => .35 * al, .5, 1); this.ribbon(34, at, w, INK, () => .5 * al, 0, 1); this.ribbon(34, at, u => w(u) * .16, PALE_, () => .7 * al, .4, 0); } }
    }
  };
  /* a circle of runes opens under the hero's feet with the great skill of riftfang and of the naginata, and only then (after the player's picture): flat on the ground, soft, no beam and no light in the middle */
  const tallied = V.tally;
  V.tally = function (run, c) {
    let shown = 0; for (const z of run.zones) if (z.k === 'coil') shown = Math.max(shown, Math.min(1, z.t * 4, (z.life - z.t) * 3));
    if (shown > 0 && (run.H.art === 'riftfang' || run.H.art === 'naginata')) {
      const jade = run.H.art === 'naginata', s = this.s, x = this.X(run.x), y = this.Y(run.y), T = this.time, SQ = .66, BLUE = jade ? [.34, .86, .6] : [.55, .72, 1], PALE_ = jade ? [.76, 1, .86] : [.84, .9, 1];
      const at = (a, r) => [x + Math.cos(a) * r * s, y + Math.sin(a) * r * s * SQ];
      const ring = (r, w, col, al) => this.ribbon(48, u => at(u * TAU, r), () => w * s, col, () => al * shown, .55, 0);
      const line = (p, q, w, al) => this.ribbon(1, u => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u], () => w * s, PALE_, () => al * shown, .55, 0);
      ring(1.72, .06, BLUE, .5); ring(1.62, .025, PALE_, .34); ring(1.2, .045, BLUE, .46); ring(.98, .02, PALE_, .28);
      const G = [[[0, 0, 0, 1], [0, 0, 1, .4]], [[0, 0, 1, 1], [1, 0, 0, 1]], [[.5, 0, .5, 1], [0, .35, 1, .35]], [[0, 1, .5, 0], [.5, 0, 1, 1], [.2, .6, .8, .6]], [[0, 0, 0, 1], [0, .5, 1, 0], [0, .5, 1, 1]], [[0, 0, 1, 0], [1, 0, 0, 1], [0, 1, 1, 1]]];
      for (let i = 0; i < 18; i++) { const a = i * TAU / 18 + T * .22; for (const [u0, v0, u1, v1] of G[(i * 5) % G.length]) line(at(a + (u0 - .5) * .15, 1.53 - v0 * .24), at(a + (u1 - .5) * .15, 1.53 - v1 * .24), .045, .6); }
      for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + k * Math.PI / 3 - T * .16; line(at(a, .98), at(a + TAU / 3, .98), .025, .3); }
      for (let i = 0; i < 6; i++) { const p = at(i * TAU / 6 - T * .16, 1.09); this.pic('glow', p[0], p[1], .2, { c: PALE_, add: .8, alpha: .5 * shown }); }
    }
    return tallied.call(this, run, c);
  };
  /* the night lives: fireflies wander over the ground, and now and then a leaf sails past. Fixed to the land, so they slide by as the hero walks; small and dim, and none of it when effects are calm */
  V.night_life = function (run) {
    if (this.calm) return; const s = this.s, T = this.time, W = 14, H = 22, wrap = (v, m) => ((v % m) + m) % m;
    for (let i = 0; i < 16; i++) { const x = run.x - W / 2 + wrap(i * 5.17 + Math.sin(T * .23 + i) * 1.3 - run.x, W), y = run.y - H / 2 + wrap(i * 8.63 + Math.cos(T * .19 + i * 2) * 1.1 - T * .12 - run.y, H), k = .5 + .5 * Math.sin(T * (.7 + (i % 5) * .13) + i * 2.6), c = i % 3 ? [.72, 1, .55] : [.6, .82, 1];
      this.pic('glow', this.X(x), this.Y(y), .46, { c, add: 1, alpha: .5 * k * k }); this.pic('glow', this.X(x), this.Y(y), .13, { c: [1, 1, .86], add: .8, alpha: .8 * k }); }
    for (let i = 0; i < 5; i++) { const u = wrap(T * (.05 + i * .006) + i * .37, 1), x = run.x - W / 2 + wrap(i * 3.9 + u * 6 - run.x, W), y = run.y - H / 2 + wrap(i * 7.1 + u * 4 + Math.sin(u * 14 + i) * .5 - run.y, H);
      this.pic('petal', this.X(x), this.Y(y), .55, { c: [[.62, .5, 1], [1, .6, .8], [.5, .85, .75]][i % 3], a: T * .7 + i + Math.sin(u * 20), alpha: .5 * Math.min(1, u * 6, (1 - u) * 6) }); }
  };
  /* the jade naginata: curved trails of wind, blades of wind, a ring of leaves, and the dragon */
  V.naginata = function (run) {
    if (run.H.art !== 'naginata') return; const s = this.s, T = this.time, JADE = [.24, .82, .52], PALE_ = [.82, 1, .9], DEEP = [.03, .28, .2];
    const bend = (cx, cy, from, way, span, R, sq) => u => { const g = from + way * span * u; return [cx + Math.cos(g) * R, cy + Math.sin(g) * R * sq]; };
    for (const z of run.zones) {
      if (z.k === 'pole') { const q = Math.min(1, z.t / z.d), e = 1 - (1 - q) * (1 - q), dry = Math.max(0, (z.t - z.d) / (z.life - z.d)), x = this.X(run.x), y = this.Y(run.y) - .45 * s, al = 1 - dry, from = z.a - z.way * z.span / 2 + z.way * z.span * e * dry * .7, span = z.span * e * (1 - dry * .7), R = z.R * s * (.9 + .08 * dry);
        const w = k => u => s * k * Math.pow(u, .8) * (1 - .6 * Math.pow(u, 8));
        this.ribbon(24, bend(x, y, from, z.way, span, R * .84, .82), w(.62), JADE, u => .5 * al * u, .45, 1); this.ribbon(24, bend(x, y, from, z.way, span, R * .94, .82), w(.13), PALE_, u => .85 * al * u, .35, 0);
        this.ribbon(20, bend(x, y, from, z.way, span * .86, R * .68, .82), w(.05), PALE_, u => .55 * al * u, .35, 0); }
      else if (z.k === 'wheel' && z.leaf) { const al = Math.min(1, z.t * 5, (z.life - z.t) * 4), x = this.X(z.x), y = this.Y(z.y) - .4 * s, R = z.r * s * .9;
        for (let i = 0; i < 3; i++) this.ribbon(20, bend(x, y, T * 3.4 + i * TAU / 3, 1, 1.5, R, .82), u => s * .3 * Math.sin(Math.PI * u), JADE, u => .5 * al * u, .45, 1);
        for (let i = 0; i < 14; i++) { const g = T * 4 + i * TAU / 14, r = R * (.88 + .16 * Math.sin(i * 2.7 + T * 3)); this.pic('petal', x + Math.cos(g) * r, y + Math.sin(g) * r * .82, .9, { c: i % 3 ? [.4, 1, .62] : [.8, 1, .7], a: g + 1.9, alpha: .9 * al }); } }
      else if (z.k === 'coil') { const q = Math.min(1, z.t / 1.1), x = this.X(z.x), y = this.Y(z.y) - .4 * s, al = Math.min(1, (z.life - z.t) * 3), tail = Math.max(0, q - .55);
        const at = u => { const v = tail + (q - tail) * u, g = z.turn + v * 9.6, r = z.R * s * (.12 + .88 * v) * (1 + .045 * Math.sin(v * 40)); return [x + Math.cos(g) * r, y + Math.sin(g) * r * .82]; };
        this.ribbon(44, at, u => s * 1.15 * Math.pow(u, .7), JADE, u => .4 * u * al, .5, 1); this.ribbon(44, at, u => s * (.08 + .42 * u), DEEP, u => .7 * Math.min(1, u * 2) * al, 0, 1); this.ribbon(44, at, u => s * .11 * u, PALE_, u => .85 * u * al, .35, 0);
        const h = at(1), b = at(.97), g = Math.atan2(h[1] - b[1], h[0] - b[0]), P = (d, o) => [h[0] + Math.cos(g) * d * s - Math.sin(g) * o * s, h[1] + Math.sin(g) * d * s + Math.cos(g) * o * s];
        this.ribbon(8, u => P(-.15 + .95 * u, 0), u => s * .66 * Math.sin(Math.PI * (.22 + .78 * u)), JADE, () => .8 * al, 0, 1);
        for (const k of [-1, 1]) { this.ribbon(12, u => P(.1 - u * 1.2, k * (.24 + .5 * u + .1 * Math.sin(T * 9 + u * 6))), u => s * .1 * (1 - u), PALE_, u => .8 * al * (1 - u), .3, 0); this.pic('glow', ...P(.34, .14 * k), .2, { c: [1, .9, .5], add: 1, alpha: .9 * al }); } }
    }
    for (const o of run.shots) { if (o.art !== 'naginata') continue; const al = Math.min(1, o.t * 12, (o.life - o.t) * 5), x = this.X(o.x), y = this.Y(o.y) - .4 * s, R = o.r * s * 1.2, ux = Math.cos(o.a), uy = Math.sin(o.a) * .82;
      for (let k = 0; k < 3; k++) this.ribbon(14, bend(x - ux * (R + k * s * .3), y - uy * (R + k * s * .3), o.a - 1.15, 1, 2.3, R, .82), u => s * (.3 - k * .08) * Math.sin(Math.PI * u), k ? JADE : [.5, .95, .72], () => al * (.5 - k * .14), .3, 1); }
  };
  /* nightstep: see-through violet ribbons: the crossing slashes, the late cuts, the trail of a step, and the marks of the chain */
  V.nightstep = function (run) {
    if (run.H.art !== 'nightstep') return; const s = this.s, T = this.time, VIO = [.58, .34, 1], PALE_ = [.86, .8, 1], DEEP = [.1, .03, .24];
    const P = (x, y) => [this.X(x), this.Y(y) - .4 * s], seg = (p, q, bow) => u => [p[0] + (q[0] - p[0]) * u - (q[1] - p[1]) * bow * Math.sin(Math.PI * u), p[1] + (q[1] - p[1]) * u + (q[0] - p[0]) * bow * Math.sin(Math.PI * u)];
    const blade = (p, q, w, al, bow = 0) => { const at = seg(p, q, bow), wd = k => u => s * w * k * Math.pow(Math.sin(Math.PI * Math.min(1, .04 + u * .96)), .8);
      this.ribbon(14, at, wd(1), VIO, () => .42 * al, .55, 1); this.ribbon(14, at, wd(.45), DEEP, () => .3 * al, 0, 1); this.ribbon(14, at, wd(.16), PALE_, () => .7 * al, .35, 1); };
    const aim = this.aim_;
    if (aim) this.strip(0, this.H / 2, 0, this.W, this.H * 2.2, [.02, 0, .08], .38, 0);   /* the world dims while the marks are set */
    for (const z of run.zones) {
      if (z.k === 'xcut') { const q = Math.min(1, z.t / z.wait), fade = Math.max(0, (z.t - z.wait) / (z.life - z.wait)), h = z.len / 2;
        for (const [i, a] of [.7, -.7].entries()) { const g = Math.max(0, Math.min(1, q * 1.6 - i * .6)); if (g <= 0) continue; const p = P(z.x - Math.cos(a) * h, z.y - Math.sin(a) * h), e = P(z.x - Math.cos(a) * h + Math.cos(a) * z.len * g, z.y - Math.sin(a) * h + Math.sin(a) * z.len * g); blade(p, e, 1.45 * (1 - fade * .5), 1 - fade, i ? -.16 : .16); } }
      else if (z.k === 'slit') { const c = Math.cos(z.a) * z.len / 2, d = Math.sin(z.a) * z.len / 2, p = P(z.x - c, z.y - d), q = P(z.x + c, z.y + d);
        if (!z.fell) this.ribbon(8, seg(p, q, 0), u => s * .07 * Math.sin(Math.PI * u), PALE_, () => .65 * Math.min(1, z.t * 8), .5, 1);
        else { const k = Math.max(0, (z.t - z.wait) / (z.life - z.wait)); blade(p, q, .9 * (1 - k * .5), 1 - k * k, .07); } }
      else if (z.k === 'whorl') { const k = z.t / z.life, e = 1 - Math.pow(1 - Math.min(1, z.t / .34), 2), al = 1 - k * k, x = this.X(run.x), y = this.Y(run.y) - .4 * s, R = z.R * s * (.55 + .45 * e);
        for (let i = 0; i < 2; i++) { const from = z.a + i * Math.PI + e * 4.2 - 2.4, at = m => u => { const g = from + 2.5 * u, r = R * m * (.82 + .18 * u); return [x + Math.cos(g) * r, y + Math.sin(g) * r * .8]; }, wd = w => u => s * w * Math.pow(u, .7) * (1 - Math.pow(u, 7));
          this.ribbon(22, at(.78), wd(2.3), VIO, u => .65 * al * (.35 + .65 * u), .55, 1); this.ribbon(22, at(.86), wd(1.05), DEEP, u => .34 * al * u, 0, 1); this.ribbon(22, at(.96), wd(.34), PALE_, u => .75 * al * u, .45, 1); } }
      else if (z.k === 'warp') { const k = z.t / z.life; blade(P(z.x0 + (z.x1 - z.x0) * k * .8, z.y0 + (z.y1 - z.y0) * k * .8), P(z.x1, z.y1), .6 * (1 - k * .6), 1 - k, .06); }
      else if (z.k === 'chainrun') for (let i = 1; i < z.path.length; i++) { const p = P(...z.path[i - 1]), q = P(...z.path[i]); this.ribbon(16, seg(p, q, .12), u => s * .85 * Math.sin(Math.PI * u), VIO, u => .3 + .18 * u, .55, 1); this.ribbon(16, seg(p, q, .12), u => s * .3 * Math.sin(Math.PI * u), PALE_, u => .25 + .3 * u, .45, 1); }
    }
    if (aim) { let prev = P(run.x, run.y); let i = 0;
      for (const id of aim.ids) { const f = run.foes.find(g => g.id === id && !g.dead); if (!f) continue; const p = P(f.x, f.y), R = s * .55; i++;
        this.ribbon(14, seg(prev, p, .1), u => s * (.12 + .34 * Math.sin(Math.PI * u)), VIO, () => .55, .55, 1); prev = p;
        this.ribbon(24, u => [p[0] + Math.cos(u * TAU + T * 2) * R, p[1] + Math.sin(u * TAU + T * 2) * R * .8], () => s * .09, PALE_, () => .75, .45, 0);
        for (let k = 0; k < i; k++) this.pic('glow', p[0] + (k - (i - 1) / 2) * s * .2, p[1] - s * .85, .24, { c: PALE_, add: .7, alpha: .95 }); }   /* as many motes as its place in the chain */
    }
  };
  /* ink: a broad see-through wash, a deeper body and a pale wet edge; the koi and the still pool are painted the same way */
  V.inkbrush = function (run) {
    if (run.H.art !== 'inkbrush') return; const s = this.s, T = this.time, dt = this.dt_ || 1 / 60, WASH = [.25, .5, 1], DEEP_ = [.07, .14, .45], WET = [.68, .84, 1];
    const press = u => Math.pow(Math.max(0, Math.sin(Math.PI * (.07 + .86 * u))), .6);
    for (const z of run.zones) {
      if (z.k === 'stroke') { const e = Math.min(1, z.t / z.d), al = Math.min(1, (z.life - z.t) * 2.2), w = z.w * s, P = z.pts;
        const at = u => { const q = Math.min(9.999, u * e * 10), i = q | 0, k = q - i; return [this.X(P[i][0] + (P[i + 1][0] - P[i][0]) * k), this.Y(P[i][1] + (P[i + 1][1] - P[i][1]) * k)]; };
        const side = (k, wide) => u => { const p = at(u), q = at(Math.min(1, u + .05)), r = at(Math.max(0, u - .05)), dx = q[0] - r[0], dy = q[1] - r[1], L = Math.hypot(dx, dy) || 1, off = w * k * press(u * e); return [p[0] - dy / L * off, p[1] + dx / L * off]; };
        this.ribbon(22, at, u => w * 2.7 * press(u * e), WASH, () => .34 * al, .4, 1);
        this.ribbon(22, at, u => w * 1.75 * press(u * e), DEEP_, () => .4 * al, 0, 0);
        this.ribbon(22, side(.12, 0), u => w * 1.2 * press(u * e), WASH, () => .34 * al, .35, 1);
        this.ribbon(22, side(.55, 0), u => w * .62 * press(u * e), WET, () => .34 * al, .3, 1);
        this.ribbon(18, side(-.5, 0), u => w * .5 * press(u * e) * (u > .45 ? 1 : u * 2.2), WASH, () => .45 * al, .3, 1);
        if (z.t < .5 && Math.random() < dt * 14) this.motes(P[Math.round(e * 10)][0], P[Math.round(e * 10)][1] - .2, 1, .3, WET, { up: .5 }); }
      else if (z.k === 'koi') { const al = Math.min(.95, z.t * 8, (z.life - z.t) * 3.5); this.koi_(this.X(z.x), this.Y(z.y) - .3 * s, z.a, z.r / .85 * s * 1.15, al, T * 9 + z.seed); }
      else if (z.k === 'pond') { const q = Math.min(1, z.t / z.open), al = Math.min(1, z.t * 4, (z.life - z.t) * 1.6), x = this.X(z.x), y = this.Y(z.y), R = z.r * s, open = Math.max(0, Math.min(1, (z.t - z.open) / .6));
        const ring = (r, from, span) => u => { const b = from + span * u; return [x + Math.cos(b) * r, y + Math.sin(b) * r * .82]; };
        const sweep = TAU * (1 - (1 - q) * (1 - q)), rim = u => 1 - .45 * open + (q < 1 ? 0 : .06 * Math.sin(u * TAU * 3 + T));
        this.ribbon(56, ring(R * .93, -1.9, sweep), u => s * .95 * rim(u) * (q < 1 ? press(u) : 1), DEEP_, () => .46 * al, 0, 0);
        this.ribbon(56, ring(R * .93, -1.9, sweep), u => s * 1.5 * (q < 1 ? press(u) : 1), WASH, () => .18 * al, .5, 0);
        if (open > 0) { this.pic('glow', x, y, z.r * 2.3 * (.6 + .4 * open), { c: WASH, add: .6, alpha: .2 * al, sy: .82 });
          for (let i = 0; i < 3; i++) { const k = (T * .28 + i / 3) % 1; this.ribbon(40, ring(R * (.15 + .7 * k), 0, TAU), () => s * .42, WET, () => .14 * Math.sin(Math.PI * k) * open * al, .35, 0); }
          for (let i = 0; i < 2; i++) { const b = T * .9 + i * Math.PI, r = R * .52; this.koi_(x + Math.cos(b) * r, y + Math.sin(b) * r * .82, Math.atan2(Math.cos(b) * .82, -Math.sin(b)), s, .85 * open * al, T * 7 + i * 3); } } }
    }
  };

  /* a koi painted in ink: a full pale body with a deep back, broad fins and a forked tail that sweeps. x, y: its middle on screen, a: where it heads, G: pixels for one tile */
  V.koi_ = function (x, y, a, G, al, wag) {
    if (al <= .02) return; const WASH = [.28, .54, 1], DEEP_ = [.08, .17, .55], WET = [.74, .87, 1], ux = Math.cos(a), uy = Math.sin(a);
    const P = (d, side) => { const w = side + Math.sin(wag - d * 2.6) * .17 * Math.max(0, .5 - d); return [x + (ux * d - uy * w) * G, y + (uy * d + ux * w) * G * .9]; };
    const body = u => G * .62 * Math.pow(Math.sin(Math.PI * (.06 + .9 * u)), .7) * (.35 + .65 * u);
    this.ribbon(14, u => P(-2 + 2.9 * u, 0), u => body(u) * 1.9, WASH, u => .3 * al * u, .4, 1);
    for (const k of [-1, 1]) { this.ribbon(9, u => P(-.62 - u * .68, k * u * u * .5), u => G * .34 * Math.sin(Math.PI * (.14 + .78 * u)), WET, u => .6 * al * (1 - u * .4), .25, 0);
      this.ribbon(9, u => P(.28 - u * .42, k * (.2 + u * .44)), u => G * .28 * Math.sin(Math.PI * (.18 + .76 * u)), WASH, () => .7 * al, .3, 0); }
    this.ribbon(16, u => P(-.72 + 1.54 * u, 0), body, WET, () => .74 * al, .15, 0);
    this.ribbon(14, u => P(-.62 + 1.22 * u, 0), u => body(u) * .48, DEEP_, () => .66 * al, 0, 1);
    for (const k of [-1, 1]) this.pic('dot', ...P(.56, k * .13), .075 * G / this.s, { c: [.04, .06, .2], alpha: al });
  };

  /* petals that drift off the fans */
  V.leaf_ = function (x, y, n, a) { if (this.calm) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const b = a + rand(-1.2, 1.2) + (n > 12 ? i * TAU / n : 0), v = rand(1.6, 3.6); this.bit(i % 3 ? 'petal' : 'spark', x + rand(-.3, .3), y + rand(-.3, .3), { c: i % 2 ? [.82, .55, 1] : [1, .72, .92], vx: Math.cos(b) * v, vy: Math.sin(b) * v * .8 - .3, drag: 2.2, size: rand(.2, .42), end: 0, life: rand(.5, .95), add: .7, spin: rand(-7, 7) }); } };
  /* the mark on the ground as a great art is called: each weapon draws its own */
  V.sigil = function (k, x, y, hue) {
    const low = { low: true }, cut = (d, a, len, wait, o) => this.slice(x + Math.cos(a) * d, y + Math.sin(a) * d * .8, len, Math.atan2(Math.sin(a) * .8, Math.cos(a)), hue, .8, { ...low, wait, curve: .02, ...o });
    if (k === 'greatsword') { for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .3; cut(1.5, a, 1.5, i * .03); cut(2, a + .5, .6, .14 + i * .02); cut(2, a - .5, .6, .14 + i * .02); } this.ringfx(x, y, 2.9, hue, .8, { width: .03 }); }              /* a crystal of frost */
    else if (k === 'hammer') { for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + rand(-.2, .2); cut(.9, a, 1, .3, { curve: .2 }); cut(2.1, a + rand(-.3, .3), .9, .38, { curve: -.24 }); } this.ringfx(x, y, 2.2, hue, .9, { width: .09, wait: .3, al: .6 }); this.flower(x, y, 1.2, hue, .5, { ...low, wait: .3, h: 0, al: .45 }); }   /* the ground cracks where it lands */
    else if (k === 'voidorb') { for (let i = 0; i < 9; i++) { const a = i * TAU / 9; this.flower(x + Math.cos(a) * 2.1, y + Math.sin(a) * 1.7, .6, hue, .7, { ...low, wait: i * .045, h: .15 }); } this.seal(x, y, 1.3, hue, 1, 3, -3); }   /* a ring of little fires, lit one after another */
    else if (k === 'inkbrush') { this.motes(x, y - .7, 8, .5, [.6, .8, 1], { up: .6 }); }
    else if (k === 'celestial') { this.motes(x, y - .6, 10, .8, [1, .84, .5], { up: 1 }); }
    else if (k === 'tarot') { this.motes(x, y - .7, 6, .35, [.82, .68, 1], { up: .5 }); }
    else if (k === 'hourglass') { this.motes(x, y - .9, 6, .35, [1, .84, .5], { up: .5 }); }
    else if (k === 'icebow') { for (let i = 0; i < 5; i++) this.crescent(x, y, .9 + i * .42, i * 1.9, 2.3, 1, 'frost', .85, { wait: i * .06, width: .16, al: .65 }); this.motes(x, y - .2, 14, 1.6, [.75, .9, 1], { up: 1.3 }); }
    else if (k === 'bow') { for (let i = 0; i < 5; i++) this.crescent(x, y, .9 + i * .42, i * 1.9, 2.3, 1, hue, .85, { ...low, wait: i * .06, width: .16, al: .8 }); }                                             /* a spiral of wind */
    else if (k === 'daggers') { for (const [i, a] of [.62, -.62].entries()) { this.slice(x, y, 3.4, a, hue, .7, { ...low, wait: i * .1, curve: .05 }); this.slice(x, y, 1.9, a + Math.PI / 2, hue, .6, { ...low, wait: .2 + i * .06, curve: .28 }); } }   /* two great strokes crossed */
    else if (k === 'scythe') { for (const o of [0, Math.PI]) this.crescent(x, y, 2.4, o, 2.6, 1, hue, 1.1, { ...low, width: .5 }); this.crescent(x, y, 1.3, 1.6, 4.4, -1, hue, 1, { ...low, width: .22 }); this.ringfx(x, y, 2.9, hue, .9, { width: .02 }); }   /* two moons turning about a third */
    else if (k === 'fans') { for (let i = 0; i < 7; i++) { const a = i * TAU / 7; this.crescent(x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.2, 1, a, 3.4, 1, hue, .9, { ...low, wait: i * .05, width: .42, tail: .5, al: .8 }); } this.flower(x, y, .9, hue, .6, { ...low, h: 0, al: .5 }); }   /* a blossom opening */
    else if (k === 'chakram') { this.glow.add('halo', x, y, 3.3, hue, 1.3, { ...low, A: [1, 6, .014, 1], al: .75 }); for (const o of [-1, 1]) this.glow.add('halo', x + o * .85, y, 1.7, hue, 1.1, { ...low, wait: .12, A: [o * 2, 3, .02, .5], al: .6 }); }   /* two moons linked within a third */
    else if (k === 'shadowchain') { this.crescent(x, y, 2.3, -1, TAU * .9, 1, 'void', 1, { width: .2, tail: .8, wait: .1 }); this.wisps(x, y, 20, 2); }
    else if (k === 'runes') { for (let i = 0; i < 5; i++) this.crescent(x, y, 2, i * TAU / 5, .8, 1, 'void', .9, { width: .22, tail: .7, wait: i * .06 }); this.wisps(x, y, 14, 1.8); }
    else if (k === 'book') { ['ember', 'frost', 'sun'].forEach((h, i) => this.crescent(x, y, 2, i * TAU / 3, 1.7, 1, h, 1, { width: .2, tail: .7, wait: i * .16 })); this.motes(x, y - .2, 16, 1.8, [1, .85, .6], { swirl: 2 }); }
    else if (k === 'mirrors') { this.twoMoons(x, y, 2.3, -.5, 1); }
    else if (k === 'tonfa') { for (const [o, way] of [[.5, 1], [Math.PI + .5, 1]]) for (let i = 0; i < 3; i++) this.crescent(x, y, 1.6 + i * .5, o + i * .08, 2.4, way, hue, 1, { ...low, width: .16, tail: .5, wait: i * .05 }); }   /* two great paws' marks */
    else if (k === 'kusari') { for (let i = 0; i < 6; i++) this.crescent(x, y, 2.5, i * TAU / 6, 1.5, 1, hue, .85, { ...low, wait: i * .05, width: .3, tail: .5 }); this.crescent(x, y, 1.4, 0, TAU * .9, -1, hue, .8, { ...low, width: .1 }); }   /* a wheel of hooks */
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
      if (s === 'mark') { this.seal(x, y, e.r * 1.15, hue, 2.1, 7, 1.1); this.ringfx(x, y, e.r * 1.25, hue, .7, { width: .05 }); }
      else if (s === 'drop') { this.fx_fall(x, y, e.r * (e.big ? .75 : .5), e.big ? 7 : 5.5); this.ringfx(x, y, e.r, hue, .42, { width: .03, al: .7 }); }
      else { if (e.big) this.weigh(.14); this.flower(x, y, e.r * (e.big ? 1.15 : 1), hue, e.big ? .75 : .48, { h: .25 }); this.ringfx(x, y, e.r * 1.35, hue, e.big ? .6 : .4, { width: .1 }); this.seal(x, y, e.r * .8, hue, e.big ? 1.2 : .7, 5, -1.6, { al: .75 }); this.motes(x, y, e.big ? 30 : 9, e.r * .8, c, { up: 2 }); this.shards(x, y - .3, -Math.PI / 2, 2.2, e.big ? 14 : 5, [1, .8, .4], e.big ? 8 : 5); this.light(x, y, e.r * 2, 'fire', .4, e.big ? .5 : .35); }
    } else if (k === 'chakram') {
      if (s === 'wheel') { this.wheel_ = { t: 0, r: e.r, back: 0 }; this.motes(x, y - .3, 16, 2, c, { swirl: 2 }); this.light(x, y, e.r * 1.3, 'moon', .5, .22); }
      else if (s === 'back') { if (this.wheel_) this.wheel_.back = .001; }
      else { this.wheel_ = null; this.flower(x, y, e.r * .8, hue, .55, { al: .5 }); this.shards(x, y - .3, -Math.PI / 2, Math.PI, 14, [1, .8, .92], 5); this.motes(x, y - .2, 22, e.r, c, { up: 1.8 }); }
    } else if (k === 'shadowchain') {
      if (s === 'step') { this.wisps(x, y, 3, .5); }
      else if (s === 'dash') { const b = Math.atan2(e.y2 - y, e.x2 - x), R = 4.2, mx = (x + e.x2) / 2, my = (y + e.y2) / 2; this.crescent(mx - Math.cos(b + Math.PI / 2) * R, my - Math.sin(b + Math.PI / 2) * R, R, b + Math.PI / 2, 1.15, 1, 'void', .6, { width: .16, tail: .75 }); this.light(x, y, 2.4, 'moon', .4, .18); }
      else { this.weigh(.1); this.crescent(x, y, e.r, -.9, TAU * .92, 1, 'void', .75, { width: .2, tail: .8 }); this.wisps(x, y, 24, e.r); }
    } else if (k === 'runes') {
      if (s === 'barrage') { this.crescent(x, y, 1.1 + e.i * .25, e.i * 1.6, TAU * .85, e.i % 2 ? -1 : 1, 'void', .4, { width: .16, tail: .75 }); this.wisps(x, y, 5, 1); }
      else { this.weigh(.1); for (let i = 0; i < 5; i++) this.crescent(x, y, e.r, i * TAU / 5, 1.05, 1, 'void', .7, { width: .2, tail: .75 }); this.wisps(x, y, 20, e.r); }
    } else if (k === 'icebow') {
      if (s === 'volley') { this.crescent(x, y, 1.3 + e.i * .35, e.a, 1.9, e.i % 2 ? -1 : 1, 'frost', .4, { width: .2, al: .7 }); this.shards(x, y - .5, e.a, .7, 7, [.75, .92, 1], 7); }
      else { this.weigh(.1); for (let j = 0; j < 3; j++) this.crescent(x, y, e.r * (1 - j * .18), j * TAU / 3, TAU * .65, j % 2 ? -1 : 1, 'frost', .8, { width: .2, tail: .75, al: .65, wait: j * .08 }); this.motes(x, y - .2, 26, e.r, [.75, .9, 1], { up: 1.2 }); }
    } else if (k === 'hourglass') { if (s === 'break') { this.weigh(.1); for (let j = 0; j < 3; j++) this.crescent(x, y, e.r * (1 - j * .2), j * TAU / 3, TAU * .7, j % 2 ? -1 : 1, 'sun', .8, { width: .22, tail: .75, al: .5, wait: j * .08 }); this.motes(x, y - .2, 30, e.r, [1, .84, .5], { up: 1.6 }); }
    } else if (k === 'tarot') { const hue = s === 'sun' ? 'sun' : s === 'moon' ? 'frost' : 'void', c = s === 'sun' ? [1, .76, .4] : s === 'moon' ? [.66, .84, 1] : [.8, .66, 1]; this.weigh(.08); this.crescent(x, y, e.r * .9, rand(0, TAU), TAU * .75, 1, hue, .7, { width: .22, tail: .75, al: .5 }); this.crescent(x, y, e.r * .55, rand(0, TAU), TAU * .6, -1, hue, .6, { width: .18, al: .45 }); this.motes(x, y - .2, 26, e.r, c, { up: s === 'tower' ? .2 : 1.5 });
      if (s === 'tower') for (let j = 0; j < 9; j++) { const q = j * 2.4, d = 1 + (j % 4) * .9; this.shards(x + Math.cos(q) * d, y + Math.sin(q) * d * .8, -Math.PI / 2, 1.2, 7, c, 5); this.flower(x + Math.cos(q) * d, y + Math.sin(q) * d * .8, .8, 'void', .4, { al: .4 }); }
    } else if (k === 'inkbrush') { this.weigh(.06); this.motes(x, y - .2, 22, e.r, [.65, .82, 1], { up: 1 });
    } else if (k === 'celestial') { this.weigh(.08); this.crescent(x, y, 2.2, rand(0, TAU), TAU * .8, e.i ? -1 : 1, 'sun', .6, { width: .18, tail: .75, al: .45 }); this.motes(x, y - .3, 14, 2.4, [1, .84, .5], { up: 1 });
    } else if (k === 'riftfang') { this.weigh(.08); this.motes(x, y - .3, 20, 2.6, [.72, .46, 1], { up: 1 });
    } else if (k === 'nightstep') { this.weigh(.08); this.motes(x, y - .3, 16, 2.4, [.66, .5, 1], { up: 1 });
    } else if (k === 'naginata') { this.weigh(.08); this.motes(x, y - .3, 18, 2.6, [.5, 1, .7], { up: 1 });
    } else if (k === 'venombow') {
      this.weigh(.1); this.glow.add('halo', x, y, e.r * 2, 'leaf', 1.3, { low: 1, sq: .72, al: .55, A: [1, 5, .014, 1] }); this.motes(x, y - .2, 22, e.r, [.6, 1, .4], { up: 1.6 });
    } else if (k === 'book') {
      const H = ['ember', 'frost', 'sun'], Cs = [[1, .6, .25], [.6, .86, 1], [1, .9, .45]];
      if (s === 'ring') { for (let j = 0; j < 3; j++) this.crescent(x, y, e.r, e.i * .9 + j * TAU / 3, 1.85, e.i % 2 ? -1 : 1, H[e.i], .55, { width: .22, tail: .7 }); this.motes(x, y - .2, 14, e.r, Cs[e.i], { up: 1.5 }); }
      else { this.weigh(.12); H.forEach((h, j) => this.crescent(x, y, e.r * (1 - j * .14), j * TAU / 3, TAU * .7, 1, h, .75, { width: .18, tail: .8, wait: j * .07 })); Cs.forEach(c_ => this.motes(x, y - .2, 12, e.r, c_, { up: 1.9 })); this.flower(x, y, e.r * .5, 'sun', .5, { al: .4 }); }
    } else if (k === 'mirrors') {
      if (s === 'vortex') { this.vortex_ = { t: 0, next: 0, r: e.r }; this.light(x, y, e.r, 'moon', 1, .16); }
      else { this.vortex_ = null; this.weigh(.12); this.twoMoons(x, y, e.r, -.75, .8); this.twoMoons(x, y, e.r * .62, 2.3, .7); this.motes(x, y - .2, 14, e.r, [1, .66, .35], { up: 1.6 }); this.motes(x, y - .2, 14, e.r, [.6, .85, 1], { up: 1.6 }); }
    } else if (k === 'tonfa') {
      if (s === 'melt') { this.flower(x, y, 1.5, hue, .6, { al: .6 }); this.motes(x, y - .3, 22, 1.4, c, { swirl: 2 }); }
      else { this.weigh(.12); for (let i = -1; i <= 1; i++) this.slice(x + i * .25, y + i * 1.15, e.r * 1.05, .5, hue, .7, { curve: .16, wait: (i + 1) * .05 }); this.ringfx(x, y, e.r, hue, .6, { width: .05, al: .7 }); this.motes(x, y - .2, 28, e.r, c, { up: 1.8 }); this.light(x, y, e.r * 1.6, 'moon', .4, .2); }
    } else if (k === 'fans') {
      if (s === 'turn') { const way = e.i % 2 ? -1 : 1; for (const o of [0, Math.PI]) this.crescent(x, y, e.r, e.a + o + e.i * 1.2, 3.4, way, hue, .6, { width: .4 }); this.ringfx(x, y, e.r * 1.1, hue, .5, { width: .05 }); this.leaf_(x, y - .5, 10, e.i * 2); this.light(x, y, e.r * 1.6, 'moon', .35, .3); }
      else { this.flower(x, y, 1.5, hue, .5, { al: .6 }); this.leaf_(x, y - .4, 26, 0); }
        } else if (k === 'kusari') {
      if (s === 'lash') { this.lashes = { t: 0, foes: e.foes }; for (const [o, w] of [[0, 0], [Math.PI, .06]]) this.crescent(x, y, 2.4, o, 4.2, 1, hue, .5, { width: .26, wait: w, al: .7 }); }
      else { this.weigh(.1); this.fly = { from: 0, t: 0, d: .55, a: e.a, R: e.r, way: 1, sweep: TAU * 1.05 }; for (const [o, rr] of [[0, 1.05], [Math.PI, .8]]) this.crescent(x, y, e.r * rr, e.a + o, 4.6, 1, hue, .62, { width: .34, al: .7 }); this.ringfx(x, y, e.r * 1.15, hue, .6, { width: .08, al: .6 }); this.seal(x, y, e.r * .9, hue, 1, 5, -2.4, { al: .7 }); this.motes(x, y - .2, 24, e.r, C.kusari, { swirl: 1.8 }); this.light(x, y, e.r * 2, 'rose', .4, .22); }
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
  /* ---------- the fire staff ---------- */
  V.fx_fall = function (x, y, r, high) { this.glow.add('burst', x, y, r, HUE.voidorb, .42, { fall: high, sq: .95 }); };
  /* as it leaves the staff: a ring of fire at its head and sparks that fan out */
  V.muzzle = function (e) { if (!this.tip) return; const [wx, wy] = this.at(this.tip); this.glow.add('ring', wx, wy, .75, HUE.voidorb, .26, { A: [.14, 4, 0, 0], sq: .9 }); this.glow.add('burst', wx, wy, .42, HUE.voidorb, .24, { sq: 1 }); this.shards(wx, wy, e.a, .8, 6, [1, .72, .3], 5); };
  /* where a fireball lands: it opens like a flower of flame */
  V.fireBloom = function (x, y, r) { const l = this.pyres || (this.pyres = []); if (l.length >= 14) l.shift(); l.push({ x, y, r, t: this.time, a: Math.random() * TAU }); };
  V.blooms = function () {
    const l = this.pyres; if (!l) return; const s = this.s;
    for (let i = l.length - 1; i >= 0; i--) { const p = l[i], q = (this.time - p.t) / .55; if (q >= 1 || q < 0) { l.splice(i, 1); continue; } const e = 1 - Math.pow(1 - q, 2.4), al = 1 - q * q, x = this.X(p.x), y = this.Y(p.y) - .25 * s, R = p.r * s;
      for (let k = 0; k < 5; k++) { const at = u => { const g = p.a + k * TAU / 5 + u * 2.3 + q * 1.4, d = R * e * (.15 + u * .95); return [x + Math.cos(g) * d, y + Math.sin(g) * d * .78]; }, w = m => u => s * m * p.r * Math.sin(Math.PI * Math.min(1, u * .85 + .08));
        this.ribbon(9, at, w(.34), [.6, .12, .62], u => .65 * al * (1 - u * .5), .65, 1); this.ribbon(9, at, w(.17), [1, .36, .1], u => .8 * al * (1 - u * .6), .55, 1); this.ribbon(9, at, w(.05), [1, .68, .44], u => .55 * al * (1 - u), .55, 1); } }
  };
  V.blaze = function (e) { const R = e.r * (e.small ? 1.25 : 1.6); this.fireBloom(e.x, e.y, R); this.flower(e.x, e.y, R * .8, HUE.voidorb, .4, { h: .3, al: .55 }); this.ringfx(e.x, e.y, R * 1.2, HUE.voidorb, .34, { width: .09 }); for (const s of [-1, 1]) this.crescent(e.x, e.y, R * .9, s * 1.2 + Math.random() * 3, 2.6, s, HUE.voidorb, .32, { width: .3 }); this.motes(e.x, e.y - .2, 5, R * .6, C.voidorb, { up: 1.6 }); this.light(e.x, e.y, R * 2.2, 'fire', .25, .35); };
  /* the fireball itself: a living head, a long tongue of flame behind it and two embers that wind about it */
  V.fireball = function (o, x, y) {
    const s = this.s, C0 = Math.cos(o.a), D = Math.sin(o.a), big = Math.max(1, Math.min(1.55, o.burst / .68)), L = Math.min(2.2, o.t * 11) * s * big;
    this.fireTail(x, y, C0, D, L * 1.1, s * .5 * big, o.id || 3, 1);
    this.pic('glow', x, y, 1.15 * big, { c: C.voidorb, add: 1, alpha: .6 });
    this.glow.now(this, { kind: 4, x: (x - this.W / 2) / s + this.cx, y: (y - this.H * .485) / s + this.cy, r: .5 * big, c: LE.FXC[HUE.voidorb], q: .14, sq: 1, seed: o.id || 3 });
    if (Math.random() < .55) this.bit('dot', o.x - C0 * .3 + (Math.random() - .5) * .3, o.y - .32 - D * .3, { c: [1, .5 + Math.random() * .3, .1], vx: -C0 * 1.2 + (Math.random() - .5), vy: -.5 - Math.random(), drag: 2, size: .06 + Math.random() * .07, end: 0, life: .35 + Math.random() * .3, add: 1 });
  };
  /* ---------- the arrow: a long soft wake, two motes winding about it, and a breath of light as it leaves ---------- */
  V.dartly = function (o, x, y, art, pal, k) {
    if (art === 'voidorb') return this.fireball(o, x, y);
    if (art !== 'bow') return plain.dartly.call(this, o, x, y, art, pal, k);
    const s = this.s, Cs = Math.cos(o.a), D = Math.sin(o.a), off = o.off || [0, 0], f = Math.pow(1 - Math.max(0, Math.min(1, o.t / .2)), 2), X = x + off[0] * f * s, Y = y + off[1] * f * s, L = Math.min(3.4, o.t * 12) * s * k, c = [.34, 1, .72];
    for (const [len, w, col, al] of [[1, .55, c, .17], [.75, .26, c, .42], [.45, .085, [.85, 1, .93], .8]]) if (L > 4) this.strip(X - Cs * L * len, Y - D * L * len, o.a, L * len, s * w * k, col, al, 1);
    for (let i = 1; i < 9; i++) for (const m of [-1, 1]) { const d = L * i / 9, q = Math.sin(o.t * 22 - i * .9) * s * .16 * m * k; this.pic('glow', X - Cs * d - D * q, Y - D * d + Cs * q, .17 * (1 - i / 11) * k, { c: m > 0 ? c : [.7, 1, .5], add: 1, alpha: .8 * (1 - i / 9) }); }
    if (!o.left_) { o.left_ = true; const n = this.nockAt; if (n && !o.child) { const [wx, wy] = this.at([n[0] + Cs * s * .45, n[1] + D * s * .45]); this.ringfx(wx, wy, 1.05, HUE.bow, .3, { low: false, width: .1 }); this.crescent(n[0] ? o.x : wx, o.y + .1, 1.35, o.a, 1.9, 1, HUE.bow, .28, { width: .3 }); this.shards(wx, wy, o.a, .65, 6, [.7, 1, .85], 5); } }
    if (Math.random() < .35) this.bit('petal', o.x - Cs * .4, o.y - .32 - D * .4, { c: C.bow, size: .32, end: 0, life: .55, add: .5, spin: 5, vy: -.3 });
    return plain.dartly.call(this, o, x, y, art, pal, k);
  };
  /* ---------- the pictures of the hero in the menus, taken from the very hero who fights ---------- */
  const App = LE.App, ready = App.ready;
  App.portraits = function () { if (this.posed_ || !this.view) return; this.posed_ = true; tools(this.view); for (const k in ST) { const u = this.view.h3d.portrait(ST[k]); if (u) LE.URL['h_' + k] = u; } };
  App.ready = function () { this.portraits(); return ready.call(this); };
})(globalThis.LE);
