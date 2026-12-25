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
    /* a carved scroll where the board narrows */
    const sx = w - tip * 1.28, sy = h * .5;
    for (const [col, wide, up] of [['#0e0603', 3.4, 0], ['#a8762e', 1.9, 0], ['#ffe2a0', .7, .5]]) { c.strokeStyle = col; c.lineWidth = wide; c.beginPath(); for (let a = 0; a < 11; a += .25) { const r = 1.2 + a * .62; c.lineTo(sx + Math.cos(a + 2.2) * r, sy - up + Math.sin(a + 2.2) * r); } c.quadraticCurveTo(sx + tip * .42, sy - h * .42, w - tip * .38, h * .1 - up); c.stroke(); }
    c.restore();
    /* rim: iron, gold, a bright lip */
    g = c.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? '#ffd878' : '#b57a26');
    for (const [col, wide, off] of [['#120803', 7.6, 1], ['#8a5618', 5.4, 1], [g, 4, 1.4], ['#fff2c0', 1, 2.7]]) { c.strokeStyle = col; c.lineWidth = wide; run(off); c.stroke(); }
    run(7.5); c.strokeStyle = '#0a0402b0'; c.lineWidth = 1.6; c.stroke(); run(8.6); c.strokeStyle = '#ffcf7a38'; c.lineWidth = 1; c.stroke();
    for (let i = 3; i < 21; i += 4) { const [x, y] = pts[i]; c.fillStyle = '#1a0c04'; c.beginPath(); c.arc(x, y - 1, 3.5, 0, TAU); c.fill(); g = c.createRadialGradient(x - 1, y - 2.4, 0, x, y - 1, 3); g.addColorStop(0, '#fff6cc'); g.addColorStop(.5, '#e8b04a'); g.addColorStop(1, '#7a4a14'); c.fillStyle = g; c.beginPath(); c.arc(x, y - 1.2, 2.6, 0, TAU); c.fill(); }
    dress(c, pts, h, kind, rng, up);
    /* a jewel at the turn */
    const [jx, jy] = pts[31], [a1, a2, a3] = { citadel: ['#ff9a8a', '#d8202a', '#5a0610'], frost: ['#e8fbff', '#3aa8f0', '#0a3a78'], mire: ['#e0ffc0', '#3ac05a', '#0a4a28'], ember: ['#fff0a0', '#ff7a1a', '#7a1a04'] }[kind];
    const gem = (r, col) => { c.beginPath(); c.moveTo(jx, jy - r * 1.25); c.lineTo(jx + r, jy); c.lineTo(jx, jy + r * 1.25); c.lineTo(jx - r, jy); c.closePath(); c.fillStyle = col; c.fill(); };
    gem(9.6, '#120803'); g = c.createLinearGradient(jx - 8, jy - 8, jx + 8, jy + 8); g.addColorStop(0, '#fff0b0'); g.addColorStop(.5, '#d8962e'); g.addColorStop(1, '#6a3c0c'); gem(8.2, g); gem(5.8, '#1a0803'); gem(5, a2);
    c.fillStyle = a3; c.beginPath(); c.moveTo(jx, jy + 6.2); c.lineTo(jx + 5, jy); c.lineTo(jx, jy); c.closePath(); c.fill(); c.fillStyle = a1; c.beginPath(); c.moveTo(jx, jy - 6.2); c.lineTo(jx - 5, jy); c.lineTo(jx, jy); c.closePath(); c.fill(); c.fillStyle = '#fffc'; c.beginPath(); c.arc(jx - 1.6, jy - 2.4, 1.1, 0, TAU); c.fill();
  }
  function dress(c, pts, h, kind, rng, up) {
    const leaf = (x, y, r, a, col) => { c.save(); c.translate(x, y); c.rotate(a); const p = () => { c.beginPath(); c.moveTo(0, -r * .5); c.bezierCurveTo(r * 1.1, -r * .7, r * .8, r * .7, 0, r * 1.25); c.bezierCurveTo(-r * .8, r * .7, -r * 1.1, -r * .7, 0, -r * .5); }; p(); c.fillStyle = col; c.fill(); c.strokeStyle = '#10240a'; c.lineWidth = .8; c.stroke(); c.strokeStyle = '#ffffff40'; c.lineWidth = .7; c.beginPath(); c.moveTo(0, -r * .2); c.lineTo(0, r * .8); c.stroke(); c.restore(); };
    const spots = pts.filter((q, i) => i > 0 && i < 50 && q[1] > 6), n = spots.length;
    if (kind === 'citadel' || kind === 'mire') {
      const green = kind === 'mire' ? ['#1f6a4a', '#2f8f5c', '#58b878'] : ['#2f6a1c', '#4a9428', '#7cc03c'];
      for (let i = 0; i < n; i++) { if (Math.sin(i * .63 + 1) < -.15) continue; const [x, y] = spots[i];
        if (rng.chance(.3)) { const len = 5 + rng.next() * 8; c.strokeStyle = green[0]; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3, y + len * .6, x + 1, y + len); c.stroke(); leaf(x + 1, y + len, 2.8, rng.next() - .5, green[2]); leaf(x + 2.5, y + len * .55, 2.6, -.9, green[1]); }
        for (let j = 0; j < 2; j++) leaf(x + (rng.next() - .5) * 8, y + (rng.next() - .4) * 5, 3 + rng.next() * 1.8, (rng.next() - .5) * 2.2, green[Math.floor(rng.next() * 3)]);
        if (rng.chance(.16)) { const fx = x + 2, fy = y + 1; if (kind === 'mire') { const q = c.createRadialGradient(fx, fy, 0, fx, fy, 7); q.addColorStop(0, '#b8ffd0'); q.addColorStop(.3, '#4affa890'); q.addColorStop(1, '#4affa800'); c.fillStyle = q; c.fillRect(fx - 7, fy - 7, 14, 14); } else { c.fillStyle = rng.chance(.5) ? '#fff' : '#ffb0cc'; for (let a = 0; a < 5; a++) { c.beginPath(); c.arc(fx + Math.cos(a * TAU / 5) * 2, fy + Math.sin(a * TAU / 5) * 2, 1.5, 0, TAU); c.fill(); } c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(fx, fy, 1.3, 0, TAU); c.fill(); } }
      }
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
