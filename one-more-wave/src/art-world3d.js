'use strict';
/* === rendered worlds === maps bigger than the screen, modelled and lit in 3D by tools/world/ and kept as one picture.
   The camera slides and zooms over it; `lift` raises everything that stands on a hill. Moving water, mist and birds are drawn live. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW;
  /* the picture's edges in tile-centre coordinates: VIEW in tools/world/scene.py */
  const FULL = [-3.7, -3.1, 34.7, 17.9], view = def => def.view || FULL; /* a smaller land names its own window in core.js */
  const V = { get x0() { return view(MAP.def)[0]; }, get y0() { return view(MAP.def)[1]; }, get x1() { return view(MAP.def)[2]; }, get y1() { return view(MAP.def)[3]; }, get w() { return this.x1 - this.x0; }, get h() { return this.y1 - this.y0; } };
  const LIVE = { gorge: { fires: [[12.2, 15.9], [29.6, 9.7], [1.2, 4.9]] }, citadel: { fires: [[11.15, 16.25], [3.6, 1.05], [29.15, 12.75]], fall: { x: 14.42, y: -.62, w: .74, h: 3.4 } }, temple: { fires: [] }, blossom: { fires: [] }, lagoon: { fires: [] }, monsoon: { fires: [] }, desert: { fires: [] }, autumn: { fires: [] }, ruins: { fires: [] }, winter: { fires: [] }, sky: { fires: [] }, harbour: { fires: [] }, garden: { fires: [] } };
  const pic = () => MAP.big && Art.img('world_' + MAP.id);
  const clamp = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));

  /* the box round the road as the screen shows it, with the portal and the castle: [x0, y0, x1, y1] */
  let box = null, boxOf = '';
  const course = () => { if (boxOf !== MAP.id) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i <= 160; i++) { const p = MAP.pos(MAP.length * i / 160, {}), y = p.y - MAP.lift(p.x, p.y); a = Math.min(a, p.x); b = Math.min(b, y); c = Math.max(c, p.x); d = Math.max(d, y); if (i === 160) { b = Math.min(b, y - 2.6); c = Math.max(c, p.x + 1.6); } } if (MAP.side && MAP.side.exit) for (const o of MAP.sides) { const far = o.at[0] > MAP.cols / 2 ? MAP.cols - 1 : 0; for (const [x, y] of o.line) { a = Math.min(a, x); c = Math.max(c, o.gate ? x : Math.min(x, far + .6)); b = Math.min(b, y); d = Math.max(d, y); } } box = [a - 1, b - 1.1, c + .5, d + 1.1]; boxOf = MAP.id; } return box; };
  const bars = r => (r.H > r.W ? [58, 66] : [40, 46]);
  /* where the middle of the screen may be at this scale. Close by it keeps inside the picture; the farther out, the more it keeps the whole road in sight, wherever it was before */
  const steer = (r, s, q) => { const full = Math.max(r.W / V.w, r.H / V.h), k = full - r.zoomRange().min, u = k > .01 ? clamp((full - s) / k, 0, 1) : 0, w = r.W / s / 2, h = r.H / s / 2, b = course(), [top, low] = bars(r);
    const l = (a, b) => a + (b - a) * u; q.x = clamp(q.x, l(V.x0 + w, b[2] - w), l(V.x1 - w, b[0] + w)); q.y = clamp(q.y, l(V.y0 + h, b[3] + low / s - h), l(V.y1 - h, b[1] - top / s + h));
    const a = r.outland && r.outland(); if (a) { q.x = clamp(q.x, a[0] + w, a[2] - w); q.y = clamp(q.y, a[1] + h, a[3] - h); } };
  /* ---------- camera ---------- cam: the tile in the middle of the screen */
  R.zoomRange = function () {
    const full = Math.max(this.W / V.w, this.H / V.h), mid = MAP.def.wide && this.W > this.H ? Math.max(full, Math.min(58, this.W / 25.4, (this.H - bars(this)[0] - bars(this)[1]) / 8.5)) : /* a land for a phone held sideways lies there whole */ MAP.def.fit && this.H > this.W ? full : /* upright, this land fills the screen */ Math.max(full, clamp(Math.sqrt(this.W * this.H) / 14.5, 38, 58)), a = this.outland && this.outland();
    /* as far as the whole road, its portal and its castle are in sight, between the bars; the land beyond the picture comes from art-beyond.js */
    const q = course(), [top, low] = bars(this), min = a ? Math.max(this.W / (a[2] - a[0]), this.H / (a[3] - a[1]), Math.min(this.W / (q[2] - q[0]), (this.H - top - low) / (q[3] - q[1]), full * .8)) : full;
    return { min, mid, max: Math.max(min, mid * 1.7) };
  };
  R.placeCam = function () {
    const s = this.scale, q = this.cam; steer(this, s, q);
    this.ox = this.W / 2 - (q.x + .5) * s; this.oy = this.H / 2 - (q.y + .5) * s;
    this.fires = LIVE[MAP.id].fires.map(([x, y]) => [this.sx(x, y), this.sy(x, y), 1]);
  };
  R.stopCam = function () { this.glide = null; };
  /* is the map on its way? Then nothing heavy is begun that can wait: new paintings and the unpacking of the map come when it rests */
  R.roams = function () { return !!this.glide || performance.now() - (this._moved || 0) < 260; };
  R.dragCam = function (dx, dy) { this.glide = null; this._moved = performance.now(); this.cam.x -= dx / this.scale; this.cam.y -= dy / this.scale; this.placeCam(); };
  /* zoom, keeping the spot under (px, py) where it is */
  R.zoomTo = function (scale, px, py) {
    const z = this.zoomRange(), to = clamp(scale, z.min, z.max), u = (px - this.ox) / this.scale, v = (py - this.oy) / this.scale; this.glide = null; this._moved = performance.now();
    this.scale = to; this.cam.x = u - .5 + (this.W / 2 - px) / to; this.cam.y = v - .5 + (this.H / 2 - py) / to; this.placeCam();
  };
  /* sprites are sharpened again once the fingers rest */
  R.settle = function () { if (this._sharp !== this.scale) { this._sharp = this.scale; this.sprites.clear(); } };
  R.look = function (x, y, scale, now) {
    const to = { x, y: y - MAP.lift(x, y), scale: scale || this.scale };
    if (now) { this.glide = null; this.scale = to.scale; this.cam = { x: to.x, y: to.y }; this.placeCam(); this.settle(); } else { steer(this, to.scale, to); this.glide = to; }
  };
  R.afar = function () { return !!MAP.big && this.scale < 15; }; /* too small to build by finger */
  R.wholeMap = function () { const z = this.zoomRange(), far = this.scale > z.min * 1.12, h = this.hero || { x: MAP.cols / 2, y: 7 }; this.look(far ? (course()[0] + course()[2]) / 2 : h.x, far ? (MAP.def.wide ? 3.6 : 6.9) : h.y, far ? z.min : z.mid); return far; };

  const resize = R.resize;
  R.resize = function () {
    if (!MAP.big) { this.cam = this.camOf = null; return resize.call(this); }
    const box = this.cv.parentElement.getBoundingClientRect(), W = Math.max(50, box.width), H = Math.max(50, box.height), was = this.scale && this._mid ? this.scale / this._mid : 1;
    this.dpr = Math.min(this.cap || OMW.SHARP, window.devicePixelRatio || 1); this.cv.width = Math.round(W * this.dpr); this.cv.height = Math.round(H * this.dpr); this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
    this.W = W; this.H = H; this.portrait = false; this.pan.x = this.pan.y = 0;
    const z = this.zoomRange(), flat = W > H, fresh = !this.cam || this.camOf !== MAP.id || MAP.def.wide && flat !== this._flat; this._flat = flat; this._mid = z.mid;
    this.scale = fresh ? z.mid : clamp(z.mid * was, z.min, z.max); if (fresh) { this.cam = MAP.def.wide ? { x: 12, y: 3.6 } : { x: 8, y: 6 }; this.camOf = MAP.id; }
    this.glide = null; this.sprites.clear(); this._sharp = this.scale; this.placeCam(); this.paintBackground();
  };
  const paint = R.paintBackground;
  R.paintBackground = function () { const p = pic(); if (!p) return paint.call(this); this.bg = p; this.water = null; };

  /* ---------- hills ---------- */
  R.sx = function (x, y) { return this.ox + ((this.portrait ? y : x) + .5) * this.scale; };
  R.sy = function (x, y) { return this.oy + ((this.portrait ? x : y) + .5 - (MAP.relief ? MAP.lift(x, y) : 0)) * this.scale; };
  const worldAt = R.worldAt, tileAt = R.tileAt;
  R.worldAt = function (px, py) {
    if (!MAP.big) return worldAt.call(this, px, py);
    const x = (px - this.ox) / this.scale - .5, v = (py - this.oy) / this.scale - .5; let y = v + 2.4;
    while (y > v - .8 && y - MAP.lift(x, y) > v) y -= .06; /* the nearest ground seen at that spot */
    return { x, y };
  };
  R.tileAt = function (px, py) {
    if (!MAP.big) return tileAt.call(this, px, py);
    const u = (px - this.ox) / this.scale - .5, v = (py - this.oy) / this.scale - .5, x = Math.round(u); let best = null, bd = .95;
    for (let y = 0; y < MAP.rows; y++) if (MAP.inBounds(x, y)) { const d = Math.abs(y - MAP.lift(x, y) - v) + (MAP.isOpen(x, y) ? 0 : .12); if (d < bd) { bd = d; best = { x, y }; } }
    return best;
  };

  /* ---------- the picture, and what moves in it ---------- */
  const draw = R.draw;
  R.draw = function (view, dt, simDt) {
    if (MAP.big && this.cam) {
      /* a chosen tower comes out from under the panel */
      const sel = view.selected, key = sel && view.cover ? sel.id + ':' + Math.round(view.cover.w) + ':' + Math.round(view.cover.h) : '';
      if (key !== this._cover) {
        this._cover = key;
        if (key) {
          const side = view.cover.w < this.W * .7, s = this.scale, m = s * 1.6, right = this.W - (side ? view.cover.w : 0) - m, low = this.H - (side ? s : view.cover.h) - m * .6, px = this.sx(sel.x, sel.y), py = this.sy(sel.x, sel.y), dx = clamp(px, m, Math.max(m, right)) - px, dy = clamp(py, 46 + m, Math.max(46 + m, low)) - py;
          if (Math.abs(dx) + Math.abs(dy) > 2) this.glide = { x: this.cam.x - dx / s, y: this.cam.y - dy / s, scale: s };
        }
      }
      const g = this.glide;
      if (g) {
        const e = 1 - Math.exp(-dt * (g.slow || 7)); this.cam.x += (g.x - this.cam.x) * e; this.cam.y += (g.y - this.cam.y) * e; this.scale *= Math.pow(g.scale / this.scale, e);
        const bx = this.cam.x, by = this.cam.y; this.placeCam();
        if (Math.hypot(g.x - bx, g.y - by) * this.scale < .5 && Math.abs(g.scale / this.scale - 1) < .002 || Math.hypot(bx - this.cam.x, by - this.cam.y) > .02 && Math.abs(g.scale / this.scale - 1) < .002) { this.scale = g.scale; this.placeCam(); this.glide = null; this.settle(); }
      }
      view = Object.assign({}, view, { cover: null });
    }
    this.view = view; this.wave = view.run.wave;
    draw.call(this, view, dt, simDt);
    if (MAP.big) { this.drawWarnings(view); }
  };
  /* ---------- the picture's sun ---------- everything that stands throws the same long shadow as the trees in the render.
     SUN: how far the shadow of a spot runs right and down for each unit of height on screen (the light in tools/world/scene.py) */
  const SUN = [1.3, .46];
  R.sunShadows = function (c, s, k) {
    const cast = (key, w, h, ax, ay, x, y, a, paint) => {
      const out = x < -s * 3 || y < -s * 2 || x > this.W + s || y > this.H + s; if (out && (this.sprites.has(key) || this._made || this.sprites.size > 400 || this.roams())) return; /* out of sight it is only painted ahead, one at a time, while the map rests */
      const im = this.budget(key, key, w, h, ax, ay, g => { paint(g); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1a1830'; g.fillRect(0, 0, 4000, 4000); }); if (out) return;
      c.save(); c.globalAlpha = a * (this.sky ? this.sky.shade : 1); c.translate(x, y); c.transform(k, 0, -SUN[0] * k, -SUN[1] * k, 0, 0); c.drawImage(im, -ax, -ay, w, h); c.restore();
    };
    const { run, sim } = this.view, pic_ = (key, name, w, x, y) => { const im = Art.img(name); if (!im) return; const h = w * im.naturalHeight / im.naturalWidth; cast(key, w + 4, h + 4, w / 2 + 2, h, x, y, .42, g => g.drawImage(im, -w / 2, -h + 2, w, h)); };
    pic_('sh:rift', 'rift', 78, this.sx(0, MAP.way[0][1]), this.sy(0, MAP.way[0][1]) + 13 * k); for (const [x, y] of MAP.rifts()) pic_('sh:rift', 'rift', 78, this.sx(x, y), this.sy(x, y) + 13 * k);
    if (!Art.img('gate_' + MAP.id)) for (const [ex, ey] of MAP.ends()) pic_('sh:gate', 'gate', 108, this.sx(ex, ey), this.sy(ex, ey) + 14 * k);
    for (const t of run.towers) { const st = Art.stage.of(t.type, t.a, t.b, t.emp); cast('sh:' + t.type + st.a + st.b + st.stage, 84, 100, 42, 86, this.sx(t.x, t.y), this.sy(t.x, t.y) + 11 * k, .42, g => { g.translate(0, -11); Art.drawTower(g, t.type, -.4, .1, 0, false, st); }); }
    if (sim.active && (this.calm || !this.sky || !this.shadowOf)) /* otherwise everyone brings a shadow of their own shape: art-body.js */ for (const e of sim.enemies) if (!e.dead && e.out > .75 && !e.def.fly) { const h = Art.unitHeight(e.type), w = h * 1.7; cast('sh:' + e.type, w, h + 16, w / 2, h + 8, this.sx(e.x, e.y), this.sy(e.x, e.y) + 9 * k, .34, g => { g.translate(0, -8); Art.drawEnemy(g, e.type, 0, { bare: true }); }); }
    const man = (x, y, h) => { c.save(); c.globalAlpha = .32 * (this.sky ? this.sky.shade : 1); c.fillStyle = '#1a1830'; c.translate(this.sx(x, y), this.sy(x, y) + 8 * k); c.rotate(Math.atan2(SUN[1], SUN[0])); c.beginPath(); c.ellipse(h * .62 * k, 0, h * .66 * k, h * .15 * k, 0, 0, TAU); c.fill(); c.restore(); };
    if (sim.hero && !sim.hero.dead) man(sim.hero.x, sim.hero.y, 28);
    for (const t of run.towers) if (OMW.TOWERS[t.type].kind === 'guard') for (const m of sim.rt(t).squad) if (!m.dead) man(m.x, m.y, 24);
  };
  /* ---------- what is happening off screen ---------- arrows at the edge: a boss, whoever is closest to the gate, whoever leads from the second rift */
  R.drawWarnings = function ({ sim, run, selected, showGrid }) {
    this.alerts = []; if (!sim.active || selected || showGrid) return;
    const L = MAP.length, lead = f => sim.enemies.reduce((m, e) => (!e.dead && e.out > .6 && f(e) && (!m || e.d > m.d) ? e : m), null), c = this.c, top = 74, low = this.H - 74, side = 30;
    for (const e of [lead(e => e.boss), lead(e => e.d > L * .55), ...MAP.sides.map((q, i) => lead(e => e.lane === i + 1))]) {
      if (!e || this.alerts.some(a => a.e === e)) continue;
      const x = this.sx(e.x, e.y), y = this.sy(e.x, e.y); if (x > 4 && x < this.W - 4 && y > 44 && y < this.H - 40) continue;
      let px = clamp(x, side, this.W - side), py = clamp(y, top, Math.max(top, low)); if (px < 70 && py < 150) py = 150; /* clear of the clock, and of the battle items */ else if (px > this.W - 76 && py < 392) px = this.W - 76; if (this.alerts.some(a => Math.hypot(a.x - px, a.y - py) < 40)) continue;
      this.alerts.push({ e, x: px, y: py });
      const hot = e.boss || L - e.d < 22, r = 15 + (hot ? Math.sin(this.time * 7) * 1.6 : 0), a = Math.atan2(y - py, x - px);
      /* a medallion with the face of whoever is coming */
      c.save(); c.translate(px, py); this.blob(hot ? '#ff3a1a' : '#ff9a2a', 0, 0, r * 2.1, hot ? .55 + .2 * Math.sin(this.time * 7) : .35);
      let q = c.createLinearGradient(-r, -r, r, r); q.addColorStop(0, '#fff0bc'); q.addColorStop(.4, '#c08a34'); q.addColorStop(1, '#5c3a12'); c.fillStyle = '#120a06'; c.beginPath(); c.arc(0, 0, r + 3.4, 0, TAU); c.fill(); c.fillStyle = q; c.beginPath(); c.arc(0, 0, r + 2.2, 0, TAU); c.fill();
      q = c.createRadialGradient(-r * .3, -r * .4, 0, 0, 0, r); q.addColorStop(0, hot ? '#8a2a1c' : '#7a5420'); q.addColorStop(1, hot ? '#2a0a08' : '#2a1808'); c.fillStyle = q; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      const face = Art.img(e.type); if (face) { const w = r * 2.5, h = w * face.naturalHeight / face.naturalWidth; c.save(); c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(face, -w / 2, -r * .92, w, h); c.restore(); }
      else { c.fillStyle = '#ffe6b0'; c.font = '900 17px "OMW Head", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 0, 1); }
      if (e.boss) { /* its health runs round the rim */ c.lineWidth = 3.6; c.strokeStyle = '#1a0608'; c.beginPath(); c.arc(0, 0, r + 3, 0, TAU); c.stroke(); c.lineWidth = 2; c.strokeStyle = '#d23a30'; c.beginPath(); c.arc(0, 0, r + 3, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, e.hp / e.maxHp)); c.stroke(); }
      c.rotate(a); c.fillStyle = hot ? '#b8322a' : '#c99a4e'; c.strokeStyle = '#1a0a04'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(r + 14, 0); c.quadraticCurveTo(r + 8, -3, r + 5, -7); c.quadraticCurveTo(r + 7.5, 0, r + 5, 7); c.quadraticCurveTo(r + 8, 3, r + 14, 0); c.closePath(); c.fill(); c.stroke(); c.restore();
    }
  };
  /* the picture is cut once into small canvases: phones redraw those far faster than a corner of one huge image.
     A half-size set serves the zoomed-out view. */
  const TILE = 512, sets = {}; let held = '';
  const cut = (p, half) => {
    if (held !== MAP.id) { for (const k in sets) delete sets[k]; held = MAP.id; } /* one land in memory at a time */
    const key = MAP.id + half; if (sets[key]) return sets[key]; const z = half ? .5 : 1, step = TILE / z, l = [];
    for (let y = 0; y < p.naturalHeight; y += step) for (let x = 0; x < p.naturalWidth; x += step) {
      const w = Math.min(step + 2, p.naturalWidth - x), h = Math.min(step + 2, p.naturalHeight - y), v = document.createElement('canvas'); v.width = Math.ceil(w * z); v.height = Math.ceil(h * z); const g = v.getContext('2d', { alpha: false }); g.imageSmoothingQuality = 'high'; g.drawImage(p, x, y, w, h, 0, 0, w * z, h * z); l.push([v, x, y, w, h]);
    }
    return (sets[key] = l);
  };
  R.mapView = V; R.mapTiles = () => { const p = pic(); return p && cut(p, softer()); };
  /* with sharp pieces on top, the picture beneath only bridges the first second: half its size is enough */
  const softer = () => !!(R.hasSharp && R.hasSharp());
  R.drawGround = function () {
    const c = this.c, p = pic(); if (!p || !this.cam) return c.drawImage(this.bg, 0, 0, this.W, this.H);
    const s = this.scale, k = s / (p.naturalWidth / V.w), ox = this.ox + (V.x0 + .5) * s, oy = this.oy + (V.y0 + .5) * s; c.imageSmoothingQuality = 'low';
    for (const [v, x, y, w, h] of cut(p, softer() || k * this.dpr < .6)) { const a = ox + x * k, b = oy + y * k; if (a < this.W && b < this.H && a + w * k > 0 && b + h * k > 0 && !(this.sharpOver && this.sharpOver(Math.max(0, a), Math.max(0, b), Math.min(this.W, a + w * k), Math.min(this.H, b + h * k)))) c.drawImage(v, a, b, w * k, h * k); }
    if (this.drawSharp) this.drawSharp();
  };
  const hash = n => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
  const portal = R.drawPortal;
  R.drawPortal = function (T) {
    if (MAP.big && MAP.river) {
      const c = this.c, s = this.scale, k = s / Art.TILE, r = MAP.river, L = LIVE[MAP.id], flat = (x, y) => [this.ox + (x + .5) * s, this.oy + (y + .7) * s], seen = (x, y) => x > -40 && y > -40 && x < this.W + 40 && y < this.H + 40;
      c.lineCap = 'round'; c.strokeStyle = '#f2feff';
      /* ripples ride the current; none are drawn under the bridges */
      for (let i = 0; i < (Art.flows && Art.flows() ? 0 : 70); i++) {
        const q = (T * .022 * (1 + hash(i) * .5) + hash(i + 9)) % 1, n = 58 + q * (r.length - 70), j = Math.floor(n), a = r[j], b = r[j + 1]; if (!b || a[1] < -.2) continue;
        const o = (hash(i + 31) - .5) * .8, x = a[0] + (b[0] - a[0]) * (n - j) + o, y = a[1] + (b[1] - a[1]) * (n - j); if (MAP.away(x, y) < .85) continue;
        const [px, py] = flat(x, y); if (!seen(px, py)) continue; const f = Math.sin((T * (.5 + hash(i + 5)) + i) % Math.PI), len = (2.5 + 4 * f) * k;
        c.globalAlpha = .5 * f; c.lineWidth = 1.5 * k; c.beginPath(); c.moveTo(px - len, py); c.quadraticCurveTo(px, py - 2 * k, px + len, py); c.stroke();
      }
      const F = L.fall, [fx, fy] = F ? flat(F.x, F.y) : [];
      if (F && !(Art.flows && Art.flows()) && fy > -20 && fx > -80 && fx < this.W + 80) { /* the waterfall: streaks race down, spray and mist rise */
        for (let i = 0; i < 26; i++) { const q = (T * (.75 + hash(i) * .5) + hash(i + 3)) % 1, x = fx + (hash(i + 7) - .5) * 2 * (F.w - .08) * s * .92, y = fy - F.h * s * (1 - q * q), len = (9 + 26 * q) * k; c.globalAlpha = .6 * Math.sin(q * Math.PI); c.strokeStyle = i % 3 ? '#ffffff' : '#a8ecff'; c.lineWidth = (1 + hash(i + 2) * 2.2) * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (hash(i) - .5) * 3 * k, y + Math.min(len, fy - y)); c.stroke(); }
        c.globalAlpha = 1;
        for (let i = 0; i < 9; i++) { const q = (T * .33 + i / 9) % 1; this.blob('#ffffff', fx + (hash(i + 1) - .5) * 2 * F.w * s * (1 + q * .7), fy - q * 26 * k, (12 + q * 22) * k, (1 - q) * .3); }
      }
      c.globalAlpha = 1; this.sunShadows(c, s, k);
    }
    portal.call(this, T);
  };
  /* the map-choice card shows the real picture */
  const thumb = Art.mapThumb, thumbs = {};
  Art.mapThumb = function (id) {
    const p = OMW.mapDef(id).big && Art.img('world_' + id); if (!p) return thumb(id); if (thumbs[id]) return thumbs[id];
    const v = document.createElement('canvas'); v.width = 402; v.height = 234; const c = v.getContext('2d'), E = view(OMW.mapDef(id)), z = 402 / (E[2] - E[0]), top = { blossom: 5.6, lagoon: 6.4, monsoon: 6.4, desert: 6.4, autumn: 2.2, ruins: 1.7, winter: 1.6, sky: .1, harbour: .1, garden: .1 }[id] || 0, w = p.naturalWidth, k = w / 402, H = v.height = Math.min(234, Math.floor(p.naturalHeight / k - top * z)); c.imageSmoothingQuality = 'high'; c.drawImage(p, 0, top * z * k, w, H * k, 0, 0, 402, H); /* top: how many tiles of the picture's upper edge the card leaves out */
    { const g = Art.img('gate_' + id), e = { citadel: [31.75, 7.65], gorge: [31.7, 10.35], temple: [31.6, 10.1], blossom: [12.6, 11.6], lagoon: [6.6, 13.7], monsoon: [6.6, 13.8], desert: [4.2, 10.0], autumn: [7.3, 1.8], ruins: [7.3, 2.1], winter: [4.0, 1.9], sky: [23.5, 5.7], harbour: [24.1, 5.7], garden: [12.3, 4.8] }[id]; if (g && e) for (const [ex, ey] of id === 'ruins' ? [e, [.7, 2.1]] : [e]) { const gw = 2.9 * z, gh = gw * g.naturalHeight / g.naturalWidth; c.drawImage(g, (ex - E[0]) * z - gw / 2, (ey - E[1] - top + 1.1) * z - gh, gw, gh); } } /* the castle, which the game draws over the land */
    return (thumbs[id] = v.toDataURL('image/jpeg', .88));
  };
})();
