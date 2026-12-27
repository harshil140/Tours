'use strict';
/* === finesse === the small things a fight is made of, painted once as soft light and reused: the arc a blade leaves in the air, a glint,
   the dial of Chronos lying on the ground, a flock that crosses the land. No hard outlines, no cartoon stars. Visual only. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, kept = {};
  const bake = (key, w, h, paint) => { let v = kept[key]; if (v) return v; v = kept[key] = document.createElement('canvas'); v.width = w; v.height = h; paint(v.getContext('2d'), w, h); return v; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));

  /* the path of a blade: a crescent, thin at both ends, faint where the swing began and bright at its edge. It opens to the right */
  const arc = col => bake('arc' + col, 160, 160, (g, w) => {
    const d = g.createImageData(w, w), [r, q, b] = rgb(col), SPAN = 2.5;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const dx = x - w / 2, dy = y - w / 2, u = (Math.atan2(dy, dx) + SPAN / 2) / SPAN; if (u <= 0 || u >= 1) continue;
      const wide = Math.sin(Math.PI * Math.pow(u, .8)) * 21, v = (76 - Math.hypot(dx, dy)) / Math.max(.01, wide); if (v <= 0 || v >= 1) continue;
      const edge = Math.exp(-((v - .1) ** 2) / .012), body = Math.pow(1 - v, 1.7) * Math.min(1, v * 14), a = Math.pow(u, 1.25) * Math.min(1, (1 - u) * 9) * (body * .62 + edge * .75), i = (y * w + x) * 4, k = Math.min(1, edge * .95);
      d.data[i] = r + (255 - r) * k; d.data[i + 1] = q + (255 - q) * k; d.data[i + 2] = b + (255 - b) * k; d.data[i + 3] = Math.min(255, a * 255);
    }
    g.putImageData(d, 0, 0);
  });
  /* x, y: centre of the swing; r: its radius; a: where it points; q: 0..1 through the swing; flat: how far it leans away from the eye */
  Art.swing = function (c, x, y, r, a, q, col, side, flat) {
    const im = arc(col || '#cfe2f6'), sweep = 1 - (1 - q) ** 3, z = r * (.86 + sweep * .2) * 2.1; c.save(); c.translate(x, y); c.rotate(a); c.scale(1, (side || 1) * (flat || 1)); c.rotate(-1.15 + sweep * 1.5); c.globalAlpha *= Math.min(1, q * 7 + .3) * (1 - q * q); c.drawImage(im, -z / 2, -z / 2, z, z); c.restore();
  };
  /* a four-pointed glint with hollow sides */
  Art.glint = function (c, x, y, r, col, a, turn) {
    const im = bake('glint' + col, 128, 128, (g, w) => { const d = g.createImageData(w, w), [p, q, b] = rgb(col); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const u = Math.abs(x - 64) / 64, v = Math.abs(y - 64) / 64, m = Math.hypot(u, v), ray = Math.exp(-u * v * 420) * Math.max(0, 1 - m) ** 2.2, core = Math.exp(-m * m * 60), i = (y * w + x) * 4, k = Math.min(1, core * 1.6 + ray * .5); d.data[i] = p + (255 - p) * k; d.data[i + 1] = q + (255 - q) * k; d.data[i + 2] = b + (255 - b) * k; d.data[i + 3] = Math.min(255, (ray * .95 + core * .8) * 255); } g.putImageData(d, 0, 0); });
    c.save(); c.translate(x, y); c.rotate(turn || 0); c.globalAlpha *= a; c.drawImage(im, -r, -r, r * 2, r * 2); c.restore();
  };

  /* ---------- steel on steel ---------- a sweep of light where a soldier's blade lands (the sparks are thrown by art-body.js) */
  const consume = R.consume;
  R.consume = function (sim) { for (const f of sim.fxq) if (f.k === 'clash') { const l = this.sweeps || (this.sweeps = []); if (l.length < 24) l.push({ x: f.x, y: f.y, side: Math.random() < .5 ? -1 : 1, a: f.x2 === undefined ? (Math.random() < .5 ? 0 : Math.PI) : Math.atan2(f.y2 - f.y, f.x2 - f.x || .01), r: .3 + Math.random() * .1, t: 0 }); } return consume.apply(this, arguments); };
  const impacts = R.drawImpacts;
  R.drawImpacts = function (X, Y) {
    impacts.apply(this, arguments); const l = this.sweeps, now = this.time, dt = Math.max(0, Math.min(.05, now - (this._swAt === undefined ? now : this._swAt))); this._swAt = now; if (!l || !l.length) return;
    const c = this.c, s = this.scale; for (const p of l) { p.t += dt; const lit = Art.img('z_sword'), q = p.t / (lit ? .36 : .24); if (q < 1 && lit) { /* the painted stroke, its bow turned towards the one it hits */
      c.save(); c.globalCompositeOperation = 'lighter'; c.translate(X(p.x, p.y), Y(p.x, p.y) - s * .24); c.rotate(p.a + Math.PI); c.scale(1, p.side); c.rotate(Math.PI / 4); Art.sheetAt(c, 'sword', q * 6.6, 0, 0, p.r * s * 2 / 280, .72); c.restore(); } else if (q < 1) { Art.swing(c, X(p.x, p.y), Y(p.x, p.y) - s * .24, p.r * s, p.a, q, '#c4d8ee', p.side, .8); if (q < .45) { c.save(); c.globalCompositeOperation = 'lighter'; Art.glint(c, X(p.x, p.y) + Math.cos(p.a) * s * .16, Y(p.x, p.y) - s * .24, s * .2, '#ffd890', 1 - q * 2.2, p.r * 9); c.restore(); } } } this.sweeps = l.filter(p => p.t < (Art.img('z_sword') ? .36 : .24));
  };
  const wipe = R.clearFx; R.clearFx = function () { this.sweeps = []; return wipe && wipe.apply(this, arguments); };

  /* ---------- Chronos ---------- a dial of teal light on the ground; its hands run backwards */
  const DIAL = 320;
  const dial = () => bake('dial', DIAL, DIAL, (g, w) => {
    g.translate(w / 2, w / 2); const f = g.createRadialGradient(0, 0, 40, 0, 0, 150); f.addColorStop(0, '#2fc4a800'); f.addColorStop(.72, '#2fc4a81c'); f.addColorStop(.95, '#46dcc058'); f.addColorStop(1, '#46dcc000'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 150, 0, TAU); g.fill();
    g.shadowColor = '#36e0c0'; g.shadowBlur = 11; g.strokeStyle = '#a8fff0'; g.lineCap = 'round';
    for (const [r, t] of [[143, 2.6], [112, 1.3]]) { g.lineWidth = t; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    for (let i = 0; i < 60; i++) { const a = i * TAU / 60, big = i % 5 === 0; g.lineWidth = big ? 2.4 : 1; g.globalAlpha = big ? 1 : .5; g.beginPath(); g.moveTo(Math.cos(a) * (big ? 121 : 133), Math.sin(a) * (big ? 121 : 133)); g.lineTo(Math.cos(a) * 138, Math.sin(a) * 138); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = '#d8fff8'; for (let i = 0; i < 12; i += 3) { g.save(); g.rotate(i * TAU / 12); g.beginPath(); g.moveTo(108, 0); g.quadraticCurveTo(98, -2, 96, -7); g.quadraticCurveTo(94, -2, 80, 0); g.quadraticCurveTo(94, 2, 96, 7); g.quadraticCurveTo(98, 2, 108, 0); g.fill(); g.restore(); }
  });
  const hand = long => bake('hand' + long, 180, 40, g => { g.translate(20, 20); g.shadowColor = '#36e0c0'; g.shadowBlur = 9; g.fillStyle = '#d8fff8'; const L = long ? 104 : 66, w = long ? 4 : 5.5; g.beginPath(); g.moveTo(-12, 0); g.quadraticCurveTo(0, -w, L * .3, -w * .6); g.quadraticCurveTo(L * .8, -w, L, 0); g.quadraticCurveTo(L * .8, w, L * .3, w * .6); g.quadraticCurveTo(0, w, -12, 0); g.fill(); });
  const decals = R.drawDecals;
  R.drawDecals = function (X, Y) {
    decals.apply(this, arguments); const c = this.c, s = this.scale;
    for (const d of this.decals) { if (d.kind !== 'clock') continue; const k = d.t / d.life; if (k >= 1) continue; const r = d.r * s * (.45 + .55 * (1 - (1 - k) ** 3)), z = r / 143;
      c.save(); c.translate(X(d.x, d.y), Y(d.x, d.y) + s * .16); c.scale(z, z * .58); c.globalAlpha = Math.min(1, k * 8) * Math.min(1, (1 - k) * 1.8) * .9; c.save(); c.rotate(-k * .5); c.drawImage(dial(), -DIAL / 2, -DIAL / 2); c.restore();
      for (const long of [true, false]) { c.save(); c.rotate(-Math.PI / 2 - k * (long ? 8 : 2.2)); c.drawImage(hand(long), -20, -20); c.restore(); } c.restore(); }
  };

  /* ---------- a flock ---------- white birds over the autumn hills, dark ones over the snow; every wingbeat is painted */
  Art.flock = function (r, T, dir, q, run, pale) {
    const im = Art.img('a_raven'); if (!im) return; const n = Art.stepN('raven'), c = r.c, k = r.scale / Art.TILE, iw = im.naturalWidth / n, h = 46, w = Math.round(h * iw / im.naturalHeight);
    const sheet = bake('flock' + pale, w * n, h, g => { g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w * n, h); g.globalCompositeOperation = 'source-atop'; g.fillStyle = pale ? 'rgba(250,247,238,.8)' : 'rgba(70,84,112,.35)'; g.fillRect(0, 0, w * n, h); }), W = 17 * k, H = W * h / w;
    for (let i = 0; i < 5; i++) {
      const row = Math.ceil(i / 2), up = i % 2 ? -1 : 1, x = (dir > 0 ? q : 1 - q) * (r.W + 200 * k) - 100 * k - dir * (row * 17 + Math.sin(T * .7 + i * 2) * 3) * k, y = r.H * (.2 + run * .37 % .5) + (row * 11 * up + Math.sin(T * .9 + i * 1.7) * 4 + Math.sin(q * 5) * 9) * k, z = .84 + i * .37 % .3;
      /* a few strong beats, then a glide on open wings */
      const beat = (T * .55 + i * .23) % 1, f = beat < .72 ? Math.floor(beat / .72 * 3 * n) % n : 3 % n;
      for (const shade of [1, 0]) { c.save(); c.translate(x + (shade ? 34 * k : 0), y + (shade ? 46 * k : 0)); c.scale(dir * z, z * (shade ? .5 : 1)); c.globalAlpha = shade ? .13 : .96; c.drawImage(shade ? bake('flockshade', w * n, h, g => { g.drawImage(sheet, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#141428'; g.fillRect(0, 0, w * n, h); }) : sheet, w * f, 0, w, h, -W / 2, -H / 2, W, H); c.restore(); }
    }
  };
})();
