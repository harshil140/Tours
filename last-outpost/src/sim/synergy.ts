import type { Effect, EventName, Tag } from '../core/types';
import { LIMITS } from '../data/balance';
import type { Enemy, Source, Tower, Troop } from './model';
import { bump } from './runStats';
import type { LiveTrigger } from './build';
import type { World } from './world';

export interface EventCtx {
  unit?: Troop | Tower; target?: Enemy; tags: Tag[]; x: number; y: number;
  depth: number; chain: { n: number }; damage?: number;
  frozen?: boolean; burning?: boolean; lightningKill?: boolean;
}

/**
 * The synergy engine: cards subscribe to events; effects raise further events one level
 * deeper. Depth, per-tick budgets, cooldowns and falloff keep cascades finite.
 */
export function emit(w: World, name: EventName, ctx: EventCtx, only?: LiveTrigger) {
  if (ctx.depth >= LIMITS.procDepth) return;
  for (const tr of only ? [only] : w.build.triggers) {
    const d = tr.def;
    if (d.on !== name) continue;
    if (d.who && !ctx.tags.includes(d.who)) continue;
    if (d.cond === 'frozen' && !ctx.frozen) continue;
    if (d.cond === 'burning' && !ctx.burning) continue;
    if (d.cond === 'lightningKill' && !ctx.lightningKill) continue;
    if (d.cooldown && w.time < tr.readyAt) continue;
    if (d.every && ++tr.count % d.every !== 0) continue;
    // Extra copies and deeper links scale the odds.
    const power = 1 + 0.5 * (tr.stacks - 1);
    if (d.chance !== undefined && !w.rng.chance(d.chance * power * Math.pow(LIMITS.procDepthFalloff, ctx.depth))) continue;
    const used = w.procByTrigger.get(tr) ?? 0;
    if (w.procs >= LIMITS.procsPerTick || used >= LIMITS.procsPerTriggerPerTick) continue;
    w.procs++;
    w.procByTrigger.set(tr, used + 1);
    if (d.cooldown) tr.readyAt = w.time + d.cooldown;
    tr.fired++;
    run(w, tr, d.effect, ctx, d.chance === undefined ? power : 1);
  }
}

function run(w: World, tr: LiveTrigger, fx: Effect, ctx: EventCtx, power: number) {
  const src: Source = { key: 'perk', perk: tr.card, tags: ['all'], depth: ctx.depth + 1, chain: ctx.chain };
  // Delayed effects make cascades readable and stop recursion on the call stack.
  const later = (fn: () => void, delay = 0.08) => { w.queue.push({ at: w.time + delay, fn }); };
  switch (fx.type) {
    case 'explode': {
      const { x, y } = ctx;
      const flat = (fx.flat ?? 0) * power * w.plan.hpMul ** 0.5
        + (fx.frac ?? 0) * (ctx.damage ?? 0) * power;
      const fromHp = (fx.hpFrac ?? 0) * (ctx.target?.maxHp ?? 0) * power;
      later(() => {
        ctx.chain.n++;
        w.fx.push({ t: 'explode', x, y, r: fx.radius, type: fx.damage });
        for (const e of w.enemiesNear(x, y, fx.radius)) {
          if (fx.freeze) w.freeze(e, fx.freeze, src);
          if (fx.burn) w.burn(e, fx.burn, src);
          w.damage(e, flat + fromHp, fx.damage, src, false);
        }
      });
      break;
    }
    case 'chain':
      if (ctx.target) w.chainFrom(ctx.target, fx.jumps, (ctx.damage ?? 10) * fx.frac * power, fx.damage, src);
      break;
    case 'bolt': {
      let target = ctx.target;
      if (!target?.alive) {
        const near = w.enemiesNear(ctx.x, ctx.y, ctx.target ? 120 : 2000).filter((e) => e.x > 0 && e.x < WORLD.w && e.y > 0 && e.y < WORLD.h);
        target = near.length ? w.rng.pick(near) : undefined;
      }
      if (!target) return;
      const amount = (fx.flat * w.plan.hpMul ** 0.5 + (fx.frac ?? 0) * (ctx.damage ?? 0)) * power;
      const t = target;
      later(() => { ctx.chain.n++; w.bolt(t, amount, src); }, 0.12);
      break;
    }
    case 'heal': {
      let healed = 0;
      for (const t of w.troops) {
        if (!t.alive || Math.hypot(t.x - ctx.x, t.y - ctx.y) > fx.radius || t.hp >= t.maxHp) continue;
        const h = Math.min(t.maxHp - t.hp, fx.amount * power);
        t.hp += h; healed += h;
        w.fx.push({ t: 'heal', x: t.x, y: t.y });
      }
      if (healed) bump(w.stats.perkHeal, tr.card, healed);
      break;
    }
    case 'healBase':
      w.healBase(w.baseMaxHp * fx.frac * power);
      break;
    case 'buff': {
      const list: (Troop | Tower)[] = [];
      if (fx.who === 'self') { if (ctx.unit) list.push(ctx.unit); }
      else if (fx.who === 'towers') list.push(...w.towers);
      else if (fx.who === 'troopsNear') list.push(...w.troops.filter((t) => Math.hypot(t.x - ctx.x, t.y - ctx.y) < fx.radius!));
      else list.push(...w.towers.filter((t) => Math.hypot(slotX(t) - ctx.x, slotY(t) - ctx.y) < fx.radius!));
      for (const u of list) {
        const b = u.buffs.find((b) => b.key === tr.card);
        if (b) {
          b.stacks = b.until > w.time ? Math.min(fx.maxStacks, b.stacks + 1) : 1;
          b.until = w.time + fx.duration;
        } else u.buffs.push({ key: tr.card, stat: fx.stat, mul: fx.mul * power, stacks: 1, until: w.time + fx.duration });
      }
      break;
    }
    case 'summon':
      w.summon(fx.unit, ctx.x, ctx.y, fx.lifetime * power, tr.card);
      break;
    case 'extraShot': {
      const u = ctx.unit, t = ctx.target;
      if (u && t) later(() => w.extraShot(u, t), 0.12);
      break;
    }
    case 'meteor': {
      let best: Enemy | null = null, score = 0;
      for (const e of w.enemies) {
        if (!e.alive || e.x < 0 || e.x > WORLD.w || e.y < 0 || e.y > WORLD.h) continue;
        const n = w.enemiesNear(e.x, e.y, fx.radius).length + (e.maxHp > 1000 ? 3 : 0);
        if (n > score) { score = n; best = e; }
      }
      if (!best) return;
      const { x, y } = best;
      w.fx.push({ t: 'meteor', x, y, r: fx.radius });
      later(() => {
        w.fx.push({ t: 'explode', x, y, r: fx.radius, type: 'fire' });
        for (const e of w.enemiesNear(x, y, fx.radius)) w.damage(e, fx.flat * power * w.plan.hpMul, 'fire', src, false);
      }, 0.55);
      break;
    }
  }
}

import { SLOTS, WORLD } from '../data/map';
const slotX = (t: Tower) => SLOTS[t.slot].x;
const slotY = (t: Tower) => SLOTS[t.slot].y;
