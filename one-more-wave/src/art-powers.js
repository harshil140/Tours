'use strict';
/* === hero powers === the painted sheets cut by tools/slice_powers.py. Flat rings lie on the ground under everyone;
   whatever stands up is drawn in front. Loaded after art-hero.js, which hands each cast over when its sheet is here. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, img = n => Art.img(n);
  const SHEET = {
    volatile_flask: [0.863, 0.701, 0.432, 0.467],
    arc_charge: [0.869, 0.693, 0.434, 0.508],
    treasure_drop: [0.715, 0.803, 0.359, 0.678],
    catapult_strike: [0.891, 0.660, 0.445, 0.477],
    sunstrike: [0.592, 0.762, 0.297, 0.635],
    twister: [0.635, 0.764, 0.316, 0.742],
    grave_burst: [0.637, 0.725, 0.312, 0.592],
    catalyst: [0.906, 0.623, 0.451, 0.322],
    overclock: [0.896, 0.701, 0.445, 0.375],
    paid_in_full: [0.822, 0.691, 0.420, 0.377],
    hold_the_line: [0.902, 0.691, 0.447, 0.457],
    blessing: [0.740, 0.686, 0.365, 0.426],
    cold_front: [0.910, 0.555, 0.449, 0.326],
    raise_the_fallen: [0.885, 0.713, 0.443, 0.422],
  };
  /* [sheet, how much of a cell its picture fills, where it lies: over, flat, or split at the hero's feet] */
  const CAST = {
    alchemist: [['volatile_flask', .78], ['catalyst', .84, 'split']], engineer: [['arc_charge', .8], ['overclock', .84, 'flat']],
    merchant: [['treasure_drop', .74], ['paid_in_full', .74, 'flat']], marshal: [['catapult_strike', .8], ['hold_the_line', .82, 'split']],
    sunpriest: [['sunstrike', .66], ['blessing', .7, 'flat']], tempest: [['twister', .86], ['cold_front', .8]], necromancer: [['grave_burst', .7], ['raise_the_fallen', .5, 'split']]
  };
  /* when each frame begins, in seconds: a strike snaps open and lingers as it fades; a ring opens, holds, then goes */
  const SNAP = [0, .055, .12, .19, .38, .58, .8, 1.02], HOLD = [0, .07, .15, .24, .95, 1.2, 1.4, 1.6];
  Art.power = f => { const q = CAST[f.id] && CAST[f.id][f.i]; return q && img('e_' + q[0]) ? q : null; };
  Art.powerLife = f => f.aim ? f.fly + (f.id === 'marshal' ? 1.4 : 1.05) : f.r >= 3 ? 1.5 : 1.6;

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

  const FALL = {
    alchemist: 1, engineer: 1,
    merchant(c, s, q, x, y, z, pic) { shadow(c, x, y, s * .6 * q); pic(c, 'u_chest', x, y - z * .17 - (1 - q * q) * s * 6, z * .33, (1 - q) * .5); },
    marshal(c, s, q, x, y, z, pic) { shadow(c, x, y, s * .5 * q); pic(c, 's_boulder', x - (1 - q) * s * 2.2, y - s * .3 - (1 - q * q) * s * 6, s * .95, q * 5); }
  };
  const shadow = (c, x, y, r) => { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y, Math.max(0, r), Math.max(0, r * .45), 0, 0, TAU); c.fill(); };

  /* in front of the units; pic and lob are art-hero's own helpers */
  Art.powerOver = function (r, c, s, f, t, x, y, pic, lob) {
    const [name, fill, lay] = CAST[f.id][f.i], z = 2 * Math.min(f.r, 3) * s / fill, o = t - f.fly;
    if (!f.aim) {
      if (lay === 'split') play(c, name, t, HOLD, x, y, z, 1, SHEET[name][3] / SHEET[name][1]);
      if (f.r >= 3) { c.globalAlpha = .2 * Math.sin(Math.min(1, t / 1.45) * Math.PI); c.fillStyle = '#a8dcff'; c.fillRect(-40, -40, r.W + 80, r.H + 80); c.globalAlpha = 1; }
      if (f.r >= 3) for (let i = 0; i < 6; i++) { /* the cold front sweeps the whole field in a ragged line */
        const p = (t - (i * .37 % 1) * .4) / 1.05; if (p <= 0 || p >= 1) continue; const size = s * (4.6 + i * .7 % 1.4), wy = r.H * ((i * 2 % 6 + .8) / 6);
        const a = Math.min(1, p * 6, (1 - p) * 5), n = 2 + Math.floor(t * 9 + i) % 3; cell(c, name, n, -size * .4 + (r.W + size * .8) * p, wy, size, a * .92);
      }
      return;
    }
    if (f.id === 'marshal') { for (let i = 0; i < 3; i++) { const bx = x + [0, .62, -.6][i] * s, by = y + [0, .32, -.3][i] * s, at = t - i * .16, q = at / f.fly; if (q > 0 && q < 1) FALL.marshal(c, s, q, bx, by, z, pic); else play(c, name, at - f.fly, SNAP, bx, by, z * (i ? .72 : .86), 1); } return; }
    if (f.id === 'tempest') { const grow = Math.min(1, t / f.fly), a = Math.min(1, (f.fly + 1.05 - t) * 3.5) * grow, sway = Math.sin(t * 5) * s * .18; shadow(c, x + sway, y, s * .6 * grow); const n = t * 15; cell(c, name, Math.floor(n) % 7, x + sway, y, z * (.4 + .6 * grow), a); return; }
    if (o < 0) {
      const q = Math.max(0, t / f.fly); if (FALL[f.id] === 1) lob(); else if (FALL[f.id]) FALL[f.id](c, s, q, x, y, z, pic);
      else { c.globalCompositeOperation = 'lighter'; r.blob(f.c, x, y, f.r * s * (1.3 - q * .5), q * .7); c.globalCompositeOperation = 'source-over'; if (f.id === 'necromancer') cell(c, name, 0, x, y, z, q); }
      return;
    }
    if (f.id === 'sunpriest') { /* the painted beam stops at the edge of its sheet: carry it on up to the sky */
      const im = img('e_' + name), [w, , ax, ay] = SHEET[name], iw = im.naturalWidth / 7; let i = 0; while (i < 6 && o >= SNAP[i + 1]) i++;
      if (i < 5) { const m = (o - SNAP[i]) / (SNAP[i + 1] - SNAP[i]), e = m * m * (3 - 2 * m), up = y - ay * z; for (const [j, a] of [[i, 1 - e * e], [i + 1, i < 4 ? e : 0]]) { c.globalAlpha = a; c.drawImage(im, iw * j, 1, iw, 2, x - ax * z, up - s * 12, w * z, s * 12 + 1); } c.globalAlpha = 1; }
    }
    play(c, name, o, SNAP, x, y, z, 1);
  };

  /* on the ground, before anyone is drawn */
  const decals = R.drawDecals;
  R.drawDecals = function (X, Y) {
    decals.apply(this, arguments); const c = this.c, s = this.scale;
    for (const o of this.feats || []) {
      const f = o.f; if (f.k !== 'hero' || f.aim || f.r >= 3) continue; const q = Art.power(f); if (!q || !q[2]) continue;
      const [name, fill, lay] = q, z = 2 * f.r * s / fill, x = X(f.x, f.y), y = Y(f.x, f.y), m = SHEET[name];
      c.save(); c.globalCompositeOperation = 'lighter'; this.blob(f.c, x, y, f.r * s * 1.1, .4 * Math.sin(Math.min(1, o.t / 1.6) * Math.PI)); c.globalCompositeOperation = 'source-over';
      if (name === 'overclock') { c.translate(x, y); c.scale(1, .64); c.rotate(o.t * 1.5); c.scale(1, 1 / .64); play(c, name, o.t, HOLD, 0, 0, z, 1); } /* the cog turns, flat on the ground */
      else play(c, name, o.t, HOLD, x, y, z, 1, 0, lay === 'split' ? m[3] / m[1] : 1);
      c.restore();
    }
  };
})();
