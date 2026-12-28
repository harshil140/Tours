'use strict';
/* === craft === how a tower stands on its land and how it grows, and small signs of life on the monsters.
   Plants or snow hug the footing (foot_<map>.webp), roofs carry snow on the winter map, tiers are jewels set in the footing,
   an upgrade is a sheen of light that climbs the stones. Drawing only. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, FOOT = 18, rand = (a, b) => a + Math.random() * (b - a);

  /* ---------- jewels ---------- gold on the right for the first path, blue on the left for the second */
  const jewel = (g, x, y, r, deep, tone, core) => {
    g.fillStyle = 'rgba(12,8,6,.55)'; g.beginPath(); g.ellipse(x, y + r * .3, r * 1.5, r * 1.35, 0, 0, TAU); g.fill();
    let q = g.createLinearGradient(x - r, y - r, x + r, y + r); q.addColorStop(0, '#e9cf96'); q.addColorStop(.5, '#8a6432'); q.addColorStop(1, '#3a2612'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r * 1.34, r * 1.24, 0, 0, TAU); g.fill();
    q = g.createRadialGradient(x - r * .3, y - r * .4, 0, x, y, r); q.addColorStop(0, core); q.addColorStop(.4, tone); q.addColorStop(1, deep); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r, r * .92, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x - r * .32, y - r * .42, r * .26, r * .16, -.5, 0, TAU); g.fill();
  };
  const rim = x => FOOT - 2.3 - (1 - Math.sqrt(Math.max(0, 1 - (x / 21) ** 2))) * 8;
  Art.jewels = function (g, a, b, fused) {
    if (fused) { const n = Math.min(4, a); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 4.3; jewel(g, x, rim(x), 1.25, '#7a2a08', '#ff9a34', '#fff0c4'); } return; }
    for (let i = 0; i < a; i++) { const x = 2.6 + i * 4.1; jewel(g, x, rim(x), 1.25, '#7a4406', '#ffb832', '#fff4c8'); }
    for (let i = 0; i < b; i++) { const x = -2.6 - i * 4.1; jewel(g, x, rim(x), 1.25, '#0c3a80', '#4aa6ff', '#e6f6ff'); }
  };

  /* ---------- snow on the roofs ---------- whatever faces the sky on the finished picture gets a soft white edge */
  const HOT = new Set(['inferno', 'venom', 'plaguefire', 'cyclone', 'tesla', 'overload', 'prism', 'thunderstorm', 'reactor', 'royalguard', 'volcano', 'plaguemortar', 'sunlens', 'eternity']);
  Art.snowed = type => OMW.snowy() && !HOT.has(type);
  Art.snowcap = function (g) {
    const v = g.canvas, u = g.getTransform().a, t = document.createElement('canvas'); t.width = v.width; t.height = v.height; const h = t.getContext('2d');
    for (const [deep, side, tint, a] of [[2.5, .9, '#b9cbe6', .5], [1.5, .55, '#f3f8ff', .95]]) {
      h.globalCompositeOperation = 'source-over'; h.clearRect(0, 0, t.width, t.height); h.drawImage(v, 0, 0); h.globalCompositeOperation = 'destination-out'; for (const x of [-side, 0, side]) h.drawImage(v, x * u, (deep - Math.abs(x) * .5) * u);
      h.globalCompositeOperation = 'source-in'; h.fillStyle = tint; h.fillRect(0, 0, t.width, t.height); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.drawImage(t, 0, 0); g.restore();
    }
  };

  /* ---------- standing on the land ---------- */
  R.footing = function (t, px, py, k) {
    const im = Art.img('foot_' + OMW.MAP.id); if (!im) return; const w = im.naturalWidth / 3, i = Math.abs(Math.round(t.x * 7 + t.y * 13)) % 3;
    this.c.drawImage(im, w * i, 0, w, im.naturalHeight, px - 32 * k, py + (FOOT - 20) * k, 64 * k, 26 * k);
  };
  /* all plants lie down before the links are drawn: a bush over a link would look like a broken line */
  R.drawFeet = function (run, view, X, Y) {
    const c = this.c, s = this.scale, k = s / Art.TILE; for (const t of run.towers) { const x = X(t.x, t.y), y = Y(t.x, t.y); if (!this.seen(x, y, s * 2)) continue; if (view.moving === t) c.globalAlpha = .35; this.footing(t, x, y, k); c.globalAlpha = 1; }
  };
  /* a finished tower breathes its own light: no rings, a glow on the ground and a few slow motes */
  R.aura = function (x, y, r, col, time) {
    const c = this.c; c.save(); c.globalCompositeOperation = 'lighter'; c.save(); c.translate(x, y); c.scale(1, .5); this.blob(col, 0, 0, r * 1.75, .3 + Math.sin(time * 1.3) * .06); c.restore();
    for (let i = 0, few = this.crowd > .4; i < 4; i += few ? 2 : 1) { const q = (time * .21 + i / 4) % 1, a = i * 2.51 + time * .45, z = Math.sin(q * Math.PI), X = x + Math.cos(a) * r * 1.05, Y = y + Math.sin(a) * r * .42 - q * r * 2.6; this.blob(col, X, Y, r * .11, z * .7); if (!few) this.blob('#fff6e0', X, Y, r * .035, z * .8); }
    c.restore();
  };

  /* ---------- the moment a tower is built or grows ---------- m.up counts the seconds since */
  let sheet = null; const LAST = Art.GROW_TIME || .85;
  R.sheen = function (t, m, col, paint) {
    const q = m.up / LAST; if (q >= 1) return; const k = this.scale / Art.TILE, d = this.dpr || 1, w = Math.ceil(84 * k * d), h = Math.ceil(100 * k * d); if (!sheet) sheet = document.createElement('canvas'); if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; }
    const g = sheet.getContext('2d'), c = this.c, X = this.sx(t.x, t.y) - 42 * k, Y = this.sy(t.x, t.y) - 75 * k; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.setTransform(d, 0, 0, d, -X * d, -Y * d);
    this.c = g; try { paint(); } finally { this.c = c; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .5; g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in';
    const y = h * (1.02 - q * 1.25), b = g.createLinearGradient(0, y - h * .1, 0, y + h * .34); b.addColorStop(0, '#0000'); b.addColorStop(.25, '#000'); b.addColorStop(1, '#0000'); g.fillStyle = b; g.fillRect(0, 0, w, h);
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .85 * Math.sin(Math.PI * Math.min(1, q * 1.05)); c.drawImage(sheet, X, Y, 84 * k, 100 * k); c.restore();
  };

  /* ---------- signs of life ---------- [colour, how often, height, spread, size]; on the snow whoever is warm breathes */
  const MOTES = { colossus: ['#ff8a2a', .22, .62, .3, .05], devourer: ['#ff5a30', .16, .5, .45, .05], shade: ['#7fe4ff', .2, .25, .35, .06], brood: ['#e274c8', .14, .7, .35, .05], support: ['#ffd878', .08, .95, .14, .04], regen: ['#b6dc62', .06, .55, .16, .04] };
  const BREATH = { grunt: [.12, .72], runner: [.42, .42], hound: [.42, .38], tank: [.2, .72], regen: [.24, .74], splitter: [.16, .84], shield: [.1, .84], pavise: [.1, .86], colossus: [.3, .86], devourer: [.8, .4] };
  R.lively = function (e, emit, quality) {
    const tall = Art.unitHeight(e.type) / Art.TILE, m = MOTES[e.type], b = OMW.snowy() && BREATH[e.type], face = e._face || 1;
    if (m && !(e.frozen > 0) && Math.random() < m[1] * quality) emit(this, { x: e.x + rand(-m[3], m[3]), y: e.y + .02, z: tall * m[2] * rand(.5, 1.1), kind: 'glow', c: m[0], vx: rand(-.12, .12), vz: rand(.25, .7), s: m[4] * rand(.5, 1.1), life: rand(.7, 1.3) });
    if (b && !(e.frozen > 0) && Math.sin(this.time * 2.6 + e.id * 1.7) > .82 && Math.random() < .3 * quality) emit(this, { x: e.x + face * b[0], y: e.y + .03, z: tall * b[1], kind: 'smoke', c: '#eef4ff', vx: face * rand(.25, .5), vz: rand(.05, .2), s: rand(.06, .1) * (e.boss ? 2 : 1), life: rand(.5, .9), g: -.15, drag: 1.4 });
  };
})();
