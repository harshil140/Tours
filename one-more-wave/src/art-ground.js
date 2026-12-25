'use strict';
/* === painted ground === each battlefield laid from the painted soil and cobble textures, tinted per theme. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP, THEMES, Pen } = OMW;
  /* soil and road: [tint, strength, brighten, lift colour] */
  const TINT = {
    citadel: { soil: ['#6a8a30', .5, .75, '#0e1406'], road: ['#c8a878', .25, .42, '#0a0804'] },
    frost: { soil: ['#7898c0', .88, 1, '#2c3c54'], road: ['#c4d0e4', .75, .4, '#20242c'] },
    mire: { soil: ['#2c8a78', .72, .75, '#081a18'], road: ['#b0b890', .55, .5, '#0c100a'] },
    ember: { soil: ['#a04a2a', .6, .55, '#160806'], road: ['#c89870', .4, .3, '#0e0604'] }
  };
  const cache = {};
  function texture(name, theme, [tint, a, bright, lift]) {
    const key = name + theme; if (cache[key]) return cache[key];
    const img = Art.img(name), cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = bright; g.drawImage(img, 0, 0); g.globalAlpha = 1; g.fillStyle = lift; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'color'; g.globalAlpha = a; g.fillStyle = tint; g.fillRect(0, 0, W, H);
    return (cache[key] = cv);
  }

  const drawn = R.paintBackground;
  R.paintBackground = function () {
    if (!Art.img('ground') || !Art.img('road')) return drawn.call(this);
    const bg = this.bg || (this.bg = document.createElement('canvas')); bg.width = this.cv.width; bg.height = this.cv.height;
    const c = bg.getContext('2d'), s = this.scale, k = s / Art.TILE, W = this.W, H = this.H, ox = this.ox, oy = this.oy, dpr = this.dpr;
    const th = OMW.themeOf(MAP.id), kind = Object.keys(THEMES).find(n => THEMES[n] === th), rng = new OMW.Rng(OMW.hash('paint' + MAP.id));
    const BW = (this.portrait ? MAP.rows : MAP.cols) * s, BH = (this.portrait ? MAP.cols : MAP.rows) * s;
    const soil = texture('ground', kind, TINT[kind].soil), stone = texture('road', kind, TINT[kind].road);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'high';
    /* textures are shrunk once, so stones and leaves stay crisp at board size */
    const tile = (g, tex, size) => { const n = Math.max(8, Math.round(size * dpr)), t = document.createElement('canvas'); t.width = t.height = n; const q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(tex, 0, 0, n, n); const p = g.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().scale(1 / dpr)); return p; };
    const soft = (g, x, y, r, col, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };

    c.fillStyle = tile(c, soil, 235 * k); c.fillRect(0, 0, W, H);
    /* broad light and shade hides the repeat */
    for (let i = 0; i < 26; i++) soft(c, rng.next() * W, rng.next() * H, (60 + rng.next() * 120) * k, i % 2 ? '#000000' : th.stone, i % 2 ? .3 : .1);

    /* road shape with worn, uneven borders */
    const way = MAP.way.map(([x, y]) => [this.sx(Math.max(-.1, x), y), this.sy(Math.max(-.1, x), y)]);
    const trace = g => { g.beginPath(); g.moveTo(way[0][0], way[0][1]); for (let i = 1; i < way.length - 1; i++) g.arcTo(way[i][0], way[i][1], way[i + 1][0], way[i + 1][1], s * .64); g.lineTo(way[way.length - 1][0], way[way.length - 1][1]); };
    const line = (g, w, col) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = col; trace(g); g.stroke(); };
    const edge = [];
    for (let i = 1; i < way.length; i++) { const [ax, ay] = way[i - 1], [bx, by] = way[i], len = Math.hypot(bx - ax, by - ay), a = i > 1 ? s * .78 : 0, z = i < way.length - 1 ? s * .78 : 0;
      for (let d = a; d < len - z; d += 7 * k) for (const q of [-1, 1]) edge.push([ax + (bx - ax) * d / len, ay + (by - ay) * d / len, -(by - ay) / len * q, (bx - ax) / len * q]); }
    const layer = () => { const v = document.createElement('canvas'); v.width = bg.width; v.height = bg.height; const g = v.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return g; };
    const road = layer(); line(road, s * .84, '#000');
    for (const [x, y, nx, ny] of edge) { const o = s * (.36 + rng.next() * .05), r = (3 + rng.next() * 4) * k; road.beginPath(); road.ellipse(x + nx * o, y + ny * o, r, r * (.6 + rng.next() * .4), rng.next() * 3, 0, TAU); road.fillStyle = '#000'; road.fill(); }
    /* the bank it is sunk into */
    c.save(); c.shadowColor = '#000'; c.shadowBlur = 9 * k * dpr; c.globalAlpha = .6; for (let i = 0; i < 2; i++) c.drawImage(road.canvas, 0, 0, W, H); c.restore();
    road.globalCompositeOperation = 'source-in'; road.fillStyle = tile(road, stone, 122 * k); road.fillRect(0, 0, W, H);
    road.globalCompositeOperation = 'source-atop';
    road.shadowColor = '#000'; road.shadowBlur = 6 * k * dpr;
    for (const [x, y, nx, ny] of edge) { road.fillStyle = '#0000005c'; road.beginPath(); road.arc(x + nx * s * .5, y + ny * s * .5, 6 * k, 0, TAU); road.fill(); }
    road.shadowBlur = 0; for (const w of [.62, .46, .3]) line(road, s * w, '#ffeac814');
    c.drawImage(road.canvas, 0, 0, W, H);
    /* leaves or snow creep over the border */
    const creep = layer();
    for (const [x, y, nx, ny] of edge) if (rng.chance(.42)) for (let i = 0; i < 7; i++) {
      const o = s * (.45 + rng.next() * .1), j = (rng.next() - .5) * 16 * k;
      creep.save(); creep.translate(x + nx * o + ny * j, y + ny * o + nx * j); creep.rotate(rng.next() * TAU); creep.beginPath(); creep.ellipse(0, 0, (1.6 + rng.next() * 3) * k, (kind === 'frost' ? 1.5 : .8) * k * (1 + rng.next() * .5), 0, 0, TAU); creep.fillStyle = '#000'; creep.fill(); creep.restore();
    }
    creep.globalCompositeOperation = 'source-in'; creep.fillStyle = kind === 'frost' ? '#d6e4f4' : tile(creep, soil, 235 * k); creep.fillRect(0, 0, W, H); if (kind !== 'frost') { creep.globalCompositeOperation = 'source-atop'; creep.fillStyle = th.ground; creep.globalAlpha = .45; creep.fillRect(0, 0, W, H); }
    c.globalAlpha = kind === 'frost' ? .8 : 1; c.drawImage(creep.canvas, 0, 0, W, H); c.globalAlpha = 1;

    /* building plots: a trodden, ringed clearing beside the road, a hint elsewhere */
    const near = (x, y) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (MAP.isPath(x + a, y + b)) return true; return false; };
    for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) {
      if (MAP.isPath(x, y)) continue;
      const px = this.sx(x, y), py = this.sy(x, y) + 3 * k, close = near(x, y), rx = s * .37, ry = s * .3;
      soft(c, px, py, s * .5, '#000000', close ? .34 : .14);
      if (!close) continue;
      c.save(); c.beginPath(); c.ellipse(px, py, rx * .84, ry * .84, 0, 0, TAU); c.clip(); c.globalAlpha = .26; c.fillStyle = tile(c, stone, 122 * k); c.fillRect(px - s, py - s, s * 2, s * 2); c.restore();
      const n = 11; c.globalAlpha = .78;
      for (let i = 0; i < n; i++) { const a = i * TAU / n + rng.next() * .2; if (rng.chance(.34)) continue; const qx = px + Math.cos(a) * rx, qy = py + Math.sin(a) * ry, r = (1.7 + rng.next() * 1.3) * k;
        c.fillStyle = '#0008'; c.beginPath(); c.ellipse(qx + k * .6, qy + k, r * 1.15, r * .85, 0, 0, TAU); c.fill();
        c.fillStyle = OMW.shade(th.stone, -.38 + rng.next() * .16); c.beginPath(); c.ellipse(qx, qy, r, r * .72, rng.next(), 0, TAU); c.fill();
        c.fillStyle = '#ffffff2e'; c.beginPath(); c.ellipse(qx - r * .2, qy - r * .25, r * .5, r * .25, 0, 0, TAU); c.fill(); }
      c.globalAlpha = 1;
    }

    /* the wilds around the board */
    const wild = layer(), p = Pen(wild), at = (x, y, sc, f) => { wild.save(); wild.translate(x, y); wild.scale(k * sc, k * sc); f(); wild.restore(); };
    const ends = [way[0][1], way[way.length - 1][1]], step = 27 * k;
    /* camps settle in the margins, clear of the rift, the gate and the fires */
    const camps = [], first = rng.int ? rng.int(4) : Math.floor(rng.next() * 4), roomy = Art.CAMPS && Art.img('s_tent');
    if (roomy && !this.portrait && ox > 50 * k) for (const [x, end, fires] of [[ox * .5, ends[0], [.5, .92]], [W - ox * .5, ends[1], [.2, .55]]]) {
      let best = null, room = s * 1.05;
      for (let q = .1; q < .98; q += .04) { const y = oy + BH * q, d = Math.min(Math.abs(y - end) - s * .5, Math.abs(y - end + s * .5), ...fires.map(v => Math.abs(y - oy - BH * v))); if (d > room) { room = d; best = y; } }
      if (best !== null) camps.push([x, best + 10 * k, Math.min(1.05, ox / k / 92)]);
    }
    if (roomy && this.portrait && H - oy - BH > 62 * k) camps.push([W * .36, H - 26 * k, .9]);
    for (let row = 0, y = step * .6; y < H + step; row++, y += step * .8) for (let x = (row % 2) * step / 2; x < W + step; x += step) {
      const qx = x + (rng.next() - .5) * step * .6, qy = y + (rng.next() - .5) * step * .5, sc = .78 + rng.next() * .45, skip = rng.chance(.18), m = 13 * k, high = qy - 18 * k;
      if (skip || (qx > ox - m && qx < ox + BW + m && qy > oy - m && high < oy + BH)) continue;
      if (ends.some(q => Math.abs(qy - 10 * k - q) < s * .8) && !this.portrait) continue;
      if (camps.some(q => Math.abs(q[0] - qx) < 44 * k && Math.abs(q[1] - qy) < 34 * k)) continue;
      at(qx, qy, sc, () => Art.scenery(p, kind, rng, wild));
    }
    camps.forEach(([x, y, f], i) => { wild.save(); wild.translate(x, y); wild.scale(k * f, k * f); for (const [name, h, dx, dy] of Art.CAMPS[(i + first) % Art.CAMPS.length]) Art.prop(wild, name, kind, h, dx, dy); wild.restore(); });
    /* sink the drawn trees into the painted light */
    wild.globalCompositeOperation = 'source-atop'; wild.fillStyle = kind === 'frost' ? '#1c2c4440' : '#140c0838'; wild.fillRect(0, 0, W, H);
    c.drawImage(wild.canvas, 0, 0, W, H);

    soft(c, W, H, Math.max(W, H) * .5, th.fog, .12);
    const l = c.createLinearGradient(0, 0, W, H); l.addColorStop(0, '#fff2d01c'); l.addColorStop(.5, '#0000'); l.addColorStop(1, '#0a062a38'); c.fillStyle = l; c.fillRect(0, 0, W, H);
    const v = c.createRadialGradient(W / 2, H / 2, s * 4, W / 2, H / 2, Math.max(W, H) * .72); v.addColorStop(0, '#0000'); v.addColorStop(1, 'rgba(4,3,10,.6)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  };

  /* the end of a run, over the castle from the menu scene */
  const oldEnd = Art.endScene, ends = {};
  Art.endScene = function (win) {
    const img = Art.img('menu'); if (!img) return oldEnd(win);
    if (ends[win]) return ends[win];
    const cv = document.createElement('canvas'); cv.width = 900; cv.height = 225; const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 180, 941, 235, 0, 0, 900, 225);
    c.globalCompositeOperation = win ? 'soft-light' : 'multiply';
    const g = c.createLinearGradient(0, 0, 0, 225); for (const [i, q] of (win ? ['#ffe9a0', '#ffb83a'] : ['#ff9a8a', '#ff3a1f']).entries()) g.addColorStop(i, q);
    c.fillStyle = g; c.fillRect(0, 0, 900, 225); if (win) c.fillRect(0, 0, 900, 225);
    return (ends[win] = cv.toDataURL('image/jpeg', .85));
  };
})();
