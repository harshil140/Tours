import { World } from '../src/sim/world';
import { playRun, type Strategy } from '../src/sim/bot';
import { top } from '../src/sim/runStats';

const runs = Number(process.argv[2] ?? 20);
const only = process.argv[3] as Strategy | undefined;
const strategies: Strategy[] = only ? [only] : ['balanced', 'horde', 'elite', 'tower', 'frost', 'lightning', 'revive', 'summon', 'random'];

for (const strategy of strategies) {
  let wins = 0, waves = 0, time = 0, hp = 0, kills = 0, chain = 0;
  const deaths: number[] = [];
  const t0 = Date.now();
  for (let i = 0; i < runs; i++) {
    const w = playRun(new World(1000 + i * 7919), strategy);
    if (w.phase === 'victory') { wins++; hp += w.baseHp / w.baseMaxHp; } else deaths.push(w.wave);
    waves += w.wave; time += w.stats.time; kills += w.stats.kills; chain = Math.max(chain, w.stats.largestChain);
    if (only) console.log(i, w.phase, w.wave, Math.round(w.baseHp), JSON.stringify(top(w.stats.byPerk, 3).map(([k, v]) => [k, Math.round(v)])));
  }
  console.log(`${strategy.padEnd(10)} win ${((wins / runs) * 100).toFixed(0).padStart(3)}%  avgWave ${(waves / runs).toFixed(1)}  hpWhenWon ${wins ? ((hp / wins) * 100).toFixed(0) : '-'}%  battle ${(time / runs / 60).toFixed(1)}min  kills ${(kills / runs).toFixed(0)}  maxChain ${chain}  deaths[${deaths.sort((a, b) => a - b).join(',')}]  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}
