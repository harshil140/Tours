'use strict';
/* === Winterhearth === smoke from every chimney; in the dark, northern lights over the forest and, fainter, in the ice of the lake. Everything soft and slow */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };
  const HEARTH = [[.9, 1.5], [7.3, 1.5], [10.4, 3.8], [-2.7, 5.7], [11.2, 11.6], [-3.0, 15.6], [4.4, 16.9], [9.6, 15.9], [-3.4, 10.3], [11.6, 7.0], [-2.45, 1.2]].map(([x, y]) => [x + .4, y - 1.12]), LAKE = [4.05, 8.1, 1.12, 1.38];
  let veil = null, puff = null;
  const make = (w, h, f) => { const v = document.createElement('canvas'); v.width = w; v.height = h; f(v.getContext('2d')); return v; };
  /* a curtain of light: many narrow soft folds, green below, violet above; it repeats without a seam */
  const paint = () => {
    veil = make(768, 192, g => { for (let i = 0; i < 150; i++) { const x = hash(i) * 768, w = 26 + 60 * hash(i + 200), y = 104 + 34 * Math.sin(x / 768 * Math.PI * 4) + 14 * hash(i + 77), h = 60 + 70 * hash(i + 31), a = .05 + .07 * hash(i + 9), c = hash(i + 55); for (const o of [-768, 0, 768]) { g.save(); g.translate(x + o, y); g.scale(w / 100, h / 100); const q = g.createRadialGradient(0, 0, 0, 0, -20, 90), col = c < .7 ? '90,255,150' : c < .88 ? '90,235,215' : '190,130,255'; q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-100, -120, 200, 220); g.restore(); } } });
    puff = make(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(236,240,248,.5)'); q.addColorStop(.5, 'rgba(228,234,244,.22)'); q.addColorStop(1, 'rgba(226,232,242,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  };
  /* the folds drift over each other in two small pictures, whose rims melt away; about fourteen times a second, for they are slow */
  let sky = null, ice = null, at = -9;
  const drift = (g, W, H, n, T) => { g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; for (let j = 0; j < n; j++) { const w = 768 + j * 170, off = (T * (4 + j * 2.6) + j * 290) % w; g.globalAlpha = (.75 + .25 * Math.sin(T * .23 + j * 1.7)) * (1 - j * .2); for (let x = off - w; x < W; x += w) g.drawImage(veil, x, Math.sin(T * .16 + j * 2) * 12 + j * 14 - 10, w, H); } g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; };
  const weave = T => {
    if (!sky) { sky = make(768, 256, () => {}); ice = make(256, 256, () => {}); }
    let g = sky.getContext('2d'); drift(g, 768, 256, 3, T); let q = g.createLinearGradient(0, 0, 0, 256); for (const [p, a] of [[0, .7], [.45, 1], [.68, .55], [.86, .14], [1, 0]]) q.addColorStop(p, `rgba(0,0,0,${a})`); g.fillStyle = q; g.fillRect(0, 0, 768, 256);
    g = ice.getContext('2d'); g.save(); g.translate(0, 256); g.scale(1, -1); drift(g, 256, 256, 2, T); g.restore(); q = g.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, '#000'); q.addColorStop(.6, 'rgba(0,0,0,.8)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = q; g.fillRect(0, 0, 256, 256);
  };
  Art.auroraAir = function (r, ox, oy, T) {
    if (!veil) paint(); const c = r.c, s = r.scale, X = x => ox + x * s, Y = y => oy + y * s, dark = r.sky ? Math.max(0, Math.min(1, (r.sky.lamp - .75) / .25)) : 0; c.save();
    for (const [i, [x, y]] of HEARTH.entries()) { const px = X(x), py = Y(y); if (px < -s * 2 || px > r.W + s * 2 || py < -s || py > r.H + s * 3) continue; for (let k = 0, n = r.calm ? 3 : 6; k < n; k++) { const q = (T * .13 + k / n + hash(i)) % 1, z = s * (.12 + q * .42); c.globalAlpha = Math.min(1, q * 7) * (1 - q) * .75; c.drawImage(puff, px + (Math.sin(q * 5 + T * .3 + i * 2) * .1 + q * .42) * s - z, py - q * 1.5 * s - z, z * 2, z * 2); } }
    if (dark > .02) { if (T - at > .07 || T < at) { at = T; weave(T); }
      c.globalCompositeOperation = 'lighter'; c.imageSmoothingQuality = 'high'; c.globalAlpha = dark * .95; c.drawImage(sky, X(-7.5), Y(-5.2), s * 23, s * 5.8);
      const [lx, ly, lw, lh] = LAKE; c.globalAlpha = dark * .6; c.drawImage(ice, X(lx - lw), Y(ly - lh), lw * 2 * s, lh * 2 * s); }
    c.restore();
  };
})();
