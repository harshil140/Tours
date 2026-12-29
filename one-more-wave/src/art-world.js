'use strict';
/* === artpack: world === themed battlefields, road, portal, gate, braziers, sprite framing. */
(function(){
'use strict';
const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2, { Pen, shade, outlined, flame, orb, crystal, MAP, TOWERS } = OMW;
const R = OMW.Renderer.prototype;

const THEMES = {
  citadel: { wall: '#2d2a3a', ground: '#3b3850', gap: '#15131d', road: '#b49670', stone: '#c6aa82', curb: '#6e5a48', fire: '#ff8a2a', accent: '#d9a85c', fog: '#ff8a3a' },
  frost: { wall: '#2b3448', ground: '#3d4a64', gap: '#141a28', road: '#a9aeb8', stone: '#c3c8d2', curb: '#e8f2ff', fire: '#5ac8ff', accent: '#9fd8ff', fog: '#8fc8ff' },
  mire: { wall: '#26322c', ground: '#34443a', gap: '#101a14', road: '#9a8a62', stone: '#aa9a70', curb: '#4e5a34', fire: '#8ee04a', accent: '#a8c860', fog: '#6ac83a' },
  ember: { wall: '#382626', ground: '#44343a', gap: '#1a0e0e', road: '#a88270', stone: '#bc9480', curb: '#5a2c22', fire: '#ff5a1f', accent: '#ff8a4a', fog: '#ff4a1a' }
};
const BY_MAP = { citadel: 'citadel', gorge: 'frost', temple: 'citadel', blossom: 'citadel', lagoon: 'citadel', monsoon: 'citadel', desert: 'citadel', autumn: 'citadel', ruins: 'citadel', winter: 'frost', sky: 'citadel', harbour: 'citadel', garden: 'citadel' };
OMW.THEMES = THEMES;
OMW.themeOf = id => THEMES[BY_MAP[id] || 'citadel'];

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
    orb(q, 0, -35, 5.6, '#d8d0e8', '#c08aff');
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
  c.drawImage(gate, fit(this.sx(MAP.door - .05, z), 33, this.W - 33 * k) - 48 * k, fit(this.sy(MAP.door - .05, z), 52, this.H - 27 * k) - 56 * k, 96 * k, 103 * k);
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
  const aims = ['mirror', 'ballista', 'dragonbow', 'winterbow', 'stormlance', 'serpentbow', 'mortar', 'goldcannon', 'frostmortar', 'volcano', 'plaguemortar', 'parasite', 'frozeninfection'].includes(type);
  const bucket = aims ? ((Math.round(angle / TAU * 16) % 16) + 16) % 16 : 0;
  const frame = Math.floor((time * .7 % 1) * 6);
  const img = this.budget(type + ':' + Math.min(4, tier), type + ':' + Math.min(4, tier) + ':' + bucket + ':' + frame, 84, 100, 42, 68, g => Art.drawTower(g, type, bucket / 16 * TAU, frame / 6, tier));
  const kick = anim > 0 ? anim / .18 : 0, sx = 1 + kick * .11, sy = 1 - kick * .09;
  const px = this.sx(t.x, t.y), py = this.sy(t.x, t.y);
  c.drawImage(img, px - 42 * k * sx, py + 18 * k - 86 * k * sy, 84 * k * sx, 100 * k * sy);
};

/* what makes one man differ from the next, 0 to 1: the same before, during and after a wave */
const own = (t, i) => (Math.abs(t.id || 0) * .381966 + i * .618034) % 1;
/* every soldier on the field, back to front; between waves they stand at their posts */
R.squads = function (sim, run) {
  const out = this.troops = [];
  if (sim.active && this._posts) this._posts.clear();
  for (const t of sim.active ? run.towers.concat(sim.camps) : run.towers) {
    if (OMW.TOWERS[t.type].kind !== 'guard') continue;
    const gold = t.type === 'royalguard' || !!t.gold;
    if (sim.active) { sim.rt(t).squad.forEach((m, i) => { m._own = own(t, i); }); for (const m of sim.rt(t).squad) if (!m.dead && !(m.wait > 0)) out.push(Object.assign({ gold, src: m, t }, m)); continue; }
    const d = sim.rally(t), n = sim.stats4(t).ex.guards;
    const walk = this._posts || (this._posts = new Map()), dt = Math.min(.05, this.squadDt || 0);
    for (let i = 0; i < n; i++) {
      const key = run.seed + ':' + t.id + ':' + i, goal = sim.post(d, i, {});
      let m = walk.get(key); if (!m) walk.set(key, m = { x: goal.x, y: goal.y, face: 1, _own: own(t, i) });
      MAP.stride(m, goal, 2.1 * dt, run.towers);
      out.push({ x: m.x, y: m.y, face: m.face, moving: m.moving, gold, hp: 1, id: i, t, src: m });
    }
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
  if (!this.sprites.has(key) && this._made >= (this.roams && this.roams() ? 1 : 3) && last.has(base)) return last.get(base);
  const img = this.sprite(key, w, h, ax, ay, paint); last.set(base, img); return img;
};
const baseDraw = R.draw;
/* the barracks whose soldier stands under a css pixel */
R.troopAt = function (px, py) {
  const k = this.scale / Art.TILE; let hit = null, bd = Math.max(20, this.scale * .45);
  for (const m of this.troops || []) { const d = Math.hypot(px - this.sx(m.x, m.y) - this.pan.x, py - this.sy(m.x, m.y) - this.pan.y + 8 * k); if (d < bd && m.t && !m.t.camp) { bd = d; hit = m.t; } }
  this.troopNear = bd; return hit;
};
R.draw = function (view, dt) { this._made = 0; this.squadDt = dt; if (this._scaleSeen !== this.scale) { this._scaleSeen = this.scale; this._last = new Map(); } return baseDraw.apply(this, arguments); };
/* framed sprite cache: more frames now, so allow more entries */
R.sprite = function (key, w, h, ax, ay, paint) {
  let img = this.sprites.get(key);
  if (img) { this.sprites.delete(key); this.sprites.set(key, img); } /* the longest unused goes first */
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
