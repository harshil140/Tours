'use strict';
/* ONE MORE WAVE — core: namespace, seeded RNG, math, battlefield map. */
const OMW = (typeof globalThis !== 'undefined' ? globalThis : this).OMW = {};

OMW.VERSION = 2;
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
   16x9 tiles. The road is a smooth curve through the `way` points, from the left edge to the right edge.
   `river` (optional) is water the road bridges; `hp` scales enemy health so short roads stay winnable. */
OMW.PACE = 1.1; /* the maps are larger than the tiles suggest, so everyone marches faster */
OMW.MAPS = [
  { id: 'citadel', name: 'Citadel Walk', note: 'Three long lanes. The place to learn.', hp: 1.47, way: [[-0.7, 1.2], [3, 1], [7.5, 1.4], [11.6, 0.9], [13.6, 2.3], [11.6, 4], [7.5, 3.8], [3.8, 4.1], [2, 5.7], [4, 7.1], [8, 6.7], [12, 7.1], [15.7, 6.7]] },
  { id: 'serpent', name: 'The Serpent', note: 'Tall coils. Towers between two bends see twice.', hp: 1.37, river: [[9.4, -1], [8.9, 2], [9.5, 4.5], [8.8, 7], [9.2, 10]], way: [[-0.7, 1.2], [1.4, 1.3], [2.5, 3.8], [2.8, 6.4], [4.7, 7.3], [6.2, 5.6], [6.3, 3], [7.6, 1.1], [10.3, 1.3], [11.4, 3.4], [11.4, 5.7], [13, 7], [15.7, 6.8]] },
  { id: 'march', name: 'The Long March', note: 'A very long road with many places to build.', hp: 1.29, way: [[-0.7, 0.8], [4, 0.7], [9, 1], [13, 0.7], [14.2, 1.9], [12.8, 3], [8.5, 2.9], [4, 3.2], [1.9, 3.1], [1, 4.4], [2.4, 5.6], [6, 5.3], [9, 5.6], [12, 5.2], [13.7, 6.2], [14.2, 7.4], [15.7, 7.6]] },
  { id: 'crossroads', name: 'Crossroads', note: 'The road loops back across itself.', hp: 1.49, way: [[-0.7, 1.6], [4, 1.2], [8.5, 1.1], [11.4, 2], [11.8, 4.6], [10.4, 6.9], [7.4, 7.3], [4.7, 6.7], [4.2, 4.9], [6, 4], [9, 4.2], [12.6, 4], [15.7, 4.4]] },
  { id: 'gorge', name: 'The Gorge', note: 'One deep bend. Build inside it.', hp: 0.77, river: [[-1, 4.4], [2, 4.7], [5, 4.1], [8, 4.5], [11, 4], [14, 4.4], [17, 4]], way: [[-0.7, 1.5], [1.8, 1.4], [3.3, 3], [3.3, 5.4], [5, 7], [8, 7.2], [11, 6.9], [12.6, 5.3], [12.5, 3], [13.6, 1.5], [15.7, 1.4]] },
  { id: 'teeth', name: 'Broken Teeth', note: 'Jagged turns reward short range.', hp: 1.13, river: [[7.2, 10], [7, 7], [7.3, 4.5], [6.8, 2], [7.1, -1]], way: [[-0.7, 6.9], [1.4, 6.7], [2.5, 4.6], [2.8, 2.2], [4.2, 1.1], [5.4, 2.8], [5.5, 5.4], [7, 6.9], [8.7, 5.5], [8.9, 3], [10.3, 1.3], [12, 2.2], [12.5, 4.1], [15.7, 4.3]] },
  { id: 'breach', name: 'The Breach', note: 'A short road. Every shot counts.', hp: 0.77, way: [[-0.7, 5], [2.4, 5], [4.2, 3.6], [5.4, 1.9], [8, 1.6], [10.2, 2.6], [10.9, 4.8], [12.3, 6.5], [15.7, 6.7]] }
];

/* centripetal-style smoothing: a dense line through the points */
OMW.curve = function (pts, step) {
  const raw = [], P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 40; j++) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], t = j / 40, t2 = t * t, t3 = t2 * t;
    raw.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
  }
  raw.push(P(pts.length - 1).slice());
  const out = [raw[0].slice()]; let need = step;
  for (let i = 1; i < raw.length; i++) {
    let [x, y] = raw[i - 1], len = Math.hypot(raw[i][0] - x, raw[i][1] - y);
    while (len >= need) { const q = need / len; x += (raw[i][0] - x) * q; y += (raw[i][1] - y) * q; out.push([x, y]); len -= need; need = step; }
    need -= len;
  }
  return out;
};

/* the one live battlefield; OMW.useMap rebuilds it in place */
OMW.MAP = {
  cols: 16, rows: 9, step: 0.05, id: '', def: null, way: null, line: null, river: null, length: 0, _kind: null,
  isPath(x, y) { return this._kind[y * this.cols + x] === 1; },
  /* woods and water, too far from the road to be worth a tower */
  isWild(x, y) { return this._kind[y * this.cols + x] === 2; },
  isOpen(x, y) { return this.inBounds(x, y) && this._kind[y * this.cols + x] === 0; },
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows; },
  pos(d, out) {
    const l = this.line, q = Math.max(0, Math.min(l.length - 1.0001, d / this.step)), i = Math.floor(q), t = q - i, a = l[i], b = l[i + 1];
    out.x = a[0] + (b[0] - a[0]) * t; out.y = a[1] + (b[1] - a[1]) * t;
    return out;
  },
  /* distance from a point to the middle of the road, or of the river */
  away(x, y, line = this.line) { let m = 1e9; for (let i = 0; i < line.length; i += 2) { const d = (line[i][0] - x) ** 2 + (line[i][1] - y) ** 2; if (d < m) m = d; } return Math.sqrt(m); },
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
  const line = OMW.curve(def.way, M.step), river = def.river ? OMW.curve(def.river, 0.1) : null, kind = [];
  Object.assign(M, { id: def.id, def, line, river, way: [line[0], line[line.length - 1]], length: (line.length - 1) * M.step });
  for (let y = 0; y < M.rows; y++) for (let x = 0; x < M.cols; x++) {
    const d = M.away(x, y);
    /* the rift and the gate stand over the end tiles */
    const door = (x === 0 && Math.abs(y - line[14][1] + 0.4) < 1.2) || (x === M.cols - 1 && Math.abs(y - M.way[1][1] + 0.4) < 1.2);
    kind.push(d < 0.72 ? 1 : door || d > 2.25 || (river && M.away(x, y, river) < 0.8) ? 2 : 0);
  }
  M._kind = kind;
  return M;
};
OMW.useMap('citadel');
