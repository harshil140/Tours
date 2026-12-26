'use strict';
/* === artpack: enemies and bosses === Replaces OMW.Art.drawEnemy. Units face RIGHT; the renderer mirrors them. */
(function(){
'use strict';
const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2;
const { Pen, shade, outlined, orb } = OMW;

/* two-segment limb with a fist or foot */
const limb = (p, a, k, b, col, w, end) => { p.line([a, k, b], shade(col, -.15), w); p.line([a, k], col, w * .65); if (end) p.ell(b[0] + (end === 'foot' ? w * .3 : 0), b[1], w * (end === 'foot' ? .85 : .62), w * (end === 'foot' ? .52 : .62), shade(col, -.35)); };
/* legs for a walker: phase 0..1 */
const legs = (p, t, hipY, spread, len, col, w) => [1, 0].forEach(i => {
  const q = (t + i * .5) % 1, sw = Math.cos(q * TAU) * len * .55, up = Math.max(0, -Math.sin(q * TAU)) * len * .38, hx = i ? spread : -spread;
  limb(p, [hx, hipY], [hx + sw * .5 + 2, (hipY + 14) / 2 - up * .5], [hx + sw, 14 - up], i ? col : shade(col, -.3), w, 'foot');
});
const eyes = (p, x, y, gap, r, col) => { for (const s of [0, 1]) { p.circ(x + s * gap, y, r * 1.55, '#12070c'); p.circ(x + s * gap, y, r, col); p.circ(x + s * gap - r * .3, y - r * .3, r * .34, '#fff'); } };

/* h = height above the feet, used by the renderer to place health bars */
const UNIT = {
  grunt: { h: 34, draw(p, t) { const b = Math.abs(Math.sin(t * TAU)) * 1.6;
    legs(p, t, 4, 4.5, 11, '#6c5a70', 5.5); p.c.save(); p.c.translate(0, -b);
    p.line([[-6, -4], [-13, -20]], '#7a5a44', 2.4); p.poly([[-13, -26], [-17, -18], [-10, -19]], '#c8d0dc');
    p.poly([[-12, 7], [-13, -7], [-4, -15], [8, -11], [10, 6], [3, 3], [-3, 9]], p.lg(-12, -14, 10, 8, ['#b0909c', '#7a5a70', '#46324a']));
    p.ball(5, -12, 9, '#a8b49a'); p.poly([[-4, -13], [2, -24], [12, -21], [15, -13], [8, -17], [0, -16]], '#6a5068'); eyes(p, 7, -11, 5, 1.7, '#e8ff6a');
    p.line([[5, -5], [12, -6]], '#2a1a20', 1.4);
    limb(p, [2, -5], [9, 1 + b], [15, -1], '#a8b49a', 4.4); p.poly([[14, -1], [23, -9], [20, 1]], '#dfe6f0'); p.c.restore(); } },
  runner: { h: 24, draw(p, t) {
    for (const s of [0, 1]) for (let i = 0; i < 3; i++) { const q = (t + i / 3 + s * .5) % 1, sw = Math.cos(q * TAU) * 5, up = Math.max(0, -Math.sin(q * TAU)) * 5, x = -7 + i * 7, col = s ? '#e8883a' : '#8a4a22';
      p.line([[x, 3], [x + (i - 1) * 4 + sw * .5 - 2, -5 - up + (s ? 4 : 0)], [x + (i - 1) * 7 + sw, s ? 14 - up : 10 - up]], col, 3); }
    p.ell(-7, 1, 11, 8, p.lg(-18, -8, 2, 9, ['#ffc870', '#e07a2a', '#7a3410']), null, 0, -.15); for (const x of [-12, -7, -2]) p.poly([[x - 3, -5], [x - 1, -13], [x + 2, -6]], '#ffe0a0');
    p.ell(8, 0, 8, 6.6, p.ball ? '#c85a20' : '#c85a20'); p.ball(9, -1, 7, '#e8742a'); eyes(p, 9, -2, 5, 1.8, '#fff6c8');
    for (const s of [-1, 1]) p.curve([14, 2], [20, 3 + s * 6], [23, 2 + s * 2 + Math.sin(t * TAU * 2) * 1.5], '#f4e0c0', 2.2);
    p.curve([9, -7], [10, -18], [18, -16 + Math.sin(t * TAU) * 2], '#8a3a14', 1.6); } },
  tank: { h: 40, draw(p, t) { const b = Math.abs(Math.sin(t * TAU)) * 1.2;
    legs(p, t, 3, 7, 9, '#56607a', 8); p.c.save(); p.c.translate(0, -b);
    p.rr(-18, -19, 27, 26, 9, p.lg(-18, -19, 9, 7, ['#a8b8d0', '#66769a', '#323c58']));
    for (const x of [-13, -3]) p.poly([[x - 4, -18], [x - 1, -28], [x + 3, -18]], '#dfe8f4');
    p.rr(-9, -28, 17, 15, 6, p.cyl(-9, 8, '#8494b4')); p.rr(-3, -23, 12, 4, 2, '#0a1018'); p.rr(1, -22, 7, 2.2, 1, '#6ae8ff'); p.glow(4, -21, 9, '#4ac8ff', .7);
    p.poly([[4, -22], [21, -18], [20, 4], [12, 13], [3, 7]], p.lg(4, -22, 21, 13, ['#e4ecf8', '#8a9ab8', '#46506c']));
    p.poly([[7, -18], [18, -15], [17, 2], [12, 8], [6, 4]], null, '#38425e', 1.6); p.poly([[12, -12], [16, -5], [12, 2], [8, -5]], '#6ae8ff', '#20304a', 1);
    p.c.restore(); } },
  swarm: { h: 30, draw(p, t) { const y = -7 + Math.sin(t * TAU) * 2.4, f = Math.sin(t * TAU * 2);
    for (const s of [-1, 1]) { p.ell(-4 + s * 2, y - 8 - f * 3 * s, 4.6, 10, s < 0 ? '#c8a8ec' : '#e8d4ff', '#5a3a80', .8, -.7 + s * .35 + f * .35); }
    p.ell(-6, y + 3, 7, 5.6, p.lg(-12, y - 2, 0, y + 9, ['#e07ac8', '#8a2e7a', '#3a0e34']), null, 0, .4); p.line([[-9, y - 1], [-6, y + 8]], '#3a0e34', 1.4);
    p.ball(3, y, 6.6, '#a84496'); eyes(p, 3, y - 1, 5, 1.8, '#fff2a0');
    p.line([[-10, y + 6], [-15, y + 11]], '#f4d0ea', 1.6);
    for (const x of [-4, 1, 5]) p.line([[x, y + 5], [x - 1, y + 10 + f]], '#4a1844', 1.4); } },
  regen: { h: 38, draw(p, t) { const b = Math.abs(Math.sin(t * TAU)) * 1.5, sw = Math.sin(t * TAU) * 4;
    legs(p, t, 4, 6, 9, '#3a7a52', 7.5); p.c.save(); p.c.translate(0, -b);
    limb(p, [-9, -9], [-16 - sw * .3, 0], [-12 - sw, 10], '#3e8a58', 7, 'fist');
    p.c.beginPath(); p.c.moveTo(-13, 6); p.c.bezierCurveTo(-20, -20, 0, -27, 11, -15); p.c.quadraticCurveTo(15, -2, 7, 8); p.c.closePath(); p.c.fillStyle = p.lg(-12, -20, 10, 8, ['#a8e89a', '#4fa468', '#1e5238']); p.c.fill();
    for (const [x, y, r] of [[-11, -15, 5], [-4, -20, 6], [-14, -7, 3.6]]) p.ball(x, y, r, '#6a9a2a');
    p.circ(-4, -26, 2, '#ffd0e8'); p.circ(-13, -18, 1.6, '#ffd0e8');
    p.ball(8, -11, 9, '#74c47c'); for (const x of [5, 13]) p.poly([[x - 1.8, -5], [x + .5, -12], [x + 2, -5]], '#f4ecd4'); eyes(p, 8, -14, 6, 1.6, '#ff8a4a'); p.line([[3, -18], [15, -17]], '#1e4a30', 2.6);
    limb(p, [6, -5], [15 + sw * .3, 2], [12 + sw, 11], '#5cb070', 7.5, 'fist'); p.c.restore(); } },
  shield: { h: 38, draw(p, t) { const b = Math.abs(Math.sin(t * TAU)) * 1.4;
    legs(p, t, 5, 4, 8, '#2e3a66', 5); p.c.save(); p.c.translate(0, -b);
    p.poly([[-12, 10], [-9, -10], [-1, -16], [7, -9], [9, 10], [2, 7], [-5, 11]], p.lg(-12, -14, 9, 10, ['#7a96e8', '#3e54a0', '#1a2450']));
    p.c.beginPath(); p.c.moveTo(-9, -10); p.c.quadraticCurveTo(-7, -28, 4, -27); p.c.quadraticCurveTo(12, -22, 10, -10); p.c.quadraticCurveTo(1, -6, -9, -10); p.c.fillStyle = p.lg(-8, -28, 10, -8, ['#9ab4f8', '#4a62b4', '#222e60']); p.c.fill();
    p.ell(4, -15, 6, 6.4, '#070a1a'); eyes(p, 3, -16, 4.6, 1.5, '#cfe8ff');
    p.line([[-1, -4], [10, -2]], '#c8d4f4', 3);
    p.c.beginPath(); p.c.arc(2, -8, 19, -.95, .95); p.st('#4a78ff', 5.5); p.c.beginPath(); p.c.arc(2, -8, 19, -.9, .9); p.st('#dceaff', 2);
    p.glow(21, -8, 13, '#5f8cff', .75); p.ball(20, -8 + Math.sin(t * TAU) * 3, 2.6, '#8fb4ff'); p.c.restore(); } },
  splitter: { h: 34, draw(p, t) { const w = Math.sin(t * TAU);
    for (const x of [-10, -3, 5, 11]) p.ell(x + (x % 2 ? w : -w) * 2, 12, 4.6, 3, '#7a1e30');
    p.ell(-7, -2 + w, 11.5 + w, 12.5 - w, p.lg(-18, -14, 4, 11, ['#ff9a90', '#d0404e', '#661022']));
    p.ell(8, -4 - w, 11.5 - w, 12.5 + w, p.lg(-2, -17, 20, 9, ['#ffaaa0', '#d84a54', '#6a1224']));
    p.line([[2, -15], [-1, -8], [3, -2], [-1, 5], [1, 10]], '#ffe0c0', 2.2);
    eyes(p, -11, -5 + w, 6, 1.9, '#fff6a0'); eyes(p, 8, -8 - w, 6, 1.9, '#fff6a0');
    p.curve([-11, 3], [-7, 7], [-3, 3], '#3a0410', 2); p.curve([7, 1], [11, -2], [15, 1], '#3a0410', 2); } },
  shard: { h: 24, draw(p, t) { const h = Math.abs(Math.sin(t * TAU)) * 7, sq = h < 1.5 ? 2 : 0;
    p.ell(0, 8 - h, 9 + sq, 8.5 - sq, p.lg(-9, -h, 9, 16 - h, ['#ffb0a8', '#e05a62', '#7a1c30']));
    p.poly([[-7, 3 - h], [-9, -6 - h], [-1, 1 - h]], '#e8707a'); eyes(p, -1, 5 - h, 6, 2.1, '#fff6a0'); p.curve([0, 11 - h], [3, 13 - h], [6, 10 - h], '#3a0410', 1.4); } },
  support: { h: 46, draw(p, t) { const b = Math.sin(t * TAU) * 1.2;
    legs(p, t, 6, 3.5, 6, '#3a5a5a', 4); p.c.save(); p.c.translate(0, -Math.abs(b));
    p.line([[13, 12], [13, -29]], '#c8c0b0', 2.6); orb(p, 13, -33, 5.4, '#e4ecd8', '#6affd0'); p.glow(13, -33, 14, '#4affc8', .65 + b * .1);
    p.poly([[-13, 12], [-7, -12], [0, -17], [7, -10], [11, 12], [4, 9], [-3, 13]], p.lg(-12, -16, 10, 12, ['#eef4e4', '#a8c4b4', '#4a6a68']));
    p.line([[-1, -10], [-1, 9]], '#2e6a62', 3.4); for (const y of [-6, 0, 6]) p.circ(-1, y, 1.2, '#6affd0');
    p.c.beginPath(); p.c.moveTo(-9, -12); p.c.quadraticCurveTo(-7, -26, 2, -40); p.c.quadraticCurveTo(10, -25, 9, -12); p.c.quadraticCurveTo(0, -8, -9, -12); p.c.fillStyle = p.lg(-8, -38, 9, -10, ['#f8fcee', '#b8d4c4', '#587a76']); p.c.fill();
    p.ell(3, -17, 4.8, 5.8, '#06140f'); eyes(p, 1.6, -18, 4, 1.4, '#6affd0');
    limb(p, [3, -5], [9, -3], [13, -8], '#c8dccc', 4, 'fist'); p.c.restore(); } },

  colossus: { h: 70, boss: true, draw(p, t, rage) { const b = Math.abs(Math.sin(t * TAU)) * 2.4, core = rage ? '#ff3a1a' : '#ff8a3a', sw = Math.sin(t * TAU) * 6;
    legs(p, t, 2, 13, 12, '#4a546e', 14); p.c.save(); p.c.translate(0, -b - 5);
    limb(p, [-19, -24], [-32 - sw * .3, -10], [-27 - sw, 8], '#525e7a', 13, 'fist');
    p.poly([[-26, -34], [-8, -42], [14, -40], [26, -30], [19, 4], [-17, 6]], p.lg(-24, -40, 22, 6, ['#c0cce0', '#6a7694', '#262e46']));
    for (const [x, y] of [[-20, -30], [-16, -2], [17, -28], [13, -2]]) p.ball(x, y, 2.4, '#c8d0e0');
    p.circ(2, -18, 11, '#1a0a0c'); p.ball(2, -18, 8, core); p.glow(2, -18, 24, core, .85);
    for (let i = -1; i < 2; i++) p.line([[i * 5 + 2, -28], [i * 5 + 2, -8]], '#323a54', 2.6);
    p.rr(-4, -54, 21, 17, 6, p.cyl(-4, 17, '#8290ae')); p.rr(3, -48, 15, 4.6, 2, '#140608'); p.rr(6, -47, 11, 2.6, 1, core); p.glow(12, -46, 12, core, .9);
    for (const s of [-1, 1]) p.poly([[6 + s * 8, -52], [6 + s * 20, -66], [6 + s * 12, -46]], p.cyl(-14, 26, '#8a5a4a'));
    p.ball(-21, -32, 11, '#7482a0'); p.ball(21, -30, 11, '#8a98b6'); for (const x of [-23, 23]) p.poly([[x - 4, -39], [x, -51], [x + 4, -39]], '#dfe6f4');
    if (rage) { p.line([[-12, -34], [-6, -24], [-13, -14], [-8, 0]], '#ff7a2f', 2.4); p.line([[15, -34], [12, -20], [18, -10]], '#ff7a2f', 2.4); }
    limb(p, [19, -24], [33 + sw * .3, -8], [28 + sw, 9], '#6a7896', 14, 'fist'); p.c.restore(); } },
  brood: { h: 58, boss: true, draw(p, t, rage) {
    for (const s of [0, 1]) for (let i = 0; i < 4; i++) { const q = (t + i * .25 + s * .5) % 1, sw = Math.cos(q * TAU) * 6, up = Math.max(0, -Math.sin(q * TAU)) * 8, d = i < 2 ? -1 : 1, x = -14 + i * 9;
      p.line([[x, -10], [x + d * 17 + sw * .4, -30 - up + (s ? 9 : 0)], [x + d * 27 + sw, s ? 15 - up : 6 - up]], s ? '#7a2458' : '#3c0c2e', 5.4);
      p.circ(x + d * 17 + sw * .4, -30 - up + (s ? 9 : 0), 3, s ? '#c05090' : '#62204a'); }
    const br = Math.sin(t * TAU) * 1.4;
    p.ell(-13, -14, 23 + br, 20 - br, p.lg(-34, -34, 8, 6, ['#f08cc0', '#a8347a', '#380a28']), null, 0, -.2);
    for (const [x, y, r] of [[-24, -20, 4.6], [-13, -26, 3.6], [-22, -6, 3.2], [-7, -15, 3]]) { p.ball(x, y, r, rage ? '#d8ff6a' : '#ffd0ea'); p.circ(x, y, r * .35, '#4a1234'); }
    p.ball(12, -8, 13, '#8a2a62');
    for (const [x, y, r] of [[13, -13, 2.6], [20, -12, 2.6], [10, -7, 1.6], [23, -6, 1.6]]) { p.circ(x, y, r + 1, '#14040c'); p.circ(x, y, r, rage ? '#ff4a3a' : '#ffe27a'); p.circ(x - .7, y - .7, .7, '#fff'); }
    for (const s of [-1, 1]) p.curve([20, -1], [29 + s * 4, 4], [21 + s * 5, 11 + Math.sin(t * TAU * 2) * 2], '#f4e4d0', 3.4);
    p.poly([[4, -19], [8, -31], [12, -22], [17, -32], [19, -19]], '#e8c8dc'); } },
  shade: { h: 68, boss: true, draw(p, t, rage) { const f = Math.sin(t * TAU) * 3, col = rage ? '#d05aff' : '#8a7bff', c = p.c;
    p.glow(0, -20, 44, col, .45); c.save(); c.translate(0, f - 4);
    c.beginPath(); c.moveTo(-10, -40); c.bezierCurveTo(-32, -28, -22, -4, -30, 12); for (let i = 1; i <= 7; i++) c.lineTo(-30 + i * 7.6, (i % 2 ? 2 : 15) + Math.sin(t * TAU + i) * 3); c.bezierCurveTo(17, -4, 27, -28, 10, -40); c.closePath();
    c.fillStyle = p.lg(-22, -40, 20, 14, ['#b8acff', '#4a38a0', '#140c36']); c.fill();
    for (const s of [-1, 1]) { p.curve([s * 14, -28], [s * 32, -20], [s * 27, -5 + Math.sin(t * TAU + s) * 4], '#5a48b0', 7); for (let i = -1; i < 2; i++) p.line([[s * 27, -6], [s * 30 + i * 3, 5]], '#e4dcff', 1.8); }
    p.ball(0, -40, 13, '#6a5ac8'); p.ell(2, -38, 9, 10, '#060312'); eyes(p, -1, -40, 8, 2.2, rage ? '#ff6ad0' : '#e8f4ff');
    p.poly([[-12, -48], [-14, -64], [-7, -55], [-2, -68], [3, -55], [11, -65], [13, -48], [0, -52]], p.cyl(-14, 13, '#c8d0e8')); p.circ(0, -55, 2.4, col);
    p.poly([[-6, -20], [0, -27], [6, -20], [0, -10]], '#140c36'); p.ball(0, -19, 3.6, col); c.restore();
    for (let i = 0; i < 4; i++) { const q = t * TAU + i * TAU / 4; p.ball(Math.cos(q) * 36, -22 + Math.sin(q) * 11, 3, col); } } },
  devourer: { h: 72, boss: true, draw(p, t, rage) { const f = Math.sin(t * TAU) * 3;
    p.glow(0, -24, 52, rage ? '#ff5a1a' : '#ff2a5a', .45);
    for (let i = 0; i < 5; i++) { const x = -22 + i * 11, s = Math.sin(t * TAU + i * 1.4) * 7; p.curve([x * .6, -8 + f], [x + s, 8], [x * 1.3 - s, 15], '#5a0c28', 6.5); p.curve([x * .6, -8 + f], [x + s - 1, 8], [x * 1.3 - s, 15], '#c83a5a', 2.2); }
    p.c.save(); p.c.translate(0, -28 + f);
    for (let i = 0; i < 11; i++) { const a = i * TAU / 11 + Math.sin(t * TAU) * .12; p.poly([[Math.cos(a - .2) * 25, Math.sin(a - .2) * 25], [Math.cos(a) * (i % 2 ? 39 : 44), Math.sin(a) * (i % 2 ? 39 : 44)], [Math.cos(a + .2) * 25, Math.sin(a + .2) * 25]], p.cyl(-44, 44, '#d8c8d0')); }
    p.ball(0, 0, 29, rage ? '#d8382a' : '#b82448');
    for (const [x, y] of [[-17, -15], [-22, 2], [17, -17]]) { p.circ(x, y, 4.4, '#20040c'); p.circ(x, y, 3, '#ffe27a'); p.circ(x + 1, y, 1.2, '#14040a'); }
    p.ell(3, -5, 16, 14, '#f8eee4'); p.circ(7, -5, 9.6, rage ? '#ff5a1a' : '#ff9a2a'); p.ell(8, -5, 2.6 + Math.abs(Math.sin(t * TAU)), 8.6, '#14040a'); p.circ(4, -9, 2.4, '#fff');
    p.curve([-12, -16], [4, -26], [20, -14], '#6a0c24', 5);
    p.c.beginPath(); p.c.moveTo(-17, 12); p.c.quadraticCurveTo(3, 34, 23, 10); p.c.quadraticCurveTo(3, 18, -17, 12); p.c.fillStyle = '#20040c'; p.c.fill();
    for (let i = 0; i < 6; i++) { const x = -13 + i * 6.4; p.poly([[x, 14], [x + 2.4, 20], [x + 4.6, 14.5]], '#f4ecd4'); }
    p.c.restore(); } }
};

/* opt: {t: walk phase 0..1, rage: boss enrage} */
function drawEnemy(c, type, t, opt) {
  const u = UNIT[type]; t = (t % 1 + 1) % 1;
  const p = Pen(c), r = u.boss ? 30 : 15;
  const flying = type === 'swarm' || type === 'shade' || type === 'devourer';
  p.ell(1, 15, flying ? r * .7 : r, flying ? r * .22 : r * .34, '#0009');
  const box = u.boss ? [-58, -84, 116, 108] : [-30, -50, 60, 70];
  outlined(c, box, g => { const q = Pen(g); g.save(); if (!u.boss) { const sc = type === 'swarm' ? .9 : 1.08; g.translate(0, 14); g.scale(sc, sc); g.translate(0, -14); } u.draw(q, t, opt && opt.rage); g.restore(); },
    { width: u.boss ? 1.9 : 1.45, rim: '#eef8ff', rimAlpha: .7 });
}
function enemyIcon(g, type, size) { const u = UNIT[type], k = size / (u.boss ? 96 : Math.max(46, u.h + 8)); g.scale(k, k); g.translate(0, (u.h - 14) / 2 - 1); drawEnemy(g, type, .12); }
/* on the board units are drawn smaller than in the codex, so towers stay the larger shapes */
UNIT.raven = { ...UNIT.runner, h: 30 }; UNIT.hound = { ...UNIT.runner }; UNIT.pavise = { ...UNIT.shield }; UNIT.jelly = { ...UNIT.support }; UNIT.watcher = { ...UNIT.support };
const unitScale = t => (UNIT[t].boss ? .84 : .7);
Object.assign(Art, { drawEnemy, enemyIcon, unitScale, unitHeight: t => UNIT[t].h * unitScale(t) });
})();
