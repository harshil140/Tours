'use strict';
/* === painted ground === a whole landscape per battlefield, from the painted textures: meadows, a winding road,
   water with bridges, woods wherever nothing can be built. Living touches (water glints, cloud shadows, birds) are drawn live. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP, THEMES, Pen } = OMW;
  /* soil and road: [tint, strength, brighten, lift colour]; patch: lighter and darker meadow; water: deep, shallow, shore, glint */
  const TINT = {
    citadel: { soil: ['#7fae2c', .74, 1.15, '#1c280a'], road: ['#dcb67c', .4, .72, '#1a120a'], patch: ['#c4e05a', '#1f3a10'], tuft: ['#a8cc4a', '#5c8a2a'], water: ['#1f6f94', '#4fb8cf', '#d8c48c', '#e8fbff'] },
    frost: { soil: ['#a4c4ea', .86, 1.45, '#46597a'], road: ['#ccd4e6', .7, .55, '#2a2c38'], patch: ['#ffffff', '#4a6a98'], tuft: ['#f4faff', '#7f9cc0'], water: ['#3f86b8', '#a4def4', '#f2f9ff', '#ffffff'] },
    mire: { soil: ['#2fa78a', .8, 1.05, '#0c2824'], road: ['#c6cba0', .5, .75, '#141a10'], patch: ['#6fe0b0', '#062a2c'], tuft: ['#5fd09a', '#1f6a5a'], water: ['#12594e', '#3fd8a0', '#5a6a3a', '#d0ffd8'] },
    ember: { soil: ['#b0603a', .55, .9, '#22100a'], road: ['#e0b080', .45, .62, '#1c0e08'], patch: ['#e8965a', '#2c0e0a'], tuft: ['#d88a4a', '#5a2a1c'], water: ['#e0480e', '#ffb02a', '#2c1410', '#fff2a8'] }
  };
  /* loose stones match the painted roads */
  const STONE = { mire: '#9a9478', ember: '#6a6468' };
  const cache = {}, shrunk = new Map();
  /* lands with their own painted kit (tools/slice_maps.py): used as painted, without dyes */
  const LAND = { citadel: 'meadow', frost: 'snow', mire: 'swamp', ember: 'volcano' };
  Art.land = kind => (Art.img('m_' + LAND[kind] + '_ground') && Art.img('m_' + LAND[kind] + '_1') ? 'm_' + LAND[kind] + '_' : null);
  const own = name => { const i = Art.img(name); if (i) i.key = name; return i; };
  function texture(name, theme, [tint, a, bright, lift]) {
    const key = name + theme; if (cache[key]) return cache[key];
    const img = Art.img(name), cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight; cv.key = key;
    const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'lighter';
    for (let b = bright; b > 0; b--) { g.globalAlpha = Math.min(1, b); g.drawImage(img, 0, 0); }
    g.globalAlpha = 1; g.fillStyle = lift; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'color'; g.globalAlpha = a; g.fillStyle = tint; g.fillRect(0, 0, W, H);
    return (cache[key] = cv);
  }
  const kindOf = id => { const th = OMW.themeOf(id); return Object.keys(THEMES).find(n => THEMES[n] === th); };

  const drawn = R.paintBackground;
  R.paintBackground = function () {
    if (!Art.img('ground') || !Art.img('road')) return drawn.call(this);
    /* building and fighting use two layouts of the same scene: keep the last few, so a wave starts without a hitch */
    const all = this.scenes || (this.scenes = []), key = [MAP.id, this.cv.width, this.cv.height, this.dpr, this.scale, this.ox, this.oy, this.portrait].join(), old = all.find(q => q.key === key);
    if (old) { this.bg = old.bg; this.fires = old.fires; this.water = old.water; return; }
    this.bg = null; paint.call(this);
    all.push({ key, bg: this.bg, fires: this.fires, water: this.water }); if (all.length > 3) all.shift();
  };
  const paint = function () {
    const bg = this.bg || (this.bg = document.createElement('canvas')); bg.width = this.cv.width; bg.height = this.cv.height;
    const c = bg.getContext('2d'), s = this.scale, k = s / Art.TILE, W = this.W, H = this.H, ox = this.ox, oy = this.oy, dpr = this.dpr;
    const kind = kindOf(MAP.id), th = THEMES[kind], tint = Art.land(kind) && STONE[kind] ? Object.assign({}, TINT[kind], { road: [STONE[kind]] }) : TINT[kind], rng = new OMW.Rng(OMW.hash('paint' + MAP.id));
    const land = Art.land(kind), soil = land ? own(land + 'ground') : texture('ground', kind, tint.soil), stone = land && own(land + 'road') || texture('road', kind, tint.road), sea = land && own(land + 'water');
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'high';
    const P = (x, y) => [this.sx(x, y), this.sy(x, y)], back = (px, py) => { const u = (px - ox) / s - .5, v = (py - oy) / s - .5; return this.portrait ? [v, u] : [u, v]; };
    const layer = () => { const v = document.createElement('canvas'); v.width = bg.width; v.height = bg.height; const g = v.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingQuality = 'high'; return g; };
    const lay = (g, a) => { c.globalAlpha = a === undefined ? 1 : a; c.drawImage(g.canvas, 0, 0, W, H); c.globalAlpha = 1; };
    /* blurred once as a whole: blurring every dab takes seconds. Painted small and stretched, which softens it for free */
    const haze = (g, r, a) => { const v = document.createElement('canvas'), z = Math.max(1, r * dpr * .9), q = v.getContext('2d'); v.width = Math.ceil(bg.width / z); v.height = Math.ceil(bg.height / z); q.imageSmoothingQuality = 'high'; q.drawImage(g.canvas, 0, 0, v.width, v.height); c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.globalAlpha = a; c.drawImage(v, 0, 0, W, H); c.restore(); };
    /* textures are shrunk once, so stones and leaves stay crisp at board size */
    const tile = (g, tex, size) => {
      const n = Math.max(8, Math.round(size * dpr)), key = tex.key + n; let t = shrunk.get(key);
      if (!t) { if (shrunk.size > 12) shrunk.clear(); t = document.createElement('canvas'); t.width = t.height = n; const q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(tex, 0, 0, n, n); shrunk.set(key, t); }
      const p = g.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().scale(1 / dpr)); return p;
    };
    const soft = (g, x, y, r, col, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
    /* a rounded, lumpy island of colour */
    const blob = (g, x, y, rx, ry, rough) => { const n = 11, pts = []; for (let i = 0; i < n; i++) { const a = i * TAU / n, m = 1 - rough / 2 + rng.next() * rough; pts.push([x + Math.cos(a) * rx * m, y + Math.sin(a) * ry * m]); } g.beginPath(); for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (!i) { const z = pts[n - 1]; g.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); } g.quadraticCurveTo(a[0], a[1], mx, my); } g.closePath(); };

    /* ---- meadow, in crisp lighter and darker patches ---- */
    c.fillStyle = tile(c, soil, (land ? 330 : 250) * k); c.fillRect(0, 0, W, H);
    for (let i = 0; i < 22; i++) soft(c, rng.next() * W, rng.next() * H, (70 + rng.next() * 130) * k, i % 2 ? tint.patch[1] : tint.patch[0], (i % 2 ? .34 : .2) * (land ? .55 : 1));
    if (!land) for (let i = 0; i < Math.round(W * H / (3600 * k * k)); i++) { blob(c, rng.next() * W, rng.next() * H, (20 + rng.next() * 46) * k, (10 + rng.next() * 22) * k, .5); c.globalAlpha = i % 3 ? .1 : .13; c.fillStyle = i % 3 ? tint.patch[0] : tint.patch[1]; c.fill(); }
    c.globalAlpha = 1;

    /* ---- the road's line, and the normals along it ---- */
    const pts = MAP.line.filter((q, i) => q[0] >= -.12 && i % 2 === 0).map(([x, y]) => P(x, y));
    const trace = (g, list) => { g.beginPath(); list.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); };
    const line = (g, list, w, col) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = col; trace(g, list); g.stroke(); };
    const sides = (list, gap) => { const out = []; let since = gap; for (let i = 1; i < list.length; i++) { const [ax, ay] = list[i - 1], [bx, by] = list[i], len = Math.hypot(bx - ax, by - ay) || 1; since += len; if (since < gap) continue; since = 0; for (const q of [-1, 1]) out.push([bx, by, -(by - ay) / len * q, (bx - ax) / len * q]); } return out; };
    const edge = sides(pts, 6 * k);

    /* ---- water: a river if the map has one, and ponds out in the wilds ---- */
    this.water = null; const wet = [], ponds = [];
    const river = MAP.river && MAP.river.map(([x, y]) => P(x, y));
    if (river) for (const head of [true, false]) { /* on past the edge of the board, whatever the screen shape */
      const n = river.length, a = head ? river[0] : river[n - 1], b = head ? river[10] : river[n - 11], len = Math.hypot(a[0] - b[0], a[1] - b[1]), ux = (a[0] - b[0]) / len, uy = (a[1] - b[1]) / len;
      for (let i = 1; i < 90; i++) { const d = i * s * .1, sway = Math.sin(i * .11) * s * .32; river[head ? 'unshift' : 'push']([a[0] + ux * d - uy * sway, a[1] + uy * d + ux * sway]); }
    }
    const far = (px, py) => { const [x, y] = back(px, py); return MAP.away(x, y); }, clearOf = (px, py) => (river ? MAP.away(px, py, river) / s : 9);
    for (let i = 0; i < 90 && ponds.length < 3; i++) {
      const x = rng.next() * W, y = rng.next() * H, r = (30 + rng.next() * 26) * k;
      if (far(x, y) * s < r * .8 + s * 1.9 || clearOf(x, y) * s < r + s || y < 26 * k || y > H - 20 * k || ponds.some(q => Math.hypot(q[0] - x, q[1] - y) < 130 * k)) continue;
      ponds.push([x, y, r]);
    }
    if (river || ponds.length) {
      const w = layer(), shapes = grow => {
        if (river) line(w, river, s * .92 + grow * 2, '#000');
        for (const [x, y, r] of ponds) { const mem = new OMW.Rng(OMW.hash('pond' + Math.round(x / s) + ',' + Math.round(y / s))), n = 10; w.beginPath(); const q = []; for (let i = 0; i < n; i++) { const a = i * TAU / n, m = .78 + mem.next() * .36; q.push([x + Math.cos(a) * Math.max(1, r * m + grow), y + Math.sin(a) * Math.max(1, r * .58 * m + grow)]); } for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n], z = q[(i + n - 1) % n]; if (!i) w.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); w.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } w.fillStyle = '#000'; w.fill(); }
        if (river) for (const [x, y, nx, ny] of wet) { const m = .5 + ((x * 7 + y * 13) % 10 + 10) % 10 * .09; w.beginPath(); w.ellipse(x + nx * s * .4, y + ny * s * .4, Math.max(0.1, wet.r * 1.7 * m + grow), Math.max(0.1, wet.r * .75 * m + grow), Math.atan2(nx, -ny), 0, TAU); w.fill(); }
      };
      if (river) { wet.push(...sides(river, 17 * k).filter(() => rng.chance(.7))); wet.r = 9 * k; }
      const coat = (grow, paint, a) => { w.globalCompositeOperation = 'source-over'; w.clearRect(0, 0, W, H); shapes(grow); w.globalCompositeOperation = 'source-in'; w.fillStyle = paint; w.fillRect(0, 0, W, H); lay(w, a); };
      const [deep, shallow, shore, glint] = tint.water;
      coat(7 * k, tint.patch[1], .4); coat(4.6 * k, shore, .95); coat(2.2 * k, OMW.shade(shore, -.45), .9); coat(0, OMW.shade(deep, -.35), 1);
      const g = c.createLinearGradient(0, 0, W * .4, H); g.addColorStop(0, deep); g.addColorStop(1, OMW.shade(deep, -.12)); c.save(); c.translate(0, 2.6 * k); coat(-1.2 * k, g, 1); if (sea) { coat(-1.2 * k, tile(w, sea, 210 * k), 1); } else { coat(-5 * k, shallow, .3); coat(-10 * k, shallow, .32); } c.restore();
      /* brushwork: long strokes that follow the current, broken plates of crust on lava, foam and stones at the bank */
      if (river) {
        w.globalCompositeOperation = 'source-over'; w.clearRect(0, 0, W, H); w.lineCap = 'round'; w.lineJoin = 'round';
        const hot = kind === 'ember', at = (i, o) => { i = Math.max(0, Math.min(river.length - 1, i)); const a = river[Math.max(0, i - 1)], b = river[Math.min(river.length - 1, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = river[Math.max(0, Math.min(river.length - 1, i))]; return [q[0] - (b[1] - a[1]) / len * o * s, q[1] + (b[0] - a[0]) / len * o * s]; };
        const stroke = (i, n, o, wide, col, a) => { w.globalAlpha = a; w.strokeStyle = col; w.lineWidth = wide; w.beginPath(); for (let j = 0; j <= n; j++) { const [x, y] = at(i + j, o + Math.sin((i + j) * .55) * .025); w[j ? 'lineTo' : 'moveTo'](x, y); } w.stroke(); };
        if (!sea) for (let i = 0; i < river.length * 5; i++) { const o = (rng.next() - .5) * .76, edge = Math.abs(o) / .38, dark = rng.chance(.5); stroke(Math.floor(rng.next() * river.length), 3 + Math.floor(rng.next() * 9), o, (1.2 + rng.next() * 3.4) * k, dark ? OMW.shade(deep, hot ? -.25 : -.3) : edge > .55 ? glint : shallow, dark ? .2 : .1 + edge * .16); }
        if (hot && sea) { /* the painted crust is enough */ } else if (hot) for (let i = 0; i < river.length * .8; i++) { /* cooled crust, glowing at its edges */
          const [x, y] = at(Math.floor(rng.next() * river.length), (rng.next() < .5 ? -1 : 1) * (.08 + rng.next() * .3)), r = (4 + rng.next() * 8) * k, n = 6, sh = Array.from({ length: n }, (_, j) => [Math.cos(j * TAU / n) * r * (.7 + rng.next() * .5), Math.sin(j * TAU / n) * r * (.45 + rng.next() * .35)]);
          for (const [z, col, a] of [[1.25, '#ffd24a', .8], [1, '#4a1408', .92], [.7, '#7a2a12', .7]]) { w.globalAlpha = a; w.fillStyle = col; w.beginPath(); sh.forEach(([a, b], j) => w[j ? 'lineTo' : 'moveTo'](x + a * z, y + b * z - (z < 1 ? k : 0))); w.closePath(); w.fill(); }
        } else for (let i = 0; i < river.length * 1.6; i++) { const side = rng.next() < .5 ? -1 : 1; stroke(Math.floor(rng.next() * river.length), 2 + Math.floor(rng.next() * 5), side * (.36 + rng.next() * .05), (1 + rng.next() * 1.6) * k, kind === 'mire' ? '#c8e090' : '#f4fdff', (.22 + rng.next() * .3) * (kind === 'mire' ? .4 : 1)); }
        w.globalAlpha = 1; lay(w, 1);
        /* painted rocks here and there, in twos and threes */
        for (let i = 6; i < river.length - 6; i += 7) for (const side of [-1, 1]) if (rng.chance(.34)) for (let n = 1 + Math.floor(rng.next() * 3); n > 0; n--) { const [x, y] = at(i + n * 2, side * (.47 + rng.next() * .14)); if (far(x, y) > .8) Art.prop(c, rng.chance(.6) ? 's_rocks' : 's_boulder', kind, (7 + rng.next() * 7) * k, x, y + 4 * k); }
      }
      /* ponds get the same brush: ripples round the middle, or drifting crust */
      if (ponds.length) {
        w.globalCompositeOperation = 'source-over'; w.clearRect(0, 0, W, H); w.lineCap = 'round';
        for (const [x, y, r] of ponds) for (let i = 0; i < (sea ? 0 : 26); i++) {
          const a = rng.next() * TAU, m = .15 + rng.next() * .55, rx = r * m, len = .3 + rng.next() * .7;
          if (kind === 'ember' && i < 9) { const cx = x + Math.cos(a) * rx, cy = y + Math.sin(a) * rx * .55, q = (3 + rng.next() * 6) * k, sh = Array.from({ length: 6 }, (_, j) => [Math.cos(j * TAU / 6) * q * (.7 + rng.next() * .5), Math.sin(j * TAU / 6) * q * (.4 + rng.next() * .3)]); for (const [z, col, al] of [[1.25, '#ffd24a', .8], [1, '#4a1408', .92], [.7, '#7a2a12', .7]]) { w.globalAlpha = al; w.fillStyle = col; w.beginPath(); sh.forEach(([u, v], j) => w[j ? 'lineTo' : 'moveTo'](cx + u * z, cy + v * z - (z < 1 ? k : 0))); w.closePath(); w.fill(); } continue; }
          w.globalAlpha = .12 + rng.next() * .16; w.strokeStyle = rng.chance(.45) ? OMW.shade(deep, -.3) : i % 3 ? shallow : glint; w.lineWidth = (1 + rng.next() * 2.4) * k; w.beginPath(); w.ellipse(x, y, rx, rx * .55, 0, a, a + len); w.stroke();
        }
        w.globalAlpha = 1; lay(w, 1);
      }
      /* kept for the live glints */
      const spots = []; if (river) for (let i = 4; i < river.length - 4; i += 5) spots.push([river[i][0] + (rng.next() - .5) * s * .5, river[i][1] + (rng.next() - .5) * s * .4]);
      for (const [x, y, r] of ponds) for (let i = 0; i < 5; i++) { const a = rng.next() * TAU, m = rng.next() * .6; spots.push([x + Math.cos(a) * r * m, y + Math.sin(a) * r * .5 * m]); }
      this.water = { spots: spots.filter(([x, y]) => far(x, y) > .75), col: glint, hot: kind === 'ember' };
      /* reeds, ice or cinders at the waterline */
      for (const [x, y, r] of ponds) for (let i = 0; i < 7; i++) { const a = rng.next() * TAU, qx = x + Math.cos(a) * r * 1.02, qy = y + Math.sin(a) * r * .62; c.fillStyle = '#0006'; c.beginPath(); c.ellipse(qx + k, qy + k, 4 * k, 2.4 * k, 0, 0, TAU); c.fill(); c.fillStyle = OMW.shade(th.stone, -.2 + rng.next() * .25); c.beginPath(); c.ellipse(qx, qy - k, (2.4 + rng.next() * 2.4) * k, (1.8 + rng.next() * 1.4) * k, 0, 0, TAU); c.fill(); }
    }

    /* ---- the road: a dark bank, a worn stone rim, bright cobbles ---- */
    /* worn earth spills out beside the paving, more in some places than others */
    { const soil = layer(), drift = new OMW.Rng(OMW.hash('soil' + MAP.id)); soil.fillStyle = { citadel: '#6e4c26', frost: '#7a8ca8', mire: '#3a2c1c', ember: '#2a1712' }[kind];
      edge.forEach(([x, y, nx, ny], i) => { const m = .5 + .5 * Math.sin(i * .21 + (i % 2) * 2.4) * Math.sin(i * .083 + 1), o = s * (.4 + m * .16), r = s * (.1 + m * .16 + drift.next() * .06); soil.beginPath(); soil.ellipse(x + nx * o, y + ny * o, r * 1.3, r, Math.atan2(nx, -ny), 0, TAU); soil.fill(); }); haze(soil, 3 * k, .62); }
    const road = layer(); line(road, pts, s * .8, '#000');
    /* no road is laid with a ruler: it swells and narrows */
    road.fillStyle = '#000'; pts.forEach(([x, y], i) => { road.beginPath(); road.arc(x, y, s * (.42 + .055 * Math.sin(i * .19) * Math.sin(i * .047 + 2)), 0, TAU); road.fill(); });
    for (const [x, y, nx, ny] of edge) { const o = s * (.38 + rng.next() * .05), r = (3 + rng.next() * 4.5) * k; road.beginPath(); road.ellipse(x + nx * o, y + ny * o, r, r * (.6 + rng.next() * .4), rng.next() * 3, 0, TAU); road.fillStyle = '#000'; road.fill(); }
    c.save(); c.shadowColor = kind === 'frost' ? '#20304c' : '#1a0d04'; c.shadowBlur = 8 * k * dpr; c.shadowOffsetY = 2 * k * dpr; for (let i = 0; i < 2; i++) lay(road, .8); c.restore();
    const rim = layer(); rim.drawImage(road.canvas, 0, 0, W, H); rim.globalCompositeOperation = 'source-in'; rim.fillStyle = OMW.shade(tint.road[0], -.59); rim.fillRect(0, 0, W, H); c.save(); c.translate(k, 3.5 * k); lay(rim); c.restore();
    const mask = layer(); mask.drawImage(road.canvas, 0, 0, W, H);
    road.globalCompositeOperation = 'source-in'; road.fillStyle = tile(road, stone, (land ? 128 : 112) * k); road.fillRect(0, 0, W, H);
    road.globalCompositeOperation = 'source-atop';
    for (const [x, y, nx, ny] of edge) { road.fillStyle = '#2a140638'; road.beginPath(); road.arc(x + nx * s * .47, y + ny * s * .47, 7 * k, 0, TAU); road.fill(); }
    for (const w of [.6, .44, .28]) line(road, pts, s * w, '#fff0cc20');
    /* a bevel along the road's own ragged edge: lit from above left, shaded below right */
    const bevel = layer();
    for (const [offset, color] of [[1.4, '#fff4cf80'], [-2.6, '#24151070']]) {
      bevel.globalCompositeOperation = 'source-over'; bevel.clearRect(0, 0, W, H); bevel.drawImage(mask.canvas, 0, 0, W, H);
      bevel.globalCompositeOperation = 'source-in'; bevel.fillStyle = color; bevel.fillRect(0, 0, W, H);
      bevel.globalCompositeOperation = 'destination-out'; bevel.drawImage(mask.canvas, offset * k * .55, offset * k, W, H);
      road.drawImage(bevel.canvas, 0, 0, W, H);
    }
    c.save(); c.translate(0, -1.6 * k); lay(road); c.restore();
    /* loose stones along the way */
    for (const [x, y, nx, ny] of edge) if (rng.chance(.24)) { const o = s * (.46 + rng.next() * .07), qx = x + nx * o, qy = y + ny * o, r = (1.8 + rng.next() * 2.4) * k; c.fillStyle = '#0007'; c.beginPath(); c.ellipse(qx + k * .8, qy + k, r * 1.1, r * .8, 0, 0, TAU); c.fill(); c.fillStyle = OMW.shade(tint.road[0], -.3 + rng.next() * .16); c.beginPath(); c.ellipse(qx, qy, r, r * .74, rng.next(), 0, TAU); c.fill(); c.fillStyle = '#ffffff40'; c.beginPath(); c.ellipse(qx - r * .2, qy - r * .28, r * .5, r * .24, 0, 0, TAU); c.fill(); }

    /* ---- grass (or snow, or ash) in tufts: along the road and scattered over the field ---- */
    const tuft = (x, y, z) => { for (let i = 0; i < 5; i++) { const lean = (i - 2) * 1.6 * k * z, h = (5 + rng.next() * 4) * k * z; c.strokeStyle = tint.tuft[i % 2]; c.lineWidth = 1.5 * k * z; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + lean * .5, y); c.quadraticCurveTo(x + lean * .7, y - h * .6, x + lean * 1.5, y - h); c.stroke(); } };
    const drift = (x, y, z) => { c.fillStyle = '#5d7fae66'; c.beginPath(); c.ellipse(x, y + 1.4 * k, 7 * k * z, 3 * k * z, 0, 0, TAU); c.fill(); c.fillStyle = '#f6fbff'; c.beginPath(); c.ellipse(x, y, 7 * k * z, 3 * k * z, 0, 0, TAU); c.ellipse(x + 4 * k * z, y - k * z, 4 * k * z, 2.4 * k * z, 0, 0, TAU); c.fill(); };
    const wetAt = (x, y) => clearOf(x, y) < .72 || ponds.some(q => Math.hypot((q[0] - x), (q[1] - y) / .6) < q[2] * 1.2);
    for (const [x, y, nx, ny] of edge) if (rng.chance(.3)) { const o = s * (.5 + rng.next() * .1), qx = x + nx * o, qy = y + ny * o + 2 * k; if (wetAt(qx, qy) || far(qx, qy) < .46) continue; kind === 'frost' ? drift(qx, qy, .55 + rng.next() * .4) : tuft(qx, qy, .7 + rng.next() * .4); }
    for (let i = 0; i < W * H / ((land ? 3400 : 1700) * k * k); i++) { const x = rng.next() * W, y = rng.next() * H; if (far(x, y) < .62 || wetAt(x, y)) continue; const q = rng.next();
      if (q < .55) kind === 'frost' ? drift(x, y, .4 + rng.next() * .4) : tuft(x, y, .5 + rng.next() * .35);
      else if (q < .75) { const r = (1.6 + rng.next() * 2) * k; c.fillStyle = '#0006'; c.beginPath(); c.ellipse(x + k, y + k, r * 1.1, r * .7, 0, 0, TAU); c.fill(); c.fillStyle = OMW.shade(th.stone, -.15); c.beginPath(); c.ellipse(x, y, r, r * .7, 0, 0, TAU); c.fill(); }
      else if (kind === 'citadel' || kind === 'mire') { const col = kind === 'mire' ? '#c8a8ff' : rng.pick(['#ffffff', '#ffd94a', '#ff9ac0']); for (let j = 0; j < 4; j++) { c.fillStyle = col; c.beginPath(); c.arc(x + (rng.next() - .5) * 9 * k, y + (rng.next() - .5) * 6 * k, 1.1 * k, 0, TAU); c.fill(); } }
      else if (kind === 'ember') { c.strokeStyle = '#1e0a06a0'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(x - 7 * k, y); c.lineTo(x - 2 * k, y - 3 * k); c.lineTo(x + 2 * k, y + k); c.lineTo(x + 8 * k, y - 2 * k); c.stroke(); }
    }

    /* plots are not marked here: open ground looks natural, and rings appear on every free plot while placing */

    /* ---- bridges, wherever the road meets the river ---- */
    if (river) for (let i = 1, on = false; i < MAP.line.length; i++) {
      const near = MAP.away(...MAP.line[i], MAP.river) < .12; if (!near || on) { on = near; continue; } on = true;
      const [ax, ay] = P(...MAP.line[Math.max(0, i - 4)]), [bx, by] = P(...MAP.line[Math.min(MAP.line.length - 1, i + 8)]);
      c.save(); c.translate((ax + bx) / 2, (ay + by) / 2); c.rotate(Math.atan2(by - ay, bx - ax)); const L = s * .78, wd = s * .46;
      const deck = Art.img('m_bridge_' + { citadel: 0, frost: 1, mire: 2, ember: 7 }[kind]);
      if (deck) { /* drawn the right way up whichever way the road runs */
        if (Math.cos(Math.atan2(by - ay, bx - ax)) < 0) c.rotate(Math.PI);
        const w = s * 2.05, h = s * 1.3; c.shadowColor = '#000b'; c.shadowBlur = 7 * k * dpr; c.shadowOffsetY = 4 * k * dpr; c.drawImage(deck, -w / 2, -h / 2, w, h); c.restore(); continue;
      }
      c.fillStyle = '#0007'; c.fillRect(-L, -wd + 5 * k, L * 2, wd * 2 + 3 * k);
      const planks = 15, wood = kind === 'frost' ? '#9a7f68' : kind === 'ember' ? '#70402c' : '#a0692f', pw = L * 2 / planks;
      for (let j = 0; j < planks; j++) {
        const x = -L + j * pw, a = -wd - rng.next() * 3 * k, h = wd * 2 + rng.next() * 5 * k, tone = OMW.shade(wood, -.2 + rng.next() * .3), g = c.createLinearGradient(0, a, 0, a + h);
        g.addColorStop(0, OMW.shade(tone, -.35)); g.addColorStop(.2, tone); g.addColorStop(.5, OMW.shade(tone, .14)); g.addColorStop(.8, tone); g.addColorStop(1, OMW.shade(tone, -.45));
        c.fillStyle = '#1c0f08'; c.fillRect(x - .6 * k, a - k, pw + .6 * k, h + 2 * k); c.fillStyle = g; c.fillRect(x + .3 * k, a, pw - 1.3 * k, h); c.fillStyle = '#ffffff30'; c.fillRect(x + .3 * k, a, k, h);
        c.strokeStyle = '#2a140850'; c.lineWidth = .8 * k; for (let q = 0; q < 2; q++) { const gx = x + (.3 + rng.next() * .5) * pw, gy = a + rng.next() * h * .5; c.beginPath(); c.moveTo(gx, gy); c.quadraticCurveTo(gx + (rng.next() - .5) * 2 * k, gy + h * .2, gx, gy + h * .42); c.stroke(); }
        c.fillStyle = '#2a1408'; for (const q of [-.78, .78]) { c.beginPath(); c.arc(x + pw / 2, q * wd, .9 * k, 0, TAU); c.fill(); }
      }
      for (const q of [-1, 1]) {
        for (const [col, wide, up] of [['#1c0f08', 4.4, 0], ['#b98a4e', 2.6, .4], ['#f0d090', .9, 1]]) { c.strokeStyle = col; c.lineWidth = wide * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(-L, q * wd - up * k); for (const e of [0, 1]) c.quadraticCurveTo((e - .5) * L, q * wd + 5 * k * q - up * k, e * L, q * wd - up * k); c.stroke(); }
        for (const e of [-1, 0, 1]) { const x = e * L, y = q * wd, r = 5.4 * k, g = c.createRadialGradient(x - r * .35, y - r * .45, 0, x, y, r); g.addColorStop(0, OMW.shade(wood, .45)); g.addColorStop(.55, wood); g.addColorStop(1, OMW.shade(wood, -.5)); c.fillStyle = '#0007'; c.beginPath(); c.arc(x + 1.5 * k, y + 2.5 * k, r, 0, TAU); c.fill(); c.fillStyle = '#1c0f08'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(x, y - .5 * k, r * .8, 0, TAU); c.fill(); c.strokeStyle = '#2a140870'; c.lineWidth = .7 * k; c.beginPath(); c.arc(x, y - .5 * k, r * .42, 0, TAU); c.stroke(); if (kind === 'frost') { c.fillStyle = '#f6fbff'; c.beginPath(); c.ellipse(x - k, y - 2 * k, r * .55, r * .4, 0, 0, TAU); c.fill(); } }
      }
      c.restore();
    }

    /* ---- woods, crags and camps fill every place that cannot be built on ---- */
    const wild = layer(), pen = Pen(wild), step = 25 * k, items = [];
    const doors = [P(0, MAP.way[0][1]), P(MAP.cols - .5, MAP.way[1][1])], camps = [], fires = this.fires = [];
    const room = (px, py) => { const [x, y] = back(px, py), cx = Math.round(x), cy = Math.round(y); if (MAP.inBounds(cx, cy) && !MAP.isWild(cx, cy)) return false; if (MAP.isOpen(cx, cy + 1) && y - cy > .1) return false; return MAP.away(x, y) > 1.05; };
    const byDoor = (x, y, r) => doors.some(d => Math.abs(d[0] - x) < s * r && y - d[1] > -s * 1.9 && y - d[1] < s * 1.2);
    const sights = land && Art.LANDMARKS[land] || Art.CAMPS;
    if (Art.CAMPS && Art.img('s_tent')) {
      const n = Math.max(1, Math.min(5, Math.round(W * H / (90000 * k * k)))), first = Math.floor(rng.next() * sights.length);
      for (let i = 0; i < 260 && camps.length < n; i++) {
        const x = (34 + rng.next() * (W / k - 68)) * k, y = (46 + rng.next() * (H / k - 62)) * k;
        if (![[0, 0], [-34, 0], [34, 0], [0, -26], [0, 10]].every(([a, b]) => room(x + a * k, y + b * k)) || wetAt(x, y) || wetAt(x + 30 * k, y) || wetAt(x - 30 * k, y) || byDoor(x, y, 2) || camps.some(q => Math.hypot(q[0] - x, q[1] - y) < 120 * k)) continue;
        camps.push([x, y, (camps.length + first) % sights.length]);
        if (!wetAt(x - 6 * k, y + 30 * k) && !wetAt(x - 24 * k, y + 24 * k) && !wetAt(x + 14 * k, y + 24 * k)) fires.push([x - 6 * k, y + 22 * k, .8]);
      }
      for (let i = 0; i < 120 && fires.length < 4; i++) { const x = rng.next() * W, y = (30 + rng.next() * (H / k - 50)) * k; if (room(x, y) && room(x + 14 * k, y) && room(x - 14 * k, y) && !wetAt(x, y + 12 * k) && !wetAt(x - 20 * k, y + 6 * k) && !wetAt(x + 20 * k, y + 6 * k) && !byDoor(x, y, 1.6) && !fires.some(q => Math.hypot(q[0] - x, q[1] - y) < 130 * k)) fires.push([x, y, .9]); }
    }
    /* a footpath winds from each camp to the road */
    { const trail = layer(), col = { citadel: '#8a6534', frost: '#8fa2bf', mire: '#5a4830', ember: '#4a2a20' }[kind]; trail.fillStyle = col;
      for (const [x, y] of camps) {
        let to = null, bd = 1e9; for (const q of pts) { const d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; to = q; } } if (!to || bd > s * 6) continue;
        const nx = -(to[1] - y) / bd, ny = (to[0] - x) / bd, bow = (rng.next() - .5) * bd * .5, n = Math.ceil(bd / (4 * k)); let wetness = false; const dots = [];
        for (let i = 0; i <= n; i++) { const q = i / n, off = Math.sin(q * Math.PI) * bow + Math.sin(q * 11) * 3 * k, px = x + (to[0] - x) * q + nx * off, py = y + 10 * k * (1 - q) + (to[1] - y) * q + ny * off; if (wetAt(px, py)) wetness = true; dots.push([px, py]); }
        if (!wetness) for (const [px, py] of dots) { if (far(px, py) < .42) continue; trail.beginPath(); trail.ellipse(px, py, (5.5 + rng.next() * 2.5) * k, (4 + rng.next() * 1.5) * k, 0, 0, TAU); trail.fill(); }
      }
      haze(trail, 1.6 * k, .6); }
    for (let row = 0, y = step * .4; y < H + step * 1.4; row++, y += step * .62) for (let x = (row % 2) * step / 2; x < W + step; x += step) {
      const qx = x + (rng.next() - .5) * step * .7, qy = y + (rng.next() - .5) * step * .5, sc = .95 + rng.next() * .5, skip = rng.chance(.2);
      if (skip || !room(qx, qy) || !room(qx + 9 * k, qy) || !room(qx - 9 * k, qy) || wetAt(qx, qy) || byDoor(qx, qy, 1.1)) continue;
      if (camps.some(q => Math.abs(q[0] - qx) < 46 * k && qy - q[1] > -34 * k && qy - q[1] < 34 * k) || fires.some(q => Math.abs(q[0] - qx) < 22 * k && qy - q[1] > -16 * k && qy - q[1] < 30 * k)) continue;
      /* nothing tall in front of a tile where a tower can stand */
      const low = [36, 62].some(up => [-14, 14].some(d => { const [a, b] = back(qx + d * k, qy - up * k), u = Math.round(a), v = Math.round(b); return MAP.inBounds(u, v) && (!MAP.isWild(u, v) || MAP.away(a, b) < .6); }));
      items.push([qy, () => { wild.save(); wild.translate(qx, qy); wild.scale(k * sc, k * sc); Art.scenery(pen, kind, rng, wild, low); wild.restore(); }]);
    }
    camps.forEach(([x, y, n]) => items.push([y, () => { wild.save(); wild.translate(x, y); wild.scale(k, k); for (const [name, h, dx, dy] of sights[n]) Art.prop(wild, name, kind, h, dx, dy); wild.restore(); }]));
    items.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());
    lay(wild);

    /* ---- light: sun from the upper left, a gentle frame ---- */
    c.globalCompositeOperation = 'soft-light'; const l = c.createLinearGradient(0, 0, W, H); l.addColorStop(0, kind === 'mire' ? '#d8ffe090' : '#fff0c0a0'); l.addColorStop(.55, '#80808000'); l.addColorStop(1, '#1a104890'); c.fillStyle = l; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
    const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .5, W / 2, H / 2, Math.hypot(W, H) * .56); v.addColorStop(0, '#0000'); v.addColorStop(1, 'rgba(6,4,14,.42)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  };

  /* ---------- living touches ---------- */
  const portal = R.drawPortal;
  R.drawPortal = function (time) {
    const c = this.c, k = this.scale / Art.TILE, w = this.water;
    if (w && !(Art.flows && Art.flows())) { /* glints slide and fade on the water */
      c.lineCap = 'round'; c.strokeStyle = w.col;
      w.spots.forEach(([x, y], i) => { const q = (time * (w.hot ? .22 : .34) + i * .381) % 1, a = Math.sin(q * Math.PI); if (w.hot && i % 2) return this.blob('#ffd24a', x, y - q * 3 * k, (5 + a * 5) * k, a * .6); c.globalAlpha = a * .55; c.lineWidth = 1.5 * k; const len = (3 + a * 6) * k, dx = (q - .5) * 9 * k; c.beginPath(); c.moveTo(x + dx - len, y); c.quadraticCurveTo(x + dx, y - 1.8 * k, x + dx + len, y); c.stroke(); });
      c.globalAlpha = 1;
    }
    portal.call(this, time);
  };
  let shade = null;
  const cloud = () => { if (shade) return shade; shade = document.createElement('canvas'); shade.width = 256; shade.height = 128; const g = shade.getContext('2d'); for (const [x, y, r] of [[70, 74, 52], [118, 58, 54], [170, 68, 50], [128, 84, 44]]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(8,10,30,.55)'); q.addColorStop(1, 'rgba(8,10,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 128); } return shade; };
  const impacts = R.drawImpacts;
  R.drawImpacts = function (X, Y) {
    const c = this.c, k = this.scale / Art.TILE, T = this.time, W = this.W, H = this.H, kind = kindOf(MAP.id);
    if (Art.img('ground')) for (let i = 0; i < 3; i++) { /* cloud shadows drift over everything */
      const w = (300 + i * 90) * k, x = (((T * (9 + i * 3) * k + i * W * .47 + (MAP.big ? this.ox : 0)) % (W + w)) + W + w) % (W + w) - w, y = H * ((i * .37 + .06) % .8) - w * .1; c.globalAlpha = .42; c.drawImage(cloud(), x, y, w, w * .5); c.globalAlpha = 1; }
    impacts.call(this, X, Y);
    if (!Art.img('ground')) return;
    /* now and then a few birds (crows, bats) cross the field */
    const lap = 26, q = (T + 14) % lap / 9, run = Math.floor((T + 14) / lap); if (q > 1) return;
    const dir = run % 2 ? -1 : 1; c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const x = (dir > 0 ? q : 1 - q) * (W + 160 * k) - 80 * k - dir * i * 17 * k, y = H * (.2 + (run * .37 % .5)) + Math.abs(i - 1.2) * 10 * k + Math.sin(q * 5 + i) * 8 * k, f = Math.sin(T * 11 + i * 1.3) * 4 * k, w = 6.5 * k;
      c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(x - w, y + 38 * k); c.lineTo(x + w, y + 38 * k); c.stroke();
      c.strokeStyle = kind === 'citadel' ? '#fbfdff' : kind === 'frost' ? '#30405c' : '#140e18'; c.lineWidth = 2.1 * k; c.beginPath(); c.moveTo(x - w, y - f); c.quadraticCurveTo(x - w * .4, y - f * .4 - 2 * k, x, y); c.quadraticCurveTo(x + w * .4, y - f * .4 - 2 * k, x + w, y - f); c.stroke();
    }
  };

  /* the end of a run, over the castle from the menu scene */
  const oldEnd = Art.endScene, ends = {};
  Art.endScene = function (win) {
    const whole = (globalThis.OMW_PAINT || {})[win ? 'end_win' : 'end_loss']; if (whole) return whole;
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
