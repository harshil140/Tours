import { HUT, WORLD } from '../data/map';
import type { Enemy } from './model';
import type { World } from './world';

const slam = (w: World, e: Enemy, r: number, dmg: number) =>
  w.telegraphs.push({ x: e.x, y: e.y, r, t: 0, dur: 1.3, damage: dmg * w.plan.dmgMul, kind: 'slam' });

function volley(w: World, count: number, dmg: number) {
  const alive = w.troops.filter((t) => t.alive);
  for (let i = 0; i < count; i++) {
    const t = alive.length && w.rng.chance(0.75) ? w.rng.pick(alive) : HUT;
    w.telegraphs.push({ x: t.x + w.rng.range(-20, 20), y: t.y + w.rng.range(-14, 14), r: 62, t: -i * 0.18, dur: 1.4, damage: dmg * w.plan.dmgMul, kind: 'volley' });
  }
}

function call(w: World, e: Enemy, kind: 'swarm' | 'runner' | 'undead', n: number) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    w.spawnEnemy(kind, e.lane, w.plan.hpMul, { x: e.x + Math.cos(a) * 55, y: e.y + Math.sin(a) * 38 });
    w.fx.push({ t: 'summon', x: e.x + Math.cos(a) * 55, y: e.y + Math.sin(a) * 38 });
  }
}

/** Readable, telegraphed boss patterns. */
export function updateBoss(w: World, e: Enemy, dt: number) {
  if (e.x < 20 || e.x > WORLD.w - 20 || e.y < 20 || e.y > WORLD.h - 20) return;
  e.abilityCd[0] -= dt;
  e.abilityCd[1] -= dt;
  if (e.kind === 'gravewarden') {
    if (e.abilityCd[0] <= 0) { slam(w, e, 115, 75); e.abilityCd[0] = 7; }
  } else if (e.kind === 'matriarch') {
    if (e.abilityCd[0] <= 0) { call(w, e, 'swarm', 5); e.abilityCd[0] = 10; }
    if (e.abilityCd[1] <= 0) { volley(w, 2, 40); e.abilityCd[1] = 7; }
  } else {
    if (e.abilityCd[0] <= 0) { slam(w, e, 145, 110); e.abilityCd[0] = 7.5; }
    if (e.abilityCd[1] <= 0) {
      if (e.enraged) volley(w, 4, 80); else call(w, e, 'runner', 6);
      e.abilityCd[1] = e.enraged ? 6 : 11;
    }
    if (!e.enraged && e.hp < e.maxHp * 0.4) {
      e.enraged = true;
      e.speed *= 1.4;
      call(w, e, 'undead', 8);
      w.fx.push({ t: 'enrage', x: e.x, y: e.y });
    }
  }
}
