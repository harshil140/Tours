'use strict';
/* === more land beyond the edge === zoomed out, the land goes on: forest, sea and rivers all round, rendered by the same scene (OMW_WIDE in tools/world/scene.py, sizes in
   wide.json) as one softer picture per land, src/painted/hd/wide_<id>.webp. It is fetched when the land opens and cut into small canvases; the middle is left clear and
   its rim melts into the sharp picture, where both show the same trees. Drawing only. */
(function () {
  const OMW = globalThis.OMW, R = OMW.Renderer.prototype, { MAP } = OMW, V = R.mapView, FILES = globalThis.OMW_FILES || { hd: [], base: '' }, have = new Set(FILES.hd);
  const SMALL = [[-20.55, -12, 27.45, 27], [-20.55, -12, 27.45, 27]], BIG = [-9, -33, 40, 48], AREA = { blossom: [-18.1, -12, 29.9, 27], lagoon: SMALL[0], monsoon: SMALL[1], desert: SMALL[1], autumn: SMALL[1], ruins: SMALL[1], winter: SMALL[1], sky: [-21.6, -14.4, 45.6, 22.4], harbour: [-21.6, -14.4, 45.6, 22.4], garden: [-21.6, -14.4, 45.6, 22.4] }, CUT = 512;
  const rim = () => (/lagoon|monsoon|harbour/.test(MAP.id) ? 4.2 : 1.4); /* tiles over which the two pictures melt: long at sea, where the water of the inner one moves */
  const smooth = q => (q = Math.max(0, Math.min(1, q))) * q * (3 - 2 * q);
  let land = '', bits = null;
  /* how much of the world can be shown: [x0, y0, x1, y1], or null until the picture is there */
  R.outland = () => (bits && land === MAP.id ? AREA[MAP.id] || BIG : null);
  /* the clear middle: soft on all four sides */
  const hollow = (g, x, y, w, h, z, a) => {
    const l = (V.x0 - a[0]) * z - x, t = (V.y0 - a[1]) * z - y, r = (V.x1 - a[0]) * z - x, b = (V.y1 - a[1]) * z - y, q = rim() * z; if (r <= 0 || b <= 0 || l >= w || t >= h) return true; /* outside: whole */
    if (l + q <= 0 && t + q <= 0 && r - q >= w && b - q >= h) return false; /* inside: nothing of it is seen */
    const m = document.createElement('canvas'), n = 4; m.width = Math.ceil(w / n); m.height = Math.ceil(h / n); const c = m.getContext('2d'), d = c.createImageData(m.width, m.height);
    for (let j = 0; j < m.height; j++) for (let i = 0; i < m.width; i++) { const X = i * n, Y = j * n, u = Math.min(X - l, r - X) / q, v = Math.min(Y - t, b - Y) / q; d.data[(j * m.width + i) * 4 + 3] = 255 * smooth(u) * smooth(v); }
    c.putImageData(d, 0, 0); g.globalCompositeOperation = 'destination-out'; g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, m.width * n, m.height * n); return true;
  };
  const rest = () => new Promise(f => setTimeout(f, 12));
  const open = async (r, id) => {
    const name = 'wide_' + id; if (!have.has(name)) return; const im = new Image(); im.src = FILES.base + 'src/painted/hd/' + name + '.webp';
    try { await im.decode(); } catch (_) { if (land === id) setTimeout(() => { if (land === id && !bits) land = ''; }, 15000); /* no net: once more later */ return; }
    const a = AREA[id] || BIG, W = im.naturalWidth, H = im.naturalHeight, z = W / (a[2] - a[0]), l = [];
    for (let y = 0; y < H; y += CUT) for (let x = 0; x < W; x += CUT) { /* one piece at a time, between two pictures of the game */
      if (land !== id || MAP.id !== id) return; const w = Math.min(CUT + 2, W - x), h = Math.min(CUT + 2, H - y), v = document.createElement('canvas'); v.width = w; v.height = h; const g = v.getContext('2d'); g.drawImage(im, -x, -y); if (hollow(g, x, y, w, h, z, a)) l.push([v, x / z, y / z, w / z, h / z]); await rest();
    }
    if (land === id && MAP.id === id) bits = l;
  };
  const ground = R.drawGround;
  R.drawGround = function () {
    ground.call(this); if (!MAP.big || !this.cam) return; if (land !== MAP.id) { land = MAP.id; bits = null; open(this, land); }
    if (!bits) return; const s = this.scale, c = this.c, a = AREA[MAP.id] || BIG, l = this.ox + (V.x0 + .5) * s, t = this.oy + (V.y0 + .5) * s; if (l < .5 && t < .5 && l + V.w * s > this.W - .5 && t + V.h * s > this.H - .5) return; /* no edge in sight */
    const ox = this.ox + (a[0] + .5) * s, oy = this.oy + (a[1] + .5) * s; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low';
    for (const [v, x, y, w, h] of bits) { const X = ox + x * s, Y = oy + y * s; if (X < this.W && Y < this.H && X + w * s > 0 && Y + h * s > 0) c.drawImage(v, X, Y, w * s, h * s); }
  };
})();
