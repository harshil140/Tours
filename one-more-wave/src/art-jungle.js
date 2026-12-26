'use strict';
/* === the rainforest === what lives on The Lost Temple: fire on the torches, warm showers that come and go, blue butterflies, floating seeds.
   Everything is a pure function of time, drawn only where the player looks. The lights at night are listed here for art-sky.js. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW;
  const hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); }, wrap = (v, m) => ((v % m) + m) % m;
  /* torches of the picture: [x, y] of the post, in tiles (tools/world/temple.json); bowls: the two fires at the temple stair, [x, y, height] */
  const TORCH = /*TORCH*/[[1.6,12.6],[8.4,14.75],[11.0,11.35],[4.0,9.35],[1.2,7.6],[5.0,3.35],[10.2,1.7],[16.0,3.6],[19.6,3.4],[25.0,1.45],[28.8,5.6],[22.6,8.05],[17.8,9.7],[20.9,13.5],[26.8,12.0]]/*END*/, BOWL = [[9, 8.62, .34], [9.9, 8.62, .34]];
  Art.torches = id => (id === 'temple' ? TORCH : []);

  /* ---------- fire ---------- a small licking flame, twelve pictures of it, painted once per size */
  const flame = (g, f) => {
    const a = f / 12 * TAU; g.globalCompositeOperation = 'lighter';
    for (const [w, h, col, al] of [[7.4, 21, '#ff4a10', .55], [5.6, 16.5, '#ff8a1c', .8], [3.6, 11, '#ffc84a', .9], [1.9, 6, '#fff3c0', .95]]) {
      const sway = Math.sin(a + h * .2) * w * .4, tall = h * (1 + .13 * Math.sin(a * 2 + w)), q = g.createLinearGradient(0, 1, 0, -tall); q.addColorStop(0, col); q.addColorStop(.6, col); q.addColorStop(1, col + '00');
      g.globalAlpha = al; g.fillStyle = q; g.beginPath(); g.moveTo(-w, -1); g.bezierCurveTo(-w * 1.15, -tall * .4, sway - w * .35, -tall * .55, sway, -tall); g.bezierCurveTo(sway + w * .3, -tall * .5, w * 1.2, -tall * .42, w, -1); g.quadraticCurveTo(0, 3, -w, -1); g.fill();
    }
  };
  const fires = R.drawBraziers;
  R.drawBraziers = function (T) {
    fires.call(this, T); if (MAP.id !== 'temple') return; const c = this.c, k = this.scale / Art.TILE, s = this.scale;
    const one = (x, y, up, z, i) => { const px = this.sx(x, y), py = this.sy(x, y) - up * s; if (px < -30 || py < -40 || px > this.W + 30 || py > this.H + 40) return; const f = (Math.floor(T * 13) + i * 5) % 12, im = this.sprite('torch' + f, 40, 40, 20, 32, g => flame(g, f)); this.blob('#ff8a2a', px, py - 5 * k, 15 * k * z, .3 + .05 * Math.sin(T * 11 + i)); c.drawImage(im, px - 20 * k * z, py - 32 * k * z, 40 * k * z, 40 * k * z); };
    c.save(); TORCH.forEach(([x, y], i) => one(x, y, .47, .72, i)); BOWL.forEach(([x, y, up], i) => one(x, y, up, .72, i + 3)); c.restore();
  };

  /* ---------- butterflies ---------- one wing painted once; two of them open and close */
  let wing = null; const COL = ['#2f9cff', '#2f9cff', '#ffb02a', '#38d0c0', '#ff7a9a'];
  const wings = () => { wing = COL.map(col => { const v = document.createElement('canvas'); v.width = 40; v.height = 56; const g = v.getContext('2d'); for (const [w, a] of [['#16161e', 0], [col, 3.4]]) { g.fillStyle = w; g.beginPath(); g.moveTo(a, 28); g.bezierCurveTo(8, 2 + a, 34 - a, a, 38 - a, 9 + a); g.bezierCurveTo(40 - a, 22, 20, 29, a, 29); g.fill(); g.beginPath(); g.moveTo(a, 28); g.bezierCurveTo(18, 28 + a, 32 - a, 34, 28 - a, 45 - a); g.bezierCurveTo(20, 54 - a, 8, 46 - a, a, 30); g.fill(); } g.fillStyle = '#fff'; g.globalAlpha = .85; for (const [x, y] of [[33, 8], [35, 14], [25, 45]]) { g.beginPath(); g.arc(x, y, 1.5, 0, TAU); g.fill(); } return v; }); };
  /* how hard it rains at this moment, 0 to 1: a shower of about half a minute, then a long dry spell */
  Art.shower = T => { const q = wrap(T + 60, 145); return q > 34 ? 0 : Math.min(1, q / 7, (34 - q) / 9); };
  Art.jungleAir = function (r, ox, oy, T) {
    const c = r.c, s = r.scale, W = r.W, H = r.H, rain = r.calm ? 0 : Art.shower(T), day = 1 - (r.sky ? r.sky.lamp : 0); if (!wing) wings();
    /* seeds on the wind */
    for (let i = 0; i < 9; i++) { const x = wrap(hash(i) * W + ox * .7 + T * (5 + 5 * hash(i + 4)) + Math.sin(T * .6 + i * 2) * 16, W + 20) - 10, y = wrap(hash(i + 20) * H + oy * .7 + Math.sin(T * .4 + i) * 22 - T * 3, H + 20) - 10; r.blob('#f4ffd8', x, y, s * .055, .38 + .25 * Math.sin(T * 1.3 + i)); }
    /* butterflies stay near the flowers and keep still when a great battle fills the screen; at night the fireflies take over */
    const fly = day * (1 - rain) * (1 - (r.crowd || 0)); if (fly > .05) for (let i = 0; i < 11; i++) {
      const bx = 1.5 + hash(i + 40) * 29, by = 1 + hash(i + 60) * 13.5, t = T * (.16 + hash(i) * .08) + i * 3, wx = Math.sin(t * 2.1) * 1.5 + Math.sin(t * 5.3) * .35, wy = Math.cos(t * 1.7) * .8 + Math.sin(t * 7.1) * .16, x = ox + (bx + wx) * s, y = oy + (by + wy) * s; if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      const beat = .2 + .8 * Math.abs(Math.sin(T * (6 + hash(i + 7) * 3) + i)), z = s * .0042 * (.8 + hash(i + 9) * .4), dir = Math.cos(t * 2.1) * .5, im = wing[i % 5];
      c.globalAlpha = .26 * fly; c.fillStyle = '#0a140a'; c.beginPath(); c.ellipse(x + s * .1, y + s * .3, s * .07 * beat, s * .03, 0, 0, TAU); c.fill(); c.globalAlpha = Math.min(1, fly * 1.6); c.save(); c.translate(x, y); c.rotate(dir); for (const m of [-1, 1]) { c.save(); c.scale(m * beat * z, z); c.drawImage(im, 0, -28); c.restore(); } c.fillStyle = '#17171d'; c.fillRect(-z * 1.4, -z * 13, z * 2.8, z * 27); c.restore();
    }
    c.globalAlpha = 1; if (rain < .02) return;
    /* a warm shower: thin strokes in two depths, all in one line, and rings where drops land */
    const u = Math.max(.8, Math.min(1.5, s / 44)); c.lineCap = 'round';
    for (const [n, len, fall, wide, a, slide] of [[70, 15, 620, .9, .36, .6], [34, 26, 860, 1.3, .44, 1.2]]) {
      c.globalAlpha = a * rain; c.strokeStyle = '#dcefff'; c.lineWidth = wide * u; c.beginPath(); const m = Math.round(n * rain * Math.min(1.5, W * H / 290000));
      for (let i = 0; i < m; i++) { const v = .85 + hash(i + n) * .3, x = wrap(hash(i) * (W + 60) + ox * slide - T * fall * .16 * v, W + 60) - 30, y = wrap(hash(i + 90) * (H + 60) + oy * slide + T * fall * v, H + 60) - 40; c.moveTo(x, y); c.lineTo(x - len * .16 * u, y + len * u); } c.stroke();
    }
    c.strokeStyle = '#e8f6ff'; c.lineWidth = .8 * u; for (let i = 0; i < 16 * rain; i++) { const p = T * 1.9 + hash(i) * 7, n = Math.floor(p), q = p - n, x = ox + (hash(i * 7 + n) * 38 - 3) * s, y = oy + (hash(i * 13 + n + 5) * 20 - 3) * s; if (x < 0 || y < 0 || x > W || y > H) continue; c.globalAlpha = (1 - q) * .4 * rain; c.beginPath(); c.ellipse(x, y, s * .16 * q, s * .075 * q, 0, 0, TAU); c.stroke(); }
    c.globalAlpha = 1;
  };
})();
