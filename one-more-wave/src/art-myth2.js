'use strict';
/* === the magic of the second four === engineer = Storm Golem, merchant = Golden Griffin, tempest = Sky Stag, necromancer = Moon Moth.
   Visual only, like art-myth.js, whose helpers and tables it extends. Soft light on the spot it belongs to, never over the whole screen. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2, img = n => Art.img(n), M = Art.mythKit, { figure, wave, canvas, put, clamp, ease, feather, SHOT, POWER } = M, LIFE = Art.mythLife;
  const UP = .3, soft = (c, f) => { c.save(); c.globalCompositeOperation = 'lighter'; f(); c.restore(); };
  /* a picture that needs something loaded first is made once and kept */
  const once = f => { let v = null; return () => v || (v = f()); };

  /* ---------- small things drawn once ---------- */
  /* a storm crystal standing on its foot (x = 48, y = 184) */
  const crystal = once(() => canvas(96, 192, c => {
    const part = (x, w, h, lean) => { const L = x - w, R = x + w, t = 184 - h, tx = x + lean, sh = 184 - h * .72; const face = (p, a, b) => { const g = c.createLinearGradient(0, t, 0, 184); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.beginPath(); p.forEach(([u, v], i) => i ? c.lineTo(u, v) : c.moveTo(u, v)); c.closePath(); c.fill(); };
      face([[tx, t], [L + lean * .7, sh], [L + 3, 184], [x - w * .1, 184], [x + lean * .7 - w * .15, sh + 6]], '#dffaff', '#2f8fc4'); face([[tx, t], [x + lean * .7 - w * .15, sh + 6], [x - w * .1, 184], [R - 3, 184], [R + lean * .7, sh]], '#8fe4ff', '#17507f'); c.strokeStyle = '#eafcffb0'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(tx, t); c.lineTo(x + lean * .7 - w * .15, sh + 6); c.lineTo(x - w * .1, 180); c.stroke(); };
    part(24, 12, 88, -12); part(74, 12, 102, 13); part(48, 19, 176, 3); const g = c.createRadialGradient(48, 110, 2, 48, 110, 44); g.addColorStop(0, '#ffffffb0'); g.addColorStop(1, '#ffffff00'); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, 0, 96, 192);
  }));
  const stone = once(() => canvas(64, 64, c => { c.translate(32, 32); const P = [[-24, -8], [-10, -24], [12, -22], [26, -4], [18, 18], [-6, 25], [-24, 12]]; const g = c.createLinearGradient(-20, -24, 20, 24); g.addColorStop(0, '#8b98a6'); g.addColorStop(1, '#2c343f'); c.fillStyle = g; c.beginPath(); P.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fill(); c.strokeStyle = '#7fe4ff'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-22, 0); c.lineTo(-6, -4); c.lineTo(2, 8); c.lineTo(20, 4); c.moveTo(-6, -4); c.lineTo(2, -21); c.stroke(); }));
  /* a crescent of wind, its front to the right */
  const gust = once(() => canvas(128, 192, c => { for (let i = 0; i < 16; i++) { const q = i / 15; c.strokeStyle = `rgba(${230 - q * 70 | 0},${252 - q * 22 | 0},${250 - q * 14 | 0},${.5 * (1 - q) ** 1.4 + .03})`; c.lineWidth = 5 - q * 2; c.lineCap = 'round'; const s = 1.18 - q * .5; c.beginPath(); c.arc(28 - q * 14, 96, 88 - q * 10, -s, s); c.stroke(); } c.globalCompositeOperation = 'destination-in'; const g = c.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, '#fff0'); g.addColorStop(.3, '#fff'); g.addColorStop(.7, '#fff'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 128, 192); }));
  const moon = once(() => canvas(256, 256, c => {
    const g = c.createRadialGradient(100, 92, 10, 128, 128, 122); g.addColorStop(0, '#fdfbff'); g.addColorStop(.6, '#ddd3fa'); g.addColorStop(1, '#a493dc'); c.fillStyle = g; c.beginPath(); c.arc(128, 128, 120, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-atop';
    for (const [x, y, r] of [[92, 78, 40], [70, 112, 30], [118, 104, 26], [168, 96, 30], [182, 130, 24], [104, 176, 26], [150, 160, 18]]) { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, '#8a78c470'); q.addColorStop(.5, '#8a78c450'); q.addColorStop(1, '#8a78c400'); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    for (const [x, y, r] of [[146, 204, 9], [196, 168, 7], [60, 150, 6], [138, 62, 5], [206, 104, 5], [84, 204, 6]]) { const q = c.createRadialGradient(x, y, 0, x, y, r * 2.6); q.addColorStop(0, '#ffffffc0'); q.addColorStop(.35, '#ffffff70'); q.addColorStop(1, '#ffffff00'); c.fillStyle = q; c.beginPath(); c.arc(x, y, r * 2.6, 0, TAU); c.fill(); c.fillStyle = '#8f7fc870'; c.beginPath(); c.arc(x, y, r * .5, 0, TAU); c.fill(); }
    const e = c.createRadialGradient(96, 90, 70, 128, 128, 126); e.addColorStop(0, '#6a58a800'); e.addColorStop(1, '#6a58a880'); c.fillStyle = e; c.fillRect(0, 0, 256, 256);
  }));
  const sickle = once(() => canvas(64, 64, c => { const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b9a6ff'); c.fillStyle = g; c.beginPath(); c.arc(32, 32, 26, -1.9, 1.9); c.arc(20, 32, 25.5, 1.32, -1.32, true); c.closePath(); c.fill(); }));
  const penny = once(() => canvas(64, 64, c => { c.translate(32, 32); let g = c.createLinearGradient(-20, -24, 20, 24); g.addColorStop(0, '#fff0a8'); g.addColorStop(.5, '#e8a92c'); g.addColorStop(1, '#8f5a12'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 28, 0, TAU); c.fill(); g = c.createLinearGradient(-16, -18, 16, 18); g.addColorStop(0, '#d8952a'); g.addColorStop(1, '#ffe28a'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 21, 0, TAU); c.fill(); c.fillStyle = '#a86c18'; c.beginPath(); for (let i = 0; i < 8; i++) { const w = i * TAU / 8, q = i % 2 ? 6 : 13; c[i ? 'lineTo' : 'moveTo'](Math.cos(w) * q, Math.sin(w) * q); } c.closePath(); c.fill(); }));
  /* the walking pictures of a hero, small and tinted: moths of moonlight, stags of wind */
  const ghosts = (id, h, tint, strong) => once(() => { const im = img('h_' + id); if (!im) return null; const w = im.naturalWidth / 15, W = Math.ceil(h * w / im.naturalHeight); const v = canvas(W * 12, h, c => { c.imageSmoothingQuality = 'high'; for (let i = 0; i < 12; i++) c.drawImage(im, w * i, 0, w, im.naturalHeight, W * i, 0, W, h); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = strong; c.fillStyle = tint; c.fillRect(0, 0, W * 12, h); }); v.cell = W; return v; });
  const moths = ghosts('necromancer', 130, '#cbb8ff', .26), herd = ghosts('tempest', 200, '#d8fbff', .5);
  const cell = (c, v, i, x, y, h, flip, a) => { const w = h * v.cell / v.height; c.save(); c.globalAlpha *= clamp(a); c.translate(x, y); if (flip) c.scale(-1, 1); c.drawImage(v, v.cell * i, 0, v.cell, v.height, -w / 2, -h, w, h); c.restore(); };
  /* a crooked spark between two points; it changes its shape nine times a second, calmly */
  const spark = (c, x0, y0, x1, y1, w, col, a, seed) => {
    if (a <= 0) return; const n = 6, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, j = i => Math.sin(seed * 12.9 + i * 78.2) * .11 * L; c.lineCap = c.lineJoin = 'round';
    for (const [k, s, b] of [[4, col, .22], [1.5, col, .7], [.6, '#f2fdff', .95]]) { c.globalAlpha = clamp(a) * b; c.strokeStyle = s; c.lineWidth = Math.max(.6, w * k); c.beginPath(); c.moveTo(x0, y0); for (let i = 1; i < n; i++) c.lineTo(x0 + dx * i / n - dy / L * j(i), y0 + dy * i / n + dx / L * j(i)); c.lineTo(x1, y1); c.stroke(); } c.globalAlpha = 1;
  };
  const shade = (c, x, y, r, a) => { c.fillStyle = `rgba(0,0,0,${a})`; c.beginPath(); c.ellipse(x, y, r, r * .38, 0, 0, TAU); c.fill(); };

  /* ---------- blows ---------- */
  /* two crescents of wind leave the antlers as they sweep up */
  SHOT.tempest = (r, c, s, f, t, x, y, x2, y2) => {
    const k = s / Art.TILE, x0 = x + f.face * 20 * k, y0 = y - 24 * k, L = Math.hypot(x2 - x0, y2 - y0), near = L < s * .8, ex = near ? x0 + f.face * s * .9 : x2, ey = near ? y - 6 * k : y2, rot = Math.atan2(ey - y0, ex - x0), big = f.n % 4 === 0 ? 1.5 : 1;
    for (let i = 0; i < (big > 1 ? 3 : 2); i++) { const p = (t - f.wind - i * .07) / .34; if (p <= 0 || p >= 1) continue; const e = p * 1.12, a = Math.min(1, p * 6, (1 - p) * 3.2); put(c, gust(), x0 + (ex - x0) * e, y0 + (ey - y0) * e, s * (.3 + .34 * p) * big, rot, a * (1 - i * .22)); }
  };
  LIFE.shot.tempest = .72;
  /* sickles of moonlight in a trail of silver dust */
  SHOT.necromancer = (r, c, s, f, t, x, y, x2, y2) => {
    const k = s / Art.TILE, x0 = x + f.face * 13 * k, y0 = y - 27 * k, n = f.n % 4 === 0 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const p = (t - f.wind - i * .04) / .3; if (p <= 0 || p >= 1) continue; const side = (i - (n - 1) / 2) * .42 * Math.min(s, Math.hypot(x2 - x0, y2 - y0) * .7), at = q => [x0 + (x2 - x0) * q, y0 + (y2 - y0) * q + Math.sin(q * Math.PI) * side], [a, b] = at(p);
      soft(c, () => { for (let j = 0; j < 5; j++) { const [u, v] = at(Math.max(0, p - j * .06)); r.blob('#b9a6ff', u + Math.sin(j * 5 + i) * s * .03, v, s * (.13 - j * .018), .36 - j * .06); } }); put(c, sickle(), a, b, s * .34, t * 15 + i, Math.min(1, p * 5, (1 - p) * 6));
    }
  };
  LIFE.shot.necromancer = .7;
  /* fists of stone and talons */
  const punch = Art.mythPunch;
  Art.mythPunch = function (r, c, s, f, q, x, y) {
    if (f.id === 'merchant') { /* three claws rake down through it */
      c.lineCap = 'round'; for (let i = -1; i < 2; i++) { const g = clamp(q * 2.6 - (i + 1) * .12), a = clamp((1 - q) * 1.7), cx = x + i * s * .13 - f.face * s * .06, L = s * (f.big ? .42 : .3); if (g <= 0) continue; for (const [w, col, b] of [[.085, '#a8641a', .5], [.045, '#ffd866', 1], [.016, '#fffbe6', 1]]) { c.globalAlpha = a * b; c.strokeStyle = col; c.lineWidth = s * w; c.beginPath(); c.moveTo(cx + f.face * L * .35, y - L); c.quadraticCurveTo(cx + f.face * L * .45, y - L + L * g, cx - f.face * L * .4 * g + f.face * L * .35 * (1 - g), y - L + 2 * L * g); c.stroke(); } } c.globalAlpha = 1;
      if (f.big) for (let i = 0; i < 4; i++) put(c, feather('gold'), x + Math.cos(i * 1.7) * s * (.2 + q * .6), y + Math.sin(i * 1.7) * s * (.1 + q * .3), s * .3, i * 1.7, 1.4 - q * 1.4); return;
    }
    punch.apply(this, arguments);
    if (f.id === 'engineer') soft(c, () => { const n = Math.floor(q * 3); for (let i = 0; i < (f.big ? 6 : 3); i++) { const w = i * 2.4 + 1 + n, d = s * (f.big ? .75 : .45) * (.5 + q * .5); spark(c, x, y, x + Math.cos(w) * d, y + Math.sin(w) * d * .6, s * .018, '#6fdcff', (1 - q) * .9, i + n * 3.1); } });
  };

  /* ---------- the great powers ---------- */
  const FIELD = [[0, .02, 1.25], [-.78, -.1, .74], [.74, .12, .8], [-.36, .5, .7], [.36, -.46, .66], [-.4, -.55, .5], [.42, .6, .56]]; /* where the crystals stand, and their size */
  /* a glowing crack runs from its fist to the spot, crystals shoot up there and trade lightning */
  POWER.engineer0 = (r, c, s, f, t, x, y, X, Y) => {
    const x0 = X(f.x0, f.y0), y0 = Y(f.x0, f.y0), run = ease(t / (f.fly - .08)), o = t - f.fly + .1, fade = clamp((f.fly + 1.7 - t) / .5), dx = x - x0, dy = y - y0, L = Math.hypot(dx, dy) || 1, R = f.r * s;
    const P = i => { const q = i / 12, w = i && i < 12 ? Math.sin(i * 7.7 + f.x) * Math.min(s * .15, L * .035) : 0; return [x0 + dx * q - dy / L * w, y0 + dy * q + dx / L * w]; };
    c.lineCap = c.lineJoin = 'round'; const crack = clamp((f.fly + .7 - t) / .5); if (crack > 0) for (const [w, col, a] of [[.2, '#0d2230', .45], [.09, '#3fb8ea', .8], [.03, '#e8fcff', .95]]) { c.globalAlpha = a * crack; c.strokeStyle = col; c.lineWidth = s * w; c.beginPath(); for (let i = 0; i <= 12; i++) { const q = i / 12; if (q > run) { const A = P(i - 1), B = P(i), e = (run * 12) % 1; c.lineTo(A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e); break; } const p = P(i); i ? c.lineTo(...p) : c.moveTo(...p); } c.stroke(); } c.globalAlpha = 1;
    if (o <= 0) return; soft(c, () => r.blob('#4ac8ff', x, y, R * 1.05, .3 * fade)); wave(c, x, y, R * 1.15 * Math.sqrt(clamp(o / .5)), '#7fdcff', 1 - o / .55);
    const top = [], im = crystal(); FIELD.map((q, i) => [q, i]).sort((a, b) => a[0][1] - b[0][1]).forEach(([[a, b, z], i]) => {
      const g = clamp((o - i * .035) / .2), e = g <= 0 ? 0 : (1 + 2.2 * (g - 1) ** 3 + 1.2 * (g - 1) ** 2) * (.25 + .75 * fade), px = x + a * R * .8, py = y + b * R * .55, h = s * 1.15 * z * e, w = s * .575 * z; top[i] = [px, py - h * .8]; if (h < 1) return; shade(c, px, py, w * .55, .3 * fade); c.globalAlpha = Math.min(1, fade * 1.6); c.save(); c.translate(px, py); c.rotate(a * .32); c.drawImage(im, -w / 2, -h * .96, w, h); c.restore(); c.globalAlpha = 1;
    });
    const n = Math.floor(t * 9), live = clamp((o - .12) * 8) * clamp((1.1 - o) * 2.5); if (live > 0) soft(c, () => { for (let i = 1; i < 7; i++) if ((n + i) % 3) spark(c, ...top[0], ...top[i], s * .02, '#6fdcff', live * .85, n + i * 1.7); for (const [a, b] of top) r.blob('#8fe8ff', a, b, s * .2, .4 * live); });
  };
  LIFE.engineer0 = 2.4;
  /* the heart blazes, stones lift off and wheel round it, sparks leap to them */
  POWER.engineer1 = (r, c, s, f, t, x, y) => {
    const k = s / Art.TILE, a = Math.min(1, t / .3, (2.1 - t) / .5), R = f.r * s * (.3 + .3 * ease(t / .6)); if (a <= 0) return; const hy = y - 30 * k, n = Math.floor(t * 9);
    for (const d of [.25, .7, 1.15]) { const p = (t - d) / .8; if (p > 0 && p < 1) wave(c, x, y, f.r * s * 1.1 * Math.sqrt(p), '#5fd2ff', (1 - p) * .75); }
    soft(c, () => { r.blob('#5fd2ff', x, hy, s * (.85 + .12 * Math.sin(t * 9)), .5 * a); Art.glint(c, x + 2 * k, hy, s * .42, '#dffaff', a * .8, t * .8); });
    for (let i = 0; i < 9; i++) { const w = i * TAU / 9 + t * 2.1, px = x + Math.cos(w) * R, py = y + Math.sin(w) * R * .5 - (12 + 22 * ease(t / .7) + Math.sin(t * 4 + i * 2) * 4) * k; shade(c, px, y + Math.sin(w) * R * .5, s * .11, .22 * a); if (i % 3 === n % 3) soft(c, () => spark(c, x, hy, px, py, s * .018, '#6fdcff', a * .8, n + i)); put(c, stone(), px, py, s * (.2 + (i % 3) * .06), t * (1 + i % 3 * .6) + i, a); }
  };
  LIFE.engineer1 = 2.1;
  /* she springs into the sky, dives with her talons out, and gold and feathers fly */
  POWER.merchant0 = (r, c, s, f, t, x, y, X, Y, was) => {
    const TOP = .48, gx = X(f.x0, f.y0), gy = Y(f.x0, f.y0), dir = gx > x ? -1 : 1, up = (t - UP + .12) / (TOP - UP + .12), q = (t - TOP) / (f.fly - TOP), o = t - f.fly, sx = x - dir * s * 2.4, sy = y - s * 3.4;
    if (was < f.fly && t >= f.fly) r.burst(f.x, f.y, '#ffd86b', 22, 3.2, .08);
    if (up > 0 && up < 1) { const e = up * (.4 + .6 * up); figure(c, 'merchant', '_atk', 4, gx + dir * e * s * .5, gy - s * .6 - e * s * 3, s * 1.65, -dir * .25, dir < 0, clamp((1 - up) * 4)); }
    if (q > 0 && o < .22) {
      const e = Math.min(1, q * q * .5 + q * .5), px = sx + (x - sx) * e, py = sy + (y - s * .55 - sy) * e, a = o > 0 ? 1 - o / .22 : clamp(q * 8), rot = o > 0 ? dir * .1 : dir * .55; shade(c, x, y, s * (.3 + .6 * e), .28 * e * a);
      soft(c, () => { for (let j = 1; j < 7; j++) { const b = Math.max(0, e - j * .075); r.blob('#ffc84a', sx + (x - sx) * b, sy + (y - s * .55 - sy) * b, s * (.62 - j * .06), (.3 - j * .035) * a * (o > 0 ? 0 : 1)); } });
      for (let j = 0; j < 5; j++) { const b = e - .12 - j * .1; if (b > 0) put(c, feather('gold'), sx + (x - sx) * b + Math.sin(j * 9) * s * .3, sy + (y - sy) * b - s * .4 + Math.cos(j * 7) * s * .25, s * .4, Math.atan2(y - sy, x - sx) + Math.sin(j + t * 9) * .5, a * .9); }
      figure(c, 'merchant', '_atk', 7, px, py, s * 1.75, rot, dir < 0, a);
    }
    if (o > 0) {
      wave(c, x, y, f.r * s * 1.25 * Math.sqrt(clamp(o / .5)), '#ffd24a', 1 - o / .5);
      for (let i = 0; i < 14; i++) { const v = .7 + i % 3 * .35, w = i * 2.4, p = o / (.62 + i % 3 * .12); if (p < 1) { const d = f.r * s * .75 * v * p; c.save(); c.globalAlpha = clamp((1 - p) * 3); c.translate(x + Math.cos(w) * d, y + Math.sin(w) * d * .5 - Math.sin(p * Math.PI) * s * (.7 + v * .7)); c.rotate(o * 2 + i); const z = s * .2; c.scale(.25 + .75 * Math.abs(Math.cos(o * 9 + i * 1.3)), 1); c.drawImage(penny(), -z / 2, -z / 2, z, z); c.restore(); } }
      for (let i = 0; i < 7; i++) { const p = o / (1.1 + i % 3 * .2); if (p >= 1) continue; const w = i * 2.4 + .6, d = f.r * s * (.3 + .6 * Math.sqrt(p)); put(c, feather('gold'), x + Math.cos(w) * d + Math.sin(o * 4 + i) * s * .14, y - s * (1.4 * Math.sin(p * Math.PI) + .1) + Math.sin(w) * d * .5, s * .38, Math.sin(o * 3 + i * 2) * .9 + w, (1 - p) * 2); }
    }
  };
  LIFE.merchant0 = 2.3;
  /* golden feathers stream out over the towers and sink down among them */
  POWER.merchant1 = (r, c, s, f, t, x, y) => {
    const a = Math.min(1, t / .25, (2.3 - t) / .5), k = s / Art.TILE; if (a <= 0) return; soft(c, () => r.blob('#ffcf5a', x, y - 24 * k, s * 1.5, .34 * a)); for (const d of [.3, .75]) { const p = (t - d) / .9; if (p > 0 && p < 1) wave(c, x, y, f.r * s * 1.15 * Math.sqrt(p), '#ffd86b', (1 - p) * .9); }
    for (let i = 0; i < 18; i++) { const p = (t - .25 - i % 6 * .05) / (1.35 + i % 4 * .13); if (p <= 0 || p >= 1) continue; const w = i * 2.4 + t * .35, d = f.r * s * (.25 + .75 * Math.sqrt((i + 1) / 18)) * (1 - (1 - p) ** 2.4), up = Math.sin(Math.min(1, p * 1.25) * Math.PI * .5) * (1 - p) * 2.2; put(c, feather('gold'), x + Math.cos(w) * d + Math.sin(t * 3.4 + i) * s * .12, y + Math.sin(w) * d * .62 - 20 * k * (1 - p) - up * s, s * (.36 + i % 3 * .07), Math.sin(t * 3 + i * 2) * .8 + (p < .3 ? w : w * .3), Math.min(1, p * 8, (1 - p) * 3)); if (i % 3 === 0) soft(c, () => Art.glint(c, x + Math.cos(w + 1) * d, y + Math.sin(w + 1) * d * .62 - p * s * .7, s * .16, '#ffe9a8', a * Math.sin(p * Math.PI) * .8, t)); }
  };
  LIFE.merchant1 = 2.3;
  /* a funnel of wind with leaves in it */
  POWER.tempest0 = (r, c, s, f, t, x, y) => {
    const im = img('j_whirl'), grow = ease(t / (f.fly + .12)), a = clamp((f.fly + 1.35 - t) / .45) * clamp(t * 6), z = f.r * s * 1.65 * (.35 + .65 * grow), sway = Math.sin(t * 4.2) * s * .2, px = x + sway; if (a <= 0) return;
    shade(c, px, y, s * .75 * grow, .26 * a); for (let i = 0; i < 3; i++) { const p = (t * 1.3 + i / 3) % 1; wave(c, px, y, f.r * s * (1.15 - p * .8), '#d8fbf6', a * Math.sin(p * Math.PI) * .55); }
    if (im) { const n = t * 26, h = z * 1.12, draw = (i, b) => { c.globalAlpha = a * b; c.drawImage(im, (i % 4) * 256, (i >> 2) * 320, 256, 320, px - z / 2, y - h * .945, z, h); }; draw(Math.floor(n) % 16, .97); c.globalAlpha = 1; }
    for (let i = 0; i < 11; i++) { const h = (i * .37 + t * .55) % 1, w = t * (8 - h * 2.5) + i * 2.2, d = z * (.07 + .4 * h ** 1.3), front = Math.sin(w) > -.2, lx = px + Math.cos(w) * d, ly = y - h * z * .95 + Math.sin(w) * d * .3; c.globalAlpha = a * (front ? .95 : .4) * Math.min(1, h * 8, (1 - h) * 5); c.fillStyle = ['#7fa04a', '#a7b85c', '#5f8a4c'][i % 3]; c.save(); c.translate(lx, ly); c.rotate(w * 1.4 + i); c.scale(1, .45 + .4 * Math.sin(w * 2 + i)); c.beginPath(); c.moveTo(-s * .085, 0); c.quadraticCurveTo(0, -s * .07, s * .1, 0); c.quadraticCurveTo(0, s * .07, -s * .085, 0); c.fill(); c.restore(); } c.globalAlpha = 1;
  };
  LIFE.tempest0 = 1.75;
  /* stags made of wind gallop over the whole land, frost in their wake */
  POWER.tempest1 = (r, c, s, f, t) => {
    const v = herd(); if (!v) return; const dir = f.x0 > OMW.MAP.cols / 2 && !r.portrait ? -1 : 1;
    for (let i = 0; i < 8; i++) {
      const wait = (i * .37 % 1) * .5, p = (t - wait) / 1.75; if (p <= 0 || p >= 1) continue; const h = s * (1.45 + (i * .61 % 1) * .6), wy = r.H * ((i * 3 % 8 + .85) / 8.1), px = dir > 0 ? -h + (r.W + h * 2) * p : r.W + h - (r.W + h * 2) * p, hop = Math.abs(Math.sin(t * 9 + i * 1.3)) * h * .09, a = Math.min(1, p * 7, (1 - p) * 6) * .66; if (!r.seen(px, wy, h * 2.6)) continue;
      for (let j = 0; j < 3; j++) put(c, gust(), px - dir * h * (.5 + j * .42), wy - h * (.34 + .1 * Math.sin(j * 2 + i)), h * (.3 + j * .03), dir > 0 ? 0 : Math.PI, a * (.5 - j * .13));
      for (let j = 0; j < 7; j++) { const q = (t * 1.6 + j * .29 + i * .13) % 1; r.blob('#dff8ff', px - dir * h * (.2 + q * 1.5), wy - h * .1 - Math.sin(j * 5 + i) * h * .12 - q * h * .12, h * .07 * (1.2 - q), a * (1 - q) * .8); }
      cell(c, v, Math.floor(t * 17 + i * 5) % 12, px, wy - hop, h, dir < 0, a);
    }
  };
  LIFE.tempest1 = 2.3;
  /* a small moon waxes above them, sinks, and breaks into silver sickles */
  POWER.necromancer0 = (r, c, s, f, t, x, y, X, Y, was) => {
    const R = s * .64, wax = clamp(t / (f.fly - .16)), drop = clamp((t - f.fly + .16) / .16), o = t - f.fly, my = y - s * (2.05 - 1.6 * drop * drop), a = clamp(t * 7);
    if (was < f.fly && t >= f.fly) r.burst(f.x, f.y, '#d9ccff', 24, 3, .07);
    if (o < 0) {
      soft(c, () => { r.blob('#a58cff', x, my, R * 1.9, .34 * a * (.4 + .6 * wax)); r.blob('#8f78f0', x, y, f.r * s * .95, .3 * wax); }); c.save(); c.translate(x, my); c.rotate(-.35); const m = moon(); c.globalAlpha = a * .16; c.drawImage(m, -R, -R, R * 2, R * 2); c.globalAlpha = a; const z = Math.cos(wax * Math.PI); c.beginPath(); c.arc(0, 0, R, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, Math.abs(z) * R, R, 0, Math.PI / 2, -Math.PI / 2, z > 0); c.clip(); c.drawImage(m, -R, -R, R * 2, R * 2); c.restore();
      for (let i = 0; i < 8; i++) { const q = (t * 1.1 + i / 8) % 1, w = i * 2.4 + t * 2; soft(c, () => Art.glint(c, x + Math.cos(w) * R * (1.7 - q * .8), my + Math.sin(w) * R * (1.7 - q * .8), s * .13, '#e4dbff', a * Math.sin(q * Math.PI) * .9, w)); } return;
    }
    const B = f.r * s; wave(c, x, y, B * 1.3 * Math.sqrt(clamp(o / .5)), '#c9b8ff', 1.1 - o / .5); wave(c, x, y, B * .9 * Math.sqrt(clamp(o / .7)), '#ffffff', .8 - o / .7); soft(c, () => r.blob('#a58cff', x, y, B * 1.1, .5 * clamp(1 - o / .7)));
    for (let i = 0; i < 12; i++) { const p = o / (.55 + i % 3 * .14); if (p >= 1) continue; const w = i * TAU / 12 + .2, d = B * (1 - (1 - p) ** 2) * (.7 + i % 3 * .2); put(c, sickle(), x + Math.cos(w) * d, y - s * .25 + Math.sin(w) * d * .58 - Math.sin(p * Math.PI) * s * .35, s * (.34 - i % 3 * .05), w + o * 9, (1 - p) * 2); }
    for (let i = 0; i < 12; i++) { const p = o / (1 + i % 4 * .12); if (p >= 1) continue; const w = i * 2.4, d = B * Math.sqrt((i + 1) / 13); soft(c, () => Art.glint(c, x + Math.cos(w) * d + Math.sin(o * 3 + i) * s * .06, y + Math.sin(w) * d * .55 - p * s * .95, s * .13, '#d9ccff', Math.sin(p * Math.PI) * .9, i + o)); }
  };
  LIFE.necromancer0 = 2.1;
  /* a ring of moonlight opens on the ground round her; the moths themselves are the sim's (Art.moonling) */
  POWER.necromancer1 = (r, c, s, f, t, x, y) => {
    const a = Math.min(1, t / .3, (1.9 - t) / .6), k = s / Art.TILE, R = s * 1.35 * (.4 + .6 * ease(t / .5)); if (a <= 0) return; for (const d of [.15, .5]) { const p = (t - d) / .9; if (p > 0 && p < 1) wave(c, x, y, s * 2 * Math.sqrt(p), '#b9a6ff', (1 - p) * .8); }
    soft(c, () => r.blob('#a58cff', x, y - 20 * k, s * 1.4, .36 * a)); for (let i = 0; i < 8; i++) { const w = i * TAU / 8 + t * 1.5; put(c, sickle(), x + Math.cos(w) * R, y + Math.sin(w) * R * .5 - 14 * k * ease(t / .8), s * .3, w * 1 + t, a); }
    for (let i = 0; i < 12; i++) { const p = (t * .7 + i / 12) % 1, w = i * 2.4 + t; soft(c, () => Art.glint(c, x + Math.cos(w) * R * (.9 - p * .4), y + Math.sin(w) * R * .45 - p * s * 1.7, s * .12, '#e4dbff', a * Math.sin(p * Math.PI) * .9, w)); }
  };
  LIFE.necromancer1 = 1.9;

  /* where one of them meets an enemy: a small ring of silver */
  Art.mythBurst = (r, c, s, f, t, x, y) => { const q = t / .55; wave(c, x, y, f.r * s * Math.sqrt(q), '#c9b8ff', (1 - q) * .5); soft(c, () => { r.blob('#b9a6ff', x, y - s * .15, s * .42 * (1 - q * .4), .26 * (1 - q)); for (let i = 0; i < 6; i++) { const w = i * 1.05 + f.x * 9, d = f.r * s * .7 * Math.sqrt(q); Art.glint(c, x + Math.cos(w) * d, y - s * .2 + Math.sin(w) * d * .6 - q * s * .2, s * .13, '#efe9ff', (1 - q) * .8, w); } }); };

  /* one of her moths of moonlight on its way down the road */
  Art.moonling = (r, c, m, x, y, s, T) => {
    const v = moths(); if (!v) return false; if (!r.seen(x, y, s * 1.5)) return true; const left = m._px !== undefined && Math.abs(m.x - m._px) + Math.abs(m.y - m._py) > 1e-4 ? (Math.abs(r.sx(m.x, m.y) - r.sx(m._px, m._py)) > .02 ? r.sx(m.x, m.y) < r.sx(m._px, m._py) : m._left) : m._left !== false; m._left = left; m._px = m.x; m._py = m.y;
    const sway = Math.sin(m.d * 5) * s * .13, hy = y - s * (.16 + .07 * Math.sin(T * 5 + m.d * 3)); shade(c, x + sway, y + s * .1, s * .15, .22); soft(c, () => { r.blob('#a58cff', x + sway, hy - s * .22, s * .4, .3); for (let i = 1; i < 4; i++) { const p = (T * 1.4 + i / 3 + m.d) % 1; r.blob('#e4dbff', x + sway + (left ? 1 : -1) * s * (.15 + p * .45), hy - s * (.2 + .08 * Math.sin(i * 4 + m.d)) + p * s * .12, s * .06 * (1.2 - p), .8 * (1 - p)); } }); cell(c, v, Math.floor(T * 15 + m.d * 4) % 12, x + sway, hy + s * .02, s * .55, left, .97); return true;
  };

  /* ---------- what hangs in the air about them ---------- */
  const air = Art.mythAir;
  Art.mythAir = function (r, c, m, px, py, k, side, act, u, T) {
    air.apply(this, arguments); if (m.dead && m.id === 'engineer' && m._down > 1) soft(c, () => r.blob('#6fdcff', px + side * 5 * k, py - 17 * k, 9 * k, .3 + .2 * Math.sin(T * 2.2))); /* the heart still glows among the stones */
    if (m.dead || act === 'fall' || r.calm || r.crowd > .75) return;
    if (m.id === 'engineer') { const n = Math.floor(T * 9), on = Math.sin(T * 1.7) > .55; if (on) soft(c, () => { const w = n * 2.4; spark(c, px + side * 2 * k, py - 32 * k, px + Math.cos(w) * 15 * k, py - (32 + Math.sin(w) * 13) * k, .55 * k, '#6fdcff', .7, n); }); soft(c, () => r.blob('#6fdcff', px + side * 2.5 * k, py - 33 * k, 8 * k, .3 + .12 * Math.sin(T * 2.6))); }
    else if (m.id === 'merchant') { const p = T * .5 % 1, i = Math.floor(T * .5) % 4; soft(c, () => Art.glint(c, px + side * [-14, 10, -4, 15][i] * k, py - [34, 38, 20, 24][i] * k, 5 * k, '#ffe9a8', Math.sin(p * Math.PI) * .75, p * 2)); }
    else if (m.id === 'tempest') { for (let i = 0; i < 3; i++) { const p = (T * .42 + i * .34) % 1; r.blob('#e2fbff', px - side * (2 + p * 24 + i * 3) * k, py - (30 - i * 9 + Math.sin(p * 5 + i) * 4) * k, 1.9 * k * (1 - p * .4), .7 * Math.sin(p * Math.PI)); } }
    else if (m.id === 'necromancer') soft(c, () => { for (let i = 0; i < 4; i++) { const p = (T * .45 + i * .27) % 1; r.blob('#cbbcff', px - side * (6 - i * 5 + Math.sin(T * 1.7 + i * 2) * 3) * k, py - (18 - p * 19) * k, 1.7 * k * (1 - p * .4), .85 * (1 - p)); } });
  };
})();
