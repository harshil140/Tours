'use strict';
/* === polish === small baked sprites that replace flat shapes: smoke, craters, cannonballs, shields, bars.
   Everything here is painted once onto a canvas and reused, so it costs no more than the shapes it replaces. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, made = new Map();
  const bake = (key, w, h, paint) => {
    let v = made.get(key); if (v) return v;
    v = document.createElement('canvas'); v.width = w; v.height = h; const g = v.getContext('2d'); g.imageSmoothingQuality = 'high'; paint(g, w, h);
    if (made.size > 90) made.delete(made.keys().next().value); made.set(key, v); return v;
  };
  const soft = (g, x, y, r, stops) => { const q = g.createRadialGradient(x, y, 0, x, y, r); for (const [at, col] of stops) q.addColorStop(at, col); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const put = (c, im, x, y, w, h, a, rot) => { const old = c.globalAlpha; c.globalAlpha = old * (a === undefined ? 1 : Math.max(0, a)); if (rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); } else c.drawImage(im, x - w / 2, y - h / 2, w, h); c.globalAlpha = old; };

  /* a billow of smoke: lit from the upper left, darker underneath, four different shapes */
  const smoke = (col, n) => bake('smoke' + col + n, 96, 96, g => {
    const rng = new OMW.Rng(71 + n * 13), lobes = [[48, 50, 25]];
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + rng.next() * .6, d = 15 + rng.next() * 9; lobes.push([48 + Math.cos(a) * d, 50 + Math.sin(a) * d * .85, 11 + rng.next() * 8]); }
    lobes.sort((a, b) => a[1] - b[1]);
    for (const [x, y, r] of lobes) soft(g, x, y, r * 1.25, [[0, OMW.shade(col, -.12)], [.62, OMW.shade(col, -.2)], [1, OMW.shade(col, -.2) + '00']]);
    for (const [x, y, r] of lobes) soft(g, x - r * .3, y - r * .38, r * .8, [[0, OMW.shade(col, .34) + 'cc'], [1, OMW.shade(col, .2) + '00']]);
    g.globalCompositeOperation = 'source-atop'; const q = g.createLinearGradient(0, 30, 0, 90); q.addColorStop(0, '#0000'); q.addColorStop(1, 'rgba(10,6,20,.5)'); g.fillStyle = q; g.fillRect(0, 0, 96, 96);
  });
  Art.smoke = function (c, x, y, r, col, a, seed) { const n = Math.floor(Math.abs(seed || 0) * 7) % 4; put(c, smoke(col, n), x, y, r * 2.7, r * 2.7, a, (seed || 0) % 1 * .9 - .45); };

  /* torn earth: a raised rim, a sooty bowl, cracks running out, nothing with a hard edge */
  const crater = n => bake('crater' + n, 160, 104, g => {
    const rng = new OMW.Rng(5 + n * 31); g.translate(80, 52); g.scale(1, .62);
    soft(g, 0, 0, 78, [[0, 'rgba(20,10,6,.75)'], [.5, 'rgba(24,14,8,.5)'], [1, 'rgba(24,14,8,0)']]);
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { let a = i * TAU / 9 + rng.next() * .5, d = 26; g.strokeStyle = 'rgba(12,6,4,.6)'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(Math.cos(a) * d, Math.sin(a) * d); for (let j = 0; j < 3; j++) { a += (rng.next() - .5) * .4; d += 8 + rng.next() * 8; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.stroke(); }
    const rim = (r, col, dy) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 18; i++) { const a = i * TAU / 18, m = r * (.86 + ((i % 18) * 37 + n * 11) % 10 * .026); g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * m, Math.sin(a) * m + dy); } g.fill(); };
    rim(40, 'rgba(74,52,36,.8)', 0); rim(36, 'rgba(128,96,66,.65)', -2); rim(31, 'rgba(22,12,8,.92)', 2);
    soft(g, 0, 8, 24, [[0, 'rgba(92,58,36,.55)'], [1, 'rgba(92,58,36,0)']]);
    for (let i = 0; i < 16; i++) { const a = rng.next() * TAU, d = 34 + rng.next() * 32, r = 1.6 + rng.next() * 3; g.fillStyle = '#1c100a'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d + 1.6, r * 1.15, 0, TAU); g.fill(); g.fillStyle = i % 2 ? '#8a6a4a' : '#6a4e38'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r, 0, TAU); g.fill(); }
  });
  Art.crater = (c, x, y, r, a, seed) => put(c, crater(Math.floor(seed || 0) % 3), x, y, r * 3.4, r * 2.2, a);
  /* a soaked-in stain or scorch mark */
  const stain = col => bake('stain' + col, 128, 80, g => { const rng = new OMW.Rng(OMW.hash(col)); g.scale(1, .625); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i ? 18 + rng.next() * 20 : 0; soft(g, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, i ? 9 + rng.next() * 15 : 34, [[0, col], [.55, col + 'cc'], [1, col + '00']]); } });
  Art.stain = (c, x, y, r, col, a) => put(c, stain(col), x, y, r * 2.8, r * 1.75, a);

  /* cast iron (or gold) shot, with a lit shoulder and a hot underside */
  Art.shot = function (c, x, y, r, gold, spin) {
    const im = bake('shot' + !!gold, 64, 64, g => {
      g.fillStyle = gold ? '#4a2c04' : '#0e0c14'; g.beginPath(); g.arc(32, 32, 27, 0, TAU); g.fill();
      const q = g.createRadialGradient(23, 20, 2, 32, 32, 26), col = gold ? ['#fffbe0', '#ffd24a', '#c07a10', '#6a3c04'] : ['#e4e8f4', '#7c8194', '#3a3b48', '#16151e']; col.forEach((s, i) => q.addColorStop([0, .28, .68, 1][i], s));
      g.fillStyle = q; g.beginPath(); g.arc(32, 32, 24.5, 0, TAU); g.fill();
      g.globalCompositeOperation = 'source-atop'; const h = g.createRadialGradient(36, 62, 2, 36, 60, 30); h.addColorStop(0, gold ? '#fff0a0c0' : '#ff7a2ac0'); h.addColorStop(1, '#ff7a2a00'); g.fillStyle = h; g.fillRect(0, 0, 64, 64);
    });
    put(c, im, x, y, r * 2.4, r * 2.4, 1);
  };

  /* a ward: a bubble of light, bright at the rim, that thins as it is worn down */
  Art.ward = function (c, x, y, r, frac, t) {
    const im = bake('ward', 128, 128, g => {
      soft(g, 64, 64, 60, [[0, 'rgba(90,150,255,.05)'], [.62, 'rgba(90,150,255,.14)'], [.88, 'rgba(120,180,255,.5)'], [.95, 'rgba(225,240,255,.95)'], [1, 'rgba(120,180,255,0)']]);
      g.save(); g.translate(44, 36); g.rotate(-.7); g.scale(1, .45); soft(g, 0, 0, 20, [[0, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,0)']]); g.restore();
      g.lineCap = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(64, 64, 50, .5, 1.3); g.stroke();
      g.strokeStyle = 'rgba(190,220,255,.2)'; g.lineWidth = 1.5; for (const [px, py] of [[64, 64], [42, 82], [86, 82], [86, 48], [64, 100]]) { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6; g[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * 14, py + Math.sin(a) * 14); } g.stroke(); }
    });
    const z = 1 + Math.sin(t * 3) * .025; put(c, im, x, y, r * 2 * z, r * 2.1 / z, .3 + .6 * frac);
  };

  /* health bars: a dark frame, a lit bar, and a pale strip that shows what was just lost */
  /* Health bars: slim, pointed, dark lacquer with a fine gold edge and a jewel-coloured fill. The parts are painted once per size and kept.
     kind: '' for a foe (emerald, amber, garnet as it weakens), 'ally', 'hurt', 'boss' (larger, quartered, with a gem at either end) */
  const JEWEL = { good: ['#b9f2c4', '#3fae6e', '#17603d'], hurt: ['#ffe2a0', '#e09a35', '#8a4a12'], low: ['#ffb4a2', '#d0443a', '#701420'], ally: ['#c4ecff', '#4a9fd8', '#1c4f86'], boss: ['#ffb8a8', '#c8283c', '#5e0c20'], ward: ['#f4fbff', '#a9d8f4', '#6a9cc4'], lost: ['#fff6dc', '#f2dcb0', '#d8b880'] }, parts = new Map(), Z = 3;
  const blade = (g, x, y, w, h) => { const t = Math.min(h * .9, w / 4), m = y + h / 2; g.beginPath(); g.moveTo(x, m); g.quadraticCurveTo(x + t * .45, y, x + t, y); g.lineTo(x + w - t, y); g.quadraticCurveTo(x + w - t * .45, y, x + w, m); g.quadraticCurveTo(x + w - t * .45, y + h, x + w - t, y + h); g.lineTo(x + t, y + h); g.quadraticCurveTo(x + t * .45, y + h, x, m); g.closePath(); };
  const part = (what, w, h) => {
    const key = what + w + '/' + h; let cv = parts.get(key); if (cv) return cv; if (parts.size > 500) parts.clear();
    const P = 8; cv = document.createElement('canvas'); cv.width = (w + P * 2) * Z; cv.height = (h + P * 2) * Z; const g = cv.getContext('2d'); g.scale(Z, Z); g.translate(P, P);
    if (what === 'frame' || what === 'bossframe') {
      const big = what === 'bossframe', o = big ? 1.7 : 1.1, gold = g.createLinearGradient(0, -o, 0, h + o); gold.addColorStop(0, '#ffe9b4'); gold.addColorStop(.5, '#b9853c'); gold.addColorStop(1, '#6a4318');
      g.shadowColor = '#000a'; g.shadowBlur = 5; g.shadowOffsetY = 2; blade(g, -o * 1.8, -o, w + o * 3.6, h + o * 2); g.fillStyle = '#150d12'; g.fill(); g.shadowColor = '#0000';
      g.lineWidth = big ? .9 : .55; g.strokeStyle = gold; g.stroke(); const well = g.createLinearGradient(0, 0, 0, h); well.addColorStop(0, '#0c070a'); well.addColorStop(1, '#3b2a30'); blade(g, 0, 0, w, h); g.fillStyle = well; g.fill();
      if (big) for (const x of [-3, w + 3]) { g.save(); g.translate(x, h / 2); g.rotate(Math.PI / 4); g.fillStyle = gold; g.fillRect(-2.9, -2.9, 5.8, 5.8); const gem = g.createLinearGradient(-2, -2, 2, 2); gem.addColorStop(0, '#ffc2b4'); gem.addColorStop(.45, '#d02a40'); gem.addColorStop(1, '#5a0a1c'); g.fillStyle = gem; g.fillRect(-1.9, -1.9, 3.8, 3.8); g.restore(); }
    } else if (what === 'quarters') { g.fillStyle = '#1a0a10b0'; for (let i = 1; i < 4; i++) g.fillRect(w * i / 4 - .4, 0, .8, h); }
    else { const [hi, mid, lo] = JEWEL[what], f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, hi); f.addColorStop(.3, mid); f.addColorStop(.65, mid); f.addColorStop(1, lo); blade(g, 0, 0, w, h); g.fillStyle = f; g.fill(); }
    parts.set(key, cv); return cv;
  };
  R.bar = function (x, y, w, h, frac, kind, e) {
    const c = this.c, P = 8, boss = kind === 'boss'; frac = Math.max(0, Math.min(1, frac)); w = Math.max(8, Math.round(w)); h = Math.max(3, Math.round(h * 2) / 2); x -= w / 2;
    const put = (what, to) => { const cv = part(what, w, h), n = to === undefined ? w + P * 2 : P + w * to; if (n > 0) c.drawImage(cv, 0, 0, n * Z, cv.height, x - P, y - P, n, h + P * 2); };
    put(boss ? 'bossframe' : 'frame');
    if (e) { if (e._seen === undefined || e._seen < frac) e._seen = frac; e._seen += (frac - e._seen) * .07; if (e._seen - frac > .004) put('lost', e._seen); }
    if (frac > 0) { put(kind || (frac > .55 ? 'good' : frac > .28 ? 'hurt' : 'low'), frac); if (frac < .99) { c.fillStyle = '#fff6e0b0'; c.fillRect(x + w * frac - .7, y + h * .15, .7, h * .7); } }
    if (boss) put('quarters');
    if (e && e.shield > 0 && e.maxShield > 0) { /* what is left of its ward, as a thread of pale light above */ const q = Math.min(1, e.shield / e.maxShield); c.fillStyle = '#0c1420c0'; c.fillRect(x + 2, y - 3.4, w - 4, 1.6); c.fillStyle = '#bfe6ff'; c.fillRect(x + 2, y - 3.4, (w - 4) * q, 1.6); }
  };
})();

/* ---------- the reactor's crystals ---------- dark when empty, brightening as the charge builds, a flash when it is let go.
   Only the coloured glass of the painted tower is touched: everything grey or brown is masked out. */
(function () {
  const Art = globalThis.OMW.Art, R = globalThis.OMW.Renderer.prototype;
  const glass = (R_, t, tint) => R_.budget('cr:' + t.type + t.a + t.b + tint, 'cr:' + t.type + t.a + t.b + t.emp + tint, 84, 100, 42, 75, g => {
    Art.drawTower(g, t.type, 0, 0.1, 0, false, Art.stage.of(t.type, t.a, t.b, t.emp));
    const w = g.canvas.width, h = g.canvas.height, d = g.getImageData(0, 0, w, h), p = d.data, violet = t.type === 'overload';
    for (let i = 0; i < p.length; i += 4) {
      const [r, G, b] = [p[i], p[i + 1], p[i + 2]], on = Math.max(0, Math.min(1, ((violet ? Math.min(r, b) - G : b - r) - 34) / 46));
      if (tint === 'dark') { p[i] = 8; p[i + 1] = 14; p[i + 2] = 34; } else { p[i] = Math.min(255, r * 1.1 + 50); p[i + 1] = Math.min(255, G * 1.15 + 60); p[i + 2] = 255; }
      p[i + 3] *= on;
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(d, 0, 0);
  });
  R.crystal = function (t, x, y, charge, dt, T) {
    const c = this.c, k = this.scale / Art.TILE, m = this._glow || (this._glow = new Map()), q = m.get(t.id) || { v: 0, flash: 0 };
    if (charge < q.v - .4) q.flash = 1; q.v += (charge - q.v) * Math.min(1, dt * (charge < q.v ? 9 : 5)); q.flash = Math.max(0, q.flash - dt * 2.6); m.set(t.id, q);
    const lit = Math.min(1, q.v * q.v * (.9 + .1 * Math.sin(T * (3 + q.v * 9)))) , put = (im, a) => { if (a > .01) { c.globalAlpha = a; c.drawImage(im, x - 42 * k, y - 75 * k, 84 * k, 100 * k); } };
    c.save(); put(glass(this, t, 'dark'), .72 * (1 - Math.min(1, q.v * 1.25)) * (1 - q.flash)); c.globalCompositeOperation = 'lighter'; put(glass(this, t, 'lit'), Math.min(1, lit * .75 + q.flash * .3)); c.globalAlpha = 1;
    this.blob(t.type === 'overload' ? '#d06bff' : '#4ac8ff', x, y - 20 * k, (20 + 12 * lit + 5 * q.flash) * k, lit * .5 + q.flash * .12); c.restore();
  };
})();
