'use strict';
/* === a living land === for the rendered maps: trees sway, the mill turns, pennants fly, battle leaves its marks, the rift breathes haze,
   and cartoon units are softened to sit in a modelled world. Everything here is only drawn, never part of the simulation. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW;
  const V = { x0: -3.7, y0: -3.1, x1: 34.7, y1: 17.9 }, VW = V.x1 - V.x0;
  const LAND = { citadel: { woods: /*WOODS*/[]/*END*/, mill: { x: 0, y: 0, r: 1.45, q: .6157, box: [0, 0, 0, 0] } } };
  const pic = () => MAP.big && Art.img('world_' + MAP.id), hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };

  /* ---------- units ---------- black outlines melt into brown, and enemies carry a thin light edge */
  const soften = (g, pale) => {
    const v = g.canvas, w = v.width, h = v.height, d = g.getImageData(0, 0, w, h), p = d.data, r = Math.max(1, Math.round(w / 110)), a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = p[i * 4 + 3];
    for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
      const i = y * w + x, q = i * 4; if (a[i] < 30) continue; const lum = p[q] * .3 + p[q + 1] * .6 + p[q + 2] * .1; if (lum > 60) continue;
      const out = a[i - r] < 60 || a[i + r] < 60 || a[i - r * w] < 60 || a[i + r * w] < 60; if (!out) continue;
      const lit = a[i - r] < 60 || a[i - r * w] < 60, k = 1 - lum / 60; p[q] += ((lit ? 150 : 74) - p[q]) * k * .8; p[q + 1] += ((lit ? 126 : 60) - p[q + 1]) * k * .8; p[q + 2] += ((lit ? 96 : 50) - p[q + 2]) * k * .8; p[q + 3] *= 1 - k * .45;
    }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(d, 0, 0);
    if (pale) { g.globalCompositeOperation = 'destination-over'; g.shadowColor = 'rgba(255,240,205,.95)'; g.shadowBlur = Math.max(2, w / 45); g.drawImage(v, 0, 0); g.drawImage(v, 0, 0); }
    g.restore();
  };
  const budget = R.budget;
  R.budget = function (base, key, w, h, ax, ay, paint) {
    const unit = key.startsWith('pu:'); if (!MAP.big || !(unit || key.startsWith('pt:'))) return budget.apply(this, arguments);
    return budget.call(this, base, key, w, h, ax, ay, g => { paint(g); soften(g, unit); });
  };
  const GROW = 1.24, drawUnit = R.drawUnit, tall = Art.unitHeight; let big = false;
  Art.unitHeight = t => tall(t) * (big && !(OMW.ENEMIES[t] || {}).boss ? GROW : 1);
  R.drawUnit = function (e, px, py, T) {
    if (!MAP.big || e.boss) return drawUnit.call(this, e, px, py, T);
    const c = this.c, f = py + 9 * this.scale / Art.TILE; c.save(); c.translate(px, f); c.scale(GROW, GROW); c.translate(-px, -f); drawUnit.call(this, e, px, py, T); c.restore();
  };
  const draw = R.draw; R.draw = function () { big = !!MAP.big; try { return draw.apply(this, arguments); } finally { big = false; } };

  /* ---------- trees ---------- each crown is lifted from the picture through a soft mask and leans a little with the gusts */
  const crowns = new Map(); let from = null;
  const crown = (p, i, t) => {
    let v = crowns.get(i); if (v) { crowns.delete(i); crowns.set(i, v); return v; }
    const z = p.naturalWidth / VW, r = t[3] * z, n = Math.ceil(r * 2), k = Math.min(1, 150 / n); v = document.createElement('canvas'); v.width = v.height = Math.ceil(n * k); const g = v.getContext('2d'), m = v.width / 2;
    g.drawImage(p, (t[0] - V.x0) * z - r, (t[1] - V.y0) * z - r, n, n, 0, 0, v.width, v.height); g.globalCompositeOperation = 'destination-in'; const q = g.createRadialGradient(m, m, m * .5, m, m, m); q.addColorStop(0, '#000'); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(0, 0, v.width, v.height);
    crowns.set(i, v); if (crowns.size > 110) crowns.delete(crowns.keys().next().value); return v;
  };
  const ground = R.drawGround;
  R.drawGround = function () {
    ground.call(this); const p = pic(), L = LAND[MAP.id]; if (!p || !L || !this.cam) return;
    if (from !== p) { from = p; crowns.clear(); }
    const c = this.c, s = this.scale, T = this.time, X = x => this.ox + (x + .5) * s, Y = y => this.oy + (y + .5) * s; let made = 0;
    if (s > 30) L.woods.forEach((t, i) => {
      const r = t[3] * s, x = X(t[0]), y = Y(t[1]); if (x < -r || y < -r || x > this.W + r || y > this.H + r) return; if (!crowns.has(i) && ++made > 3) return;
      const im = crown(p, i, t), gust = .55 + .45 * Math.sin(T * .37 - t[0] * .22), a = (Math.sin(T * 1.5 - t[0] * .5 + i) * .7 + Math.sin(T * 2.9 + i * 2.1) * .3 + .35) * gust * .042;
      c.save(); c.translate(x, y + r); c.transform(1, 0, -a, 1 + a * .25, 0, 0); c.drawImage(im, -r, -r * 2, r * 2, r * 2); c.restore();
    });
    /* the mill: a render without sails, and the sails turning on the slanted plane the camera sees */
    const bare = Art.img('mill_bare'), sails = Art.img('mill_sails'), m = L.mill;
    if (bare && sails && X(m.box[2]) > 0 && X(m.box[0]) < this.W && Y(m.box[3]) > 0 && Y(m.box[1]) < this.H) {
      c.drawImage(bare, X(m.box[0]), Y(m.box[1]), (m.box[2] - m.box[0]) * s, (m.box[3] - m.box[1]) * s); const z = m.r * s;
      for (const shade of [1, 0]) { c.save(); c.translate(X(m.x) + shade * s * .16, Y(m.y) + shade * s * .1); c.scale(1, m.q); c.rotate(-T * .42); c.scale(1, 1 / m.q); if (shade) { c.globalAlpha = .28; c.filter = 'brightness(0)'; } c.drawImage(sails, -z, -z, z * 2, z * 2); c.restore(); }
    }
    /* what the battle leaves: scorched earth and stains that take half a minute to fade */
    for (const d of this.marks || []) { const k = (T - d.t) / 34; if (k > 1) continue; const x = this.sx(d.x, d.y), y = this.sy(d.x, d.y); if (x > -s && y > -s && x < this.W + s && y < this.H + s) Art.stain(c, x, y + s * .12, d.r * s, d.c, Math.min(1, (1 - k) * 2) * d.a); }
  };
  const mark = (r, x, y, c, size, a) => { const m = r.marks || (r.marks = []); if (m.some(d => Math.hypot(d.x - x, d.y - y) < size * .6 && r.time - d.t < 6)) return; if (m.length > 70) m.shift(); m.push({ x, y, c, r: size, a, t: r.time }); };
  const decal = R.addDecal;
  R.addDecal = function (d) { if (MAP.big) { if (d.kind === 'crater') mark(this, d.x, d.y, '#1a0e08', d.r * .8, .75); else if (d.kind === 'scorch') mark(this, d.x, d.y, '#1a0e08', .26, .5); else if (d.kind === 'splat') mark(this, d.x, d.y, '#2c4a10', .22, .5); } return decal.call(this, d); };
  const consume = R.consume;
  R.consume = function (sim) { if (MAP.big) for (const f of sim.fxq) if (f.k === 'die') mark(this, f.x, f.y, '#3a1d16', f.boss ? 1.1 : .24, .55); return consume.call(this, sim); };

  /* ---------- the rift's haze ---------- enemies inside it take half damage, so its edge must be seen; pennants on the citadel */
  const portal = R.drawPortal;
  R.drawPortal = function (T) {
    portal.call(this, T); const h = MAP.big && MAP.def.haze; if (!h) return;
    const c = this.c, s = this.scale, p = {}; c.save(); c.globalCompositeOperation = 'lighter';
    for (const lane of MAP.side && this.wave >= MAP.side.from ? [0, 1] : [0]) for (let i = 0; i < 13; i++) {
      const q = ((i + T * .16) % 13) / 13 * h; MAP.pos(MAP.start(lane) + q, p, lane); const x = this.sx(p.x, p.y), y = this.sy(p.x, p.y) + Math.sin(T * .8 + i * 2) * s * .12; if (x < -s * 2 || y < -s * 2 || x > this.W + s * 2 || y > this.H + s * 2) continue;
      this.blob('#8a4ae0', x, y, s * (1.05 + .2 * Math.sin(T * .6 + i)), .34 * Math.min(1, (h - q) / 1.5) * Math.min(1, .4 + q));
    }
    c.restore();
    const gx = this.sx(MAP.cols - .5, MAP.way[MAP.way.length - 1][1]), gy = this.sy(MAP.cols - .5, MAP.way[MAP.way.length - 1][1]), k = s / Art.TILE; if (gx > this.W + 80 || gy > this.H + 160) return;
    for (const [ox, oy, col] of [[-30, -92, '#3f7fd8'], [30, -92, '#3f7fd8'], [0, -122, '#d8433a']]) {
      const x = gx + ox * k, y = gy + oy * k, n = 7, w = 21 * k, z = 9 * k; c.strokeStyle = '#4a2f18'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(x, y + 13 * k); c.lineTo(x, y - 4 * k); c.stroke();
      const wave_ = q => Math.sin(T * 5 - q * 5 + ox) * 2.4 * k * q; c.beginPath(); c.moveTo(x, y - 4 * k); for (let i = 1; i <= n; i++) c.lineTo(x + w * i / n, y - 4 * k + z * .5 * i / n + wave_(i / n)); for (let i = n - 1; i >= 0; i--) c.lineTo(x + w * i / n, y - 4 * k + z - z * .5 * i / n + wave_(i / n)); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = '#0006'; c.lineWidth = .8 * k; c.stroke();
    }
  };
})();
