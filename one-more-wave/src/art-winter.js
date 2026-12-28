'use strict';
/* === Winterhearth === smoke from every chimney; in the dark, northern lights over the forest and, fainter, in the ice of the lake. Everything soft and slow */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };
  const HEARTH = [[.9, 1.5], [7.3, 1.5], [10.4, 3.8], [-2.7, 5.7], [11.2, 11.6], [-3.0, 15.6], [4.4, 16.9], [9.6, 15.9], [-3.4, 10.3], [11.6, 7.0], [-2.45, 1.2]].map(([x, y]) => [x + .4, y - 1.12]), LAKE = [4.05, 8.1, 1.12, 1.38];
  let veil = null, puff = null;
  const make = (w, h, f) => { const v = document.createElement('canvas'); v.width = w; v.height = h; f(v.getContext('2d')); return v; };
  /* a curtain of light: many narrow soft folds, green below, violet above; it repeats without a seam */
  const paint = () => {
    veil = make(768, 192, g => { for (let i = 0; i < 150; i++) { const x = hash(i) * 768, w = 26 + 60 * hash(i + 200), y = 104 + 34 * Math.sin(x / 768 * Math.PI * 4) + 14 * hash(i + 77), h = 60 + 70 * hash(i + 31), a = .05 + .07 * hash(i + 9), c = hash(i + 55); for (const o of [-768, 0, 768]) { g.save(); g.translate(x + o, y); g.scale(w / 100, h / 100); const q = g.createRadialGradient(0, 0, 0, 0, -20, 90), col = c < .7 ? '110,255,190' : c < .88 ? '110,220,255' : '190,130,255'; q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-100, -120, 200, 220); g.restore(); } } });
    puff = make(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(236,240,248,.5)'); q.addColorStop(.5, 'rgba(228,234,244,.22)'); q.addColorStop(1, 'rgba(226,232,242,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  };
  Art.auroraAir = function (r, ox, oy, T) {
    if (!veil) paint(); const c = r.c, s = r.scale, X = x => ox + x * s, Y = y => oy + y * s, dark = r.sky ? Math.max(0, Math.min(1, (r.sky.lamp - .75) / .25)) : 0; c.save();
    for (const [i, [x, y]] of HEARTH.entries()) { const px = X(x), py = Y(y); if (px < -s * 2 || px > r.W + s * 2 || py < -s || py > r.H + s * 3) continue; for (let k = 0, n = r.calm ? 3 : 6; k < n; k++) { const q = (T * .13 + k / n + hash(i)) % 1, z = s * (.12 + q * .42); c.globalAlpha = Math.min(1, q * 7) * (1 - q) * .75; c.drawImage(puff, px + (Math.sin(q * 5 + T * .3 + i * 2) * .1 + q * .42) * s - z, py - q * 1.5 * s - z, z * 2, z * 2); } }
    if (dark > .02) { c.globalCompositeOperation = 'lighter';
      const fold = (x0, y0, w, h, a, v, j) => { const off = ((T * v + j * .37) % 1) * w, sway = Math.sin(T * .16 + j * 2) * .12 * h; c.globalAlpha = dark * a * (.8 + .2 * Math.sin(T * .23 + j * 1.7)); for (const o of [-w, 0]) c.drawImage(veil, x0 + off + o, y0 + sway, w + 1, h); };
      for (let j = 0; j < 3; j++) { const w = s * (17 + j * 4), x0 = X(-6.5); fold(x0, Y(-4.6 + j * .9), w, s * 4.6, .62 - j * .12, .006 + j * .003, j); if (x0 + w < r.W) fold(x0 + w, Y(-4.6 + j * .9), w, s * 4.6, .62 - j * .12, .006 + j * .003, j); }
      const [lx, ly, lw, lh] = LAKE; c.beginPath(); c.ellipse(X(lx), Y(ly), lw * s, lh * s, 0, 0, Math.PI * 2); c.clip(); c.translate(0, Y(ly) * 2); c.scale(1, -1); for (let j = 0; j < 2; j++) fold(X(lx) - s * 3, Y(ly) - s * (1.5 - j * .9), s * 6, s * 2.6, .5, .012, j + 4); }
    c.restore();
  };
})();
