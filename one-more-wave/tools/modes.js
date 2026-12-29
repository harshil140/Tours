'use strict';
/* node tools/modes.js [seeds] [map,map] [mode/perks/risk[/beginner|pro] ...] — win rate of every strategy in a battle mode, with a perk tree (none, half or full), when every wave is called at that risk.
   Example: node tools/modes.js 3 citadel,gorge nightmare/full/nightmare elite/half/normal */
const { fork } = require('child_process'), { STRATEGIES, play } = require('./bot');
const seeds = +process.argv[2] || 3, maps = (process.argv[3] || 'blossom,lagoon,monsoon,desert,autumn,ruins,winter,sky,harbour,garden').split(','), jobs = process.argv.slice(4), names = Object.keys(STRATEGIES).filter(n => n !== 'ballistaspam' && n !== 'nomut');
if (process.send) process.on('message', ([job, map, name]) => { const [mode, perks, diff, level] = job.split('/'); let wins = 0, wave = 0; for (let s = 1; s <= seeds; s++) { const r = play(name, s * 7919, { map, mode, perks: perks === 'none' ? {} : perks, diff, level }); wins += r.win; wave += r.wave; } process.send({ job, map, name, wins, wave }); });
else {
  const queue = jobs.flatMap(j => maps.flatMap(m => names.map(n => [j, m, n]))), rows = {};
  for (let i = 0; i < Math.max(1, require('os').cpus().length - 1); i++) {
    const kid = fork(__filename, process.argv.slice(2)), next = () => (queue.length ? kid.send(queue.shift()) : kid.disconnect());
    kid.on('message', r => { const k = rows[r.job] = rows[r.job] || { mean: 0, waves: 0 }; k[r.name] = (k[r.name] || 0) + r.wins / seeds / maps.length * 100; k[r.map] = (k[r.map] || 0) + r.wins / seeds / names.length * 100; k.mean += r.wins / seeds / maps.length / names.length * 100; k.waves += r.wave / seeds / maps.length / names.length; k.n = (k.n || 0) + 1; if (k.n === maps.length * names.length) { delete k.n; for (const c in k) k[c] = Math.round(k[c]); console.log(r.job.padEnd(28), JSON.stringify(k)); } next(); }); next();
  }
}
