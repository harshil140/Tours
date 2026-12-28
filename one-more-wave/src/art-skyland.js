'use strict';
/* === Skyloop Isles === thin cloud drifting past under the islands' feet and now and then a shred over them, balloons that sail by, water falling from the edges */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); }, wrap = (v, m) => ((v % m) + m) % m;
  let shreds = null; const shred = k => { const v = document.createElement('canvas'); v.width = 384; v.height = 160; const g = v.getContext('2d'); for (let i = 0; i < 34; i++) { const u = hash(i + k * 50), x = 56 + u * 272, y = 84 + (hash(i + k * 50 + 31) - .5) * 60 * (1 - Math.abs(u - .5)), r = (18 + 30 * hash(i + 17 + k)) * (1.15 - Math.abs(u - .5)), q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(x, y); g.scale(1.4, .8); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); } return v; };
  /* [x of the lip, y of it, width, how far it falls]: the springs of tools/world/sky.json */
  const FALLS = [[-.7, 6.75, .56, 2.6], [9.1, 7.1, .54, 2.4], [24.7, 8.0, .5, 2.5]];
  Art.cloudAir = function (r, ox, oy, T) {
    const c = r.c, s = r.scale, X = x => ox + x * s, Y = y => oy + y * s; if (!shreds) shreds = [shred(0), shred(1), shred(2)]; c.save();
    for (const [n, [x, y, w, h]] of FALLS.entries()) { if (X(x + 1) < 0 || X(x - 1) > r.W || Y(y + h) < 0 || Y(y) > r.H) continue; for (let i = 0, m = r.calm ? 5 : 11; i < m; i++) { const q = (T * (.5 + .16 * hash(i + n * 20)) + hash(i + n * 30)) % 1, l = q * q * .75 + q * .25, u = (hash(i * 3 + n) - .5) * w; c.globalAlpha = Math.min(1, q * 6) * (1 - q) * .75; const px = X(x + u * (1 + .3 * l)), py = Y(y + l * h), z = s * (.16 + .3 * q), g = c.createLinearGradient(0, py - z, 0, py); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.95)'); c.fillStyle = g; c.fillRect(px - s * .018, py - z, s * .036, z); } }
    const b = Art.img('balloon'); if (b) for (let i = 0; i < 3; i++) { const far = [.8, .62, .95][i], span = 54, x = wrap(hash(i + 3) * span + T * (.16 + .05 * i) * (i === 1 ? -1 : 1), span) - 15, y = [-3.1, -5.2, 10.4][i] + Math.sin(T * .35 + i * 2) * .22, w = 1.8 * far * s, h = w * b.naturalHeight / b.naturalWidth, px = X(x), py = Y(y); if (px < -w || px > r.W + w || py < -h || py > r.H + h) continue; c.globalAlpha = 1; c.save(); c.translate(px, py); c.rotate(Math.sin(T * .5 + i) * .03); c.drawImage(b, -w / 2, -h / 2, w, h); c.restore(); }
    for (let i = 0, n = r.calm ? 4 : 8; i < n; i++) { const w = s * (5 + 4 * hash(i + 5)), h = w * .42, span = 62, x = X(wrap(hash(i) * span + T * (.13 + .1 * hash(i + 21)), span) - 19), y = Y([-3.6, 9.2, -1.9, 10.8, 8.6, -5, 11.8, 3.6][i] + hash(i + 40)); if (x + w < 0 || x - w > r.W || y + h < 0 || y - h > r.H) continue; c.globalAlpha = i === 7 ? .16 : .6; c.drawImage(shreds[i % 3], x - w / 2, y - h / 2, w, h); }
    c.restore();
  };
})();
