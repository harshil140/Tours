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
  Art.siege = function (c, W, H, k, t, towers, painted) {
    const road = H - 17 * k, span = W + 160 * k;
    if (towers && !painted) { c.fillStyle = '#120d12d8'; c.fillRect(0, H - 30 * k, W, 30 * k); c.fillStyle = '#6e54386a'; c.fillRect(0, H - 25 * k, W, 19 * k); }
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

  /* ---------- relic pictures ---------- */
  Art.relic = id => { const src = (globalThis.OMW_PAINT || {})['r_' + id]; return src ? `<img class="relicon" alt="" src="${src}">` : ''; };
  const drawnCard = Art.card;
  Art.card = (id, tags) => { const pic = Art.relic(id); return pic ? `<div class="niche" style="--a:${Art.TAGCOL[tags[0]] || '#e8c070'}">${pic}</div>` : drawnCard.call(Art, id, tags); };

  /* ---------- the start page ---------- the castle at dawn: turning sunbeams, birds and petals, and in front of it
     a strip of real battlefield where the towers keep a warband at bay */
  const set = {};
  function build(W, H, z) {
    const sky = Art.img('end_win'), tall = H > W, k = Math.max(.8, Math.min(1.7, tall ? W / 390 : H / 390)), v = () => { const q = document.createElement('canvas'); q.width = Math.round(W * z); q.height = Math.round(H * z); const g = q.getContext('2d'); g.scale(z, z); g.imageSmoothingQuality = 'high'; return g; };
    const iw = sky.naturalWidth, ih = sky.naturalHeight, base = H - 62 * k, back = v(), front = v();
    /* the scene stands on the hill, upright screens look at the castle on the left */
    const s = tall ? (H * .9) / ih : Math.max(W / iw, H * 1.06 / ih), x = tall ? Math.min(0, W / 2 - iw * s * .32) : (W - iw * s) / 2, y = tall ? 0 : (H - ih * s) * .3; back.drawImage(sky, x, y, iw * s, ih * s);
    const sun = [x + iw * s * .5, y + ih * s * .475], veil = back.createLinearGradient(0, 0, 0, H); veil.addColorStop(0, '#2a103866'); veil.addColorStop(.3, '#2a103800'); veil.addColorStop(.7, '#1a0c2000'); veil.addColorStop(1, '#1a0c2099'); back.fillStyle = veil; back.fillRect(0, 0, W, H);
    /* the hill */
    const g = front, hill = q => base + 9 * k + Math.sin(q / W * Math.PI) * -9 * k + Math.sin(q * .021 / k) * 2.4 * k, over = (a, b) => { g.beginPath(); g.moveTo(0, H); for (let q = 0; q <= W + 8; q += 8) g.lineTo(q, hill(q) + a); if (b === undefined) g.lineTo(W, H); else for (let q = W + 8; q >= 0; q -= 8) g.lineTo(q, hill(q) + b); g.closePath(); };
    const fill = (name, size, dye) => { const im = Art.img(name); if (!im) return dye; const p = g.createPattern(im, 'repeat'); p.setTransform(new DOMMatrix().scale(size * k / im.naturalWidth)); return p; };
    g.save(); g.shadowColor = '#160a1ccc'; g.shadowBlur = 16 * k * z; over(0); g.fillStyle = '#3a5a1a'; g.fill(); g.restore();
    over(0); g.fillStyle = fill('m_meadow_ground', 300, '#5a8a2a'); g.fill();
    g.lineWidth = 2.4 * k; g.strokeStyle = '#d8f07a90'; g.beginPath(); for (let q = 0; q <= W + 8; q += 8) g[q ? 'lineTo' : 'moveTo'](q, hill(q) + k); g.stroke();
    over(23 * k, 52 * k); g.fillStyle = '#4a2f18'; g.fill(); over(25 * k, 49 * k); g.fillStyle = fill('m_meadow_road', 120, '#cfa46a'); g.fill();
    const dusk = g.createLinearGradient(0, base, 0, H); dusk.addColorStop(0, '#1a0c2000'); dusk.addColorStop(1, '#1a0c2070'); over(0); g.fillStyle = dusk; g.fill();
    const prop = (n, h, px, dy) => Art.prop(g, 'm_meadow_' + n, 'citadel', h * k, px, hill(px) + dy * k), R = q => W - q * k, L = q => q * k;
    if (Art.img('m_meadow_1')) {
      prop(4, 92, L(6), 8); prop(1, 84, L(62), 13); prop(7, 26, L(104), 15); prop(5, 86, R(66), 10); prop(3, 98, R(12), 12); prop(6, 26, R(98), 15);
      if (!tall) { prop(9, 24, L(196), 15); prop(8, 20, R(190), 15); prop(10, 17, W * .5, 14); }
    }
    const posts = (tall ? [[.36, 'ballista'], [.64, 'tesla']] : [[.16, 'inferno'], [.265, 'ballista'], [.735, 'frost'], [.84, 'tesla']]).map(([q, t]) => ({ x: W * q, y: hill(W * q) + 5 * k, t }));
    return { key: [W, H, z].join(), back: back.canvas, front: front.canvas, sun, k, posts, hill };
  }
  const beams = () => { if (set.beams) return set.beams; const v = set.beams = document.createElement('canvas'); v.width = v.height = 512; const g = v.getContext('2d'), n = 9; g.translate(256, 256); for (let i = 0; i < n; i++) { const a = i * TAU / n + Math.sin(i * 5) * .2, w = .07 + (i * 7 % 5) * .022, q = g.createRadialGradient(0, 0, 20, 0, 0, 256); q.addColorStop(0, '#fff2b8a0'); q.addColorStop(1, '#ffd87000'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 256, a - w, a + w); g.closePath(); g.fill(); } return v; };
  const petals = Array.from({ length: 34 }, (_, i) => ({ x: i * .618 % 1, y: i * .377 % 1, r: 1.6 + i % 5 * .5, v: .025 + i % 7 * .006, gold: i % 3 === 0 }));
  Art.dawn = function (cv, t, home) {
    const W = window.innerWidth, H = window.innerHeight, z = Math.min(2, window.devicePixelRatio || 1), c = cv.getContext('2d'), ready = Art.img('end_win') && Art.img('m_meadow_ground') && Art.img('m_meadow_1') && Art.img('m_meadow_road');
    if (cv.width !== Math.round(W * z) || cv.height !== Math.round(H * z)) { cv.width = Math.round(W * z); cv.height = Math.round(H * z); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    if (!ready) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#5a4048'; c.fillRect(0, 0, cv.width, cv.height); return; }
    if (!set.s || set.s.key !== [W, H, z].join()) set.s = build(W, H, z);
    const { back, front, sun, k, posts } = set.s;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(back, 0, 0); c.setTransform(z, 0, 0, z, 0, 0);
    c.globalCompositeOperation = 'lighter'; const r = Math.max(W, H) * .95;
    for (const d of [1, -1]) { c.save(); c.translate(...sun); c.rotate(t * .03 * d); c.globalAlpha = .2 + Math.sin(t * .7 * d) * .05; c.drawImage(beams(), -r, -r, r * 2, r * 2); c.restore(); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    /* birds over the valley */
    c.lineCap = 'round'; c.strokeStyle = '#5a3a40c0'; c.lineWidth = 1.5 * k;
    for (let i = 0; i < 5; i++) { const q = (t * .018 + .1) % 1, x = (q * 1.3 - .15) * W - i * 15 * k, y = H * .3 + Math.abs(i - 2) * 9 * k + Math.sin(t * .8 + i) * 5 * k, f = Math.sin(t * 8 + i * 1.4) * 3 * k, w = 5.5 * k; c.beginPath(); c.moveTo(x - w, y - f); c.quadraticCurveTo(x - w * .4, y - f * .4 - 2 * k, x, y); c.quadraticCurveTo(x + w * .4, y - f * .4 - 2 * k, x + w, y - f); c.stroke(); }
    c.drawImage(front, 0, 0, W, H);
    for (const p of posts) { c.fillStyle = '#0006'; c.beginPath(); c.ellipse(p.x, p.y + 11 * k, 20 * k, 5 * k, 0, 0, TAU); c.fill(); c.save(); c.translate(p.x, p.y - 7 * k); c.scale(k * 1.12, k * 1.12); Art.drawTower(c, p.t, Math.PI / 2, t * .5 % 1, 2); c.restore(); }
    c.save(); c.translate(0, -7 * k); Art.siege(c, W, H, k * .82, t, posts.map(p => [p.x, p.y - 34 * k, OMW.TOWERS[p.t].color]), true); c.restore();
    for (const p of petals) { const y = (p.y + t * p.v) % 1.1 - .05, x = (p.x + t * p.v * .7 + Math.sin(t * .6 + p.y * 20) * .012) % 1; c.save(); c.translate(x * W, y * H); c.rotate(t * .8 + p.x * 20); c.globalAlpha = .8; c.fillStyle = p.gold ? '#ffe9a0' : '#ffd0d8'; c.beginPath(); c.ellipse(0, 0, p.r * k * 1.2, p.r * k * (.35 + Math.abs(Math.sin(t * 1.4 + p.x * 9)) * .5), 0, 0, TAU); c.fill(); c.restore(); }
  };
})();
