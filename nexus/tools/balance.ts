import { HEROES } from '../src/data/heroes';
import { playRun } from './bot';

const N = Number(process.env.N ?? 6);
for (const smart of [false, true]) {
  console.log(smart ? 'SMART BOT' : 'RANDOM BOT');
  for (const h of HEROES) {
    let wins = 0, fights = 0, peak = 0;
    const lost: number[] = [];
    for (let i = 0; i < N; i++) {
      const r = playRun(h.id, 100 + i, smart, process.env.V && i === 0 ? console.log : undefined);
      if (r.phase === 'victory') wins++;
      else lost.push(r.fight);
      fights += r.fight;
      peak = Math.max(peak, r.totals.peakDps);
    }
    console.log(`  ${h.title.padEnd(12)} wins ${wins}/${N}  avg fight ${(fights / N).toFixed(1)}  lost at [${lost}]  best peakDPS ${peak.toFixed(0)}`);
  }
}
