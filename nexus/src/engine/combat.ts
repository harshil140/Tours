/*
 * Deterministic auto-battle simulation. No DOM access.
 *
 * Loop safety: reactions are queued (never recursive), every reaction chain remembers
 * which items already reacted (an item reacts once per chain), abilities have internal
 * cooldowns, activations have a minimum interval, and each tick has an event budget.
 * Loops that run *through time* (charge → activate → crit → charge) stay possible.
 */
import { ITEM, MAGNET_COPY, val } from '../data/items';
import { Rng } from './rng';
import type { Ability, BattleSetup, BuffStat, Effect, EnemyTrait, ItemDef, PerKind, Placed, SignalKind, Status, Trigger, UnitId } from './types';

export const TICK = 0.05;
export const STORM_AT = 30;
const BUDGET = 400;
const MAX_SUMMONS = 8;

/** Base fight scaling, tuned with tools/balance.ts. */
export const ENEMY_HP = [75, 135, 240, 560, 650, 1000, 1550, 3200, 3600, 5200, 7200, 15000];
export const ENEMY_ATK = [0.8, 1.15, 1.6, 2.1, 2.6, 3.5, 4.6, 5.6, 6.8, 8.4, 10, 11];
export const ARMOR = [2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 9, 10];

export interface Unit { uid: number; type: UnitId; hp: number; maxHp: number; dmg: number; cd: number; timer: number; life: number; owner: number }
export const UNITS: Record<UnitId, { name: string; hp: number; dmg: number; cd: number; life: number; poison?: number; burn?: number }> = {
  skeleton: { name: 'Skeleton', hp: 18, dmg: 5, cd: 1.8, life: 6 },
  serpent: { name: 'Serpent', hp: 16, dmg: 3, cd: 2, life: 8, poison: 1 },
  wraith: { name: 'Wraith', hp: 45, dmg: 15, cd: 1.6, life: 9 },
  imp: { name: 'Imp', hp: 10, dmg: 3, cd: 1.5, life: 5, burn: 1 },
};

export interface RItem {
  uid: number; def: ItemDef; lvl: number; p: Placed;
  outs: RItem[]; adj: RItem[];
  flat: number; inc: number; crit: number; critMult: number; haste: number;
  startInc: number;
  progress: number; last: number; doubled: boolean; stored: number; acts: number;
  count: number[]; fired: number[]; done: boolean[];
}

export interface ItemStat { uid: number; id: string; damage: number; heal: number; shield: number; acts: number; crits: number; status: number; gold: number }
export interface LinkStat { from: number; to: number; fires: number; damage: number; heal: number; charge: number; crit: number; buff: number; repeats: number; gold: number }

export type Fx =
  | { k: 'act'; uid: number }
  | { k: 'num'; who: 'enemy' | 'player' | 'unit'; v: number; type: 'hit' | 'crit' | 'poison' | 'burn' | 'storm' | 'heal' | 'shield' | 'lightning' | 'gold'; uid?: number }
  | { k: 'pulse'; from: number; to: number }
  | { k: 'enemyAtk'; name: string }
  | { k: 'tag'; who: 'enemy' | 'player'; text: string };

interface Ctx {
  origin?: RItem;
  amount: number;
  power: number;
  chain: number[];
  depth: number;
  link?: LinkStat;
  stat?: BuffStat; // set for 'grow' signals
  out?: Produced;
  double: number;
}
interface Produced { hit: number; heal: number; shield: number; status: number; summon: number; crit: boolean }
type Job =
  | { kind: 'react'; item: RItem; ai: number; ctx: Ctx; path?: [number, number][] }
  | { kind: 'repeat'; item: RItem; at: number; chain: number[] };

const produced = (): Produced => ({ hit: 0, heal: 0, shield: 0, status: 0, summon: 0, crit: false });

export class Battle {
  t = 0;
  done = false;
  win = false;
  rng: Rng;
  items: RItem[] = [];
  summons: Unit[] = [];
  player: { hp: number; maxHp: number; shield: number; burn: number; slowT: number };
  enemy: { hp: number; maxHp: number; shield: number; poison: number; burn: number; freezeT: number; slowT: number; timers: number[]; thaw: number };
  gold: number;
  goldEarned = 0;
  souls = 0;
  inflicted = new Set<Status>();
  grown: Record<number, number> = {};
  stats = new Map<number, ItemStat>();
  links = new Map<string, LinkStat>();
  totals = { damage: 0, heal: 0, shield: 0, activations: 0, crits: 0, statusDamage: 0, summonDeaths: 0, dropped: 0 };
  peakDps = 0;
  fx: Fx[] = [];
  log: string[] = [];
  /** Which item abilities have fired ("itemId:index"), for tests and balancing. */
  used = new Set<string>();
  private queue: Job[] = [];
  private later: Extract<Job, { kind: 'repeat' }>[] = [];
  private budget = BUDGET;
  private nextUnit = 1;
  private activations = 0;
  private lowHpFired = false;
  private shares = { poison: new Map<number, number>(), burn: new Map<number, number>() };
  private dmgBuckets: number[] = [];
  private timers = { poison: 0.5, burn: 1, pburn: 1, cleanse: 5, cleave: 4, chill: 6, barrier: 6, regen: 1, entropy: 9, storm: STORM_AT };
  private hops: number;
  private minInterval: number;

  constructor(public s: BattleSetup, private quiet = false) {
    const m = s.mods;
    this.rng = new Rng(s.seed);
    this.hops = 3 + m.hops;
    this.minInterval = Math.max(0.15, 0.35 + m.minInterval);
    this.gold = s.gold;
    const maxHp = Math.round(s.maxHp);
    this.player = { hp: maxHp, maxHp, shield: Math.round((maxHp * m.startShieldPct) / 100), burn: 0, slowT: 0 };
    const hp = Math.round(ENEMY_HP[s.fight - 1] * s.enemy.hpMul * (s.elite ? 1.35 : 1));
    this.enemy = { hp, maxHp: hp, shield: 0, poison: 0, burn: 0, freezeT: 0, slowT: 0, thaw: 0, timers: s.enemy.attacks.map(() => 0) };

    const placed = s.items.filter((i) => i.x >= 0).sort((a, b) => a.y - b.y || a.x - b.x);
    this.items = placed.map((p) => {
      const def = ITEM[p.id];
      return {
        uid: p.uid, def, lvl: p.lvl, p, outs: [], adj: [],
        flat: p.grown ?? 0, inc: def.tags.includes('weapon') ? m.weaponInc : 0, crit: (def.crit ?? 0) + m.crit, critMult: 2 + m.critMult, haste: 0, startInc: 0,
        progress: def.cd * m.startCharge, last: -9, doubled: false, stored: 0, acts: 0,
        count: def.abilities.map(() => 0), fired: def.abilities.map(() => -99), done: def.abilities.map(() => false),
      };
    });
    const by = new Map(this.items.map((i) => [i.uid, i]));
    for (const w of s.wires) {
      const a = by.get(w.from), b = by.get(w.to);
      if (a && b) a.outs.push(b);
    }
    for (const a of this.items) {
      a.outs.sort((x, y) => this.items.indexOf(x) - this.items.indexOf(y));
      a.adj = this.items.filter((b) => b !== a && touching(a, b));
      this.stats.set(a.uid, { uid: a.uid, id: a.def.id, damage: 0, heal: 0, shield: 0, acts: 0, crits: 0, status: 0, gold: 0 });
    }
    this.fire('start', 0, []);
    this.drain();
    for (const i of this.items) i.startInc = i.inc;
    for (let n = 0; n < m.startSkeleton; n++) this.summon('skeleton', undefined, []);
    this.drain();
    this.say(`Battle begins: ${s.enemy.name}${s.elite ? ' (Elite)' : ''}, ${hp} HP.`);
  }

  private say(msg: string) {
    if (this.quiet || this.log.length >= 3000) return;
    this.log.push(`${this.t.toFixed(1).padStart(4)}s  ${msg}`);
  }
  private show(f: Fx) { if (!this.quiet && this.fx.length < 500) this.fx.push(f); }
  private has(t: EnemyTrait) { return this.s.enemy.traits.includes(t); }
  private name(i?: RItem) { return i ? i.def.name : 'Effect'; }

  // ───────────── main loop ─────────────
  step() {
    if (this.done) return;
    const m = this.s.mods;
    this.t = Math.round((this.t + TICK) * 100) / 100;
    this.budget = BUDGET;
    const E = this.enemy, P = this.player;

    this.tickStatuses();
    this.drain();

    const slow = P.slowT > 0 ? 0.5 : 1;
    P.slowT = Math.max(0, P.slowT - TICK);
    for (const it of this.items) {
      if (!it.def.cd || E.hp <= 0) continue;
      it.progress += TICK * (1 + Math.min(it.haste, 300) / 100) * slow;
      if (it.progress >= it.def.cd - 1e-9 && this.t - it.last >= this.minInterval - 1e-9) {
        it.progress = Math.max(0, it.progress - it.def.cd);
        this.activate(it, []);
        if (m.echoFirst && it.acts === 1) this.later.push({ kind: 'repeat', item: it, at: this.t + 0.2, chain: [] });
        this.drain();
      }
    }
    if (this.later.length) {
      const due = this.later.filter((j) => j.at <= this.t + 1e-9);
      this.later = this.later.filter((j) => j.at > this.t + 1e-9);
      for (const j of due) { if (E.hp > 0 && this.budget > 0) this.activate(j.item, j.chain); this.drain(); }
    }

    for (const u of [...this.summons]) {
      if (!this.summons.includes(u) || E.hp <= 0) continue;
      u.timer += TICK;
      u.life -= TICK;
      if (u.timer >= u.cd) { u.timer -= u.cd; this.summonAttack(u); }
      if (u.life <= 0) this.killSummon(u);
      this.drain();
    }

    E.thaw = Math.max(0, E.thaw - TICK / 6);
    if (E.freezeT > 0) E.freezeT = Math.max(0, E.freezeT - TICK);
    else if (E.hp > 0) {
      const rate = (E.slowT > 0 ? 0.5 : 1) * (this.has('haste') ? 1 + this.t * 0.018 : 1);
      this.s.enemy.attacks.forEach((a, i) => {
        E.timers[i] += TICK * rate;
        if (E.timers[i] >= a.cd && P.hp > 0) { E.timers[i] -= a.cd; this.enemyAttack(a.name, a.dmg); this.drain(); }
      });
    }
    E.slowT = Math.max(0, E.slowT - TICK);
    this.tickTraits();
    this.drain();

    if (this.t >= this.timers.storm) {
      const n = Math.floor(this.t - STORM_AT) + 1;
      if (n === 1) this.say('The Aether Storm closes in — both sides take rising damage.');
      this.timers.storm += 1;
      this.hurtEnemy(E.maxHp * 0.012 * n, undefined, 'storm', false);
      if (E.hp > 0) this.hurtPlayer(P.maxHp * 0.014 * n, 'storm', 0);
      this.drain();
    }

    const now = this.dmgBuckets.length;
    const bucket = Math.floor(this.t * 2);
    for (let i = now; i <= bucket; i++) this.dmgBuckets[i] = this.dmgBuckets[i] ?? 0;
    this.peakDps = Math.max(this.peakDps, (this.dmgBuckets[bucket] ?? 0) + (this.dmgBuckets[bucket - 1] ?? 0));

    if (E.hp <= 0) this.finish(true);
    else if (P.hp <= 0) this.finish(false);
    else if (this.t >= 75) this.finish(false);
  }

  run() { while (!this.done) this.step(); return this; }

  private finish(win: boolean) {
    this.done = true;
    this.win = win;
    this.say(win ? 'Victory!' : 'Defeat.');
  }

  private tickStatuses() {
    const E = this.enemy, P = this.player, T = this.timers;
    if (this.t >= T.poison) {
      T.poison += 0.5;
      if (E.poison >= 0.5 && E.hp > 0) {
        this.hurtEnemy((E.poison / 2) * (1 + this.s.mods.poisonInc / 100), undefined, 'poison', false);
        this.fire('poisonTick', E.poison, []);
      }
    }
    if (this.t >= T.burn) {
      T.burn += 1;
      if (E.burn >= 0.5 && E.hp > 0) {
        this.hurtEnemy(E.burn * 1.5 * (1 + this.s.mods.burnInc / 100), undefined, 'burn', false);
        E.burn = E.burn < 1.5 ? 0 : E.burn * 0.75;
      }
    }
    if (this.t >= T.pburn) {
      T.pburn += 1;
      if (P.burn >= 0.5) {
        this.hurtPlayer(P.burn, 'burn', 0);
        P.burn = P.burn < 1.5 ? 0 : P.burn * 0.75;
      }
    }
  }

  private tickTraits() {
    const E = this.enemy, T = this.timers;
    if (E.hp <= 0) return;
    if (this.has('cleanse') && this.t >= T.cleanse) {
      T.cleanse += 5;
      if (E.poison + E.burn > 0) { E.poison *= 0.6; E.burn *= 0.6; this.tag('enemy', 'Cleanse'); }
    }
    if (this.has('cleave') && this.t >= T.cleave) {
      T.cleave += 4;
      if (this.summons.length) {
        this.tag('enemy', 'Cleave');
        const d = 8 * ENEMY_ATK[this.s.fight - 1];
        for (const u of [...this.summons]) { u.hp -= d; if (u.hp <= 0) this.killSummon(u); }
      }
    }
    if (this.has('chill') && this.t >= T.chill) { T.chill += 6; this.player.slowT = 2; this.tag('player', 'Chilled'); }
    if (this.has('barrier') && this.t >= T.barrier) {
      T.barrier += 6;
      E.shield += E.maxHp * 0.07;
      this.tag('enemy', 'Barrier');
    }
    if (this.has('regen') && this.t >= T.regen) { T.regen += 1; E.hp = Math.min(E.maxHp, E.hp + E.maxHp * 0.02); }
    if (this.has('entropy') && this.t >= T.entropy) {
      T.entropy += 9;
      E.poison = 0; E.burn = 0; E.freezeT = 0; E.slowT = 0;
      this.shares.poison.clear(); this.shares.burn.clear();
      for (const it of this.items) if (it.inc > it.startInc) it.inc = it.startInc + (it.inc - it.startInc) / 2;
      this.tag('enemy', 'Entropy');
    }
  }
  private tag(who: 'enemy' | 'player', text: string) { this.show({ k: 'tag', who, text }); this.say(`${who === 'enemy' ? this.s.enemy.name : 'You'}: ${text}`); }

  // ───────────── activation & reactions ─────────────
  private activate(it: RItem, chain: number[]) {
    const out = produced();
    it.last = this.t;
    it.acts++;
    this.budget--;
    this.totals.activations++;
    this.stats.get(it.uid)!.acts++;
    this.show({ k: 'act', uid: it.uid });
    const double = it.doubled ? 2 : 1;
    it.doubled = false;
    const ctx: Ctx = { origin: it, amount: 0, power: 1, chain: [...chain], depth: 0, out, double };
    it.def.abilities.forEach((a, ai) => {
      if (a.on === 'use' && this.ready(it, a, ai)) this.effects(it, a, ctx);
    });
    this.fire('activation', 0, [...chain]);
    this.emit(it, 'use', 0, chain, 0);
    this.emitProduced(it, out, chain, 0);
    if (!chain.length && this.s.mods.chargeEvery && ++this.activations % this.s.mods.chargeEvery === 0) {
      for (const o of this.items) if (o.def.cd) this.addCharge(o, 0.6);
      this.say('Borrowed Time charges every item.');
    }
  }

  private emitProduced(it: RItem, o: Produced, chain: number[], depth: number) {
    if (o.hit > 0) this.emit(it, 'hit', o.hit, chain, depth);
    if (o.crit) this.emit(it, 'crit', o.hit || o.heal || o.shield, chain, depth);
    if (o.heal > 0) this.emit(it, 'heal', o.heal, chain, depth);
    if (o.shield > 0) this.emit(it, 'shield', o.shield, chain, depth);
    if (o.status > 0) this.emit(it, 'status', o.status, chain, depth);
    if (o.summon > 0) this.emit(it, 'summon', o.summon, chain, depth);
  }

  /** Send a signal down the wires from `origin` (breadth first, each item once). */
  private emit(origin: RItem, kind: SignalKind, amount: number, chain: number[], depth: number, stat?: BuffStat) {
    if (!origin.outs.length) return;
    const trigger = `link:${kind}` as Trigger;
    const seen = new Set<number>([origin.uid]);
    let frontier: { from: RItem; node: RItem; power: number; path: [number, number][] }[] =
      origin.outs.map((node) => ({ from: origin, node, power: 1, path: [[origin.uid, node.uid]] }));
    for (let hop = 0; hop < this.hops && frontier.length; hop++) {
      const next: typeof frontier = [];
      for (const f of frontier) {
        const n = f.node;
        if (seen.has(n.uid)) continue;
        seen.add(n.uid);
        if (!chain.includes(n.uid)) {
          n.def.abilities.forEach((a, ai) => {
            if (a.on !== trigger) return;
            const key = `${f.from.uid}>${n.uid}`;
            let link = this.links.get(key);
            if (!link) this.links.set(key, (link = { from: f.from.uid, to: n.uid, fires: 0, damage: 0, heal: 0, charge: 0, crit: 0, buff: 0, repeats: 0, gold: 0 }));
            this.queue.push({ kind: 'react', item: n, ai, path: f.path, ctx: { origin, amount, power: f.power, chain: [...chain], depth: depth + 1, link, stat, double: 1 } });
          });
        }
        const boost = (n.def.relay ? val(n.def.relay, n.lvl) : 1) * (this.s.mods.hops ? 1.25 : 1);
        for (const o of n.outs) next.push({ from: n, node: o, power: f.power * boost, path: [...f.path, [n.uid, o.uid]] });
      }
      frontier = next;
    }
  }

  /** Global trigger: every item with a matching ability reacts (once per chain). */
  private fire(on: Trigger, amount: number, chain: number[], depth = 0) {
    for (const it of this.items) {
      if (chain.includes(it.uid)) continue;
      const abs = it.def.abilities;
      for (let ai = 0; ai < abs.length; ai++) {
        if (abs[ai].on === on) this.queue.push({ kind: 'react', item: it, ai, ctx: { amount, power: 1, chain, depth: depth + 1, double: 1 } });
      }
    }
  }

  private ready(it: RItem, a: Ability, ai: number): boolean {
    if (a.min && it.lvl < a.min) return false;
    if (a.once && it.done[ai]) return false;
    if (a.icd && this.t - it.fired[ai] < a.icd - 1e-9) return false;
    if (a.every) {
      if (++it.count[ai] < val(a.every, it.lvl)) return false;
      it.count[ai] = 0;
    }
    if (a.chance && this.rng.next() * 100 >= val(a.chance, it.lvl)) return false;
    this.used.add(`${it.def.id}:${ai}`);
    it.done[ai] = true;
    it.fired[ai] = this.t;
    return true;
  }

  private drain() {
    for (let i = 0; i < this.queue.length; i++) {
      const j = this.queue[i] as Extract<Job, { kind: 'react' }>;
      if (this.budget <= 0) { this.totals.dropped += this.queue.length - i; break; }
      const a = j.item.def.abilities[j.ai];
      if (!this.ready(j.item, a, j.ai)) continue;
      this.budget--;
      const out = produced();
      const ctx: Ctx = { ...j.ctx, out, chain: j.ctx.chain.concat(j.item.uid) };
      if (ctx.link) {
        ctx.link.fires++;
        for (const [from, to] of j.path!) this.show({ k: 'pulse', from, to });
      }
      this.effects(j.item, a, ctx);
      if (ctx.depth <= 2) this.emitProduced(j.item, out, ctx.chain, ctx.depth);
    }
    this.queue.length = 0;
  }

  private targets(it: RItem, e: Effect, ctx: Ctx): RItem[] {
    switch (e.t ?? 'self') {
      case 'self': return [it];
      case 'origin': return ctx.origin ? [ctx.origin] : [];
      case 'adjacent': return it.adj;
      case 'all': return this.items;
      case 'weapons': return this.items.filter((i) => i.def.tags.includes('weapon'));
      case 'out': {
        const outs = e.k === 'charge' || e.k === 'repeat' ? it.outs.filter((o) => o.def.cd > 0) : it.outs;
        if (outs.length) return outs;
        return ctx.origin ? [ctx.origin] : [];
      }
    }
  }

  private perValue(of: PerKind, ctx: Ctx): number {
    const E = this.enemy, P = this.player;
    switch (of) {
      case 'amount': return ctx.amount;
      case 'gold': return this.gold;
      case 'uniqueStatus': return this.inflicted.size;
      case 'souls': return this.souls;
      case 'summons': return this.summons.length;
      case 'shield': return P.shield;
      case 'poison': return E.poison;
      case 'burn': return E.burn;
      case 'maxHp': return P.maxHp;
      case 'missingHpPct': return Math.max(0, (1 - P.hp / P.maxHp) * 100);
    }
  }

  private critFactor(it: RItem): number {
    const c = it.crit;
    const tiers = Math.floor(c / 100) + (this.rng.next() * 100 < c % 100 ? 1 : 0);
    if (!tiers) return 1;
    let bonus = tiers * (it.critMult - 1);
    if (this.has('critResist')) bonus *= 0.6;
    return 1 + bonus;
  }

  private effects(it: RItem, a: Ability, ctx: Ctx) {
    const m = this.s.mods;
    const st = this.stats.get(it.uid)!;
    const lk = ctx.link;
    for (const e of a.do) {
      let v = val(e.v, it.lvl);
      if (e.per) v += val(e.per.k, it.lvl) * this.perValue(e.per.of, ctx);
      const scaled = () => v * (1 + it.inc / 100) * ctx.power * ctx.double;
      // Direct "value" effects can critically strike.
      const crit = (x: number) => {
        const f = it.crit > 0 ? this.critFactor(it) : 1;
        if (f > 1) {
          st.crits++; this.totals.crits++;
          if (ctx.out) ctx.out.crit = true;
        }
        return { x: x * f, crit: f > 1 };
      };
      switch (e.k) {
        case 'damage':
        case 'lightning': {
          if (this.enemy.hp <= 0) break;
          const c = crit((v + it.flat) * (1 + it.inc / 100) * ctx.power * ctx.double);
          if (c.x <= 0) break;
          const dealt = this.hurtEnemy(c.x, it, e.k === 'lightning' ? 'lightning' : 'hit', c.crit);
          if (ctx.out) ctx.out.hit += dealt;
          if (lk) lk.damage += dealt;
          this.say(`${this.name(it)} ${c.crit ? 'CRITS' : e.k === 'lightning' ? 'zaps' : 'hits'} for ${Math.round(dealt)}.`);
          if (e.k === 'lightning') this.fire('lightning', dealt, ctx.chain, ctx.depth);
          this.fire('hit', dealt, ctx.chain, ctx.depth);
          if (m.lifesteal && dealt > 0) this.heal(dealt * m.lifesteal / 100, it, ctx);
          break;
        }
        case 'heal': {
          const c = crit(scaled() * (1 + m.healInc / 100));
          const got = this.heal(c.x, it, ctx);
          if (lk) lk.heal += got;
          break;
        }
        case 'shield': {
          const c = crit(scaled() * (1 + m.shieldInc / 100));
          if (c.x > 0) { this.addShield(c.x, it, ctx); if (ctx.out) ctx.out.shield += c.x; }
          break;
        }
        case 'status': {
          if (this.enemy.hp <= 0) break;
          const timed = e.st === 'freeze' || e.st === 'slow';
          let x = v * ctx.power * ctx.double;
          if (!timed) x = crit(x * (1 + it.inc / 100) * (1 + m.statusInc / 100)).x;
          else x *= 1 + (e.st === 'freeze' ? m.freezeInc : m.statusInc) / 100;
          this.inflict(e.st!, x, it, ctx);
          break;
        }
        case 'charge': {
          const secs = v * ctx.power;
          for (const t of this.targets(it, e, ctx)) {
            if (!t.def.cd) continue;
            this.addCharge(t, secs);
            if (lk) lk.charge += secs;
          }
          break;
        }
        case 'buff': {
          const copy = ctx.stat !== undefined;
          const stat = copy ? ctx.stat! : e.stat!;
          const x = copy ? ctx.amount * MAGNET_COPY[it.lvl - 1] * ctx.power + v : v * ctx.power;
          if (x <= 0) break;
          for (const t of this.targets(it, e, ctx)) {
            t[stat] += x;
            if (lk) { if (stat === 'crit') lk.crit += x; else if (stat !== 'critMult') lk.buff += x; }
            // Growth gained mid-battle can be copied by a Lodestone.
            if (!copy && this.t > 0 && (stat === 'inc' || stat === 'flat' || stat === 'crit')) this.emit(t, 'grow', x, ctx.chain.concat(it.uid === t.uid ? [] : [it.uid]), ctx.depth, stat);
          }
          break;
        }
        case 'gold': {
          const x = Math.round(v * ctx.double);
          this.gold += x; this.goldEarned += x; st.gold += x;
          if (lk) lk.gold += x;
          this.show({ k: 'num', who: 'player', v: x, type: 'gold', uid: it.uid });
          this.fire('gold', x, ctx.chain, ctx.depth);
          break;
        }
        case 'summon': {
          const n = Math.floor(v + 1e-9) * ctx.double;
          for (let i = 0; i < Math.min(n, MAX_SUMMONS); i++) this.summon(e.unit!, it, ctx.chain);
          if (ctx.out) ctx.out.summon += n;
          break;
        }
        case 'soul':
          this.souls += v;
          this.fire('soul', v, ctx.chain.filter((u) => u !== it.uid), ctx.depth);
          break;
        case 'maxHp': {
          const x = v * ctx.power;
          this.player.maxHp += x;
          this.player.hp += x;
          break;
        }
        case 'repeat':
          for (const t of this.targets(it, e, ctx)) {
            if (!t.def.cd || ctx.chain.length > 4) continue;
            this.later.push({ kind: 'repeat', item: t, at: this.t + 0.15 + 0.1 * this.later.length, chain: ctx.chain.includes(it.uid) ? ctx.chain : ctx.chain.concat(it.uid) });
            if (lk) lk.repeats++;
          }
          break;
        case 'double':
          for (const t of this.targets(it, e, ctx)) { t.doubled = true; if (lk) lk.repeats++; }
          break;
        case 'sacrifice': {
          if (!this.summons.length) return;
          this.say(`${this.name(it)} sacrifices a ${UNITS[this.summons[0].type].name}.`);
          this.killSummon(this.summons[0]);
          break;
        }
        case 'permanent':
          this.grown[it.uid] = (this.grown[it.uid] ?? 0) + v;
          break;
        case 'store':
          it.stored += v * ctx.power;
          if (lk) lk.charge += v * ctx.power;
          this.discharge(it, ctx);
          break;
        case 'cleanseSelf':
          this.player.burn = Math.max(0, this.player.burn - v);
          break;
      }
    }
  }

  private discharge(bat: RItem, ctx: Ctx) {
    if (bat.stored < 2.5) return;
    const ready = bat.outs.filter((o) => o.def.cd > 0);
    const targets = ready.length ? ready : ctx.origin?.def.cd ? [ctx.origin] : [];
    if (!targets.length) { bat.stored = 2.5; return; }
    for (const t of targets) this.addCharge(t, bat.stored);
    this.say(`${bat.def.name} discharges ${bat.stored.toFixed(1)}s.`);
    bat.stored = 0;
    for (const t of targets) this.show({ k: 'pulse', from: bat.uid, to: t.uid });
  }

  private addCharge(t: RItem, secs: number) {
    t.progress += secs;
    const cap = t.def.cd * 2;
    if (t.progress > cap) {
      const waste = t.progress - cap;
      t.progress = cap;
      for (const b of this.items) if (b.def.id === 'battery') b.stored = Math.min(8, b.stored + waste * 0.5);
    }
  }

  // ───────────── damage, healing, statuses ─────────────
  private hurtEnemy(x: number, src: RItem | undefined, type: 'hit' | 'lightning' | 'poison' | 'burn' | 'storm', crit: boolean, unitOwner?: number): number {
    const E = this.enemy;
    if (E.hp <= 0) return 0;
    if (this.has('armor') && (type === 'hit' || type === 'lightning')) x = Math.max(1, x - ARMOR[this.s.fight - 1]);
    let toHp = x;
    if (E.shield > 0 && type !== 'poison') {
      const eff = type === 'burn' ? 0.5 : 1;
      const absorbed = Math.min(E.shield, x * eff);
      E.shield -= absorbed;
      toHp = x - absorbed / eff;
    }
    E.hp = Math.max(0, E.hp - toHp);
    if (type !== 'storm') {
      this.totals.damage += x;
      const b = Math.floor(this.t * 2);
      this.dmgBuckets[b] = (this.dmgBuckets[b] ?? 0) + x;
    }
    if (type === 'poison' || type === 'burn') {
      this.totals.statusDamage += x;
      const sh = this.shares[type];
      let sum = 0;
      for (const n of sh.values()) sum += n;
      if (sum > 0) for (const [uid, n] of sh) { const s = this.stats.get(uid); if (s) { s.status += (x * n) / sum; s.damage += (x * n) / sum; } }
    } else {
      const uid = src?.uid ?? unitOwner;
      const s = uid !== undefined ? this.stats.get(uid) : undefined;
      if (s) s.damage += x;
    }
    this.show({ k: 'num', who: 'enemy', v: x, type: crit ? 'crit' : type, uid: src?.uid });
    return x;
  }

  private hurtPlayer(x: number, type: 'hit' | 'burn' | 'storm', pierce: number): number {
    const P = this.player;
    let through = x * pierce;
    let rest = x - through;
    if (P.shield > 0) {
      const absorbed = Math.min(P.shield, rest);
      P.shield -= absorbed;
      rest -= absorbed;
    }
    through += rest;
    P.hp = Math.max(0, P.hp - through);
    this.show({ k: 'num', who: 'player', v: x, type });
    if (!this.lowHpFired && P.hp > 0 && P.hp < P.maxHp * 0.5) {
      this.lowHpFired = true;
      this.fire('lowHp', 0, []);
    }
    return through;
  }

  private heal(x: number, src: RItem | undefined, ctx: Ctx): number {
    if (x <= 0) return 0;
    const P = this.player;
    if (this.has('antiHeal')) x *= 0.5;
    const got = Math.min(x, Math.max(0, P.maxHp - P.hp));
    const over = x - got;
    P.hp += got;
    if (got >= 0.5) {
      this.totals.heal += got;
      if (src) this.stats.get(src.uid)!.heal += got;
      if (ctx.out) ctx.out.heal += got;
      this.show({ k: 'num', who: 'player', v: got, type: 'heal' });
      this.say(`${this.name(src)} heals ${Math.round(got)}.`);
      this.fire('heal', got, ctx.chain, ctx.depth);
    }
    if (over >= 0.5) {
      if (this.s.mods.overhealShield) this.addShield((over * this.s.mods.overhealShield) / 100, src, ctx);
      this.fire('overheal', over, ctx.chain, ctx.depth);
    }
    return got;
  }

  private addShield(x: number, src: RItem | undefined, ctx: Ctx) {
    this.player.shield += x;
    this.totals.shield += x;
    if (src) this.stats.get(src.uid)!.shield += x;
    this.show({ k: 'num', who: 'player', v: x, type: 'shield' });
    this.fire('shield', x, ctx.chain, ctx.depth);
  }

  private inflict(st: Status, x: number, it: RItem, ctx: Ctx) {
    const E = this.enemy;
    if (x <= 0) return;
    if (st === 'freeze') {
      // Repeated freezes weaken so the enemy can never be locked forever.
      x *= Math.pow(0.7, E.thaw);
      if (x < 0.15) return;
      E.thaw += 1;
      E.freezeT = Math.min(3, E.freezeT + x);
      this.tag('enemy', 'Frozen');
    } else if (st === 'slow') E.slowT = Math.min(8, E.slowT + x);
    else {
      E[st] += x;
      this.shares[st].set(it.uid, (this.shares[st].get(it.uid) ?? 0) + x);
    }
    if (ctx.out) ctx.out.status += x;
    const isNew = !this.inflicted.has(st);
    this.inflicted.add(st);
    this.fire('statusApplied', x, ctx.chain, ctx.depth);
    if (isNew) this.fire('newStatus', x, ctx.chain, ctx.depth);
    if (st === 'burn') this.fire('burnApplied', x, ctx.chain, ctx.depth);
    if (st === 'freeze') this.fire('freeze', x, ctx.chain, ctx.depth);
  }

  // ───────────── summons & enemy ─────────────
  private summon(type: UnitId, owner: RItem | undefined, chain: number[]) {
    const d = UNITS[type];
    const scale = (1 + (this.s.fight - 1) * 0.22) * (1 + this.s.mods.summonInc / 100) * (1 + (owner?.inc ?? 0) / 100) * (owner ? 1 + (owner.lvl - 1) * 0.4 : 1);
    if (this.summons.length >= MAX_SUMMONS) this.killSummon(this.summons[0]);
    this.summons.push({ uid: this.nextUnit++, type, hp: d.hp * scale, maxHp: d.hp * scale, dmg: d.dmg * scale, cd: d.cd, timer: 0, life: d.life, owner: owner?.uid ?? -1 });
    this.say(`${d.name} summoned.`);
    this.fire('summon', 1, chain);
  }

  private killSummon(u: Unit) {
    const i = this.summons.indexOf(u);
    if (i < 0) return;
    this.summons.splice(i, 1);
    this.totals.summonDeaths++;
    this.fire('summonDeath', 1, []);
    if (this.s.mods.reraise && this.rng.next() * 100 < this.s.mods.reraise && u.type !== 'skeleton') this.summon('skeleton', undefined, []);
    else if (this.s.mods.reraise && u.type === 'skeleton' && this.rng.next() * 100 < this.s.mods.reraise / 2) this.summon('skeleton', undefined, []);
  }

  private summonAttack(u: Unit) {
    const d = UNITS[u.type];
    const owner = this.items.find((i) => i.uid === u.owner);
    const dealt = this.hurtEnemy(u.dmg, undefined, 'hit', false, u.owner);
    this.fire('hit', dealt, []);
    if (d.poison && owner) this.inflict('poison', d.poison * (1 + this.s.mods.statusInc / 100), owner, { amount: 0, power: 1, chain: [], depth: 1, double: 1 });
    if (d.burn && owner) this.inflict('burn', d.burn * (1 + this.s.mods.statusInc / 100), owner, { amount: 0, power: 1, chain: [], depth: 1, double: 1 });
  }

  private enemyAttack(name: string, base: number) {
    let d = base * this.s.enemy.atkMul * ENEMY_ATK[this.s.fight - 1] * (this.s.elite ? 1.2 : 1);
    if (this.has('ambush') && this.t <= 7) d *= 1.8;
    if (this.has('grow')) d *= 1 + 0.08 * Math.floor(this.t / 3);
    this.show({ k: 'enemyAtk', name });
    if (this.summons.length && this.rng.next() < 0.35) {
      const u = this.summons[0];
      u.hp -= d;
      this.say(`${this.s.enemy.name} strikes your ${UNITS[u.type].name}.`);
      if (u.hp <= 0) this.killSummon(u);
      return;
    }
    const through = this.hurtPlayer(d, 'hit', this.has('pierce') ? 0.5 : 0);
    this.say(`${this.s.enemy.name} uses ${name} for ${Math.round(d)}.`);
    if (this.has('burner')) this.player.burn += 0.25 * d;
    if (this.has('leech') && through > 0) this.enemy.hp = Math.min(this.enemy.maxHp, this.enemy.hp + through * 0.5);
  }
}

const touching = (a: RItem, b: RItem): boolean => {
  const ax2 = a.p.x + a.def.w, ay2 = a.p.y + a.def.h, bx2 = b.p.x + b.def.w, by2 = b.p.y + b.def.h;
  const xo = a.p.x < bx2 && b.p.x < ax2, yo = a.p.y < by2 && b.p.y < ay2;
  return (xo && (ay2 === b.p.y || by2 === a.p.y)) || (yo && (ax2 === b.p.x || bx2 === a.p.x));
};
