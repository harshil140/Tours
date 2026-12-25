'use strict';
/* === artpack: effects === status overlays, death puffs, fireballs, end-of-run art. Visual only. */
(function(){
'use strict';
const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2, { Pen, flame, orb } = OMW, R = OMW.Renderer.prototype;
const unit = R.drawUnit;
R.drawUnit = function (e, px, py, T) {
  unit.call(this, e, px, py, T);
  const c = this.c, k = this.scale / Art.TILE, p = Pen(c), h = Art.unitHeight(e.type) / Art.unitScale(e.type), w = e.boss ? 2 : 1;
  c.save(); c.translate(px, py); c.scale(k * Art.unitScale(e.type) * 1.15, k * Art.unitScale(e.type) * 1.15);
  if (e.burnN > 0 && !Art.img('z_burn')) for (let i = 0; i < 3; i++) flame(p, (i - 1) * 8 * w, 10 - (i === 1 ? h * .5 : 4), 3.4 * w, 9 * w, ['#e8381a', '#ff9a1f', '#ffe9a0'], (T * 2 + i * .33 + e.id * .1) % 1);
  if (e.poisonN > 0 && !Art.img('z_poison')) for (let i = 0; i < 3; i++) { const q = (T * 1.2 + i / 3 + e.id * .2) % 1; p.circ(Math.sin(i * 5 + e.id) * 10 * w, 6 - q * h, 2.6 * (1 - q * .6) * w, '#b8f86a', '#1e4a08', .8); }
  if (e.chillT > 0 && !(e.holdT > 0 || e.frozen > 0) && !(Art.img && Art.img(e.type))) for (const s of [-1, 1]) { const x = s * 9 * w; p.poly([[x, 6], [x + 2.6, 11], [x, 16], [x - 2.6, 11]], '#d8f6ff', '#2a6a9a', .8); }
  c.restore();
};
const consume = R.consume;
R.consume = function (sim) {
  for (const f of sim.fxq) {
    if (f.k === 'die' && !f.boss && !Art.img('z_puff')) this.addDecal({ kind: 'puff', x: f.x, y: f.y, life: .55, c: f.c });
    if (f.k === 'die' && f.boss && !Art.img('z_explosion')) for (let i = 0; i < 5; i++) this.addDecal({ kind: 'fireball', x: f.x + (i % 3 - 1) * .35, y: f.y + (i % 2 - .5) * .4, r: .8, life: .5 + i * .1 });
    if (f.k === 'boom' && !Art.img('z_explosion')) this.addDecal({ kind: 'fireball', x: f.x, y: f.y, r: Math.min(1.3, f.r * .7), life: .42 });
  }
  consume.call(this, sim);
};
const impacts = R.drawImpacts;
R.drawImpacts = function (X, Y) {
  const c = this.c, s = this.scale, p = Pen(c);
  for (const d of this.decals) {
    const k = d.t / d.life; if (k >= 1 || (d.kind !== 'puff' && d.kind !== 'fireball')) continue;
    const x = X(d.x, d.y), y = Y(d.x, d.y);
    c.save(); c.translate(x, y); c.globalAlpha = 1 - k * k;
    if (d.kind === 'puff') {
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 1, r = (.08 + k * .3) * s; Art.smoke(c, Math.cos(a) * r, Math.sin(a) * r * .6, (.15 - k * .06) * s, '#cfc6de', 1, a); }
      c.scale(s / 41.5, s / 41.5); orb(p, 0, -8 - k * 24, 5.5, '#f4f0ff', d.c);
    } else {
      const g = Math.sqrt(k), r = d.r * s;
      for (let i = 0; i < 7; i++) { const a = i * 2.4, q = i ? r * .55 * g : 0, size = r * (.5 - (i % 3) * .08) * (.5 + g * .6); Art.smoke(c, Math.cos(a) * q, Math.sin(a) * q * .7 - k * s * .2, size * 1.1, k < .4 ? '#ff8a1f' : '#6a4a48', 1, a + 1); if (k < .6) this.blob('#ffe27a', Math.cos(a) * q, Math.sin(a) * q * .7 - size * .2 - k * s * .2, size, 1 - k); }
    }
    c.restore();
  }
  impacts.call(this, X, Y);
};

/* victory: the dawn over a standing citadel. defeat: the gate burning. */
const cache = {};
Art.endScene = function (win) {
  const key = win ? 'w' : 'l';
  if (cache[key]) return cache[key];
  const cv = document.createElement('canvas'); cv.width = 760; cv.height = 190;
  const c = cv.getContext('2d'), p = Pen(c), rng = new OMW.Rng(9);
  c.fillStyle = p.lg(0, 0, 0, 190, win ? ['#2a2a6a', '#c8607a', '#ffd27a'] : ['#0c0614', '#3a0c18', '#b8401c']); c.fillRect(0, 0, 760, 190);
  if (win) { p.glow(380, 150, 190, '#ffe9a0', .8); for (let i = 0; i < 15; i++) { const a = Math.PI + i * Math.PI / 14; p.poly([[380, 150], [380 + Math.cos(a - .04) * 420, 150 + Math.sin(a - .04) * 420], [380 + Math.cos(a + .04) * 420, 150 + Math.sin(a + .04) * 420]], '#fff0b026'); } }
  const roof = (x, y, w, h, col) => p.poly([[x - 4, y], [x + w / 2, y - h], [x + w + 4, y]], col);
  for (let x = -20; x < 780; x += 34 + rng.next() * 22) { const h = 30 + rng.next() * 55, col = win ? '#7a3f6a' : '#3a1020';
    p.rr(x, 165 - h, 26, h + 2, 1, col); roof(x, 165 - h, 26, 16 + rng.next() * 14, col); }
  const ink = '#170e22', lit = win ? '#ffd27a' : '#ff5a1f';
  const tower = (x, w, h, broken) => {
    p.rr(x, 165 - h, w, h + 2, 1, ink);
    if (broken) p.poly([[x, 166 - h], [x + w * .2, 146 - h], [x + w * .42, 162 - h], [x + w * .7, 150 - h], [x + w, 166 - h]], ink);
    else { for (let i = 0; i < 3; i++) p.rr(x - 3 + i * (w + 6 - 9) / 2, 157 - h, 9, 10, 1, ink); roof(x + 3, 158 - h, w - 6, 34, ink);
      p.line([[x + w / 2, 124 - h], [x + w / 2, 106 - h]], ink, 2); p.poly([[x + w / 2 + 1, 106 - h], [x + w / 2 + 20, 111 - h], [x + w / 2 + 1, 117 - h]], '#c8303c'); }
    p.rr(x + w / 2 - 3, 178 - h, 6, 13, 3, lit);
  };
  for (let x = 0; x < 760; x += 20) if (x < 250 || x > 500) p.rr(x, 132, 13, 14, 1, ink);
  p.rr(0, 144, 260, 24, 0, ink); p.rr(500, 144, 260, 24, 0, ink);
  tower(40, 40, 52, false); tower(170, 34, 38, !win); tower(556, 34, 44, !win); tower(668, 42, 56, false);
  tower(268, 52, 92, false); tower(440, 52, 92, !win);
  p.rr(316, 92, 128, 76, 2, ink); for (let i = 0; i < 6; i++) p.rr(318 + i * 22, 82, 13, 14, 1, ink);
  p.c.beginPath(); p.c.moveTo(352, 168); p.c.lineTo(352, 134); p.c.arc(380, 134, 28, Math.PI, 0); p.c.lineTo(408, 168); p.c.closePath();
  p.c.fillStyle = win ? '#ffd27a' : '#ff6a1f'; p.c.fill();
  if (win) for (let i = 0; i < 5; i++) p.line([[360 + i * 10, 112 + Math.abs(2 - i) * 4], [360 + i * 10, 165]], ink, 2.5);
  else { p.poly([[356, 168], [366, 126], [378, 148], [386, 120], [392, 168]], ink); for (const [x, y, s] of [[180, 134, 1], [292, 82, 1.3], [380, 92, 1.6], [466, 80, 1.2], [580, 128, 1], [120, 148, .8], [650, 146, .9]]) flame(p, x, y, 14 * s, 38 * s, ['#e8381a', '#ff9a1f', '#ffe27a'], rng.next()); }
  c.fillStyle = '#0c0812'; c.fillRect(0, 165, 760, 30);
  for (let i = 0; i < 60; i++) p.circ(rng.next() * 760, rng.next() * 170, 1 + rng.next() * 1.8, win ? '#fff3c0' : '#ff9a3a');
  return (cache[key] = cv.toDataURL());
};
})();
