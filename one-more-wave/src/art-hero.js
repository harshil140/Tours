'use strict';
/* === the commander on the field === the figures come from art-rig.js. A painted hero replaces the drawn one as soon as it exists:
   src/painted/h_<id>.webp (walk), h_<id>_atk.webp and h_<id>_fall.webp, eight frames each, facing right. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, img = n => Art.img(n), TALL = 45; /* a soldier is 39 */
  const LAST = { strike: .5, shoot: .46, cast: .62, rise: .55, fall: .8 };

  /* one frame of an action at u = 0..1, drawn with the feet at 0, 0 (k = pixels per art unit) */
  const MELEE = new Set(['marshal', 'merchant', 'engineer']);
  const SMOOTH = { marshal: 10, alchemist: 10, merchant: 12, necromancer: 12, sunpriest: 10, engineer: 11, tempest: 12 };
  /* the mystical heroes (pictures: tools/slice_myth.py, magic: art-myth.js). tall: height of the walking picture; stays: does not fade while it lies there; last: seconds for each act; hit: when the eighth picture of a blow falls; hover: never touches the ground */
  const MYTH = Art.MYTH = { alchemist: { tall: 57, last: { shoot: .78, cast: 1.15, fall: 1.1, rise: 1 }, hit: .28, hold: 2.4 }, marshal: { tall: 55, last: { strike: .66, cast: 1.2, fall: 1.1, rise: 1 }, hit: .32, steam: true }, sunpriest: { tall: 66, last: { shoot: .72, cast: 1.2, fall: 1.35, rise: 1.25 }, hit: .3, hover: true },
    engineer: { tall: 58, last: { strike: .68, cast: 1.3, fall: 1.2, rise: 1.1 }, hit: .32, stays: true }, merchant: { tall: 53, last: { strike: .7, cast: 1.25, fall: 1.2, rise: 1 }, hit: .3, stays: true },
    tempest: { tall: 64, last: { shoot: .74, cast: 1.35, fall: 1.2, rise: 1.1 }, hit: .32, stays: true }, necromancer: { tall: 56, last: { shoot: .74, cast: 1.3, fall: 1.35, rise: 1.3 }, hit: .32, hover: true } };
  /* the flyers' wings, bent like a puppet's: one picture cut into body and two wings (tools/cut_wings.py), so nothing can jump. Hinges and tips in the picture's own pixels;
     rise: how far a tip travels up and down; lag: the tips follow the shoulders */
  const WINGS = { sunpriest: { rise: 37, lag: 1.1, sides: [{ x: 172, tip: 6 }, { x: 213, tip: 316 }] }, necromancer: { rise: 34, lag: .8, sides: [{ x: 176, tip: 20 }, { x: 232, tip: 320 }] } };
  const flyer = (c, id, u, w1, h1) => {
    const W = WINGS[id], sheet = W && img('h_' + id + '_wings'); if (!sheet) return false;
    const im = Art.finished(sheet), w = sheet.naturalWidth / 3, h = sheet.naturalHeight, q = h1 / h, turn = u * Math.PI * 2, STRIPS = 14;
    c.save(); c.translate(-w1 / 2, -h1); c.scale(q, q);
    c.drawImage(im, 0, 0, w, h, 0, 0, w, h);
    W.sides.forEach((side, n) => {
      const span = side.tip - side.x, far = v => Math.max(0, Math.min(1.1, (v - side.x) / span)); /* 0 at the shoulder, 1 at the tip */
      const lift = v => { const f = far(v); return -W.rise * Math.sin(turn - W.lag * f) * Math.pow(f, 1.35); }, across = v => { const f = far(v), s = Math.sin(turn - W.lag * f); return side.x + (v - side.x) * (1 - .13 * s * s * f); };
      const from = n ? side.x - 14 : 0, to = n ? w : side.x + 14;
      for (let i = 0; i < STRIPS; i++) {
        const a = from + (to - from) * i / STRIPS, b = from + (to - from) * (i + 1) / STRIPS, A = across(a), B = across(b), d0 = lift(a), d1 = lift(b), sw = Math.min(b - a + .8, w - a);
        c.save(); c.transform((B - A) / (b - a), (d1 - d0) / (b - a), 0, 1, A, d0); c.drawImage(im, w * (n + 1) + a, 0, sw, h, 0, 0, sw, h); c.restore();
      }
    });
    c.restore(); return true;
  };
  const lasts = (id, a) => MYTH[id] && MYTH[id].last[a] || LAST[a], tall = id => MYTH[id] ? MYTH[id].tall : TALL;
  Art.heroRise = id => { const im = img('h_' + id), n = SMOOTH[id] || 12; return im ? Art.soles(im, n + 3, id)[n].mid : 0; };
  Art.heroFrame = function (c, id, act, u, k) {
    const walk = img('h_' + id); u = Math.max(0, Math.min(.9999, u));
    if (walk) {
      const my = MYTH[id], atk = act === 'cast' && img('h_' + id + '_pow') || img('h_' + id + '_atk'), hit = act === 'cast' ? .5 : my ? my.hit : .4, TALL = tall(id), other = act === 'fall' ? img('h_' + id + '_fall') : act === 'walk' ? null : atk, im = other || walk;
      /* the sheets with sixteen cells: twelve pictures of the walk (or six of one step), three of standing; fifteen of a blow that lands on the eighth; fifteen of the fall */
      const n = SMOOTH[id] || 12;
      const sit = act === 'walk' || act === 'idle', from = sit ? walk : im, cells = sit ? n + 3 : 15, i = act === 'idle' ? (my && my.hover ? 0 : n) : act === 'walk' ? Math.floor(u * (n === 6 ? 12 : n)) % n : act === 'fall' ? Math.floor(u * 15) : u < hit ? Math.floor(u / hit * 7) : Math.min(14, 7 + Math.floor((u - hit) / (1 - hit) * 8));
      const w0 = from.naturalWidth / cells, h1 = TALL * k * from.naturalHeight / walk.naturalHeight, w1 = h1 * w0 / from.naturalHeight;
      const cell = (j, a) => { if (a < 1) { const was = c.globalAlpha; c.globalAlpha = was * a; c.drawImage(Art.finished(from), w0 * j, 0, w0, from.naturalHeight, -w1 / 2, -h1, w1, h1); c.globalAlpha = was; } else c.drawImage(Art.finished(from), w0 * j, 0, w0, from.naturalHeight, -w1 / 2, -h1, w1, h1); };
      const under = j => { if (my && !my.hover && act !== 'fall') { const g = c.globalCompositeOperation; Art.stand(c, Art.soles(from, cells, id)[j], h1, k); c.globalCompositeOperation = g; } };
      /* the flyers flap both while waiting and while moving */
      if ((act === 'idle' || act === 'walk') && my && my.hover && flyer(c, id, u, h1 * w0 / from.naturalHeight, h1)) return;
      /* standing: ONE picture that swells and settles with her breath; changing pictures was seen as jumping */
      if (act === 'idle') { const b = Math.sin(u * Math.PI * 2); c.save(); under(i); c.scale(1 - .005 * b, 1 + .012 * b); cell(i, 1); c.restore(); return; }
      /* the Dragon breathes fire upright: the first six pictures of the blow melt into one another and back. The lunge after them was too far a step to melt */
      if (act === 'strike' && id === 'alchemist') { const q = u < hit ? 0 : (u - hit) / (1 - hit), p = u < hit ? 5 * u / hit : 5 * (1 - Math.max(0, (q - .15) / .85)), j = Math.min(4, Math.floor(p)); under(j); cell(j, 1); cell(j + 1, Math.min(1, p - j)); return; }
      under(i); c.drawImage(Art.finished(from), w0 * i, 0, w0, from.naturalHeight, -w1 / 2, -h1, w1, h1);
      /* the walk melts from one picture into the next */
      if (act === 'walk' && my) { const z = u * n % 1, a = c.globalAlpha, w = my.stays ? .72 : .5; /* limbs far apart melt only briefly */ if (z > w) { c.globalAlpha = a * (z - w) / (1 - w); c.drawImage(Art.finished(from), w0 * ((i + 1) % n), 0, w0, from.naturalHeight, -w1 / 2, -h1, w1, h1); c.globalAlpha = a; } }
      return;
    }
    const s = Art.heroSheet(id), q = TALL * k / (112 * s.k);
    c.drawImage(s.im, Math.floor(u * s.n) * s.w, s.rows[act] * s.h, s.w, s.h, -s.ox * q, -s.oy * q, s.w * q, s.h * q);
  };

  const squads = R.squads;
  R.squads = function (sim, run) {
    const h = this.hero = sim.hero;
    if (!h) return squads.call(this, sim, run);
    const list = squads.call(this, sim, run);
    if (h.engaged && h.target && this.foes && !this.foes.has(h.target)) this.foes.set(h.target, h);
    this.heroPoints = !sim.active && OMW.Hero.points(run) > 0;
    list.push(h); return list.sort((a, b) => this.sy(a.x, a.y) - this.sy(b.x, b.y));
  };
  const soldier = R.drawSoldier;
  R.drawSoldier = function (m, X, Y, time) {
    if (!m.hero) return soldier.call(this, m, X, Y, time);
    if (MYTH[m.id] && m._act && m._act.a === 'shoot') m._look = m.face; /* she looks where she aims */ const face = Art.facing ? Art.facing(m, m.face, time) : m.face, c = this.c, k = this.scale / Art.TILE, col = OMW.COMMANDERS[m.id].color, dt = m._at === undefined ? 0 : Math.max(0, Math.min(.05, time - m._at)); m._at = time; const my = MYTH[m.id], at = my ? my.hit : .4, TALL = tall(m.id);
    if (m.poseN !== m._n) { if (m._n !== undefined && m.poseN) m._act = { a: m.pose === 'strike' && m.shot ? 'shoot' : m.pose, t: 0 }; m._n = m.poseN; }
    if (m.dead) { m._act = null; m._down = (m._down || 0) + dt; } else m._down = 0;
    if (m._act) { /* the blow hangs for a breath as it lands */
      const q0 = m._act.t / lasts(m.id, m._act.a), big = m._act.a === 'strike' || m._act.a === 'shoot'; m._act.t += dt * (big && q0 > at && q0 < at + .1 ? .5 : 1); if (m._act.a === 'strike' && q0 < at && m._act.t / lasts(m.id, 'strike') >= at && m.target && this.clash) this.clash(m.target, m.target.type, m.x, m.y, 1.6); if (m._act.t > lasts(m.id, m._act.a)) m._act = null; }
    /* a short memory of walking hides single still frames; the stride follows the distance covered */
    const went = m._x === undefined ? 0 : Math.hypot(m.x - m._x, m.y - m._y); m._x = m.x; m._y = m.y; m._stride = (m._stride || 0) + Math.min(.4, went) * 1.15; m._go = m.moving && went > 0 ? .1 : Math.max(0, (m._go || 0) - dt);
    const vx = went > .0004 ? (m.x - (m._px0 === undefined ? m.x : m._px0)) / Math.max(dt, .008) : 0; m._px0 = m.x; const body = Art.body(m, time, face, m._go > 0 ? Math.max(-1, Math.min(1, vx * .8)) : 0);
    if (m._go > 0 && !m.dead && !(my && my.hover)) this.tread(m, m._stride * 2, m.x, m.y + .02, 1);
    let act = 'idle', u = time * (my && my.hover ? .9 : .55) % 1;
    if (m.dead) { act = 'fall'; u = m._down / lasts(m.id, 'fall'); }
    else if (m._act) { const q = m._act.t / lasts(m.id, m._act.a); act = m._act.a === 'shoot' ? 'strike' : m._act.a === 'rise' ? 'fall' : m._act.a; u = m._act.a === 'rise' ? 1 - q : q; }
    else if (m._go > 0) { act = 'walk'; u = my && my.hover ? time * .9 % 1 /* the same beat as waiting, so the wings never skip */ : m._stride * (my ? .8 : 1) % 1; }
    const px = X(m.x, m.y), py = Y(m.x, m.y) + 9 * k, lit = this.heroLit, pulse = .5 + .5 * Math.sin(time * (lit ? 8 : 2.4)), side = Art.side(body);
    /* fighters step into the blow, casters are pushed back by their own spell; between blows the weight shifts from foot to foot */
    const hits = act === 'strike' && !m.dead, near = MELEE.has(m.id), v = u < at ? u / at * .4 : .4 + (u - at) / (1 - at) * .6, go = !hits ? 0 : v < .36 ? -2.6 * Math.sin(v / .36 * Math.PI / 2) : v < .42 ? -2.6 + (near ? 9.6 : 4.4) * (v - .36) / .06 : (near ? 7 : 1.8) * Math.max(0, 1 - (v - .42) / .42), sway = act === 'idle' ? Math.sin(time * 1.3) : 0, ox = (face * go + body.x + sway * .5) * k, lean = face * go * .012 + body.a + sway * .008;
    const here = my && !m.dead ? Art.mythHere(this) : 1; if (here <= .02) return; /* she is in the air, see art-myth.js */
    c.save(); if (here < 1) c.globalAlpha = here; if (m.dead && !(my && (my.hover || my.stays))) c.globalAlpha = Math.max(.45, 1 - Math.max(0, m._down - 1) * .4);
    const lift = my && my.hover && !m.dead && act !== 'fall' ? (5 - Math.sin(time * .9 * Math.PI * 2 - 1) * 1.7) * k /* she rises as the wings come down */ : 0; const rise = my && !my.hover ? Art.heroRise(m.id) * TALL * k : 0, gy = py - rise * .75; /* beasts stand on four feet: ring and shade lie between the near and the far ones */ Art.contact(c, px, gy, (my ? 21 : 16) * k, (my ? 7 : 5.6) * k + rise * .4);
    if (!m.dead) {
      c.globalCompositeOperation = 'lighter'; this.blob(col, px, gy, (18.5 + pulse * 2.5) * k, lit ? .7 : .3); c.globalCompositeOperation = 'source-over';
      c.strokeStyle = lit ? '#fff' : 'rgba(255,216,107,.75)'; c.lineWidth = 1.2 * k; c.beginPath(); c.ellipse(px, gy, 13.4 * k, 4.9 * k + rise * .45, 0, 0, TAU); c.stroke();
    }
    c.save(); c.translate(px + ox, py + k + body.y * k - lift); c.rotate(lean); c.scale(side * (1 + body.s), 1 - body.s); c.imageSmoothingQuality = 'high'; Art.heroFrame(c, m.id, act, hits && my && my.hold && u > at ? at + (1 - at) * Math.pow((u - at) / (1 - at), my.hold) : u, k); c.restore(); c.restore(); if (my && here === 1) Art.mythAir(this, c, m, px + ox, py - lift, k, side, act, u, time);
    const bw = 24 * k, y = py - (TALL + 9) * k, bh = 3.4 * k;
    if (m.dead) { /* how long until the return */
      const q = Math.max(0, m.respawn); c.font = `900 ${Math.max(11, 11 * k)}px ${this.headFont || 'Cinzel, serif'}`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#120a06'; c.fillStyle = '#ffd86b'; const t = Math.ceil(q) + 's'; c.strokeText(t, px, py - 18 * k); c.fillText(t, px, py - 18 * k); return;
    }
    if (this.simActive !== false || m.hp < 1) this.bar(px, y, bw, Math.max(3.5, bh), m.hp, m.hp < .35 ? 'low' : 'ally', m);
    if (this.heroPoints) { const a = img('u_up'); if (a) { const h = 15 * k, w = h * a.naturalWidth / a.naturalHeight; c.drawImage(a, px - w / 2, y - h - 2 * k - pulse * 3 * k, w, h); } }
  };
  /* is a tap on the hero? (css pixels on the board) */
  R.onHero = function (px, py) { const h = this.hero; if (!h || h.dead) return false; const x = this.sx(h.x, h.y) + this.pan.x, y = this.sy(h.x, h.y) + this.pan.y - 8 * this.scale / Art.TILE; return Math.abs(px - x) < Math.max(20, this.scale * .45) && Math.abs(py - y) < Math.max(24, this.scale * .6); };
  R.heroNear = function (px, py) { const h = this.hero; return h ? Math.hypot(px - this.sx(h.x, h.y) - this.pan.x, py - this.sy(h.x, h.y) - this.pan.y + 8 * this.scale / Art.TILE) : 1e9; };
  /* the exact spot on the board under a css pixel */
  R.worldAt = function (px, py) { const u = (px - this.pan.x - this.ox) / this.scale - .5, v = (py - this.pan.y - this.oy) / this.scale - .5; return this.portrait ? { x: v, y: u } : { x: u, y: v }; };

  /* ---------- blows and powers ---------- */
  const VOICE = { alchemist: 'breath', sunpriest: 'feather', alchemist0: 'roar', alchemist1: 'roar', marshal0: 'rockets', marshal1: 'dome', sunpriest0: 'smite', sunpriest1: 'rebirth',
    tempest: 'gust', necromancer: 'dust', engineer0: 'crystals', engineer1: 'heart', merchant0: 'wings', merchant1: 'wings', tempest0: 'whirl', tempest1: 'herd', necromancer0: 'moonfall', necromancer1: 'swarm' };
  const consume = R.consume;
  R.consume = function (sim) {
    const add = (f, life) => (this.feats || (this.feats = [])).push({ f, t: 0, life }), shout = (f, word, up) => { this._shoutAt = this.time; this._shout = { x: f.x, y: f.y - up, col: f.c, word, tilt: 0 }; };
    for (const f of sim.fxq) {
      if (f.k === 'hero') { add(f, Art.power(f) || f.own && Art.mythLife[f.id + f.i] ? Art.powerLife(f) : f.aim ? 1.15 : 1); if (f.aim) shout({ x: f.x, y: f.y, c: f.c }, f.name.toUpperCase(), 1.9); else shout(f, f.name.toUpperCase(), 2); OMW.Audio.play(f.own && VOICE[f.id + f.i] || (f.aim ? 'smite' : 'chain')); }
      else if (f.k === 'heroshot') { if (VOICE[f.id]) OMW.Audio.play(VOICE[f.id]); add(f, Art.mythShot && Art.mythShot.life[f.id] || f.wind + f.fly); }
      else if (f.k === 'herohit') { add(f, .3); if (f.id === 'marshal' || f.id === 'engineer') OMW.Audio.play('fist'); this.burst(f.x, f.y - .2, f.big ? '#fff2c0' : f.c, f.big ? 9 : 4, f.big ? 2.6 : 1.8, .045); if (f.big && this.opts.shake) this.shake = Math.max(this.shake, 2.5); }
      else if (f.k === 'moonburst') { add(f, .55); OMW.Audio.play('dust'); }
      else if (f.k === 'heroflag') { this.feats = (this.feats || []).filter(o => o.f.k !== 'heroflag'); add(f, 1.1); }
      else if (f.k === 'herorise') { add(f, .9); if (f.id === 'sunpriest') { this.playSheet('explosion', f.x, f.y, 3.2, .8, { dy: .2 }); OMW.Audio.play('rebirth'); } else if (f.id === 'necromancer') OMW.Audio.play('swarm'); this.burst(f.x, f.y, f.c, 22, 2.6, .08); }
      else if (f.k === 'herolevel') { add(f, 1.2); this.burst(f.x, f.y, '#ffd86b', 34, 3.2, .09); shout({ ...f, c: '#ffd86b' }, 'LEVEL ' + f.level, 1.6); OMW.Audio.play('chain'); }
      else if (f.k === 'herofall') { this.burst(f.x, f.y, f.c, 14, 2, .07); if (this.opts.shake) this.shake = Math.max(this.shake, 5); OMW.Audio.play('fell'); }
    }
    return consume.apply(this, arguments);
  };
  const pic = Art.pic = (c, n, x, y, h, rot, a) => { const im = img(n); if (!im) return; const w = h * im.naturalWidth / im.naturalHeight; c.save(); if (a !== undefined) c.globalAlpha *= Math.max(0, a); c.translate(x, y); if (rot) c.rotate(rot); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); };
  /* a ripple running out over the ground: brightest at its front, fading away inside, never a drawn line */
  const ring = (c, x, y, r, col, w, a) => { if (r <= 1 || a <= 0) return; const o = r + w * 1.5, k = Math.max(0, 1 - w * 5 / o), g = c.createRadialGradient(0, 0, 0, 0, 0, o); g.addColorStop(0, col + '00'); g.addColorStop(k, col + '00'); g.addColorStop(k + (1 - k) * .7, col + '88'); g.addColorStop(1, col + '00'); c.save(); c.globalAlpha = Math.min(1, a) * .7; c.fillStyle = g; c.translate(x, y); c.scale(1, .55); c.beginPath(); c.arc(0, 0, o, 0, Math.PI * 2); c.fill(); c.restore(); };
  /* a breath of light standing over a spot: no edges, no beam */
  const column = (c, x, y, w, h, col, a) => { h = Math.min(h, w * 5); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, '#fff6dccc'); g.addColorStop(.22, col + '99'); g.addColorStop(.6, col + '2c'); g.addColorStop(1, col + '00'); c.save(); c.globalAlpha = Math.max(0, a); c.fillStyle = g; c.translate(x, y - h * .3); c.scale(Math.max(.1, w * 1.5), Math.max(.1, h * .5)); c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill(); c.restore(); };
  /* the Meteor of the shop before its sheet is here; everything else is drawn by art-myth.js */
  const ARRIVE = {
    marshal(R, c, s, f, t, x, y) { for (let i = 0; i < 3; i++) { const bx = x + [0, .45, -.45][i] * s, by = y + [0, .3, -.25][i] * s, q = (t - i * .16) / f.fly; if (q > 0 && q < 1) { c.fillStyle = `rgba(0,0,0,${.4 * q})`; c.beginPath(); c.ellipse(bx, by, s * .4 * q, s * .2 * q, 0, 0, TAU); c.fill(); pic(c, 's_boulder', bx - (1 - q) * s * 2.2, by - (1 - q * q) * s * 5.5, s * .85, q * 5); } else if (q >= 1) pic(c, 's_rocks', bx, by, s * .5, 0, 1.6 - (q - 1) * .9); } }
  };
  const impacts = R.drawImpacts;
  R.drawImpacts = function (X, Y) {
    impacts.apply(this, arguments);
    const c = this.c, s = this.scale, now = this.time, dt = Math.max(0, Math.min(.05, now - (this._featAt === undefined ? now : this._featAt))); this._featAt = now;
    for (const o of this.feats || []) {
      const f = o.f, was = o.t, t = (o.t += dt), q = t / o.life; if (q >= 1) continue;
      const x = X(f.x, f.y), y = Y(f.x, f.y); c.save();
      if (f.k === 'hero' && f.own && Art.mythPower && Art.mythPower(this, c, s, f, t, x, y, X, Y, was)) { c.restore(); continue; }
      if (f.k === 'hero' && f.aim) {
        const own = Art.power(f), throwIt = () => ARRIVE[f.id](this, c, s, f, t, x, y, X(f.x0, f.y0), Y(f.x0, f.y0)); if (own) Art.powerOver(this, c, s, f, t, x, y, pic, throwIt); else throwIt(); c.globalCompositeOperation = 'lighter';
        if (was < f.fly && t >= f.fly) { this.burst(f.x, f.y, f.c, 30, 3.6, .1); if (this.opts.shake) this.shake = Math.max(this.shake, 7); }
        if (t > f.fly) { const p = (t - f.fly) / .45; if (p < 1) { c.globalAlpha = 1; this.blob('#ffffff', x, y, f.r * s * (.8 + p * .4), own ? Math.max(0, .5 - p * 1.6) : (1 - p) * .7); ring(c, x, y, f.r * s * (.3 + .8 * Math.sqrt(p)), f.c, s * (own ? .05 : .16) * (1 - p) + 1, (1 - p) * (own ? .45 : 1)); } }
      } else if (f.k === 'hero' && Art.power(f)) Art.powerOver(this, c, s, f, t, x, y, pic);
      else if (f.k === 'hero') {
        const wide = f.r >= 3 ? 9 : f.r; c.globalCompositeOperation = 'lighter'; column(c, x, y, s * .5 * (1 - q), s * 2.6, f.c, (1 - q) * .7);
        for (const d of [0, .14]) { const p = (t - d) / .65; if (p > 0 && p < 1) ring(c, x, y, wide * s * Math.sqrt(p), f.c, s * .14 * (1 - p) + 1.5, 1 - p); }
        c.globalAlpha = 1; this.blob(f.c, x, y, f.r * s, (1 - q) * .45); c.globalCompositeOperation = 'source-over'; pic(c, f.art, x, y - s * (1.35 + q * .5), s * .75 * Math.min(1, t / .12), 0, (1 - q) * 2.5);
      } else if (f.k === 'heroshot' && MYTH[f.id]) Art.mythShot(this, c, s, f, t, x, y, X, Y);
      else if (f.k === 'herohit') {
        c.globalCompositeOperation = 'lighter'; const r = s * (f.big ? .8 : .42) * (.5 + q * .7), yy = y - s * .25; this.blob(f.big ? '#fff2c0' : f.c, x, yy, r, (1 - q) * .32); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; if (!f.far && MELEE.has(f.id) && MYTH[f.id]) Art.mythPunch(this, c, s, f, q, x, yy); else if (!f.far && MELEE.has(f.id)) Art.swing(c, x - f.face * s * .22, yy, s * (f.big ? .62 : .46), f.face < 0 ? Math.PI : 0, q, f.big ? '#ffe2a6' : '#d4e0f0', f.big ? -1 : 1, .8); else { c.globalCompositeOperation = 'lighter'; Art.glint(c, x, yy, s * (f.big ? .5 : .3) * (.6 + q * .6), f.c, (1 - q) * .8, q * .6); }
      } else if (f.k === 'moonburst') Art.mythBurst(this, c, s, f, t, x, y);
      else if (f.k === 'heroflag') { ring(c, x, y, s * (.55 - .3 * Math.min(1, t * 3)), '#fff4c8', 2, 1 - q); pic(c, 'o_flag', x + s * .1, y - s * .45 - Math.max(0, .15 - t) * s * 4, s * .8, 0, (1 - q) * 3); }
      else { const col = f.k === 'herolevel' ? '#ffd86b' : f.c; c.globalCompositeOperation = 'lighter'; if (!(MYTH[f.id] && f.k === 'herorise')) column(c, x, y, s * .6 * (1 - q * .7), s * 4.5, col, (1 - q) * .9); for (const d of [0, .2]) { const p = (t - d) / .7; if (p > 0 && p < 1) ring(c, x, y, s * 1.5 * Math.sqrt(p), col, s * .1 * (1 - p) + 1, 1 - p); } }
      c.restore();
    }
    this.feats = (this.feats || []).filter(o => o.t < o.life);
    if (this.heroAim) { /* what the power will cover */
      const a = this.heroAim, x = X(a.x, a.y), y = Y(a.x, a.y), r = a.r * s; c.save(); c.globalAlpha = .22; c.fillStyle = a.c; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.globalAlpha = 1; c.strokeStyle = '#120a06'; c.lineWidth = 5; c.stroke(); c.strokeStyle = a.c; c.lineWidth = 2.5; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([r * .3, r * .4]); c.lineDashOffset = -now * 30; c.beginPath(); c.arc(x, y, r * .8, 0, TAU); c.stroke(); c.restore();
    }
  };
  /* where an order can go: the whole road glows */
  const decals = R.drawDecals;
  R.drawDecals = function (X, Y) {
    decals.apply(this, arguments);
    const q = this.squadLit; /* the circle inside which a barracks may plant its flag, and the road in it */
    if (q) {
      const c = this.c, p = {}, X = this.sx(q.t.x, q.t.y), Y = this.sy(q.t.x, q.t.y); let on = false;
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
      let last = 0; for (const [d, x, y] of OMW.MAP.spots) { if (Math.hypot(x - q.t.x, y - q.t.y) > q.r) { on = false; continue; } if (Math.abs(d - last) > .15) on = false; last = d; c[on ? 'lineTo' : 'moveTo'](this.sx(x, y), this.sy(x, y)); on = true; }
      c.strokeStyle = '#ffd86b'; c.globalAlpha = .26 + .12 * Math.sin(this.time * 6); c.lineWidth = this.scale * .95; c.stroke(); c.globalAlpha = .9; c.strokeStyle = '#fff4c8'; c.lineWidth = 2; c.setLineDash([9, 8]); c.lineDashOffset = -this.time * 22; c.stroke();
      c.setLineDash([]); c.globalAlpha = .6; c.beginPath(); c.arc(X, Y, q.r * this.scale, 0, Math.PI * 2); c.stroke();
      /* the flag as it stands now */
      const f = img('o_flag'); if (f && q.at) { const h = this.scale * .62, w = h * f.naturalWidth / f.naturalHeight; c.globalAlpha = 1; c.drawImage(f, this.sx(q.at.x, q.at.y) - w * .12, this.sy(q.at.x, q.at.y) - h * .92, w, h); }
      c.restore();
    }
    /* the way the commander is taking, and a turning ring while waiting for an order */
    const c = this.c, h = this.hero, s = this.scale; if (!h || h.dead) return;
    if (h.march && h._way && h._way.length) {
      const end = h._way[h._way.length - 1], col = OMW.COMMANDERS[h.id].color; c.save(); c.lineCap = c.lineJoin = 'round';
      c.beginPath(); c.moveTo(X(h.x, h.y), Y(h.x, h.y)); for (const p of h._way) c.lineTo(X(p.x, p.y), Y(p.x, p.y));
      c.setLineDash([2, s * .28]); c.lineDashOffset = -this.time * 26; c.strokeStyle = '#1a0f08a0'; c.lineWidth = s * .17; c.stroke(); c.strokeStyle = '#fff0b8'; c.lineWidth = s * .1; c.stroke(); c.setLineDash([]);
      const q = .5 + .5 * Math.sin(this.time * 7); c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.ellipse(X(end.x, end.y), Y(end.x, end.y) + s * .1, s * (.3 + q * .08), s * (.17 + q * .05), 0, 0, Math.PI * 2); c.stroke(); c.restore();
    }
    if (!this.heroLit) return;
    c.save(); c.translate(X(h.x, h.y), Y(h.x, h.y) + s * .12); c.strokeStyle = '#fff4c8'; c.lineWidth = 2.5; c.globalAlpha = .9;
    for (const [r, v] of [[.75, 1], [1.05, -.7]]) { c.setLineDash([s * .22, s * .2]); c.lineDashOffset = this.time * 30 * v; c.beginPath(); c.ellipse(0, 0, r * s, r * s * .62, 0, 0, Math.PI * 2); c.stroke(); c.strokeStyle = this.heroLit; }
    c.restore();
  };
  const clear = R.clearFx; R.clearFx = function () { this.feats = []; this.heroAim = null; return clear.apply(this, arguments); };
})();
