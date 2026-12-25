'use strict';
/* === artpack: screens === commander portraits, title key art, relic cards, map thumbnails. */
(function(){
'use strict';
const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2, { Pen, shade, outlined, flame, skull, crystal, horns } = OMW;

/* ---------- commander portraits (waist up, 100 x 130) ---------- */
function bust(p, o) {
  p.c.beginPath(); p.c.moveTo(-42, 66); p.c.bezierCurveTo(-42, 18, -24, 8, 0, 8); p.c.bezierCurveTo(24, 8, 42, 18, 42, 66); p.c.closePath(); p.c.fillStyle = p.lg(-36, 8, 36, 66, [shade(o.coat, .32), o.coat, shade(o.coat, -.55)]); p.c.fill();
  p.poly([[-12, 10], [0, 30], [12, 10], [6, 6], [-6, 6]], shade(o.coat, -.35));
  p.rr(-7, -2, 14, 16, 5, shade(o.skin, -.25));
}
function face(p, o) {
  p.c.beginPath(); p.c.moveTo(-18, -26); p.c.bezierCurveTo(-19, -48, 19, -48, 18, -26); p.c.bezierCurveTo(17, -8, 8, 4, 0, 4); p.c.bezierCurveTo(-8, 4, -17, -8, -18, -26); p.c.fillStyle = p.lg(-16, -38, 16, 0, [shade(o.skin, .25), o.skin, shade(o.skin, -.3)]); p.c.fill();
  for (const s of [-1, 1]) { p.ell(s * 7.5, -22, 4, 2.8, '#fff8ee'); p.circ(s * 7.2, -22, 2.2, o.eye || '#2a1a14'); p.circ(s * 7.2 - .8, -22.8, .8, '#fff'); p.line([[s * 2.6, -27 + (o.brow || 0)], [s * 13, -29 - (o.brow || 0)]], o.hair || '#2a1a14', 2.8); }
  p.line([[0, -21], [-2.5, -13], [1.5, -12]], shade(o.skin, -.4), 1.5);
  p.curve([-6, -6], [0, -4 + (o.smile || 0)], [6, -6 - (o.smirk || 0)], '#5a2420', 2);
}
/* sleeve from the shoulder, then a mitt with a thumb, so no hand floats */
const arm = (p, o, sh, el, hand, r) => { p.line([sh, el, hand], shade(o.coat, -.4), 14); p.line([sh, el, hand], o.coat, 10); p.ell(hand[0], hand[1], r, r * .85, o.skin, shade(o.skin, -.5), 1.2); p.ell(hand[0] - r * .7, hand[1] - r * .45, r * .42, r * .34, o.skin, shade(o.skin, -.5), 1); };
const P = {
  alchemist(p) { const o = { coat: '#3e6a3a', skin: '#c89068', hair: '#e8e0d0', brow: -1, smirk: 3, eye: '#3a6a20' };
    bust(p, o); p.line([[-26, 16], [18, 66]], '#6a4428', 8); for (const [x, y] of [[-17, 27], [-8, 38], [1, 49]]) { p.rr(x - 4, y - 4, 8, 13, 3, p.lg(x - 4, y, x + 4, y + 8, ['#e4ff9a', '#4a9a1c']), '#1a2a10', 1); p.rr(x - 2.5, y - 8, 5, 5, 1, '#c99a4e'); }
    face(p, o); p.c.beginPath(); p.c.moveTo(-19, -24); p.c.bezierCurveTo(-28, -54, -4, -62, 3, -50); p.c.bezierCurveTo(16, -62, 30, -40, 18, -24); p.c.bezierCurveTo(18, -40, 2, -42, -2, -37); p.c.bezierCurveTo(-10, -42, -18, -36, -19, -24); p.c.fillStyle = p.lg(-20, -56, 18, -28, ['#ffffff', '#c8c0b0']); p.c.fill();
    p.line([[-19, -39], [19, -39]], '#5a3a22', 3.4); for (const s of [-1, 1]) { p.circ(s * 8, -40, 6.6, '#c99a4e'); p.circ(s * 8, -40, 4.4, p.lg(-4, -44, 4, -36, ['#e8fff0', '#5ac87a'])); }
    arm(p, o, [27, 24], [36, 52], [29, 45], 8); p.ball(31, 28, 11, '#6ac82a'); p.rr(28, 11, 6, 9, 2, '#c8e8d0'); p.glow(31, 28, 24, '#8ee04a', .7); p.ell(29, 40, 7, 4.6, o.skin, shade(o.skin, -.5), 1); },
  engineer(p) { const o = { coat: '#3a5a7a', skin: '#8a5a40', hair: '#1a1014', brow: 1, smile: 2 };
    bust(p, o); for (const s of [-1, 1]) p.line([[s * 20, 14], [s * 15, 66]], '#8a5a30', 7); p.rr(-16, 40, 32, 26, 4, '#5a3a22'); p.ball(0, 30, 7, '#4ac8ff'); p.glow(0, 30, 18, '#4ac8ff', .8); p.circ(0, 30, 9, null, '#c99a4e', 2.4);
    face(p, o); p.c.beginPath(); p.c.moveTo(-20, -22); p.c.bezierCurveTo(-26, -58, 24, -58, 20, -24); p.c.bezierCurveTo(12, -40, -8, -36, -20, -22); p.c.fillStyle = '#241418'; p.c.fill(); p.ball(17, -48, 10, '#2e1a1e');
    p.rr(-20, -41, 40, 8, 3, '#6a4428'); for (const s of [-1, 1]) { p.circ(s * 9, -37, 6, '#c99a4e'); p.circ(s * 9, -37, 3.8, '#8fe0ff'); }
    arm(p, o, [-26, 22], [-38, 52], [-28, 42], 7.5); p.c.save(); p.c.translate(-32, 30); p.c.rotate(-.5); p.rr(-3, -6, 6, 40, 3, p.cyl(-3, 3, '#a8b4c8')); p.circ(0, -10, 9, p.cyl(-9, 9, '#c8d4e8')); p.poly([[-4, -20], [4, -20], [3, -9], [-3, -9]], '#201c2c'); p.c.restore(); p.ell(-28, 41, 7, 5.6, o.skin, shade(o.skin, -.5), 1.2); },
  merchant(p) { const o = { coat: '#7a2a4a', skin: '#e0b088', hair: '#5a3418', smile: 4, smirk: 1 };
    bust(p, o); p.c.beginPath(); p.c.moveTo(-22, 12); p.c.quadraticCurveTo(0, 30, 22, 12); p.st('#e8dcc0', 9); p.c.beginPath(); p.c.moveTo(-17, 20); p.c.quadraticCurveTo(0, 50, 17, 20); p.st('#ffd24a', 3); p.ball(0, 38, 6, '#ffc83a');
    face(p, o); for (const s of [-1, 1]) p.curve([0, -9], [s * 8, -13], [s * 16, -5], o.hair, 4.6); p.poly([[-7, 0], [0, 14], [7, 0], [0, 3]], o.hair);
    p.ell(0, -40, 29, 9, p.lg(-28, -44, 28, -34, ['#b04870', '#5a1a34'])); p.ball(1, -49, 17, '#8a2a4e'); p.line([[-15, -43], [17, -43]], '#ffd24a', 3); p.curve([14, -52], [36, -68], [38, -44], '#f4ecd4', 5); p.circ(12, -45, 3.4, '#6affd0');
    arm(p, o, [28, 22], [40, 50], [30, 56], 8); for (let i = 0; i < 5; i++) p.ell(28, 52 - i * 4.4, 11, 4, i % 2 ? '#ffd24a' : '#f0b420', '#6a4204', 1); p.ell(31, 55, 8, 5, o.skin, shade(o.skin, -.5), 1.2); },
  marshal(p) { const o = { coat: '#56607a', skin: '#b87a58', hair: '#d8d4d0', brow: 2.4, smile: -3 };
    bust(p, o); p.poly([[-24, 18], [0, 28], [24, 18], [18, 66], [-18, 66]], p.lg(-24, 18, 24, 66, ['#dfe6f4', '#7a86a0', '#3a4256'])); p.poly([[0, 34], [9, 43], [0, 56], [-9, 43]], '#b3202e', '#ffcf7a', 1.6);
    for (const s of [-1, 1]) { p.ball(s * 33, 22, 15, '#9aa4bc'); p.poly([[s * 30, 10], [s * 36, -6], [s * 40, 12]], '#dfe6f4'); }
    face(p, o); p.line([[11, -34], [7, -12]], '#7a3a30', 1.6); p.c.beginPath(); p.c.moveTo(-14, -9); p.c.quadraticCurveTo(0, -15, 14, -9); p.c.quadraticCurveTo(11, 8, 0, 10); p.c.quadraticCurveTo(-11, 8, -14, -9); p.c.fillStyle = '#c8c4c0'; p.c.fill(); p.line([[-6, -5], [6, -5]], '#5a2a24', 2);
    p.c.beginPath(); p.c.moveTo(-23, -18); p.c.bezierCurveTo(-28, -62, 28, -62, 23, -18); p.c.lineTo(16, -20); p.c.lineTo(15, -34); p.c.quadraticCurveTo(0, -40, -15, -34); p.c.lineTo(-16, -20); p.c.closePath(); p.c.fillStyle = p.lg(-22, -54, 22, -22, ['#eef3fc', '#8a96b0', '#3a4256']); p.c.fill();
    p.rr(-18, -39, 36, 5, 2, '#c99a4e'); p.c.beginPath(); p.c.moveTo(-4, -52); p.c.quadraticCurveTo(14, -78, 34, -56); p.c.quadraticCurveTo(14, -62, 8, -50); p.c.fillStyle = '#d8424e'; p.c.fill(); },
  sunpriest(p) { const o = { coat: '#c8a860', skin: '#7a4a32', hair: '#2a1808', brow: -.5, smile: 3, eye: '#8a5a08' };
    p.glow(0, -28, 62, '#ffd24a', .55); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; p.poly([[Math.cos(a - .08) * 29, -28 + Math.sin(a - .08) * 29], [Math.cos(a) * (i % 2 ? 42 : 50), -28 + Math.sin(a) * (i % 2 ? 42 : 50)], [Math.cos(a + .08) * 29, -28 + Math.sin(a + .08) * 29]], '#ffcf4a'); }
    p.circ(0, -28, 31, null, '#e8a820', 4);
    bust(p, o); p.poly([[-9, 8], [9, 8], [13, 66], [-13, 66]], '#f4ecd4'); p.ball(0, 32, 8, '#ffc83a'); for (const y of [46, 56]) p.poly([[0, y - 4], [4, y], [0, y + 4], [-4, y]], '#c8841a');
    face(p, o); p.c.beginPath(); p.c.moveTo(-18, -26); p.c.bezierCurveTo(-22, -52, 22, -52, 18, -26); p.c.quadraticCurveTo(0, -44, -18, -26); p.c.fillStyle = '#f4ecd4'; p.c.fill(); p.line([[-16, -34], [0, -42], [16, -34]], '#c99a4e', 3); p.ball(0, -42, 4.6, '#ff8a2a'); p.circ(0, -33, 1.8, '#ffd24a'); },
  tempest(p) { const o = { coat: '#2a6a6e', skin: '#e4bc9c', hair: '#e8fffa', brow: 1, smirk: 2.5, eye: '#1a8a80' };
    for (const [y, x] of [[-34, -44], [-8, -48], [12, -46]]) p.curve([x, y], [x + 30, y - 14], [x + 90, y + 2], '#bff8e855', 4);
    p.c.beginPath(); p.c.moveTo(-10, -44); p.c.bezierCurveTo(34, -68, 36, -18, 52, -26); p.c.bezierCurveTo(40, 4, 24, -6, 30, 14); p.c.bezierCurveTo(12, 0, 16, -28, -10, -44); p.c.fillStyle = p.lg(-10, -50, 46, 0, ['#ffffff', '#8ae0d4']); p.c.fill();
    bust(p, o); p.c.beginPath(); p.c.moveTo(-16, 8); p.c.quadraticCurveTo(0, 20, 16, 8); p.st('#bff8e8', 8); p.c.beginPath(); p.c.moveTo(12, 14); p.c.bezierCurveTo(34, 24, 30, 36, 50, 34); p.st('#8fe8d8', 8);
    face(p, o); p.c.beginPath(); p.c.moveTo(-20, -18); p.c.bezierCurveTo(-30, -54, 14, -60, 20, -30); p.c.bezierCurveTo(6, -46, -2, -34, -12, -32); p.c.quadraticCurveTo(-13, -22, -20, -18); p.c.fillStyle = p.lg(-22, -52, 16, -24, ['#ffffff', '#9ae8dc']); p.c.fill();
    p.line([[-12, -17], [-5, -15]], '#2a8a80', 1.6); p.line([[-33, 66], [-36, -20]], '#5a4a3a', 4); arm(p, o, [-24, 22], [-42, 46], [-34, 34], 7); for (let i = 0; i < 4; i++) { p.c.save(); p.c.translate(-36, -28); p.c.rotate(i * TAU / 4 + .5); p.poly([[2, -2], [17, -7], [16, 2]], '#bff8e8'); p.c.restore(); } p.ball(-36, -28, 4, '#c99a4e'); },
  necromancer(p) { const o = { coat: '#3a2e56', skin: '#c8c0c8', hair: '#2a1a3a', brow: 2, smile: -2, smirk: 2, eye: '#8a5cf0' };
    p.glow(0, -20, 56, '#8a6aff', .4);
    p.c.beginPath(); p.c.moveTo(-30, 14); p.c.bezierCurveTo(-40, -44, -18, -66, 0, -68); p.c.bezierCurveTo(18, -66, 40, -44, 30, 14); p.c.closePath(); p.c.fillStyle = p.lg(-30, -60, 30, 10, ['#6a569a', '#342650', '#140c24']); p.c.fill();
    bust(p, o); face(p, o); p.poly([[-18, -30], [-9, -38], [0, -32], [9, -38], [18, -30], [16, -44], [0, -50], [-16, -44]], '#1c1030');
    for (const s of [-1, 1]) { p.line([[s * 11, -17], [s * 9, -9]], '#7a5a9a', 1.6); skull(p, s * 30, 24, 9, '#e8e0c8', '#b8a8ff'); }
    skull(p, 0, 30, 6, '#e8e0c8', '#b8a8ff'); p.line([[-18, 16], [0, 27], [18, 16]], '#c99a4e', 1.8);
    p.glow(27, 48, 22, '#a892ff', .9); arm(p, o, [27, 24], [40, 50], [27, 52], 8); flame(p, 27, 46, 7, 18, ['#6a3cd8', '#a892ff', '#efe8ff'], .3); }
};
const cache = {};
Art.portrait = function (id) {
  if (cache[id]) return cache[id];
  const cv = document.createElement('canvas'); cv.width = 300; cv.height = 390;
  const c = cv.getContext('2d'), p = Pen(c), col = OMW.COMMANDERS[id].color;
  const g = c.createRadialGradient(150, 130, 10, 150, 190, 260); g.addColorStop(0, shade(col, -.35)); g.addColorStop(.6, shade(col, -.78)); g.addColorStop(1, '#0c0a12'); c.fillStyle = g; c.fillRect(0, 0, 300, 390);
  for (let i = 0; i < 12; i++) { const a = -Math.PI + i * Math.PI / 11; p.poly([[150, 150], [150 + Math.cos(a - .06) * 320, 150 + Math.sin(a - .06) * 320], [150 + Math.cos(a + .06) * 320, 150 + Math.sin(a + .06) * 320]], col + '18'); }
  c.save(); c.translate(150, 225); c.scale(3, 3);
  outlined(c, [-55, -82, 110, 150], x => P[id](Pen(x)), { width: 1.5, rim: shade(col, .6), rimAlpha: .75 });
  c.restore();
  return (cache[id] = cv.toDataURL());
};

/* ---------- title key art ---------- */
Art.keyart = function (c, W, H) {
  const p = Pen(c), rng = new OMW.Rng(5), k = Math.max(.6, Math.min(W / 844, H / 390)), top = H - 74 * k;
  c.fillStyle = p.lg(0, 0, 0, H, ['#0a0918', '#1c1434', '#4a2438', '#8a3a24']); c.fillRect(0, 0, W, H);
  for (let i = 0; i < 130; i++) p.circ(rng.next() * W, rng.next() * H * .55, rng.next() * 1.1 + .2, `rgba(235,228,255,${.2 + rng.next() * .6})`);
  const mx = W * .13, my = H * .2; p.glow(mx, my, 110 * k, '#8a9aff', .4); p.ball(mx, my, 27 * k, '#dfe4ff'); p.circ(mx - 8 * k, my + 5 * k, 6 * k, '#b8c0e455'); p.circ(mx + 9 * k, my - 7 * k, 4 * k, '#b8c0e455');
  /* two ranks of citadel towers */
  [['#2a1c38', 1.25, 92], ['#171024', 1, 40]].forEach(([col, sc, lift], layer) => {
    for (let x = -20; x < W + 40; x += 58 * k * sc) {
      const h = (30 + rng.next() * 88) * k * sc, w = (30 + rng.next() * 12) * k * sc, y = top - lift * k * (layer ? .2 : .5) - h;
      c.fillStyle = col; c.fillRect(x, y, w, H - y);
      if (rng.chance(.6)) p.poly([[x - 5 * k, y], [x + w / 2, y - (28 + rng.next() * 22) * k], [x + w + 5 * k, y]], col); else for (let i = 0; i < 3; i++) c.fillRect(x + i * w * .38, y - 7 * k, w * .24, 8 * k);
      for (let i = 0; i < 2; i++) if (rng.chance(.55)) p.rr(x + w * (.2 + i * .45), y + (10 + rng.next() * 22) * k, 3.5 * k, 8 * k, 1.7 * k, '#ffbc5ac0');
    }
    p.glow(W * (layer ? .78 : .3), top, 190 * k, '#ff6a2a', .2);
  });
  /* rampart */
  for (let row = 0, y = top; y < H; row++, y += 17 * k) for (let x = -(row % 2) * 23 * k; x < W; x += 46 * k) p.rr(x + 1, y + 1, 46 * k - 2, 17 * k - 2, 3 * k, p.lg(0, y, 0, y + 17 * k, [shade('#3a3446', rng.next() * .14), '#1c1826']));
  for (let x = 4; x < W; x += 34 * k) p.rr(x, top - 12 * k, 21 * k, 14 * k, 2.5 * k, p.lg(0, top - 12 * k, 0, top, ['#6a6078', '#2c2838']));
};

/* ---------- relic cards: the emblem sits on a struck medallion ---------- */
const baseCard = Art.card;
Art.card = function (id, tags) {
  const a = Art.TAGCOL[tags[0]] || '#cccccc';
  const rays = Array.from({ length: 16 }, (_, i) => { const q = i * TAU / 16, r = i % 2 ? 39 : 47; return `M${(100 + Math.cos(q - .09) * 31).toFixed(1)} ${(62 + Math.sin(q - .09) * 31).toFixed(1)}L${(100 + Math.cos(q) * r).toFixed(1)} ${(62 + Math.sin(q) * r).toFixed(1)}L${(100 + Math.cos(q + .09) * 31).toFixed(1)} ${(62 + Math.sin(q + .09) * 31).toFixed(1)}Z`; }).join('');
  const medal = `<path d="${rays}" fill="#d9a85c" stroke="#160c06" stroke-width="2"/><circle cx="100" cy="62" r="33" fill="#c99a4e" stroke="#160c06" stroke-width="3"/><circle cx="100" cy="62" r="27" fill="#1b1526" stroke="#f4d89a" stroke-width="1.6"/><circle cx="100" cy="62" r="24" fill="${a}" opacity=".22"/>` +
    Art.glyph(tags[0], '#050308', 80, 43, 42) + Art.glyph(tags[0], a, 79, 41, 42) + `<path d="M80 46Q90 33 108 37" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>`;
  let s = baseCard.call(Art, id, tags);
  const badge = s.indexOf('<circle cx="140" cy="104"');
  return badge > 0 ? s.slice(0, badge) + medal + s.slice(badge) : s.replace('</svg>', medal + '</svg>');
};
})();
