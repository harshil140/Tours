'use strict';
/* === the hours === the light over the land changes while the player is on the map: morning, noon, a golden evening, dusk and a moonlit
   night with street lamps. Drawing only: run.clock counts seconds and no rule reads it.
   How it works: a small canvas (the light map) is filled with the colour of the hour, every lamp and fire paints a warm pool into it, and
   it is multiplied over the finished picture once a frame. Health bars, shots and numbers are drawn afterwards, so they stay clear. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW;
  const hash = n => { const v = Math.sin(n * 91.7 + 4.1) * 43758.5; return v - Math.floor(v); }, mix = (a, b, t) => a + (b - a) * t;

  /* seconds on the map -> hour of the day; one day takes two and a half minutes, and more than a third of it is night */
  const DIAL = [[0, 6.4], [20, 10], [36, 15], [62, 18.2], [78, 19.8], [89, 21.2], [139, 28.2], [150, 30.4]], DAY = 150;
  /* what each hour looks like. mul: the light on the side of the sun; far: the light on the side away from it, always cooler; air: colour
     and strength of the haze from the sun's corner; ray: how clearly beams of light stand in that haze; lamp: how bright the lamps burn;
     shade: how dark the long shadows are */
  const HOURS = [
    { h: 0, mul: [104, 134, 204], far: [50, 62, 130], air: [120, 166, 255, .15], ray: .5, lamp: 1, shade: .45 },
    { h: 3.6, mul: [104, 130, 204], far: [54, 62, 132], air: [120, 160, 255, .15], ray: .5, lamp: 1, shade: .4 },
    { h: 5, mul: [196, 158, 196], far: [92, 92, 164], air: [255, 160, 190, .18], ray: .5, lamp: .8, shade: .4 },
    { h: 6.3, mul: [255, 214, 184], far: [214, 184, 222], air: [255, 160, 110, .17], ray: 1, lamp: .2, shade: .7 },
    { h: 8, mul: [255, 244, 212], far: [232, 232, 248], air: [255, 206, 120, .11], ray: 1, lamp: 0, shade: .95 },
    { h: 10.5, mul: [255, 254, 240], far: [240, 244, 253], air: [255, 230, 170, .06], ray: .8, lamp: 0, shade: 1 },
    { h: 14, mul: [255, 252, 234], far: [242, 242, 250], air: [255, 226, 150, .06], ray: .8, lamp: 0, shade: 1 },
    { h: 16, mul: [255, 238, 188], far: [246, 220, 208], air: [255, 190, 80, .12], ray: 1.1, lamp: 0, shade: 1 },
    { h: 17.4, mul: [255, 220, 138], far: [242, 178, 172], air: [255, 158, 46, .19], ray: 1.2, lamp: .1, shade: 1 },
    { h: 18.6, mul: [255, 186, 112], far: [206, 124, 168], air: [255, 112, 44, .24], ray: 1.2, lamp: .45, shade: .9 },
    { h: 19.6, mul: [255, 146, 130], far: [138, 88, 172], air: [255, 84, 96, .24], ray: .9, lamp: .8, shade: .65 },
    { h: 20.5, mul: [164, 124, 198], far: [74, 74, 154], air: [190, 110, 230, .2], ray: .45, lamp: 1, shade: .5 },
    { h: 21.6, mul: [106, 132, 206], far: [52, 62, 134], air: [120, 160, 255, .16], ray: .5, lamp: 1, shade: .45 },
    { h: 24, mul: [104, 134, 204], far: [50, 62, 130], air: [120, 166, 255, .15], ray: .5, lamp: 1, shade: .45 }
  ];
  const Sky = OMW.Sky = {
    DAY,
    hour(clock) { const s = ((clock || 0) % DAY + DAY) % DAY; let i = 0; while (i < DIAL.length - 2 && s >= DIAL[i + 1][0]) i++; const [a, x] = DIAL[i], [b, y] = DIAL[i + 1]; return (x + (y - x) * (s - a) / (b - a)) % 24; },
    at(h) { let i = 0; while (i < HOURS.length - 2 && h >= HOURS[i + 1].h) i++; const a = HOURS[i], b = HOURS[i + 1], t0 = Math.max(0, Math.min(1, (h - a.h) / (b.h - a.h))), t = t0 * t0 * (3 - 2 * t0); return { mul: a.mul.map((v, j) => mix(v, b.mul[j], t)), far: a.far.map((v, j) => mix(v, b.far[j], t)), ray: mix(a.ray, b.ray, t), air: a.air.map((v, j) => mix(v, b.air[j], t)), lamp: mix(a.lamp, b.lamp, t), shade: mix(a.shade, b.shade, t) }; },
    name: h => (h < 5 || h >= 21 ? 'Night' : h < 7 ? 'Dawn' : h < 11 ? 'Morning' : h < 15.5 ? 'Noon' : h < 19 ? 'Evening' : 'Dusk')
  };

  /* ---------- lamps ---------- the snow map's picture already holds ten; `glow`: windows and doors [x, y, reach, bulb]; `fir`: the great winter fir */
  const LIVE = {
    gorge: { lamps: [[5.4, 3.6], [11.4, 2.2], [20.6, 3.75], [26.75, 5.05], [28.05, 8.6], [21.9, 9.3], [11.6, 10.75], [2, 12.1], [16.8, 13], [27.6, 14]], fir: [7.76, 4.65], glow: [[15.78, .72, 1.1, .2], [15.78, 1.02, .8, .2], [.85, 1.55, 1.2, 0], [12.4, 1.45, 1.2, 0], [4.25, 16.55, 1.2, 0], [15, 16.4, 1.2, 0], [20.4, 16.3, 1.2, 0], [27, 16.2, 1.2, 0]] },
    citadel: { lamps: [], glow: [[19.98, 10.7, 1.3, .2], [6.15, 4.4, .8, 0]] }
  };
  let posts = null, of = '';
  /* street lamps line the road, now left, now right, wherever there is dry level ground beside it */
  const street = () => {
    if (of === MAP.id && posts) return posts; of = MAP.id; const out = (LIVE[MAP.id] || { lamps: [] }).lamps.map(([x, y]) => ({ x, y, bx: .2, by: .62, own: true })), p = {}, q = {};
    for (const lane of MAP.side ? [0, 1] : [0]) for (let d = MAP.start(lane) + 3, side = 1; d < (lane ? MAP.side.join : MAP.length - 2); d += .5) {
      MAP.pos(d, p, lane); MAP.pos(d + .1, q, lane); const l = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = -(q.y - p.y) / l, ny = (q.x - p.x) / l;
      for (const k of [side, -side]) {
        const x = p.x + nx * k * .74, y = p.y + ny * k * .74; if (x < 1 || x > MAP.cols - 2.6 || out.some(o => Math.hypot(o.x - x, o.y - y) < 4.3)) continue;
        if (MAP.away(x, y) < .68 || MAP.river && MAP.away(x, y, MAP.river) < 1.3 || MAP.crag(x, y) || MAP.crag(x, y - .4) || MAP.crag(x, y + .3) || MAP.relief && MAP.relief.trees && MAP.relief.trees.some(t => Math.hypot(x - t[0], y - t[1]) < t[2] + .25)) continue;
        out.push({ x, y, bx: .2 * (nx * k > 0 ? -1 : 1), by: .45, flip: nx * k > 0 }); side = -k; break;
      }
    }
    return (posts = out.sort((a, b) => a.y - b.y));
  };
  Sky.lamps = street;
  const portal = R.drawPortal;
  R.drawPortal = function (T) {
    portal.call(this, T); const im = MAP.big && Art.img('street_lamp'); if (!im) return; const c = this.c, s = this.scale * .9, towers = this.view.run.towers;
    for (const o of street()) {
      if (o.own || towers.some(t => Math.hypot(t.x - o.x, t.y - o.y) < .6)) continue; const x = this.sx(o.x, o.y), y = this.sy(o.x, o.y); if (x < -s || y < -s * .4 || x > this.W + s || y > this.H + s * 1.4) continue;
      c.save(); c.translate(x, y); c.save(); c.globalAlpha = .34 * this.sky.shade; c.fillStyle = '#1a1830'; c.rotate(.34); c.beginPath(); c.ellipse(s * .42, 0, s * .44, s * .035, 0, 0, TAU); c.fill(); c.restore();
      if (o.flip) c.scale(-1, 1); c.drawImage(im, -s * .5, -s * 1.3, s * 1.2, s * 1.6); c.restore();
    }
  };

  /* ---------- the light map ---------- */
  const soft = {}; /* one round pool of light per colour */
  const pool = col => { let v = soft[col]; if (v) return v; v = document.createElement('canvas'); v.width = v.height = 96; const g = v.getContext('2d'), q = g.createRadialGradient(48, 48, 0, 48, 48, 48); q.addColorStop(0, col); q.addColorStop(.3, col + 'c0'); q.addColorStop(.62, col + '48'); q.addColorStop(1, col + '00'); g.fillStyle = q; g.fillRect(0, 0, 96, 96); return (soft[col] = v); };
  const M = 24, Z = 6, warm = '#ff8426'; let map = null, haze = null, hazeKey = '';
  const TONE = { frost: '#6fc4ff', tesla: '#a08cff', chronos: '#63e0c4', venom: '#8fdc5a', bone: '#a88cff', thunderstorm: '#8cb4ff', reactor: '#5ac0ff', overload: '#5ac0ff' };
  R.daylight = function (T) {
    const { sim, run } = this.view, c = this.c, s = this.scale, k = this.sky, n = k.lamp, W = this.W, H = this.H, X = (x, y) => this.sx(x, y), Y = (x, y) => this.sy(x, y), bulbs = [];
    const px = this.pan.x, py = this.pan.y; c.save(); c.translate(-px, -py);
    {
      const w = Math.ceil((W + M * 2) / Z), h = Math.ceil((H + M * 2) / Z); if (!map) map = document.createElement('canvas'); if (map.width !== w || map.height !== h) { map.width = w; map.height = h; }
      const g = map.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; const slope = g.createLinearGradient(0, 0, w * .9, h), rgb = q => `rgb(${k.mul.map((v, i) => Math.round(mix(v, k.far[i], q))).join()})`; for (const q of [0, .3, .65, 1]) slope.addColorStop(q, rgb(q * q * .4 + q * .6)); g.fillStyle = slope; g.fillRect(0, 0, w, h);
      /* the shadows of clouds drift over the land */
      if (!this.calm) for (let i = 0; i < 7; i++) { const u = ((hash(i + 11) * 44 + T * (.22 + hash(i) * .1)) % 44) - 6, v = hash(i + 31) * 17, x = this.ox + u * s + px, y = this.oy + v * s + py; for (const [a, b, z] of [[0, 0, 3.4], [2.1, .5, 2.6], [-1.9, .7, 2.3]]) { const r = s * z; g.globalAlpha = .24 * k.shade; g.drawImage(pool('#141a3c'), (x + a * s - r + M) / Z, (y + b * s - r * .55 + M) / Z, r * 2 / Z, r * 1.1 / Z); } }
      g.globalAlpha = 1; g.globalCompositeOperation = 'lighter';
      const dim = Math.min(1, (1 - Math.min(...k.mul.map((v, i) => (v + k.far[i]) / 2)) / 255) * 1.45); /* the darker it is, the more a lamp shows */
      const lit = (x, y, r, col, a) => { x += px; y += py; if (x < -r || y < -r || x > W + r || y > H + r) return; g.globalAlpha = Math.max(0, Math.min(1, a * dim)); g.drawImage(pool(col), (x - r + M) / Z, (y - r * .86 + M) / Z, r * 2 / Z, r * 1.72 / Z); };
      if (n > .02) {
        const L = LIVE[MAP.id] || {};
        if (MAP.big) street().forEach((o, i) => { if (!o.own && run.towers.some(t => Math.hypot(t.x - o.x, t.y - o.y) < .6)) return; const x = X(o.x, o.y) + o.bx * s, y = Y(o.x, o.y), f = n * (.94 + .06 * Math.sin(T * 1.7 + i * 2.3)); lit(x, y + s * .12, s * 2.9, warm, f * .8); lit(x, y, s * 1.5, '#ff9a30', f * .45); bulbs.push([x, y - o.by * s, .13, f]); });
        for (const [x, y, r, b] of L.glow || []) { const u = this.ox + (x + .5) * s, v = this.oy + (y + .5) * s; lit(u, v, s * r * 1.5, warm, n * .75); if (b) bulbs.push([u, v, b * .8, n * .75]); }
        if (L.fir) { const u = this.ox + (L.fir[0] + .5) * s, v = this.oy + (L.fir[1] + .5) * s; lit(u, v - s * 1.4, s * 2.7, '#ff9c3c', n * .6); lit(u, v, s * 2.6, warm, n * .55); }
        for (const [x, y] of this.fires || []) lit(x, y, s * 3.2, '#ff9a4a', n * (.72 + .08 * Math.sin(T * 9 + x) + .05 * Math.sin(T * 23 + y)));
        for (const t of run.towers) lit(X(t.x, t.y), Y(t.x, t.y) - s * .25, s * 1.35, TONE[t.type] || '#ff9c40', n * (this.view.selected === t ? .8 : .5));
        const hero = sim.hero; if (hero && !hero.dead) lit(X(hero.x, hero.y), Y(hero.x, hero.y) - s * .2, s * 1.4, '#ffa650', n * .5);
        lit(X(0, MAP.way[0][1]), Y(0, MAP.way[0][1]), s * 3, '#a06cff', n * .8); if (MAP.side && run.wave >= MAP.side.from) lit(X(0, MAP.side.at[1]), Y(0, MAP.side.at[1]), s * 3, '#a06cff', n * .8);
        const ex = MAP.cols - .5, ey = MAP.way[MAP.way.length - 1][1]; lit(X(ex, ey), Y(ex, ey) - s * .4, s * 3.4, warm, n * .85);
        let m = 0; for (const e of sim.enemies) if (!e.dead && e.out > .6 && m++ < 40) { const fire = e.burnN > 0; lit(X(e.x, e.y), Y(e.x, e.y) - s * .2, s * (fire ? 1.3 : e.boss ? 1.9 : .8), fire ? '#ff8a3a' : e.boss ? '#ff9a80' : '#c8ccff', n * (fire ? .6 : .34)); }
      }
      c.globalCompositeOperation = 'multiply'; c.imageSmoothingQuality = 'low'; c.drawImage(map, -M, -M, w * Z, h * Z);
    }
    /* the air: haze from the corner the sun or the moon stands in, and slow beams of light through it (a tiny picture, repainted ten times a second) */
    if (k.air[3] > .03) {
      const beat = Math.floor(T * 10); if (beat !== hazeKey) {
        hazeKey = beat; if (!haze) { haze = document.createElement('canvas'); haze.width = haze.height = 96; }
        const g = haze.getContext('2d'), rgb = k.air.slice(0, 3).map(Math.round).join(), a = k.air[3], q = g.createRadialGradient(4, -4, 0, 4, -4, 124); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 96, 96);
        q.addColorStop(0, `rgba(${rgb},${a * 1.7})`); q.addColorStop(.32, `rgba(${rgb},${a * .95})`); q.addColorStop(.7, `rgba(${rgb},${a * .4})`); q.addColorStop(1, `rgba(${rgb},${a * .12})`); g.fillStyle = q; g.fillRect(0, 0, 96, 96);
        if (k.ray > .02 && !this.calm) { g.globalCompositeOperation = 'lighter'; const beam = g.createRadialGradient(-14, -22, 20, -14, -22, 128), e = a * k.ray; beam.addColorStop(0, `rgba(${rgb},${e * .85})`); beam.addColorStop(.55, `rgba(${rgb},${e * .5})`); beam.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = beam;
          for (let i = 0; i < 6; i++) { const m = .3 + i * .17 + Math.sin(T * .07 + i * 1.9) * .05, d = .022 + hash(i + 5) * .03, f = .4 + .6 * Math.sin(T * .16 + i * 2.4) ** 2; for (let z = 3; z > 0; z--) { g.globalAlpha = f / 3; g.beginPath(); g.moveTo(-14, -22); g.lineTo(-14 + Math.cos(m - d * z * .6) * 160, -22 + Math.sin(m - d * z * .6) * 160); g.lineTo(-14 + Math.cos(m + d * z * .6) * 160, -22 + Math.sin(m + d * z * .6) * 160); g.fill(); } } g.globalAlpha = 1; }
      }
      c.globalCompositeOperation = 'screen'; c.drawImage(haze, -M, -M, W + M * 2, H + M * 2);
    }
    c.restore(); if (n < .02) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [x, y, r, f] of bulbs) if (x > -s && y > -s && x < W + s && y < H + s) { c.globalAlpha = .5 * f; c.drawImage(pool(warm), x - s * r * 4.4, y - s * r * 4.4, s * r * 8.8, s * r * 8.8); c.globalAlpha = f; c.drawImage(pool('#ffe2a0'), x - s * r, y - s * r, s * r * 2, s * r * 2); }
    const fir = LIVE[MAP.id] && LIVE[MAP.id].fir;
    if (fir) for (let i = 0; i < 46; i++) { const z = hash(i), a = hash(i + 50) * TAU, w = (1 - z) ** .85 * .95, x = this.ox + (fir[0] + .5 + Math.cos(a) * w) * s, y = this.oy + (fir[1] + .4 - z * 2.75 + Math.sin(a) * w * .3) * s; if (x < 0 || y < 0 || x > W || y > H) continue; c.globalAlpha = n * (.35 + .65 * Math.sin(T * (.7 + hash(i + 9)) + i * 1.9) ** 2); const r = s * .085; c.drawImage(pool(['#ffd27a', '#ffd27a', '#ff7a5a', '#7ab8ff'][i % 4]), x - r, y - r, r * 2, r * 2); }
    /* fireflies over the grass, on the green maps only */
    if (OMW.themeOf(MAP.id) !== OMW.THEMES.frost && !this.calm) for (let i = 0; i < 46; i++) {
      const x = this.ox + (hash(i + 3) * 31 + Math.sin(T * .21 + i * 2.7) * .9) * s, y = this.oy + (hash(i + 77) * 15.4 + Math.sin(T * .29 + i * 1.3) * .6) * s; if (x < 0 || y < 0 || x > W || y > H) continue;
      const f = Math.max(0, Math.sin(T * (.5 + hash(i) * .5) + i * 4)) ** 2, r = s * .11; c.globalAlpha = f * n * .9; c.drawImage(pool('#d8ff7a'), x - r, y - r, r * 2, r * 2);
    }
    c.restore();
  };

  /* bars wait until the light has fallen */
  const bar = R.bar, beams = R.drawBeams, draw = R.draw;
  R.bar = function () { if (this._bars) this._bars.push(arguments); else bar.apply(this, arguments); };
  R.draw = function (view) { this.sky = Sky.at(Sky.hour(view.run.clock)); this._bars = []; try { return draw.apply(this, arguments); } finally { this._bars = null; } };
  R.drawBeams = function (sim, run, X, Y, T) { this.daylight(T); const l = this._bars; this._bars = null; if (l) for (const a of l) bar.apply(this, a); return beams.apply(this, arguments); };

  /* ---------- the clock ---------- a small dial: the sun, then the moon, travels over the hills */
  Sky.dial = function (cv, clock) {
    const z = Math.min(3, window.devicePixelRatio || 1), n = Math.round(46 * z); if (cv.width !== n) cv.width = cv.height = n; const g = cv.getContext('2d'), h = Sky.hour(clock), k = Sky.at(h), day = h >= 6 && h < 19.5, q = day ? (h - 6) / 13.5 : ((h + 24 - 19.5) % 24) / 10.5;
    g.setTransform(n / 46, 0, 0, n / 46, 0, 0); g.clearRect(0, 0, 46, 46); g.save(); g.beginPath(); g.arc(23, 23, 17.4, 0, TAU); g.clip();
    const top = k.mul.map((v, i) => v * [.42, .66, .92][i]), low = k.air, sky = g.createLinearGradient(0, 5, 0, 36), str = (a, m) => `rgb(${a.slice(0, 3).map(v => Math.round(Math.min(255, v * m))).join()})`; sky.addColorStop(0, str(top, k.lamp > .9 ? .55 : 1)); sky.addColorStop(1, str(low, k.lamp > .9 ? .62 : 1)); g.fillStyle = sky; g.fillRect(0, 0, 46, 46);
    if (k.lamp > .3) for (let i = 0; i < 12; i++) { g.globalAlpha = k.lamp * (.4 + .6 * hash(i)); g.fillStyle = '#fff'; g.fillRect(7 + hash(i + 5) * 32, 7 + hash(i + 25) * 17, 1, 1); } g.globalAlpha = 1;
    const x = 23 - Math.cos(q * Math.PI) * 14, y = 31 - Math.sin(q * Math.PI) * 18; const glow = g.createRadialGradient(x, y, 0, x, y, 11); glow.addColorStop(0, day ? '#fff2b8d0' : '#dfe8ff90'); glow.addColorStop(1, day ? '#ffcf6a00' : '#a8c0ff00'); g.fillStyle = glow; g.fillRect(0, 0, 46, 46);
    g.fillStyle = day ? '#fff0b0' : '#f2f4ff'; g.beginPath(); g.arc(x, y, day ? 4.2 : 3.9, 0, TAU); g.fill(); if (!day) { g.fillStyle = '#c4cce8'; for (const [a, b, r] of [[-1.2, -.6, 1], [1.2, 1, .8], [.6, -1.7, .6]]) { g.beginPath(); g.arc(x + a, y + b, r, 0, TAU); g.fill(); } }
    for (const [b, a, f] of [[28, 3.4, .5], [32, 2.4, .3]]) { g.fillStyle = str(k.mul.map((v, i) => v * [.5, .62, .6][i]), f + .15); g.beginPath(); g.moveTo(0, 46); for (let i = 0; i <= 46; i += 2) g.lineTo(i, b + Math.sin(i * .17 + b) * a + Math.sin(i * .41) * 1.1); g.lineTo(46, 46); g.fill(); }
    g.restore(); g.lineWidth = 2.6; g.strokeStyle = '#3a200c'; g.beginPath(); g.arc(23, 23, 19.6, 0, TAU); g.stroke(); const ring = g.createLinearGradient(6, 4, 38, 42); ring.addColorStop(0, '#ffe7a4'); ring.addColorStop(.5, '#b98236'); ring.addColorStop(1, '#6e4416'); g.strokeStyle = ring; g.lineWidth = 2.6; g.beginPath(); g.arc(23, 23, 18, 0, TAU); g.stroke();
  };
})();
