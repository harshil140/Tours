'use strict';
/* === rendered worlds === maps bigger than the screen, modelled and lit in 3D by tools/world/ and kept as one picture.
   The camera slides and zooms over it; `lift` raises everything that stands on a hill. Moving water, mist and birds are drawn live. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW;
  /* the picture's edges in tile-centre coordinates: VIEW in tools/world/scene.py */
  const V = { x0: -3.7, y0: -3.1, x1: 34.7, y1: 17.9 }, VW = V.x1 - V.x0, VH = V.y1 - V.y0;
  const LIVE = { citadel: { fires: [[10.7, 17.1], [3.6, 1.05], [24.4, 15.2], [30.6, 14]], fall: { x: 14.42, y: -.62, w: .74, h: 3.4 }, cut: [[11.9, 1.5, 15.7, 3.9], [11.8, 5.65, 15.6, 8.05], [11.4, 10.35, 15.2, 12.75]] } };
  const pic = () => MAP.big && Art.img('world_' + MAP.id);
  const clamp = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));

  /* ---------- camera ---------- cam: the tile in the middle of the screen */
  R.zoomRange = function () {
    const min = Math.max(this.W / VW, this.H / VH), mid = Math.max(min, clamp(Math.sqrt(this.W * this.H) / 14.5, 38, 58));
    return { min, mid, max: Math.max(min, mid * 1.7) };
  };
  R.placeCam = function () {
    const s = this.scale, w = this.W / s / 2, h = this.H / s / 2, q = this.cam;
    q.x = clamp(q.x, V.x0 + w, V.x1 - w); q.y = clamp(q.y, V.y0 + h, V.y1 - h);
    this.ox = this.W / 2 - (q.x + .5) * s; this.oy = this.H / 2 - (q.y + .5) * s;
    this.fires = LIVE[MAP.id].fires.map(([x, y]) => [this.sx(x, y), this.sy(x, y), 1]);
  };
  R.stopCam = function () { this.glide = null; };
  R.dragCam = function (dx, dy) { this.glide = null; this.cam.x -= dx / this.scale; this.cam.y -= dy / this.scale; this.placeCam(); };
  /* zoom, keeping the spot under (px, py) where it is */
  R.zoomTo = function (scale, px, py) {
    const z = this.zoomRange(), to = clamp(scale, z.min, z.max), u = (px - this.ox) / this.scale, v = (py - this.oy) / this.scale; this.glide = null;
    this.scale = to; this.cam.x = u - .5 + (this.W / 2 - px) / to; this.cam.y = v - .5 + (this.H / 2 - py) / to; this.placeCam();
  };
  /* sprites are sharpened again once the fingers rest */
  R.settle = function () { if (this._sharp !== this.scale) { this._sharp = this.scale; this.sprites.clear(); } };
  R.look = function (x, y, scale, now) {
    const to = { x, y: y - MAP.lift(x, y), scale: scale || this.scale };
    if (now) { this.glide = null; this.scale = to.scale; this.cam = { x: to.x, y: to.y }; this.placeCam(); this.settle(); } else { const s = to.scale, w = this.W / s / 2, h = this.H / s / 2; to.x = clamp(to.x, V.x0 + w, V.x1 - w); to.y = clamp(to.y, V.y0 + h, V.y1 - h); this.glide = to; }
  };
  R.wholeMap = function () { const z = this.zoomRange(), far = this.scale > z.min * 1.12, h = this.hero || { x: 16, y: 7 }; this.look(far ? 15.5 : h.x, far ? 6.9 : h.y, far ? z.min : z.mid); return far; };

  const resize = R.resize;
  R.resize = function () {
    if (!MAP.big) { this.cam = this.camOf = null; return resize.call(this); }
    const box = this.cv.parentElement.getBoundingClientRect(), W = Math.max(50, box.width), H = Math.max(50, box.height), was = this.scale && this._mid ? this.scale / this._mid : 1;
    this.dpr = Math.min(2, window.devicePixelRatio || 1); this.cv.width = Math.round(W * this.dpr); this.cv.height = Math.round(H * this.dpr); this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
    this.W = W; this.H = H; this.portrait = false; this.pan.x = this.pan.y = 0;
    const z = this.zoomRange(), fresh = !this.cam || this.camOf !== MAP.id; this._mid = z.mid;
    this.scale = fresh ? z.mid : clamp(z.mid * was, z.min, z.max); if (fresh) { this.cam = { x: 8, y: 6 }; this.camOf = MAP.id; }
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
    const u = (px - this.ox) / this.scale - .5, v = (py - this.oy) / this.scale - .5, x = Math.round(u); let best = null, bd = .62;
    for (let y = 0; y < MAP.rows; y++) if (MAP.inBounds(x, y)) { const d = Math.abs(y - MAP.lift(x, y) - v) + (MAP.isOpen(x, y) ? (MAP.def.plots ? -.2 : 0) : .12); if (d < bd) { bd = d; best = { x, y }; } }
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
    this.view = view; this.wave = view.run.wave; this.gaps = view.sim.active ? view.sim.gaps : null;
    draw.call(this, view, dt, simDt);
    if (MAP.big) { this.drawBridgeMarks(view); this.drawWarnings(view); }
  };
  /* ---------- the picture's sun ---------- everything that stands throws the same long shadow as the trees in the render.
     SUN: how far the shadow of a spot runs right and down for each unit of height on screen (the light in tools/world/scene.py) */
  const SUN = [1.3, .46];
  R.sunShadows = function (c, s, k) {
    const cast = (key, w, h, ax, ay, x, y, a, paint) => {
      if (x < -s * 3 || y < -s * 2 || x > this.W + s || y > this.H + s) return;
      const im = this.budget(key, key, w, h, ax, ay, g => { paint(g); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1a1830'; g.fillRect(0, 0, 4000, 4000); });
      c.save(); c.globalAlpha = a; c.translate(x, y); c.transform(k, 0, -SUN[0] * k, -SUN[1] * k, 0, 0); c.drawImage(im, -ax, -ay, w, h); c.restore();
    };
    const { run, sim } = this.view, last = MAP.way[MAP.way.length - 1][1], pic_ = (key, name, w, x, y) => { const im = Art.img(name); if (!im) return; const h = w * im.naturalHeight / im.naturalWidth; cast(key, w + 4, h + 4, w / 2 + 2, h, x, y, .42, g => g.drawImage(im, -w / 2, -h + 2, w, h)); };
    pic_('sh:rift', 'rift', 66, this.sx(0, MAP.way[0][1]), this.sy(0, MAP.way[0][1]) + 13 * k); if (MAP.side) pic_('sh:rift', 'rift', 66, this.sx(0, MAP.side.at[1]), this.sy(0, MAP.side.at[1]) + 13 * k);
    pic_('sh:gate', 'royalguard', 108, this.sx(MAP.cols - .5, last), this.sy(MAP.cols - .5, last) + 14 * k);
    for (const t of run.towers) { const st = Art.stage.of(t.type, t.a, t.b, t.emp); cast('sh:' + t.type + st.a + st.b + st.stage, 84, 100, 42, 86, this.sx(t.x, t.y), this.sy(t.x, t.y) + 11 * k, .42, g => { g.translate(0, -11); Art.drawTower(g, t.type, -.4, .1, 0, false, st); }); }
    if (sim.active) for (const e of sim.enemies) if (!e.dead && e.out > .75) { const h = Art.unitHeight(e.type), w = h * 1.7; cast('sh:' + e.type, w, h + 16, w / 2, h + 8, this.sx(e.x, e.y), this.sy(e.x, e.y) + 9 * k, .34, g => { g.translate(0, -8); Art.drawEnemy(g, e.type, 0, {}); }); }
    const man = (x, y, h) => { c.save(); c.globalAlpha = .32; c.fillStyle = '#1a1830'; c.translate(this.sx(x, y), this.sy(x, y) + 8 * k); c.rotate(Math.atan2(SUN[1], SUN[0])); c.beginPath(); c.ellipse(h * .62 * k, 0, h * .66 * k, h * .15 * k, 0, 0, TAU); c.fill(); c.restore(); };
    if (sim.hero && !sim.hero.dead) man(sim.hero.x, sim.hero.y, 34);
    for (const t of run.towers) if (OMW.TOWERS[t.type].kind === 'guard') for (const m of sim.rt(t).squad) if (!m.dead) man(m.x, m.y, 24);
  };
  /* ---------- breaking bridges ---------- a medal over each bridge while one can still be cut this wave */
  const coin = (r, b) => [r.sx(b.x, b.y), r.sy(b.x, b.y) - r.scale * 1.05, Math.max(17, r.scale * .36)];
  R.bridgeAt = function (px, py, sim) {
    if (!MAP.big || !sim.active || !(sim.cuts > 0) || sim.gaps.length) return -1;
    return MAP.bridges.findIndex(b => { const [x, y, r] = coin(this, b); return Math.hypot(px - x, py - y) < r + 7; });
  };
  R.drawBridgeMarks = function ({ sim, showGrid }) {
    if (!sim.active || !(sim.cuts > 0) || sim.gaps.length || showGrid) return;
    const c = this.c, T = this.time;
    for (const b of MAP.bridges) {
      const [x, y, r0] = coin(this, b); if (x < -30 || y < -30 || x > this.W + 30 || y > this.H + 30) continue;
      const on = sim.enemies.some(e => !e.dead && Math.hypot(e.x - b.x, e.y - b.y) < 1), r = r0 * (on ? 1.08 + .07 * Math.sin(T * 9) : 1);
      c.save(); c.translate(x, y); if (on) { c.globalCompositeOperation = 'lighter'; this.blob('#ff9a3a', 0, 0, r * 2, .6); c.globalCompositeOperation = 'source-over'; }
      const g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#ffe6a4'); g.addColorStop(.5, '#c98a35'); g.addColorStop(1, '#6d3f12');
      c.fillStyle = '#0009'; c.beginPath(); c.arc(0, 2.5, r + 1.5, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.fillStyle = on ? '#7a2410' : '#2c3a52'; c.beginPath(); c.arc(0, 0, r * .8, 0, TAU); c.fill();
      /* an axe */
      c.rotate(.6 + (on ? Math.sin(T * 9) * .16 : 0)); c.lineCap = 'round'; c.strokeStyle = '#2a1608'; c.lineWidth = r * .24; c.beginPath(); c.moveTo(0, r * .56); c.lineTo(0, -r * .5); c.stroke(); c.strokeStyle = '#d39a56'; c.lineWidth = r * .14; c.stroke();
      c.fillStyle = '#eef4fb'; c.strokeStyle = '#1a2030'; c.lineWidth = r * .07; c.beginPath(); c.moveTo(-r * .06, -r * .46); c.quadraticCurveTo(r * .3, -r * .5, r * .46, -r * .66); c.quadraticCurveTo(r * .62, -r * .28, r * .44, r * .1); c.quadraticCurveTo(r * .3, -r * .1, -r * .06, -r * .12); c.closePath(); c.fill(); c.stroke(); c.restore();
    }
  };
  /* ---------- what is happening off screen ---------- arrows at the edge: a boss, whoever is closest to the gate, whoever leads from the second rift */
  R.drawWarnings = function ({ sim, run, selected, showGrid }) {
    this.alerts = []; if (!sim.active || selected || showGrid) return;
    const L = MAP.length, lead = f => sim.enemies.reduce((m, e) => (!e.dead && e.out > .6 && f(e) && (!m || e.d > m.d) ? e : m), null), c = this.c, top = 74, low = this.H - 74, side = 30;
    for (const e of [lead(e => e.boss), lead(e => e.d > L * .55), lead(e => e.lane)]) {
      if (!e || this.alerts.some(a => a.e === e)) continue;
      const x = this.sx(e.x, e.y), y = this.sy(e.x, e.y); if (x > 4 && x < this.W - 4 && y > 44 && y < this.H - 40) continue;
      const px = clamp(x, side, this.W - side), py = clamp(y, top, Math.max(top, low)); if (this.alerts.some(a => Math.hypot(a.x - px, a.y - py) < 40)) continue;
      this.alerts.push({ e, x: px, y: py });
      const hot = e.boss || L - e.d < 22, r = 15 + (hot ? Math.sin(this.time * 7) * 1.6 : 0), a = Math.atan2(y - py, x - px);
      c.save(); c.translate(px, py); c.fillStyle = '#0008'; c.beginPath(); c.arc(0, 2, r + 2, 0, TAU); c.fill(); c.fillStyle = hot ? '#d92f22' : '#c97a16'; c.strokeStyle = '#ffe6b0'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = '900 17px "OMW Head", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 0, 1);
      c.rotate(a); c.fillStyle = hot ? '#ff5a40' : '#ffb23a'; c.strokeStyle = '#2a0e06'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(r + 11, 0); c.lineTo(r + 2, -7); c.lineTo(r + 2, 7); c.closePath(); c.fill(); c.stroke(); c.restore();
    }
  };
  R.drawGround = function () {
    const c = this.c, p = pic(); if (!p || !this.cam) return c.drawImage(this.bg, 0, 0, this.W, this.H);
    const s = this.scale, z = p.naturalWidth / VW, x = Math.max(0, (-this.ox / s - .5 - V.x0) * z), y = Math.max(0, (-this.oy / s - .5 - V.y0) * z), w = Math.min(p.naturalWidth - x, this.W / s * z), h = Math.min(p.naturalHeight - y, this.H / s * z);
    c.imageSmoothingQuality = 'medium'; c.drawImage(p, x, y, w, h, 0, 0, this.W, this.H);
  };
  const hash = n => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
  const portal = R.drawPortal;
  R.drawPortal = function (T) {
    if (MAP.big && MAP.river) {
      const c = this.c, s = this.scale, k = s / Art.TILE, r = MAP.river, L = LIVE[MAP.id], flat = (x, y) => [this.ox + (x + .5) * s, this.oy + (y + .7) * s], seen = (x, y) => x > -40 && y > -40 && x < this.W + 40 && y < this.H + 40;
      c.lineCap = 'round'; c.strokeStyle = '#f2feff';
      /* ripples ride the current; none are drawn under the bridges */
      for (let i = 0; i < 70; i++) {
        const q = (T * .022 * (1 + hash(i) * .5) + hash(i + 9)) % 1, n = 58 + q * (r.length - 70), j = Math.floor(n), a = r[j], b = r[j + 1]; if (!b || a[1] < -.2) continue;
        const o = (hash(i + 31) - .5) * .8, x = a[0] + (b[0] - a[0]) * (n - j) + o, y = a[1] + (b[1] - a[1]) * (n - j); if (MAP.away(x, y) < .85) continue;
        const [px, py] = flat(x, y); if (!seen(px, py)) continue; const f = Math.sin((T * (.5 + hash(i + 5)) + i) % Math.PI), len = (2.5 + 4 * f) * k;
        c.globalAlpha = .5 * f; c.lineWidth = 1.5 * k; c.beginPath(); c.moveTo(px - len, py); c.quadraticCurveTo(px, py - 2 * k, px + len, py); c.stroke();
      }
      const F = L.fall, [fx, fy] = flat(F.x, F.y);
      if (F && fy > -20 && fx > -80 && fx < this.W + 80) { /* the waterfall: streaks race down, spray and mist rise */
        for (let i = 0; i < 26; i++) { const q = (T * (.75 + hash(i) * .5) + hash(i + 3)) % 1, x = fx + (hash(i + 7) - .5) * 2 * (F.w - .08) * s * .92, y = fy - F.h * s * (1 - q * q), len = (9 + 26 * q) * k; c.globalAlpha = .6 * Math.sin(q * Math.PI); c.strokeStyle = i % 3 ? '#ffffff' : '#a8ecff'; c.lineWidth = (1 + hash(i + 2) * 2.2) * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (hash(i) - .5) * 3 * k, y + Math.min(len, fy - y)); c.stroke(); }
        c.globalAlpha = 1;
        for (let i = 0; i < 9; i++) { const q = (T * .33 + i / 9) % 1; this.blob('#ffffff', fx + (hash(i + 1) - .5) * 2 * F.w * s * (1 + q * .7), fy - q * 26 * k, (12 + q * 22) * k, (1 - q) * .3); }
      }
      /* a cut bridge: the same scene rendered with its middle gone */
      for (const g of this.gaps || []) { const im = Art.img('cut_' + MAP.id + '_' + g.i), b = L.cut[g.i]; if (!im) continue; c.globalAlpha = Math.max(0, Math.min(1, (6 - g.t) * 9, g.t * 3)); c.drawImage(im, this.ox + (b[0] + .5) * s, this.oy + (b[1] + .5) * s, (b[2] - b[0]) * s, (b[3] - b[1]) * s); }
      c.globalAlpha = 1; this.sunShadows(c, s, k);
    }
    portal.call(this, T);
  };
  /* the map-choice card shows the real picture */
  const thumb = Art.mapThumb, thumbs = {};
  Art.mapThumb = function (id) {
    const p = OMW.mapDef(id).big && Art.img('world_' + id); if (!p) return thumb(id); if (thumbs[id]) return thumbs[id];
    const v = document.createElement('canvas'); v.width = 402; v.height = 234; const c = v.getContext('2d'), w = p.naturalWidth, h = w * 234 / 402; c.imageSmoothingQuality = 'high'; c.drawImage(p, 0, Math.min(p.naturalHeight - h, h * .02) < 0 ? 0 : 0, w, Math.min(h, p.naturalHeight), 0, 0, 402, 234);
    return (thumbs[id] = v.toDataURL('image/jpeg', .88));
  };
})();
