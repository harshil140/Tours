'use strict';
/* === the magic of the mystical heroes === breath, feathers, rockets and their great powers. Visual only: hero.js decides what is hit and when.
   The figures are in art-hero.js (MYTH), their pictures come from tools/slice_myth.py. Ids are the old commanders': alchemist = Dragon, marshal = Titan, sunpriest = Phoenix. The other four are in art-myth2.js. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, MAP = OMW.MAP, TAU = Math.PI * 2, img = n => Art.img(n), clamp = v => Math.max(0, Math.min(1, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const JW = 512, JH = 192, BREATH = [['j_flame', '#ff8a3a'], ['j_plaguefire', '#4fae3a'], ['j_frost', '#8fd8ff']]; /* by the count of blows: fire, poison, frost, as in hero.js */
  /* a tongue of breath from one point to another; wide at its far end */
  const jet = (c, kind, x0, y0, x1, y1, wide, T, a, cut) => {
    const im = img(BREATH[kind][0]); if (!im || a <= 0) return; const f = Math.floor(T * 26) % 16, len = Math.hypot(x1 - x0, y1 - y0); cut = cut || 0;
    c.save(); c.globalAlpha *= a; c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0)); c.drawImage(im, (f % 4) * JW + cut * JW, (f >> 2) * JH, JW * (1 - cut), JH, len * cut, -wide / 2, len * (1 - cut), wide); c.restore();
  };
  /* one picture of a hero's sheet, its middle at x, y */
  const figure = (c, id, sheet, i, x, y, h, rot, flip, a) => {
    const im = img('h_' + id + sheet); if (!im || a <= 0) return; const w0 = im.naturalWidth / 15, w = h * w0 / im.naturalHeight; c.save(); c.globalAlpha *= a; c.translate(x, y); if (rot) c.rotate(rot); if (flip) c.scale(-1, 1); c.drawImage(im, w0 * i, 0, w0, im.naturalHeight, -w / 2, -h / 2, w, h); c.restore();
  };
  const wave = (c, x, y, r, col, a) => { if (r <= 1 || a <= 0) return; const g = c.createRadialGradient(0, 0, r * .55, 0, 0, r); g.addColorStop(0, col + '00'); g.addColorStop(.8, col + '90'); g.addColorStop(1, col + '00'); c.save(); c.globalAlpha = Math.min(1, a); c.translate(x, y); c.scale(1, .55); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.restore(); };
  /* small things drawn once */
  const plume = {}; let rocket = null;
  const canvas = (w, h, f) => { const v = document.createElement('canvas'); v.width = w; v.height = h; f(v.getContext('2d')); return v; };
  const PLUME = { fire: ['#a3240c', '#f0701a', '#ffe08a', '#7a1c0880', '#fff0b8'], gold: ['#8a5212', '#e0a030', '#fff0b4', '#7a481080', '#fffbe0'] };
  const feather = kind => { kind = kind || 'fire'; const K = PLUME[kind]; return plume[kind] || (plume[kind] = canvas(128, 44, c => {
    c.translate(4, 22); const g = c.createLinearGradient(0, 0, 118, 0); g.addColorStop(0, K[0]); g.addColorStop(.45, K[1]); g.addColorStop(1, K[2]); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(26, -20, 78, -22, 120, -2); c.bezierCurveTo(84, 16, 34, 18, 0, 0); c.fill();
    c.strokeStyle = K[3]; c.lineWidth = 1.4; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(18 + i * 13, 0); c.lineTo(32 + i * 13, -11 + i * .5); c.moveTo(18 + i * 13, 0); c.lineTo(32 + i * 13, 9 - i * .6); c.stroke(); } c.strokeStyle = K[4]; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(60, -4, 114, -2); c.stroke(); })); };
  const shell = () => rocket || (rocket = canvas(96, 40, c => {
    c.translate(0, 20); c.fillStyle = '#8a5a22'; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(12, q * 6); c.lineTo(4, q * 17); c.lineTo(20, q * 15); c.lineTo(32, q * 7); c.fill(); }
    let g = c.createLinearGradient(0, -10, 0, 10); g.addColorStop(0, '#aab8c4'); g.addColorStop(.35, '#66737f'); g.addColorStop(1, '#262d36'); c.fillStyle = g; c.beginPath(); c.moveTo(10, -9); c.lineTo(62, -9); c.quadraticCurveTo(84, -7, 92, 0); c.quadraticCurveTo(84, 7, 62, 9); c.lineTo(10, 9); c.fill();
    g = c.createLinearGradient(0, -10, 0, 10); g.addColorStop(0, '#f0c878'); g.addColorStop(1, '#6e4416'); c.fillStyle = g; c.fillRect(56, -9.4, 6, 18.8); c.fillRect(12, -9.4, 5, 18.8); c.fillStyle = '#7fe8ff'; c.fillRect(30, -3, 18, 4); }));
  const SHOT = {}; /* art-myth2.js adds its own */
  const put = (c, im, x, y, w, rot, a) => { const h = w * im.height / im.width; c.save(); c.globalAlpha *= clamp(a); c.translate(x, y); c.rotate(rot); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); };

  /* ---------- the ordinary blow from afar ---------- */
  Art.mythShot = function (r, c, s, f, t, x, y, X, Y) {
    const k = s / Art.TILE, T = r.time, x2 = X(f.x2, f.y2), y2 = Y(f.x2, f.y2) - 6 * k;
    if (SHOT[f.id]) SHOT[f.id](r, c, s, f, t, x, y, x2, y2);
    else if (f.id === 'alchemist') {
      const p = (t - f.wind) / (Art.mythShot.life.alchemist - f.wind); if (p <= 0) return; const kind = f.n % 3, grow = clamp(p / .22), gone = clamp((p - .62) / .38), mx = x + f.face * 18 * k, my = y - 26 * k /* her mouth, upright: see Art.heroFrame */, near = (x2 - mx) * f.face < s * .7, tx = near ? mx + f.face * s * .95 : x2, ty = near ? Math.min(y2, y) + 3 * k : y2, /* a foe at her feet: she breathes along the ground */ ex = mx + (tx - mx) * (.3 + .7 * grow), ey = my + (ty - my) * (.3 + .7 * grow), big = f.n % 4 === 0;
      const len = Math.hypot(ex - mx, ey - my) || 1, more = 1 + s * .3 / len;
      c.globalCompositeOperation = 'lighter'; r.blob(BREATH[kind][1], tx, ty, s * (big ? .95 : .6), .3 * grow * (1 - gone)); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      jet(c, kind, mx, my, mx + (ex - mx) * more, my + (ey - my) * more, Math.min(s * 1.25, s * .5 + len * .3) * (big ? 1.35 : 1), T, .95 * (1 - gone * gone), gone * .75);
    } else if (f.id === 'sunpriest') {
      for (let i = 0; i < 3; i++) {
        const p = (t - f.wind - i * .045) / .26; if (p <= 0 || p >= 1) continue; const x0 = x + f.face * 12 * k, y0 = y - 24 * k, side = (i - 1) * .55 * s, at = q => [x0 + (x2 - x0) * q, y0 + (y2 - y0) * q + Math.sin(q * Math.PI) * side], [a, b] = at(p), [a1, b1] = at(Math.min(1, p + .04)), rot = Math.atan2(b1 - b, a1 - a);
        c.globalCompositeOperation = 'lighter'; for (let j = 1; j < 4; j++) { const [u, v] = at(Math.max(0, p - j * .07)); r.blob('#ff8a3a', u, v, s * (.2 - j * .03), .4 - j * .08); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; put(c, feather(), a, b, s * .62, rot, 1);
      }
    }
  };
  Art.mythShot.life = { alchemist: .62, sunpriest: .56 };
  /* the Titan's fist */
  Art.mythPunch = function (r, c, s, f, q, x, y) {
    c.globalCompositeOperation = 'lighter'; r.blob('#7fe8ff', x, y, s * (f.big ? .9 : .5), (1 - q) * .4); Art.glint(c, x, y, s * (f.big ? .7 : .42) * (.6 + q * .6), '#bff4ff', (1 - q) * .9, q * .5); c.globalCompositeOperation = 'source-over';
    if (f.big) wave(c, x, y + s * .3, s * 1.25 * Math.sqrt(q), '#9feeff', (1 - q) * .8);
  };

  /* ---------- the great powers ---------- */
  Art.mythLife = { alchemist0: 5, alchemist1: 1.5, marshal0: 1.5, marshal1: 2, sunpriest0: 2.4, sunpriest1: 1.9 };
  Art.mythLife.shot = Art.mythShot.life;
  const UP = .3; /* so long she spreads her wings before she is gone from the ground */
  const FLIES = new Set(['alchemist', 'sunpriest', 'merchant']);
  /* dragon, phoenix and griffin fly the attack themselves: how much of them is still seen on the ground */
  Art.mythHere = r => { for (const o of r.feats || []) { const f = o.f; if (f.k === 'hero' && f.own && f.i === 0 && FLIES.has(f.id)) { const back = f.fly + .4; if (o.t < back + .3) return o.t < UP ? 1 - ease((o.t - UP + .12) / .12) : ease((o.t - back) / .3); } } return 1; };
  /* the stretch of road inside the circle, from its beginning to its end */
  const stretch = f => { if (f._road) return f._road; const p = []; let last = -9; for (const [d, x, y] of MAP.spots) if (Math.hypot(x - f.x, y - f.y) <= f.r * .92 && d - last > .42) { p.push([x, y]); last = d; } if (p.length < 3) { p.length = 0; for (let i = 0; i < 6; i++) p.push([f.x + (i / 5 - .5) * f.r * 1.7, f.y]); } return (f._road = p); };
  const POWER = {
    /* she sweeps along the road, breathing fire, and the ground behind her burns on */
    alchemist0(r, c, s, f, t, x, y, X, Y) {
      const P = stretch(f), n = P.length, T = r.time, GO = .75;
      P.forEach(([a, b], i) => { /* the burning ground */
        const at = t - UP - .1 - GO * i / n; if (at <= 0) return; const live = Math.min(clamp(at / .2), clamp((f.fly + 4.1 - t) / .6)), px = X(a, b), py = Y(a, b); if (live <= 0 || !r.seen(px, py, s)) return; const j = Math.sin(i * 7.3) * .16 * s;
        c.globalCompositeOperation = 'lighter'; r.blob('#ff7a2a', px, py, s * .75, .22 * live); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; Art.sheet(c, i % 2 ? 'burn' : 'fire', Math.floor(T * 11 + i * 2.6) % 7, px + j, py + s * .18 + j * .4, s * (.0022 + .0003 * Math.sin(i * 3)) * (.5 + .5 * live), .8 * live);
      });
      const q = (t - UP) / (GO + .2); if (q <= 0 || q >= 1) return; const over = Math.max(0, q * 1.3 - .15) * (n - 1), i = Math.min(n - 2, Math.floor(over)), e = over - i, A = P[i], B = P[i + 1], wx = A[0] + (B[0] - A[0]) * e, wy = A[1] + (B[1] - A[1]) * e, gx = X(wx, wy), gy = Y(wx, wy), dir = X(...P[n - 1]) < X(...P[0]) ? -1 : 1, high = s * 1.35, a = Math.min(1, q * 7, (1 - q) * 6);
      c.fillStyle = `rgba(0,0,0,${.3 * a})`; c.beginPath(); c.ellipse(gx, gy, s * .95, s * .34, 0, 0, TAU); c.fill();
      jet(c, 0, gx + dir * s * .62, gy - high + s * .1, gx + dir * s * 1.25, gy + s * .1, s * 1.15, T, a);
      figure(c, 'alchemist', '_atk', 7, gx, gy - high, s * 1.75, dir * .12, dir < 0, a);
    },
    /* three breaths wheel round her at once */
    alchemist1(r, c, s, f, t, x, y) {
      const T = r.time, a = Math.min(1, t / .25, (1.5 - t) / .35), R = f.r * s * (.45 + .5 * ease(t / .5)); if (a <= 0) return;
      c.save(); c.translate(x, y); c.scale(1, .6); for (let i = 0; i < 3; i++) { const w = t * 4.4 + i * TAU / 3; jet(c, i, Math.cos(w) * s * .3, Math.sin(w) * s * .3, Math.cos(w + .5) * R, Math.sin(w + .5) * R, s * 1.5, T + i * .2, a * .85); } c.restore();
      for (let i = 0; i < 3; i++) wave(c, x, y, R * (.75 + i * .16), BREATH[i][1], a * .28);
    },
    /* rockets climb from the shoulders, turn over and come down one after the other (the explosions follow from the rules) */
    marshal0(r, c, s, f, t, x, y, X, Y) {
      const k = s / Art.TILE, x0 = X(f.x0, f.y0), y0 = Y(f.x0, f.y0) - 40 * k;
      OMW.ROCKETS.forEach(([a, b], i) => {
        const from = i * .06, p = (t - from) / (f.fly + i * .11 - from); if (p <= 0 || p >= 1) return; const sx = x0 + (i % 2 ? 13 : -13) * k, ex = X(f.x + a, f.y + b), ey = Y(f.x + a, f.y + b), at = q => [sx + (ex - sx) * (q * q * .6 + q * .4), y0 + (ey - y0) * q - Math.sin(q * Math.PI) * s * 3.1], [u, v] = at(p), [u1, v1] = at(Math.min(1, p + .02));
        for (let j = 1; j < 5; j++) { const q = p - j * .055; if (q > 0) { const [m, w] = at(q); Art.smoke(c, m, w, s * (.07 + j * .022), '#c9cdd2', .34 - j * .06, i + j); } }
        const rot = Math.atan2(v1 - v, u1 - u); c.globalCompositeOperation = 'lighter'; r.blob('#ff9a3a', u - Math.cos(rot) * s * .22, v - Math.sin(rot) * s * .22, s * .2, .9); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; put(c, shell(), u, v, s * .5, rot, 1);
      });
    },
    /* a dome of light plates closes round it, runs through once from the ground up and opens again */
    marshal1(r, c, s, f, t, x, y) {
      const R = f.r * s, a = Math.min(1, t / .3, (2 - t) / .5), run = t / 1.1; if (a <= 0) return; const cy = y + s * .1, g = c.createRadialGradient(x, cy - R * .2, R * .3, x, cy - R * .2, R * 1.02); g.addColorStop(0, '#4fd6ee00'); g.addColorStop(.8, '#4fd6ee1a'); g.addColorStop(1, '#8ff0ff50');
      c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.ellipse(x, cy, R, R * .55, 0, 0, Math.PI); c.ellipse(x, cy, R, R * 1.02, 0, Math.PI, TAU); c.fill(); c.lineJoin = 'round'; c.lineWidth = Math.max(.8, s * .022);
      for (let row = 0; row < 5; row++) { /* plates on a half sphere, larger at the foot */
        const n = 14 - row * 2, h0 = row / 5 + .02, h1 = (row + 1) / 5 - .02, lit = Math.exp(-(((run - .1) * 1.25 - row / 5) ** 2) * 14), grow = ease((t - row * .05) / .2); c.strokeStyle = '#a4f2ff'; c.fillStyle = '#6fe4ff';
        for (let i = 0; i < n; i++) { const w = (i + (row % 2) * .5) * TAU / n, z = Math.sin(w), hw = TAU / n * .44, P = (h, u) => { const e = h * 1.45, rad = Math.cos(e) * R; return [x + Math.cos(u) * rad, cy + Math.sin(u) * rad * .55 - Math.sin(e) * R * .98]; }, m = (h0 + h1) / 2, pts = [P(h0, w - hw * .55), P(h0, w + hw * .55), P(m, w + hw), P(h1, w + hw * .55), P(h1, w - hw * .55), P(m, w - hw)]; c.beginPath(); pts.forEach((p, k) => k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.globalAlpha = a * grow * (z > 0 ? .16 : .07) * (.5 + lit * 1.6); c.fill(); c.globalAlpha = a * grow * (z > 0 ? .5 : .2) * (.45 + lit * .8); c.stroke(); }
      }
    },
    /* she climbs out of sight, falls as fire, and feathers drift down where she struck */
    sunpriest0(r, c, s, f, t, x, y, X, Y, was) {
      const T = r.time, TOP = .5, gx = X(f.x0, f.y0), gy = Y(f.x0, f.y0), dir = gx > x ? -1 : 1, up = (t - UP + .12) / (TOP - UP + .12), q = (t - TOP) / (f.fly - TOP), o = t - f.fly, sx = x - dir * s * 2, sy = y - s * 3.9;
      if (was < f.fly && t >= f.fly) { r.playSheet('explosion', f.x, f.y, 3.6, .85, { dy: .2 }); r.playSheet('fire', f.x - .5, f.y + .15, 1.5, 1.1, { t: -.15 }); r.playSheet('fire', f.x + .55, f.y - .1, 1.4, 1.1, { t: -.22 }); r.burst(f.x, f.y, '#ffb256', 26, 3.4, .09); }
      if (up > 0 && up < 1) { const e = up * (.4 + .6 * up), py = gy - s * .55 - e * s * 3.2, a = clamp((1 - up) * 4); c.globalAlpha = 1; jet(c, 0, gx, py + s * .3, gx, py + s * (.6 + e * 2.2), s * 1.1, T, a * .8 * clamp(up * 3)); figure(c, 'sunpriest', '_pow', 6, gx, py, s * 1.5, 0, x < gx, a); }
      if (q > 0 && q < 1) {
        const e = q * q * .55 + q * .45, px = sx + (x - sx) * e, py = sy + (y - s * .3 - sy) * e, a = clamp(q * 9), back = Math.atan2(y - sy, x - sx);
        c.fillStyle = `rgba(0,0,0,${.28 * e})`; c.beginPath(); c.ellipse(x, y, s * (.3 + .7 * e), s * (.12 + .28 * e), 0, 0, TAU); c.fill();
        jet(c, 0, px + Math.cos(back) * s * .5, py + Math.sin(back) * s * .5, px - Math.cos(back) * s * 2.6, py - Math.sin(back) * s * 2.6, s * 1.9, T, a * .95);
        c.globalCompositeOperation = 'lighter'; r.blob('#ff9a3a', px, py, s * 1.1, .5 * a); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; figure(c, 'sunpriest', '_pow', 7, px, py, s * 1.5, back + Math.PI / 2, dir < 0, a);
      }
      if (o > 0) { wave(c, x, y, f.r * s * 1.25 * Math.sqrt(clamp(o / .5)), '#ffb256', 1 - o / .5); for (let i = 0; i < 6; i++) { const p = o / (1 + i % 3 * .2); if (p >= 1) continue; const w = i * 2.4, d = f.r * s * (.35 + .6 * Math.sqrt(p)); put(c, feather(), x + Math.cos(w) * d + Math.sin(o * 4 + i) * s * .12, y - s * (1.3 * Math.sin(p * Math.PI) + .1) + Math.sin(w) * d * .5, s * .36, Math.sin(o * 3 + i * 2) * .9 + w, (1 - p) * 2); } }
    },
    /* a wheel of fire opens round her and golden feathers climb out of it */
    sunpriest1(r, c, s, f, t, x, y) {
      const T = r.time, a = Math.min(1, t / .3, (1.9 - t) / .5), R = f.r * s * (.3 + .62 * ease(t / .55)); if (a <= 0) return; wave(c, x, y, R * 1.25, '#ffb256', a * .7);
      for (let i = 0; i < 14; i++) { const w = i * TAU / 14 + t * .9; Art.sheet(c, i % 3 ? 'burn' : 'fire', Math.floor(T * 11 + i * 2.6) % 7, x + Math.cos(w) * R, y + Math.sin(w) * R * .55 + s * .1, s * .0021, a * .75); }
      for (let i = 0; i < 9; i++) { const p = (t * .62 + i / 9) % 1, w = i * 2.4 + t * 2.6, d = R * (.85 - p * .5); put(c, feather(), x + Math.cos(w) * d, y + Math.sin(w) * d * .5 - p * s * 2.4, s * .4, Math.sin(t * 3 + i) * .6 - 1.2, a * Math.min(1, p * 5, (1 - p) * 3)); }
    }
  };
  Art.mythKit = { figure, wave, canvas, put, clamp, ease, feather, SHOT, POWER };
  Art.mythPower = (r, c, s, f, t, x, y, X, Y, was) => { const p = POWER[f.id + f.i]; if (!p) return false; p(r, c, s, f, t, x, y, X, Y, was); return true; };

  /* ---------- what hangs in the air about them ---------- steam from the Titan's pipes, sparks from the Phoenix; the first thing to rest in a crowd */
  Art.mythAir = function (r, c, m, px, py, k, side, act, u, T) {
    if (m.dead || act === 'fall' || r.calm || r.crowd > .75) return;
    if (m.id === 'marshal') { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const p = (T * .55 + i * .37 + j * .5) % 1; r.blob('#dfe8ee', px + side * (-10.5 + i * 8.5 - p * 5) * k, py - (53 + p * 13) * k, (1.8 + p * 4) * k, .3 * (1 - p) * Math.min(1, p * 6)); } }
    else if (m.id === 'sunpriest') { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const p = (T * .6 + i * .27) % 1; r.blob('#ffa23a', px - side * (8 + i * 5 + Math.sin(T * 2 + i) * 2) * k, py - (12 - p * 14 + i * 2) * k, 1.7 * k * (1 - p * .5), .8 * (1 - p)); } c.restore(); }
  };
})();
