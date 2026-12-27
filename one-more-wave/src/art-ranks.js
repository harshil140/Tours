'use strict';
/* === ranks and growing towers === the Barracks' soldiers wear the colours of their upgrades (tools/make_ranks.py): crimson for the Steel path,
   green for the Muster path, gilded armour at its last level. They fight shoulder to shoulder instead of inside one another, and an
   upgraded tower grows out of the old one as the light climbs. Drawing only. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype;

  /* ---------- who wears what ---------- */
  Art.rank = t => { if (!t || t.type !== 'barracks') return ''; const n = Math.max(t.a || 0, t.b || 0); return n ? '_' + ((t.b || 0) > (t.a || 0) ? 'green' : 'red') + (n > 2 ? '3' : '') : ''; };
  /* the strip to draw a soldier with: his rank's, or the plain one while that is missing */
  Art.uniform = (part, who, rank) => who === 'guard' && rank && Art.img(part + 'guard' + rank) || Art.img(part + who);
  /* his upper body, for the upgrade buttons */
  Art.soldier = function (g, t, size) {
    const im = Art.uniform('a_', 'guard', Art.rank(t)); if (!im) return false; const w = im.naturalWidth / 9, h = im.naturalHeight, cut = h * .66, k = size / cut; g.imageSmoothingQuality = 'high';
    g.save(); g.beginPath(); g.rect(-size / 2, -size / 2, size, size); g.clip(); g.drawImage(im, w * 6, 0, w, cut, -w * k / 2, -size / 2, w * k, cut * k); g.restore(); return true;
  };
  /* unpacked before the button is pressed, so that the change of clothes does not hold up the picture */
  Art.dressing = t => { if (t && t.type === 'barracks') for (const n of [{ a: t.a + 1, b: t.b }, { a: t.a, b: t.b + 1 }]) { const r = Art.rank({ type: t.type, ...n }); for (const p of ['a_', 'x_']) { const im = r && Art.img(p + 'guard' + r); if (im && im.decode) im.decode().catch(() => {}); } } };
  Art.ranks = run => [...new Set(run.towers.map(Art.rank))].filter(Boolean);

  /* ---------- elbow room ---------- where two would stand in one another, both step aside; the rules keep their own places */
  const WIDE = .58, DEEP = .36, squads = R.squads;
  R.squads = function (sim, run) {
    const l = squads.apply(this, arguments), n = l.length, dt = Math.min(.05, this.squadDt || 0), ease = 1 - Math.exp(-dt * 7);
    if (n > 40) return l;
    const px = l.map(m => m.x), py = l.map(m => m.y);
    for (let turn = 0; turn < 4; turn++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      let dx = (px[j] - px[i]) / WIDE, dy = (py[j] - py[i]) / DEEP, d = Math.hypot(dx, dy); if (d >= 1) continue;
      if (d < .02) { dx = 0; dy = i % 2 ? 1 : -1; d = 1; }
      const push = (1 - Math.min(d, .98)) * .5; px[i] -= dx / d * push * WIDE; px[j] += dx / d * push * WIDE; py[i] -= dy / d * push * DEEP; py[j] += dy / d * push * DEEP;
    }
    for (let i = 0; i < n; i++) {
      const m = l[i], o = m.src || m, wx = Math.max(-.4, Math.min(.4, px[i] - m.x)), wy = Math.max(-.35, Math.min(.35, py[i] - m.y)), sx = o._sx || 0, sy = o._sy || 0;
      o._sx = sx + (wx - sx) * ease; o._sy = sy + (wy - sy) * ease; m.x += o._sx; m.y += o._sy;
    }
    return l.sort((a, b) => this.sy(a.x, a.y) - this.sy(b.x, b.y));
  };

  /* ---------- an upgrade grows ---------- m.up: seconds since; m.old: what stood here. Below the light the new building, above it still the old one */
  Art.GROW_TIME = 1.15;
  R.risen = function (t, type, m, now, was) {
    const q = m.up / Art.GROW_TIME, old = m.old; if (!old || q >= .8) { now(); return; }
    const c = this.c, k = this.scale / Art.TILE, x = this.sx(t.x, t.y) - 60 * k, y = this.sy(t.x, t.y), line = y - 75 * k + 100 * k * (1.02 - q * 1.25), top = y - 130 * k, end = y + 60 * k, soft = 14 * k, N = 3;
    const part = (y0, y1, a, paint) => { if (y1 <= y0) return; c.save(); c.globalAlpha *= a; c.beginPath(); c.rect(x, y0, 120 * k, y1 - y0); c.clip(); paint(); c.restore(); };
    part(top, Math.min(end, line + soft), 1, () => was(old)); part(Math.min(end, line + soft), end, 1, now);
    for (let i = 0; i < N; i++) part(line + soft * i / N, Math.min(end, line + soft * (i + 1) / N), (i + .5) / N, now); /* no hard edge: the new stones come through the old ones */
  };
})();
