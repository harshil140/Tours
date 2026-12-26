'use strict';
/* === the spring valley === what lives on Blossom Vale: petals on the wind and koi in the pond. A pure function of time, drawn only where the player looks.
   Its stone lanterns and windows are listed in art-sky.js. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW;
  const hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); }, wrap = (v, m) => ((v % m) + m) % m;
  const sheet = (w, h, f) => { const v = document.createElement('canvas'); v.width = w; v.height = h; f(v.getContext('2d')); return v; };

  /* ---------- petals ---------- three pinks, painted once: a heart-shaped leaf, darker towards its stem */
  let petal = null;
  const petals = () => (petal = [['#ffd3e0', '#f08cae'], ['#ffe9f0', '#f3b3c8'], ['#ffbfd2', '#dd6f98']].map(([a, b]) => sheet(48, 48, g => { const q = g.createLinearGradient(24, 4, 24, 44); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.moveTo(24, 44); g.bezierCurveTo(4, 32, 8, 6, 20, 5); g.lineTo(24, 10); g.lineTo(28, 5); g.bezierCurveTo(40, 6, 44, 32, 24, 44); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(24, 40); g.quadraticCurveTo(21, 24, 24, 13); g.stroke(); })));
  Art.petalAir = function (r, ox, oy, T) {
    const c = r.c, s = r.scale, W = r.W + 40, H = r.H + 40, n = r.calm ? 8 : 20; if (!petal) petals(); c.save();
    for (let i = 0; i < n; i++) {
      const h = hash(i), fall = .16 + .16 * hash(i + 30), x = wrap(h * W + ox + T * s * (.2 + .16 * hash(i + 11)) + Math.sin(T * .7 + i * 2) * s * .4, W) - 20, y = wrap(hash(i + 50) * H + oy + T * s * fall + Math.sin(T * .9 + i) * s * .12, H) - 20, z = s * (.075 + .045 * hash(i + 70));
      const a = T * (.5 + h) + i, m = Math.cos(a) * z, k = Math.sin(a) * z, flip = .3 + .7 * Math.abs(Math.sin(T * (.8 + h * .6) + i * 2)); c.globalAlpha = .92; c.save(); c.transform(m / 24 * flip, k / 24 * flip, -k / 24, m / 24, x, y); c.drawImage(petal[i % 3], -24, -24); c.restore();
    }
    c.restore();
  };

  /* ---------- koi ---------- seen from above, a little under the surface; the tail beats, the body bends after it */
  const POND = { x: 9.0, y: 9.55, rx: 1.55, ry: .5 }, COL = [['#f4f0e6', '#e8622a'], ['#f08030', '#f8d8a0'], ['#f6f2ea', '#d8402a'], ['#e8b040', '#fbeec0'], ['#f07038', '#ffffff']];
  let koi = null; const fish = () => (koi = COL.map(([a, b], n) => sheet(96, 40, g => {
    g.fillStyle = a; g.globalAlpha = .75; for (const m of [-1, 1]) { g.beginPath(); g.moveTo(62, 20); g.quadraticCurveTo(56, 20 + m * 15, 46, 20 + m * 17); g.quadraticCurveTo(50, 20 + m * 9, 52, 20); g.fill(); } g.globalAlpha = 1;
    g.beginPath(); g.moveTo(92, 20); g.bezierCurveTo(84, 9, 58, 8, 22, 18); g.lineTo(22, 22); g.bezierCurveTo(58, 32, 84, 31, 92, 20); g.fill(); g.save(); g.clip(); g.fillStyle = b; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(80 - i * 17 + hash(n * 5 + i) * 6, 17 + hash(n + i * 3) * 7, 7, 5.5, i, 0, TAU); g.fill(); } g.restore();
  })));
  const ground = R.drawGround;
  R.drawGround = function () {
    ground.call(this); if (MAP.id !== 'blossom' || !this.cam || this.calm || this.opts.water === false) return; const c = this.c, s = this.scale, T = this.time, px = this.ox + (POND.x + .5) * s, py = this.oy + (POND.y + .5) * s + s * .3;
    if (px < -s * 2 || py < -s || px > this.W + s * 2 || py > this.H + s) return; if (!koi) fish(); const dark = this.sky ? this.sky.lamp : 0; c.save();
    for (let i = 0; i < 5; i++) {
      const w = (.13 + .05 * hash(i)) * (i % 2 ? -1 : 1), at = t => [Math.cos(t) * POND.rx * (.55 + .4 * hash(i + 3)) + Math.sin(t * 2.3 + i) * .14, Math.sin(t) * POND.ry * (.5 + .45 * hash(i + 8))], t = T * w + i * 1.31, [x, y] = at(t), [u, v] = at(t + w * .2), a = Math.atan2(v - y, u - x), z = s * .0044 * (.85 + .3 * hash(i + 6)), beat = Math.sin(T * 3.1 + i * 2);
      const X = px + x * s, Y = py + y * s; c.globalAlpha = .2; c.fillStyle = '#04242c'; c.beginPath(); c.ellipse(X + s * .05, Y + s * .09, 34 * z, 9 * z, a, 0, TAU); c.fill();
      c.globalAlpha = .8 - .3 * dark; c.save(); c.translate(X, Y); c.scale(1, .82); c.rotate(a); c.transform(1, beat * .06, 0, 1, 0, 0); c.drawImage(koi[i], -52 * z, -20 * z, 96 * z, 40 * z); c.fillStyle = COL[i][0]; c.globalAlpha *= .8; c.beginPath(); c.moveTo(-28 * z, 0); c.quadraticCurveTo(-40 * z, (-9 + beat * 4) * z, -50 * z, (-9 + beat * 9) * z); c.quadraticCurveTo(-43 * z, beat * 5 * z, -50 * z, (9 + beat * 9) * z); c.quadraticCurveTo(-40 * z, (9 + beat * 4) * z, -28 * z, 0); c.fill(); c.restore();
    }
    c.restore();
  };
})();
