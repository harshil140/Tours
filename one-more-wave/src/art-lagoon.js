'use strict';
/* === the warm sea === what lives round Turquoise Lagoon: shoals of small fish, a turtle, white gulls. A pure function of time, drawn only where the player looks.
   The moving water itself is in art-water.js; the piers and boats belong to the picture. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW;
  const hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };
  const sheet = (w, h, f) => { const v = document.createElement('canvas'); v.width = w; v.height = h; f(v.getContext('2d')); return v; };
  let fish = null, turtle = null, gull = null;
  const paint = () => {
    fish = [['#ffd24a', '#e88a1c'], ['#f4f8ff', '#4aa0d8'], ['#ff9a5a', '#fff0d8']].map(([a, b]) => sheet(64, 28, g => { g.fillStyle = a; g.beginPath(); g.moveTo(62, 14); g.bezierCurveTo(52, 3, 28, 4, 14, 13); g.lineTo(2, 5); g.lineTo(6, 14); g.lineTo(2, 23); g.lineTo(14, 15); g.bezierCurveTo(28, 24, 52, 25, 62, 14); g.fill(); g.fillStyle = b; for (const x of [30, 44]) { g.beginPath(); g.ellipse(x, 14, 3, 8, 0, 0, TAU); g.fill(); } }));
    turtle = sheet(140, 140, g => { g.translate(70, 70); g.fillStyle = '#4a5c34'; g.beginPath(); g.ellipse(0, 0, 36, 29, 0, 0, TAU); g.fill(); g.fillStyle = '#7f9a50'; g.beginPath(); g.ellipse(0, 0, 31, 24, 0, 0, TAU); g.fill(); g.strokeStyle = '#4a5c34'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 12, Math.sin(a) * 10); g.lineTo(Math.cos(a) * 31, Math.sin(a) * 24); g.stroke(); } g.fillStyle = '#a4bb66'; g.beginPath(); g.ellipse(0, 0, 12, 10, 0, 0, TAU); g.fill(); g.stroke(); });
    gull = [0, 1, 2].map(f => sheet(96, 56, g => { const up = [-16, -3, 9][f]; g.fillStyle = '#fbfdff'; g.beginPath(); g.moveTo(48, 24); g.quadraticCurveTo(28, 18 + up, 4, 30 + up); g.quadraticCurveTo(28, 26 + up * .5, 45, 35); g.lineTo(51, 35); g.quadraticCurveTo(68, 26 + up * .5, 92, 30 + up); g.quadraticCurveTo(68, 18 + up, 48, 24); g.fill(); g.fillStyle = '#5a6674'; for (const m of [4, 92]) { g.beginPath(); g.arc(m + (m < 9 ? 3 : -3), 29 + up, 3.4, 0, TAU); g.fill(); } g.fillStyle = '#e8eef4'; g.beginPath(); g.ellipse(48, 32, 5, 13, 0, 0, TAU); g.fill(); g.fillStyle = '#f0a030'; g.beginPath(); g.moveTo(45.5, 20); g.lineTo(50.5, 20); g.lineTo(48, 14); g.fill(); }));
  };
  const on = r => MAP.id === 'lagoon' && r.cam && !r.calm;
  /* middle and reach of each round trip, in tiles, all over open water */
  const SHOAL = [[8.9, 3.85, .5, 1.2], [-2.05, 7.1, .7, 1.2], [8.95, 10.65, 1, 1.2], [-3.05, 4.25, 1.3, 1.2], [.4, 17.3, .5, 1.2]], TURTLE = [8.85, 9.9, .7, 1.2];
  const ground = R.drawGround;
  R.drawGround = function () {
    ground.call(this); if (!on(this) || this.opts.water === false) return; if (!fish) paint(); const c = this.c, s = this.scale, T = this.time, dark = this.sky ? this.sky.lamp : 0, X = x => this.ox + (x + .5) * s, Y = y => this.oy + (y + .5) * s, seen = (x, y) => x > -s && y > -s && x < this.W + s && y < this.H + s; c.save();
    SHOAL.forEach(([mx, my, rx, ry], n) => {
      const w = (.1 + .03 * hash(n)) * (n % 2 ? -1 : 1), at = t => [mx + Math.cos(t) * rx, my + Math.sin(t) * ry]; if (!seen(X(mx), Y(my)) && !seen(...((q) => [X(q[0]), Y(q[1])])(at(T * w + n)))) return;
      for (let i = 0; i < 6; i++) { const t = T * w + n - i * .07 * Math.sign(w) - hash(i + n) * .05, [x, y] = at(t), [u, v] = at(t + w * .3), px = X(x + (hash(i * 3 + n) - .5) * .34), py = Y(y + (hash(i * 7 + n) - .5) * .28), a = Math.atan2(v - y, u - x) + Math.sin(T * 6 + i * 2) * .1, z = s * .0032 * (.8 + .4 * hash(i)); c.globalAlpha = .62 - .3 * dark; c.save(); c.translate(px, py); c.rotate(a); c.drawImage(fish[n % 3], -32 * z, -14 * z, 64 * z, 28 * z); c.restore(); }
    });
    { const [mx, my, rx, ry] = TURTLE, at = t => [mx + Math.cos(t) * rx, my + Math.sin(t) * ry], t = T * .06, [x, y] = at(t), [u, v] = at(t + .02), px = X(x), py = Y(y); if (seen(px, py)) { const z = s * .0052, k = Math.sin(T * 1.5); c.globalAlpha = .16; c.fillStyle = '#04303a'; c.beginPath(); c.ellipse(px + s * .1, py + s * .16, 38 * z, 28 * z, 0, 0, TAU); c.fill(); c.globalAlpha = .85 - .35 * dark; c.translate(px, py); c.rotate(Math.atan2(v - y, u - x)); c.scale(z, z); c.fillStyle = '#8aa65a'; for (const m of [-1, 1]) { c.save(); c.translate(20, m * 20); c.rotate(m * (.9 - .5 * k)); c.beginPath(); c.ellipse(-2, m * 17, 8, 22, 0, 0, TAU); c.fill(); c.restore(); c.save(); c.translate(-26, m * 15); c.rotate(m * (.4 * k - .6)); c.beginPath(); c.ellipse(0, m * 9, 6, 12, 0, 0, TAU); c.fill(); c.restore(); } c.beginPath(); c.ellipse(43, 0, 12, 9, 0, 0, TAU); c.fill(); c.drawImage(turtle, -70, -70); } }
    c.restore();
  };
  /* two gulls glide past now and then, by day */
  Art.seaAir = function (r, ox, oy, T) { if (on(r)) Art.gulls(r, ox, oy, T, [[-8, 3, 46], [-8, 10, 63]], 23); };
  /* birds: [where it comes in, height on the map, seconds for one flight], span: how many tiles it flies; also over Gullhaven Harbour */
  Art.gulls = function (r, ox, oy, T, birds, span) {
    if (!gull) paint(); const c = r.c, s = r.scale, day = 1 - (r.sky ? r.sky.lamp : 0); if (day < .1) return;
    for (let i = 0; i < birds.length; i++) { const [x0, y0, secs] = birds[i], q = (T / secs + i * .43) % 1, x = ox + (x0 + q * span) * s, y = oy + (y0 + Math.sin(q * 7 + i) * 1.8) * s; if (x < -s || x > r.W + s || y < -s || y > r.H + s * 2) continue; const z = s * .009, beat = Math.sin(T * .5 + i * 2) > .1 ? Math.floor(T * 7) % 4 : 1, f = gull[beat === 3 ? 1 : beat], a = Math.PI / 2 + Math.cos(q * 7 + i) * .4; c.save(); c.globalAlpha = .13 * day; c.fillStyle = '#0a2030'; c.beginPath(); c.ellipse(x + s * .5, y + s * 1.1, 30 * z, 8 * z, 0, 0, TAU); c.fill(); c.globalAlpha = Math.min(1, day * 1.5); c.translate(x, y); c.rotate(a); c.drawImage(f, -48 * z, -28 * z, 96 * z, 56 * z); c.restore(); }
  };
})();
