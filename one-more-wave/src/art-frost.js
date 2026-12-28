'use strict';
/* === ice === a frozen enemy stands in a burst of crystals that shoots up, trembles and shatters; the Frost Bomb also ices the road and creeps in from the edges of the screen */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW;
  const clock = r => r.simT === undefined ? r.time : r.simT, S = 128;
  const rng = seed => { let s = seed * 9301 + 49297; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };
  const sheet = (w, h, draw) => { const v = document.createElement('canvas'); v.width = w; v.height = h; draw(v.getContext('2d')); return v; };
  /* one crystal: a dark side, a light side and a white edge */
  function spike(g, x, y, a, len, w) {
    g.save(); g.translate(x, y); g.rotate(a); const p = (pts, col) => { g.beginPath(); pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); g.closePath(); g.fillStyle = col; g.fill(); };
    const s = len * .72, body = [[-w, 0], [-w * .86, -s], [0, -len], [w * .86, -s], [w, 0]];
    p(body, '#2f86c4'); const q = g.createLinearGradient(0, -len, 0, 0); q.addColorStop(0, '#f4fdff'); q.addColorStop(.5, '#a8e4fb'); q.addColorStop(1, '#5fb8e8'); p([[-w, 0], [-w * .86, -s], [0, -len], [w * .12, -s * .9], [w * .1, 0]], q); p([[w * .1, 0], [w * .12, -s * .9], [w * .86, -s], [w, 0]], '#5aaee0c0');
    g.strokeStyle = '#ffffffd0'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-w * .86, -s); g.lineTo(0, -len); g.lineTo(w * .12, -s * .9); g.lineTo(w * .1, -2); g.stroke(); g.strokeStyle = '#1f5f98a0'; g.lineWidth = 1; g.beginPath(); body.forEach((b, i) => g[i ? 'lineTo' : 'moveTo'](b[0], b[1])); g.stroke(); g.restore();
  }
  let fronts, backs, pools;
  function make() {
    const fan = (seed, n, y, spread, len, wide) => sheet(S * 2, S, g => { const r = rng(seed), l = []; for (let i = 0; i < n; i++) { const q = (i + .5) / n * 2 - 1; l.push([S + q * S * .66 + (r() - .5) * 8, y - (1 - Math.abs(q)) * -8, q * spread + (r() - .5) * .22, len * (.62 + r() * .5) * (1 - Math.abs(q) * .18), wide * (.7 + r() * .6)]); } l.sort((a, b) => Math.abs(b[0] - S) - Math.abs(a[0] - S)); for (const q of l) spike(g, ...q); });
    fronts = [1, 2, 3].map(i => fan(i * 7, 11, S - 14, 1.15, 44, 9)); backs = [1, 2, 3].map(i => fan(i * 13, 8, S - 22, .85, 74, 11));
    /* a sheet of ice on the ground, with cracks and a frosted rim */
    pools = [1, 2, 3].map(i => sheet(S * 2, S, g => {
      const r = rng(i * 31), pts = []; for (let j = 0; j < 17; j++) { const a = j / 17 * TAU, d = j % 2 ? .56 + r() * .16 : .8 + r() * .18; pts.push([S + Math.cos(a) * S * d, S / 2 + Math.sin(a) * S / 2 * d]); }
      const path = z => { g.beginPath(); pts.forEach(([x, y], j) => g[j ? 'lineTo' : 'moveTo'](S + (x - S) * z, S / 2 + (y - S / 2) * z)); g.closePath(); };
      g.fillStyle = '#dff6ff70'; path(1); g.fill(); const q = g.createLinearGradient(0, 0, S * 2, S); q.addColorStop(0, '#e8fbffd8'); q.addColorStop(.5, '#9fdcf4b8'); q.addColorStop(1, '#d4f3ffd0'); g.fillStyle = q; path(.82); g.fill(); g.strokeStyle = '#ffffffc0'; g.lineWidth = 1.6; g.stroke();
      g.strokeStyle = '#4f9cc890'; g.lineWidth = 1.2; for (let j = 0; j < 6; j++) { let x = S, y = S / 2, a = j / 6 * TAU + r(); g.beginPath(); g.moveTo(x, y); for (let m = 0; m < 4; m++) { a += (r() - .5) * .9; x += Math.cos(a) * 17; y += Math.sin(a) * 8; g.lineTo(x, y); } g.stroke(); }
    }));
  }
  /* 0..1.. how far the ice has grown; it shoots up a little too far, and shakes before it breaks */
  function grown(r, e) {
    const T = clock(r); if (!(e.frozen > 0)) return 0; if (e._ice === undefined || T < e._ice) e._ice = T;
    const t = (T - e._ice) / .24; return t >= 1 ? 1 : 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * .3;
  }
  const jolt = (e, T, k) => e.frozen < .6 ? Math.sin(T * 70 + e.id) * k * .9 * (1 - e.frozen / .6) : 0;
  function lay(r, e, pic, px, foot, W, k, g, drop) { const w = (W * .82 + 17) * k, h = w / 2 * g; r.c.drawImage(pic, px - w / 2 + jolt(e, clock(r), k), foot + drop * k - h * .9, w, h); }
  R.iceBack = function (e, px, foot, W, k) {
    const g = grown(this, e);
    if (!g) { if (e._ice !== undefined) { e._ice = undefined; this.burst(e.x, e.y, '#dff8ff', 10, 2.2, .07); this.burst(e.x, e.y, '#7fd0f4', 6, 1.5, .06); } return; }
    if (!fronts) make(); const w = (W * 1.15 + 26) * k; this.c.globalAlpha = .9; this.c.drawImage(pools[e.id % 3], px - w / 2, foot - w * .24, w, w / 2); this.c.globalAlpha = 1; lay(this, e, backs[e.id % 3], px, foot, W, k, g, 0);
  };
  R.iceFront = function (e, px, foot, W, k) { const g = grown(this, e); if (g && fronts) { this.c.globalAlpha = .94; lay(this, e, fronts[e.id % 3], px, foot, W * .94, k, g, 1.5); this.c.globalAlpha = 1; } };

  /* ---------- the Frost Bomb ---------- */
  const eat = R.consume, wipe = R.clearFx, bodies = R.drawFallen, top = R.drawImpacts;
  R.consume = function (sim) {
    for (const f of sim.fxq) if (f.k === 'frostbomb') {
      const r = rng(sim.enemies.length + 5), at = sim.enemies.filter(e => !e.dead && e.frozen > 0).slice(0, 50).map(e => [e.x, e.y + .12, .75 + e.def.size * 1.3 + r() * .2, Math.floor(r() * 3)]); /* ice under those it caught, nowhere else */
      this.bomb = { t0: clock(this), life: f.left, at };
    }
    return eat.apply(this, arguments);
  };
  R.clearFx = function () { this.bomb = null; return wipe && wipe.apply(this, arguments); };
  const strength = r => { const b = r.bomb; if (!b) return 0; const t = clock(r) - b.t0; if (t < 0 || t > b.life + .7) { r.bomb = null; return 0; } return Math.min(1, t / .3, (b.life + .7 - t) / .9); };
  R.drawFallen = function (X, Y) {
    const q = strength(this);
    if (q) { if (!fronts) make(); const c = this.c, s = this.scale; c.globalAlpha = q * .85; for (const [x, y, z, i] of this.bomb.at) { const px = X(x, y), py = Y(x, y), w = z * s * (1.1 + q * .5); if (px > -w && px < this.W + w && py > -w && py < this.H + w) c.drawImage(pools[i], px - w / 2, py - w / 4, w, w / 2); } c.globalAlpha = 1; }
    return bodies && bodies.apply(this, arguments);
  };
  /* frost on the glass: feathery white at the rim, shards pointing inwards; kept in a half-size picture */
  let rim;
  function glass(W, H) {
    const w = Math.ceil(W / 2), h = Math.ceil(H / 2); if (rim && rim.width === w && rim.height === h) return rim;
    return (rim = sheet(w, h, g => {
      const r = rng(77), m = Math.min(w, h), band = m * .15;
      for (const [x0, y0, x1, y1, a, b, cw, ch] of [[0, 0, 0, band, 0, 0, w, band], [0, h, 0, h - band, 0, h - band, w, band], [0, 0, band, 0, 0, 0, band, h], [w, 0, w - band, 0, w - band, 0, band, h]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, '#e4f8ffd8'); q.addColorStop(.45, '#aee2fa60'); q.addColorStop(1, '#8fd4f800'); g.fillStyle = q; g.fillRect(a, b, cw, ch); }
      const L = 2 * (w + h), n = Math.round(L / (m * .055));
      for (let i = 0; i < n; i++) {
        let d = (i + r() * .8) / n * L, x, y, a; if (d < w) { x = d; y = 0; a = Math.PI / 2; } else if ((d -= w) < h) { x = w; y = d; a = Math.PI; } else if ((d -= h) < w) { x = w - d; y = h; a = -Math.PI / 2; } else { x = 0; y = h - (d - w); a = 0; }
        const corner = 1 - Math.min(1, Math.min(x + y, w - x + y, x + h - y, w - x + h - y) / (m * .5)), len = m * (.04 + r() * .07 + corner * .15), wd = m * (.012 + r() * .02 + corner * .014); a += (r() - .5) * 1.1;
        const tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len, nx = -Math.sin(a) * wd, ny = Math.cos(a) * wd, ox = -Math.cos(a) * 6, oy = -Math.sin(a) * 6;
        g.fillStyle = '#c4ecfcd0'; g.beginPath(); g.moveTo(x + nx + ox, y + ny + oy); g.lineTo(tx, ty); g.lineTo(x + ox, y + oy); g.fill(); g.fillStyle = '#f6fdffe8'; g.beginPath(); g.moveTo(x - nx + ox, y - ny + oy); g.lineTo(tx, ty); g.lineTo(x + ox, y + oy); g.fill();
      }
    }));
  }
  R.drawImpacts = function (X, Y) {
    top.apply(this, arguments); const q = strength(this); if (!q) return;
    const c = this.c, t = clock(this) - this.bomb.t0, W = this.W, H = this.H, out = (1 - q) * .16; c.globalAlpha = q; c.drawImage(glass(W, H), -W * out, -H * out, W * (1 + 2 * out), H * (1 + 2 * out));
    if (t < .4) { c.globalAlpha = (1 - t / .4) * .5; c.fillStyle = '#d4f2ff'; c.fillRect(0, 0, W, H); } c.globalAlpha = 1;
  };

  /* ---------- the Frost tower ---------- powder snow, cold breath and clear shards instead of drawn hoops */
  let puffs, flakes, rime;
  function soft() {
    puffs = [1, 2, 3].map(i => sheet(S, S, g => { const r = rng(i * 17); for (let j = 0; j < 15; j++) { const a = r() * TAU, d = r() * 32, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * .8, z = 14 + r() * 17, q = g.createRadialGradient(x, y - 2, 0, x, y, z), low = y > S / 2 + 6; q.addColorStop(0, low ? 'rgba(186,218,240,.34)' : 'rgba(255,255,255,.42)'); q.addColorStop(1, low ? 'rgba(186,218,240,0)' : 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S); } }));
    flakes = [0, 1].map(i => sheet(32, 32, g => {
      const q = g.createRadialGradient(16, 16, 0, 16, 16, i ? 12 : 9); q.addColorStop(0, '#fff'); q.addColorStop(i ? .25 : .5, i ? '#ffffff90' : '#ffffffe0'); q.addColorStop(1, '#d8f0ff00'); g.fillStyle = q; g.fillRect(0, 0, 32, 32);
      if (i) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.translate(16, 16); for (let a = 0; a < 6; a++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -12); g.moveTo(-3.4, -10); g.lineTo(0, -6.5); g.lineTo(3.4, -10); g.stroke(); } }
    }));
    /* snow dusted over the ground: many small soft grains, thick in the middle, ragged at the rim */
    rime = [1, 2, 3].map(i => sheet(S * 2, S, g => {
      const r = rng(i * 53), n = 7 + i, w = Array.from({ length: n }, () => .72 + r() * .28);
      for (let j = 0; j < 620; j++) { const a = r() * TAU, q = a / TAU * n, m = w[Math.floor(q) % n] * (1 - q % 1) + w[Math.ceil(q) % n] * (q % 1), d = Math.pow(r(), .62) * m, x = S + Math.cos(a) * d * S * .94, y = S / 2 + Math.sin(a) * d * S * .46, z = 2 + r() * 9 * (1.15 - d); g.fillStyle = r() < .22 ? 'rgba(170,206,232,.32)' : 'rgba(250,253,255,' + (.28 + .5 * (1 - d)) + ')'; g.beginPath(); g.ellipse(x, y, z, z * .5, 0, 0, TAU); g.fill(); }
    }));
  }
  const put = (c, pic, x, y, w, a, rot) => { c.globalAlpha = Math.max(0, Math.min(1, a)); const h = w * pic.height / pic.width; if (rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(pic, -w / 2, -h / 2, w, h); c.restore(); } else c.drawImage(pic, x - w / 2, y - h / 2, w, h); };
  /* loose snow: k = puff | flake | ice (a burst of shards) | rime (on the ground); positions in tiles, z is height */
  R.snow = function (k, x, y, o) { if (Math.random() < this.crowd * .5 || !this.seen(this.sx(x, y), this.sy(x, y), this.scale * 2)) return; const l = this.drift || (this.drift = []); if (l.length > 220) l.splice(0, 30); l.push(Object.assign({ k, x, y, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: .8, s: .5, a: 1, i: Math.floor(Math.random() * 3), rot: Math.random() * TAU }, o)); };
  function burst(r, x, y, z) {
    const u = (a, b) => a + Math.random() * (b - a); r.snow('rime', x, y + .2, { s: 1.15 * z, life: 2.4, a: .85 }); r.snow('ice', x, y + .22, { s: .95 * z, life: .55 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + u(-.4, .4), v = u(.5, 1.1) * z; r.snow('puff', x, y + .1, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * .5, z: u(.05, .3), vz: u(.15, .5), s: u(.5, .8) * z, life: u(.6, 1.05), a: .85 }); }
    for (let i = 0; i < 10; i++) { const a = u(0, TAU), v = u(.4, 1.5) * z; r.snow('flake', x, y + .1, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * .5, z: u(.1, .5), vz: u(.8, 2), g: 3, s: u(.07, .16), life: u(.8, 1.3), i: i % 3 ? 0 : 1 }); }
  }
  /* the Frost Mortar's bomb: a ball of ice, cut like a jewel, with a white heart */
  let ball; Art.iceBall = function (c, x, y, r, a) {
    if (!ball) ball = sheet(96, 96, g => { g.translate(48, 48); const n = 9, p = Array.from({ length: n }, (_, i) => { const b = i / n * TAU, d = 38 + (i % 3) * 3; return [Math.cos(b) * d, Math.sin(b) * d]; }), h = Array.from({ length: 5 }, (_, i) => { const b = i / 5 * TAU + .3; return [Math.cos(b) * 17 - 4, Math.sin(b) * 17 - 5]; }), path = l => { g.beginPath(); l.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](v[0], v[1])); g.closePath(); }; g.lineJoin = 'round';
      const q = g.createRadialGradient(-12, -14, 2, 0, 0, 44); q.addColorStop(0, '#fff'); q.addColorStop(.4, '#b9ecff'); q.addColorStop(.8, '#4fa8dc'); q.addColorStop(1, '#1f5f98'); path(p); g.fillStyle = q; g.fill(); g.lineWidth = 4; g.strokeStyle = '#174a78'; g.stroke();
      p.forEach((v, i) => { path([v, p[(i + 1) % n], h[Math.round(i / n * 5) % 5]]); g.fillStyle = i % 2 ? 'rgba(255,255,255,.3)' : 'rgba(20,80,140,.2)'; g.fill(); }); path(h); g.fillStyle = 'rgba(255,255,255,.62)'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#ffffffc0'; g.stroke(); });
    c.save(); c.translate(x, y); c.rotate(a); c.drawImage(ball, -r * 1.1, -r * 1.1, r * 2.2, r * 2.2); c.restore();
  };
  /* where it bursts: crystals shoot up in a ring, powder snow rolls outwards, and the ground stays white as long as it is frozen */
  function bomb(r, f) {
    const u = (a, b) => a + Math.random() * (b - a), { x, y, r: z } = f; r.snow('rime', x, y + .1, { s: z * 2.35, life: f.life + .4, a: .95 }); r.snow('rime', x, y + .1, { s: z * 1.5, life: f.life, a: .7 }); r.snow('ice', x, y + .3, { s: z * 1.25, life: 1.1 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + u(-.3, .3), d = z * u(.5, .72); r.snow('ice', x + Math.cos(a) * d, y + .15 + Math.sin(a) * d * .6, { s: z * u(.45, .7), life: u(.8, 1.4) }); }
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + u(-.2, .2), v = z * u(1.3, 2.1); r.snow('puff', x + Math.cos(a) * .15, y + .1 + Math.sin(a) * .1, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * .55, z: u(.05, .25), vz: u(.2, .6), s: z * u(.55, .85), life: u(.7, 1.2), a: .8 }); }
    for (let i = 0; i < 14; i++) { const a = u(0, TAU), v = z * u(.4, 1.4); r.snow('flake', x, y + .1, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * .5, z: u(.2, .7), vz: u(1.2, 2.6), g: 3, s: u(.08, .18), life: u(.9, 1.6), i: i % 3 ? 0 : 1 }); }
  }
  const eat2 = R.consume;
  R.consume = function (sim) {
    for (const f of sim.fxq) { if (f.k === 'impact' && f.kind === 'icebomb') bomb(this, f); else if (f.k === 'impact' && f.kind === 'frost') burst(this, f.x, f.y, 1); else if (f.k === 'freeze') burst(this, f.x, f.y, 1.25);
      else if (f.k === 'ring' && f.c === '#9fe6ff') for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; this.snow('puff', f.x + Math.cos(a) * f.r * .35, f.y + Math.sin(a) * f.r * .3, { vx: Math.cos(a) * f.r * .9, vy: Math.sin(a) * f.r * .6, z: .12, vz: .15, s: .6, life: .8, a: .7 }); } }
    return eat2.apply(this, arguments);
  };
  const wipe2 = R.clearFx; R.clearFx = function () { this.drift = []; return wipe2.apply(this, arguments); };
  function drawDrift(r, X, Y, ground) {
    const l = r.drift; if (!l || !l.length) return; if (!puffs) soft(); if (!fronts) make(); const c = r.c, s = r.scale;
    for (const p of l) {
      if ((p.k === 'rime') !== ground) continue; const q = p.t / p.life; if (q >= 1) continue; const x = X(p.x, p.y), y = Y(p.x, p.y) - p.z * s;
      if (p.k === 'rime') put(c, rime[p.i], x, y, p.s * s * (.7 + .3 * Math.min(1, q * 8)), p.a * Math.min(1, q * 10, (1 - q) * 2));
      else if (p.k === 'puff') put(c, puffs[p.i], x, y, p.s * s * (.55 + q * .95), p.a * Math.min(1, q * 9) * (1 - q), p.rot + q);
      else if (p.k === 'flake') put(c, flakes[p.i % 2], x, y, p.s * s, p.a * Math.min(1, (1 - q) * 3), p.rot + q * 3);
      else { const g = Math.min(1, q * 7), w = p.s * s; c.globalAlpha = Math.min(1, (1 - q) * 2.2); c.drawImage(backs[p.i], x - w / 2, y - w / 2 * g * .84, w, w / 2 * g); c.drawImage(fronts[p.i], x - w / 2, y - w / 2 * g * .8, w, w / 2 * g); }
    }
    c.globalAlpha = 1;
  }
  const bodies2 = R.drawFallen, shots = R.drawShots, tower = R.drawTowerAt;
  R.drawFallen = function (X, Y) {
    const T = clock(this), dt = Math.max(0, Math.min(.06, T - (this._driftAt === undefined ? T : this._driftAt))); this._driftAt = T;
    if (this.drift && this.drift.length) { for (const p of this.drift) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(0, p.z + p.vz * dt); p.vz -= (p.g || 0) * dt; const d = Math.exp(-dt * 2.6); p.vx *= d; p.vy *= d; if (!p.g) p.vz *= d; } this.drift = this.drift.filter(p => p.t < p.life); }
    drawDrift(this, X, Y, true); return bodies2.apply(this, arguments);
  };
  R.drawShots = function (sim, X, Y, T) {
    shots.apply(this, arguments); if (!puffs) soft();
    drawDrift(this, X, Y, false);
  };
  /* frost gathers at the muzzle and is breathed out towards the enemy (board units, already faded by the caller) */
  R.coldPuff = function (c, p, a) {
    if (!puffs) soft(); const base = c.globalAlpha, cx = Math.cos(a || 0), cy = Math.sin(a || 0) * .7;
    for (let i = 0; i < 6; i++) { const q = Math.min(1, p * 1.3 + i * .05), side = (i % 3 - 1) * 5 * q; put(c, puffs[i % 3], cx * q * (8 + i * 4) - cy * side, cy * q * (8 + i * 4) + cx * side - 2, 12 + q * 17, base * (1 - p) * .85, i + p * 2); }
    for (let i = 0; i < 8; i++) { const b = i * 2.4, d = 4 + p * (12 + i % 3 * 5); put(c, flakes[i % 3 ? 0 : 1], Math.cos(b) * d + cx * p * 10, Math.sin(b) * d * .6 + p * p * 10 - 4, i % 3 ? 2.6 : 5, base * (1 - p), b + p * 3); }
    c.globalAlpha = base;
  };
  /* a chilled enemy leaves rime on the road, walks in cold mist and carries falling snow with it */
  R.chillLow = function (e, px, foot, h, k, T) {
    if (!puffs) soft(); const c = this.c, w = (h * .9 + 20) * k, a = Math.min(1, e.chillT * 2); put(c, rime[e.id % 3], px, foot, w, a * .8);
    for (let i = 0; i < (this.crowd > .6 ? 1 : 2); i++) { const q = (T * .5 + i / 2 + e.id * .37) % 1; put(c, puffs[(e.id + i) % 3], px + (i ? 1 : -1) * w * (.12 + q * .22), foot - q * h * .16 * k, w * (.42 + q * .3), a * Math.sin(q * Math.PI) * .6, q + i); } c.globalAlpha = 1;
  };
  R.chillHigh = function (e, px, foot, h, k, T) {
    const c = this.c, a = Math.min(1, e.chillT * 2); if (!puffs) soft();
    { const q = (T * .42 + e.id * .61) % 1; put(c, puffs[e.id % 3], px + Math.sin(q * 5 + e.id) * h * .2 * k, foot - 2 * k, (h * .55 + 8) * k * (.8 + q * .4), a * Math.sin(q * Math.PI) * .34, q); }
    for (let i = 0; i < (this.crowd > .35 ? 2 : 5); i++) { const q = (T * (.55 + i * .07) + i * .23 + e.id * .4) % 1; put(c, flakes[i % 2], px + Math.sin(i * 2.4 + e.id + T * .9) * h * .42 * k, foot - (1 - q) * h * 1.12 * k, (i % 2 ? 5 : 3.2) * k, a * Math.sin(q * Math.PI), T + i); } c.globalAlpha = 1;
  };
  /* winter keeps close to the tower itself: dusted ground, a little falling snow, breath rolling off the footing */
  const COLD = { frost: 1, thunderstorm: 1, frozeninfection: 1 };
  R.drawTowerAt = function (t, type, angle, anim, time, tier) {
    if (!COLD[type] || t.id === undefined) return tower.apply(this, arguments); if (!puffs) soft();
    const c = this.c, k = this.scale / Art.TILE, x = this.sx(t.x, t.y), y = this.sy(t.x, t.y) + 11 * k, n = Math.min(3, tier || (type === 'frost' ? 0 : 3)), base = c.globalAlpha;
    put(c, rime[t.id % 3 || 0], x, y, (66 + n * 9) * k, .9 * base); c.globalAlpha = base; tower.apply(this, arguments);
    for (let i = 0; i < 3; i++) { const q = (time * .2 + i / 3) % 1, b = i * 2.1 + .5; put(c, puffs[i], x + Math.cos(b) * (13 + q * 12) * k, y + (Math.abs(Math.sin(b)) * 5 + 1) * k, (17 + q * 15) * k, base * Math.sin(q * Math.PI) * .55, q + i); }
    for (let i = 0; i < 5 + n * 2; i++) { const q = (time * (.22 + i % 3 * .04) + i * .381) % 1, b = i * 2.4; put(c, flakes[i % 4 ? 0 : 1], x + (Math.cos(b) * 22 + Math.sin(time * .8 + i) * 4) * k, y - (1 - q) * 62 * k + Math.sin(b) * 7 * k, (i % 4 ? 2.6 : 4.6) * k, base * Math.sin(q * Math.PI), time * .6 + i); }
    c.globalAlpha = base;
  };
})();
