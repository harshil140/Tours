'use strict';
/* ONE MORE WAVE — core: namespace, seeded RNG, math, battlefield map. */
const OMW = (typeof globalThis !== 'undefined' ? globalThis : this).OMW = {};

OMW.VERSION = 1;
OMW.MAX_NUM = 1e15;
OMW.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/* Every damage / gold number passes through here: no NaN, no Infinity. */
OMW.safe = v => (Number.isNaN(v) ? 0 : v > OMW.MAX_NUM ? OMW.MAX_NUM : v < 0 ? 0 : v);

OMW.hash = function (str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

/* mulberry32 with serialisable state */
OMW.Rng = class {
  constructor(seed) { this.s = seed >>> 0; }
  next() {
    let t = (this.s = (this.s + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(n) { return Math.floor(this.next() * n); }
  pick(a) { return a[this.int(a.length)]; }
  chance(p) { return this.next() < p; }
};

OMW.fmt = function (n) {
  n = OMW.safe(n);
  if (n < 1000) return String(Math.round(n));
  const u = ['k', 'M', 'B', 'T', 'Q'];
  let i = -1;
  while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return (n < 10 ? n.toFixed(1) : Math.round(n)) + u[i];
};

/* ---------- Battlefields ----------
   12x7 tiles. The road runs from the left edge to the right edge; corners are orthogonal.
   `hp` scales enemy health so short roads stay winnable and long ones stay tense. */
OMW.MAPS = [
  { id: 'citadel', name: 'Citadel Walk', note: 'Three long lanes. The place to learn.', hp: 1, way: [[-0.7, 1], [9, 1], [9, 3], [2, 3], [2, 5], [11.7, 5]] },
  { id: 'serpent', name: 'The Serpent', note: 'Tall coils. Towers between two bends see twice.', hp: 1, way: [[-0.7, 0], [2, 0], [2, 5], [5, 5], [5, 1], [8, 1], [8, 5], [11.7, 5]] },
  { id: 'march', name: 'The Long March', note: 'A very long road with many places to build.', hp: 1.0, way: [[-0.7, 0], [10, 0], [10, 2], [1, 2], [1, 4], [10, 4], [10, 6], [11.7, 6]] },
  { id: 'crossroads', name: 'Crossroads', note: 'The road loops back across itself.', hp: 1, way: [[-0.7, 1], [8, 1], [8, 5], [3, 5], [3, 3], [11.7, 3]] },
  { id: 'gorge', name: 'The Gorge', note: 'One deep bend. Build inside it.', hp: 0.9, way: [[-0.7, 1], [2, 1], [2, 5], [9, 5], [9, 1], [11.7, 1]] },
  { id: 'teeth', name: 'Broken Teeth', note: 'Jagged turns reward short range.', hp: 1.04, way: [[-0.7, 5], [2, 5], [2, 1], [4, 1], [4, 5], [7, 5], [7, 1], [9, 1], [9, 3], [11.7, 3]] },
  { id: 'breach', name: 'The Breach', note: 'A short road. Every shot counts.', hp: 0.83, way: [[-0.7, 3], [3, 3], [3, 1], [8, 1], [8, 5], [11.7, 5]] }
];

/* the one live battlefield; OMW.useMap rebuilds it in place */
OMW.MAP = {
  cols: 12, rows: 7, id: '', def: null, way: null, length: 0, _path: null, _segs: null,
  isPath(x, y) { return this._path.has(x + ',' + y); },
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows; },
  pos(d, out) {
    const segs = this._segs;
    let s = segs[0];
    for (let i = segs.length - 1; i >= 0; i--) if (d >= segs[i].start) { s = segs[i]; break; }
    const t = d - s.start;
    out.x = s.x0 + s.dx * t; out.y = s.y0 + s.dy * t;
    return out;
  },
  /* length of path (tiles) inside a circle — used for placement hints and bots */
  coverage(x, y, r, minR = 0) {
    let c = 0; const p = {};
    for (let d = 0; d < this.length; d += 0.25) {
      this.pos(d, p);
      const q = Math.hypot(p.x - x, p.y - y);
      if (q <= r && q >= minR) c += 0.25;
    }
    return c;
  }
};
OMW.mapDef = id => OMW.MAPS.find(m => m.id === id) || OMW.MAPS[0];
OMW.useMap = function (id) {
  const M = OMW.MAP, def = OMW.mapDef(id);
  if (M.id === def.id) return M;
  const way = def.way, path = new Set(), segs = [];
  let length = 0;
  for (let i = 1; i < way.length; i++) {
    const [x0, y0] = way[i - 1], [x1, y1] = way[i];
    const sx = Math.round(Math.max(0, Math.min(M.cols - 1, x0))), sy = Math.round(y0);
    const ex = Math.round(Math.max(0, Math.min(M.cols - 1, x1))), ey = Math.round(y1);
    for (let x = Math.min(sx, ex); x <= Math.max(sx, ex); x++)
      for (let y = Math.min(sy, ey); y <= Math.max(sy, ey); y++) path.add(x + ',' + y);
    const len = Math.hypot(x1 - x0, y1 - y0);
    segs.push({ x0, y0, dx: (x1 - x0) / len, dy: (y1 - y0) / len, start: length, len });
    length += len;
  }
  return Object.assign(M, { id: def.id, def, way, length, _path: path, _segs: segs });
};
OMW.useMap('citadel');
