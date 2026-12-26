'use strict';
/* === header plates === carved boards that hang from the top corners and rise from the bottom ones, sweeping into the scenery.
   Painted to the exact width of what they hold, and dressed for the land: ivy, snow and icicles, moss, or embers. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2, { MAP } = OMW;
  /* points along the lower edge of a plate, from the wall to the tip; x runs outwards */
  function edge(w, h, tip) {
    const pts = [[-8, h + 1]], add = (a, b, c, d) => { for (let i = 1; i <= 16; i++) { const t = i / 16, u = 1 - t; pts.push([0, 1].map(n => u * u * u * a[n] + 3 * u * u * t * b[n] + 3 * u * t * t * c[n] + t * t * t * d[n])); } };
    const flat = w - tip * 1.55; for (let i = 1; i <= 20; i++) { const x = flat * i / 20; pts.push([x, h + 1 + Math.sin(x / flat * Math.PI) * 2.4]); }
    add([flat, h + 1], [flat + tip * .5, h + 1], [flat + tip * .62, h - 1], [flat + tip * .72, h * .66]);
    add([flat + tip * .72, h * .66], [flat + tip * .84, h * .26], [w - tip * .3, h * .5], [w, -5]);
    return pts;
  }
  function paint(cv, w, h, tip, flip, kind, up) {
    const z = Math.min(3, (window.devicePixelRatio || 1) * 1.25), H = h + 24, wood = Art.img('wood');
    cv.width = Math.ceil(w * z); cv.height = Math.ceil(H * z); cv.style.width = w + 'px'; cv.style.height = H + 'px';
    const c = cv.getContext('2d'), rng = new OMW.Rng(OMW.hash('plate' + kind + flip)), pts = edge(w - 5, h, tip);
    c.scale(z, z); if (up) { c.translate(0, H); c.scale(1, -1); } if (flip) { c.translate(w, 0); c.scale(-1, 1); } c.lineJoin = c.lineCap = 'round';
    const run = off => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y - off)); }, shape = () => { run(0); c.lineTo(w, -12); c.lineTo(-12, -12); c.closePath(); };
    /* boards */
    c.save(); c.shadowColor = '#000c'; c.shadowBlur = 8 * z; c.shadowOffsetY = 3 * z; shape(); c.fillStyle = '#2a0f07'; c.fill(); c.restore();
    c.save(); shape(); c.clip();
    if (wood) { const p = c.createPattern(wood, 'repeat'); p.setTransform(new DOMMatrix().translate(-40, -92).scale(.62)); c.fillStyle = p; c.fillRect(0, 0, w, H); }
    let g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a030199'); g.addColorStop(.3, '#ffd9a01e'); g.addColorStop(.5, '#ffd9a000'); g.addColorStop(1, '#0a03018c'); c.fillStyle = g; c.fillRect(0, 0, w, H);
    c.restore();
    /* rim: a split beam of the same old wood with iron nails */
    for (const [col, wide, off] of [['#15100c', 8.4, .6], ['#5e5347', 6.2, 1], ['#8d8070', 4.2, 1.7], ['#b3a592', 1, 3.3], ['#4a4036', .9, .2]]) { c.strokeStyle = col; c.lineWidth = wide; run(off); c.stroke(); }
    run(7.2); c.strokeStyle = '#0c0805b0'; c.lineWidth = 1.8; c.stroke();
    c.strokeStyle = '#2c2520c0'; c.lineWidth = .8; for (let i = 2; i < pts.length - 4; i += 3) { const [x, y] = pts[i], [x2, y2] = pts[i + 2]; c.beginPath(); c.moveTo(x, y - 1.4 + rng.next()); c.lineTo(x2, y2 - 2.4 + rng.next() * 2); c.stroke(); }
    for (let i = 4; i < 21; i += 7) { const [x, y] = pts[i]; g = c.createRadialGradient(x - .8, y - 2.4, 0, x, y - 1.5, 2.6); g.addColorStop(0, '#a59a8a'); g.addColorStop(.5, '#4a443e'); g.addColorStop(1, '#17130f'); c.fillStyle = g; c.beginPath(); c.arc(x, y - 1.5, 2.3, 0, TAU); c.fill(); }
    dress(c, pts, h, kind, rng, up);
  }
  function dress(c, pts, h, kind, rng, up) {
    /* painted plants stand on the lower boards and hang from the upper ones; `lean` keeps them upright on a flipped board */
    const spots = pts.filter((q, i) => i > 0 && i < 50 && q[1] > 6), n = spots.length, at = q => spots[Math.max(0, Math.min(n - 1, Math.round(q * (n - 1))))];
    const plant = (name, q, w, sink, mirror) => { const im = Art.img(name); if (!im) return; const [x, y] = at(q), hh = w * im.naturalHeight / im.naturalWidth; c.save(); c.translate(x, y); if (up) c.scale(1, -1); if (mirror) c.scale(-1, 1); c.drawImage(im, -w / 2, up ? -hh + sink : -sink, w, hh); c.restore(); };
    if (kind === 'citadel' || kind === 'mire') {
      if (up) { plant('g_moss', .16, 44, 6); plant('g_moss', .62, 38, 6, 1); plant('g_daisy', .74, 21, 4); plant('g_blue', .30, 17, 4, 1); }
      else { plant('g_ivy', .13, 50, 5); plant('g_ivy', .60, 40, 5, 1); plant('g_sprig', .84, 17, 9); }
    } else if (kind === 'frost') {
      if (!up) for (let i = 0; i < n; i++) if (rng.chance(.6)) { const [x, y] = spots[i], len = 5 + rng.next() * 12, r = 1.4 + rng.next() * 1.3, g = c.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, '#f4fcff'); g.addColorStop(.5, '#a8dcf8'); g.addColorStop(1, '#5aa8dcc0'); c.fillStyle = g; c.strokeStyle = '#2a5a8a90'; c.lineWidth = .7; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x, y + len); c.lineTo(x + r, y); c.closePath(); c.fill(); c.stroke(); }
      for (const [dy, r, col] of [[1.2, 4.6, '#7fa8d0'], [0, 4.4, '#dcecfa'], [-1.2, 3.4, '#ffffff']]) { c.fillStyle = col; c.beginPath(); spots.forEach(([x, y], i) => { const m = r * (.75 + Math.sin(i * 1.7) * .3); c.moveTo(x + m, y + dy - 1); c.ellipse(x, y + dy - 1, m * 1.5, m * .75, 0, 0, TAU); }); c.fill(); }
    } else for (let i = 0; i < n; i++) if (rng.chance(.55)) { /* cracks glow through the boards, embers cling to the rim */
      const [x, y] = spots[i], g = c.createRadialGradient(x, y, 0, x, y, 9); g.addColorStop(0, '#ffd24ad0'); g.addColorStop(.35, '#ff6a1a80'); g.addColorStop(1, '#ff3a0000'); c.fillStyle = g; c.fillRect(x - 9, y - 9, 18, 18);
      c.strokeStyle = '#ffb03a'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x, y - 3); c.lineTo(x + 2 - rng.next() * 4, y - 8); c.lineTo(x + 4 - rng.next() * 8, y - 12 - rng.next() * 5); c.stroke();
    }
  }
  const seen = {};
  Art.hud = function () {
    if (!Art.img('wood')) return;
    const th = OMW.themeOf(MAP.id), kind = Object.keys(OMW.THEMES).find(n => OMW.THEMES[n] === th), narrow = window.innerWidth <= 460, tip = narrow ? 24 : window.innerWidth <= 700 ? 36 : 46;
    for (const id of ['plateL', 'plateR', 'plateA', 'plateB']) {
      const el = document.getElementById(id), w = Math.ceil(el.offsetWidth / 2) * 2, h = el.offsetHeight, key = [w, h, kind, tip, window.devicePixelRatio].join();
      if (!w || seen[id] === key) continue; seen[id] = key;
      const cv = el.firstElementChild, right = id === 'plateR' || id === 'plateB'; paint(cv, w, h, tip, right, kind, id === 'plateA' || id === 'plateB'); cv.style.left = right ? el.offsetWidth - w + 'px' : 0;
    }
  };
})();
