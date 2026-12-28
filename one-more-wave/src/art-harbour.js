'use strict';
/* === Gullhaven Harbour === what lives in the port: a boat under sail that tacks across the bay, gulls over the quays, thin smoke from the chimneys, small fish between the piers.
   Pure functions of time, drawn only where the player looks. The picture itself comes from tools/world/harbour.py. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, { MAP } = OMW, TAU = Math.PI * 2, hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };
  const on = r => MAP.id === 'harbour' && r.cam, ease = q => (q = Math.max(0, Math.min(1, q))) * q * (3 - 2 * q);
  /* tops of chimneys in the picture: tools/world/harbour.json */
  const SMOKE = /*SMOKE*/[[-1.97,-2.8],[2.68,-2.65],[7.15,-2.57],[13.59,-2.79],[18.07,-2.66],[23.01,-2.71]]/**/;
  /* the bay: from beside the lighthouse to beyond the last quay and back. The boat turns by melting from one picture into the other, never by growing thin */
  const LEG = 74, WEST = 8.1, EAST = 28.5, LINE = 9.25;
  const sail = (r, X, Y, s, T) => {
    const im = Art.img('sloop'); if (!im) return; const c = r.c, q = T / LEG % 2, east = q < 1, u = q % 1, x = east ? WEST + (EAST - WEST) * u : EAST - (EAST - WEST) * u, y = LINE + Math.sin(T * .21) * .12, w = 2.6 * .92 * s, h = w * im.naturalHeight / im.naturalWidth, px = X(x), py = Y(y); if (px < -w || px > r.W + w || py < -h || py > r.H + h) return;
    const edge = Math.min(u, 1 - u) * LEG, seen = ease(edge / 2.2), put = (dir, a) => { if (a < .01) return; c.save(); c.globalAlpha = a; c.translate(px, py); c.rotate(Math.sin(T * .9) * .018 * dir); c.scale(dir, 1); c.drawImage(im, -w / 2, -h * .95, w, h); c.restore(); };
    /* a quiet wake, two pale lines that open behind it */
    c.save(); c.strokeStyle = '#eafcff'; c.lineCap = 'round'; for (const k of [-1, 1]) for (let i = 0; i < 6; i++) { const t = (T * .22 + i / 6) % 1, d = east ? -1 : 1; c.globalAlpha = .3 * (1 - t) * seen * Math.min(1, t * 5); c.lineWidth = s * .022; c.beginPath(); c.moveTo(px + d * (.55 + t * 1.5) * s, py + (.02 + k * (.05 + t * .16)) * s); c.lineTo(px + d * (.78 + t * 1.6) * s, py + (.02 + k * (.07 + t * .18)) * s); c.stroke(); } c.restore();
    put(east ? 1 : -1, 1 - (1 - seen) * .5); put(east ? -1 : 1, (1 - seen) * .5);
  };
  let puff = null; const puffs = () => { puff = document.createElement('canvas'); puff.width = puff.height = 96; const g = puff.getContext('2d'); for (let i = 0; i < 12; i++) { const a = i * 2.4, d = 16 * Math.sqrt(hash(i)), x = 48 + Math.cos(a) * d, y = 48 + Math.sin(a) * d, q = g.createRadialGradient(x, y, 0, x, y, 26); q.addColorStop(0, 'rgba(236,238,244,.17)'); q.addColorStop(1, 'rgba(236,238,244,0)'); g.fillStyle = q; g.fillRect(0, 0, 96, 96); } };
  const ground = R.drawGround;
  R.drawGround = function () {
    ground.call(this); if (!on(this) || this.opts.water === false && this.calm) return; const s = this.scale, X = x => this.ox + (x + .5) * s, Y = y => this.oy + (y + .5) * s; if (this.opts.water !== false) sail(this, X, Y, s, this.time);
  };
  Art.harbourAir = function (r, ox, oy, T) {
    if (!on(r)) return; const c = r.c, s = r.scale, X = x => ox + x * s, Y = y => oy + y * s, day = 1 - (r.sky ? r.sky.lamp : 0); if (!puff) puffs(); c.save();
    for (const [n, [x, y]] of SMOKE.entries()) { if (X(x + 2) < 0 || X(x - 1) > r.W || Y(y + .5) < 0) continue; for (let i = 0, m = r.calm ? 4 : 7; i < m; i++) { const q = (T * (.055 + .012 * hash(n)) + i / m + hash(n + 7)) % 1, z = s * (.16 + .75 * q); c.globalAlpha = Math.min(1, q * 7) * (1 - q) * (.8 - .35 * (1 - day)); c.drawImage(puff, X(x + q * q * 1.1 + Math.sin(q * 5 + T * .3 + n) * .07) - z / 2, Y(y - q * 1.7) - z / 2, z, z); } }
    c.restore(); if (day > .1 && Art.gulls) Art.gulls(r, ox, oy, T, [[-7, 1.4, 58], [-9, 6.2, 71], [-7, 9.8, 83]], 40);
  };
})();
