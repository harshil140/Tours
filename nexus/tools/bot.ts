/* A greedy auto-player used to balance the game. It simulates before it buys or wires. */
import { Battle } from '../src/engine/combat';
import * as R from '../src/engine/run';
import { wireUseful } from '../src/engine/wiring';
import { ITEM } from '../src/data/items';
import { Rng } from '../src/engine/rng';

const clone = (r: R.RunState): R.RunState => structuredClone(r);

export function score(r: R.RunState, seeds = 2): number {
  let s = 0;
  for (let k = 0; k < seeds; k++) {
    const setup = R.setupBattle(r);
    setup.seed = 1000 + k * 77;
    const b = new Battle(setup, true).run();
    s += b.win ? 2 + b.player.hp / b.player.maxHp + (40 - Math.min(40, b.t)) / 40 : 1 - b.enemy.hp / b.enemy.maxHp + b.t / 300;
  }
  return s / seeds;
}

export function optimizeWires(r: R.RunState) {
  r.wires = [];
  let best = score(r);
  for (;;) {
    let pick: [number, number] | null = null;
    for (const a of R.onGrid(r)) {
      if (r.wires.filter((w) => w.from === a.uid).length >= R.outputsOf(r, a)) continue;
      for (const b of R.onGrid(r)) {
        if (a === b || !wireUseful(ITEM[a.id], ITEM[b.id]) || r.wires.some((w) => w.from === a.uid && w.to === b.uid)) continue;
        if (r.wires.length >= r.maxWires) continue;
        r.wires.push({ from: a.uid, to: b.uid });
        const s = score(r);
        r.wires.pop();
        if (s > best + 0.01) { best = s; pick = [a.uid, b.uid]; }
      }
    }
    if (!pick) return best;
    r.wires.push({ from: pick[0], to: pick[1] });
  }
}

export function playShop(r: R.RunState, rng: Rng, smart: boolean) {
  for (let it = 0; it < 14; it++) {
    const base = smart ? score(r) : 0;
    let best: { r: R.RunState; gain: number } | null = null;
    for (let i = 0; i < r.shop.length; i++) {
      const o = r.shop[i];
      if (o.sold || R.price(o) > r.gold) continue;
      for (const merge of [true, false]) {
        if (merge && !R.mergeTarget(r, o)) continue;
        const c = clone(r);
        if (R.buy(c, i, merge).error) continue;
        const stash = R.stored(c)[0];
        if (stash) {
          // Full grid: swap out the cheapest item.
          const cheap = R.onGrid(c).sort((a, b) => R.sellValue(a) - R.sellValue(b))[0];
          if (cheap) { R.sell(c, cheap.uid); const spot = R.findSpot(c, stash.id); if (spot) Object.assign(stash, spot); }
          if (stash.x < 0) continue;
        }
        let gain = rng.next() * 0.05 + (merge ? 0.08 : 0);
        if (smart) gain += score(c) - base + (ITEM[o.id].tags.includes('weapon') ? 0.03 : 0.05);
        if (!best || gain > best.gain) best = { r: c, gain };
      }
    }
    const spend = !smart || (best && best.gain > 0);
    if (best && spend) Object.assign(r, best.r);
    else if (r.gold >= R.rerollCost(r) + 6 && r.rerolls < 2) R.reroll(r);
    else break;
  }
  if (r.gold >= 16) R.buySpool(r);
  if (smart) optimizeWires(r);
  else {
    r.wires = [];
    const g = R.onGrid(r);
    for (let t = 0; t < 60; t++) {
      const a = rng.pick(g), b = rng.pick(g);
      if (a !== b && wireUseful(ITEM[a.id], ITEM[b.id])) R.connect(r, a.uid, b.uid);
    }
  }
}

export function playRun(hero: string, seed: number, smart: boolean, log?: (s: string) => void) {
  const rng = new Rng(seed * 7 + 1);
  const r = R.newRun(hero, seed);
  let guard = 0;
  while (r.phase !== 'over' && r.phase !== 'victory' && guard++ < 30) {
    if (r.phase === 'reward') { R.takeReward(r, r.rewards.includes('wire') ? 'wire' : r.rewards[0]); continue; }
    playShop(r, rng, smart);
    const b = new Battle(R.setupBattle(r), true).run();
    log?.(`f${r.fight} ${r.enemyId} ${b.win ? 'W' : 'L'} t=${b.t.toFixed(0)} hp=${(b.player.hp / b.player.maxHp * 100).toFixed(0)}% ehp=${(b.enemy.hp / b.enemy.maxHp * 100).toFixed(0)}% dps=${b.peakDps.toFixed(0)} wires=${r.wires.length} items=${R.onGrid(r).map((i) => i.id + i.lvl).join(',')}`);
    R.finishBattle(r, b);
  }
  return r;
}
