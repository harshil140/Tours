'use strict';
/* === Amber Hollow === the mill wheel turns in the brook, maple leaves come down one by one, and in the morning a thin mist lies over the land.
   wheel_autumn.webp: a sixth of a turn in WHEEL.n pictures (after that the wheel looks the same again), cut out by tools/world/wheel.py. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, { MAP } = OMW, here = () => MAP.id === 'autumn', hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); }, wrap = (v, m) => ((v % m) + m) % m;
  const WHEEL = { box: [5.0, 6.9, 6.6, 8.5], n: 20, across: 5, turn: 4.2 }; /* turn: seconds for the sixth of a turn */
  const ground = R.drawGround;
  R.drawGround = function () {
    ground.call(this); const im = here() && this.cam && Art.img('wheel_autumn'); if (!im || this.calm) return;
    const c = this.c, s = this.scale, [x0, y0, x1, y1] = WHEEL.box, x = this.ox + (x0 + .5) * s, y = this.oy + (y0 + .5) * s, w = (x1 - x0) * s, h = (y1 - y0) * s; if (x > this.W || y > this.H || x + w < 0 || y + h < 0) return;
    const iw = im.naturalWidth / WHEEL.across, ih = im.naturalHeight / (WHEEL.n / WHEEL.across), t = this.time / WHEEL.turn % 1 * WHEEL.n, i = Math.floor(t), put = (k, a) => { k %= WHEEL.n; c.globalAlpha = a; c.drawImage(im, k % WHEEL.across * iw, Math.floor(k / WHEEL.across) * ih, iw, ih, x, y, w, h); };
    put(i, 1); if (t - i > .02) put(i + 1, t - i); c.globalAlpha = 1; /* one picture melts into the next */
  };
  /* the hour, for the mist: thickest at sunrise, gone before noon */
  const draw = R.draw; R.draw = function (view) { if (here()) { const h = OMW.Sky.hour(view.run.clock); this._dawn = Math.max(0, Math.min(1, (h - 4) / 1.6)) * Math.max(0, Math.min(1, (11 - h) / 3.2)); } return draw.apply(this, arguments); };
  let wisp = null; /* a long soft shred of mist, nowhere solid */
  const wisps = () => { wisp = document.createElement('canvas'); wisp.width = 320; wisp.height = 128; const g = wisp.getContext('2d'); for (let i = 0; i < 26; i++) { const u = hash(i + 3), x = 50 + u * 220, y = 64 + (hash(i + 31) - .5) * 44, r = (20 + 30 * hash(i + 17)) * (1 - Math.abs(u - .5)), q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, 'rgba(255,250,240,.16)'); q.addColorStop(1, 'rgba(255,250,240,0)'); g.save(); g.translate(x, y); g.scale(1.5, .8); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); } };
  Art.autumnAir = function (r, ox, oy, T) {
    const c = r.c, s = r.scale, mist = r._dawn || 0; if (!wisp) wisps();
    c.save();
    if (mist > .01) for (let i = 0; i < (r.calm ? 5 : 9); i++) { const w = s * (5 + 3 * hash(i + 5)), h = w * .34, S = R.mapView, span = S.x1 - S.x0 + 9, x = ox + (S.x0 - 4.5 + wrap(hash(i) * span + T * (.1 + .08 * hash(i + 21)), span)) * s, y = oy + (i < 4 ? 7.4 + i * .5 : S.y0 + 2 + hash(i + 8) * 17) * s; if (x + w / 2 < 0 || x - w / 2 > r.W || y + h < 0 || y - h > r.H) continue; c.globalAlpha = mist * (.5 + .14 * Math.sin(T * .3 + i * 2)); c.drawImage(wisp, x - w / 2, y - h / 2, w, h); }
    const W = r.W + 60, H = r.H + 60;
    for (let i = 0, n = r.calm ? 6 : 15; i < n; i++) { const h = hash(i + 2), x = wrap(h * W + ox + T * s * (.1 + .12 * hash(i + 11)) + Math.sin(T * .8 + i * 2) * s * .42, W) - 30, y = wrap(hash(i + 50) * H + oy + T * s * (.2 + .16 * hash(i + 30)) + Math.cos(T * 1.6 + i * 4) * s * .06, H) - 30, z = s * (.1 + .05 * hash(i + 70)), f = .3 + .7 * Math.abs(Math.cos(T * (.9 + h * .6) + i)); c.globalAlpha = .95; c.save(); c.translate(x, y); c.rotate(Math.sin(T * .8 + i * 2) * .9 + T * .25 * (h - .5) + i); c.scale(f, 1); c.drawImage(Art.Nature.picture('maple', i), -z, -z, z * 2, z * 2); c.restore(); }
    c.restore();
  };
})();
