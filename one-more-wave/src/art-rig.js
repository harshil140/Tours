'use strict';
/* === the seven commanders === one jointed figure, dressed after each portrait. Ground is y = 0, up is negative, about 112 units tall,
   facing right. Art.heroSheet(id) paints every animation once: a row per action, FR frames each. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2, INK = '#1b0f12', FR = 12, FW = 250, FH = 200, OX = 124, OY = 180, K = 1.25;
  const ROWS = ['idle', 'walk', 'strike', 'cast', 'fall'];
  const LOOK = {
    alchemist: { cloth: '#6c8a34', dark: '#33451c', trim: '#c08a3e', under: '#6a4a2c', leg: '#4a3524', skin: '#d69a6c', hair: '#b9b0a2', glow: '#a8ff3c', cape: '#4f6a26', coat: 1, wide: 1, arm: 'flask' },
    engineer: { cloth: '#8a5a34', dark: '#4a2e1e', trim: '#e0a850', under: '#33507e', leg: '#3c3240', skin: '#eab48a', hair: '#2c1f22', glow: '#58d0ff', cape: null, coat: 0, wide: .92, arm: 'wrench' },
    merchant: { cloth: '#7e3a86', dark: '#40194a', trim: '#f2bd48', under: '#efe2c4', leg: '#3a2438', skin: '#e2a274', hair: '#5a3420', glow: '#ffd24a', cape: null, coat: 1, wide: 1.3, arm: 'cane' },
    marshal: { cloth: '#b4bccb', dark: '#5c6478', trim: '#eab84c', under: '#b23232', leg: '#7c8598', skin: '#dda27a', hair: '#c4c0ba', glow: '#ffe9b0', cape: '#b32a2c', coat: 0, wide: 1.16, arm: 'sword' },
    sunpriest: { cloth: '#f3e6c8', dark: '#a98a58', trim: '#f0b534', under: '#d99a2e', leg: '#7a5a34', skin: '#c98e62', hair: '#cfc8ba', glow: '#ffdf6a', cape: '#e2cf9c', coat: 2, wide: 1, arm: 'sunstaff' },
    tempest: { cloth: '#2f8f92', dark: '#144650', trim: '#d5e2ea', under: '#274f8c', leg: '#26344e', skin: '#ecbd9c', hair: '#1d1f2e', glow: '#8ffcf0', cape: '#1f7076', coat: 2, wide: .9, arm: 'glaive' },
    necromancer: { cloth: '#6a3c96', dark: '#2e1748', trim: '#b99adf', under: '#231632', leg: '#1d1228', skin: '#b9b2b4', hair: '#e6e0e8', glow: '#c77cff', cape: '#45236a', coat: 2, wide: .96, arm: 'soulstaff' }
  };
  const mix = (a, b, t) => { const f = i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0'); return '#' + f(1) + f(3) + f(5); };
  const lite = (c, t) => mix(c, '#fff2d8', t), dim = (c, t) => mix(c, '#160a1c', t);
  /* value at time u along eased keys [time, value...] */
  const key = (u, ks) => { let i = 0; while (i < ks.length - 2 && u > ks[i + 1][0]) i++; const a = ks[i], b = ks[i + 1], q = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0]))), e = q * q * (3 - 2 * q); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * e); };
  const bend = (a, b, l1, l2, way) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(l1 + l2 - .01, Math.max(1, Math.hypot(dx, dy))), t = Math.atan2(dy, dx) + way * Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))); return [a[0] + Math.cos(t) * l1, a[1] + Math.sin(t) * l1]; };

  const STAFF = { sunstaff: 1, glaive: 1, soulstaff: 1, cane: 1 };
  /* where every joint wants to be */
  function pose(id, act, u) {
    const L = LOOK[id], staff = STAFF[L.arm], big = L.arm === 'sword', s = Math.sin(u * TAU);
    const rest = L.arm === 'flask' ? [17, -56, -1.35] : big ? [15, -47, -1.02] : L.arm === 'wrench' ? [17, -44, -.75] : [29, -48, -1.42];
    const p = { x: 0, y: 0, lean: .03, nod: 0, near: rest.slice(0, 2), a: rest[2], far: big ? null : [15, -45], fn: [-10, 0], ff: [11, 0], sway: s * 1.6, wind: 0, glow: .55 + s * .15, turn: 0, fade: 1, trail: 0 };
    if (act === 'idle') { p.y = s * 1.1; p.near[1] += s * 1.5; if (p.far) p.far[1] += s * 1.6; p.nod = s * .025; }
    else if (act === 'walk') {
      const foot = q => { q = (q % 1 + 1) % 1; return q < .55 ? [23 - q / .55 * 44, 0] : [-21 + (q - .55) / .45 * 44, -Math.sin((q - .55) / .45 * Math.PI) * 14]; };
      p.fn = foot(u); p.ff = foot(u + .5); p.y = -Math.abs(Math.sin(u * TAU)) * 3.4 + 1.6; p.lean = .15; p.wind = 1; p.sway = s * 3;
      p.near[0] += s * (staff ? 3 : 5); p.near[1] += Math.cos(u * 2 * TAU) * 1.2; p.a += .12 * s; if (p.far) p.far = [4 - s * 12, -45 - Math.abs(s) * 3];
    } else if (act === 'strike') {
      const w = u; /* the hit lands at .4 */
      if (L.arm === 'flask') { const h = key(w, [[0, ...rest], [.26, -22, -86, -2.4], [.42, 34, -78, -.3], [.62, 26, -46, .5], [1, ...rest]]); p.near = h.slice(0, 2); p.a = h[2]; [p.lean, p.x] = key(w, [[0, .03, 0], [.26, -.2, -5], [.42, .3, 7], [1, .03, 0]]); p.empty = w > .4 && w < .88; }
      else if (L.arm === 'glaive' || L.arm === 'soulstaff') { const h = key(w, [[0, ...rest], [.26, -4, -58, -1.95], [.42, 36, -62, -.5], [.62, 32, -56, -.6], [1, ...rest]]); p.near = h.slice(0, 2); p.a = h[2]; [p.lean, p.x] = key(w, [[0, .03, 0], [.26, -.14, -4], [.42, .2, 6], [1, .03, 0]]); p.glow = key(w, [[0, .6], [.3, 1.5], [.45, 1.7], [1, .6]])[0]; }
      else { const h = key(w, [[0, ...rest], [.26, -10, -94, -2.75], [.42, 33, -48, .42], [.6, 25, -32, .85], [1, ...rest]]); p.near = h.slice(0, 2); p.a = h[2]; [p.lean, p.x, p.y] = key(w, [[0, .03, 0, 0], [.26, -.2, -6, -2], [.42, .33, 11, 4], [.6, .28, 10, 4], [1, .03, 0, 0]]); p.trail = w > .3 && w < .66 ? 1 - Math.max(0, (w - .42) / .24) : 0; }
      const st = key(w, [[0, 11, -10], [.26, 9, -14], [.42, 25, -15], [.62, 24, -14], [1, 11, -10]]); p.ff = [st[0], w > .28 && w < .4 ? -5 : 0]; p.fn = [st[1], 0]; p.wind = key(w, [[0, 0], [.42, 1], [1, 0]])[0];
    } else if (act === 'cast') {
      const h = key(u, [[0, ...rest], [.34, 6, -92, staff ? -1.75 : -1.9], [.52, 31, -76, staff ? -1.1 : -.8], [.75, 30, -74, staff ? -1.15 : -.85], [1, ...rest]]); p.near = h.slice(0, 2); p.a = h[2]; if (p.far) p.far = key(u, [[0, 15, -45], [.34, -14, -62], [.52, 32, -58], [.75, 30, -58], [1, 15, -45]]);
      [p.lean, p.y, p.glow, p.wind] = key(u, [[0, .03, 0, .6, 0], [.34, -.16, -4, 2.2, .7], [.52, .2, 2, 2.6, 1], [.78, .16, 2, 1.4, .5], [1, .03, 0, .6, 0]]); p.empty = L.arm === 'flask' && u > .5 && u < .92;
    } else { /* fall backwards and lie still */
      [p.turn, p.x, p.y, p.nod] = key(u, [[0, 0, 0, 0, 0], [.18, .16, 4, 4, .3], [.36, -.3, -5, 8, -.2], [.7, -1.42, 0, 4, -.3], [.82, -1.34, 0, 2, -.2], [1, -1.42, 0, 4, -.25]]);
      p.fn = key(u, [[0, -10, 0], [.4, -2, 0], [.75, 4, -4], [1, 2, 0]]); p.ff = key(u, [[0, 11, 0], [.4, 16, -6], [.75, 12, -12], [1, 9, -2]]); const h = key(u, [[0, ...rest], [.36, 26, -70, -.4], [.75, 20, -30, .1], [1, 16, -26, .1]]); p.near = h.slice(0, 2); p.a = h[2]; if (p.far) p.far = key(u, [[0, 15, -45], [.4, 24, -76], [.8, -8, -40], [1, -8, -34]]); p.glow = .6 * (1 - u); p.drop = u > .45;
    }
    return p;
  }

  function figure(g, id, act, u) {
    const L = LOOK[id], p = pose(id, act, u), W = L.wide; g.lineCap = g.lineJoin = 'round';
    /* outlined shapes, lit from the upper left */
    const path = pts => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length;) { if (Array.isArray(pts[i])) { const q = pts[i++]; g.bezierCurveTo(...q); } else { g.lineTo(pts[i], pts[i + 1]); i += 2; } } };
    const paint = (col, y0, y1, w) => { const gr = g.createLinearGradient(-14, y0, 14, y1); gr.addColorStop(0, lite(col, .3)); gr.addColorStop(.45, col); gr.addColorStop(1, dim(col, .48)); g.strokeStyle = INK; g.lineWidth = w || 4.4; g.stroke(); g.fillStyle = gr; g.fill(); };
    const shape = (pts, col, y0, y1, w) => { path(pts); g.closePath(); paint(col, y0, y1, w); };
    const ball = (x, y, rx, ry, col, w, rot) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); paint(col, y - ry, y + ry, w); };
    const line = (pts, col, w) => { g.beginPath(); g.moveTo(...pts[0]); for (const q of pts.slice(1)) g.lineTo(...q); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
    const tube = (pts, col, w) => { line(pts, INK, w + 4.4); line(pts, dim(col, .28), w); g.save(); g.translate(-w * .13, -w * .13); line(pts, col, w * .62); g.restore(); };
    const light = (x, y, r, a) => { g.save(); g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, L.glow); q.addColorStop(.35, L.glow + '88'); q.addColorStop(1, L.glow + '00'); g.globalAlpha = Math.min(1, a); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
    const robe = L.coat === 2;

    g.save(); g.translate(p.x * .35, 0); if (p.turn) { const q = Math.min(1, Math.abs(p.turn) / 1.4); g.translate(-8 + q * 40, -4 - q * 12); g.rotate(p.turn); g.translate(8, 4); }
    const hip = [p.x * .55, -41 + p.y], sh = [hip[0] + Math.sin(p.lean) * 31, hip[1] - Math.cos(p.lean) * 31], head = [sh[0] + 3 + p.lean * 9, sh[1] - 17], sw = p.sway, wd = p.wind;
    const sN = [sh[0] - 7 * W, sh[1] + 5], sF = [sh[0] + 8 * W, sh[1] + 4];

    const weapon = () => {
      if (p.drop && L.arm !== 'flask') return; g.save(); g.translate(...p.near); g.rotate(p.a);
      const pole = (a, b, col, w) => tube([[a, 0], [b, 0]], col, w);
      if (L.arm === 'sword') {
        if (p.trail) { g.save(); g.rotate(-p.a); g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(0, 0, 16, 0, 0, 72); q.addColorStop(0, '#fff0'); q.addColorStop(.7, '#ffe9b088'); q.addColorStop(1, '#ffffff'); g.globalAlpha = p.trail * .6; g.fillStyle = q; g.beginPath(); g.arc(0, 0, 70, p.a - 2.1 * p.trail, p.a); g.arc(0, 0, 34, p.a, p.a - 1.5 * p.trail, true); g.closePath(); g.fill(); g.restore(); }
        shape([8, -5, 60, -4.4, 71, 0, 60, 4.4, 8, 5], '#dfe7f2', -6, 6); line([[12, 0], [58, 0]], '#8a97ac', 2); line([[12, -3], [58, -2.6]], '#fff', 1.6); shape([5, -13, 10, -12, 10, 12, 5, 13], L.trim, -12, 12, 4); pole(-12, 4, '#7a2e24', 5); ball(-14, 0, 4, 4, L.trim, 3.4);
      } else if (L.arm === 'wrench') {
        if (p.trail) { g.save(); g.rotate(-p.a); g.globalCompositeOperation = 'lighter'; g.globalAlpha = p.trail * .75; g.strokeStyle = L.glow; g.lineWidth = 13; g.beginPath(); g.arc(0, 0, 42, p.a - 1.9 * p.trail, p.a); g.stroke(); g.restore(); }
        pole(-10, 34, '#7d6a5c', 5.4); line([[-9, 0], [4, 0]], '#7a3a22', 6); shape([32, -6, 42, -13, 55, -13, 51, -5, 44, -4, 44, 4, 51, 5, 55, 13, 42, 13, 32, 6], '#b9c6d6', -14, 14); line([[36, -4], [43, -10], [50, -11]], '#fff', 1.8); light(47, 0, 26, p.glow); line([[46, -9], [51, -2], [45, 2], [51, 9]], '#dffaff', 1.7);
      } else if (L.arm === 'cane') {
        if (p.trail) { g.save(); g.rotate(-p.a); g.globalCompositeOperation = 'lighter'; g.globalAlpha = p.trail * .7; g.strokeStyle = L.glow; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 32, p.a - 1.9 * p.trail, p.a); g.stroke(); g.restore(); }
        pole(-46, 26, '#5a2c22', 4.4); ball(31, 0, 9, 9, L.trim, 4.2); g.beginPath(); g.ellipse(31, 0, 5, 5, 0, 0, TAU); g.fillStyle = '#c2242e'; g.fill(); ball(29, -2, 1.5, 1.5, '#ffd0c0', .1); light(31, 0, 18, p.glow * .7); line([[-46, 0], [-41, 0]], L.trim, 5);
      } else if (L.arm === 'sunstaff') {
        pole(-46, 40, '#c08a34', 4.6); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; shape([50 + Math.cos(a - .24) * 9, Math.sin(a - .24) * 9, 50 + Math.cos(a) * 18, Math.sin(a) * 18, 50 + Math.cos(a + .24) * 9, Math.sin(a + .24) * 9], L.trim, -16, 16, 3.4); } ball(50, 0, 10, 10, '#ffd75a', 3.6); ball(48, -2, 4.5, 4.5, '#fffbe0', .1); light(50, 0, 36, p.glow);
      } else if (L.arm === 'glaive') {
        pole(-46, 40, '#5e7486', 4.4); shape([36, -4, [40, -20, 56, -26, 70, -20], [58, -14, 54, -4, 56, 4], [50, 12, 42, 12, 36, 5]], '#dff6f8', -22, 10); line([[42, -7], [54, -18], [64, -19]], '#fff', 1.8); ball(38, 0, 4.6, 4.6, L.glow, 3.4); light(52, -6, 32, p.glow);
      } else if (L.arm === 'soulstaff') {
        pole(-46, 34, '#4a3a4c', 4.8); shape([30, -4, [38, -16, 50, -17, 58, -10], [48, -10, 42, -4, 42, 0], [42, 4, 48, 10, 58, 10], [50, 17, 38, 16, 30, 4]], L.trim, -16, 16, 3.6); ball(50, 0, 8.4, 8.4, L.glow, 3.4); ball(48, -2.6, 3, 2.6, '#ffffff', .1); light(50, 0, 34, p.glow);
      } else if (!p.empty && !p.drop) {
        light(9, 0, 26, p.glow); shape([5, -3.4, 11, -3.4, [16, -13, 28, -11, 28, 0], [28, 11, 16, 13, 11, 3.4], 5, 3.4], '#7ee02c', -10, 10, 3.6); ball(20, -4, 3, 2.4, '#f2ffd0', .1); line([[2, 0], [6, 0]], '#c89a62', 6);
      }
      g.restore();
    };
    const arm = (s, h, near) => { if (!h) return; const e = bend(s, h, 16 * Math.min(1.1, W), 16, near ? 1 : 1), c = L.arm === 'sword' ? L.cloth : id === 'engineer' ? L.under : L.cloth, d = Math.hypot(h[0] - s[0], h[1] - s[1]), hh = d > 31 ? [s[0] + (h[0] - s[0]) * 31 / d, s[1] + (h[1] - s[1]) * 31 / d] : h;
      if (robe) { tube([s, e], near ? c : dim(c, .3), 10); const a = Math.atan2(hh[1] - e[1], hh[0] - e[0]), n = [Math.sin(a), -Math.cos(a)]; shape([e[0] + n[0] * 5, e[1] + n[1] * 5, hh[0] + n[0] * 6, hh[1] + n[1] * 6, hh[0] - n[0] * 9 - Math.cos(a) * 2, hh[1] - n[1] * 9 + 3, e[0] - n[0] * 6, e[1] - n[1] * 6], near ? c : dim(c, .3), e[1] - 10, e[1] + 12); line([[hh[0] + n[0] * 5, hh[1] + n[1] * 5], [hh[0] - n[0] * 8, hh[1] - n[1] * 8 + 2]], L.trim, 2.6); }
      else { tube([s, e, hh], near ? c : dim(c, .3), 9.4 * Math.min(1.1, W)); const m = [(e[0] + hh[0]) / 2, (e[1] + hh[1]) / 2]; tube([m, hh], L.arm === 'sword' ? L.cloth : '#6a4226', 9.6); }
      ball(h[0], h[1], 5.2, 5, L.arm === 'sword' ? '#8a93a6' : id === 'necromancer' || robe && near ? L.skin : near ? '#7a4c2c' : L.skin, 3.6); };
    const leg = (f, near) => { const h = [hip[0] + (near ? -5 : 5), hip[1] + 2], a = [f[0] + (p.x * .55) * .3, f[1] - 5], k = bend(h, a, 20, 19, -1), c = near ? L.leg : dim(L.leg, .35); tube([h, k, a], c, 10.4); if (L.arm === 'sword') { ball(k[0] + 1, k[1], 5, 5.6, near ? L.cloth : L.dark, 3.4); tube([[k[0], k[1] + 6], [a[0], a[1] - 2]], near ? L.cloth : L.dark, 9); } else tube([[(k[0] + a[0] * 2) / 3, (k[1] + a[1] * 2) / 3], a], near ? '#6b4327' : '#40271a', 11);
      shape([a[0] - 6, a[1] - 3, a[0] + 5, a[1] - 3, [a[0] + 13, a[1], a[0] + 13, a[1] + 5, a[0] + 11, a[1] + 5], a[0] - 6, a[1] + 5], L.arm === 'sword' ? (near ? L.cloth : L.dark) : near ? '#6b4327' : '#40271a', a[1] - 5, a[1] + 6, 4); };

    /* --- back to front --- */
    if (id === 'engineer') { for (const [x, y] of [[-17, 2], [-11, -3]]) { shape([sh[0] + x - 4, sh[1] + y + 22, sh[0] + x - 5, sh[1] + y - 6, sh[0] + x + 4, sh[1] + y - 8, sh[0] + x + 5, sh[1] + y + 22], '#8a96a8', sh[1] - 8, sh[1] + 22); g.fillStyle = L.glow; g.fillRect(sh[0] + x - 2.5, sh[1] + y - 2, 5, 14); } light(sh[0] - 14, sh[1] + 4, 24, p.glow); line([[sh[0] - 17, sh[1] - 7], [sh[0] - 14 + sw, sh[1] - 14], [sh[0] - 11, sh[1] - 11]], '#dffaff', 1.8); }
    if (L.cape) { const b = -7 - wd * 5, bx = hip[0] - 21 - wd * 15; shape([sh[0] - 3, sh[1] - 3, [sh[0] - 20, sh[1] + 6, hip[0] - 21 - wd * 5, hip[1] - 4, bx + sw, b - 2], [bx + 6, b + 4 - sw, bx + 11, b - 5, bx + 16 + sw, b + 3], [bx + 22, b - 2, bx + 24, b + 3, hip[0] + 5, b], sh[0] + 9, sh[1]], L.cape, sh[1], b); line([[sh[0] - 11, sh[1] + 12], [hip[0] - 14 - wd * 7, hip[1] + 4], [bx + 9 + sw, b - 5]], dim(L.cape, .45), 2); line([[bx + 1 + sw, b - 2], [bx + 8 + sw, b + 1]], L.trim, 2); }
    if (id === 'tempest') shape([head[0] - 4, head[1] - 12, [head[0] - 24, head[1] - 9, head[0] - 21 - wd * 9, head[1] + 14, head[0] - 27 - wd * 11 + sw, head[1] + 27 - wd * 9], [head[0] - 13, head[1] + 27, head[0] - 8, head[1] + 18, head[0] + 2, head[1] + 8]], L.hair, head[1] - 14, head[1] + 26);
    if (!STAFF[L.arm] && !(big(L)) ) arm(sF, p.far, false);
    if (STAFF[L.arm]) arm(sF, p.far, false);
    leg(p.ff, false); leg(p.fn, true);
    if (L.coat) { /* long robe or knee coat follows the stride */
      const lo = robe ? -4 : -19, l = Math.min(p.fn[0], p.ff[0]) - (robe ? 7 : 4), r = Math.max(p.fn[0], p.ff[0]) + (robe ? 8 : 4), k = robe ? 1 : .72;
      shape([hip[0] - 11 * W, hip[1] - 9, [hip[0] - 14 * W, hip[1] + 8, l * k - 2 - wd * 3, lo - 14, l * k - 3 - wd * 4 + sw * .6, lo], [l * .4, lo + 5, r * .3, lo + 4, r * k + sw * .4, lo - 1], [r * k, lo - 16, hip[0] + 13 * W, hip[1] + 6, hip[0] + 11 * W, hip[1] - 9]], L.cloth, hip[1] - 10, lo);
      g.save(); g.beginPath(); g.moveTo(hip[0] + 2, hip[1] - 6); g.lineTo(hip[0] + 9, hip[1] - 6); g.lineTo(r * k * .85, lo + 1); g.lineTo(r * k * .25, lo + 2); g.closePath(); g.fillStyle = L.under; g.fill(); g.strokeStyle = dim(L.under, .5); g.lineWidth = 1.6; g.stroke(); g.restore();
      line([[hip[0] - 5, hip[1] + 4], [l * k * .5, lo - 3]], dim(L.cloth, .4), 2); line([[l * k - 2 - wd * 4 + sw * .6, lo - 1.4], [0, lo + 1.4], [r * k + sw * .4 - 1, lo - 2]], L.trim, 2.8);
    }
    /* chest */
    const cx = (sh[0] + hip[0]) / 2;
    shape([sh[0] - 11 * W, sh[1], [sh[0] - 5, sh[1] - 5, sh[0] + 6, sh[1] - 5, sh[0] + 11 * W, sh[1] + 1], [cx + 16 * W, sh[1] + 14, hip[0] + 12 * W, hip[1] - 6, hip[0] + 9 * W, hip[1] + 4], hip[0] - 10 * W, hip[1] + 4, [hip[0] - 12 * W, hip[1] - 8, cx - 12 * W, sh[1] + 12, sh[0] - 11 * W, sh[1]]], L.cloth, sh[1] - 4, hip[1] + 6);
    if (id === 'marshal') { shape([hip[0] - 11, hip[1] + 1, hip[0] + 11, hip[1] + 1, hip[0] + 10, hip[1] + 14, hip[0] + 1, hip[1] + 18, hip[0] - 10, hip[1] + 13], L.under, hip[1], hip[1] + 16); shape([cx + 1, sh[1] + 8, cx + 8, sh[1] + 5, cx + 12, sh[1] + 12, cx + 7, sh[1] + 20, cx + 1, sh[1] + 15], L.trim, sh[1] + 4, sh[1] + 20, 2.4); line([[sh[0] - 9, sh[1] + 7], [cx - 9, sh[1] + 20]], '#fff', 1.8); }
    else if (id === 'merchant') { shape([sh[0] + 1, sh[1] - 2, sh[0] + 10, sh[1] + 2, [cx + 20, sh[1] + 14, hip[0] + 16, hip[1] - 4, hip[0] + 12, hip[1] + 2], hip[0] + 1, hip[1] + 2], L.under, sh[1], hip[1], 2.4); line([[sh[0], sh[1] - 1], [cx + 1, sh[1] + 16], [hip[0] + 1, hip[1] + 2]], L.trim, 3); for (const y of [10, 18]) ball(cx + 9, sh[1] + y, 1.8, 1.8, L.trim, 1.4); }
    else if (id === 'engineer') { shape([sh[0] + 1, sh[1] - 1, sh[0] + 9, sh[1] + 1, hip[0] + 9, hip[1], hip[0] + 1, hip[1]], '#5b6a86', sh[1], hip[1], 2); line([[sh[0] - 7, sh[1] + 2], [hip[0] + 8, hip[1] - 7]], '#3a2218', 4); ball(cx + 2, sh[1] + 15, 3.2, 3.2, L.trim, 2); }
    else if (id === 'alchemist') { shape([sh[0] + 1, sh[1] - 1, sh[0] + 10, sh[1] + 1, hip[0] + 9, hip[1], hip[0] + 2, hip[1]], L.under, sh[1], hip[1], 2); line([[sh[0] - 9, sh[1] + 5], [hip[0] + 9, hip[1] - 6]], '#4a2c1a', 6); for (const t of [.25, .5, .75]) { const x = sh[0] - 9 + 18 * t, y = sh[1] + 5 + (hip[1] - 6 - sh[1] - 5) * t; shape([x - 2.2, y - 5, x + 2.2, y - 5, x + 2.6, y + 4, x - 2.6, y + 4], '#9aff3a', y - 5, y + 5, 2); } light(cx, cx && sh[1] + 14, 16, .5); }
    else if (id === 'sunpriest') { shape([sh[0], sh[1] - 2, sh[0] + 9, sh[1], hip[0] + 8, hip[1] + 3, hip[0] + 1, hip[1] + 3], L.under, sh[1], hip[1], 2); ball(sh[0] + 5, sh[1] + 9, 5.4, 5.4, '#ffd34e', 2.6); ball(sh[0] + 4, sh[1] + 8, 2, 2, '#fffbe0', .1); }
    else if (id === 'tempest') { shape([sh[0] - 1, sh[1], sh[0] + 9, sh[1] + 1, hip[0] + 8, hip[1], hip[0], hip[1]], L.under, sh[1], hip[1], 2); }
    else { shape([sh[0], sh[1], sh[0] + 8, sh[1] + 1, hip[0] + 8, hip[1], hip[0] + 1, hip[1]], L.under, sh[1], hip[1], 2); shape([sh[0] + 4, sh[1] + 4, sh[0] + 8, sh[1] + 9, sh[0] + 4, sh[1] + 14, sh[0], sh[1] + 9], L.glow, sh[1] + 4, sh[1] + 14, 2.4); }
    line([[hip[0] - 10 * W, hip[1] + 1], [hip[0] + 10 * W, hip[1] + 1]], INK, 8); line([[hip[0] - 10 * W, hip[1] + 1], [hip[0] + 10 * W, hip[1] + 1]], id === 'necromancer' ? '#4c3a5c' : '#6a3e22', 4.6); ball(hip[0] + 5, hip[1] + 1, 3.4, 3.2, L.trim, 2);

    /* head */
    g.save(); g.translate(...head); g.rotate(p.lean * .4 + p.nod);
    const eye = (glow) => { if (glow) { light(7, -1, 10, 1); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(7, -1.4, 2.7, 1.9, 0, 0, TAU); g.fill(); } else { g.fillStyle = '#1b0f12'; g.beginPath(); g.ellipse(7.4, -1, 1.7, 2.5, 0, 0, TAU); g.fill(); } line([[3.6, -5], [10.4, -4.4]], glow ? '#5a4a60' : dim(L.hair, .35), 2.4); };
    const face = () => { ball(1.5, 0, 12.4, 13, L.skin); shape([11, -1, 16.4, 3.4, 11, 5], L.skin, -2, 6, 2.2); line([[11, 0], [14, 3]], lite(L.skin, .3), 2.4); g.fillStyle = L.skin; g.fillRect(8, -1, 4, 5); };
    const beard = (len, tip) => shape([-3, 3, [2, 5, 7, 4, 12, 5], [15, 9, 11, len - 3, tip, len], [-1, len, -6, 12, -3, 3]], L.hair, 2, len, 3.4);
    const hood = c => { shape([13, -7, [8, -21, -9, -23, -14, -8], [-20, 3, -16, 12, -9, 18], [-3, 21, 3, 20, 4, 15], [-6, 9, -5, -6, 13, -7]], c, -22, 18); line([[12, -7.6], [3, -7], [-2, 0], [-1, 9], [3, 15]], L.trim, 2.4); };
    if (id === 'sunpriest') { for (let i = 0; i < 9; i++) { const a = Math.PI * .94 + i / 8 * Math.PI * 1.12; shape([-1 + Math.cos(a - .11) * 21, -4 + Math.sin(a - .11) * 21, -1 + Math.cos(a) * 31, -4 + Math.sin(a) * 31, -1 + Math.cos(a + .11) * 21, -4 + Math.sin(a + .11) * 21], L.trim, -34, 4, 3.4); } g.beginPath(); g.arc(-1, -4, 20.5, Math.PI * .9, Math.PI * 2.1); g.strokeStyle = INK; g.lineWidth = 7.4; g.stroke(); g.strokeStyle = L.trim; g.lineWidth = 4; g.stroke(); light(-1, -6, 36, p.glow * .5); }
    face();
    if (id === 'alchemist') { beard(18, 6); eye(); hood(L.cloth); line([[-9, -11], [12, -11]], '#3a2218', 4.4); ball(3, -12, 5, 4.6, '#c98f3c', 3); ball(3, -12, 2.8, 2.6, '#8fe8ff', .1); ball(11, -11, 4, 4.4, '#c98f3c', 3); ball(11, -11, 2.2, 2.5, '#8fe8ff', .1); }
    else if (id === 'engineer') { eye(); shape([12, -7, [9, -19, -10, -21, -13, -5], [-15, 4, -10, 9, -7, 8], [-6, 1, -2, -5, 12, -7]], L.hair, -20, 8); ball(-12, -15, 7, 6.6, L.hair); line([[-11, 6], [-17 - wd * 5 + sw, 14]], L.hair, 2.6); line([[-13, -8], [12, -10]], '#5a3420', 5); ball(2, -11, 5.2, 4.8, '#c9a04c', 3); ball(2, -11, 3.1, 2.9, L.glow, .1); ball(10.4, -11, 4.2, 4.6, '#c9a04c', 3); ball(10.4, -11, 2.3, 2.7, L.glow, .1); line([[8, 7], [12, 6.6]], '#8a3a34', 1.8); }
    else if (id === 'merchant') { shape([-4, 2, [2, 6, 9, 5, 12, 7], [15, 15, 7, 19, 3, 17], [-5, 16, -9, 6, -4, 2]], L.hair, 2, 18, 3.4); line([[5, 6], [12, 5.4], [17, 2.4]], lite(L.hair, .12), 3.6); eye(); shape([13, -7, [18, -16, 8, -24, -5, -21], [-20, -19, -19, -7, -12, -5], [-3, -10, 5, -9, 13, -7]], L.cloth, -22, -5); line([[-12, -6.4], [0, -10], [13, -8]], L.trim, 3.4); shape([-6, -17, [-16, -28, -28, -27, -33 + sw, -19], [-24, -17, -16, -12, -6, -13]], '#f2e8d6', -28, -12, 3.4); }
    else if (id === 'marshal') { beard(16, 7); eye(); shape([11, -9, 9, -16, 3, -15, -1, -20, -6, -15, -13, -17, -12, -10, -19, -8, -14, -3, -17, 4, -11, 5, -8, 10, -5, 3, -5, -4, 1, -9], '#a8a39c', -20, 8, 3.8); line([[8, -13], [-3, -14], [-11, -7]], '#f4f0e8', 2); line([[5, 6], [13, 5.4]], '#ece8e0', 3.2); }
    else if (id === 'sunpriest') { beard(20, 6); eye(); hood(L.cloth); ball(10, -10, 2.4, 2.4, '#ffd34e', 2); }
    else if (id === 'tempest') { eye(); shape([12, -7, [11, -20, -9, -21, -13, -6], [-15, 6, -13, 14, -9, 17], [-3, 13, -8, -2, 0, -6], 12, -7], L.hair, -20, 14); line([[-12, -7], [2, -9], [12, -8]], L.trim, 2.8); shape([11, -12, 14, -8, 11, -4, 8, -8], L.glow, -12, -4, 2); light(11, -8, 12, .8); line([[8, 7], [12, 6.6]], '#8a3a4a', 1.8); }
    else { shape([-2, 4, [3, 10, 0, 22, -4 + sw * .6, 30], [5, 28, 9, 20, 7, 9]], L.hair, 4, 28, 3); line([[8, 8], [12, 8]], '#5a4654', 1.8); eye(true); hood(L.cloth); }
    g.restore();
    /* collars and shoulders over the neck */
    if (id === 'engineer') { shape([sh[0] - 10, sh[1] - 3, [sh[0], sh[1] - 9, sh[0] + 10, sh[1] - 7, sh[0] + 13, sh[1] - 1], [sh[0] + 7, sh[1] + 7, sh[0] - 5, sh[1] + 7, sh[0] - 10, sh[1] - 3]], '#3f63b0', sh[1] - 8, sh[1] + 7); shape([sh[0] - 8, sh[1], [sh[0] - 16 - wd * 9, sh[1] + 1, sh[0] - 20 - wd * 12, sh[1] + 7 + sw, sh[0] - 27 - wd * 9, sh[1] + 9 + sw * 2], [sh[0] - 17, sh[1] + 14, sh[0] - 10, sh[1] + 8, sh[0] - 4, sh[1] + 5]], '#3f63b0', sh[1], sh[1] + 12); }
    if (id === 'tempest') for (const [x, r] of [[-11, 7], [-4, 6.4], [4, 6], [11, 6]]) ball(sh[0] + x, sh[1] + Math.abs(x) * .16 - 1, r, r * .86, '#c3ccd4', 3.4);
    if (id === 'marshal') line([[sh[0] - 5, sh[1] - 3], [sh[0] + 9, sh[1] - 1]], L.trim, 4);

    /* weapon arm on top */
    if (big(L)) { const o = [p.near[0] - Math.cos(p.a) * 9, p.near[1] - Math.sin(p.a) * 9]; arm(sF, o, false); weapon(); arm(sN, p.near, true); }
    else { if (L.arm === 'flask' || L.arm === 'wrench') { weapon(); arm(sN, p.near, true); } else { weapon(); arm(sN, p.near, true); } }
    const pad = [sN[0] - 1, sN[1] - 1];
    if (id === 'marshal') { ball(pad[0], pad[1], 11.6, 9.6, L.cloth, 4.4, -.2); line([[pad[0] - 9, pad[1] + 5], [pad[0], pad[1] + 8], [pad[0] + 9, pad[1] + 4]], L.trim, 3); ball(pad[0], pad[1] - 1, 3.6, 3.6, L.trim, 2); }
    else if (id === 'engineer') { ball(pad[0], pad[1], 9.4, 7.8, '#a4b0c2', 4.2, -.2); line([[pad[0] - 7, pad[1] + 4], [pad[0] + 7, pad[1] + 4]], L.trim, 2.6); }
    else if (id === 'necromancer') { ball(pad[0], pad[1], 9.2, 7.4, L.cloth, 4.2, -.2); line([[pad[0] - 7, pad[1] + 4], [pad[0] + 7, pad[1] + 4]], L.trim, 2.8); ball(pad[0], pad[1] - 1, 3.8, 3.8, L.glow, 2.4); }
    else if (id === 'merchant') { ball(pad[0], pad[1], 8.4, 7, L.cloth, 4); line([[pad[0] - 6, pad[1] + 4], [pad[0] + 6, pad[1] + 4]], L.trim, 3); }
    else if (id === 'sunpriest') { ball(pad[0], pad[1], 8.6, 7, L.trim, 4); ball(pad[0] - 2, pad[1] - 2, 2.6, 2, '#fff6d0', .1); }
    g.restore();
  }
  const big = L => L.arm === 'sword';

  const sheets = {};
  /* {im, w, h, ox, oy, k, n, rows}: ox, oy is the spot between the feet inside a frame */
  Art.heroSheet = function (id) {
    if (sheets[id]) return sheets[id];
    const v = document.createElement('canvas'), w = Math.round(FW * K), h = Math.round(FH * K); v.width = w * FR; v.height = h * ROWS.length; const g = v.getContext('2d');
    ROWS.forEach((act, r) => { for (let i = 0; i < FR; i++) { g.save(); g.beginPath(); g.rect(i * w, r * h, w, h); g.clip(); g.translate(i * w + OX * K, r * h + OY * K); g.scale(K, K); figure(g, id, act, act === 'idle' || act === 'walk' ? i / FR : i / (FR - 1)); g.restore(); } });
    return (sheets[id] = { im: v, w, h, ox: OX * K, oy: OY * K, k: K, n: FR, rows: Object.fromEntries(ROWS.map((a, i) => [a, i])) });
  };
  Art.heroFigure = figure;
})();
