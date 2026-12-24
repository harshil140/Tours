'use strict';
/* node tools/balance.js [seeds] [difficulty] [--log strategy] */
const { STRATEGIES, play } = require('./bot');
const args = process.argv.slice(2);
if (args[0] === '--log') {
  const r = play(args[1], Number(args[2] || 1), { diff: args[3] || 'normal', endless: true, maxWave: Number(args[4] || 20) });
  console.table(r.log);
  console.log(r.run.towers.map(t => t.type + ':' + t.a + t.b + (t.emp ? '+' + t.emp : '')).join(' '), Object.keys(r.run.muts).join(' '));
  process.exit(0);
}
const seeds = Number(args[0] || 12), diff = args[1] || 'normal';
const rows = [];
for (const name in STRATEGIES) {
  let wins = 0, waves = 0, time = 0, hp = 0, chain = 0;
  const deaths = [];
  for (let s = 1; s <= seeds; s++) {
    const r = play(name, s * 7919, { diff });
    wins += r.win ? 1 : 0; waves += r.wave; hp += r.run.hp; time += r.run.totals.time; chain = Math.max(chain, r.run.totals.maxChain);
    if (!r.win) deaths.push(r.wave);
  }
  rows.push({ strategy: name, winPct: Math.round(wins / seeds * 100), avgWave: +(waves / seeds).toFixed(1), avgHp: +(hp / seeds).toFixed(1), combatMin1x: +(time / seeds / 60).toFixed(1), maxChain: chain, deaths: deaths.join(',') });
}
console.log('difficulty:', diff, 'seeds:', seeds);
console.table(rows);
