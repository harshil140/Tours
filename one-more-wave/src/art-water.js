'use strict';
/* === running water === on the rendered maps. Light moves over the river in two drifting nets that only show where they cross, foam plays along
   the banks, the sun flashes on it, and the fall falls. The water's outline is read from the picture by tools/world/water.py. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW, V = R.mapView;
  /* bodies of water in tiles, and which way they run; fall: x, width, top and foot of the waterfall */
  const RIVER = {
    citadel: { box: [[13.62, .45, 15.25, 2.2], [13.1, 3.31, 15.41, 6.55], [12.98, 7.25, 14.93, 11.35], [11.54, 12.16, 13.87, 17.9]], run: [-.12, .62], fall: [13.93, .87, -3.1, -.4] },
    gorge: { box: [[28.17, 5.47, 33.89, 7.2], [7.52, 5.58, 16.41, 7.85], [-3.7, 5.77, 6, 7.74], [18.19, 5.77, 27.12, 7.3]], run: [.5, .05] },
    winter: { box: [[7.67, 7.45, 13.11, 9.43], [5.15, 7.79, 6.55, 9.35]], run: [.3, .05] },
    ruins: { box: [[3.38, 7.27, 5.02, 8.49]], run: [.04, .06], plain: true, slow: true }, /* the fountain */
    autumn: { box: [[-4.41, 6.37, -2.02, 7.87], [0.51, 6.95, 3.32, 8.76], [7.97, 7.04, 9.59, 8.51], [-0.95, 7.5, -0.18, 8.83], [4.01, 7.6, 7.21, 9.24]], run: [.3, .04] },
    desert: { box: [[3.28, 5.0, 5.42, 6.41]], run: [.03, .05], slow: true },
    blossom: { box: [[5.42, 8.2, 11.62, 11.43], [5.1, 12.58, 6.85, 14.87], [4.88, 15.08, 6.35, 17.95]], run: [-.05, .16], slow: true }, /* a pond: hardly any current */
    /* open sea on every side. fine: how sharp the moving light is painted; so much water at full sharpness would be too much for a phone. The picture holds its own depths */
    lagoon: { box: [[-6.15, -3.1, 13.05, 17.9]], run: [.05, .09], fine: 20, plain: true, slow: true },
    garden: { box: [[-.2, 5.7, 2.7, 7.8], [21.9, 5.7, 24.8, 7.8], [11.2, -.3, 13.4, 1.5]], run: [.03, .04], plain: true, slow: true },
    harbour: { box: [[-2.4, -.2, 26.4, 12.4]], run: [.06, .05], fine: 20, plain: true, slow: true },
    monsoon: { box: [[-6.15, -3.1, 13.05, 17.9]], run: [.22, .1], fine: 20, plain: true, slow: true, dim: .5 }, /* dim: under a dark sky the light on it is fainter */
    /* clip: the part of this fall that no leaf hides */
    temple: { box: [[17.12, -.21, 19.52, 2.49], [13.44, 3.02, 18.04, 17.95]], run: [-.22, .6], fall: [18.6, 1.42, -3.1, -.4], clip: [[18.65, -3.1], [19.99, -3.1], [19.95, -2.35], [19.15, -2.12], [19.14, -1.69], [19.45, -1.46], [19.59, -1.17], [20.05, -0.94], [20.0, -0.42], [18.61, -0.42], [18.83, -0.96], [19.08, -1.65], [19.01, -2.12], [18.88, -2.37]] }
  };
  const canvas = (w, h) => { const v = document.createElement('canvas'); v.width = w; v.height = h; return v; };
  /* a net of light that repeats without a seam */
  let net = null, mist = null, veil = null;
  const paint = () => {
    const N = 192, a = canvas(N, N), b = canvas(N, N), ga = a.getContext('2d'), gb = b.getContext('2d'), da = ga.createImageData(N, N), db = gb.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const px = x / N * TAU - 250, py = y / N * TAU - 250; let ix = px, iy = py, c = 1; for (let n = 0; n < 5; n++) { const t = 1.7 * (1 - 3.5 / (n + 1)), jx = px + Math.cos(t - ix) + Math.sin(t + iy), jy = py + Math.sin(t - iy) + Math.cos(t + ix); ix = jx; iy = jy; c += 1 / Math.hypot(px / (Math.sin(ix + t) / .005), py / (Math.cos(iy + t) / .005)); }
      const v = Math.min(1, Math.abs(1.17 - Math.pow(c / 5, 1.4)) ** 8), i = (y * N + x) * 4; da.data[i] = 214; da.data[i + 1] = 255; da.data[i + 2] = 246; da.data[i + 3] = v * 255;
      const u = x / N * TAU, w = y / N * TAU, m = .5 + .5 * Math.sin(u * 2 + 1.4 * Math.sin(w + 1) + Math.sin(u + w * 2)) * Math.cos(w * 2 + 1.2 * Math.sin(u * 2 + 2)); db.data[i] = db.data[i + 1] = db.data[i + 2] = 255; db.data[i + 3] = Math.max(0, Math.min(1, (m - .28) * 2)) * 255;
    }
    ga.putImageData(da, 0, 0); gb.putImageData(db, 0, 0); net = a; mist = b;
    /* threads of falling water */
    veil = canvas(64, 256); const g = veil.getContext('2d'); for (let i = 0; i < 70; i++) { const x = Math.random() * 64, y = Math.random() * 256, h = 30 + Math.random() * 90, w = 1 + Math.random() * 3; for (const o of [0, -256]) { const q = g.createLinearGradient(0, y + o, 0, y + o + h); q.addColorStop(0, '#fff0'); q.addColorStop(.7, `rgba(255,255,255,${.25 + Math.random() * .4})`); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(x, y + o, w, h); } }
  };
  /* the mask: one canvas for the water, one for the banks, and places where the sun may flash */
  const masks = {};
  const mask = id => {
    if (masks[id] !== undefined) return masks[id]; const im = Art.img('water_' + id); if (!im) return null;
    const w = im.naturalWidth, h = im.naturalHeight, t = canvas(w, h).getContext('2d', { willReadFrequently: true }); t.drawImage(im, 0, 0); const d = t.getImageData(0, 0, w, h), wet = canvas(w, h), bank = canvas(w, h), a = t.createImageData(w, h), b = t.createImageData(w, h), spots = [];
    for (let i = 0; i < w * h; i++) { const q = i * 4; a.data[q + 3] = d.data[q] < 26 ? 0 : d.data[q]; b.data[q] = b.data[q + 1] = b.data[q + 2] = 255; b.data[q + 3] = d.data[q + 1] < 30 ? 0 : d.data[q + 1]; if (d.data[q] > 240 && (i * 7919) % 97 === 0) spots.push([i % w / w * (V.x1 - V.x0) + V.x0, Math.floor(i / w) / h * (V.y1 - V.y0) + V.y0]); }
    wet.getContext('2d').putImageData(a, 0, 0); bank.getContext('2d').putImageData(b, 0, 0); return masks[id] = { wet, bank, spots, w, h, deep: depth(wet, w, h, id === 'gorge' || id === 'winter' ? [186, 222, 236] : [150, 186, 158]) };
  };
  /* depth: the bed shows through at the edge, the middle of the stream runs dark. Painted once from a blurred copy of the outline */
  const depth = (wet, w, h, shoal) => {
    const q = 7, a = canvas(Math.ceil(w / q), Math.ceil(h / q)), g = a.getContext('2d', { willReadFrequently: true }), W = a.width, H = a.height; g.drawImage(wet, 0, 0, W, H); const src = g.getImageData(0, 0, W, H), n = W * H; let v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = src.data[i * 4 + 3] / 255;
    const own = v.slice(); for (let k = 0; k < 3; k++) { const o = new Float32Array(n); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let t = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) t += v[Math.min(H - 1, Math.max(0, y + j)) * W + Math.min(W - 1, Math.max(0, x + i))]; o[y * W + x] = t / 9; } v = o; }
    for (let i = 0; i < n; i++) { const d = Math.max(0, Math.min(1, (v[i] - .5) * 2)), p = i * 4, near = d < .4; src.data[p] = near ? shoal[0] : 4; src.data[p + 1] = near ? shoal[1] : 46; src.data[p + 2] = near ? shoal[2] : 62; src.data[p + 3] = (own[i] > .02 ? 1 : 0) * (near ? (.4 - d) * .8 : (d - .4) * .8) * 255; }
    g.putImageData(src, 0, 0); const out = canvas(w >> 1, h >> 1), t = out.getContext('2d'); t.imageSmoothingQuality = 'high'; t.drawImage(a, 0, 0, w >> 1, h >> 1); t.globalCompositeOperation = 'destination-in'; t.drawImage(wet, 0, 0, w >> 1, h >> 1); return out;
  };
  /* never small, however little water is in sight: Android's web view keeps small canvases off the graphics chip, and then every picture is copied back and forth (AGENTS.md) */
  const sheets = () => ({ work: [canvas(256, 256), canvas(256, 256)], shine: canvas(256, 256), at: {} }), shared = sheets(), calmOnes = [];
  const fill = (g, tex, z, x, y, w, h, period) => { const p = g.createPattern(tex, 'repeat'), k = period * z / tex.width; p.setTransform(new DOMMatrix([k, 0, 0, k, x * z, y * z])); g.fillStyle = p; g.fillRect(0, 0, w, h); };
  Art.flows = () => MAP.big && RIVER[MAP.id] && !!Art.img('water_' + MAP.id);
  const ground = R.drawGround;
  R.drawGround = function () {
    ground.call(this); const L = Art.flows() && RIVER[MAP.id], M = L && mask(MAP.id); if (!M || !this.cam || this.opts.water === false) return; /* Settings, Moving water: without it the river stays as the land's picture shows it */ if (!net) paint();
    const c = this.c, s = this.scale, T = this.time, X = x => this.ox + (x + .5) * s, Y = y => this.oy + (y + .5) * s, z = Math.min(L.fine || 64, s * Math.min(2, this.dpr) * .7), night = this.sky ? 1 - this.sky.lamp : 1;
    if (!this.calm) for (const [bi, [bx0, by0, bx1, by1]] of L.box.entries()) {
      const own = L.slow ? calmOnes[bi] || (calmOnes[bi] = sheets()) : shared, { work, shine } = own;
      /* only the part on the screen */
      let x0 = Math.max(bx0, -this.ox / s - .5), y0 = Math.max(by0, -this.oy / s - .5), x1 = Math.min(bx1, (this.W - this.ox) / s - .5), y1 = Math.min(by1, (this.H - this.oy) / s - .5); if (x1 - x0 < .1 || y1 - y0 < .1) continue;
      /* still water (`slow`): its light is painted fifteen times a second, a little beyond the edges, and slides along with the land in between */
      let paintNow = true;
      if (L.slow) { const q = own.at; if (q.id === MAP.id && q.z === z && T >= q.t && T - q.t < .066 && x0 >= q.x0 - .001 && y0 >= q.y0 - .001 && x1 <= q.x1 + .001 && y1 <= q.y1 + .001) { paintNow = false; ({ x0, y0, x1, y1 } = q); } else { x0 = Math.max(bx0, x0 - .7); y0 = Math.max(by0, y0 - .7); x1 = Math.min(bx1, x1 + .7); y1 = Math.min(by1, y1 + .7); own.at = { id: MAP.id, z, t: T, x0, y0, x1, y1 }; } }
      const w = Math.ceil((x1 - x0) * z), h = Math.ceil((y1 - y0) * z), kx = M.w / (V.x1 - V.x0), ky = M.h / (V.y1 - V.y0), cut = [(x0 - V.x0) * kx, (y0 - V.y0) * ky, (x1 - x0) * kx, (y1 - y0) * ky, 0, 0, w, h], [rx, ry] = L.run;
      if (!L.plain) c.drawImage(M.deep, cut[0] / 2, cut[1] / 2, cut[2] / 2, cut[3] / 2, X(x0), Y(y0), (x1 - x0) * s, (y1 - y0) * s);
      if (paintNow) work.forEach((v, i) => { if (v.width < w || v.height < h) { v.width = Math.max(v.width, w); v.height = Math.max(v.height, h); } const g = v.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, v.width, v.height);
        if (!i) { fill(g, net, z, T * rx - x0, T * ry - y0, w, h, 2.1); g.globalCompositeOperation = 'destination-in'; fill(g, mist, z, T * rx * .35 - x0 + Math.sin(T * .3) * .2, T * ry * .4 - y0, w, h, 3.9); g.drawImage(M.wet, ...cut); }
        else { g.drawImage(M.bank, ...cut); /* lace of foam, not mist */ g.globalCompositeOperation = 'destination-in'; fill(g, net, z, T * rx * .7 - x0, T * ry * .7 - y0 + Math.sin(T * .9) * .07, w, h, 1.2); } });
      if (L.plain && paintNow) { const g = work[0].getContext('2d'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = .7; g.drawImage(work[1], 0, 0, w, h, 0, 0, w, h); g.globalAlpha = 1; } /* one layer less over the whole screen */
      /* it gives back the colour of the sky: gold and rose towards evening, the moon at night */
      if (this.sky) { const m = this.sky.mul, warm = Math.max(0, (m[0] - m[2]) / 255), cold = Math.max(0, (m[2] - m[0]) / 255), v = Math.min(1, warm * 1.9 + cold * .9); if (v > .05) { const g = shine.getContext('2d'), gold = warm > cold; if (paintNow) { if (shine.width < w || shine.height < h) { shine.width = Math.max(shine.width, w); shine.height = Math.max(shine.height, h); } /* it only ever grows: a new size on every picture of a drag means a new canvas each time */ g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); const q = g.createLinearGradient(0, 0, w * .5, h); q.addColorStop(0, gold ? '#ffd08a' : '#9ab8ff'); q.addColorStop(.55, gold ? '#ffb070' : '#5a78d0'); q.addColorStop(1, gold ? '#f0907c' : '#3a4e9a'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; g.drawImage(M.wet, ...cut); g.globalAlpha = 1; fill(g, mist, z, T * rx * .5 - x0, T * ry * .5 - y0, w, h, 4.6); /* broken into streaks that lie across the stream */ g.globalAlpha = .8; g.globalCompositeOperation = 'destination-out'; { const p = g.createPattern(mist, 'repeat'), k = z / mist.width; p.setTransform(new DOMMatrix([k * 2.6, 0, 0, k * .55, (Math.sin(T * .4) * .15 - x0) * z, (T * .12 - y0) * z])); g.fillStyle = p; g.fillRect(0, 0, w, h); } g.globalAlpha = 1; } c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = .5 * v; c.drawImage(shine, 0, 0, w, h, X(x0), Y(y0), (x1 - x0) * s, (y1 - y0) * s); c.restore(); } }
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (.34 + .16 * night) * (L.dim || 1); c.drawImage(work[0], 0, 0, w, h, X(x0), Y(y0), (x1 - x0) * s, (y1 - y0) * s); if (!L.plain) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = .4; c.drawImage(work[1], 0, 0, w, h, X(x0), Y(y0), (x1 - x0) * s, (y1 - y0) * s); } c.restore();
    }
    /* the sun, or the moon, flashes on a ripple for a moment */
    c.save(); c.globalCompositeOperation = 'lighter';
    if (!L.dim) M.spots.forEach(([x, y], i) => { const q = Math.sin(T * (1.1 + i % 5 * .23) + i * 2.4); if (q < .86) return; const px = X(x), py = Y(y); if (px < 0 || py < 0 || px > this.W || py > this.H) return; const a = (q - .86) / .14, r = s * (.03 + .05 * a); c.globalAlpha = a * .85; c.fillStyle = '#f4fffb'; c.beginPath(); c.moveTo(px - r, py); c.quadraticCurveTo(px, py, px, py - r * .6); c.quadraticCurveTo(px, py, px + r, py); c.quadraticCurveTo(px, py, px, py + r * .6); c.quadraticCurveTo(px, py, px - r, py); c.fill(); c.globalAlpha = 1; });
    /* the fall */
    if (L.fall) { const [fx, fw, top, foot] = L.fall, x = X(fx), y = Y(top), w = fw * s, h = (foot - top) * s;
      if (y + h > 0 && x + w > 0 && x < this.W && y < this.H) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); if (L.clip) { c.beginPath(); for (const [px, py] of L.clip) c.lineTo(X(px - .5) + .5 * s, Y(py - .5) + .5 * s); c.clip(); } for (const [sp, al, wide] of [[.95, .55, 1], [1.5, .4, 1.7]]) { /* tiles, never a pattern: see Android in AGENTS.md */ const tw = w / wide, th = s * 1.9; c.globalAlpha = al * (.5 + .5 * night); for (let v = y + T * sp * s % th - th; v < y + h; v += th) for (let u = x; u < x + w - .01; u += tw) c.drawImage(veil, u, v, tw, th); } c.restore();
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 9; i++) { const q = (T * .42 + i / 9) % 1; this.blob('#eef8fb', x + w * (.02 + (i * .37 % 1) * .96) + Math.sin(i * 5 + q * 3) * s * .1, Y(foot + .16) - q * s * .34 + (i % 3) * s * .1, s * (.26 + q * .36), .5 * Math.sin(q * Math.PI)); } }
    }
    c.restore();
  };
})();
