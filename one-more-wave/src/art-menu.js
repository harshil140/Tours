'use strict';
/* === menus === button icons, painted map previews and the siege playing behind the title. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2;

  const ICONS = {
    play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
    swords: '<path d="M4 4h4l9 9-3 3-9-9zM20 4h-4l-3 3 3 3 4-4zM5 17l3-3 2 2-3 3H5z" fill="currentColor"/>',
    sun: '<circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4M4 4l3 3M17 17l3 3M20 4l-3 3M7 17l-3 3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    book: '<path d="M3 5q5-2 8 1v13q-3-3-8-1zM21 5q-5-2-8 1v13q3-3 8-1z" fill="currentColor"/>',
    cup: '<path d="M6 3h12v5a6 6 0 01-12 0zM10 14h4v4h3v3H7v-3h3z" fill="currentColor"/><path d="M6 5H3q0 5 4 6M18 5h3q0 5-4 6" fill="none" stroke="currentColor" stroke-width="2"/>',
    help: '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 9.5q0-3 3-3t3 2.7q0 1.8-3 3v1.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.4" fill="currentColor"/>',
    gear: '<path d="M10 2h4l.5 3 2 1 2.7-1.6 2 3.4-2.4 2v2.4l2.4 2-2 3.4-2.7-1.6-2 1-.5 3h-4l-.5-3-2-1-2.7 1.6-2-3.4 2.4-2V9.800L2.800 7.800l2-3.400L7.5 6l2-1z" fill="currentColor"/><circle cx="12" cy="11" r="3.2" fill="#1b1924"/>',
    again: '<path d="M5 12a7 7 0 107-7H9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M11 1L6 5l5 4z" fill="currentColor"/>',
    exit: '<path d="M4 3h10v4h-2V5H6v14h6v-2h2v4H4z" fill="currentColor"/><path d="M10 11h7V7l5 5-5 5v-4h-7z" fill="currentColor"/>',
    dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8.5" cy="8.5" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.8" fill="currentColor"/>'
  };
  Art.ui = name => `<svg class="bicon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

  /* the real battlefield painting, shrunk to a card */
  const thumbs = {};
  Art.mapThumb = function (id) {
    if (thumbs[id]) return thumbs[id];
    const prev = OMW.MAP.id, s = 24, mx = 9, my = 9, W = 16 * s + mx * 2, H = 9 * s + my * 2;
    OMW.useMap(id);
    const R = Object.create(OMW.Renderer.prototype);
    Object.assign(R, { cv: { width: W, height: H }, bg: null, scale: s, dpr: 1, W, H, ox: mx, oy: my, portrait: false });
    R.paintBackground();
    const c = R.bg.getContext('2d'), way = OMW.MAP.way.map(q => q.slice()), end = (p, x, fill, rim) => { c.fillStyle = fill; c.strokeStyle = rim; c.lineWidth = 3; c.beginPath(); c.arc(x, R.sy(x, p[1]), 11, 0, TAU); c.fill(); c.stroke(); };
    end(way[0], mx + 14, '#7a3ae8', '#e0c8ff'); end(way[way.length - 1], W - mx - 14, '#c02a38', '#ffd88a');
    if (prev) OMW.useMap(prev);
    return (thumbs[id] = R.bg.toDataURL('image/jpeg', .86));
  };

  /* under the rampart an endless warband marches, and the towers above shoot at it */
  const MARCH = ['grunt', 'runner', 'grunt', 'tank', 'swarm', 'shield', 'regen', 'support', 'splitter', 'colossus', 'runner', 'grunt'];
  Art.siege = function (c, W, H, k, t, towers) {
    const road = H - 17 * k, span = W + 160 * k;
    if (towers) { c.fillStyle = '#120d12d8'; c.fillRect(0, H - 30 * k, W, 30 * k); c.fillStyle = '#6e54386a'; c.fillRect(0, H - 25 * k, W, 19 * k); }
    const at = i => ((t * 26 * k + i * span / MARCH.length) % span) - 80 * k;
    MARCH.forEach((type, i) => {
      const x = at(i), boss = type === 'colossus', sc = k * (boss ? .62 : .95), w = (t * (type === 'runner' ? 2.4 : 1.5) + i * .37) % 1;
      c.save(); c.translate(x, road - (boss ? 7 : 3) * k - Math.abs(Math.sin(w * TAU)) * 2 * k); c.scale(sc, sc); Art.drawEnemy(c, type, w, {}); c.restore();
    });
    /* each tower looses a bolt at whatever is passing below */
    if (towers) towers.forEach(([tx, ty, col], i) => {
      const q = (t * .9 + i * .23) % 1; if (q > .5) return;
      let best = 1e9, x = tx;
      for (let j = 0; j < MARCH.length; j++) { const d = Math.abs(at(j) - tx); if (d < best) { best = d; x = at(j); } }
      if (best > 120 * k) return;
      const p = q / .5, at2 = f => [tx + (x - tx) * f, ty + (road - 8 * k - ty) * f * f];
      const [ax, ay] = at2(Math.max(0, p - .18)), [bx, by] = at2(p);
      c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
      if (p > .8) { c.globalAlpha = (1 - p) * 5; c.lineWidth = 2 * k; c.beginPath(); c.arc(bx, by, (p - .8) * 60 * k, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    });
  };
})();
