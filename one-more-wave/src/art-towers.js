'use strict';
/* === artpack: towers === Replaces OMW.Art.drawTower. Drawing only: no rules, balance or save data. */
(function(){
'use strict';
const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2;

/* ---------- shared painting helpers ---------- */
const shade = (hex, f) => { const n = parseInt(hex.slice(1, 7), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  const m = v => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)); return '#' + [m(r), m(g), m(b)].map(v => v.toString(16).padStart(2, '0')).join(''); };
function pen(c) {
  const p = {
    c,
    poly(pts, fill, stroke, w) { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) p.st(stroke, w); },
    line(pts, col, w) { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); p.st(col, w); },
    st(col, w) { c.strokeStyle = col; c.lineWidth = w || 1; c.stroke(); },
    ell(x, y, rx, ry, fill, stroke, w, rot) { c.beginPath(); c.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), rot || 0, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) p.st(stroke, w); },
    circ(x, y, r, fill, stroke, w) { p.ell(x, y, r, r, fill, stroke, w); },
    rr(x, y, w, h, r, fill, stroke, sw) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) p.st(stroke, sw); },
    curve(a, ctl, b, col, w) { c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(ctl[0], ctl[1], b[0], b[1]); p.st(col, w); },
    lg(x0, y0, x1, y1, cols) { const g = c.createLinearGradient(x0, y0, x1, y1); cols.forEach((s, i) => g.addColorStop(i / (cols.length - 1), s)); return g; },
    /* a round form lit from the upper left */
    cyl(x0, x1, base) { return p.lg(x0, 0, x1, 0, [shade(base, .18), shade(base, .34), base, shade(base, -.45)]); },
    ball(x, y, r, base) { const g = c.createRadialGradient(x - r * .4, y - r * .45, r * .1, x, y, r * 1.1); g.addColorStop(0, shade(base, .75)); g.addColorStop(.45, base); g.addColorStop(1, shade(base, -.6)); p.circ(x, y, r, g); },
    glow(x, y, r, col, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.slice(0, 7) + '00'); c.save(); c.globalAlpha *= a === undefined ? 1 : a; c.globalCompositeOperation = 'lighter'; p.circ(x, y, r, g); c.restore(); }
  };
  return p;
}

/* Thick dark outline plus a warm rim on the upper-left edges. This is what makes units read at 48px. */
const scratch = [];
function outlined(c, box, paint, opt) {
  opt = opt || {};
  const [bx, by, bw, bh] = box, m = c.getTransform(), k = Math.hypot(m.a, m.b) || 1;
  const W = Math.ceil(bw * k), H = Math.ceil(bh * k);
  const get = i => { const v = scratch[i] || (scratch[i] = document.createElement('canvas')); v.width = W; v.height = H; return v; };
  const A = get(0), S = get(1), R = get(2), a = A.getContext('2d'), s = S.getContext('2d'), r = R.getContext('2d');
  a.setTransform(k, 0, 0, k, -bx * k, -by * k); a.lineJoin = 'round'; a.lineCap = 'round'; paint(a);
  s.drawImage(A, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = opt.ink || '#0b0810'; s.fillRect(0, 0, W, H);
  const o = (opt.width || 1.35) * k;
  c.save(); c.setTransform(m.a / k, m.b / k, m.c / k, m.d / k, m.e, m.f); c.translate(bx * k, by * k);
  for (let i = 0; i < 12; i++) c.drawImage(S, Math.cos(i * TAU / 12) * o, Math.sin(i * TAU / 12) * o);
  c.drawImage(A, 0, 0);
  r.drawImage(A, 0, 0); r.globalCompositeOperation = 'source-in'; r.fillStyle = opt.rim || '#fff0d0'; r.fillRect(0, 0, W, H);
  r.globalCompositeOperation = 'destination-out'; r.drawImage(A, 1.3 * k, 1.5 * k);
  c.globalAlpha *= opt.rimAlpha === undefined ? .55 : opt.rimAlpha; c.drawImage(R, 0, 0);
  c.restore();
}

/* ---------- architecture ----------
   A tower is a building first: a stone, timber or spire body with a small weapon or relic on top.
   Ground is y = +15, the platform the head stands on is y = -5. */
const BUILD = {
  ballista: 'timber', gale: 'timber', venom: 'timber',
  frost: 'spire', tesla: 'spire', mirror: 'spire', parasite: 'spire', chronos: 'spire', thunderstorm: 'spire', prism: 'spire', frozeninfection: 'spire'
};
const TOP = -5;
/* muted roof and banner colour taken from the tower's element */
const cloth = col => shade(col, -.38);

function banner(p, col, x, y, w, h) {
  p.poly([[x - w, y], [x + w, y], [x + w, y + h], [x, y + h - 3], [x - w, y + h]], cloth(col), '#160f18', .8);
  p.line([[x - w - 1.5, y], [x + w + 1.5, y]], '#c9a45c', 1.4);
  p.poly([[x, y + 2.5], [x + 2.2, y + 5], [x, y + 7.5], [x - 2.2, y + 5]], shade(col, .25));
}
/* slim corner turret with a slate cone, the mark of a master-built tower */
function turret(p, col, x) {
  p.rr(x - 3.6, -5, 7.2, 19, 1.5, p.cyl(x - 3.6, x + 3.6, '#a49c94'));
  p.poly([[x - 5.4, -4], [x, -17], [x + 5.4, -4]], p.cyl(x - 5.4, x + 5.4, cloth(col)));
  p.line([[x, -17], [x, -20]], '#c9a45c', 1); p.circ(x, -20.6, 1.3, '#f0d488');
  p.rr(x - 1, 2, 2, 4.5, 1, '#ffd58a');
}
function building(p, col, style, tier, grand) {
  const stone = grand ? '#b3a58c' : tier >= 2 ? '#9d96a0' : '#8b848c', trim = grand ? '#e8c46c' : '#c9a45c';
  const body = (bw, tw, fill) => p.poly([[-bw, 13], [-tw, TOP + 2], [tw, TOP + 2], [bw, 13], [bw * .6, 16], [-bw * .6, 16]], fill);
  /* footing */
  p.ell(0, 14, 17, 4.6, p.cyl(-17, 17, '#5c5660'));
  if (style === 'timber') {
    body(13.5, 11, p.cyl(-13.5, 13.5, '#8a623e'));
    for (const x of [-7, 0, 7]) p.line([[x * 1.15, 15], [x * .9, TOP + 3]], '#00000048', 1);
    p.line([[-12.5, 11], [11, TOP + 4]], '#5a3d26', 2.2); p.line([[12.5, 11], [-11, TOP + 4]], '#5a3d26', 2.2);
    p.rr(-13.5, 10, 27, 3.4, 1, p.cyl(-13.5, 13.5, '#6b4a30'));
  } else {
    const slim = style === 'spire';
    body(slim ? 11.5 : 14, slim ? 8.5 : 12, p.cyl(-14, 14, stone));
    for (const [y, o] of [[10, 0], [5, 4], [0, 0]]) { p.line([[-12, y], [12, y]], '#00000030', .9); for (let x = -8 + o; x <= 8; x += 8) p.line([[x, y], [x, y - 5]], '#00000028', .9); }
    if (slim) for (const s of [-1, 1]) p.poly([[s * 14.5, 14], [s * 9, 2], [s * 8, 14]], p.cyl(s > 0 ? 8 : -15, s > 0 ? 15 : -8, shade(stone, -.1)));
  }
  /* door, then a window or banner once upgraded */
  if (tier >= 1 || grand) banner(p, col, 0, 0, 4.4, 11);
  else { p.rr(-3, 6, 6, 9, 3, '#2a1c18'); p.rr(-1.2, 0, 2.4, 4, 1.2, '#2a1c18'); }
  /* platform */
  const w = style === 'spire' ? 12 : 15;
  p.rr(-w, TOP, w * 2, 5, 2, p.cyl(-w, w, style === 'timber' ? '#a47a4e' : shade(stone, .1)));
  p.line([[-w + 1, TOP + 4.6], [w - 1, TOP + 4.6]], tier >= 2 || grand ? trim : '#00000040', 1.2);
  if (tier >= 3 || grand) for (let x = -w; x <= w - 4; x += (w * 2 - 4) / 3) p.rr(x, TOP - 3.2, 4, 4.4, .8, p.cyl(x, x + 4, shade(stone, .16)));
}
/* head scale and the height its own base stood at in the source drawing */
const SEAT = { ballista: [.62, 6], inferno: [.54, 7], frost: [.52, 9], venom: [.55, 9], tesla: [.52, 9], mortar: [.56, 9], chronos: [.5, 8], midas: [.52, 10],
  parasite: [.5, 8], reactor: [.52, 8], mirror: [.54, 10], gale: [.52, 2], bone: [.52, 9], thunderstorm: [.52, 8], goldcannon: [.55, 9], frostmortar: [.55, 9], volcano: [.55, 9], plaguemortar: [.55, 9], blizzard: [.52, 2], sunlens: [.52, 10], eternity: [.5, 8], overload: [.5, 8],
  frozeninfection: [.48, 8], prism: [.52, 10], cyclone: [.52, 2], plaguefire: [.52, 8], plaguecrypt: [.54, 9], dragonbow: [.62, 6], winterbow: [.62, 6], stormlance: [.62, 6], serpentbow: [.62, 6] };

/* ---------- heads ---------- */
const flame = (p, x, y, w, h, cols, t) => cols.forEach((col, i) => {
  const s = 1 - i * .28, f = Math.sin(t * TAU + i * 2) * 2, W = w * s, H = h * s;
  p.c.beginPath(); p.c.moveTo(x - W, y); p.c.bezierCurveTo(x - W * 1.3, y - H * .45, x - W * .2, y - H * .4, x - W * .35 + f, y - H * .8);
  p.c.quadraticCurveTo(x + W * .1, y - H * .55, x + f * 1.4, y - H * 1.15); p.c.quadraticCurveTo(x + W * .1, y - H * .5, x + W * .6, y - H * .72);
  p.c.bezierCurveTo(x + W * .5, y - H * .35, x + W * 1.35, y - H * .4, x + W, y); p.c.quadraticCurveTo(x, y + H * .14, x - W, y); p.c.fillStyle = col; p.c.fill();
});
const crystal = (p, x, y, w, h, lean, base) => { const tx = x + lean, ty = y - h;
  p.poly([[x - w, y], [x - w * .95 + lean * .6, y - h * .68], [tx, ty], [x + lean * .3, y + 2]], p.lg(x - w, ty, x, y, [shade(base, .85), shade(base, .35), base]));
  p.poly([[x + w, y], [x + w * .95 + lean * .6, y - h * .68], [tx, ty], [x + lean * .3, y + 2]], p.lg(x, ty, x + w, y, [shade(base, .3), shade(base, -.25), shade(base, -.55)]));
  p.line([[tx, ty], [x + lean * .3, y]], '#ffffffcc', .9); };
const horns = (p, s, x, y, col) => { const c = p.c; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * x, y); c.quadraticCurveTo(d * (x + 11 * s), y - 6 * s, d * (x + 4 * s), y - 22 * s); c.quadraticCurveTo(d * (x + 4 * s), y - 9 * s, d * (x - 5 * s), y - 5 * s); c.closePath(); c.fillStyle = p.cyl(d > 0 ? x - 4 : -x - 14, d > 0 ? x + 14 : -x + 4, col); c.fill(); } };
/* a soul orb: the owner wants no skulls in the game */
const orb = (p, x, y, r, col, soul) => { p.glow(x, y, r * 2.1, soul, .5); p.ball(x, y, r, soul); p.ell(x - r * .32, y - r * .38, r * .3, r * .2, '#ffffffdd'); p.line([[x + r * .1, y - r * .3], [x - r * .15, y + r * .08], [x + r * .2, y + r * .2], [x, y + r * .6]], '#ffffffaa', Math.max(.6, r * .13)); };
const aimed = (c, y, a, fn) => { c.save(); c.translate(0, y); c.scale(1, .84); c.rotate(a); if (Math.cos(a) < -.01) c.scale(1, -1); fn(); c.restore(); };

const HEADS = {
  ballista(p, a, t, K) {
    p.poly([[-7, 6], [-4, -10], [4, -10], [7, 6]], p.cyl(-7, 7, '#8a5a30'));
    aimed(p.c, -15, a, () => {
      p.rr(-15, -4, 29, 8, 3, p.lg(0, -4, 0, 4, ['#c48a4e', '#8a5a30', '#4a2e18']));
      for (const [col, w] of [['#3a2412', 7.5], ['#e8bd80', 4.2]]) { p.curve([-3, -21], [21, -13], [10, 0], col, w); p.curve([10, 0], [21, 13], [-3, 21], col, w); }
      p.line([[-3, -21], [-11, 0], [-3, 21]], '#fff4d8', 1.3);
      for (const s of [-1, 1]) p.circ(-3, s * 21, 2.8, '#b8905c');
      p.line([[-12, 0], [20, 0]], '#f4e6c4', 2.6); p.poly([[25, 0], [15, -6], [17, 0], [15, 6]], '#eef4ff'); p.poly([[-12, 0], [-18, -5], [-15, 0], [-18, 5]], '#d8424e');
      p.circ(-4, 0, 4, '#c99a4e'); p.circ(-5, -1, 1.4, '#fff3c8');
    });
  },
  inferno(p, a, t) {
    for (const s of [-1, 1]) p.poly([[s * 7, 0], [s * 15, 11], [s * 10, 11], [s * 3, 2]], '#4a3338');
    p.glow(0, -18, 28, '#ff6a1f', .65); flame(p, 0, -11, 13, 29, ['#e8381a', '#ff8a1f', '#ffd14a', '#fff6c8'], t);
    p.poly([[-17, -12], [17, -12], [12, 3], [0, 6], [-12, 3]], p.cyl(-17, 17, '#6a3a32'));
    p.rr(-19, -15, 38, 6, 2.5, p.cyl(-19, 19, '#b8723c'));
    for (const x of [-10, 0, 10]) p.poly([[x, -7], [x + 3.4, -2], [x, 2], [x - 3.4, -2]], '#ffb13b', '#4a1a0a', .8);
    for (const s of [-1, 1]) p.poly([[s * 17, -13], [s * 23, -24], [s * 14, -15]], '#c98a4a');
    for (let i = 0; i < 4; i++) { const q = (t + i / 4) % 1; p.circ(Math.sin(i * 7 + q * 4) * 10, -30 - q * 16, 1.6 * (1 - q), '#ffd14a'); }
  },
  frost(p, a, t) {
    p.glow(0, -14, 28, '#5fc8ff', .55);
    crystal(p, -11, 7, 6.5, 25, -7, '#4a9ed8'); crystal(p, 11, 8, 6, 22, 7, '#4a9ed8'); crystal(p, 0, 8, 10.5, 45 + Math.sin(t * TAU), 0, '#64b8ea'); crystal(p, -6, 11, 4.5, 15, -3, '#86d0f4'); crystal(p, 8, 11, 4, 12, 3, '#86d0f4');
    const y = -41 + Math.sin(t * TAU) * 1.5; p.poly([[0, y - 6], [3.4, y], [0, y + 4], [-3.4, y]], '#ffffff'); p.glow(0, y, 8, '#cdf4ff', .9);
  },
  venom(p, a, t) {
    p.glow(0, -16, 24, '#8ee04a', .5);
    for (const s of [-1, 1]) p.poly([[s * 8, 4], [s * 16, 12], [s * 11, 13], [s * 4, 7]], '#2a2430');
    p.c.beginPath(); p.c.ellipse(0, -5, 17, 14, 0, 0, TAU); p.c.fillStyle = p.cyl(-17, 17, '#46584a'); p.c.fill();
    p.ell(0, -15, 16, 6, '#2e3a2e'); p.ell(0, -15, 12.5, 4.2, p.lg(0, -19, 0, -11, ['#e4ff9a', '#7fd62a']));
    p.ell(0, -15.5, 17, 6.5, null, '#9a7a4a', 2.6);
    p.poly([[-9, -12], [-7, -2], [-5, -11]], '#a8f04a'); p.poly([[6, -11], [8, -5], [10, -12]], '#a8f04a');
    [[-5, 0, 4.2], [5, .35, 3.2], [0, .7, 2.4]].forEach(b => { const q = (t + b[1]) % 1; p.circ(b[0] + Math.sin(q * 6) * 2, -16 - q * 22, b[2] * (1.1 - q * .7), '#c4f56a'); p.circ(b[0] + Math.sin(q * 6) * 2 - 1, -17 - q * 22, b[2] * .25, '#fff'); });
    orb(p, 0, -5, 4.6, '#d8d8b0', '#8ee04a');
    horns(p, .75, 17, -8, '#d8d0b0');
  },
  tesla(p, a, t) {
    p.poly([[-9, 10], [-4, -27], [4, -27], [9, 10]], p.cyl(-9, 9, '#544878'));
    [3, -5, -13, -21].forEach((y, i) => { p.ell(0, y, 13.5 - i * 2.1, 3.8, null, '#7a4a1e', 4); p.ell(0, y - .8, 13.5 - i * 2.1, 3.8, null, '#ffc27a', 1.8); });
    p.glow(0, -35, 24, '#b58cff', .8 + Math.sin(t * TAU) * .15); p.ball(0, -35, 10, '#9a72ff'); p.circ(-3, -38, 2.6, '#ffffff');
    const zap = (pts) => { p.line(pts, '#b58cff', 3); p.line(pts, '#ffffff', 1.1); };
    zap([[-9, -35], [-17, -31 - Math.sin(t * TAU) * 4], [-14, -25], [-21, -18]]); zap([[9, -37], [17, -41 + Math.cos(t * TAU) * 4], [15, -33], [22, -29]]);
    for (const s of [-1, 1]) p.ball(s * 14, 5, 3.4, '#c99a4e');
  },
  mortar(p, a, t, K) {
    const gold = K === 'goldcannon', iron = gold ? '#d9a82e' : '#6a6a80';
    for (const s of [-1, 1]) p.poly([[s * 17, 11], [s * 15, -5], [s * 8, -7], [s * 6, 11]], p.cyl(s > 0 ? 6 : -17, s > 0 ? 17 : -6, '#7a4c30'));
    p.c.save(); p.c.translate(0, -5); p.c.rotate(Math.cos(a) * .62); if (gold) p.c.scale(1.14, 1.14);
    p.rr(-11.5, -26, 23, 34, 9, p.cyl(-11.5, 11.5, iron));
    for (const y of [-17, -4]) p.rr(-13, y, 26, 4.5, 1.5, p.cyl(-13, 13, gold ? '#ffe48a' : '#c4483e'));
    p.ell(0, -26, 14, 6, p.cyl(-14, 14, gold ? '#ffd24a' : '#8a8aa0')); p.ell(0, -26, 9, 3.8, '#1a0806'); p.ell(0, -26, 6, 2.4, gold ? '#ffd24a' : '#ff5a2a'); p.glow(0, -28, 13, gold ? '#ffd24a' : '#ff6a3a', .7);
    p.c.restore(); p.ball(0, 1, 5.4, '#c99a4e');
    if (gold) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { p.ell(s * 17, 11 - i * 3, 5.5, 2.6, i % 2 ? '#ffd24a' : '#f0b420', '#6a4204', .7); }
    else for (const [x, y] of [[13, 10], [18, 11], [15.5, 6]]) p.ball(x, y, 3.2, '#4a4a5c');
  },
  chronos(p, a, t) {
    p.glow(0, -20, 28, '#4ee8c4', .45); p.poly([[-12, 11], [-4, -4], [4, -4], [12, 11]], p.cyl(-12, 12, '#b8843e'));
    const ring = (rx, ry, rot) => { p.ell(0, -22, rx, ry, null, '#6a4614', 4.4, rot); p.ell(0, -22.6, rx, ry, null, '#ffd48a', 2, rot); };
    ring(18, 18, 0); p.circ(0, -22, 13.5, p.lg(-12, -34, 12, -10, ['#f4fffb', '#8ff0d8', '#1e8a78']));
    for (let i = 0; i < 12; i++) { const q = i * TAU / 12; p.line([[Math.cos(q) * 10, -22 + Math.sin(q) * 10], [Math.cos(q) * 12.2, -22 + Math.sin(q) * 12.2]], '#0c3a34', i % 3 ? .8 : 1.8); }
    p.line([[0, -22], [Math.sin(t * TAU) * 9, -22 - Math.cos(t * TAU) * 9]], '#0c2a28', 2); p.line([[0, -22], [6, -19]], '#0c2a28', 2.6); p.circ(0, -22, 2.2, '#c99a4e');
    ring(21, 4 + Math.abs(Math.sin(t * TAU)) * 7, .45);
    p.ball(Math.cos(t * TAU) * 20, -22 + Math.sin(t * TAU) * 8, 2.8, '#6ef2d0');
  },
  midas(p, a, t) {
    p.glow(0, -24, 30, '#ffc83a', .45);
    p.poly([[-14, 11], [-9, -9], [9, -9], [14, 11]], p.cyl(-14, 14, '#9a6a2a')); p.rr(-15, -13, 30, 6, 2, p.cyl(-15, 15, '#ffcf4a'));
    const y = -28 - Math.sin(t * TAU) * 2;
    for (let i = 0; i < 10; i++) { const q = i * TAU / 10 + t * TAU / 10; p.poly([[Math.cos(q - .13) * 15, y + Math.sin(q - .13) * 15], [Math.cos(q) * 21, y + Math.sin(q) * 21], [Math.cos(q + .13) * 15, y + Math.sin(q + .13) * 15]], '#ffd86b'); }
    p.ball(0, y, 15, '#f0b420'); p.circ(0, y, 11, null, '#8a5a08', 1.6);
    for (const s of [-1, 1]) { p.line([[s * 2.5, y - 3], [s * 7.5, y - 3.5]], '#5a3a04', 2); } p.curve([-5, y + 3], [0, y + 8], [5, y + 3], '#5a3a04', 1.8);
    for (const [x, q] of [[-13, 9], [-8, 12], [14, 10]]) { p.ell(x, q, 5, 2.8, '#ffd24a', '#6a4204', .8); }
  },
  parasite(p, a, t, K) {
    const ice = K === 'frozeninfection', dk = ice ? '#2a3a78' : '#6a1a48', lt = ice ? '#8fb0ff' : '#e0589c';
    p.glow(0, -14, 26, lt, .45);
    [[-10, 8, -28, 2, -20, -22], [10, 8, 28, 0, 21, -26], [-5, 2, -20, -22, -8, -34], [5, 2, 18, -30, 4, -40]].forEach((q, i) => {
      const s = Math.sin(t * TAU + i * 1.7) * 3; p.curve([q[0], q[1]], [q[2], q[3]], [q[4] + s, q[5]], dk, 7); p.curve([q[0], q[1]], [q[2] - 1, q[3]], [q[4] + s, q[5]], lt, 2.6); p.ball(q[4] + s, q[5], 3, lt); });
    const br = Math.sin(t * TAU) * 1.2;
    p.ell(0, -8, 13 + br, 17 - br, p.lg(-12, -24, 12, 9, ice ? ['#e8f4ff', '#6a8ae0', '#1a2456'] : ['#ffb0d8', '#c4307a', '#4a0c30']));
    p.ell(0, -9, 8.5, 6.5, '#1a0410'); p.ell(0, -9, 5.4, 5, ice ? '#cdf4ff' : '#ffe27a'); p.ell(Math.cos(a) * 2, -9, 1.6, 4.4, '#10040a');
    for (const x of [-6, -2, 2, 6]) { p.poly([[x - 1.8, -15], [x, -11], [x + 1.8, -15]], '#fff4e8'); p.poly([[x - 1.8, -3], [x, -7], [x + 1.8, -3]], '#fff4e8'); }
    if (ice) { crystal(p, 0, -22, 4.5, 18, 0, '#86d0f4'); crystal(p, -12, -12, 3.6, 13, -6, '#86d0f4'); crystal(p, 12, -12, 3.6, 13, 6, '#86d0f4'); }
  },
  reactor(p, a, t, K) {
    const over = K === 'overload', col = over ? '#d06bff' : '#4ac8ff', y = over ? -22 : -18, w = Math.sin(t * TAU);
    p.glow(0, y, over ? 36 : 29, col, .6 + w * .15);
    p.rr(-13, 0, 26, 9, 3, p.cyl(-13, 13, '#565070'));
    p.ball(0, y, over ? 13.5 : 11.5, col); p.circ(-3.5, y - 4, 3, '#ffffff');
    for (const s of [-1, 1]) { p.c.beginPath(); p.c.moveTo(s * 9, 9); p.c.quadraticCurveTo(s * 25, -6, s * 12, y - 17); p.c.quadraticCurveTo(s * 17, -8, s * 4, 8); p.c.closePath(); p.c.fillStyle = p.cyl(s > 0 ? 4 : -22, s > 0 ? 22 : -4, over ? '#7a5aa0' : '#5a6480'); p.c.fill(); p.circ(s * 16.5, y + 3, 2.2, col); }
    p.ell(0, y, 17, 3.5 + Math.abs(w) * 3, null, '#ffd48a', 2);
    if (over) { p.ell(0, y, 19, 6, null, '#ffd86b', 2, .5); p.ell(0, y, 19, 6, null, '#ffd86b', 2, -.5);
      const z = [[-7, y - 13], [-2, y - 24 - w * 3], [1, y - 17], [8, y - 29 + w * 3]]; p.line(z, '#e29bff', 3.6); p.line(z, '#fff', 1.4); }
    else p.rr(-6, y - 19, 12, 5, 2, '#c99a4e');
  },
  barracks(p, a, t, K) {
    const gold = K === 'royalguard', stone = gold ? '#c8ac74' : '#8a8aa2', roof = gold ? '#d8942a' : '#a8323e', w = Math.sin(t * TAU) * 2;
    p.line([[0, -30], [0, -47]], '#5a3a22', 2.2); p.poly([[1, -47], [17 + w, -43], [12 + w, -40], [17 + w, -36], [1, -37]], gold ? '#ffd24a' : '#d8424e');
    p.rr(-12, -26, 24, 36, 2, p.cyl(-12, 12, stone));
    for (const s of [-1, 1]) { p.rr(s * 15 - 6, -15, 12, 26, 2, p.cyl(s * 15 - 6, s * 15 + 6, stone)); p.poly([[s * 15 - 8, -14], [s * 15, -28], [s * 15 + 8, -14]], p.cyl(s * 15 - 8, s * 15 + 8, roof)); p.rr(s * 15 - 1.6, -8, 3.2, 7, 1.6, '#ffc86a'); }
    for (let x = -13; x < 10; x += 9) p.rr(x, -31, 7, 8, 1, p.cyl(x, x + 7, stone));
    p.line([[-12, -16], [12, -16]], '#00000040', 1);
    p.c.beginPath(); p.c.moveTo(-7, 10); p.c.lineTo(-7, -2); p.c.arc(0, -2, 7, Math.PI, 0); p.c.lineTo(7, 10); p.c.fillStyle = '#24150e'; p.c.fill(); p.st(gold ? '#ffd86b' : '#b8864a', 1.8);
    for (const x of [-3, 0, 3]) p.line([[x, -6], [x, 9]], '#7a5a3a', 1);
    p.poly([[-6, -23], [6, -23], [6, -16], [0, -10], [-6, -16]], gold ? '#ffe48a' : '#dfe6f4', '#2a2030', 1); p.line([[0, -21], [0, -13]], gold ? '#a86a08' : '#b3202e', 2.2);
    if (gold) for (const s of [-1, 1]) { p.line([[s * 8, -26], [s * 8, -38]], '#eef4ff', 2.4); p.line([[s * 8 - 3, -28], [s * 8 + 3, -28]], '#ffd86b', 2); }
  },
  mirror(p, a, t, K) {
    const ice = K === 'prism', w = Math.sin(t * TAU);
    p.glow(0, -25, 31, ice ? '#9fe8ff' : '#ffc83a', .5 + w * .1);
    p.poly([[-12, 11], [-3, -12], [3, -12], [12, 11]], p.cyl(-12, 12, '#b8843e'));
    if (ice) { p.poly([[0, -49], [17, -20], [0, -8], [-17, -20]], p.lg(-15, -45, 15, -10, ['#ffffff', '#9fe8ff', '#8a78f0'])); p.poly([[0, -49], [6, -22], [0, -8]], '#ffffff55'); p.line([[-17, -20], [6, -22], [17, -20]], '#ffffffaa', 1);
      ['#ff6a7a', '#ffc84a', '#8aff9a', '#6ab8ff'].forEach((col, i) => p.line([[12, -23 + i * 3], [27, -30 + i * 8 + w]], col, 2.4)); p.line([[-28, -28], [-13, -23]], '#ffffff', 2); }
    else { const dx = Math.cos(a), dy = Math.sin(a);
      for (let i = 0; i < 10; i++) { const q = i * TAU / 10 + t * TAU / 10; p.poly([[Math.cos(q - .12) * 15, -26 + Math.sin(q - .12) * 15], [Math.cos(q) * 22, -26 + Math.sin(q) * 22], [Math.cos(q + .12) * 15, -26 + Math.sin(q + .12) * 15]], '#ffb428'); }
      p.circ(0, -26, 16, p.cyl(-16, 16, '#c98a2a')); p.ell(dx * 2, -26 + dy * 2, 12, 12, p.lg(-10, -37, 10, -15, ['#ffffff', '#ffe884', '#e89a10'])); p.ell(dx * 4 - 3, -30 + dy * 4, 4, 2.4, '#ffffff', null, 0, -.6); }
  },
  gale(p, a, t, K) {
    const fire = K === 'cyclone', blade = fire ? '#ff9a3a' : '#bff8e8';
    p.glow(0, -28, 28, fire ? '#ff6a1f' : '#6ee8d0', .5);
    p.poly([[-13, 11], [-5, -28], [5, -28], [13, 11]], p.cyl(-13, 13, fire ? '#6a3c34' : '#4e6470'));
    for (const y of [4, -10]) p.rr(-10 - y * .1, y, 20 + y * .2, 3.4, 1.5, '#d9a85c');
    for (let i = 0; i < 4; i++) { p.c.save(); p.c.translate(0, -30); p.c.rotate(t * TAU / 4 * (fire ? 2 : 1) + i * TAU / 4);
      p.poly([[2, -2.5], [19, -10], [20, 1], [3, 3]], p.lg(2, -8, 18, 2, [shade(blade, .5), blade, shade(blade, -.3)])); p.line([[3, 0], [18, -4]], '#ffffff99', 1); p.c.restore(); }
    p.ball(0, -30, 6, '#d9a85c');
    for (const [y, r] of [[-8, 18], [2, 22]]) { p.c.beginPath(); p.c.ellipse(0, y, r, 5, 0, t * TAU + y, t * TAU + y + 3.4); p.st(fire ? '#ffb13b' : '#d8fff6', 2.2); }
    if (fire) flame(p, 0, -34, 6, 14, ['#ff5a1a', '#ffd14a'], t);
  },
  bone(p, a, t, K) {
    const rot = K === 'plaguecrypt', soul = rot ? '#a8f04a' : '#a892ff', w = Math.sin(t * TAU);
    p.glow(0, -20, 30, soul, .5 + w * .1);
    p.rr(-15, -4, 30, 15, 3, p.cyl(-15, 15, '#4c465c')); p.rr(-17, -7, 34, 6, 2, p.cyl(-17, 17, '#6a627c'));
    for (const x of [-9, 0, 9]) orb(p, x, 3, 3.6, '#c8c0a8', soul);
    horns(p, 1.35, 14, -5, '#e4dcc0');
    orb(p, 0, -23 - w * 1.5, 12.5, rot ? '#d4e8a0' : '#f0e8d0', soul);
    p.poly([[-9, -33 - w], [-6, -42 - w], [-3, -36 - w], [0, -45 - w], [3, -36 - w], [6, -42 - w], [9, -33 - w]], '#c99a4e');
    for (let i = 0; i < 3; i++) { const q = (t + i / 3) % 1; p.circ(-19 + i * 19 + Math.sin(q * 6) * 2, -4 - q * 32, 2.8 * (1 - q), soul); }
  },
  thunderstorm(p, a, t) {
    p.glow(0, -26, 34, '#8fa4ff', .65);
    for (const s of [-1, 1]) { p.poly([[s * 8, 10], [s * 19, 9], [s * 17, -24], [s * 13, -34], [s * 10, -23]], p.cyl(s > 0 ? 8 : -19, s > 0 ? 19 : -8, '#545c90')); p.ball(s * 14, -35, 3.6, '#ffd86b'); }
    const zig = [[4, -30], [-8, -14], [0, -15], [-5, 4], [11, -18], [3, -17], [10, -30]];
    p.poly(zig, '#fff6b0', '#6a7cff', 1.6);
    [[-10, -35, 9], [2, -41, 11.5], [13, -33, 8]].forEach(([x, y, r], i) => p.ball(x, y + Math.sin(t * TAU + i * 2), r, '#8894d8'));
    p.ell(1, -30, 20, 6, p.lg(0, -36, 0, -24, ['#a8b4ec', '#525c9a']));
    for (const s of [-1, 1]) p.line([[s * 14, -35], [s * 21, -44], [s * 18, -46], [s * 24, -52]], '#cfe0ff', 1.3);
  },
  plaguefire(p, a, t) {
    p.glow(0, -20, 34, '#b8f02a', .6);
    for (const s of [-1, 1]) p.poly([[s * 8, 2], [s * 17, 12], [s * 11, 12], [s * 3, 4]], '#3a2a1c');
    flame(p, 0, -14, 15, 32, ['#3f8a12', '#8ed02a', '#d8ff6a', '#fbffe0'], t);
    p.poly([[-19, -14], [19, -14], [14, 4], [0, 7], [-14, 4]], p.cyl(-19, 19, '#8a6a34'));
    p.rr(-21, -17, 42, 6, 3, p.cyl(-21, 21, '#ffcf6a'));
    orb(p, 0, -5, 6.4, '#d8e0a8', '#ff7a2f'); horns(p, 1.1, 20, -12, '#e8dfc0');
  }
};
const ALIAS = { dragonbow: 'ballista', winterbow: 'ballista', stormlance: 'ballista', serpentbow: 'ballista', goldcannon: 'mortar', frostmortar: 'mortar', volcano: 'mortar', plaguemortar: 'mortar', blizzard: 'gale', sunlens: 'mirror', eternity: 'chronos', overload: 'reactor', frozeninfection: 'parasite', royalguard: 'barracks', prism: 'mirror', cyclone: 'gale', plaguecrypt: 'bone' };

/* a = screen aim angle, t = 0..1 loop, tier = upgrades bought */
function drawTower(c, type, a, t, tier, noBase) {
  const d = OMW.TOWERS[type]; tier = tier || 0; t = (t % 1 + 1) % 1;
  const p = pen(c), keep = type === 'barracks' || type === 'royalguard', grand = d.fused || tier >= 4;
  c.save();
  if (!noBase) p.ell(3.5, 14, 19, 6, '#0008');
  outlined(c, [-34, -52, 68, 72], g => {
    const q = pen(g);
    /* element glows are restrained so the architecture stays readable */
    const glow = q.glow; q.glow = (x, y, r, col, al) => glow(x, y, r * .62, col, (al === undefined ? 1 : al) * .45);
    const head = HEADS[ALIAS[type] || type];
    if (keep) { g.save(); g.translate(0, 15); g.scale(.7 + Math.min(4, tier) * .012, .7 + Math.min(4, tier) * .012); g.translate(0, -11); head(q, a, t, type); g.restore(); }
    else {
      if (!noBase) building(q, d.color, BUILD[type] || 'stone', tier, grand);
      const seat = SEAT[type], sc = seat[0] * (1 + Math.min(4, tier) * .02);
      g.save(); g.translate(0, TOP + 1.5); g.scale(sc, sc); g.translate(0, -seat[1]); head(q, a, t, type); g.restore();
    }
    if (!noBase && grand) for (const s of [-1, 1]) turret(q, d.color, s * 15.5);
  }, { width: 1.05, rimAlpha: .42 });
  /* upgrade pips */
  if (!noBase) for (let i = 0, n = Math.min(4, tier); i < n; i++) { const x = (i - (n - 1) / 2) * 5; p.poly([[x, 16.4], [x + 2.2, 18.6], [x, 20.8], [x - 2.2, 18.6]], d.color, '#150f1c', .9); }
  c.restore();
}

/* menu / shop icon: the weapon or relic alone, large enough to tell apart in a small slot */
function towerIcon(g, type, size) {
  const keep = type === 'barracks' || type === 'royalguard', k = size / 66;
  g.scale(k, k); g.translate(0, keep ? 14 : 20);
  outlined(g, [-36, -68, 72, 86], c => HEADS[ALIAS[type] || type](pen(c), -.5, .12, type), { width: 1.7 });
}

/* a foot soldier facing right; pose: i stand, w step, a raise the sword, b strike */
function drawSoldier(c, gold, pose) {
  const p = pen(c), cloth = gold ? '#f0b830' : '#c03a44', steel = ['#eef3fa', '#8a93a8'], step = pose === 'w' ? 2.2 : 0;
  p.ell(0, .5, 7, 2.6, '#0009');
  outlined(c, [-20, -32, 40, 40], g => {
    const q = pen(g);
    q.line([[-2.5, -5], [-3 - step, 0]], '#3a2c22', 2.8); q.line([[2.5, -5], [3 + step, 0]], '#3a2c22', 2.8);
    q.poly([[-5, -13], [5, -13], [6, -4], [-6, -4]], q.lg(-6, -13, 6, -4, [cloth, shade(cloth, -.35)]));
    q.line([[-5.2, -7.5], [5.2, -7.5]], '#d9a85c', 1.4);
    q.circ(0, -17.5, 4.2, '#e8b890');
    q.poly([[-5, -18], [-4, -22.5], [0, -24], [4, -22.5], [5, -18]], q.lg(-5, -24, 5, -18, steel));
    q.line([[0, -24], [0, -27]], cloth, 2.4);
    const hand = [6, -10], tip = pose === 'a' ? [1, -25] : pose === 'b' ? [17, -8] : [11, -21];
    q.line([hand, tip], '#e8eef8', 2.2); q.line([[4.5, -11.5], [8, -8.5]], '#d9a85c', 2);
    q.poly([[-8, -14], [-1.5, -14], [-1.5, -8], [-4.7, -4.5], [-8, -8]], q.lg(-8, -14, -1, -5, gold ? ['#ffe9a0', '#b8860b'] : steel));
    q.circ(-4.8, -10, 1.4, cloth);
  }, { width: 1, rimAlpha: .4 });
}

Object.assign(Art, { drawTower, towerIcon, drawSoldier });
OMW.Pen = pen; OMW.shade = shade; OMW.outlined = outlined; OMW.flame = flame; OMW.orb = orb; OMW.horns = horns; OMW.crystal = crystal;
})();
