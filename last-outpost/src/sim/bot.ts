import { CARD_BY_ID } from '../data/cards';
import { HUT, SLOTS, SPAWNS } from '../data/map';
import { SIM_DT } from '../data/balance';
import type { TroopKind } from '../core/types';
import type { World } from './world';

export type Strategy = 'balanced' | 'horde' | 'elite' | 'tower' | 'frost' | 'lightning' | 'revive' | 'summon' | 'random';
const WANT: Record<Strategy, string[]> = {
  balanced: [], horde: ['horde', 'infantry', 'archer'], elite: ['elite', 'guardian', 'melee'],
  tower: ['tower', 'cannon', 'arrow', 'lightning'], frost: ['frost'], lightning: ['lightning', 'crit'],
  revive: ['revive', 'horde'], summon: ['summon', 'horde'], random: [],
};
const RANK = { common: 1, uncommon: 2, rare: 3.2, epic: 4.6, legendary: 6.5 };

/** Simple autoplayer used for balance simulations and tests. */
export function playStep(w: World, strategy: Strategy) {
  if (w.phase === 'reward') {
    if (strategy === 'random') { w.chooseCard(w.rng.pick(w.offer)); return; }
    let best = w.offer[0], score = -1;
    for (const id of w.offer) {
      const c = CARD_BY_ID[id];
      let s = RANK[c.rarity] + w.rng.next();
      s += c.tags.filter((t) => WANT[strategy].includes(t)).length * 2.5;
      if (c.category === 'Troops' || c.category === 'New Tower') s += w.wave < 8 ? 2 : 0.5;
      if (strategy === 'balanced' && (c.category === 'Training' || c.category === 'Tower Upgrade')) s += 0.8;
      if (id === 'repairs') s += w.baseHp < w.baseMaxHp * 0.45 ? 8 : -2;
      if (s > score) { score = s; best = id; }
    }
    w.chooseCard(best);
  } else if (w.phase === 'prep') {
    // Face the heaviest approaches.
    const lanes = [...w.plan.lanes].sort((a, b) => b.count - a.count);
    const toward = (i: number, dist: number) => {
      const seg = SPAWNS[lanes[i % lanes.length].lane];
      const dx = (seg.x1 + seg.x2) / 2 - HUT.x, dy = (seg.y1 + seg.y2) / 2 - HUT.y;
      const d = Math.hypot(dx, dy);
      return { x: HUT.x + (dx / d) * dist, y: HUT.y + (dy / d) * dist };
    };
    if (w.pendingTower) {
      const dir = toward(0, 200);
      const order = SLOTS.map((s, i) => ({ i, d: Math.hypot(s.x - dir.x, s.y - dir.y) })).sort((a, b) => a.d - b.d);
      const pick = order.find((o) => !w.towerAt(o.i)) ?? order.find((o) => w.placementAction(o.i) === 'upgrade') ?? order.find((o) => w.placementAction(o.i));
      if (pick) w.placeTower(pick.i);
    }
    const spots: [TroopKind, number, number][] = [['infantry', 0, 205], ['guardian', 1, 190], ['archer', 0, 120], ['mage', 1, 115]];
    for (const [kind, lane, dist] of spots) { const p = toward(lane, dist); w.setRally(kind, p.x, p.y); }
    w.startWave();
  }
}

export function playRun(w: World, strategy: Strategy, maxWave = 15, maxSeconds = 4000): World {
  let guard = 0;
  while (w.phase !== 'over' && w.phase !== 'victory' && w.wave <= maxWave && guard < maxSeconds / SIM_DT) {
    if (w.phase === 'battle') { w.step(); w.fx.length = 0; guard++; }
    else playStep(w, strategy);
  }
  return w;
}
