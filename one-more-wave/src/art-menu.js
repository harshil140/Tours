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

  /* ---------- relic pictures ---------- */
  Art.relic = id => { const src = (globalThis.OMW_PAINT || {})['r_' + id]; return src ? `<img class="relicon" alt="" src="${src}">` : ''; };
  const drawnCard = Art.card;
  Art.card = (id, tags) => { const pic = Art.relic(id); return pic ? `<div class="niche" style="--a:${Art.TAGCOL[tags[0]] || '#e8c070'}">${pic}</div>` : drawnCard.call(Art, id, tags); };

  /* ---------- the start page ---------- a snowbound citadel seen from afar and the army marching up to it (rendered by
     tools/world/vista.py, one picture upright and one sideways). The eye drifts slowly, torches flicker, snow falls. */
  const set = {}, flakes = Array.from({ length: 130 }, (_, i) => ({ x: i * .618 % 1, y: i * .377 % 1, d: i % 13 === 0 ? 2 : i % 3 === 0 ? 1 : 0, p: i * 1.7 }));
  const disc = (col, soft) => { const v = document.createElement('canvas'); v.width = v.height = 64; const g = v.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, col); q.addColorStop(soft, col + '70'); q.addColorStop(1, col + '00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return v; };
  /* where the picture burns: the brightest warm spots, kept apart from each other */
  function torches(im) {
    const w = 260, h = Math.round(w * im.naturalHeight / im.naturalWidth), v = document.createElement('canvas'); v.width = w; v.height = h; const g = v.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, all = [], out = [];
    for (let i = 0; i < d.length; i += 4) { const hot = d[i] - d[i + 2] * 1.25; if (d[i] > 215 && hot > 40) all.push([hot + d[i], i / 4 % w, Math.floor(i / 4 / w)]); }
    all.sort((a, b) => b[0] - a[0]); for (const [, x, y] of all) { if (out.length > 60) break; if (out.every(o => Math.abs(o[0] * w - x) + Math.abs(o[1] * h - y) > 7)) out.push([(x + .5) / w, (y + .5) / h]); }
    return out;
  }
  Art.dawn = function (cv, t) {
    const W = window.innerWidth, H = window.innerHeight, z = Math.min(3, window.devicePixelRatio || 1), c = cv.getContext('2d'), name = H > W ? 'vista_tall' : 'vista_wide', im = Art.img(name);
    if (cv.width !== Math.round(W * z) || cv.height !== Math.round(H * z)) { cv.width = Math.round(W * z); cv.height = Math.round(H * z); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    c.setTransform(z, 0, 0, z, 0, 0); c.globalAlpha = 1; c.imageSmoothingQuality = 'high';
    if (!im) { c.fillStyle = '#2b3350'; c.fillRect(0, 0, W, H); return; }
    if (set.name !== name) { set.name = name; set.fire = torches(im); set.glow = set.glow || disc('#ffb050', .35); set.snow = set.snow || disc('#ffffff', .3); }
    const iw = im.naturalWidth, ih = im.naturalHeight, near = 1.035 + .035 * Math.sin(t * .05 - 1.5), s = Math.max(W / iw, H / ih) * near, w = iw * s, h = ih * s, x = (W - w) * (.5 + .4 * Math.sin(t * .037)), y = (H - h) * .42; c.drawImage(im, x, y, w, h);
    c.globalCompositeOperation = 'lighter';
    set.fire.forEach(([fx, fy], i) => { const f = .5 + .3 * Math.sin(t * 7.3 + i * 2.1) + .2 * Math.sin(t * 12.7 + i * 5.3), r = w * (.011 + .003 * f); c.globalAlpha = .12 + .3 * f; c.drawImage(set.glow, x + fx * w - r, y + fy * h - r, r * 2, r * 2); });
    c.globalCompositeOperation = 'source-over';
    const k = Math.max(.8, Math.min(1.6, Math.min(W, H) / 390)); if (Art.campfires) Art.campfires(c, t, W, H, set.fire, ([fx, fy]) => [x + fx * w, y + fy * h], k);
    for (const f of flakes) { const v = [.045, .075, .13][f.d], q = (f.y + t * v) % 1.08 - .04, px = (((f.x + t * v * .35 + Math.sin(t * .5 + f.p) * .012) % 1) + 1) % 1, r = [1.5, 2.6, 6][f.d] * k; c.globalAlpha = [.55, .7, .26][f.d]; c.drawImage(set.snow, px * W - r, q * H - r, r * 2, r * 2); }
    c.globalAlpha = 1;
  };
})();
