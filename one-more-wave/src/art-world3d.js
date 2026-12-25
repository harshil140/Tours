'use strict';
/* === rendered worlds === maps bigger than the screen, modelled and lit in 3D by tools/world/ and kept as one picture.
   The camera slides and zooms over it; `lift` raises everything that stands on a hill. Moving water, mist and birds are drawn live. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW;
  /* the picture's edges in tile-centre coordinates: VIEW in tools/world/scene.py */
  const V = { x0: -3.7, y0: -3.1, x1: 34.7, y1: 17.9 }, VW = V.x1 - V.x0, VH = V.y1 - V.y0;
  const LIVE = { citadel: { fires: [[8, 16], [3.6, 1.05], [24.4, 15.2], [30.6, 14]], fall: { x: 14.42, y: -.62, w: .74, h: 3.4 } } };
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
    draw.call(this, view, dt, simDt);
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
      c.globalAlpha = 1;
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
