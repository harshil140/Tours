'use strict';
/* === beyond the edge === the player may zoom out until the whole land fits on the screen, upright or on its side. What the picture does not cover is filled with the
   land's own rim folded outwards, soft and dim, growing quieter with the distance; the land's rim melts into it. Painted once per land and screen, small; drawing only. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, { MAP } = OMW, V = R.mapView, Z = 5, RIM = 1.3, FOLD = { lagoon: .9, monsoon: .9 }; /* pixels per tile; how many tiles of the land melt */
  let key = '', pad = null, mx = 0, my = 0, tone = [18, 26, 24];
  /* the colour of the mist out there: blossom and leaves blurred together would turn brown */
  const MIST = { citadel: [92, 112, 70], gorge: [150, 176, 204], temple: [44, 82, 44], blossom: [206, 136, 166], lagoon: [58, 160, 150], monsoon: [44, 74, 88] };
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return v - Math.floor(v); };
  const cloud = (x, y) => { let t = 0, a = .6; for (const q of [9, 4.2, 2]) { const u = x / q + 50, v = y / q * 1.5 + 50, i = Math.floor(u), j = Math.floor(v), f = smooth(u - i), g = smooth(v - j); t += a * ((hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g); a *= .45; } return t; };
  const sheet = (w, h) => { const v = document.createElement('canvas'); v.width = Math.max(1, Math.round(w)); v.height = Math.max(1, Math.round(h)); return v; };
  const smooth = q => (q = Math.max(0, Math.min(1, q))) * q * (3 - 2 * q);
  /* a wide, even blur that takes nothing from the middle of the land (three box passes, premultiplied); reach in pixels */
  const haze = (from, reach, hole) => {
    const w = from.width, h = from.height, v = sheet(w, h), g = v.getContext('2d'); g.drawImage(from, 0, 0); g.clearRect(...hole); const d = g.getImageData(0, 0, w, h), a = new Float32Array(w * h * 4), b = new Float32Array(Math.max(w, h) * 4);
    for (let i = 0; i < w * h; i++) { const o = d.data[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) a[i * 4 + k] = d.data[i * 4 + k] * o; a[i * 4 + 3] = o; }
    const run = (n, m, step, next) => { for (let j = 0; j < m; j++) for (let k = 0; k < 4; k++) { const at = i => a[(j * next + Math.max(0, Math.min(n - 1, i)) * step) * 4 + k]; let t = 0; for (let i = -reach; i <= reach; i++) t += at(i); for (let i = 0; i < n; i++) { b[i] = t; t += at(i + reach + 1) - at(i - reach); } for (let i = 0; i < n; i++) a[(j * next + i * step) * 4 + k] = b[i] / (2 * reach + 1); } };
    for (let i = 0; i < 3; i++) { run(w, h, 1, w); run(h, w, w, 1); }
    for (let i = 0; i < w * h; i++) { const o = Math.max(1e-4, a[i * 4 + 3]); for (let k = 0; k < 3; k++) d.data[i * 4 + k] = a[i * 4 + k] / o; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); return v;
  };
  const paint = r => {
    const p = Art.img('world_' + MAP.id); if (!p) return false; const s = r.zoomRange().min; mx = Math.max(0, (r.W / s - V.w) / 2) + 1; my = Math.max(0, (r.H / s - V.h) / 2) + 1;
    /* the land and its mirror images, shrunk twice: near the rim a little soft, far out only colours */
    const W = V.w + 2 * mx, H = V.h + 2 * my, lay = z => { const v = sheet(W * z, H * z), g = v.getContext('2d'), one = sheet(V.w * z, V.h * z), o = one.getContext('2d'); let from = p, w = p.naturalWidth, h = p.naturalHeight; o.imageSmoothingQuality = 'high';
      while (w > one.width * 2) { const t = sheet(w / 2, h / 2), q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(from, 0, 0, t.width, t.height); from = t; w = t.width; h = t.height; } o.drawImage(from, 0, 0, one.width, one.height);
/* only the outermost tiles are folded outwards, again and again: sea stays sea and wood stays wood, no road and no bare ground turns up out there */
      const fold = FOLD[MAP.id] || 2.6, wide = sheet(W * z, V.h * z), q = wide.getContext('2d'), f = Math.max(1, Math.round(fold * z)), a = one.width, b = one.height, x0 = Math.round(mx * z), y0 = Math.round(my * z); q.drawImage(one, x0, 0); g.imageSmoothingEnabled = q.imageSmoothingEnabled = false;
      const strip = (to, im, x, y, w, h, X, Y, fx, fy) => { to.save(); to.translate(X + w / 2, Y + h / 2); to.scale(fx, fy); to.drawImage(im, x, y, w, h, -w / 2, -h / 2, w, h); to.restore(); };
      for (let n = 0; n * f < x0 + 2; n++) { const k = n % 2 ? 1 : -1; strip(q, one, 0, 0, f, b, x0 - (n + 1) * f, 0, k, 1); strip(q, one, a - f, 0, f, b, x0 + a + n * f, 0, k, 1); }
      g.drawImage(wide, 0, y0); for (let n = 0; n * f < y0 + 2; n++) { const k = n % 2 ? 1 : -1; strip(g, wide, 0, 0, wide.width, f, 0, y0 - (n + 1) * f, 1, k); strip(g, wide, 0, b - f, wide.width, f, 0, y0 + b + n * f, 1, k); } return v; };
    const near = lay(3), q2 = lay(2), hole = n => [(mx + n) * 2, (my + n) * 2, (V.w - 2 * n) * 2, (V.h - 2 * n) * 2], v = sheet(W * Z, H * Z), g = v.getContext('2d'), w = v.width, h = v.height; g.imageSmoothingQuality = 'high';
    /* masks by distance from the land: hold = the far layer, dusk = the dimming, melt = where the whole sheet shows */
    const mask = f => { const m = sheet(w, h), q = m.getContext('2d'), d = q.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = Math.max(mx - x / Z, x / Z - mx - V.w), Y = Math.max(my - y / Z, y / Z - my - V.h), out = X > 0 && Y > 0 ? Math.hypot(X, Y) : Math.max(X, Y), i = (y * w + x) * 4, [a, c] = f(out, X, Y, x / Z, y / Z); d.data[i] = c[0]; d.data[i + 1] = c[1]; d.data[i + 2] = c[2]; d.data[i + 3] = a * 255; } q.putImageData(d, 0, 0); return m; };
    const veil = (im, f) => { const u = sheet(w, h), e = u.getContext('2d'); e.imageSmoothingQuality = 'high'; e.drawImage(im, 0, 0, w, h); e.globalCompositeOperation = 'destination-in'; e.drawImage(mask(o => [f(o), tone]), 0, 0); g.drawImage(u, 0, 0); };
    g.drawImage(near, 0, 0, w, h); veil(haze(q2, 2, hole(2.6)), o => smooth((o + .6) / 2.2)); veil(haze(q2, 11, hole(2)), o => smooth((o - .6) / 5)); { const m = MIST[MAP.id] || tone; g.drawImage(mask((o, X, Y, x, y) => { const q = smooth((cloud(x, y) - .28) / .44), n = .74 + .3 * q, w = 34 * q * q; return [.84 * smooth((o + .4) / 4.5), [m[0] * n + w, m[1] * n + w, m[2] * n + w]]; }), 0, 0); }
    g.drawImage(mask(o => [.1 * smooth(o / 1.5) + .22 * smooth(o / 20), tone]), 0, 0);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(mask((o, X, Y) => [1 - (1 - smooth(1 + X / RIM)) * (1 - smooth(1 + Y / RIM)), tone]), 0, 0);
    pad = v; return true;
  };
  const ground = R.drawGround;
  R.drawGround = function () {
    ground.call(this); if (!MAP.big || !this.cam) return;
    const s = this.scale, c = this.c, l = this.ox + (V.x0 + .5) * s, t = this.oy + (V.y0 + .5) * s, r = l + V.w * s, b = t + V.h * s;
    const k = MAP.id + ':' + Math.round(this.W) + ':' + Math.round(this.H); if (k !== key || !pad) { if (!paint(this)) return; key = k; } /* painted as the map opens, not at the first pinch */
    if (l < .5 && t < .5 && r > this.W - .5 && b > this.H - .5) return; /* no edge in sight */
    /* four strips round the clear middle, only where they are seen */
    const q = RIM + .2, part = (x0, y0, x1, y1) => { const X0 = Math.max(x0, (0 - l) / s - .2), Y0 = Math.max(y0, (0 - t) / s - .2), X1 = Math.min(x1, (this.W - l) / s + .2), Y1 = Math.min(y1, (this.H - t) / s + .2); if (X1 <= X0 || Y1 <= Y0) return; c.drawImage(pad, (X0 + mx) * Z, (Y0 + my) * Z, (X1 - X0) * Z, (Y1 - Y0) * Z, l + X0 * s, t + Y0 * s, (X1 - X0) * s, (Y1 - Y0) * s); };
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low'; const w = V.w, h = V.h;
    part(-mx, -my, w + mx, q); part(-mx, h - q, w + mx, h + my); part(-mx, q, q, h - q); part(w - q, q, w + mx, h - q);
  };
})();
