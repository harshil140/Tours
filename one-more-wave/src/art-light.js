'use strict';
/* === attacks made of light === beams, flying shots and gusts from see-through sheets (tools/slice_attacks.py).
   Each one stands in for the older drawing of the same attack; the hits themselves are played by art-sheets.js. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, rand = (a, b) => a + Math.random() * (b - a);
  /* name: [cell width, height (of 512), frames] */
  const SHOT = { fire: [415, 160, 6], gas: [415, 160, 6], frost: [328, 199, 5], soul: [410, 186, 5], wind: [433, 211, 7] };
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
    if (f.k === 'storm' && img('b_tesla')) { const l = this.forks || (this.forks = []); if (l.length < 16) l.push({ x: f.x, y: f.y, t: 0, life: .42, a: Math.random() * 9 }); return; }
    return strike.apply(this, arguments);
  };
  const tendril = R.drawTendril;
  R.drawTendril = function (x1, y1, x2, y2, color, k, T) {
    const c = this.c; if (!img('b_drain')) return tendril.apply(this, arguments);
    c.save(); this.strip('drain', x1, y1, x2, y2, this.scale * .95, T, { rate: 8, flow: 9, a: Math.min(1, k * 1.7) }); c.globalCompositeOperation = 'lighter'; this.strip('drain', x1, y1, x2, y2, this.scale * .7, T, { rate: 7, flow: 13, seed: 3, a: Math.min(1, k * 1.7) * .6 }); c.restore();
  };

  /* ---------- in flight ---------- every tower that throws something throws a shard, straight from its muzzle to the foe.
     kind: [facets from light to deep, length and width in tiles, sheet burning round it, its length, its strength] */
  const CUT = {
    venom: [['#c9f58a', '#4fae3a', '#1f7030', '#0b3a1c'], 1.05, .27],
    plaguefire: [['#f0ff9a', '#a2cc2a', '#547c14', '#24400a'], .85, .24, 'gas', 1.4, .85],
    plaguecrypt: [['#eefac0', '#9cc85c', '#4a7434', '#1e3a1e'], .8, .2, 'soul', 1.2, .4],
    bone: [['#fffbec', '#d9cda8', '#94845f', '#4d4260'], .8, .2, 'soul', 1.2, .6],
    flame: [['#fff2b8', '#ff9a34', '#c8421a', '#5e1608'], .8, .22, 'fire', 1.45, .95],
    midas: [['#fff6c4', '#f4c23c', '#b07a14', '#5c3a06'], .75, .21],
    bolt: [['#ffffff', '#c3ccd6', '#717c8a', '#343c48'], .5, .17],
    mortar: [['#ffd9a0', '#8a7068', '#4a3c3c', '#1e1719'], .62, .34],
    goldcannon: [['#fff3b0', '#e8b030', '#96640e', '#4a2e06'], .66, .34]
  }, cut = {};
  /* a long crystal with its tip to the right: four facets, light from above, a bright ridge, and the rear melting away */
  const gem = name => {
    if (cut[name]) return cut[name]; const v = document.createElement('canvas'), g = v.getContext('2d'), [hi, mid, low, deep] = CUT[name][0]; v.width = 256; v.height = 80;
    const face = (pts, from, to, a) => { const q = g.createLinearGradient(0, 0, 256, 0); q.addColorStop(0, from + '00'); q.addColorStop(.3, from + 'b0'); q.addColorStop(.62, to + a); q.addColorStop(1, to + a); g.fillStyle = q; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); };
    const T = [252, 40], U = [176, 8], D = [160, 72], B = [2, 44], M = [150, 36];
    face([B, U, T, D], deep, deep, 'f0');                              /* a dark body keeps it readable on snow and sand */
    face([[14, 42], [174, 13], [244, 39], M], low, mid, 'ec'); face([[90, 29], [174, 13], [212, 27], M], mid, hi, 'c8');
    face([[14, 45], M, [244, 41], [161, 66]], deep, low, 'ec'); face([[110, 57], M, [196, 40], [161, 66]], low, mid, '90');
    const e = g.createLinearGradient(20, 0, 250, 0); e.addColorStop(0, hi + '00'); e.addColorStop(.6, hi + 'd0'); e.addColorStop(1, hi); g.strokeStyle = e; g.lineWidth = 2.2; g.lineJoin = 'round'; g.beginPath(); g.moveTo(20, 42); g.lineTo(150, 36); g.lineTo(247, 40); g.stroke(); g.lineWidth = 1.6; g.beginPath(); g.moveTo(40, 38); g.lineTo(175, 12); g.lineTo(247, 39); g.stroke();
    return (cut[name] = v);
  };
  R.shard = function (name, x, y, a, T, seed, grow) {
    const d = CUT[name], im = gem(name), c = this.c, s = this.scale, L = d[1] * s, H = d[2] * s, base = c.globalAlpha, col = d[0][1];
    if (d[3]) this.dart(d[3], x, y, a, d[4] * s, T * 15 + seed, .93, d[5], grow);
    c.save(); c.translate(x, y); c.rotate(a);
    /* its wake: a straight, fading streak and a few splinters */
    c.save(); c.globalCompositeOperation = 'lighter'; this.blob(col, -L * .3, 0, H * 1.5, .3); c.restore();
    const w = c.createLinearGradient(-L * 2 * grow, 0, -L * .4, 0); w.addColorStop(0, col + '00'); w.addColorStop(1, col + '78'); c.fillStyle = w; c.beginPath(); c.moveTo(-L * 2 * grow, 0); c.lineTo(-L * .4, -H * .3); c.lineTo(-L * .4, H * .3); c.closePath(); c.fill();
    if (name === 'bolt') { /* an iron head on an ash shaft with three feathers */
      c.lineCap = 'round'; c.strokeStyle = '#2a1a0e'; c.lineWidth = s * .062; c.beginPath(); c.moveTo(-L * 1.7, 0); c.lineTo(-L * .5, 0); c.stroke(); c.strokeStyle = '#b98a54'; c.lineWidth = s * .036; c.stroke();
      for (const m of [-1, 1]) { c.fillStyle = m < 0 ? '#c8463c' : '#7e2026'; c.beginPath(); c.moveTo(-L * 1.32, 0); c.lineTo(-L * 1.56, m * s * .085); c.lineTo(-L * 1.86, m * s * .085); c.lineTo(-L * 1.7, 0); c.closePath(); c.fill(); }
    } else for (let i = 0; i < 3; i++) { const q = (T * 3.1 + i / 3 + seed * .37) % 1, z = 1 - q * .7; c.globalAlpha = base * (1 - q) * .8; c.drawImage(im, -L * (.75 + q * .95), (i - 1) * H * (.34 + q * .5) - H * .14 * z, L * .3 * z, H * .28 * z); }
    c.globalAlpha = base; c.drawImage(im, -L, -H / 2, L, H); c.restore();
  };
  R.dart = function (name, x, y, a, wide, f, head, alpha, stretch) {
    const im = img('q_' + name), m = SHOT[name]; if (!im || !m) return; const c = this.c, iw = im.naturalWidth / m[2], h = wide * m[1] / m[0];
    c.save(); c.translate(x, y); c.rotate(a); c.scale(stretch || 1, Math.cos(a) < 0 ? -1 : 1); c.globalAlpha *= alpha; c.drawImage(im, iw * (Math.floor(f) % m[2]), 0, iw, im.naturalHeight, -wide * head, -h / 2, wide, h); c.restore();
  };
  const shots = R.drawShots;
  R.drawShots = function (sim, X, Y, T) {
    const rest = Object.create(sim), mine = []; rest.shots = sim.shots.filter(p => { if (CUT[p.kind] || p.kind === 'frost') { mine.push(p); return false; } return true; });
    const c = this.c, s = this.scale, dt = Math.max(0, Math.min(.05, T - (this._attAt === undefined ? T : this._attAt))); this._attAt = T;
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
      const name = CUT[p.tower.type] ? p.tower.type : p.kind, x0 = X(p.tower.x, p.tower.y), y0 = Y(p.tower.x, p.tower.y) + Art.muzzle(p.tower.type) * s / Art.TILE, tx = X(p.tx, p.ty), ty = Y(p.tx, p.ty);
      const whole = Math.hypot(p.tx - p.tower.x, p.ty - p.tower.y) || 1, q = 1 - Math.min(1, Math.hypot(p.tx - p.x, p.ty - p.y) / whole);
      const x = x0 + (tx - x0) * q, y = y0 + (ty - y0) * q, a = Math.atan2(ty - y0, tx - x0), out = Math.min(1, (p.kind === 'frost' ? .35 : .3) + q * whole * 1.3);
      /* the user prefers the frost tower's painted ice and breath as it is */
      if (p.kind === 'frost') this.dart('frost', x, y, a, 1.35 * s, T * 12 + p.tower.id * 3, .92, 1, out); else this.shard(name, x, y, a, T, p.tower.id * 3, out);
    }
    return shots.call(this, rest, X, Y, T);
  };
  const clear = R.clearFx; R.clearFx = function () { this.rays = []; this.forks = []; return clear.apply(this, arguments); };
})();
