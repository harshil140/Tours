'use strict';
/* STRONGHOLD (One More Wave until 3.28, Fernhold until 3.40) — core: namespace, seeded RNG, math, battlefield map. */
const OMW = (typeof globalThis !== 'undefined' ? globalThis : this).OMW = {};

OMW.VERSION = 6;
/* every tower keeps a circle of ground to itself, one tile across; towers whose centres are within LINK stand
   close by; what a tower links with is everything inside its own range (Run.reach) */
OMW.SHARP = 3.5; /* canvas pixels per screen pixel at most: a phone's own sharpness. A slow device steps down by itself (art-alive.js) */
OMW.SPACE = 1; OMW.LINK = 1.5; OMW.GRID = 4; /* GROW: how much each upgrade widens a tower's circle */ OMW.GROW = 0.05;
OMW.apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
OMW.linked = (a, b) => OMW.apart(a, b) <= OMW.LINK + 1e-6;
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
   22x8 tiles, wide like a phone held sideways. The road is a smooth curve through the `way` points, from the left edge to the right edge.
   `river` (optional) is water the road bridges; `grove` lists tiles taken by woods or crags; `hp` scales enemy health so short roads stay winnable. */
OMW.PACE = 0.7; OMW.BREATH = 0.94 / OMW.PACE; OMW.RUSH = 1.7; /* how much faster they walk where no tower can reach them yet */ /* BREATH: how much longer everything the enemy does by the clock takes at this pace: arrivals, boss powers, blows. PACE: how fast the enemy marches; OMW.STAND in content.js pays back the longer time under fire */
OMW.MAPS = [
  /* a rendered map: the land is sculpted from tools/world/citadel.json, where the same road and river are written down */
  { id: 'citadel', hidden: true, name: 'Citadel Walk', note: 'A long road over terraces, a river and up the castle hill.', big: true, cols: 32, rows: 16, hp: 1.3, late: 1.05, dot: .44, boss: 0.5, herald: 1.5, haze: 9, learns: true, grants: [6, 9, 12, 15, 18], zones: [[6.9,1.3,2.0,0.95],[5.2,4.1,1.7,0.75],[4.2,6.05,1.7,0.6],[9.0,6.3,1.5,0.6],[5.7,8.4,1.8,0.85],[6.2,11.2,1.6,0.9],[10.0,11.0,1.3,0.75],[2.4,13.1,1.8,0.9],[20.1,1.5,1.7,0.95],[29.6,2.7,1.2,1.2],[26.2,5.0,1.0,1.1],[20.2,5.3,1.8,0.95],[19.8,8.3,1.9,0.6],[17.2,11.6,1.6,0.9],[22.7,11.0,1.4,1.0],[24.3,13.8,1.6,0.75]], grove: [[19, 10], [20, 10], [21, 10], [19, 11], [20, 11], [21, 11], [23, 4], [24, 4], [23, 5], [24, 5], [6, 5], [5, 5], [7, 5]],
    river: [[14.6, -6], [14.4, -1], [14.5, 1], [13.8, 3.1], [14.7, 5.2], [13.7, 7.2], [14.2, 9.4], [13.3, 11.9], [12.2, 14.2], [13, 16.6], [13.6, 21]],
    way: [[-0.7, 3.0], [3.2, 2.3], [6.6, 3.3], [10, 3.4], [14, 3.0], [18.2, 3.7], [22, 2.4], [26, 2.5], [28.6, 4.3], [26.8, 6.6], [22.6, 6.6], [18.4, 7.4], [13.6, 7.2], [9.4, 7.9], [5.4, 7.0], [2.4, 8.8], [3.2, 11.8], [7, 12.9], [10.4, 12.0], [13.4, 11.9], [17.2, 13.2], [21.4, 12.9], [24.6, 11.6], [28, 10.4], [31.7, 10.2]] },
  /* rendered, see tools/world/gorge.json. `fords`: ice the hero and soldiers can walk over */
  { id: 'gorge', hidden: true, name: 'The Gorge', note: 'A winter road above a black river. One bridge, two frozen crossings.', big: true, cols: 32, rows: 16, hp: 1.24, late: .85, dot: .5, boss: 0.5, haze: 9, learns: true, grants: [6, 9, 12, 15, 18], zones: [[3.9,1.95,1.8,0.85],[8.7,0.9,1.8,0.75],[3.4,4.9,1.8,0.7],[14.6,2.85,1.5,0.95],[17.2,5.3,1.7,0.7],[21.9,0.8,1.6,0.65],[29.5,2.6,1.1,1.0],[29.7,8.3,1.1,0.8],[24.6,8.6,1.4,0.75],[6.5,11.2,2.0,1.1],[14.6,11.0,1.5,0.65],[18.3,12.7,1.6,0.7],[23.8,11.9,1.9,0.75],[13.8,14.6,1.5,0.65],[23.2,14.4,1.5,0.65]], grove: [], fords: [[6.8,6.15,0.9],[17.4,6.75,0.9]],
    river: [[-9,6.7],[-6,6.6],[-1,6.4],[3,6.9],[7,6.1],[11,6.6],[15,7.1],[19,6.5],[23,6.3],[27.7,6.5],[31,6.0],[36,6.3],[42,6.2]],
    way: [[-0.7,3.0],[3,3.6],[6.4,2.3],[10,2.5],[13.2,4.2],[16.8,4.3],[20.2,2.6],[24,2.1],[27.2,3.3],[27.7,6.4],[26.8,9.1],[23.6,10.3],[20,9.3],[16.4,9.4],[13,10.5],[9.4,9.6],[5.6,9.2],[2.7,10.8],[3.6,13.2],[7.4,13.9],[11.2,13.1],[15,13.3],[18.6,14.1],[22.4,13.1],[26,13.4],[29,12.3],[31.7,11.9]] },
  /* rendered, see tools/world/temple.json. `fords`: stepping stones for the hero and soldiers */
  { id: 'temple', hidden: true, name: 'The Lost Temple', note: 'A jungle road round a forgotten temple. One rope bridge.', big: true, cols: 32, rows: 16, hp: 1.27, late: .95, dot: .47, boss: 0.5, haze: 9, learns: true, grants: [6, 9, 12, 15, 18], zones: [[5.6,12.1,2.7,0.85],[10.0,12.1,1.2,0.8],[5.0,6.6,1.5,1.5],[13.0,8.0,1.1,1.1],[13.1,5.5,1.4,0.6],[0.2,6.2,0.8,1.4],[7.6,1.0,1.9,0.75],[12.9,1.1,1.7,0.7],[23.0,0.8,1.8,0.7],[23.4,4.75,2.1,0.75],[29.9,3.0,1.1,1.1],[18.8,5.4,1.1,0.8],[24.8,9.2,2.4,0.8],[22.6,11.35,1.4,0.55],[16.9,12.2,1.0,1.1],[24.4,14.6,2.0,0.7]], grove: [[8,6],[8,7],[8,8],[9,6],[9,7],[9,8],[10,6],[10,7],[10,8],[11,6],[11,7],[11,8]], fords: [[15.9,6.7,0.9],[14.3,11.6,0.9]],
    river: [[19.6,-6],[19.4,-1],[18.4,1],[17.4,3.0],[16.6,5.2],[15.6,7.4],[14.9,9.6],[14.2,12],[14.8,14.4],[14.4,16.6],[13.8,21]],
    way: [[-0.7,13.5],[3,14.2],[7,13.9],[10.6,13.7],[12.6,12.3],[11.6,10.6],[8.4,10.3],[4.8,10.3],[2.4,9.0],[2.2,5.8],[3.6,3.3],[7,2.5],[11,2.6],[14.4,2.4],[17.4,2.9],[21.6,2.3],[25.6,2.3],[28.0,4.4],[26.2,6.9],[22.2,7.2],[18.7,8.7],[18.9,11.6],[22.2,12.9],[26,12.9],[29,11.3],[31.7,10.6]] },
  /* rendered, half as large as the others: `view` is what its picture shows, in tiles. See tools/world/blossom.json */
  { id: 'blossom', name: 'Blossom Vale', note: 'A short spring road round a quiet pond. One red bridge.', big: true, view: [-3.7,-3.1,15.5,17.9], cols: 13, rows: 16, hp: 1.33, late: .95, dot: .47, boss: 0.26, haze: 10, learns: true, grants: [6, 9, 12, 15, 18], zones: [[5.0,4.75,2.2,0.65],[9.0,4.7,0.9,0.75],[0.8,5.6,1.0,1.0],[4.2,9.5,1.7,1.1],[12.1,8.0,0.8,1.1],[3.6,0.9,2.0,0.65],[8.6,0.7,1.4,0.55],[12.3,2.0,0.7,0.8],[8.6,14.2,1.1,0.5],[2.9,14.1,1.7,0.45],[0.2,12.9,0.7,0.8]], grove: [[9,15],[10,15],[11,15],[10,14],[1,15],[2,15]], fords: [[6.1,14.7,0.9]],
    river: [[8.0,8.9],[10.0,8.8],[10.9,9.6],[9.8,10.3],[7.8,10.2],[6.3,10.9],[5.8,12.6],[6.2,14.6],[5.6,17],[5.5,22]],
    way: [[-0.7,2.9],[2.6,2.4],[6,3.1],[9,2.5],[11.2,3.9],[10.6,6.5],[7.6,7.2],[4.2,6.9],[1.5,8.3],[1.7,11.2],[4.4,12.7],[7.6,12.3],[10.4,12.9],[12.7,12.1]] },
  /* the same size; its whole road shows in portrait. Open sea comes from relief.js (`sea`), so the river is a dummy far away. See tools/world/lagoon.json */
  { id: 'lagoon', name: 'Turquoise Lagoon', note: 'Islands in a warm sea, joined by four wooden piers.', big: true, view: [-6.15,-3.1,13.05,17.9], fit: true, cols: 7, rows: 16, hp: 1.5, late: .95, dot: .47, boss: 0.3, haze: 10, learns: true, grants: [6, 9, 12, 15, 18], zones: [[3.1,0.0,3.0,0.75],[3.3,2.85,3.3,1.0],[3.6,5.7,2.9,0.95],[3.3,8.45,3.0,0.95],[2.8,12.35,2.4,0.8],[2.7,15.1,2.4,1.0]], grove: [], fords: [],
    river: [[-60,-60],[-60,-50]],
    way: [[-0.7,1.7],[1.2,1.2],[3.6,1.6],[5.8,1.2],[7.2,2.1],[6.9,3.7],[5,4.4],[2.6,4.1],[0.5,4.5],[-0.4,5.7],[0.5,7.0],[2.8,7.2],[5,6.9],[6.9,7.4],[7.3,8.7],[6.1,9.8],[4,9.7],[1.6,9.9],[-0.1,10.9],[-0.2,12.6],[1.3,13.8],[3.6,13.4],[5.4,14.2],[6.7,14.2]] },
  /* the same size and the same way of building, under a storm that never moves on: `storm` keeps one hour of its own (art-storm.js). See tools/world/monsoon.json */
  { id: 'monsoon', name: 'Monsoon Bay', note: 'A jungle shore in warm rain. Thunder far out at sea.', big: true, view: [-6.15,-3.1,13.05,17.9], fit: true, storm: true, cols: 7, rows: 16, hp: 1.5, late: .95, dot: .47, boss: 0.3, haze: 10, learns: true, grants: [6, 9, 12, 15, 18], zones: [[3.9,0.2,2.2,0.75],[3.2,3.2,2.9,0.75],[4.9,6.3,2.0,0.85],[3.4,9.2,2.9,0.75],[4.3,12.2,2.3,0.95],[2.9,15.0,2.4,0.75]], grove: [], fords: [],
    river: [[-60,-60],[-60,-50]],
    way: [[-0.7,1.2],[1.4,1.0],[3.0,1.9],[4.9,2.4],[6.7,1.9],[7.4,3.4],[6.2,4.8],[3.9,4.9],[1.9,4.4],[0.4,5.2],[0.1,6.9],[1.4,8.2],[3.8,8.0],[6.1,7.5],[7.3,8.8],[6.5,10.3],[4.3,10.7],[2.0,10.3],[0.3,11.1],[0.1,12.8],[1.6,14.1],[3.8,13.7],[5.4,14.3],[6.7,14.3]] },
  /* a road that winds inward: round the whole land, then to the castle in its middle (`door`: where the gate stands, elsewhere the right edge). See tools/world/desert.json */
  { id: 'desert', name: 'Sunken Sands', note: 'The road circles a desert and ends at the oasis in its heart.', big: true, view: [-6.15,-3.1,13.05,17.9], fit: true, door: 4.1, cols: 9, rows: 16, hp: .9, late: .95, dot: .47, boss: 0.3, haze: 10, learns: true, grants: [6, 9, 12, 15, 18], zones: [[4.0,3.5,2.4,0.75],[2.25,6.4,0.6,2.6],[6.05,6.3,0.55,2.7],[4.2,12.5,2.6,0.9],[1.6,12.3,1.0,0.8],[4.0,0.3,2.7,0.55]], grove: [], fords: [],
    river: [[3.7,5.5],[4.2,5.6],[4.8,5.7]],
    way: [[-0.7,14.4],[1.3,14.9],[3.2,14.1],[5.2,14.8],[7.1,14.2],[7.7,12.6],[6.9,10.9],[7.6,9.0],[7.0,7.0],[7.6,5.0],[7.4,2.9],[6.1,1.5],[4.2,1.9],[2.3,1.3],[0.9,2.2],[0.5,4.1],[1.0,6.0],[0.4,7.9],[0.7,9.8],[2.2,10.7],[4.3,10.5]] },
  /* a road that climbs in three long lanes over three bridges, up to the castle in the corner. See tools/world/autumn.json */
  { id: 'autumn', name: 'Amber Hollow', note: 'Three lanes and three bridges along an old mill brook.', big: true, view: [-6.15,-3.1,13.05,17.9], fit: true, door: 7.2, cols: 9, rows: 16, hp: 1.2, late: .95, dot: .47, boss: 0.3, haze: 10, learns: true, grants: [6, 9, 12, 15, 18], zones: [[1.95,4.4,1.0,1.95],[1.85,11.6,0.95,1.9],[5.5,5.0,1.0,0.75],[5.65,11.6,1.05,1.85],[2.3,0.1,2.0,0.6],[2.2,14.6,1.5,0.5]], grove: [[5,6],[5,7],[6,6],[6,7],[5,8]], fords: [],
    river: [[-10,6.2],[-6.5,7.6],[-3.5,6.9],[-1.4,7.9],[0.4,8.0],[2.0,7.5],[3.6,7.9],[5.3,8.5],[7.3,8.2],[9.2,7.5],[11.4,8.3],[13.6,7.6],[17,8.4]],
    way: [[-0.7,13.9],[0.4,13.4],[0.5,11.8],[0.0,9.9],[0.2,8.0],[0.0,6.1],[0.4,4.2],[0.3,2.5],[1.6,1.5],[3.3,2.0],[3.9,3.8],[3.4,5.8],[3.7,7.9],[3.4,9.9],[3.8,11.9],[4.4,13.6],[5.9,14.3],[7.3,13.5],[7.7,11.8],[7.3,10.0],[7.6,8.2],[7.3,6.3],[7.6,4.9],[6.6,3.9],[5.7,3.0],[7.4,2.3]] },
  /* two rifts, two castles: the roads meet at the fountain square, share a stretch and part again (`side.exit`: the second road runs the whole way by itself). See tools/world/ruins.json */
  { id: 'ruins', name: 'Twin Gates', note: 'A fallen city. Two roads meet at the fountain, then part for two castles.', big: true, view: [-6.15,-3.1,13.05,17.9], fit: true, door: 7.2, cols: 9, rows: 16, hp: 1, late: .95, dot: .47, boss: 0.3, haze: 6, learns: true, grants: [6, 9, 12, 15, 18], zones: [[1,7.3,0.9,1.9],[4,12.3,1,1.9],[6.9,7.5,1.1,1.6],[2.9,3.4,0.7,0.8],[7.4,5.2,0.7,1.2],[4.1,11.2,2.6,0.8],[4.2,15.2,2.6,0.4],[4.1,1.2,1.4,1]], grove: [[4,7],[4,8]], fords: [],
    river: [[-12,60],[4,61],[20,60]],
    way: [[-0.7,14.0],[0.8,14.3],[2.4,14.0],[2.7,12.7],[1.3,12.0],[0.5,11.0],[1.2,9.9],[2.5,10.2],[3.6,10.25],[3.75,9.5],[2.75,8.75],[2.3,7.4],[3.3,6.3],[5.1,6.4],[6.1,5.5],[5.4,4.45],[4.4,4.35],[3.9,3.6],[4.2,2.75],[5.2,2.45],[6.3,3.3],[7.4,2.6]],
    side: { from: 4, exit: true, name: 'Right rift', way: [[8.7,13.0],[7.5,13.6],[6.0,14.2],[5.2,13.2],[5.9,12.1],[7.3,11.6],[7.6,10.3],[6.5,9.4],[5.3,10.1],[4.3,9.95],[3.6,9.35],[2.75,8.75],[2.3,7.4],[3.3,6.3],[5.1,6.4],[6.1,5.5],[5.4,4.45],[4.1,4.6],[2.7,5.0],[1.3,4.7],[1.7,3.5],[0.8,2.6]] } },
  /* one rift, one castle, and a road that forks round a frozen lake (`side.fork`: both roads run their whole way, begin and end together). See tools/world/winter.json */
  { id: 'winter', name: 'Winterhearth', note: 'A snowy village. The road parts round a frozen lake and meets again.', big: true, view: [-6.15,-3.1,13.05,17.9], fit: true, door: 3.9, cols: 9, rows: 16, hp: 1, late: .95, dot: .47, boss: 0.3, haze: 6, learns: true, grants: [6, 9, 12, 15, 18], zones: [[2.1,8.2,0.9,2.2],[5.8,6.7,1.1,0.8],[4.5,10.05,2.4,0.75],[2.7,13.1,1.8,1.1],[6.1,13.75,0.8,0.35],[1.3,4.1,1.6,0.85],[6.8,4.3,1.6,0.9]], grove: [[3,8],[4,7],[4,8],[4,9],[5,8]], fords: [],
    river: [[4.4,8.0],[5,8.2],[6.2,8.5],[7.1,8.4],[8.6,8],[11,8.6],[14,8]],
    way: [[-0.7,12.7],[0.5,13],[1,14.3],[2.6,14.9],[4.4,14.3],[6.2,14.9],[7.6,14.3],[7.4,13.1],[5.9,12.7],[4.6,12.9],[3.7,12.2],[3.1,11.2],[1.7,11],[0.6,10.1],[1,8.7],[0.4,7.3],[0.9,5.9],[2.3,5.3],[3.6,4.85],[4.4,4.2],[4.65,3.4],[4.1,2.4]],
    side: { from: 1, exit: true, fork: true, name: 'The right way', way: [[-0.7,12.7],[0.5,13],[1,14.3],[2.6,14.9],[4.4,14.3],[6.2,14.9],[7.6,14.3],[7.4,13.1],[5.9,12.7],[4.6,12.9],[4,11.9],[4.9,11],[6.4,11.1],[7.5,10.2],[7,8.8],[7.6,7.4],[7.1,6],[5.6,5.4],[4.8,4.85],[4.55,4.1],[4.6,3.4],[4.1,2.4]] } },
  /* the first land for a phone held sideways (`wide`): one long road over floating islands that curls over itself three times. See tools/world/sky.json */
  { id: 'sky', name: 'Skyloop Isles', note: 'Hold it sideways. A long road that loops over itself, high above the clouds.', big: true, wide: true, view: [-2.4,-4.4,26.4,12.4], door: 23.4, cols: 25, rows: 8, hp: 1.3, late: .95, dot: .47, boss: 0.3, haze: 10, learns: true, grants: [6, 9, 12, 15, 18], zones: [[4.3,3.0,1.6,1.7],[0.9,5.1,1.3,2.1],[4.6,5.95,1.9,0.55],[8.95,5.6,0.9,1.6],[10.1,1.4,1.6,2.0],[12.6,4.6,1.7,1.7],[19.0,3.2,2.0,1.9]], grove: [], fords: [],
    river: [[-60,-60],[-60,-50]],
    way: [[-0.7,4.9],[1.2,5.3],[4.5,5.29],[5.79,4.78],[6.56,3.64],[6.53,2.28],[5.73,1.18],[4.43,0.7],[3.08,1.03],[2.16,2.05],[1.99,3.4],[2.6,5.6],[4.2,7.0],[6.3,6.9],[7.9,5.5],[8.3,3.5],[9.0,1.6],[10.4,0.75],[12.8,2.36],[14.09,2.88],[14.86,4.04],[14.83,5.43],[14.03,6.56],[12.73,7.05],[11.38,6.71],[10.46,5.67],[10.29,4.29],[11.0,2.2],[12.7,0.6],[14.7,1.0],[16.2,2.6],[16.3,4.7],[17.3,6.4],[19.86,5.38],[20.97,4.72],[21.49,3.42],[21.2,2.02],[20.23,1.13],[18.99,1.12],[18.01,2.0],[17.71,3.39],[18.2,5.7],[19.8,7.1],[21.9,7.1],[23.6,6.2]] },
  /* a port town for a phone held sideways: one road that folds up and down stone quays and crosses the basins on piers. The sea comes from relief.js. See tools/world/harbour.json */
  { id: 'harbour', name: 'Gullhaven Harbour', note: 'Hold it sideways. A road that snakes over quays and piers, between ships at anchor.', big: true, wide: true, view: [-2.4,-4.4,26.4,12.4], door: 23.9, cols: 25, rows: 8, hp: 1.3, late: .95, dot: .47, boss: 0.3, haze: 10, learns: true, grants: [6, 9, 12, 15, 18], zones: [[2.0,5.2,1.6,1.1],[4.2,3.8,0.6,1.6],[6.1,0.45,1.5,0.6],[9.4,3.0,1.0,1.5],[9.5,5.9,0.6,1.3],[7.0,4.9,0.5,1.5],[11.7,5.2,0.45,1.5],[14.3,4.4,1.5,1.4],[16.9,3.0,0.6,1.4],[18.8,4.9,1.0,1.4],[19.8,0.3,0.7,0.5],[21.4,3.1,0.6,1.5],[24.1,2.1,0.7,1.0],[12.4,0.0,0.8,0.5]], grove: [], fords: [],
    river: [[-60,-60],[-60,-50]],
    way: [[-0.7,1.9],[0.9,1.4],[2.7,0.9],[3.8,1.9],[2.9,3.2],[0.9,3.5],[-0.2,4.9],[0.5,6.6],[2.6,7.1],[4.7,6.7],[6.5,7.0],[8.0,6.5],[8.4,5.0],[7.6,3.4],[7.9,1.6],[9.6,0.6],[11.2,1.6],[11.2,3.4],[10.5,4.8],[10.6,6.4],[12.0,7.0],[13.5,6.8],[14.2,5.6],[14.4,3.7],[14.9,1.9],[16.5,0.9],[18.2,1.2],[18.7,2.7],[17.6,4.1],[17.0,5.6],[17.9,7.0],[19.6,7.0],[20.5,5.6],[20.1,3.9],[20.2,2.1],[21.5,1.0],[22.8,2.1],[22.5,3.9],[21.9,5.7],[22.5,7.1],[23.6,7.3],[24.1,6.2]] },
  /* a palace garden for a phone held sideways, built like the open maps of other games: the castle in the middle, short roads from three sides (`side`, `more`; meet: all to the one castle; gate: where a rift stands that is on no side edge). See tools/world/garden.json */
  { id: 'garden', name: 'Rosecrown Gardens', note: 'Hold it sideways. The castle stands in the middle, and they come from three sides.', big: true, wide: true, view: [-2.4,-4.4,26.4,12.4], door: 12.1, gate: 'The left gate', cols: 25, rows: 10, hp: .7, late: .7, dot: .47, boss: 0.3, haze: 3.5, learns: true, grants: [6, 9, 12, 15, 18], zones: [[2.5,3.6,2.6,2.6],[5,2.6,1.3,1.6],[6.9,4.8,1.6,2.2],[10.2,2.8,1.3,2.4],[22.1,3.6,2.6,2.6],[19.6,2.6,1.3,1.6],[17.7,4.8,1.6,2.2],[14.4,2.8,1.3,2.4],[7.7,8.4,.7,.8],[15.6,7.2,1.1,1.0]], grove: [], fords: [],
    river: [[-60,-60],[-60,-50]],
    way: [[-0.7,3.3],[1.1,3.5],[2.7,2.6],[3.7,1.2],[5.3,0.6],[6.8,1.4],[7.0,3.0],[5.8,4.1],[4.2,4.6],[3.6,5.9],[4.6,7.1],[6.3,7.2],[7.5,6.2],[8.2,4.8],[9.4,4.6],[10.4,5.5],[12.3,5.3]],
    side: { from: 1, exit: true, meet: true, name: 'The right gate', way: [[25.3,3.3],[23.5,3.5],[21.9,2.6],[20.9,1.2],[19.3,0.6],[17.8,1.4],[17.6,3.0],[18.8,4.1],[20.4,4.6],[21.0,5.9],[20.0,7.1],[18.3,7.2],[17.1,6.2],[16.4,4.8],[15.2,4.6],[14.2,5.5],[12.3,5.3]] },
    more: [{ from: 6, exit: true, meet: true, share: .45, name: 'The lower gate', gate: [16.3, 8.7], way: [[16.3,8.8],[14.4,9.0],[11.6,9.0],[9.6,8.7],[8.8,7.7],[9.9,6.9],[11.8,7.4],[13.5,7.5],[13.9,6.6],[12.6,6.3],[12.3,5.3]] }] }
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
  cols: 22, rows: 8, relief: null, big: false, side: null, sides: [], bridges: [], spots: [], sites: [], _site: new Set(), step: 0.05, id: '', def: null, way: null, line: null, river: null, length: 0, _kind: null,
  /* does the straight line between two towers run over the road? */
  crosses(a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.1); for (let i = 1; i < n; i++) if (this.away(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n) < 0.5) return true; return false; },
  isPath(x, y) { return this._kind[y * this.cols + x] === 1; },
  /* woods and water, too far from the road to be worth a tower */
  isWild(x, y) { return this._kind[y * this.cols + x] === 2; },
  /* may the middle of a tower stand here? `sites` lists every such spot, a quarter tile apart; `zone` says which clearing it belongs to */
  isOpen(x, y) { return this._site.has(y * 4096 + x * 4); },
  zone(x, y) { const z = this.def.zones; let b = -1, m = 1e9; if (z) z.forEach((q, i) => { const d = Math.hypot((x - q[0]) / q[2], (y - q[1]) / q[3]); if (d <= 1.001 && d < m) { m = d; b = i; } }); return b; },
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows; },
  /* `lane` 1 follows the side road until it joins; d stays "how far along towards the gate" on both.
     A spot on the side road may also be named by a negative number: minus the distance from its rift */
  pos(d, out, lane) {
    const s = lane ? this.road(lane) : null; let l = this.line; if (s && s.exit) { l = s.line; d -= s.start; } else if (this.side && d < 0) { const n = this.named(d); l = this.road(n.lane).line; d = n.q; } else if (s && d < s.join) { l = s.line; d -= s.start; }
    const q = Math.max(0, Math.min(l.length - 1.0001, d / this.step)), i = Math.floor(q), t = q - i, a = l[i], b = l[i + 1];
    out.x = a[0] + (b[0] - a[0]) * t; out.y = a[1] + (b[1] - a[1]) * t;
    return out;
  },
  /* lane 0 is the main road, lane 1 the first other road (`side`), 2 and on the ones after it (`more` in a land's entry) */
  road(lane) { return lane ? this.sides[lane - 1] || null : null; },
  /* a spot on another road as one number: -q on the first, -1000 - q on the second, and so on; and back */
  name(lane, q) { return lane ? -(1000 * (lane - 1)) - q : q; },
  named(at) { const n = Math.floor(-at / 1000), lane = Math.min(this.sides.length, n + 1); return { lane, q: -at - 1000 * n }; },
  /* how far a bird flies from the rift of a lane to its castle */
  flight(lane) { const s = this.road(lane), [a, b] = lane && s && s.exit ? [s.line[0], s.line[s.line.length - 1]] : this.way; return Math.hypot(b[0] - a[0], b[1] - a[1]); },
  /* the way through the air: d still runs from 0 to the length of the road, so "furthest along" means the same for all */
  sky(d, out, lane) { const s = this.road(lane), [a, b] = lane && s && s.exit ? [s.line[0], s.line[s.line.length - 1]] : this.way; if (lane && s && s.exit) d = (d - s.start) * this.length / s.len; const q = Math.max(0, Math.min(1, d / this.length)); out.x = a[0] + (b[0] - a[0]) * q; out.y = a[1] - .5 + (b[1] - a[1]) * q + Math.sin(q * Math.PI * 3) * .45; return out; },
  /* rendered maps have hills: how far a spot is raised on screen, and whether it is a cliff */
  _cell(x, y) { const r = this.relief, u = Math.max(0, Math.min(r.w - 1.001, (x - r.x) * r.g)), v = Math.max(0, Math.min(r.h - 1.001, (y - r.y) * r.g)); return [Math.floor(u), Math.floor(v), u % 1, v % 1]; },
  lift(x, y) {
    if (!this.relief) return 0;
    const r = this.relief, [i, j, a, b] = this._cell(x, y), q = r.z, n = j * r.w + i;
    return (q[n] * (1 - a) + q[n + 1] * a) * (1 - b) + (q[n + r.w] * (1 - a) + q[n + r.w + 1] * a) * b;
  },
  crag(x, y) { if (!this.relief) return false; const r = this.relief, [i, j, a, b] = this._cell(x, y); return !!r.steep[(j + (b > .5 ? 1 : 0)) * r.w + i + (a > .5 ? 1 : 0)]; },
  /* how much a new tower here would add, given the towers already standing: the worse guarded road counts for more */
  worth(x, y, def, towers, wave) {
    const reach = (x, y, d) => d.range * (this.high(x, y) ? 1 + this.HIGH : 1), all = this.coverage(x, y, reach(x, y, def), def.minRange || 0) - this.mist(x, y, reach(x, y, def)) / 2;
    if (this.sides.length > 1) { /* several roads: each counts by what will come down it, and the worse guarded one for more */
      const w = OMW.shares(wave + 2), over = (x, y, d) => { const r = reach(x, y, d), n = d.minRange || 0, p = {}; return w.map((v, l) => { let c = 0; if (v) for (let q = 0.5, e = l ? this.road(l).len : this.length; q < e; q += 0.25) { this.pos(l ? this.name(l, q) : q, p); const u = Math.hypot(p.x - x, p.y - y); if (u <= r && u >= n) c += 0.25; } return c; }); };
      const sum = w.map(() => 2); for (const t of towers) { const d = OMW.TOWERS[t.type]; if (d.dmg) over(t.x, t.y, d).forEach((c, l) => { sum[l] += c; }); }
      return over(x, y, def).reduce((v, c, l) => v + c / sum[l] * w[l], 0) * sum.reduce((a, b) => a + b, 0) / w.length;
    }
    if (!this.side || wave < this.side.from - 2) return all;
    const both = (x, y, d) => { const r = reach(x, y, d), n = d.minRange || 0, p = {}; let m = 0, s = 0; for (let q = 0.5; q < this.length; q += 0.25) { this.pos(q, p); const v = Math.hypot(p.x - x, p.y - y); if (v <= r && v >= n) { m += 0.25; if (q >= this.side.join) s += 0.25; } } for (let q = 0.5; q < this.side.len; q += 0.25) { this.pos(-q, p); const v = Math.hypot(p.x - x, p.y - y); if (v <= r && v >= n) s += 0.25; } return [m, s]; };
    let m = 2, s = 2; for (const t of towers) { const d = OMW.TOWERS[t.type]; if (d.dmg) { const c = both(t.x, t.y, d); m += c[0]; s += c[1]; } }
    const c = both(x, y, def), k = Math.max(0.2, OMW.rift(wave)); return (c[0] / m * (1 - k) + c[1] / s * k) * (m + s) / 2;
  },
  /* how tough this map's enemies are; `late` adds more over the last eight waves */
  tough(wave, boss) { return this.def.hp * (boss && this.def.boss || 1) * (boss && this.def.herald ? (wave <= 5 ? this.def.herald : wave <= 10 ? 1 + (this.def.herald - 1) * 0.4 : 1) : 1) * (1 + (this.def.late || 0) * Math.max(0, Math.min(1, (wave - 12) / 8))); },
  /* the castle at the end of a lane, [x of its gate, y]; ends: every castle on this land */
  end(lane) { const s = this.road(lane); return s && s.exit || [this.door, this.way[1][1]]; },
  /* the second rift: on the left edge like the first, or facing it from the right */
  riftX() { return this.side && this.side.at[0] > this.cols / 2 ? this.cols - 1 : 0; },
  ends() { return this.side && this.side.exit && !this.side.fork && !this.side.meet ? [this.end(0), this.side.exit] : [this.end(0)]; }, /* fork, meet: all roads lead to one castle */
  /* the second rift, if this land has one */
  rift2() { return this.side && !this.side.fork ? this.side : null; },
  /* every rift but the first, [x, y] */
  rifts() { return this.rift2() ? this.sides.map(s => s.gate || [s.at[0] > this.cols / 2 ? this.cols - 1 : 0, s.at[1]]) : []; },
  /* where a lane begins, and a named spot (see pos) as progress on its lane */
  start(lane) { const s = this.road(lane); return s ? s.start : 0; },
  progress(at) { if (!(at < 0 && this.side)) return { d: at, lane: 0 }; const n = this.named(at); return { d: this.road(n.lane).start + n.q, lane: n.lane }; },
  /* the haze round a rift: enemies fresh out of it take half damage for the first `haze` tiles. mist: how much of that road a tower would cover */
  mist(x, y, r) { const h = this.def.haze || 0, p = {}; let n = 0; for (let q = 0.5; q < h; q += 0.25) { this.pos(q, p); if (Math.hypot(p.x - x, p.y - y) <= r) n += 0.25; } if (this.sides.length > 1) for (let l = 1; l <= this.sides.length; l++) for (let q = 0.5; q < h; q += 0.25) { this.pos(this.name(l, q), p); if (Math.hypot(p.x - x, p.y - y) <= r) n += 0.25; } return n; },
  /* high ground lengthens a tower's reach */
  HIGH: 0.18,
  high(x, y) { return !!this.relief && this.lift(x, y) > 1.6; },
  /* distance from a point to the middle of the road, or of the river */
  away(x, y, line) { if (!line) { let m = this.away(x, y, this.line); for (const s of this.sides) m = Math.min(m, this.away(x, y, s.line)); return m; } let m = 1e9; for (let i = 0; i < line.length; i += 2) { const d = (line[i][0] - x) ** 2 + (line[i][1] - y) ** 2; if (d < m) m = d; } return Math.sqrt(m); },
  /* ---------- walking across country ---------- the commander and soldiers go straight over open ground, cross water
     only where the road bridges it, step around towers and rather avoid the thick of the woods. Half-tile grid, shortest way. */
  /* a sheet of ice over the river, banks included */
  ice(x, y) { return (this.def.fords || []).some(f => Math.abs(x - f[0]) < f[2] * 0.85 && Math.abs(y - f[1]) < 1.3); },
  /* open water round the islands, except where a pier crosses it */
  sea(x, y) { const r = this.relief; if (!r || !r.wet) return false; const i = Math.round((x - r.x) * r.g), j = Math.round((y - r.y) * r.g); return i < 0 || j < 0 || i >= r.w || j >= r.h || !!r.wet[j * r.w + i]; },
  wade(x, y) { return !this.ice(x, y) && ((this.sea(x, y) && this.away(x, y) > 0.45) || (!!this.river && this.away(x, y, this.river) < 0.62 && this.away(x, y) > 0.5) || (this.crag(x, y) && this.away(x, y) > 0.6) || (!!this.relief && !!this.relief.trees && this.relief.trees.some(t => (x - t[0]) ** 2 + (y - t[1]) ** 2 < t[2] * t[2]) && this.away(x, y) > 0.6)); }, /* nor through the crown of a tree */
  _ground() {
    if (this._land && this._land.id === this.id) return this._land;
    const w = this.cols * 2 - 1, h = this.rows * 2 - 1, cost = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i / 2, y = j / 2, d = this.away(x, y); const rock = this.relief && [[-.25, 0], [.25, 0], [0, -.25], [0, .25], [.2, .2], [-.2, .2], [.2, -.2], [-.2, -.2]].some(([a, b]) => !this.ice(x, y) && this.crag(x + a, y + b) && d > 0.6); cost.push(rock || this.wade(x, y) ? 0 : d > 0.8 && this.isWild(Math.min(this.cols - 1, Math.round(x)), Math.min(this.rows - 1, Math.round(y))) ? 2.4 : 1); }
    return (this._land = { id: this.id, w, h, cost });
  },
  /* may one walk the straight line between two points? */
  clear(ax, ay, bx, by, towers) {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / (this.relief ? 0.08 : 0.2));
    for (const t of towers) { const l = (bx - ax) ** 2 + (by - ay) ** 2 || 1, q = Math.max(0, Math.min(1, ((t.x - ax) * (bx - ax) + (t.y - ay) * (by - ay)) / l)), d = Math.hypot(ax + (bx - ax) * q - t.x, ay + (by - ay) * q - t.y); if (d < 0.42 && q > 0.05 && q < 0.95) return false; }
    for (let i = 1; i < n; i++) if (this.wade(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false;
    return true;
  },
  /* the nearest dry spot free of towers; close to the road it settles on the road itself */
  stand(x, y, towers) {
    x = Math.max(0, Math.min(this.cols - 1, x)); y = Math.max(-0.2, Math.min(this.rows - 0.8, y));
    let best = null, bd = 0.5; const ok = (x, y) => !this.wade(x, y) && towers.every(t => Math.hypot(t.x - x, t.y - y) >= 0.55);
    for (const [a, b] of this.side ? this.line.concat(...this.sides.map(s => s.line)) : this.line) { const d = Math.hypot(a - x, b - y); if (d < bd && a >= 0.3 && a <= this.cols - 1.2) { bd = d; best = [a, b]; } }
    if (best) return { x: best[0], y: best[1] };
    if (ok(x, y)) return { x, y };
    for (let r = 0.2; r < 6; r += 0.2) for (let i = 0; i < 16; i++) { const a = x + Math.cos(i * Math.PI / 8) * r, b = y + Math.sin(i * Math.PI / 8) * r; if (this.inBounds(a, b) && b <= this.rows - 0.8 && a <= this.cols - 1 && ok(a, b)) return { x: a, y: b }; }
    return { x, y };
  },
  /* the points to walk through, the goal last */
  route(ax, ay, bx, by, towers) {
    const goal = { x: bx, y: by }; if (this.clear(ax, ay, bx, by, towers)) return [goal];
    const { w, h, cost } = this._ground(), at = (x, y) => { let b = -1, m = 1e9; for (let j = Math.floor(y * 2) - 2; j <= y * 2 + 3; j++) for (let i = Math.floor(x * 2) - 2; i <= x * 2 + 3; i++) if (i >= 0 && j >= 0 && i < w && j < h && cost[j * w + i]) { const d = Math.hypot(i / 2 - x, j / 2 - y); if (d < m) { m = d; b = j * w + i; } } return b; };
    const from = at(ax, ay), to = at(bx, by); if (from < 0 || to < 0) return [goal];
    const c = cost.slice(); for (const t of towers) for (let q = Math.round(t.y * 2), j = q - 1; j <= q + 1; j++) for (let r = Math.round(t.x * 2), i = r - 1; i <= r + 1; i++) if (i >= 0 && j >= 0 && i < w && j < h && c[j * w + i]) c[j * w + i] += i === r && j === q ? 12 : 1.5;
    const far = new Array(w * h).fill(1e9), back = new Array(w * h).fill(-1), done = new Uint8Array(w * h), open = [from], tx = to % w, ty = Math.floor(to / w); far[from] = 0;
    while (open.length) {
      let q = 0, m = 1e9; for (let i = 0; i < open.length; i++) { const n = open[i], v = far[n] + Math.hypot(n % w - tx, Math.floor(n / w) - ty); if (v < m) { m = v; q = i; } }
      const n = open[q]; open[q] = open[open.length - 1]; open.pop(); if (n === to) break; if (done[n]) continue; done[n] = 1;
      const x = n % w, y = Math.floor(n / w);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const u = x + i, v = y + j, o = v * w + u; if ((!i && !j) || u < 0 || v < 0 || u >= w || v >= h || !c[o] || done[o]) continue; const d = far[n] + Math.hypot(i, j) * (c[n] + c[o]) / 2; if (d < far[o]) { far[o] = d; back[o] = n; open.push(o); } }
    }
    /* no way there (a ledge, a pocket behind the river): go as near as one can */
    let end = to, last = goal; if (back[to] < 0 && from !== to) { let m = 1e9; for (let n = 0; n < done.length; n++) if (done[n]) { const d = Math.hypot(n % w - tx, Math.floor(n / w) - ty); if (d < m) { m = d; end = n; } } last = { x: end % w / 2, y: Math.floor(end / w) / 2, near: true }; }
    const way = [last]; for (let n = end; n >= 0 && n !== from; n = back[n]) way.unshift({ x: n % w / 2, y: Math.floor(n / w) / 2 });
    /* pull the string tight */
    const out = []; let x = ax, y = ay;
    for (let i = 0; i < way.length;) { let j = way.length - 1; while (j > i && !this.clear(x, y, way[j].x, way[j].y, towers)) j--; out.push(way[j]); x = way[j].x; y = way[j].y; i = j + 1; }
    return out;
  },
  /* one step of a walker towards a goal; m keeps its own route. Returns true on arrival */
  stride(m, goal, step, towers) {
    if (!m._way || Math.hypot(m._gx - goal.x, m._gy - goal.y) > 0.25) { m._way = this.route(m.x, m.y, goal.x, goal.y, towers); m._gx = goal.x; m._gy = goal.y; }
    let there = false; m.moving = false;
    while (step > 1e-9) {
      const last = m._way.length < 2, to = last && !m._way[0].near ? goal : m._way[0], dx = to.x - m.x, dy = to.y - m.y, d = Math.hypot(dx, dy);
      if (d > 0.03) { m.moving = true; if (Math.abs(dx) > Math.max(0.02, d * 0.12)) m.face = dx < 0 ? -1 : 1; }
      if (d > step) { m.x += dx / d * step; m.y += dy / d * step; break; }
      m.x = to.x; m.y = to.y; step -= d; if (last) { there = true; break; } m._way.shift();
    }
    return there;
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
/* the lands on offer. `hidden` ones are discarded: their pictures are no longer in the game (build.js, GONE), a battle saved there is let go (App.savedRun); their roads stay here for the tests */
OMW.LANDS = OMW.MAPS.filter(m => !m.hidden);
/* lands under snow: footprints, white dust, breath in the air, less added light */
OMW.snowy = () => OMW.MAP.id === 'gorge' || OMW.MAP.id === 'winter';
OMW.mapDef = id => OMW.MAPS.find(m => m.id === id) || OMW.MAPS[0];
OMW.useMap = function (id) {
  const M = OMW.MAP, def = OMW.mapDef(id);
  if (M.id === def.id) return M;
  const line = OMW.curve(def.way, M.step), river = def.river ? OMW.curve(def.river, 0.1) : null, kind = [];
  let relief = def.big && globalThis.OMW_RELIEF[def.land || def.id] || null;
  if (relief && !relief.z) { relief.z = Array.from(relief.lift, ch => { const c = ch.charCodeAt(0); return ((c > 92 ? c - 36 : c - 35) - 8) / 25; }); relief.steep = []; for (const h of relief.crag) for (let b = 8; b; b >>= 1) relief.steep.push(parseInt(h, 16) & b ? 1 : 0); if (relief.sea) { relief.wet = []; for (const h of relief.sea) for (let b = 8; b; b >>= 1) relief.wet.push(parseInt(h, 16) & b ? 1 : 0); } }
  Object.assign(M, { relief, big: !!def.big, cols: def.cols || 22, door: def.door || (def.cols || 22) - .5, rows: def.rows || 8, id: def.id, def, line, river, way: [line[0], line[line.length - 1]], length: (line.length - 1) * M.step });
  M.side = null; M.sides = []; M.bridges = []; M.spots = [];
  if (def.side && def.side.exit) { /* a whole road of its own. d counts so that both end at MAP.length; on it `join` is never reached */
    const own = o => { const l = OMW.curve(o.way, M.step), len = (l.length - 1) * M.step, e = l[l.length - 1]; return { line: l, len, join: Infinity, start: M.length - len, from: o.from, name: o.name, fork: !!o.fork, meet: !!o.meet, gate: o.gate || null, share: o.share || 1, exit: o.meet ? [M.door, M.way[1][1]] : [o.door || e[0] - .2, e[1]], at: l[Math.round(0.7 / M.step)] }; };
    M.side = own(def.side); M.sides = [M.side, ...(def.more || []).map(own)];
  } else if (def.side) { /* the side road ends exactly on the main one */
    const w = def.side.way, z = w[w.length - 1]; let j = 0, bd = 1e9; line.forEach((p, i) => { const d = Math.hypot(p[0] - z[0], p[1] - z[1]); if (d < bd) { bd = d; j = i; } });
    const l = OMW.curve(w.slice(0, -1).concat([line[j]]), M.step), len = (l.length - 1) * M.step, join = j * M.step; M.side = { line: l, len, join, start: join - len, from: def.side.from, name: def.side.name, at: l[Math.round(0.7 / M.step)] }; M.sides = [M.side];
  }
  if (relief && river) { let low = 9, at = 0; line.forEach(([x, y], i) => { const d = M.away(x, y, river); if (d < 0.6) { if (d < low) { low = d; at = i; } } else if (low < 9) { M.bridges.push({ d: at * M.step, x: line[at][0], y: line[at][1] }); low = 9; } }); }
  { const p = {}; for (let d = 0.9; d <= M.length - 0.3; d += 0.1) { M.pos(d, p); M.spots.push([d, p.x, p.y]); } M.sides.forEach((s, n) => { for (let d = 0.9; d <= s.len - 0.3; d += 0.1) { const at = M.name(n + 1, d); M.pos(at, p); M.spots.push([at, p.x, p.y]); } }); }
  const near = (x, y, at) => Math.abs(x - at[0] - .2) < 1.65 && y > at[1] - 3.2 && y < at[1] + .95, far = (x, y) => M.side && M.side.exit && !M.side.fork && (x > M.cols - 3 && Math.abs(y - M.side.line[0][1]) < 1.3 || M.sides.some(s => s.gate && Math.abs(x - s.gate[0]) < 1.3 && y > s.gate[1] - 1.9)), /* a rift on the right edge, or below */
    byGate = (x, y) => M.side && M.side.exit && !M.side.meet && near(x, y, M.side.exit) || far(x, y) || (def.door ? Math.abs(x - def.door - .2) < 1.65 && y > M.way[1][1] - 3.2 && y < M.way[1][1] + .95 : x > M.cols - (def.fit ? 2.6 : 4) && Math.abs(y - M.way[1][1] + .6) < 2);
  for (let y = 0; y < M.rows; y++) for (let x = 0; x < M.cols; x++) {
    const d = M.away(x, y);
    /* the rift and the gate stand over the end tiles */
    const door = (x === 0 && Math.abs(y - line[14][1] + 0.4) < 1.2) || (x === M.cols - 1 && Math.abs(y - M.way[1][1] + 0.4) < 1.2);
    if (relief) { /* the track is narrow; towers want level ground, away from cliffs, water and the portal */
      let lo = 9, hi = -9, crag = false; for (const a of [-.35, 0, .35]) for (const b of [-.35, 0, .35]) { const z = M.lift(x + a, y + b); lo = Math.min(lo, z); hi = Math.max(hi, z); crag = crag || M.crag(x + a, y + b); }
      const portal = x < 2 && (Math.abs(y - M.way[0][1]) < 1.3 || (M.side && !M.side.meet && Math.abs(y - M.side.line[0][1]) < 1.4)), gate = byGate(x, y);
      if (def.zones) { kind.push(d < 0.62 ? 1 : M.zone(x, y) >= 0 && !portal && !gate && !crag ? 0 : 2); continue; }
      kind.push(d < 0.62 ? 1 : portal || gate || crag || hi - lo > .34 || d > 2.7 || def.grove.some(g => g[0] === x && g[1] === y) || M.away(x, y, river) < 1.15 || y < 1 || y > M.rows - 2 ? 2 : 0); continue;
    }
    kind.push(d < 0.72 ? 1 : door || d > 2.25 || (river && M.away(x, y, river) < 0.8) || (def.grove && def.grove.some(g => g[0] === x && g[1] === y)) ? 2 : 0);
  }
  M._kind = kind; M.sites = []; M._site = new Set();
  /* where towers may stand: on rendered maps inside the clearings (`zones`), on level ground clear of road, cliffs, water and trees */
  const solid = (x, y) => { if (relief.wet && [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4], [.3, .3], [-.3, .3], [.3, -.3], [-.3, -.3]].some(([a, b]) => M.sea(x + a, y + b))) return true; let lo = 9, hi = -9; for (const a of [-.3, 0, .3]) for (const b of [-.3, 0, .3]) { if (M.crag(x + a, y + b)) return true; const z = M.lift(x + a, y + b); lo = Math.min(lo, z); hi = Math.max(hi, z); } return hi - lo > .4 || (relief.trees || []).some(t => (x - t[0]) ** 2 + (y - t[1]) ** 2 < (t[2] + .2) ** 2); };
  for (let j = 0; j <= (M.rows - 1) * 4; j++) for (let i = 0; i <= (M.cols - 1) * 4; i++) {
    const x = i / 4, y = j / 4; let ok;
    if (def.zones) ok = M.zone(x, y) >= 0 && M.away(x, y) >= .86 && M.away(x, y, river) >= 1.15 && !(x < 2 && (Math.abs(y - M.way[0][1]) < 1.3 || (M.side && !M.side.meet && Math.abs(y - M.side.line[0][1]) < 1.4))) && !byGate(x, y) && !solid(x, y);
    else ok = [Math.floor(x), Math.ceil(x)].every(a => [Math.floor(y), Math.ceil(y)].every(b => kind[b * M.cols + a] !== 2 || (a !== Math.round(x) && b !== Math.round(y)))) && kind[Math.round(y) * M.cols + Math.round(x)] === 0 && M.away(x, y) >= .72 && !(river && M.away(x, y, river) < .8);
    if (ok) { M.sites.push([x, y]); M._site.add(y * 4096 + x * 4); }
  }
  return M;
};
OMW.useMap('citadel');
