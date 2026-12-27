'use strict';
/* === the painted power that is left === the Meteor from the shop (items.js), cut by tools/slice_powers.py. The heroes' own magic is in art-myth.js and art-myth2.js;
   the sheets of the old human commanders are in src/painted/spare. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, img = n => Art.img(n);
  const SHEET = { catapult_strike: [0.891, 0.660, 0.445, 0.477] };
  /* [sheet, how much of a cell its picture fills, where it lies: over, flat, or split at the hero's feet] */
  const CAST = {
    marshal: [['catapult_strike', .8]]
  };
  /* when each frame begins, in seconds: a strike snaps open and lingers as it fades; a ring opens, holds, then goes */
  const SNAP = [0, .055, .12, .19, .38, .58, .8, 1.02];
  Art.power = f => { const q = CAST[f.id] && CAST[f.id][f.i]; return q && img('e_' + q[0]) ? q : null; };
  Art.powerLife = f => f.own && Art.mythLife && Art.mythLife[f.id + f.i] ? Art.mythLife[f.id + f.i] : f.aim ? f.fly + (f.id === 'marshal' ? 1.4 : 1.05) : f.r >= 3 ? 1.5 : 1.6;

  const cell = (c, name, i, x, y, z, a, top, bottom) => {
    const im = img('e_' + name), [w, h, ax, ay] = SHEET[name], iw = im.naturalWidth / 7, ih = im.naturalHeight, t = top || 0, b = bottom === undefined ? 1 : bottom;
    if (a <= 0 || b <= t) return; const old = c.globalAlpha; c.globalAlpha = old * a;
    c.drawImage(im, iw * i, ih * t, iw, ih * (b - t), x - ax * z, y - ay * z + h * z * t, w * z, h * z * (b - t)); c.globalAlpha = old;
  };
  /* one frame melts into the next, so seven pictures read as many more */
  const play = (c, name, t, times, x, y, z, a, top, bottom) => {
    let i = 0; while (i < 7 && t >= times[i + 1]) i++; if (t < 0 || i > 6) return;
    const m = Math.min(1, (t - times[i]) / (times[i + 1] - times[i])), e = m * m * (3 - 2 * m);
    cell(c, name, i, x, y, z, a * (1 - e * e), top, bottom); if (i < 6) cell(c, name, i + 1, x, y, z, a * e, top, bottom);
  };

  const FALL = { marshal(c, s, q, x, y, z, pic) { shadow(c, x, y, s * .5 * q); pic(c, 's_boulder', x - (1 - q) * s * 2.2, y - s * .3 - (1 - q * q) * s * 6, s * .95, q * 5); } };
  const shadow = (c, x, y, r) => { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y, Math.max(0, r), Math.max(0, r * .45), 0, 0, TAU); c.fill(); };

  /* in front of the units; pic is art-hero's own helper: three burning rocks, one after the other */
  Art.powerOver = function (r, c, s, f, t, x, y, pic) {
    const [name, fill] = CAST[f.id][f.i], z = 2 * Math.min(f.r, 3) * s / fill;
    for (let i = 0; i < 3; i++) { const bx = x + [0, .62, -.6][i] * s, by = y + [0, .32, -.3][i] * s, at = t - i * .16, q = at / f.fly; if (q > 0 && q < 1) FALL.marshal(c, s, q, bx, by, z, pic); else play(c, name, at - f.fly, SNAP, bx, by, z * (i ? .72 : .86), 1); }
  };
})();
