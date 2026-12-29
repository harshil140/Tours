'use strict';
/* === terrain === open landscapes for the four battlefield themes, plus drifting weather. Visual only. */
(function () {
  const TAU = Math.PI * 2, OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, { Pen, shade, crystal, MAP, THEMES } = OMW;

  /* shared with the map thumbnails (ground, road, curb, wall, accent) */
  Object.assign(THEMES.citadel, { ground: '#557040', road: '#b8945f', curb: '#6e5434', gap: '#24331e', wall: '#2c4028' });
  Object.assign(THEMES.frost, { ground: '#a9bdd2', road: '#8d8684', curb: '#eef6ff', gap: '#5a7090', wall: '#7d93b0' });
  Object.assign(THEMES.mire, { ground: '#465a3e', road: '#8c7850', curb: '#3a3a22', gap: '#17241c', wall: '#24342a' });
  Object.assign(THEMES.ember, { ground: '#55423f', road: '#9c7866', curb: '#2e1a16', gap: '#24130f', wall: '#33211f' });
  const nameOf = th => Object.keys(THEMES).find(k => THEMES[k] === th);

  /* ---------- scenery, drawn at the origin with its foot at y = 0 (board units) ---------- */
  const shadow = (p, w) => p.ell(3, 1, w, w * .36, '#00000055');
  function pine(p, s, col, snow) {
    shadow(p, 11 * s); p.line([[0, 0], [0, -7 * s]], '#4a3222', 3.4 * s);
    for (let i = 0; i < 3; i++) {
      const y = -5 * s - i * 9 * s, w = (14 - i * 3.2) * s;
      p.poly([[-w, y], [0, y - 15 * s], [w, y]], p.lg(-w, y - 15 * s, w, y, [shade(col, .2), col, shade(col, -.35)]), shade(col, -.55), 1);
      if (snow) p.poly([[-w * .55, y - 7 * s], [0, y - 15 * s], [w * .55, y - 7 * s], [w * .18, y - 9 * s], [-w * .2, y - 6.5 * s]], '#eef6ff');
    }
  }
  function oak(p, s, col) {
    shadow(p, 13 * s); p.line([[0, 0], [0, -10 * s]], '#4a3222', 4 * s);
    for (const [x, y, r] of [[-7, -15, 8], [7, -15, 8], [0, -22, 10], [0, -13, 8]]) p.circ(x * s, y * s, r * s + 1, shade(col, -.55));
    for (const [x, y, r] of [[-7, -15, 8], [7, -15, 8], [0, -13, 8], [0, -22, 10]]) p.ball(x * s, y * s, r * s, col);
  }
  function dead(p, s, col) {
    shadow(p, 9 * s);
    p.line([[0, 0], [-2 * s, -12 * s], [1 * s, -24 * s]], col, 3.6 * s); p.line([[-1.5 * s, -10 * s], [-11 * s, -19 * s], [-10 * s, -26 * s]], col, 2.2 * s);
    p.line([[0, -16 * s], [9 * s, -22 * s], [14 * s, -21 * s]], col, 2 * s); p.line([[1 * s, -24 * s], [6 * s, -31 * s]], col, 1.6 * s);
  }
  function rock(p, s, col, cap) {
    shadow(p, 11 * s);
    p.poly([[-11 * s, 0], [-9 * s, -8 * s], [-2 * s, -12 * s], [7 * s, -9 * s], [11 * s, 0]], p.lg(-11 * s, -12 * s, 11 * s, 0, [shade(col, .28), col, shade(col, -.4)]), shade(col, -.55), 1);
    if (cap) p.poly([[-9 * s, -8 * s], [-2 * s, -12 * s], [7 * s, -9 * s], [2 * s, -7.5 * s], [-4 * s, -8.5 * s]], cap);
  }
  function ruin(p, s) {
    shadow(p, 12 * s);
    p.rr(-9 * s, -20 * s, 7 * s, 20 * s, 1, p.cyl(-9 * s, -2 * s, '#a49c90'), '#3a342c', 1);
    p.rr(3 * s, -11 * s, 7 * s, 11 * s, 1, p.cyl(3 * s, 10 * s, '#948c80'), '#3a342c', 1);
    p.rr(-11 * s, -23 * s, 11 * s, 4 * s, 1, '#b4ac9e', '#3a342c', 1); p.rr(-1 * s, -2 * s, 6 * s, 4 * s, 1, '#8a8276', '#3a342c', 1);
  }
  const tuft = (p, col, s) => { for (const [x, h, lean] of [[-3, 5, -2], [0, 7, 0], [3, 5, 2]]) p.line([[x * s * .5, 0], [(x + lean) * s * .6, -h * s]], col, 1.3 * s); };
  const flower = (p, col, s) => { p.line([[0, 0], [0, -4 * s]], '#2f4a24', 1); for (let i = 0; i < 5; i++) p.circ(Math.cos(i * TAU / 5) * 1.8 * s, -4 * s + Math.sin(i * TAU / 5) * 1.8 * s, 1.2 * s, col); p.circ(0, -4 * s, 1, '#ffe27a'); };
  const mushroom = (p, col, s) => { p.line([[0, 0], [0, -4 * s]], '#d8d0a8', 2 * s); p.ell(0, -5 * s, 4.5 * s, 2.8 * s, col, '#2a1a30', .8); p.circ(-1.5 * s, -6 * s, .9 * s, '#f0e0ff'); };

  /* big pieces for the wilds around the board, small ones for the ground itself */
  const BIG = {
    citadel: [[.42, (p, s, r) => pine(p, s, r.pick(['#2f5434', '#3a6238', '#26482e']))], [.4, (p, s, r) => oak(p, s, r.pick(['#4c7a34', '#62883a', '#8a7a30']))], [.1, (p, s) => rock(p, s, '#8d8880')], [.08, (p, s) => ruin(p, s)]],
    frost: [[.62, (p, s, r) => pine(p, s, r.pick(['#2f4e5c', '#3a5c66']), true)], [.26, (p, s) => rock(p, s, '#7f8ea4', '#f4faff')], [.12, (p, s) => { shadow(p, 10 * s); crystal(p, -4 * s, 0, 4 * s, 19 * s, -4, '#8ad0f4'); crystal(p, 4 * s, 1, 3 * s, 12 * s, 3, '#a8e0fc'); }]],
    mire: [[.34, (p, s) => dead(p, s, '#3a3426')], [.36, (p, s, r) => oak(p, s, r.pick(['#38582e', '#4a6428']))], [.16, (p, s) => { for (let i = 0; i < 6; i++) { p.line([[i * 3 * s - 8 * s, 1], [i * 3.4 * s - 9 * s, -(10 + i % 3 * 4) * s]], '#7a8a3a', 1.6); p.ell(i * 3.4 * s - 9 * s, -(10 + i % 3 * 4) * s, 1.5 * s, 3.4 * s, '#6a4424'); } }], [.14, (p, s) => { mushroom(p, '#8a5aa8', s * 2); p.c.translate(9 * s, 2); mushroom(p, '#a86a5a', s * 1.3); }]],
    ember: [[.36, (p, s) => dead(p, s, '#1e1412')], [.38, (p, s, r) => rock(p, s, r.pick(['#4a3430', '#5a3a30', '#362624']))], [.14, (p, s) => { shadow(p, 10 * s); crystal(p, 0, 0, 4 * s, 15 * s, 2, '#ff8a4a'); }], [.12, (p, s) => { rock(p, s, '#2e201e'); p.glow(0, -5 * s, 16 * s, '#ff5a1f', .55); p.line([[-5 * s, -3 * s], [-1 * s, -7 * s], [2 * s, -4 * s], [6 * s, -6 * s]], '#ff9a3a', 1.6); }]]
  };
  Art.scenery = (p, kind, rng) => { let q = rng.next(); for (const [w, draw] of BIG[kind]) if ((q -= w) <= 0) return draw(p, 1, rng); };
  const SMALL = {
    citadel: (p, r) => r.chance(.7) ? tuft(p, r.pick(['#7a9a4a', '#3c5a2c']), 1) : r.chance(.6) ? flower(p, r.pick(['#f4f0ff', '#ff9ab0', '#c8a8ff']), 1) : rock(p, .38, '#948e84'),
    frost: (p, r) => r.chance(.45) ? p.ell(0, 0, 7, 3, '#eef6ffcc') : r.chance(.6) ? rock(p, .4, '#8494aa', '#fff') : tuft(p, '#6a7a78', .8),
    mire: (p, r) => r.chance(.55) ? tuft(p, r.pick(['#7a9038', '#2c4026']), 1.1) : r.chance(.5) ? mushroom(p, r.pick(['#8a5aa8', '#a86a5a']), .9) : (p.ell(0, 0, 8, 3.6, '#22382e'), p.ell(-1, -.6, 4, 1.5, '#7ab84a88')),
    ember: (p, r) => r.chance(.5) ? rock(p, .36, '#3a2a28') : r.chance(.5) ? p.line([[-7, 0], [-2, -3], [1, 0], [7, -2]], '#1a0a08', 1.6) : p.circ(0, 0, 1.3, '#ff8a3a')
  };

  /* an irregular shore, ringed with stones and reeds */
  function pool(p, x, y, rx, ry, kind, k, rng) {
    const c = kind === 'ember' ? ['#ffb83a', '#e8501a', '#7a1808'] : kind === 'frost' ? ['#d8f4ff', '#7ab4e0', '#4a7aa8'] : kind === 'mire' ? ['#4a6a48', '#24403a', '#12241e'] : ['#6aa8b8', '#2f6a80', '#1c4458'];
    const wob = Array.from({ length: 13 }, () => .72 + rng.next() * .45);
    const shore = grow => wob.map((w, i) => [x + Math.cos(i * TAU / 13) * (rx * w + grow), y + Math.sin(i * TAU / 13) * (ry * w + grow * .7)]);
    p.poly(shore(5 * k), kind === 'ember' ? '#2a120c' : kind === 'frost' ? '#eef6ff' : '#4a4028');
    p.poly(shore(0), p.lg(x - rx, y - ry, x + rx, y + ry, c), shade(c[2], -.3), 1.2);
    if (kind === 'ember') { for (let i = 0; i < 5; i++) p.ell(x + (rng.next() - .5) * rx, y + (rng.next() - .5) * ry, (3 + rng.next() * 6) * k, (2 + rng.next() * 3) * k, '#3a140ccc'); p.glow(x, y, rx * 1.5, '#ff5a1f', .4); }
    else { p.line([[x - rx * .45, y - ry * .2], [x - rx * .1, y - ry * .32]], '#ffffff66', 1.5 * k); p.line([[x + rx * .1, y + ry * .25], [x + rx * .45, y + ry * .12]], '#ffffff44', 1.3 * k); }
    for (const [sx, sy] of shore(3 * k)) if (rng.chance(.45)) { if (kind === 'frost' || kind === 'ember' || rng.chance(.5)) p.ell(sx, sy, (2.5 + rng.next() * 3.5) * k, (2 + rng.next() * 2.5) * k, kind === 'ember' ? '#4a302a' : kind === 'frost' ? '#f6fbff' : '#8a8474', '#00000066', .8); else for (const d of [-2, 0, 2]) p.line([[sx + d * k, sy], [sx + d * 2 * k, sy - (6 + rng.next() * 6) * k]], '#7a9a42', 1.3 * k); }
  }

  R.paintBackground = function () {
    const bg = this.bg || (this.bg = document.createElement('canvas'));
    bg.width = this.cv.width; bg.height = this.cv.height;
    const c = bg.getContext('2d'), s = this.scale, k = s / Art.TILE, th = OMW.themeOf(MAP.id), kind = nameOf(th), rng = new OMW.Rng(OMW.hash('land' + MAP.id)), p = Pen(c);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.lineJoin = 'round';
    const W = this.W, H = this.H, BW = (this.portrait ? MAP.rows : MAP.cols) * s, BH = (this.portrait ? MAP.cols : MAP.rows) * s, ox = this.ox, oy = this.oy;
    const soft = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.slice(0, 7) + '00'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    const at = (x, y, sc, draw) => { c.save(); c.translate(x, y); c.scale(k * sc, k * sc); draw(); c.restore(); };

    /* mottled ground */
    c.fillStyle = shade(th.ground, -.12); c.fillRect(0, 0, W, H);
    for (let i = 0, n = Math.round(W * H / 2600); i < n; i++) soft(rng.next() * W, rng.next() * H, (18 + rng.next() * 46) * k, shade(th.ground, rng.next() * .3 - .17) + '88');
    for (let i = 0, n = Math.round(W * H / 240); i < n; i++) { c.fillStyle = shade(th.ground, rng.chance(.5) ? .22 : -.3); c.fillRect(rng.next() * W, rng.next() * H, (1 + rng.next() * 1.6) * k, (1 + rng.next() * 1.4) * k); }

    /* the clearing where towers can be built, a shade lighter than the wilds */
    c.save(); c.shadowColor = '#0007'; c.shadowBlur = 26 * k * this.dpr;
    p.rr(ox - 3 * k, oy - 3 * k, BW + 6 * k, BH + 6 * k, 18 * k, th.ground);
    c.restore();
    c.save(); c.beginPath(); c.rect(ox, oy, BW, BH); c.clip();
    for (let i = 0; i < 90; i++) soft(ox + rng.next() * BW, oy + rng.next() * BH, (16 + rng.next() * 34) * k, shade(th.ground, rng.next() * .26 - .12) + '77');
    for (let i = 0, n = Math.round(BW * BH / 330); i < n; i++) { c.fillStyle = shade(th.ground, rng.chance(.5) ? .2 : -.24); c.fillRect(ox + rng.next() * BW, oy + rng.next() * BH, 1.4 * k, (1 + rng.next() * 2.4) * k); }
    c.restore();
    p.rr(ox - 3 * k, oy - 3 * k, BW + 6 * k, BH + 6 * k, 18 * k, null, shade(th.ground, .3) + '88', 1.5 * k);

    /* building plots: clear beside the road, faint elsewhere */
    const near = (x, y) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (MAP.isPath(x + a, y + b)) return true; return false; };
    for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) {
      if (MAP.isPath(x, y)) continue;
      const px = this.sx(x, y), py = this.sy(x, y), close = near(x, y);
      p.rr(px - s * .4, py - s * .38, s * .8, s * .78, 12 * k, close ? '#00000016' : '#0000000a', close ? '#ffffff2a' : '#ffffff12', 1.2 * k);
      if (close) for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.ell(px + dx * s * .29, py + dy * s * .28 + k, 2.6 * k, 1.9 * k, shade(th.stone, -.2), '#00000055', .8);
    }

    /* the road: soft bank, worn dirt, ragged edges, pebbles */
    const way = MAP.line.map(([x, y]) => [this.sx(x, y), this.sy(x, y)]), stroke = (w, col) => { c.lineCap = 'round'; p.line(way, col, w); };
    stroke(s + 6 * k, '#00000030'); stroke(s - 1 * k, th.curb); stroke(s - 7 * k, shade(th.road, -.22)); stroke(s - 13 * k, th.road); stroke(s * .42, shade(th.road, .08));
    const along = step => { const out = []; for (let i = 1; i < way.length; i++) { const [ax, ay] = way[i - 1], [bx, by] = way[i], len = Math.hypot(bx - ax, by - ay); for (let d = 0; d < len; d += step) out.push([ax + (bx - ax) * d / len, ay + (by - ay) * d / len, -(by - ay) / len, (bx - ax) / len]); } return out; };
    for (const [x, y, nx, ny] of along(9 * k)) for (const side of [-1, 1]) {
      if (rng.chance(.45)) continue;
      const off = side * (s * .5 - (1.5 + rng.next() * 2.5) * k), along_ = Math.atan2(-nx, ny);
      p.ell(x + nx * off, y + ny * off, (2 + rng.next() * 5) * k, (1 + rng.next() * 1.8) * k, rng.chance(.4) ? th.curb : shade(th.ground, -.04), null, 0, along_);
    }
    for (const [x, y, nx, ny] of along(3.2 * k)) {
      const off = (rng.next() - .5) * s * .68, q = rng.next();
      if (q < .11) p.ell(x + nx * off, y + ny * off, (2 + rng.next() * 3) * k, (1.5 + rng.next() * 2) * k, shade(th.stone, rng.next() * .3 - .16), '#00000044', .8);
      else { c.fillStyle = shade(th.road, q < .55 ? -.25 : .2); c.fillRect(x + nx * off, y + ny * off, 1.5 * k, 1.5 * k); }
    }
    for (const [x, y, nx, ny] of along(19 * k)) if (rng.chance(.6)) { const side = rng.chance(.5) ? 1 : -1; at(x + nx * side * s * .52, y + ny * side * s * .52, 1, () => kind === 'frost' ? p.ell(0, 0, 6, 3, '#f4faffdd') : kind === 'ember' ? rock(p, .34, '#32221f') : tuft(p, shade(th.ground, rng.chance(.5) ? .25 : -.25), 1.1)); }

    /* small life on the clearing, kept to the edges of each plot */
    for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) if (!MAP.isPath(x, y)) for (let i = 0; i < 2; i++) if (rng.chance(.34)) {
      const dx = (rng.chance(.5) ? 1 : -1) * (.3 + rng.next() * .14), dy = (rng.next() - .5) * .8;
      at(this.sx(x, y) + dx * s, this.sy(x, y) + dy * s, 1, () => SMALL[kind](p, rng));
    }

    /* water, ice or lava out in the wilds */
    const outside = (x, y, m) => x < ox - m || x > ox + BW + m || y < oy - m || y > oy + BH + m;
    const roadEnd = y => Math.abs(y - way[0][1]) < s * .8 || Math.abs(y - way[way.length - 1][1]) < s * .8;
    if (ox > s * 1.1) for (const [x, f] of [[ox * .42, .3], [W - ox * .4, .78]]) pool(p, x, oy + BH * f, Math.min(ox * .36, s * 1.3), s * .55, kind, k, rng);
    else if (oy > s * 1.1) for (const [f, y] of [[.28, oy * .55], [.72, H - oy * .45]]) pool(p, ox + BW * f, y, s * 1.2, Math.min(oy * .3, s * .55), kind, k, rng);

    /* a forest (or its theme's equivalent) crowding the clearing, back rows first */
    const pick = () => { let q = rng.next(); for (const [w, draw] of BIG[kind]) if ((q -= w) <= 0) return draw; return BIG[kind][0][1]; };
    const step = 27 * k;
    for (let row = 0, y = step * .6; y < H + step; row++, y += step * .82) for (let x = (row % 2) * step / 2; x < W + step; x += step) {
      const qx = x + (rng.next() - .5) * step * .6, qy = y + (rng.next() - .5) * step * .5, sc = .72 + rng.next() * .42, draw = pick(), skip = rng.chance(.16);
      /* trees stand clear of the plots (their crowns rise about 40 units), the road ends and the pools */
      if (skip || !outside(qx, qy - 18 * k, 0) || !outside(qx, qy, 13 * k) || (roadEnd(qy - 10 * k) && qx > ox - s * 2 && qx < ox + BW + s * 2)) continue;
      if (ox > s * 1.1 && [[ox * .42, .3], [W - ox * .4, .78]].some(([px, f]) => Math.hypot((qx - px) / 2, qy - oy - BH * f - 8 * k) < s * .9)) continue;
      at(qx, qy, sc, () => draw(p, 1, rng));
    }

    /* light from the upper left, the theme's glow, darkness at the far edges */
    const l = c.createLinearGradient(0, 0, W, H); l.addColorStop(0, '#fff2d022'); l.addColorStop(.5, '#0000'); l.addColorStop(1, '#10083a44'); c.fillStyle = l; c.fillRect(0, 0, W, H);
    soft(W, H, Math.max(W, H) * .5, th.fog + '22');
    const g = c.createRadialGradient(W / 2, H / 2, s * 4, W / 2, H / 2, Math.max(W, H) * .72); g.addColorStop(0, '#0000'); g.addColorStop(1, 'rgba(4,3,10,.62)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  };

  /* drifting weather, a pure function of time so it costs no state */
  const AIR = {
    citadel: { n: 14, vx: 9, vy: 11, col: '#e8b85a', leaf: true }, frost: { n: 46, vx: 7, vy: 26, col: '#ffffff' },
    mire: { n: 20, vx: 3, vy: -4, col: '#c8ff6a', glow: true }, ember: { n: 30, vx: 8, vy: -24, col: '#ffa04a', glow: true }
  };
  /* light snowfall: far, middle and near flakes, each soft and faintly shaded so it reads on white ground; near ones slide faster under the finger */
  const LAYER = [{ n: 74, r: 1.15, fall: 17, drift: 5, slide: .55, a: .75 }, { n: 34, r: 1.9, fall: 27, drift: 9, slide: 1, a: .85 }, { n: 8, r: 3.3, fall: 44, drift: 16, slide: 1.5, a: .42 }];
  const flakes = [];
  function flake(i, px) {
    const f = flakes[i]; if (f && f.px === px) return f.v;
    const v = document.createElement('canvas'), q = (v.width = v.height = px * 2, v.getContext('2d')), soft = i === 2 ? .15 : .45;
    let g = q.createRadialGradient(px * 1.05, px * 1.12, 0, px * 1.05, px * 1.12, px * .88); g.addColorStop(0, 'rgba(70,105,150,.5)'); g.addColorStop(.6, 'rgba(70,105,150,.3)'); g.addColorStop(1, 'rgba(70,105,150,0)'); q.fillStyle = g; q.fillRect(0, 0, px * 2, px * 2);
    g = q.createRadialGradient(px, px, 0, px, px, px * .74); g.addColorStop(0, '#fff'); g.addColorStop(soft, '#fff'); g.addColorStop(1, 'rgba(240,248,255,0)'); q.fillStyle = g; q.fillRect(0, 0, px * 2, px * 2);
    flakes[i] = { px, v }; return v;
  }
  function snowfall(ox, oy, k, T, wrap) {
    const c = this.c, u = Math.max(.75, Math.min(1.6, k)) * (this.W / Math.max(1, c.canvas.clientWidth || this.W)), many = Math.min(1.4, Math.max(.7, this.W * this.H / (u * u) / 330000)), wind = T * 1 + Math.sin(T * .23) * 2.2;
    LAYER.forEach((l, j) => {
      const v = flake(j, Math.max(3, Math.ceil(l.r * u * 1.6))), n = Math.round(l.n * many), pad = 12 * u, W = this.W + pad * 2, H = this.H + pad * 2; c.globalAlpha = l.a;
      for (let i = 0; i < n; i++) {
        const h = (i * .6180339887 + j * .37) % 1, h2 = (i * .7548776662 + j * .21) % 1, s = .75 + h2 * .5, d = l.r * u * (1.3 + h * .7) * 2;
        c.drawImage(v, wrap(h * W + ox * l.slide + (wind * l.drift * s + Math.sin(T * (.5 + h) + i * 1.9) * 9) * u, W) - pad - d / 2, wrap(h2 * H + oy * l.slide + T * l.fall * s * u, H) - pad - d / 2, d, d);
      }
    }); c.globalAlpha = 1;
  }
  const drawImpacts = R.drawImpacts;
  R.drawImpacts = function (X, Y) {
    drawImpacts.call(this, X, Y);
    const c = this.c, k = this.scale / Art.TILE, a = AIR[nameOf(OMW.themeOf(MAP.id))], T = this.time;
    const wrap = (v, m) => ((v % m) + m) % m;
    if (MAP.id === 'garden') return Art.gardenAir(this, X(0, 0), Y(0, 0), T);
    if (MAP.id === 'harbour') return Art.harbourAir(this, X(0, 0), Y(0, 0), T);
    if (MAP.id === 'sky') return Art.cloudAir(this, X(0, 0), Y(0, 0), T);
    if (MAP.id === 'winter') Art.auroraAir(this, X(0, 0), Y(0, 0), T);
    if (OMW.snowy()) return snowfall.call(this, X(0, 0), Y(0, 0), k, T, wrap);
    if (MAP.id === 'temple') return Art.jungleAir(this, X(0, 0), Y(0, 0), T);
    if (MAP.id === 'monsoon') return Art.stormAir(this, X(0, 0), Y(0, 0), T);
    if (MAP.id === 'lagoon') return Art.seaAir(this, X(0, 0), Y(0, 0), T);
    if (MAP.id === 'blossom') return Art.petalAir(this, X(0, 0), Y(0, 0), T);
    if (MAP.id === 'ruins') return Art.ruinAir(this, X(0, 0), Y(0, 0), T);
    if (MAP.id === 'autumn') return Art.autumnAir(this, X(0, 0), Y(0, 0), T);
    if (MAP.id === 'desert') return Art.sandAir(this, X(0, 0), Y(0, 0), T);
    for (let i = 0; i < a.n; i++) {
      const h = i * 0.6180339887 % 1, h2 = i * 0.7548776662 % 1, speed = .6 + h2 * .8;
      const x = wrap(h * this.W + T * a.vx * speed * k + Math.sin(T * .9 + i) * 14 * k, this.W), y = wrap(h2 * this.H + T * a.vy * speed * k, this.H);
      const size = (.9 + (i % 3) * .55) * k, blink = a.glow ? .45 + .55 * Math.abs(Math.sin(T * 1.7 + i * 2)) : .75;
      if (a.glow) this.blob(a.col, x, y, size * 4, blink * .6);
      if (a.leaf) { c.globalAlpha = .95; Art.leaf(c, x, y, size * 2.3, i, T * speed * 1.6); c.globalAlpha = 1; continue; }
      c.globalAlpha = blink; c.fillStyle = a.col; c.beginPath();
      c.arc(x, y, size, 0, TAU);
      c.fill(); c.globalAlpha = 1;
    }
  };
})();
