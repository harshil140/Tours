'use strict';
/* === the storm === Monsoon Bay: warm rain that never quite stops, dark clouds along the sea, now and then a faint light inside them, thunder long after.
   The hour never moves here (Sky.now in art-sky.js). Lightning is a glow within one cloud, sometimes a thin thread creeping through it, and a faint answer in the water; it never lights the
   screen. When it comes is a pure function of the time, so ui.js can send the thunder after it. Drawing only. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW;
  const hash = n => { const v = Math.sin(n * 91.7 + 1.3) * 43758.5; return v - Math.floor(v); }, wrap = (v, m) => ((v % m) + m) % m;
  const on = r => MAP.def && MAP.def.storm && r.cam;

  /* ---------- when it lights up ---------- once in a stretch of half a minute or so. age: seconds since; far: 0 near .. 1 far; bolt: the thread is seen too */
  const SPAN = 34;
  Art.strike = T => { const n = Math.floor(T / SPAN), at = 5 + hash(n) * 20, far = hash(n + 40); return { n, age: T - n * SPAN - at, far, wait: 2.2 + far * 2.2, cloud: [0, 1, 0, 2][Math.floor(hash(n + 80) * 4)], bolt: n % 2 === 1, x: hash(n + 120) }; };
  /* how bright, 0 to 1: it swells within a third of a second, breathes once more and dies away slowly. Never a flash */
  const glow = a => a < 0 || a > 2.6 ? 0 : a < .32 ? a / .32 : (1 - (a - .32) / 2.28) ** 1.6 * (.82 + .18 * Math.cos((a - .32) * 7));

  /* ---------- a bank of cloud ---------- two pictures, painted once from noise */
  let banks = null;
  const paint = () => { banks = [3, 8].map(seed => {
    const w = 384, h = 192, v = document.createElement('canvas'); v.width = w; v.height = h; const g = v.getContext('2d'), d = g.createImageData(w, h), grid = (o, q) => { const a = []; for (let i = 0; i < (q + 2) * (q + 2); i++) a.push(hash(i * 1.37 + o * 31 + seed * 7)); return a; }, OCT = [4, 8, 16, 32, 64].map((q, o) => [q, grid(o, q), .5 ** o]);
    const at = (x, y) => { let s = 0; for (const [q, a, k] of OCT) { const X = x * q, Y = y * q * .6, i = Math.floor(X), j = Math.floor(Y), u = X - i, z = Y - j, U = u * u * (3 - 2 * u), Z = z * z * (3 - 2 * z), n = q + 2, m = a[j * n + i], b = a[j * n + i + 1], c = a[(j + 1) * n + i], e = a[(j + 1) * n + i + 1]; s += k * (m + (b - m) * U + (c - m) * Z + (m - b - c + e) * U * Z); } return s / 1.94; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, z = y / h, n = at(u, z), r = Math.hypot((u - .5) * 2, (z - .5) * 2.1), a = Math.max(0, Math.min(1, (n * 1.5 - .32 - r * .62) * 2.6)), up = Math.max(-1, Math.min(1, (at(u, Math.max(0, z - .05)) - n) * -7)), l = 74 + up * 26 + n * 26, i = (y * w + x) * 4;
      d.data[i] = l * .82; d.data[i + 1] = l * .95; d.data[i + 2] = l * 1.14; d.data[i + 3] = a * a * (3 - 2 * a) * 255;
    }
    g.putImageData(d, 0, 0); return v;
  }); };
  /* where they hang: middle and half width in tiles, only along the rim of the picture: lower down they looked like smoke on the water. The first three light up */
  const CLOUDS = [[1.3, -1.3, 3.2], [6.4, -2.5, 4.0], [-4.6, -2.1, 3.6], [11.8, -2.6, 4.2], [-7.0, 3.6, 2.4], [-7.2, 14.4, 2.6]];
  /* water that catches the light for a moment, wherever it comes from: the two coves and the open sea off the beach [x, y, reach] */
  const MIRROR = [[1.25, 6.35, 1.1], [1.0, 12.15, 1.0], [-1.9, 6.4, 1.7], [-2.2, 11.4, 1.7], [-3.2, .2, 2]];
  const place = (i, T) => { const [x, y, w] = CLOUDS[i]; return [x + Math.sin(T * .021 + i * 2.1) * .7, y + Math.sin(T * .017 + i) * .16, w]; };

  /* a thin thread that creeps along inside the cloud, forked twice; the same for the whole strike */
  const thread = (n, x, y, w) => { const l = [], N = 13, dir = hash(n) > .5 ? 1 : -1; let v = y; for (let i = 0; i <= N; i++) { v += (hash(n * 13 + i) - .5) * w * .085; l.push([x + dir * w * (i / N - .5) + (hash(n * 5 + i) - .5) * w * .03, v]); } return [l, ...[4, 8].map((k, m) => { const [a, b] = l[k], f = [[a, b]]; for (let i = 1; i < 5; i++) f.push([a + dir * w * .045 * i, b + (m ? -1 : 1) * w * (.025 * i + (hash(n * 7 + i + m * 9) - .5) * .035)]); return f; })]; };

  const light = R.daylight;
  R.daylight = function (T) {
    light.call(this, T); if (!on(this)) return; if (!banks) paint();
    const c = this.c, s = this.scale, X = x => this.ox + (x + .5) * s, Y = y => this.oy + (y + .5) * s, k = Art.strike(this.time), lit = glow(k.age); c.save();
    CLOUDS.forEach((q, i) => {
      const [x, y, w] = place(i, this.time), W = w * 2 * s, H = W * .5, px = X(x) - W / 2, py = Y(y) - H / 2; if (px > this.W || py > this.H || px + W < 0 || py + H < 0) return;
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = .8; c.drawImage(banks[i % 2], px, py, W, H);
      if (lit > .01 && k.cloud === i) {
        const gx = px + W * (.42 + .3 * k.x), gy = py + H * .5;
        if (k.bolt) { const [l, f, e] = thread(k.n, gx, gy + H * .1, s * 3); c.strokeStyle = '#cfdcfa'; c.lineCap = c.lineJoin = 'round'; for (const [line, wide, a] of [[l, 3.6, .12], [l, 1.1, .6], [f, .8, .36], [e, .8, .36]]) { c.globalAlpha = a * Math.max(0, lit * 1.3 - .3); c.lineWidth = wide * Math.max(.8, s / 44); c.beginPath(); line.forEach(p => c.lineTo(...p)); c.stroke(); } }
        c.globalCompositeOperation = 'lighter'; this.blob('#8ea6e0', gx, gy, s * 2.1, .42 * lit * (1 - k.far * .35)); /* inside this one cloud only */
      }
    });
    if (lit > .01) { c.globalCompositeOperation = 'lighter'; for (const [x, y, q] of MIRROR) this.blob('#7f98cc', X(x), Y(y), s * q, .34 * lit * (1 - k.far * .5)); }
    c.restore();
  };

  /* ---------- rain ---------- slanting strokes in up to three depths, all in one line each, and rings where drops land. dir: 1 with the wind off the sea, -1 against it */
  Art.rainfall = (r, ox, oy, T, rain, dir, DEPTHS, rings, slant) => {
    const c = r.c, s = r.scale, W = r.W, H = r.H, V = MAP.def.view, u = Math.max(.8, Math.min(1.5, s / 44)); c.lineCap = 'round';
    for (const [n, len, fall, wide, a, slide] of DEPTHS) {
      c.globalAlpha = a * rain; c.strokeStyle = '#dcefff'; c.lineWidth = wide * u; c.beginPath(); const m = Math.round(n * rain * Math.min(1.5, W * H / 290000));
      for (let i = 0; i < m; i++) { const v = .85 + hash(i + n) * .3, x = wrap(hash(i) * (W + 60) + ox * slide + dir * T * fall * slant * v, W + 60) - 30, y = wrap(hash(i + 90) * (H + 60) + oy * slide + T * fall * v, H + 60) - 40; c.moveTo(x, y); c.lineTo(x + dir * len * slant * u, y + len * u); } c.stroke();
    }
    c.strokeStyle = '#e8f6ff'; c.lineWidth = .8 * u; for (let i = 0; i < rings * rain; i++) { const p = T * 1.9 + hash(i) * 7, n = Math.floor(p), q = p - n, x = ox + (hash(i * 7 + n) * (V ? V[2] - V[0] : 38) + (V ? V[0] : -3)) * s, y = oy + (hash(i * 13 + n + 5) * 20 - 3) * s; if (x < 0 || y < 0 || x > W || y > H) continue; c.globalAlpha = (1 - q) * .4 * rain; c.beginPath(); c.ellipse(x, y, s * .16 * q, s * .075 * q, 0, 0, TAU); c.stroke(); }
    c.globalAlpha = 1;
  };
  Art.stormAir = (r, ox, oy, T) => {
    if (!on(r)) return; const gust = .74 + .16 * Math.sin(T * .13) + .1 * Math.sin(T * .31 + 2), busy = 1 - .4 * (r.crowd || 0);
    Art.rainfall(r, ox, oy, T, gust * busy, 1, r.calm ? [[60, 16, 640, .9, .4, .6]] : [[110, 12, 560, .7, .32, .4], [100, 18, 700, .95, .42, .7], [36, 28, 900, 1.3, .42, 1.2]], r.calm ? 10 : 34, .24);
  };

  /* small rings where feet meet the wet road */
  const ground = R.drawGround;
  R.drawGround = function () {
    ground.call(this); if (!on(this) || this.calm || this.crowd > .6) return; const c = this.c, s = this.scale, T = this.time, l = this.view && this.view.sim ? this.view.sim.enemies : []; let m = 0; c.save(); c.strokeStyle = '#dfeef4'; c.lineWidth = Math.max(.7, s * .018);
    for (const e of l) { if (e.dead || e.def.fly || e.frozen > 0 || !(e.out > .6)) continue; if (m++ > 18) break; const q = (T * 1.5 + e.id * .37) % 1, x = this.sx(e.x, e.y), y = this.sy(e.x, e.y) + s * .1; if (x < 0 || y < 0 || x > this.W || y > this.H) continue; c.globalAlpha = (1 - q) * .34; c.beginPath(); c.ellipse(x, y, s * (.1 + .2 * q), s * (.045 + .09 * q), 0, 0, TAU); c.stroke(); }
    c.restore();
  };
})();
