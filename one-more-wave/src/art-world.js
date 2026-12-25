'use strict';
/* === artpack: world === themed battlefields, road, portal, gate, braziers, sprite framing. */
(function(){
'use strict';
const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2, { Pen, shade, outlined, flame, skull, crystal, MAP, TOWERS } = OMW;
const R = OMW.Renderer.prototype;

const THEMES = {
  citadel: { wall: '#2d2a3a', ground: '#3b3850', gap: '#15131d', road: '#b49670', stone: '#c6aa82', curb: '#6e5a48', fire: '#ff8a2a', accent: '#d9a85c', fog: '#ff8a3a' },
  frost: { wall: '#2b3448', ground: '#3d4a64', gap: '#141a28', road: '#a9aeb8', stone: '#c3c8d2', curb: '#e8f2ff', fire: '#5ac8ff', accent: '#9fd8ff', fog: '#8fc8ff' },
  mire: { wall: '#26322c', ground: '#34443a', gap: '#101a14', road: '#9a8a62', stone: '#aa9a70', curb: '#4e5a34', fire: '#8ee04a', accent: '#a8c860', fog: '#6ac83a' },
  ember: { wall: '#382626', ground: '#44343a', gap: '#1a0e0e', road: '#a88270', stone: '#bc9480', curb: '#5a2c22', fire: '#ff5a1f', accent: '#ff8a4a', fog: '#ff4a1a' }
};
const BY_MAP = { citadel: 'citadel', march: 'citadel', gorge: 'frost', crossroads: 'frost', serpent: 'mire', teeth: 'ember', breach: 'ember' };
OMW.THEMES = THEMES;
OMW.themeOf = id => THEMES[BY_MAP[id] || 'citadel'];

/* low scenery, used on the ramparts and on a few empty stones */
function prop(p, kind, th, rng) {
  const t = th === THEMES.frost ? 'frost' : th === THEMES.mire ? 'mire' : th === THEMES.ember ? 'ember' : 'citadel';
  if (kind === 0) for (const [x, y, r] of [[-4, 2, 4], [3, 3, 3], [1, -1, 2.6]]) { p.ell(x + 1, y + 2, r, r * .5, '#0006'); p.ball(x, y, r, shade(th.ground, .18)); if (t === 'frost') p.ell(x, y - r * .55, r * .8, r * .34, '#e8f4ff'); }
  else if (t === 'frost') { crystal(p, -3, 5, 3, 12, -3, '#6ab4e0'); crystal(p, 3, 6, 2.6, 8, 2, '#8ac8ec'); }
  else if (t === 'mire') { if (kind === 1) for (const [x, y, r] of [[-4, 1, 4], [3, 4, 3]]) { p.line([[x, y], [x, y + 4]], '#d8d0a8', 1.8); p.ell(x, y, r, r * .62, '#8a5aa8'); p.circ(x - 1, y - 1, .8, '#f0e0ff'); }
    else { p.ell(0, 3, 11, 5, '#1e3a1a'); p.ell(0, 3, 8, 3.4, '#4a8a24'); p.circ(-3, 2, 1.4, '#a8e85a'); p.circ(3, 4, .9, '#a8e85a'); } }
  else if (t === 'ember') { if (kind === 1) { p.line([[-8, 4], [-2, 0], [2, 3], [8, -2]], '#1a0806', 3); p.line([[-8, 4], [-2, 0], [2, 3], [8, -2]], '#ff7a2a', 1.2); p.glow(0, 1, 11, '#ff5a1f', .5); } else { p.line([[-6, 5], [1, -6]], '#2a1a18', 3); p.line([[-1, -1], [6, -4]], '#2a1a18', 2); p.circ(1, -6, 1.2, '#ff9a3a'); } }
  else if (kind === 1) { skull(p, 0, 0, 3.6, '#b8b0a0', '#3a2a2a'); p.line([[-8, 5], [-1, 3]], '#b8b0a0', 1.6); p.line([[4, 4], [9, 7]], '#b8b0a0', 1.6); }
  else { p.line([[0, 7], [2, -9]], '#5a3a22', 1.8); p.poly([[2, -9], [11, -7], [8, -4], [10, -1], [1, -2]], '#8a2430'); p.ell(0, 7, 5, 2, '#0006'); }
}

/* ---------- static battlefield ---------- */
R.paintBackground = function () {
  const bg = this.bg || (this.bg = document.createElement('canvas'));
  bg.width = this.cv.width; bg.height = this.cv.height;
  const c = bg.getContext('2d'), s = this.scale, k = s / Art.TILE, th = OMW.themeOf(MAP.id), rng = new OMW.Rng(OMW.hash('bg' + MAP.id)), p = Pen(c);
  c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.lineJoin = 'round';
  const BW = (this.portrait ? MAP.rows : MAP.cols) * s, BH = (this.portrait ? MAP.cols : MAP.rows) * s, ox = this.ox, oy = this.oy;
  /* rampart blocks around the courtyard */
  c.fillStyle = shade(th.wall, -.55); c.fillRect(0, 0, this.W, this.H);
  const bw = 36 * k, bh = 17 * k;
  for (let row = 0, y = 0; y < this.H; row++, y += bh) for (let x = -(row % 2) * bw / 2; x < this.W; x += bw) {
    const tone = shade(th.wall, rng.next() * .14 - .08);
    p.rr(x + 1, y + 1, bw - 2, bh - 2, 2.5 * k, p.lg(0, y, 0, y + bh, [shade(tone, .06), shade(tone, -.28)]));
    c.fillStyle = '#ffffff18'; c.fillRect(x + 3, y + 1.5, bw - 6, 1.2);
  }
  /* crenellated parapet with a drop shadow into the yard */
  const m = 7 * k;
  c.save(); c.shadowColor = '#000d'; c.shadowBlur = 22; p.rr(ox - m, oy - m, BW + m * 2, BH + m * 2, 5 * k, th.gap); c.restore();
  p.rr(ox - m, oy - m, BW + m * 2, BH + m * 2, 5 * k, null, shade(th.wall, .3), 3 * k);
  p.rr(ox - m + 3 * k, oy - m + 3 * k, BW + m * 2 - 6 * k, BH + m * 2 - 6 * k, 4 * k, null, th.accent + '66', 1);
  for (let x = ox - m; x < ox + BW; x += 22 * k) for (const y of [oy - m - 6 * k, oy + BH + m - 2 * k]) { p.rr(x, y + 2 * k, 13 * k, 8 * k, 1.5 * k, '#0008'); p.rr(x, y, 13 * k, 8 * k, 1.5 * k, p.lg(0, y, 0, y + 8 * k, [shade(th.wall, .34), shade(th.wall, -.12)])); }

  /* buildable flagstones: quiet, low contrast */
  for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) {
    if (MAP.isPath(x, y)) continue;
    const u = this.sx(x, y) - s / 2 + 1.6 * k, v = this.sy(x, y) - s / 2 + 1.6 * k, w = s - 3.2 * k, tone = shade(th.ground, rng.next() * .1 - .05);
    p.rr(u, v + 2 * k, w, w, 5 * k, '#00000070');
    p.rr(u, v, w, w - 2 * k, 5 * k, p.lg(u, v, u + w, v + w, [shade(tone, .1), tone, shade(tone, -.2)]));
    p.line([[u + 5 * k, v + 1.2 * k], [u + w - 5 * k, v + 1.2 * k]], '#ffffff22', 1.2);
    p.rr(u + 4 * k, v + 4 * k, w - 8 * k, w - 10 * k, 3 * k, null, '#00000026', 1);
    for (let i = 0; i < 7; i++) { c.fillStyle = rng.chance(.5) ? '#ffffff14' : '#00000030'; c.fillRect(u + 4 * k + rng.next() * (w - 9 * k), v + 4 * k + rng.next() * (w - 12 * k), (1 + rng.next() * 2.4) * k, 1.2 * k); }
    if (rng.chance(.14)) p.line([[u + 8 * k, v + rng.next() * 12 * k], [u + (12 + rng.next() * 12) * k, v + 18 * k], [u + (8 + rng.next() * 22) * k, v + 30 * k]], '#0000004d', 1);
    if (rng.chance(.16)) for (let i = 0; i < 9; i++) p.circ(u + (5 + rng.next() * 12) * k, v + w - (6 + rng.next() * 7) * k, (.8 + rng.next() * 1.8) * k, th === THEMES.frost ? '#eef6ffaa' : th === THEMES.ember ? '#14080699' : '#5a7a3a88');
  }

  /* worn cobbled road, sunk below the flagstones */
  const way = MAP.way.map(([x, y]) => [this.sx(x, y), this.sy(x, y)]);
  c.save(); c.beginPath(); c.rect(ox - 2, oy - 2, BW + 4, BH + 4); c.clip(); c.lineCap = 'square'; c.lineJoin = 'round';
  const road = (w, col) => p.line(way, col, w);
  road(s + 3 * k, '#07050a'); road(s - 1 * k, th.curb); road(s - 6 * k, shade(th.road, -.42)); road(s - 9 * k, shade(th.road, -.12)); road(s - 17 * k, th.road);
  for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) {
    if (!MAP.isPath(x, y)) continue;
    const px = this.sx(x, y), py = this.sy(x, y);
    for (let gy = -1; gy <= 1; gy++) for (let gx = -1; gx <= 1; gx++) {
      if (rng.chance(.18)) continue;
      const w = (8 + rng.next() * 4) * k, h = (6.5 + rng.next() * 3) * k, qx = px + (gx * 11 + rng.next() * 4 - 2) * k - w / 2, qy = py + (gy * 11 + rng.next() * 4 - 2) * k - h / 2, tone = shade(th.stone, rng.next() * .18 - .14);
      p.rr(qx, qy + 1.3 * k, w, h, 3 * k, '#00000055'); p.rr(qx, qy, w, h, 3 * k, tone); c.fillStyle = '#ffffff30'; c.fillRect(qx + 2 * k, qy + .6 * k, w - 4 * k, k);
    }
    for (let i = 0; i < 5; i++) p.circ(px + (rng.next() * 34 - 17) * k, py + (rng.next() * 34 - 17) * k, (.6 + rng.next()) * k, '#00000040');
  }
  c.restore();

  /* a little scenery on empty stones far from the road, and on the ramparts */
  const near = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => MAP.isPath(x + d[0], y + d[1]));
  const put = (x, y, sc) => { c.save(); c.translate(x, y); c.scale(k * sc, k * sc); prop(p, rng.int(3), th, rng); c.restore(); };
  for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) if (!MAP.isPath(x, y) && !near(x, y) && rng.chance(.3)) put(this.sx(x, y) + 11 * k, this.sy(x, y) + 9 * k, .8);
  if (ox > s * .7) for (let i = 0; i < 9; i++) put(i % 2 ? ox - s * (.45 + rng.next() * .8) : ox + BW + s * (.45 + rng.next() * .8), oy + rng.next() * BH, 1.1);
  if (oy > s * .7) for (let i = 0; i < 9; i++) put(ox + rng.next() * BW, i % 2 ? oy - s * .55 : oy + BH + s * .55, 1.1);

  /* moonlight from the upper left, darkness at the edges */
  const l = c.createLinearGradient(0, 0, this.W, this.H); l.addColorStop(0, '#9ab0ff1c'); l.addColorStop(.5, '#0000'); l.addColorStop(1, '#00000040'); c.fillStyle = l; c.fillRect(0, 0, this.W, this.H);
  const g = c.createRadialGradient(this.W / 2, this.H / 2, s * 3, this.W / 2, this.H / 2, Math.max(this.W, this.H) * .7); g.addColorStop(0, '#0000'); g.addColorStop(1, 'rgba(0,0,0,.66)'); c.fillStyle = g; c.fillRect(0, 0, this.W, this.H);
};

/* ---------- landmarks ---------- */
function drawRift(c, T) {
  const p = Pen(c);
  p.glow(0, -4, 48, '#8a3cff', .75);
  outlined(c, [-30, -48, 60, 76], g => { const q = Pen(g);
    g.beginPath(); g.moveTo(-19, 20); g.lineTo(-19, -14); g.bezierCurveTo(-19, -44, 19, -44, 19, -14); g.lineTo(19, 20); g.fillStyle = q.cyl(-19, 19, '#575070'); g.fill();
    for (const [x, y] of [[-19, 4], [-19, -10], [-13, -29], [0, -36], [13, -29], [19, -10], [19, 4]]) q.rr(x - 5, y - 4, 10, 8, 2, q.cyl(x - 5, x + 5, '#7a7294'));
    g.beginPath(); g.moveTo(-12, 20); g.lineTo(-12, -13); g.bezierCurveTo(-12, -31, 12, -31, 12, -13); g.lineTo(12, 20); g.fillStyle = '#12051f'; g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(0, -5, 16 - i * 3, 24 - i * 4.6, T * TAU * (1 + i % 2) + i, 0, 4.3); q.st(['#5a1eb8', '#8a3cff', '#b57dff', '#e0c4ff', '#ffffff'][i], 3.4 - i * .4); }
    g.restore();
    for (const s of [-1, 1]) { q.poly([[s * 16, -28], [s * 27, -46], [s * 9, -35]], q.cyl(-27, 27, '#c8c0d8')); }
    skull(q, 0, -35, 5.6, '#d8d0e8', '#c08aff');
    q.rr(-22, 17, 44, 7, 2, q.cyl(-22, 22, '#3a3450'));
  }, { width: 1.6, rimAlpha: .4, rim: '#d8c0ff' });
  for (let i = 0; i < 6; i++) { const q = (T + i / 6) % 1; p.circ(14 + q * 20, -6 + Math.sin(i * 9 + q * 5) * 14 * (1 - q * .5), 2 * (1 - q), '#c99bff'); }
}
function drawGate(c, hp, T) {
  const p = Pen(c), state = hp > .66 ? 0 : hp > .33 ? 1 : 2;
  p.glow(0, 4, 48, state === 2 ? '#ff3a2a' : '#ffb45a', state === 2 ? .7 : .35);
  p.ell(2, 22, 30, 7, '#0009');
  outlined(c, [-34, -54, 68, 82], g => { const q = Pen(g);
    q.rr(-14, -22, 28, 43, 2, q.cyl(-14, 14, '#7c748e'));
    for (let x = -13; x < 10; x += 9) q.rr(x, -28, 7, 8, 1, q.cyl(x, x + 7, '#9a92aa'));
    g.beginPath(); g.moveTo(-11, 21); g.lineTo(-11, -1); g.arc(0, -1, 11, Math.PI, 0); g.lineTo(11, 21); g.fillStyle = '#1c100a'; g.fill(); q.st('#c99a4e', 2);
    for (let x = -10; x <= 6; x += 5.2) if (!(state === 2 && x > -2 && x < 6)) q.rr(x, -8, 4.4, 29, 1, q.cyl(x, x + 4.4, '#8a5a30'));
    for (const y of [1, 12]) q.rr(-11, y, 22, 2.8, 1, '#c99a4e');
    for (const s of [-1, 1]) { const x = s * 19, broken = state === 2 && s < 0, top = broken ? -14 : -30;
      q.rr(x - 9, top, 18, 22 - top, 3, q.cyl(x - 9, x + 9, '#9a92aa'));
      for (const y of [-6, 8]) q.line([[x - 9, y], [x + 9, y]], '#0000003a', 1.1);
      if (broken) q.poly([[x - 9, top + 1], [x - 7, top - 7], [x - 2, top - 1], [x + 3, top - 9], [x + 9, top + 1]], '#8a829a');
      else { q.rr(x - 11, top - 2, 22, 6, 2, q.cyl(x - 11, x + 11, '#aaa2ba')); q.poly([[x - 11, top - 1], [x, top - 20], [x + 11, top - 1]], q.cyl(x - 11, x + 11, '#b0343e')); q.circ(x, top - 21, 2.2, '#ffd86b'); }
      q.rr(x - 2.5, top + 8, 5, 8, 2.5, '#ffd07a'); }
    q.poly([[-7, -22], [7, -22], [7, -9], [0, -14], [-7, -9]], '#b3202e', '#ffcf7a', 1); q.poly([[0, -21], [2.6, -18], [0, -15], [-2.6, -18]], '#ffd86b');
    if (state > 0) { q.line([[20, -20], [15, -10], [22, -3], [16, 8]], '#1a0c10', 2.2); q.line([[-22, -4], [-17, 4], [-23, 12]], '#1a0c10', 1.8); q.line([[-7, -18], [-3, -12], [-8, -4]], '#1a0c10', 1.8); }
  }, { width: 1.6 });
  if (state === 2) { flame(p, -19, -15, 8, 20, ['#e8381a', '#ff9a1f', '#ffe9a0'], T % 1); flame(p, 10, 22, 6, 13, ['#e8381a', '#ffb13b'], (T + .4) % 1); }
}
R.paintGate = function () {};
R.drawPortal = function (T) {
  const c = this.c, k = this.scale / Art.TILE, a = MAP.way[0][1], z = MAP.way[MAP.way.length - 1][1];
  /* both landmarks stay upright in portrait, and come from the sprite cache */
  const fit = (v, lo, hi) => Math.max(lo * k, Math.min(hi, v));
  const rf = Math.floor((T / 2.4 % 1) * 24), hp = this.hpFrac === undefined ? 1 : this.hpFrac;
  const st = hp > .66 ? 0 : hp > .33 ? 1 : 2, gf = Math.floor((T % 1) * 8);
  const rift = this.budget('rift', 'rift:' + rf, 112, 120, 56, 62, g => drawRift(g, rf / 24));
  const gate = this.budget('gate' + st, 'gate' + st + ':' + gf, 112, 120, 56, 66, g => drawGate(g, [1, .5, .2][st], gf / 8));
  c.drawImage(rift, fit(this.sx(0, a), 29, this.W - 29 * k) - 46 * k, fit(this.sy(0, a), 46, this.H - 25 * k) - 49 * k, 92 * k, 98 * k);
  c.drawImage(gate, fit(this.sx(MAP.cols - .55, z), 33, this.W - 33 * k) - 48 * k, fit(this.sy(MAP.cols - .55, z), 52, this.H - 27 * k) - 56 * k, 96 * k, 103 * k);
};

/* ---------- braziers ---------- */
Art.brazier = function (c, x, y, flicker) {
  const p = Pen(c), th = OMW.themeOf(MAP.id), col = th.fire, t = (Math.asin(Math.max(-1, Math.min(1, flicker))) / TAU + 1) % 1;
  c.save(); c.translate(x, y);
  p.glow(0, -6, 56, col, .36 + flicker * .05);
  p.ell(0, 17, 12, 4, '#0009');
  p.line([[-7, 3], [-10, 17]], '#3a2c22', 2.6); p.line([[7, 3], [10, 17]], '#3a2c22', 2.6);
  flame(p, 0, 0, 8.5, 21, [col, shade(col, .35), shade(col, .75)], t);
  p.poly([[-12, -2], [12, -2], [8, 9], [-8, 9]], p.cyl(-12, 12, '#8a6438'), '#14090a', 1.2); p.rr(-13.5, -4, 27, 4.5, 2, p.cyl(-13, 13, '#d9a85c'), '#14090a', 1);
  c.restore();
};

/* ---------- towers on the board: taller sprites for the new silhouettes ---------- */
R.drawTowerAt = function (t, type, angle, anim, time, tier) {
  const c = this.c, k = this.scale / Art.TILE;
  const aims = ['mirror', 'ballista', 'mortar', 'goldcannon', 'parasite', 'frozeninfection'].includes(type);
  const bucket = aims ? ((Math.round(angle / TAU * 16) % 16) + 16) % 16 : 0;
  const frame = Math.floor((time * .7 % 1) * 6);
  const img = this.budget(type + ':' + Math.min(4, tier), type + ':' + Math.min(4, tier) + ':' + bucket + ':' + frame, 84, 100, 42, 68, g => Art.drawTower(g, type, bucket / 16 * TAU, frame / 6, tier));
  const kick = anim > 0 ? anim / .18 : 0, sx = 1 + kick * .11, sy = 1 - kick * .09;
  const px = this.sx(t.x, t.y), py = this.sy(t.x, t.y);
  c.drawImage(img, px - 42 * k * sx, py + 18 * k - 86 * k * sy, 84 * k * sx, 100 * k * sy);
};

/* every soldier on the field, back to front; between waves they stand at their posts */
R.squads = function (sim, run) {
  const out = [];
  for (const t of run.towers) {
    if (OMW.TOWERS[t.type].kind !== 'guard') continue;
    const gold = t.type === 'royalguard';
    if (sim.active) { for (const m of sim.rt(t).squad) if (!m.dead && !(m.wait > 0)) out.push(Object.assign({ gold }, m)); continue; }
    const d = sim.rally(t), n = sim.stats4(t).ex.guards;
    for (let i = 0; i < n; i++) out.push(sim.post(d, i, { gold, hp: 1, face: 1, id: i }));
  }
  return out.sort((a, b) => this.sy(a.x, a.y) - this.sy(b.x, b.y));
};
R.drawSoldier = function (m, X, Y, T) {
  const c = this.c, k = this.scale / Art.TILE, px = X(m.x, m.y), py = Y(m.x, m.y) + 6 * k;
  const pose = m.swing > 0 ? (m.swing > .11 ? 'a' : 'b') : m.moving ? (Math.floor(T * 9 + px) & 1 ? 'w' : 'i') : 'i';
  const key = 'sol:' + (m.gold ? 1 : 0) + pose;
  const img = this.sprite(key, 48, 48, 24, 38.4, g => { g.scale(1.2, 1.2); Art.drawSoldier(g, m.gold, pose); });
  c.save(); c.translate(px, py); c.scale(m.face, 1); c.drawImage(img, -24 * k, -38.4 * k, 48 * k, 48 * k); c.restore();
  if (m.hp < .999) {
    const w = 15 * k;
    c.fillStyle = '#000c'; c.fillRect(px - w / 2 - 1, py - 30 * k - 1, w + 2, 2.6 * k + 2);
    c.fillStyle = m.hp < .4 ? '#ffb04a' : '#6ab8ff'; c.fillRect(px - w / 2, py - 30 * k, w * Math.max(0, m.hp), 2.6 * k);
  }
};

/* walking, mirrored enemies */
R.drawUnit = function (e, px, py, T) {
  const c = this.c, k = this.scale / Art.TILE;
  if (e._lx !== undefined && Math.abs(px - e._lx) > .15) e._face = px < e._lx ? -1 : 1;
  e._lx = px;
  const face = e._face || 1, still = e.frozen > 0 || e.holdT > 0, stride = this.stride && this.stride(e);
  const rate = { runner: 3, swarm: 3.4, tank: 1.2, colossus: .8, brood: 1.3, shade: .7, devourer: .7 }[e.type] || 1.9;
  /* walkers step with the ground they cover; fliers and floaters keep beating in place */
  const frame = e.frozen > 0 || (still && stride) ? 1 : Math.floor((((stride ? e.d * stride : (this.simT === undefined ? T : this.simT) * rate) + e.id * .37) % 1) * 8);
  const rage = e.boss && e.hp < e.maxHp * .4;
  const w = e.boss ? 124 : 64, h = e.boss ? 116 : 74, ax = w / 2, ay = e.boss ? 88 : 54;
  const img = this.budget('u:' + e.type + (rage ? 'r' : ''), 'u:' + e.type + ':' + frame + (rage ? 'r' : ''), w, h, ax, ay, g => Art.drawEnemy(g, e.type, frame / 8, { rage }));
  /* small fast units spread across the lane so a horde reads as many, not one mass */
  if (e.type === 'swarm' || e.type === 'runner' || e.type === 'shard') py += ((e.id % 3) - 1) * 6.5 * k;
  const u = Art.unitScale(e.type);
  c.save(); c.translate(px, py + 6 * k); c.scale(face * u, u); c.drawImage(img, -ax * k, -(ay + 8) * k, w * k, h * k); c.restore();
};
/* if this frame already painted enough new art, reuse the last pose and paint later */
R.budget = function (base, key, w, h, ax, ay, paint) {
  const last = this._last || (this._last = new Map());
  if (!this.sprites.has(key) && this._made >= 3 && last.has(base)) return last.get(base);
  const img = this.sprite(key, w, h, ax, ay, paint); last.set(base, img); return img;
};
const baseDraw = R.draw;
R.draw = function () { this._made = 0; if (this._scaleSeen !== this.scale) { this._scaleSeen = this.scale; this._last = new Map(); } return baseDraw.apply(this, arguments); };
/* framed sprite cache: more frames now, so allow more entries */
R.sprite = function (key, w, h, ax, ay, paint) {
  let img = this.sprites.get(key);
  if (!img) {
    if (this.sprites.size >= 900) this.sprites.delete(this.sprites.keys().next().value);
    this._made = (this._made || 0) + 1;
    const k = this.scale / Art.TILE * this.dpr;
    img = document.createElement('canvas'); img.width = Math.ceil(w * k); img.height = Math.ceil(h * k);
    const g = img.getContext('2d'); g.scale(k, k); g.translate(ax, ay); paint(g); this.sprites.set(key, img);
  }
  return img;
};
})();
