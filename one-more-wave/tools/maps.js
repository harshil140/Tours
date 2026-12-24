'use strict';
/* node tools/maps.js [seeds] [difficulty] — win rate of every strategy on every map. */
const { OMW, STRATEGIES, play } = require('./bot');
const seeds = Number(process.argv[2] || 12), diff = process.argv[3] || 'normal';
const names = Object.keys(STRATEGIES).filter(n => n !== 'ballistaspam' && n !== 'nomut');
const rows = [];
for (const m of OMW.MAPS) {
  const row = { map: m.id, hp: m.hp };
  let sum = 0;
  for (const n of names) {
    let wins = 0;
    for (let s = 1; s <= seeds; s++) wins += play(n, s * 7919, { diff, map: m.id }).win ? 1 : 0;
    row[n] = Math.round(wins / seeds * 100); sum += row[n];
  }
  row.mean = Math.round(sum / names.length);
  rows.push(row);
}
console.log('difficulty:', diff, 'seeds:', seeds);
console.table(rows);
