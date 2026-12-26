'use strict';
/* === the map at full sharpness === the whole land is always there as one soft picture (world_<id>.webp). The same land at 220 pixels per tile is cut into
   pieces of 4.8 x 4.2 tiles (8 x 5 of them, 4 x 5 for a small land; src/painted/hd/<id>_<column>_<row>.webp), laid over it as they are unpacked, the nearest first.
   A piece is unpacked at the size the screen shows it, not larger: at the usual zoom the whole land then fits in memory and stays there. Nothing is thrown away and
   made again while a finger drags; that once filled the phone's memory until map, fight and music crawled. Canvases are used again, never replaced. */
(function () {
  const OMW = globalThis.OMW, R = OMW.Renderer.prototype, { MAP } = OMW, FILES = globalThis.OMW_FILES || { hd: [], base: '' }, have = new Set(FILES.hd);
  const V = R.mapView, PW = 4.8, PH = 4.2, FULL = 220, ROOM = 80e6; /* bytes of unpacked map at most */
  const pieces = new Map(), spare = []; let busy = 0, frame = 0, last = 0, land = '', level = 0, seen = [0, 0, 0, 0];
  let NX = 8, NY = 5; const grid = () => { NX = Math.round(V.w / PW); NY = Math.round(V.h / PH); };
  const name = (x, y) => MAP.id + '_' + x + '_' + y, bytes = lv => PW * PH * (FULL * lv) ** 2 * 4;
  const shown = (x, y) => x >= seen[0] && x <= seen[1] && y >= seen[2] && y <= seen[3];
  const unpack = (key, p, lv) => {
    busy++; p.job = lv; const mine = () => pieces.get(key) === p;
    (p.blob ? Promise.resolve(p.blob) : fetch(FILES.base + 'src/painted/hd/' + key + '.webp').then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }))
      .then(b => { p.blob = b; const w = Math.round(PW * FULL * lv), h = Math.round(PH * FULL * lv); return lv < 1 ? createImageBitmap(b, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }) : createImageBitmap(b); })
      .then(b => { if (mine()) { if (p.raw) p.raw.close(); p.raw = b; p.rawLv = lv; } else b.close(); }).catch(() => { p.bad = performance.now(); }).finally(() => { busy--; p.job = 0; });
  };
  /* lay the unpacked picture on this piece's own canvas, or on one that lies ready */
  const lay = p => { const b = p.raw, v = p.v || spare.pop() || document.createElement('canvas'); if (v.width !== b.width || v.height !== b.height) { v.width = b.width; v.height = b.height; } v.getContext('2d', { alpha: false }).drawImage(b, 0, 0); b.close(); p.raw = null; p.v = v; p.lv = p.rawLv; last = frame; };
  const drop = p => { if (p.raw) p.raw.close(); p.raw = null; if (p.v) { if (spare.length < 3) spare.push(p.v); else p.v.width = p.v.height = 0; /* given back at once */ } p.v = null; p.lv = 0; };
  R.hasSharp = () => have.has(name(0, 0));
  /* does the sharp picture cover this part of the screen from edge to edge? then the softer one beneath need not be drawn */
  R.sharpOver = function (l, t, r, b) {
    if (land !== MAP.id) return false; const w = PW * this.scale, h = PH * this.scale, ox = this.ox + (V.x0 + .5) * this.scale, oy = this.oy + (V.y0 + .5) * this.scale;
    for (let y = Math.floor((t - oy) / h); y <= Math.floor((b - oy - .01) / h); y++) for (let x = Math.floor((l - ox) / w); x <= Math.floor((r - ox - .01) / w); x++) { const p = pieces.get(name(x, y)); if (!p || !p.v) return false; }
    return true;
  };
  R.drawSharp = function () {
    frame++; if (land !== MAP.id) { land = MAP.id; grid(); for (const p of pieces.values()) drop(p); pieces.clear(); last = 0; } if (!this.hasSharp()) return;
    const s = this.scale, c = this.c, w = PW * s, h = PH * s, ox = this.ox + (V.x0 + .5) * s, oy = this.oy + (V.y0 + .5) * s;
    const x0 = Math.max(0, Math.floor(-ox / w)), x1 = Math.min(NX - 1, Math.floor((this.W - ox) / w)), y0 = Math.max(0, Math.floor(-oy / h)), y1 = Math.min(NY - 1, Math.floor((this.H - oy) / h)); seen = [x0, x1, y0, y1];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const p = pieces.get(name(x, y)); if (p && p.v) c.drawImage(p.v, ox + x * w, oy + y * h, w + .6, h + .6); }
    /* a little sharper than the screen needs, in steps, and only when the zoom rests */
    const roams = this.roams(); if (!roams || !level) level = Math.min(1, Math.ceil(s * this.dpr / FULL * 11) / 10);
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, far = (x, y) => (shown(x, y) ? 0 : 100) + Math.hypot(x - mx, y - my), room = Math.max((x1 - x0 + 1) * (y1 - y0 + 1), Math.floor(ROOM / bytes(level)));
    let first = null, fd = 1e9, next = null, nd = 1e9, held = 0, worst = null, wd = -1, bare = false;
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const key = name(x, y), d = far(x, y); let p = pieces.get(key); if (!p) pieces.set(key, p = { v: null, lv: 0, raw: null, rawLv: 0, blob: null, job: 0, bad: 0 });
      if (p.bad && performance.now() - p.bad > 15000) p.bad = 0; if (p.v) { held++; if (d > wd) { wd = d; worst = p; } } else if (d < 100) bare = true;
      if (p.raw) { if (p.rawLv !== level && p.v) { p.raw.close(); p.raw = null; } else if (d < fd) { fd = d; first = p; } } else if (!p.bad && !p.job && p.lv !== level && d < nd) { nd = d; next = [key, p]; }
    }
    /* while the map moves only what is in sight and still soft is worth the work */
    if (held > room && wd >= 100) drop(worst); /* zoomed in, each piece is larger and fewer are kept */
    else if (first && (!roams || (fd < 100 && !first.v)) && frame - last >= (bare ? 2 : 5)) { if (first.v || held < room) lay(first); else if (wd > fd && wd >= 100) { drop(worst); lay(first); } }
    if (next && busy < (bare ? 3 : 1) && (!roams || (nd < 100 && !next[1].v)) && (next[1].v || held < room || (wd > nd && wd >= 100 && nd < 100))) unpack(next[0], next[1], level);
  };
  /* copy a square of the land (middle and radius in tiles) onto g, `size` pixels wide; false if only the softer picture was at hand */
  R.sharpPatch = function (g, mx, my, r, size) {
    const k = size / (2 * r); let whole = true; grid();
    for (let y = Math.floor((my - r - V.y0) / PH); y <= Math.floor((my + r - V.y0) / PH); y++) for (let x = Math.floor((mx - r - V.x0) / PW); x <= Math.floor((mx + r - V.x0) / PW); x++) { if (x < 0 || y < 0 || x >= NX || y >= NY) continue; const p = pieces.get(name(x, y)), v = p && p.v; if (v) g.drawImage(v, (V.x0 + x * PW - mx + r) * k, (V.y0 + y * PH - my + r) * k, PW * k + .5, PH * k + .5); else whole = false; }
    return whole;
  };
  /* for the tests: how much is held, and whether anything is still to come */
  R.sharpState = () => { const l = [...pieces.values()]; return { held: l.filter(p => p.v).length, bytes: [...l.map(p => p.v), ...spare].reduce((a, v) => a + (v ? v.width * v.height * 4 : 0), 0), level, at: l.filter(p => p.lv === level).length }; };
})();
