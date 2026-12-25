'use strict';
/* node tools/maps.js [seeds] [difficulty] [map=hp ...] — win rate of every strategy on every map.
   One process per map; `citadel=1.2` tries another health factor on that map alone. */
const { fork } = require('child_process');
const { OMW, STRATEGIES, play } = require('./bot');
const seeds = Number(process.argv[2] || 12), diff = process.argv[3] || 'normal', only = process.argv.slice(4);
const names = Object.keys(STRATEGIES).filter(n => n !== 'ballistaspam' && n !== 'nomut');
if (process.send) {
  const [id, hp] = only[0].split('='), m = OMW.mapDef(id); if (hp) m.hp = Number(hp);
  const row = { map: m.id, hp: m.hp }; let sum = 0, time = 0;
  for (const n of names) {
    let wins = 0;
    for (let s = 1; s <= seeds; s++) { const r = play(n, s * 7919, { diff, map: m.id }); wins += r.win ? 1 : 0; time += r.run.totals.time; }
    row[n] = Math.round(wins / seeds * 100); sum += row[n];
  }
  row.mean = Math.round(sum / names.length); row.min = +(time / seeds / names.length / 60).toFixed(1);
  process.send(row);
} else {
  const jobs = only.length ? only : OMW.MAPS.map(m => m.id), rows = [], queue = jobs.slice();
  const next = () => {
    const job = queue.shift(); if (!job) return;
    fork(__filename, [seeds, diff, job]).on('message', row => { rows.push(row); if (rows.length === jobs.length) { console.log('difficulty:', diff, 'seeds:', seeds); console.table(rows.sort((a, b) => jobs.findIndex(j => j.startsWith(a.map)) - jobs.findIndex(j => j.startsWith(b.map)))); } }).on('exit', next);
  };
  for (let i = 0; i < Math.max(1, require('os').cpus().length - 1); i++) next();
}
