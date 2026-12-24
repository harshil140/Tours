'use strict';
/* How much does each tower / mutation actually matter? Win rates of a mixed bot with and without it. */
const { OMW, STRATEGIES, play } = require('./bot');
const seeds = Number(process.argv[2] || 10);
const rows = [];
for (const type of OMW.BASE_TOWERS) {
  if (type === 'reactor' || type === 'chronos') continue;
  STRATEGIES.mono = { commander: 'engineer', build: ['tesla'].concat(Array(10).fill(type)), fuse: [], likes: [] };
  let waves = 0, wins = 0;
  for (let s = 1; s <= seeds; s++) { const r = play('mono', s * 131); waves += r.wave; wins += r.win; }
  rows.push({ spam: type, avgWave: +(waves / seeds).toFixed(1), winPct: Math.round(wins / seeds * 100) });
}
console.table(rows);
let ewaves = 0, ewins = 0, chain = 0;
for (const n of ['infection', 'machinegun', 'economy', 'permafrost']) {
  for (let s = 1; s <= seeds; s++) { const r = play(n, s * 77, { endless: true, maxWave: 45 }); ewaves += r.wave; chain = Math.max(chain, r.run.totals.maxChain); ewins += r.wave >= 30; }
}
console.log('endless avg wave', (ewaves / seeds / 4).toFixed(1), 'reach30', ewins, '/', seeds * 4, 'max chain', chain);
