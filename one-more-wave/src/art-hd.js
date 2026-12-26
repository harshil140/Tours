'use strict';
/* === the map at full sharpness === the whole land is always there at 110 pixels per tile (world_<id>.webp). The same picture at 220 is cut
   into 8 x 5 pieces (src/painted/hd/<id>_<column>_<row>.webp) that are fetched one after the other, the nearest first, and unpacked while
   the map rests (under a moving finger only what is in sight, now and then), and laid over it. A piece that has not arrived, or cannot, simply leaves the softer picture showing. */
(function () {
  const OMW = globalThis.OMW, R = OMW.Renderer.prototype, { MAP } = OMW, FILES = globalThis.OMW_FILES || { hd: [], base: '' }, have = new Set(FILES.hd);
  const V = R.mapView, NX = 8, NY = 5, PW = (V.x1 - V.x0) / NX, PH = (V.y1 - V.y0) / NY, KEEP = 28; /* a piece takes about 4 MB when unpacked: the screen and a ring around it, never the whole land, or the phone runs short of memory */
  const pieces = new Map(); let busy = 0, frame = 0, last = 0, roams = false, land = '', fresh = false;
  const fetchPiece = key => {
    const p = { at: frame, v: null, raw: null, bad: 0 }; pieces.set(key, p); busy++;
    fetch(FILES.base + 'src/painted/hd/' + key + '.webp').then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => createImageBitmap(b)).then(b => { if (pieces.get(key) === p) p.raw = b; else b.close(); }).catch(() => { p.bad = performance.now(); }).finally(() => busy--);
  };
  /* the piece as a canvas, if it is ready. `want`: ask for it when it is not */
  const piece = (x, y, want) => {
    const key = MAP.id + '_' + x + '_' + y; if (!have.has(key)) return null; let p = pieces.get(key);
    if (p && p.bad) { if (performance.now() - p.bad > 15000) pieces.delete(key); return null; }
    if (!p) { if (want && busy < 3) fetchPiece(key); return null; }
    p.at = frame;
    if (p.raw && !fresh && frame - last >= (roams ? 8 : 4)) { last = frame; fresh = true; const v = document.createElement('canvas'); v.width = p.raw.width; v.height = p.raw.height; v.getContext('2d', { alpha: false }).drawImage(p.raw, 0, 0); p.raw.close(); p.raw = null; p.v = v; }
    return p.v;
  };
  /* does the sharp picture cover this part of the screen from edge to edge? then the softer one beneath need not be drawn */
  R.sharpOver = function (l, t, r, b) {
    if (land !== MAP.id || this.scale * this.dpr < 88) return false; const w = PW * this.scale, h = PH * this.scale, ox = this.ox + (V.x0 + .5) * this.scale, oy = this.oy + (V.y0 + .5) * this.scale;
    for (let y = Math.floor((t - oy) / h); y <= Math.floor((b - oy - .01) / h); y++) for (let x = Math.floor((l - ox) / w); x <= Math.floor((r - ox - .01) / w); x++) { const p = pieces.get(MAP.id + '_' + x + '_' + y); if (!p || !p.v) return false; }
    return true;
  };
  R.drawSharp = function () {
    frame++; fresh = false; roams = this.roams(); if (land !== MAP.id) { land = MAP.id; pieces.clear(); }
    const s = this.scale; if (s * this.dpr < 88) return; /* the softer picture already has every pixel the screen can show */
    const c = this.c, w = PW * s, h = PH * s, ox = this.ox + (V.x0 + .5) * s, oy = this.oy + (V.y0 + .5) * s, x0 = Math.floor(-ox / w), x1 = Math.floor((this.W - ox) / w), y0 = Math.floor(-oy / h), y1 = Math.floor((this.H - oy) / h);
    for (let y = Math.max(0, y0); y <= Math.min(NY - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(NX - 1, x1); x++) { const v = piece(x, y, true); if (v) c.drawImage(v, ox + x * w, oy + y * h, w + .6, h + .6); }
    /* what lies just outside comes next, so that a drag finds it ready */
    if (!roams && frame % 4 === 0) {
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; let best = null, bd = 1e9;
      for (let y = Math.max(0, y0 - 1); y <= Math.min(NY - 1, y1 + 1); y++) for (let x = Math.max(0, x0 - 1); x <= Math.min(NX - 1, x1 + 1); x++) { const p = pieces.get(MAP.id + '_' + x + '_' + y), d = Math.hypot(x - mx, y - my); if (d < bd && !(p && (p.v || p.bad || !p.raw)) && (p || busy < 1)) { bd = d; best = [x, y]; } }
      if (best) piece(best[0], best[1], true);
    }
    if (pieces.size > KEEP) for (const [k] of [...pieces].filter(q => q[1].v && q[1].at < frame).sort((a, b) => a[1].at - b[1].at).slice(0, pieces.size - KEEP)) pieces.delete(k);
  };
  /* copy a square of the land (middle and radius in tiles) onto g, `size` pixels wide; false if only the softer picture was at hand */
  R.sharpPatch = function (g, mx, my, r, size) {
    const k = size / (2 * r); let whole = true;
    for (let y = Math.floor((my - r - V.y0) / PH); y <= Math.floor((my + r - V.y0) / PH); y++) for (let x = Math.floor((mx - r - V.x0) / PW); x <= Math.floor((mx + r - V.x0) / PW); x++) { if (x < 0 || y < 0 || x >= NX || y >= NY) continue; const v = piece(x, y, false); if (v) g.drawImage(v, (V.x0 + x * PW - mx + r) * k, (V.y0 + y * PH - my + r) * k, PW * k + .5, PH * k + .5); else whole = false; }
    return whole;
  };
})();
