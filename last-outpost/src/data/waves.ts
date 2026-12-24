import type { Rng } from '../core/rng';
import type { EnemyKind, Lane } from '../core/types';
import { ENEMIES, BOSS_BY_WAVE } from './enemies';
import { CAMPAIGN_WAVES } from './balance';

const BUDGET = [9, 14, 20, 27, 22, 34, 39, 48, 58, 42, 68, 76, 85, 94, 70];

export interface Spawn { time: number; kind: EnemyKind; lane: Lane }
export interface WavePlan {
  wave: number;
  lanes: { lane: Lane; kinds: EnemyKind[]; count: number }[];
  spawns: Spawn[];
  hpMul: number; dmgMul: number; speedMul: number;
  boss?: EnemyKind;
}

const THEMES: EnemyKind[][] = [
  ['undead'], ['runner', 'undead'], ['swarm', 'undead'], ['brute', 'undead'],
  ['spitter', 'undead'], ['armoured', 'brute'], ['swarm', 'runner'], ['armoured', 'spitter'],
];

export function waveScale(wave: number) {
  const over = Math.max(0, wave - CAMPAIGN_WAVES);
  return {
    budget: wave <= CAMPAIGN_WAVES ? BUDGET[wave - 1] : BUDGET[13] * Math.pow(1.13, over),
    hpMul: (1 + 0.06 * (wave - 1)) * Math.pow(1.14, over),
    dmgMul: (1 + 0.045 * (wave - 1)) * Math.pow(1.08, over),
    speedMul: Math.min(1.45, 1 + 0.012 * (wave - 1)),
  };
}

export function generateWave(wave: number, rng: Rng): WavePlan {
  const scale = waveScale(wave);
  const laneCount = wave <= 2 ? 1 : wave <= 5 ? 2 : wave <= 9 ? 3 : 3 + (rng.chance(0.5) ? 1 : 0);
  const lanes = rng.shuffle<Lane>(['north', 'east', 'south', 'west']).slice(0, laneCount);
  if (wave === 1) lanes[0] = 'north';

  let boss = BOSS_BY_WAVE[wave];
  if (wave > CAMPAIGN_WAVES && wave % 5 === 0) boss = rng.pick(['gravewarden', 'matriarch', 'hollowking'] as const);

  const unlocked = (k: EnemyKind) => ENEMIES[k].unlock <= wave;
  const themes = THEMES.filter((t) => unlocked(t[0]));
  const perLane = scale.budget / laneCount;
  const duration = Math.min(34, 8 + wave * 1.8);
  const spawns: Spawn[] = [];
  const summary: WavePlan['lanes'] = [];

  for (const lane of lanes) {
    // Newest enemy types appear more often on the wave that introduces them.
    const theme = rng.weighted(themes, (t) => (ENEMIES[t[0]].unlock === wave ? 4 : 1));
    let budget = perLane;
    const kinds: EnemyKind[] = [];
    while (budget > 0.2) {
      const kind = rng.chance(0.65) || !unlocked(theme[theme.length - 1]) ? theme[0] : theme[theme.length - 1];
      budget -= ENEMIES[kind].cost;
      kinds.push(kind);
    }
    // Arrive in clusters so splash and chain effects have something to bite.
    const packSize = theme[0] === 'swarm' ? 7 : theme[0] === 'brute' ? 2 : 4;
    const packs = Math.ceil(kinds.length / packSize);
    kinds.forEach((kind, i) => {
      const pack = Math.floor(i / packSize);
      spawns.push({ kind, lane, time: 0.5 + (pack / Math.max(1, packs)) * duration + (i % packSize) * 0.28 + rng.next() * 0.2 });
    });
    const unique = [...new Set(kinds)];
    summary.push({ lane, kinds: unique, count: kinds.length });
  }
  if (boss) {
    const lane = lanes[0];
    spawns.push({ kind: boss, lane, time: duration * 0.45 });
    summary[0].kinds = [boss, ...summary[0].kinds];
  }
  spawns.sort((a, b) => a.time - b.time);
  return { wave, lanes: summary, spawns, hpMul: scale.hpMul, dmgMul: scale.dmgMul, speedMul: scale.speedMul, boss };
}
