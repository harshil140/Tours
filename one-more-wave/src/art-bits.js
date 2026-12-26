'use strict';
/* === small things === coins, splinters and leaves that look like the world they fly through, painted once and then only turned */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2, kept = {}, make = (key, w, h, paint) => { if (kept[key]) return kept[key]; const v = document.createElement('canvas'); v.width = w; v.height = h; paint(v.getContext('2d')); return (kept[key] = v); };
  const coin = () => make('coin', 64, 64, g => {
    let q = g.createLinearGradient(10, 4, 54, 60); q.addColorStop(0, '#fff0b8'); q.addColorStop(.35, '#e2ab3c'); q.addColorStop(.7, '#a8701c'); q.addColorStop(1, '#5e390c'); g.fillStyle = q; g.beginPath(); g.arc(32, 32, 30, 0, TAU); g.fill();
    q = g.createLinearGradient(14, 10, 50, 54); q.addColorStop(0, '#9a6418'); q.addColorStop(.4, '#d79d34'); q.addColorStop(1, '#ffe08a'); g.fillStyle = q; g.beginPath(); g.arc(32, 32, 23.5, 0, TAU); g.fill();
    /* a crown, raised from the ground of the coin */
    for (const [d, c] of [[1.6, '#5e390c'], [0, '#ffe9a6']]) { g.fillStyle = c; g.beginPath(); g.moveTo(20 + d, 42 + d); g.lineTo(18 + d, 25 + d); g.lineTo(26 + d, 32 + d); g.lineTo(32 + d, 21 + d); g.lineTo(38 + d, 32 + d); g.lineTo(46 + d, 25 + d); g.lineTo(44 + d, 42 + d); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(255,250,220,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 28, 3.5, 4.9); g.stroke();
  });
  Art.coin = (c, x, y, r, turn) => { const w = Math.cos(turn), a = Math.max(.12, Math.abs(w)); if (a < .5) { /* its edge */ c.fillStyle = '#8a5a18'; c.beginPath(); c.ellipse(x + r * .1, y, r * a, r, 0, 0, TAU); c.fill(); } c.drawImage(coin(), x - r * a, y - r, r * 2 * a, r * 2); };
  /* a broken piece: uneven outline, lit faces above, dark ones below */
  const SHAPES = [[[-.9, -.2], [-.35, -.8], [.5, -.6], [.95, .05], [.3, .7], [-.5, .55]], [[-1, .15], [-.2, -.55], [.8, -.45], [.6, .4], [-.4, .6]], [[-.6, -.7], [.35, -.85], [.8, .1], [.1, .9], [-.75, .4]]];
  const chip = (col, n, ice) => make('chip' + col + n + ice, 40, 40, g => {
    const P = SHAPES[n].map(([x, y]) => ice ? [20 + x * 9, 20 + y * 19] : [20 + x * 18, 20 + y * 17]), mid = [18, 17]; P.forEach((a, i) => { const b = P[(i + 1) % P.length], up = -((a[0] + b[0]) / 2 - 20 + ((a[1] + b[1]) / 2 - 20) * 1.4) / 40; g.fillStyle = OMW.shade(col, Math.max(-.6, Math.min(.45, up * (ice ? .8 : 1) - (ice ? 0 : .12)))); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...mid); g.closePath(); g.fill(); g.strokeStyle = g.fillStyle; g.lineWidth = .8; g.stroke(); });
  });
  Art.chip = (c, x, y, r, col, a, ice) => { const im = chip(col, Math.floor(Math.abs(a - Math.floor(a)) * 3) % 3, ice ? 1 : 0); c.save(); c.translate(x, y); c.rotate(a); c.drawImage(im, -r * 1.2, -r * 1.2, r * 2.4, r * 2.4); c.restore(); };
  const HUES = ['#d9861e', '#c4461c', '#e0a630', '#a8301c'];
  const leaf = n => make('leaf' + n, 48, 48, g => {
    g.translate(24, 25); const lobes = [[0, -21], [5, -11], [15, -13], [11, -4], [20, 3], [9, 5], [8, 13], [0, 9]], q = g.createLinearGradient(-16, -18, 14, 16); q.addColorStop(0, OMW.shade(HUES[n], .3)); q.addColorStop(.5, HUES[n]); q.addColorStop(1, OMW.shade(HUES[n], -.45)); g.fillStyle = q;
    g.beginPath(); g.moveTo(0, -21); for (const [x, y] of lobes.slice(1)) g.lineTo(x, y); for (const [x, y] of lobes.slice(1, -1).reverse()) g.lineTo(-x, y); g.closePath(); g.fill();
    g.strokeStyle = OMW.shade(HUES[n], -.5); g.globalAlpha = .7; g.lineWidth = 1.2; g.beginPath(); for (const [x, y] of [[0, -16], [11, -9], [-11, -9], [13, 2], [-13, 2]]) { g.moveTo(0, 7); g.lineTo(x, y); } g.moveTo(0, 7); g.lineTo(2, 21); g.stroke();
  });
  /* i picks the leaf, t its tumbling */
  Art.leaf = (c, x, y, r, i, t) => { c.save(); c.translate(x, y); c.rotate(Math.sin(t * .9 + i) * .9 + i); c.scale(.35 + .65 * Math.abs(Math.sin(t * 1.3 + i * 2)), 1); c.drawImage(leaf(i % 4), -r, -r, r * 2, r * 2); c.restore(); };
})();
