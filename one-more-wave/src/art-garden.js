'use strict';
/* === Rosecrown Gardens === what lives in the palace garden: swans on the two ponds, falling drops in the great fountain, rose petals on the wind, butterflies over the beds by day.
   Pure functions of time, drawn only where the player looks. The picture itself comes from tools/world/garden.py. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, { MAP } = OMW, TAU = Math.PI * 2, hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); }, wrap = (v, m) => ((v % m) + m) % m;
  const on = r => MAP.id === 'garden' && r.cam;
  /* middle of a pond, reach of the round, pace, start, size */
  const SWANS = [[1.25, 6.72, .62, .3, .085, 0, 1], [1.25, 6.72, .5, .24, .085, 2.6, .86], [23.35, 6.72, .62, .3, -.08, 1, 1], [23.35, 6.72, .5, .24, -.08, 3.8, .86]], BEDS = [[2.0, .5], [22.6, .5], [8.4, .3], [16.2, .3], [10.2, 10.6], [14.4, 10.6], [5.1, 8.7], [19.5, 8.7]], FOUNTAIN = [12.3, .62];
  const ground = R.drawGround;
  R.drawGround = function () {
    ground.call(this); const im = on(this) && Art.img('swan'); if (!im) return; const c = this.c, s = this.scale, T = this.time;
    for (const [mx, my, rx, ry, w, t0, z] of SWANS) {
      const a = T * w + t0, x = mx + Math.cos(a) * rx, y = my + Math.sin(a) * ry, px = this.ox + (x + .5) * s, py = this.oy + (y + .5) * s + Math.sin(T * 1.3 + t0) * s * .008; if (px < -s || py < -s || px > this.W + s || py > this.H + s) continue;
      const vx = -Math.sin(a) * Math.sign(w), q = Math.max(0, Math.min(1, vx * 2.4 + .5)), W = s * .62 * z, H = W * im.naturalHeight / im.naturalWidth, put = (dir, k, mirror) => { if (k < .01) return; c.save(); c.globalAlpha = k * (mirror ? .2 : 1); c.translate(px, py); c.scale(dir, mirror ? -.55 : 1); c.drawImage(im, -W / 2, -H * .93, W, H); c.restore(); };
      c.save(); c.strokeStyle = '#eafcff'; c.lineWidth = Math.max(.6, s * .012); for (let i = 0; i < 2; i++) { const g = (T * .4 + i / 2 + t0) % 1; c.globalAlpha = .28 * (1 - g); c.beginPath(); c.ellipse(px, py, W * (.42 + g * .4), W * (.12 + g * .16), 0, 0, TAU); c.stroke(); } c.restore();
      put(1, q, true); put(-1, 1 - q, true); put(1, q >= .5 ? 1 : q * 2); put(-1, q <= .5 ? 1 : (1 - q) * 2); /* it turns by melting from one side into the other */
    }
  };
  let petal = null, fly = null; const make = (w, h, f) => { const v = document.createElement('canvas'); v.width = w; v.height = h; f(v.getContext('2d')); return v; };
  const paint = () => {
    petal = ['#f27a9c', '#ffc4d2', '#fff4ee', '#d8283c'].map(col => make(40, 32, g => { g.translate(20, 16); g.fillStyle = col; g.beginPath(); g.moveTo(-14, 2); g.bezierCurveTo(-12, -13, 10, -14, 15, -1); g.bezierCurveTo(11, 11, -8, 13, -14, 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-10, 1); g.quadraticCurveTo(0, -5, 11, -2); g.stroke(); }));
    fly = ['#ffffff', '#ffd24a', '#9fd0ff'].map(col => make(32, 32, g => { g.fillStyle = col; g.globalAlpha = .95; g.beginPath(); g.ellipse(17, 10, 11, 7.5, .5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(14, 22, 7.5, 5.5, -.5, 0, TAU); g.fill(); g.fillStyle = 'rgba(40,24,20,.7)'; g.beginPath(); g.arc(24, 14, 2.4, 0, TAU); g.fill(); }));
  };
  Art.gardenAir = function (r, ox, oy, T) {
    if (!on(r)) return; if (!petal) paint(); const c = r.c, s = r.scale, X = x => ox + x * s, Y = y => oy + y * s, day = 1 - (r.sky ? r.sky.lamp : 0), seen = (x, y) => x > -s && y > -s && x < r.W + s && y < r.H + s; c.save();
    if (seen(X(FOUNTAIN[0]), Y(FOUNTAIN[1]))) for (let i = 0, n = r.calm ? 10 : 26; i < n; i++) { /* drops on their way down, a sparkle where they land */
      const q = (T * (.75 + .3 * hash(i)) + hash(i + 40)) % 1, a = hash(i + 7) * TAU, low = i % 2, r0 = low ? .43 : .2, r1 = r0 + .16, h0 = low ? .1 : .33, x = FOUNTAIN[0] + Math.cos(a) * (r0 + (r1 - r0) * Math.sqrt(q)), y = FOUNTAIN[1] + Math.sin(a) * (r0 + (r1 - r0) * Math.sqrt(q)) * .74 - h0 + (low ? .27 : .22) * q * q; c.globalAlpha = .85 * Math.min(1, q * 6) * (1 - q * .5); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(X(x), Y(y), s * .012, s * .03, 0, 0, TAU); c.fill();
    }
    for (let i = 0, n = r.calm ? 6 : 15; i < n; i++) { /* petals */
      const span = 34, x = X(wrap(hash(i) * span + T * (.34 + .2 * hash(i + 3)), span) - 5), y = Y(wrap(hash(i + 20) * 18 + T * (.13 + .08 * hash(i + 9)), 18) - 4 + Math.sin(T * .7 + i * 2) * .3); if (!seen(x, y)) continue; const z = s * (.0026 + .0016 * hash(i + 5)); c.save(); c.globalAlpha = .85; c.translate(x, y); c.rotate(Math.sin(T * .8 + i) * .9 + i); c.scale(1, .62 + .3 * Math.sin(T * 1.7 + i * 3)); c.drawImage(petal[i % 4], -20 * z, -16 * z, 40 * z, 32 * z); c.restore();
    }
    if (day > .2) BEDS.forEach(([bx, by], i) => { /* two wings that open and close */
      const x = X(bx + Math.sin(T * .37 + i * 2) * .75 + Math.sin(T * 1.1 + i) * .16), y = Y(by - .25 + Math.sin(T * .53 + i * 3) * .3 + Math.sin(T * 2.1 + i) * .05); if (!seen(x, y)) return; const z = s * .0042, beat = .3 + .7 * Math.abs(Math.sin(T * 7 + i * 2)), im = fly[i % 3]; for (const d of [-1, 1]) { c.save(); c.globalAlpha = Math.min(1, day * 1.4); c.translate(x, y); c.rotate(Math.sin(T * .37 + i) * .5); c.scale(d * beat, 1); c.drawImage(im, -26 * z, -14 * z, 32 * z, 32 * z); c.restore(); }
    });
    c.restore();
  };
})();
