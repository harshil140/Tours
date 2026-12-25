'use strict';
/* === attacks made of light === beams, flying shots and gusts from see-through sheets (tools/slice_attacks.py).
   Each one stands in for the older drawing of the same attack; the hits themselves are played by art-sheets.js. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, rand = (a, b) => a + Math.random() * (b - a);
  /* name: [cell width, height (of 512), frames] */
  const SHOT = { fire: [415, 160, 6], gas: [415, 160, 6], frost: [328, 199, 5], venom: [409, 155, 6], soul: [410, 186, 5], wind: [433, 211, 7] };
  const img = n => Art.img(n);

  /* a stretch of beam laid from one point to another. `wide`: height of the painted row in pixels; the row (and the piece of it) changes `rate` times a second, or slides along by `flow` */
  R.strip = function (name, x1, y1, x2, y2, wide, T, o = {}) {
    const im = img('b_' + name); if (!im) return false;
    const c = this.c, len = Math.hypot(x2 - x1, y2 - y1); if (len < 1) return true;
    const W = im.naturalWidth, h = im.naturalHeight / 6, seed = o.seed || 0, n = Math.floor(T * (o.rate || 12) + seed * 7.3), need = Math.min(W, Math.max(24, len / wide * h)), room = W - need;
    const from = o.flow ? ((T * o.flow * h + seed * 131) % Math.max(1, room) + room) % Math.max(1, room) : Math.abs(Math.sin(n * 12.9898 + seed * 4.1) * 43758.5453) % 1 * room;
    c.save(); c.translate(x1, y1); c.rotate(Math.atan2(y2 - y1, x2 - x1)); if (n % 2 && !o.flow) c.scale(1, -1); c.globalAlpha *= o.a === undefined ? 1 : o.a;
    c.drawImage(im, from, (n % 6) * h, need, h, 0, -wide / 2, len, wide); c.restore(); return true;
  };

  /* ---------- lightning ---------- a hair of light that never stands still, forking from foe to foe */
  const beams = R.drawBeams;
  R.drawBeams = function (sim, run, X, Y, T) {
    if (!img('b_tesla')) return beams.apply(this, arguments);
    const c = this.c, s = this.scale, k = s / Art.TILE, latest = new Map();
    for (const b of sim.beams) if (run.towers.includes(b.tower)) latest.set(b.tower, b);
    for (const b of latest.values()) {
      const t = b.tower, clock = sim.active ? sim.time : T; let x = X(t.x, t.y), y = Y(t.x, t.y) + Art.muzzle(t.type) * k, i = 0;
      c.save(); c.globalCompositeOperation = 'lighter'; this.blob(b.c, x, y, 11 * k, .5);
      for (const n of b.nodes) {
        if (n.e.dead) continue; const px = X(n.e.x, n.e.y), py = Y(n.e.x, n.e.y) - (n.e.def.fly ? 0 : 4 * k), first = !i++;
        c.globalCompositeOperation = 'source-over'; this.strip('tesla', x, y, px, py, s * (first ? .95 : .72), clock, { rate: 15, seed: t.id + i, a: first ? 1 : .85 });
        c.globalCompositeOperation = 'lighter'; this.strip('tesla', x, y, px, py, s * (first ? .7 : .55), clock, { rate: 11, seed: t.id + i + 9, a: .55 });
        this.blob(b.c, px, py, (n.crit ? 15 : 10) * k, .34); x = px; y = py;
        const at = this._zap || (this._zap = new WeakMap()); if (!(this.time - at.get(n.e) < .42) && this.playSheet) { at.set(n.e, this.time); this.playSheet('zap', n.e.x, n.e.y, n.crit ? 1.5 : 1.1, .42, { dy: .2 }); }
      }
      c.restore();
    }
  };

  /* ---------- sunbeams and gusts ---------- */
  const strike = R.strikeFx;
  R.strikeFx = function (f) {
    if (f.k === 'ray' && img('b_sun')) {
      const l = this.rays || (this.rays = []); if (l.length < 60) l.push({ x: f.x, y: f.y, x2: f.x2, y2: f.y2, w: f.w, cold: f.c === '#bff4ff', mz: f.mz === undefined ? -19 : f.mz, life: f.life + .05, t: 0 });
      if (Math.random() < .3) this.playSheet('sun', f.x2, f.y2, .8 + f.w * .7, .6, { dy: .2 }); return;
    }
    if (f.k === 'gust' && img('q_wind')) { const l = this.gusts || (this.gusts = []); if (l.length < 12) l.push({ x: f.x, y: f.y, r: f.r, fire: f.c === '#ffa04a', t: 0, life: .8, a: rand(0, 7) }); if (f.c === '#ffa04a') for (let i = 0; i < 4; i++) { const a = rand(0, 7), d = f.r * rand(.3, .85); this.playSheet('burn', f.x + Math.cos(a) * d, f.y + Math.sin(a) * d * .8, 1.1, .5, { t: -i * .06, dy: .2 }); } return; }
    if (f.k === 'storm' && img('b_tesla')) { const l = this.forks || (this.forks = []); if (l.length < 16) l.push({ x: f.x, y: f.y, t: 0, life: .42, a: Math.random() * 9 }); return; }
    return strike.apply(this, arguments);
  };
  const tendril = R.drawTendril;
  R.drawTendril = function (x1, y1, x2, y2, color, k, T) {
    const c = this.c; if (!img('b_drain')) return tendril.apply(this, arguments);
    c.save(); this.strip('drain', x1, y1, x2, y2, this.scale * .95, T, { rate: 8, flow: 9, a: Math.min(1, k * 1.7) }); c.globalCompositeOperation = 'lighter'; this.strip('drain', x1, y1, x2, y2, this.scale * .7, T, { rate: 7, flow: 13, seed: 3, a: Math.min(1, k * 1.7) * .6 }); c.restore();
  };

  /* ---------- in flight ---------- kind: [sheet, length in tiles, frames a second, where the head sits along the picture] */
  const FLY = { flame: ['fire', 1.5, 16, .9], plaguefire: ['gas', 1.5, 16, .9], frost: ['frost', 1.35, 12, .92], venom: ['venom', 1.45, 14, .95], bone: ['soul', 1.25, 12, .86] };
  R.dart = function (name, x, y, a, wide, f, head, alpha, stretch) {
    const im = img('q_' + name), m = SHOT[name]; if (!im || !m) return; const c = this.c, iw = im.naturalWidth / m[2], h = wide * m[1] / m[0];
    c.save(); c.translate(x, y); c.rotate(a); c.scale(stretch || 1, Math.cos(a) < 0 ? -1 : 1); c.globalAlpha *= alpha; c.drawImage(im, iw * (Math.floor(f) % m[2]), 0, iw, im.naturalHeight, -wide * head, -h / 2, wide, h); c.restore();
  };
  const shots = R.drawShots;
  R.drawShots = function (sim, X, Y, T) {
    const rest = Object.create(sim), mine = []; rest.shots = sim.shots.filter(p => { const d = FLY[p.kind]; if (d && img('q_' + d[0])) { mine.push(p); return false; } return true; });
    const c = this.c, s = this.scale, dt = Math.max(0, Math.min(.05, T - (this._attAt === undefined ? T : this._attAt))); this._attAt = T;
    for (const g of this.gusts || []) { /* the wind leaves the spire on four sides and rolls outwards along the ground */
      g.t += dt; const q = g.t / g.life; if (q >= 1) continue; const x = X(g.x, g.y), y = Y(g.x, g.y), d = g.r * s * (.18 + .5 * (1 - Math.pow(1 - q, 2)));
      c.save(); c.translate(x, y); c.scale(1, .74); for (let i = 0; i < 4; i++) { const a = g.a + i * Math.PI / 2 + q * .9; this.dart('wind', Math.cos(a) * d, Math.sin(a) * d, a + 1.15, g.r * s * (.62 + q * .25), q * 7, .5, .95 * Math.min(1, q * 6)); } c.restore();
    }
    if (this.gusts) this.gusts = this.gusts.filter(g => g.t < g.life);
    for (const p of this.rays || []) {
      p.t += dt; const q = p.t / p.life; if (q >= 1) continue; const x = X(p.x, p.y), y = Y(p.x, p.y) + p.mz * s / Art.TILE, tx = X(p.x2, p.y2), ty = Y(p.x2, p.y2), a = Math.min(1, (1 - q) * 3) * (.5 + .4 * p.w), n = p.cold ? 'prism' : 'sun';
      c.save(); this.strip(n, x, y, tx, ty, s * (.42 + .5 * p.w), T, { rate: 9, flow: 1.4, seed: p.x + p.x2, a: a * .8 }); c.globalCompositeOperation = 'lighter'; this.strip(n, x, y, tx, ty, s * (.24 + .3 * p.w), T, { rate: 9, flow: 2.2, a: a * .6 }); this.blob(p.cold ? '#bff4ff' : '#ffdf8a', tx, ty, s * (.2 + .2 * p.w), .35 * a); this.blob('#fff3cc', x, y, s * .16, .5 * a); c.restore();
    }
    if (this.rays) this.rays = this.rays.filter(p => p.t < p.life);
    for (const b of this.forks || []) { /* a dark wisp of cloud, and lightning straight down out of it */
      b.t += dt; const q = b.t / b.life; if (q >= 1) continue; const x = X(b.x, b.y), y = Y(b.x, b.y), up = s * 1.75;
      c.save(); c.globalAlpha = Math.min(1, q * 8) * (1 - q * q) * .55; for (const [dx, dy, r] of [[-.24, .04, .2], [0, -.06, .27], [.25, .03, .19]]) Art.smoke(c, x + dx * s, y - up + dy * s, r * s, '#4a5478', .8, b.a + dx * 9);
      c.globalAlpha = q < .7 ? 1 : (1 - q) / .3; this.strip('tesla', x, y - up, x, y, s * .8, T, { rate: 16, seed: b.a }); c.globalCompositeOperation = 'lighter'; this.strip('tesla', x + s * .06, y - up, x, y, s * .6, T, { rate: 13, seed: b.a + 3 }); this.blob('#b8c8ff', x, y - up, s * .3, .5 * (1 - q)); c.restore();
    }
    if (this.forks) this.forks = this.forks.filter(b => b.t < b.life);
    for (const p of mine) {
      const [name, wide, rate, head] = FLY[p.kind], mz = Art.muzzle(p.tower.type) * s / Art.TILE, x0 = X(p.tower.x, p.tower.y), y0 = Y(p.tower.x, p.tower.y) + mz, tx = X(p.tx, p.ty), ty = Y(p.tx, p.ty);
      const whole = Math.hypot(p.tx - p.tower.x, p.ty - p.tower.y) || 1, q = 1 - Math.min(1, Math.hypot(p.tx - p.x, p.ty - p.y) / whole), arc = p.kind === 'venom' || p.kind === 'bone' ? s * Math.min(.6, .2 + whole * .15) : 0;
      const at = u => [x0 + (tx - x0) * u, y0 + (ty - y0) * u - Math.sin(Math.PI * u) * arc], [x, y] = at(q), [bx, by] = at(Math.max(0, q - .06)), [fx, fy] = at(Math.min(1, q + .06)), a = Math.atan2(fy - by, fx - bx), out = Math.min(1, .35 + q * whole * 1.3);
      if (p.kind === 'flame' || p.kind === 'plaguefire') { c.save(); c.globalCompositeOperation = 'lighter'; this.blob(p.kind === 'flame' ? '#ff7a2a' : '#7ac030', x, y, s * .3, .32); c.restore(); }
      /* it leaves the weapon short and is drawn out as it flies */
      this.dart(name, x, y, a, wide * s, T * rate + p.tower.id * 3, head, 1, out * (p.kind === 'venom' ? 1 + .3 * Math.sin(Math.PI * q) : 1));
    }
    return shots.call(this, rest, X, Y, T);
  };
  const clear = R.clearFx; R.clearFx = function () { this.rays = []; this.gusts = []; this.forks = []; return clear.apply(this, arguments); };
})();
