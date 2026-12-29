'use strict';
/* node tools/nights.js <night> <rank 0-6> <level> [runs] [weapon ...]: how a simple player fares in a night with things of this rank */
const LE = require('../test/load'), { play } = require('./bot'), [, , N, R, L, RUNS = 6, ...W] = process.argv, F = Object.keys(LE.FAMS), arms = W.length ? W : Object.keys(LE.ARMS); let won = 0, n = 0, t = 0; const by = {};
for (let i = 0; i < +RUNS; i++) { const g = LE.fresh(), k = arms[i * 5 % arms.length]; LE.equip(g, LE.give(g, k, +R, +L).id); Object.keys(LE.KINDS).forEach((q, j) => LE.equip(g, LE.give(g, q + '_' + F[(i + (j > 3)) % 4], +R, +L).id)); const { r } = play(Object.keys(LE.HEROES)[i % 6], i * 13 + 3, null, { gear: LE.wear(g), night: +N }); n++; won += r.over === 'won'; t += r.t; by[k] = (by[k] || '') + (r.over === 'won' ? 'W' : Math.floor(r.t / 60)); }
console.log(`night ${N}, ${LE.RANKS[R].name} ${L}: won ${won} of ${n}, ${(t / n / 60).toFixed(1)} min |`, Object.entries(by).map(q => q.join(' ')).join(', '));
