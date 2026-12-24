import { Rng } from '../core/rng';
import type { CountSource, DamageType, EnemyKind, Lane, Stats, Tag, TowerKind, TroopKind } from '../core/types';
import { BASE, CAMPAIGN_WAVES, COMBAT, LIMITS, SIM_DT, START } from '../data/balance';
import { CARD_BY_ID } from '../data/cards';
import { ENEMIES } from '../data/enemies';
import { DEFAULT_RALLY, HUT, SLOTS, SPAWNS, WORLD } from '../data/map';
import { TOWERS, TOWER_LEVEL, TROOPS } from '../data/units';
import { generateWave, type WavePlan } from '../data/waves';
import { Build } from './build';
import { flowDir, blocked } from './flow';
import type { Enemy, Fx, Projectile, Source, Telegraph, Tower, Troop } from './model';
import { bump, emptyStats, type RunStats } from './runStats';
import { rollOffer, type OfferContext } from './rewards';
import { emit } from './synergy';
import { updateBoss } from './bosses';

export type Phase = 'prep' | 'battle' | 'reward' | 'victory' | 'over';
export interface RosterEntry { id: number; kind: TroopKind; champion: boolean }
export type Rally = Record<TroopKind, { x: number; y: number }>;

export interface SaveData {
  v: 2; seed: number; rng: number; wave: number; phase: Phase; endless: boolean;
  owned: Record<string, number>; roster: RosterEntry[]; rally: Rally;
  towers: { slot: number; kind: TowerKind; level: number }[];
  baseHp: number; rerolls: number; offer: string[]; pendingTower: TowerKind | null;
  stats: RunStats; plan: WavePlan; nextId: number; time: number;
}

export class World {
  seed: number; rng: Rng; wave = 1; phase: Phase = 'prep'; endless = false;
  build = new Build();
  roster: RosterEntry[] = [];
  rally: Rally = structuredClone(DEFAULT_RALLY);
  towers: Tower[] = [];
  troops: Troop[] = [];
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  telegraphs: Telegraph[] = [];
  fallen: { entry: RosterEntry; at: number }[] = [];
  queue: { at: number; fn: () => void }[] = [];
  fx: Fx[] = [];
  stats: RunStats = emptyStats();
  plan!: WavePlan;
  baseHp = BASE.maxHp;
  baseCd = 0;
  rerolls = START.rerolls;
  offer: string[] = [];
  pendingTower: TowerKind | null = null;
  time = 0; waveTime = 0; spawnIndex = 0; nextId = 1;
  procs = 0; procByTrigger = new Map<object, number>();
  private reinforceAt = 0;
  private statCache = new Map<string, { stats: Stats; shares: [string, number][] }>();
  private unitCache = new Map<number, { stats: Stats; shares: [string, number][] }>();
  byId = new Map<number, Enemy | Troop>();
  private grid = new Map<number, Enemy[]>();

  constructor(seed: number) {
    this.seed = seed >>> 0;
    this.rng = new Rng(this.seed);
    for (const kind of Object.keys(START.troops) as TroopKind[])
      for (let i = 0; i < START.troops[kind]; i++) this.addRoster(kind);
    this.towers.push(this.makeTower(7, START.tower, 1));
    this.plan = generateWave(1, this.rng);
    this.deploy();
  }

  // ------------------------------------------------------------ derived values
  get baseMaxHp() { return BASE.maxHp + this.build.flag('baseHp'); }
  get totalEnemiesLeft() { return this.enemies.length + (this.phase === 'battle' ? this.plan.spawns.length - this.spawnIndex : this.plan.spawns.length); }

  counts(): Record<CountSource, number> {
    let active = 0;
    for (const t of this.troops) if (t.alive) active++;
    return { activeTroop: active, fallenTroop: this.fallen.length, tower: this.towers.length, nearbyTroop: 0 };
  }

  private clearStats() { this.statCache.clear(); this.unitCache.clear(); }

  private resolve(key: string, base: Stats, tags: Tag[]) {
    let r = this.statCache.get(key);
    if (!r) { r = this.build.resolve(base, tags, this.counts()); this.statCache.set(key, r); }
    return r;
  }

  tagsOf(u: Troop | Tower): Tag[] {
    if ('slot' in u) return TOWERS[u.kind].tags;
    const tags = TROOPS[u.kind].tags.slice();
    if (u.champion) tags.push('champion');
    if (u.summonUntil) tags.push('summon');
    return tags;
  }

  /** Final stats including per-unit effects (champion, phoenix, buffs, auras). */
  statsOf(u: Troop | Tower): { stats: Stats; shares: [string, number][] } {
    let r = this.unitCache.get(u.id);
    if (!r) { r = this.computeStats(u); this.unitCache.set(u.id, r); }
    return r;
  }

  private computeStats(u: Troop | Tower): { stats: Stats; shares: [string, number][] } {
    if ('slot' in u) {
      const r = this.resolve(u.kind, TOWERS[u.kind].stats, TOWERS[u.kind].tags);
      const s = { ...r.stats };
      s.damage *= 1 + TOWER_LEVEL.damage * (u.level - 1);
      s.attackSpeed *= 1 + TOWER_LEVEL.attackSpeed * (u.level - 1);
      this.applyBuffs(s, u);
      return { stats: s, shares: r.shares };
    }
    const key = `${u.kind}${u.champion ? 'C' : ''}${u.summonUntil ? 'S' : ''}`;
    let base = TROOPS[u.kind].stats;
    if (u.champion) base = { ...base, maxHp: base.maxHp * 7, damage: base.damage * 4.5, armor: 8, cleave: 2, lifesteal: 0.18, range: 40, taunt: 80 };
    const r = this.resolve(key, base, this.tagsOf(u));
    const s = { ...r.stats };
    const shares = r.shares.slice();
    if (u.phoenix) {
      const f = 1 + this.build.flag('phoenix');
      s.damage *= f; s.attackSpeed *= f;
      shares.push(['phoenix', 1 - 1 / f]);
    }
    for (const c of Object.keys(this.build.owned)) {
      for (const sc of CARD_BY_ID[c].scaling ?? []) {
        if (sc.per !== 'nearbyTroop') continue;
        let n = 0;
        for (const o of this.troops) if (o !== u && o.alive && Math.abs(o.x - u.x) < 90 && Math.abs(o.y - u.y) < 90) n++;
        s.attackSpeed *= 1 + sc.mul * this.build.owned[c] * Math.min(n, sc.max ?? 99);
      }
    }
    this.applyBuffs(s, u);
    return { stats: s, shares };
  }

  private applyBuffs(s: Stats, u: { buffs: { stat: keyof Stats; mul: number; stacks: number; until: number }[] }) {
    for (const b of u.buffs) if (b.until > this.time) s[b.stat] *= 1 + b.mul * b.stacks;
  }

  // ------------------------------------------------------------ roster & towers
  addRoster(kind: TroopKind, champion = false): RosterEntry {
    const e = { id: this.nextId++, kind, champion };
    this.roster.push(e);
    return e;
  }
  private makeTower(slot: number, kind: TowerKind, level: number): Tower {
    return { id: this.nextId++, slot, kind, level, cd: 0, buffs: [], hits: 0, aim: 0, recoil: 0 };
  }
  towerAt(slot: number) { return this.towers.find((t) => t.slot === slot); }

  /** What placing the pending tower on a slot would do, or null if it would do nothing. */
  placementAction(slot: number, kind = this.pendingTower): 'build' | 'upgrade' | 'replace' | null {
    if (!kind) return null;
    const t = this.towerAt(slot);
    if (!t) return 'build';
    if (t.kind !== kind) return 'replace';
    return t.level < TOWER_LEVEL.max ? 'upgrade' : null;
  }
  placeTower(slot: number): boolean {
    const action = this.placementAction(slot);
    if (this.phase !== 'prep' || !action) return false;
    const t = this.towerAt(slot);
    if (action === 'build') this.towers.push(this.makeTower(slot, this.pendingTower!, 1));
    else if (action === 'upgrade') t!.level++;
    else t!.kind = this.pendingTower!; // replacement keeps the earned level
    this.pendingTower = null;
    this.clearStats();
    return true;
  }
  moveTower(from: number, to: number) {
    if (this.phase !== 'prep') return;
    const a = this.towerAt(from), b = this.towerAt(to);
    if (!a) return;
    a.slot = to;
    if (b) b.slot = from;
  }
  setRally(kind: TroopKind, x: number, y: number) {
    if (this.phase !== 'prep') return;
    x = Math.max(40, Math.min(WORLD.w - 40, x));
    y = Math.max(50, Math.min(WORLD.h - 40, y));
    if (blocked(x, y)) return;
    this.rally[kind] = { x, y };
    this.deploy();
  }

  /**
   * Send `count` living troops of a kind (or of any kind) to hold a spot during battle.
   * Troops without orders go first, so successive commands split the army instead of
   * shuffling the same soldiers around. Returns how many were sent.
   */
  command(kind: TroopKind | 'all', count: number, x: number, y: number): number {
    x = Math.max(40, Math.min(WORLD.w - 40, x));
    y = Math.max(50, Math.min(WORLD.h - 40, y));
    if (this.phase !== 'battle' || blocked(x, y)) return 0;
    const picked = this.troops
      .filter((t) => t.alive && (kind === 'all' || t.kind === kind))
      .sort((a, b) => Number(!!a.order) - Number(!!b.order) || Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
      .slice(0, Math.max(0, count));
    picked.forEach((t, i) => {
      const rad = 17 * Math.sqrt(i + 0.3), ang = i * 2.39996;
      let px = x + Math.cos(ang) * rad * 1.25, py = y + Math.sin(ang) * rad * 0.85;
      if (blocked(px, py)) { px = x; py = y; }
      t.order = { x: px, y: py, gx: x, gy: y, marching: true };
      t.targetId = 0; t.think = 0;
    });
    return picked.length;
  }
  /** Cancel every mid-battle command; troops walk back to their banners. */
  recall() {
    for (const t of this.troops) { delete t.order; t.targetId = 0; t.think = 0; }
  }

  /** Put the whole roster on the field in formation around each squad banner. */
  deploy() {
    this.clearStats();
    this.troops = [];
    this.byId.clear();
    const index: Record<string, number> = {};
    for (const e of this.roster) {
      const i = (index[e.kind] = (index[e.kind] ?? 0) + 1) - 1;
      this.spawnTroop(e, i);
    }
    this.clearStats();
    for (const t of this.troops) { t.maxHp = this.statsOf(t).stats.maxHp; t.hp = t.maxHp; }
  }

  private spawnTroop(e: RosterEntry, i: number, at?: { x: number; y: number }, summonLife = 0): Troop {
    const r = this.rally[e.kind];
    // Sunflower packing keeps any squad size compact and readable.
    const rad = 17 * Math.sqrt(i + 0.3), ang = i * 2.39996;
    const ox = Math.cos(ang) * rad * 1.25, oy = Math.sin(ang) * rad * 0.85;
    const x = at?.x ?? r.x + ox, y = at?.y ?? r.y + oy;
    const t: Troop = {
      side: 'friend', id: this.nextId++, kind: e.kind, x, y, px: x, py: y, hp: 1, maxHp: 1, r: e.champion ? 20 : 11,
      cd: (this.nextId * 0.137) % 0.5, targetId: 0, alive: true, facing: 1, swing: 0, flash: 0, moving: false,
      rosterId: e.id, champion: e.champion, summonUntil: summonLife ? this.time + summonLife : 0, phoenix: false,
      buffs: [], hits: 0, ox, oy, think: this.nextId % 6,
    };
    this.troops.push(t);
    this.byId.set(t.id, t);
    const s = this.statsOf(t).stats;
    t.maxHp = t.hp = s.maxHp;
    return t;
  }

  summon(kind: TroopKind, x: number, y: number, lifetime: number, perk: string): boolean {
    let summons = 0, alive = 0;
    for (const t of this.troops) if (t.alive) { alive++; if (t.summonUntil) summons++; }
    if (summons >= LIMITS.summons || alive >= LIMITS.friendlies) return false;
    const t = this.spawnTroop({ id: 0, kind, champion: false }, summons, { x: x + this.rng.range(-20, 20), y: y + this.rng.range(-20, 20) }, lifetime);
    this.stats.summons++;
    bump(this.stats.byPerk, perk, 0);
    this.fx.push({ t: 'summon', x: t.x, y: t.y });
    emit(this, 'summon', { unit: t, tags: this.tagsOf(t), x: t.x, y: t.y, depth: 1, chain: { n: 1 } });
    return true;
  }

  // ------------------------------------------------------------ phases
  startWave(): boolean {
    if (this.phase !== 'prep' || this.pendingTower) return false;
    this.deploy();
    this.phase = 'battle';
    this.waveTime = 0; this.spawnIndex = 0; this.baseCd = 0;
    this.enemies = []; this.projectiles = []; this.telegraphs = []; this.fallen = []; this.queue = [];
    for (const tr of this.build.triggers) tr.readyAt = this.time + (tr.def.period ?? 0);
    for (const t of this.towers) { t.buffs = []; t.cd = 0.3; }
    this.reinforceAt = this.time + COMBAT.reinforceEvery;
    emit(this, 'waveStart', { x: HUT.x, y: HUT.y, depth: 0, chain: { n: 0 }, tags: [] });
    return true;
  }

  private endWave() {
    emit(this, 'waveEnd', { x: HUT.x, y: HUT.y, depth: 0, chain: { n: 0 }, tags: [] });
    this.healBase(this.baseMaxHp * (0.05 + this.build.flag('sanctuary')));
    this.projectiles = []; this.telegraphs = []; this.queue = []; this.fallen = [];
    for (const t of this.towers) { t.buffs = []; t.recoil = 0; }
    this.deploy();
    if (this.wave === CAMPAIGN_WAVES && !this.endless) { this.phase = 'victory'; return; }
    this.offerCards();
  }

  private offerCards() {
    this.phase = 'reward';
    this.offer = rollOffer(this.offerContext(), this.rng);
  }
  offerContext(): OfferContext {
    return {
      wave: this.wave, owned: this.build.owned,
      troops: new Set(this.roster.map((r) => r.kind)), towers: new Set(this.towers.map((t) => t.kind)),
      baseHurt: this.baseHp < this.baseMaxHp * 0.9,
    };
  }
  reroll(): boolean {
    if (this.phase !== 'reward' || this.rerolls <= 0) return false;
    this.rerolls--;
    this.offer = rollOffer(this.offerContext(), this.rng, this.offer);
    return true;
  }
  chooseCard(id: string): boolean {
    if (this.phase !== 'reward' || !this.offer.includes(id)) return false;
    this.takeCard(id);
    this.offer = [];
    this.nextWave();
    return true;
  }
  /** Apply a card's effects immediately (also used by tests and simulations). */
  takeCard(id: string) {
    const card = CARD_BY_ID[id];
    this.build.add(id);
    this.stats.cards.push(id);
    this.clearStats();
    if (card.flags?.baseHp) this.baseHp = Math.min(this.baseMaxHp, this.baseHp + card.flags.baseHp);
    for (const g of card.grants ?? []) {
      if (g.type === 'troops') for (let i = 0; i < g.count && this.roster.length < 60; i++) this.addRoster(g.unit);
      else if (g.type === 'tower') this.pendingTower = g.tower;
      else if (g.type === 'healBase') this.healBase(this.baseMaxHp * g.frac);
      else if (g.type === 'champion') this.addRoster('infantry', true);
    }
    // A maxed tower of every slot leaves nothing to place; don't block the run.
    if (this.pendingTower && !SLOTS.some((_, i) => this.placementAction(i))) this.pendingTower = null;
    this.deploy();
  }
  private nextWave() {
    this.wave++;
    this.plan = generateWave(this.wave, this.rng);
    this.phase = 'prep';
  }
  continueEndless() {
    if (this.phase !== 'victory') return;
    this.endless = true;
    this.offerCards();
  }

  // ------------------------------------------------------------ simulation
  step(dt = SIM_DT) {
    if (this.phase !== 'battle') return;
    this.time += dt; this.waveTime += dt; this.stats.time += dt;
    this.clearStats();
    this.procs = 0; this.procByTrigger.clear();
    const hpMul = this.plan.hpMul;

    const spawns = this.plan.spawns;
    while (this.spawnIndex < spawns.length && spawns[this.spawnIndex].time <= this.waveTime && this.enemies.length < LIMITS.enemies) {
      const s = spawns[this.spawnIndex++];
      this.spawnEnemy(s.kind, s.lane, hpMul);
    }

    this.buildGrid();
    for (const t of this.troops) if (t.alive) this.updateTroop(t, dt);
    for (const e of this.enemies) if (e.alive) this.updateEnemy(e, dt);
    for (const t of this.towers) this.updateTower(t, dt);
    this.updateBaseAttack(dt);
    this.updateProjectiles(dt);
    this.updateTelegraphs(dt);
    this.updateTimers();
    this.separate();
    this.reinforce();

    this.enemies = this.enemies.filter((e) => e.alive || (this.byId.delete(e.id), false));
    this.troops = this.troops.filter((t) => t.alive || (this.byId.delete(t.id), false));

    if (this.baseHp <= 0) { this.baseHp = 0; this.phase = 'over'; return; }
    if (this.spawnIndex >= spawns.length && this.enemies.length === 0) this.endWave();
  }

  spawnEnemy(kind: EnemyKind, lane: Lane, hpMul: number, at?: { x: number; y: number }): Enemy | null {
    if (this.enemies.length >= LIMITS.enemies) return null;
    const def = ENEMIES[kind];
    const seg = SPAWNS[lane], f = this.rng.next();
    const x = at?.x ?? seg.x1 + (seg.x2 - seg.x1) * f, y = at?.y ?? seg.y1 + (seg.y2 - seg.y1) * f;
    const hp = def.hp * (def.boss ? Math.max(1, hpMul * 0.6) : hpMul);
    const e: Enemy = {
      side: 'enemy', id: this.nextId++, kind, lane, x, y, px: x, py: y, hp, maxHp: hp, r: def.radius,
      cd: 0.4, targetId: 0, alive: true, facing: 1, swing: 0, flash: 0, moving: true,
      dmg: def.damage * this.plan.dmgMul, speed: def.speed * this.plan.speedMul * this.rng.range(0.9, 1.1),
      jitter: this.rng.range(-0.3, 0.3), think: this.rng.int(6),
      slowUntil: 0, frozenUntil: 0, freezeImmuneUntil: 0, burnUntil: 0, burnDps: 0, burnTick: 0,
      abilityCd: [5, 8], enraged: false,
    };
    this.enemies.push(e);
    this.byId.set(e.id, e);
    if (def.boss) this.fx.push({ t: 'boss', name: def.name });
    return e;
  }

  // ------------------------------------------------------------ spatial queries
  private buildGrid() {
    this.grid.clear();
    for (const e of this.enemies) {
      const k = (((e.x + 200) / 80) | 0) * 64 + (((e.y + 200) / 80) | 0);
      const cell = this.grid.get(k);
      if (cell) cell.push(e); else this.grid.set(k, [e]);
    }
  }
  /** Living enemies whose body is within `r` of the point. */
  enemiesNear(x: number, y: number, r: number): Enemy[] {
    const out: Enemy[] = [];
    const pad = r + 44;
    const test = (e: Enemy) => {
      if (!e.alive) return;
      const dx = e.x - x, dy = e.y - y, rr = r + e.r;
      if (dx * dx + dy * dy <= rr * rr) out.push(e);
    };
    if (pad > 320 || !this.grid.size) { this.enemies.forEach(test); return out; }
    for (let i = ((x - pad + 200) / 80) | 0; i <= (((x + pad + 200) / 80) | 0); i++)
      for (let j = ((y - pad + 200) / 80) | 0; j <= (((y + pad + 200) / 80) | 0); j++) this.grid.get(i * 64 + j)?.forEach(test);
    return out;
  }
  nearestEnemy(x: number, y: number, r: number, skip?: Set<number>): Enemy | null {
    let best: Enemy | null = null, bd = Infinity;
    for (const e of this.enemiesNear(x, y, r)) {
      if (skip?.has(e.id) || !onField(e)) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  // ------------------------------------------------------------ troops
  private updateTroop(t: Troop, dt: number) {
    t.px = t.x; t.py = t.y;
    t.swing = Math.max(0, t.swing - dt * 5); t.flash = Math.max(0, t.flash - dt);
    t.cd -= dt;
    t.moving = false;
    if (t.summonUntil && this.time >= t.summonUntil) { this.killTroop(t, true); return; }
    const def = TROOPS[t.kind];
    const { stats: s, shares } = this.statsOf(t);
    const ranged = def.tags.includes('ranged');
    const home = this.rally[t.kind];
    const order = t.order;
    const hx = order ? order.x : home.x + t.ox, hy = order ? order.y : home.y + t.oy;
    if (order?.marching && Math.hypot(hx - t.x, hy - t.y) <= 24) order.marching = false;

    let target = this.byId.get(t.targetId) as Enemy | undefined;
    if (!target?.alive || --t.think <= 0) {
      t.think = 8;
      // Own patch first, then answer any threat closing on the outpost.
      let found = this.nearestEnemy(t.x, t.y, order?.marching || ranged ? s.range : s.range + 70);
      if (!found && !order?.marching) found = this.nearestEnemy(hx, hy, ranged ? s.range + 60 : COMBAT.leash);
      // Commanded troops hold their post instead of running back to the outpost.
      if (!found && !order) found = this.nearestEnemy(HUT.x, HUT.y, COMBAT.defendRadius);
      target = found ?? undefined;
      t.targetId = target?.id ?? 0;
    }
    if (this.build.flag('sanctuary') && Math.hypot(t.x - HUT.x, t.y - HUT.y) < 170) t.hp = Math.min(t.maxHp, t.hp + t.maxHp * 0.03 * dt);

    if (order?.marching) {
      // An order always wins: disengage and go, swinging at whatever is in reach on the way.
      const mx = hx - t.x, my = hy - t.y, md = Math.hypot(mx, my) || 1;
      this.walk(t, mx / md, my / md, s.speed * 1.3, dt);
      if (target && t.cd <= 0 && Math.hypot(target.x - t.x, target.y - t.y) <= s.range + target.r) {
        t.cd = 1 / Math.max(0.05, s.attackSpeed);
        t.swing = 1;
        this.attack(t, target, s, shares);
      }
    } else if (target) {
      const dx = target.x - t.x, dy = target.y - t.y, d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 2) t.facing = Math.sign(dx);
      if (d <= s.range + target.r) {
        if (t.cd <= 0) {
          t.cd = 1 / Math.max(0.05, s.attackSpeed);
          t.swing = 1;
          this.attack(t, target, s, shares);
        }
      } else this.walk(t, dx / d, dy / d, s.speed, dt);
    } else {
      const dx = hx - t.x, dy = hy - t.y, d = Math.hypot(dx, dy);
      if (d > 8) this.walk(t, dx / d, dy / d, s.speed, dt);
    }
  }

  private walk(u: Troop | Enemy, dx: number, dy: number, speed: number, dt: number) {
    let nx = u.x + dx * speed * dt, ny = u.y + dy * speed * dt;
    // Slide around terrain instead of walking into it.
    if (blocked(nx, ny) && !blocked(u.x, u.y)) {
      const side = u.id % 2 ? 1 : -1;
      nx = u.x - dy * side * speed * dt; ny = u.y + dx * side * speed * dt;
      if (blocked(nx, ny)) return;
    }
    u.x = nx; u.y = ny; u.moving = true;
    if (Math.abs(dx) > 0.2) u.facing = Math.sign(dx);
  }

  private source(u: Troop | Tower, stats: Stats, shares: [string, number][]): Source {
    const tags = this.tagsOf(u);
    return { key: u.kind, tags, depth: 0, chain: { n: 1 }, attacker: u, stats, shares };
  }

  private attack(u: Troop | Tower, target: Enemy, stats: Stats, shares: [string, number][], extra = false) {
    const isTower = 'slot' in u;
    const def = isTower ? TOWERS[u.kind] : TROOPS[u.kind];
    const src = this.source(u, stats, shares);
    const x = isTower ? SLOTS[u.slot].x : u.x, y = isTower ? SLOTS[u.slot].y - 52 : u.y - 16;
    const targets: Enemy[] = [target];
    if (stats.multishot > 0) {
      const used = new Set([target.id]);
      for (let i = 0; i < stats.multishot; i++) {
        const other = this.nearestEnemy(target.x, target.y, 160, used);
        targets.push(other ?? target);
        if (other) used.add(other.id);
      }
    }
    for (const tg of targets) {
      const s: Source = { ...src, chain: { n: 1 } };
      if (def.projectile) {
        if (this.projectiles.length < LIMITS.projectiles) {
          this.projectiles.push({ x, y, px: x, py: y, tx: tg.x, ty: tg.y, targetId: tg.id, speed: def.projectileSpeed!, look: def.projectile, damage: stats.damage, damageType: def.damageType, hostile: false, src: s });
          this.fx.push({ t: 'shoot', x, y, look: def.projectile, tower: isTower ? u.kind : undefined });
        } else this.hit(tg, stats.damage, def.damageType, s);
      } else if (def.tags.includes('melee')) {
        this.fx.push({ t: 'slash', x: tg.x, y: tg.y - 8, angle: Math.atan2(tg.y - y, tg.x - x), big: (u as Troop).champion });
        this.hit(tg, stats.damage, def.damageType, s);
      } else {
        // Lightning tower: instant arc.
        this.fx.push({ t: 'arc', pts: [x, y, tg.x, tg.y - 10] });
        this.fx.push({ t: 'shoot', x, y, look: 'zap', tower: 'lightning' });
        this.hit(tg, stats.damage, def.damageType, s);
      }
    }
    if (!extra) {
      const ctx = { unit: u, tags: src.tags, target, x, y, depth: 0, chain: src.chain };
      emit(this, 'attack', ctx);
      if (isTower) emit(this, 'towerAttack', ctx);
    }
  }

  extraShot(u: Troop | Tower, target: Enemy) {
    if (!target.alive) return;
    const { stats, shares } = this.statsOf(u);
    this.attack(u, target, stats, shares, true);
  }

  /** A direct weapon hit: crits, splash, cleave, chain, on-hit statuses and lifesteal. */
  hit(target: Enemy, base: number, type: DamageType, src: Source) {
    const s = src.stats!;
    const crit = this.rng.chance(s.crit);
    const dmg = base * (crit ? s.critMult : 1);
    const splash = s.splash > 0 ? this.enemiesNear(target.x, target.y, s.splash) : null;
    if (splash && (src.key === 'cannon' || src.key === 'mage' || src.key === 'base')) this.fx.push({ t: 'explode', x: target.x, y: target.y, r: s.splash, type });
    else this.fx.push({ t: 'hit', x: target.x, y: target.y - 10, type });

    const victims = splash ? (splash.includes(target) ? splash : [target, ...splash]) : [target];
    if (s.cleave > 0) {
      const near = this.enemiesNear(target.x, target.y, 42).filter((e) => e !== target).slice(0, s.cleave);
      victims.push(...near);
    }
    let dealt = 0;
    for (const v of victims) {
      if (!v.alive) continue;
      this.applyStatuses(v, s, dmg, src);
      dealt += this.damage(v, v === target || type === 'explosive' || type === 'fire' ? dmg : dmg * 0.7, type, src, crit);
    }
    if (s.chain > 0) this.chainFrom(target, s.chain, dmg * 0.65, 'lightning', src);

    const att = src.attacker;
    if (s.lifesteal > 0 && att && !('slot' in att) && att.alive) att.hp = Math.min(att.maxHp, att.hp + dealt * s.lifesteal);

    const ctx = { unit: att, tags: src.tags, target, x: target.x, y: target.y, depth: src.depth, chain: src.chain, damage: dmg };
    emit(this, 'hit', ctx);
    if (crit) emit(this, 'crit', ctx);
    if (s.boltChance > 0 && this.rng.chance(s.boltChance)) this.bolt(target, 14 + s.damage * 0.5, { ...src, depth: src.depth + 1, perk: 'static' });
  }

  private applyStatuses(e: Enemy, s: Stats, dmg: number, src: Source) {
    if (s.slowChance > 0 && this.rng.chance(s.slowChance)) e.slowUntil = this.time + COMBAT.slowDuration;
    if (s.freezeChance > 0 && this.rng.chance(s.freezeChance)) this.freeze(e, 1, src);
    if (s.burnChance > 0 && this.rng.chance(s.burnChance)) this.burn(e, dmg * COMBAT.burnFrac, src);
  }

  freeze(e: Enemy, scale: number, src: Source) {
    if (!e.alive || this.time < e.freezeImmuneUntil) return;
    const dur = COMBAT.freezeDuration * scale * (1 + this.build.flag('freezeDur')) * (ENEMIES[e.kind].boss ? 0.3 : 1);
    e.frozenUntil = this.time + dur;
    e.freezeImmuneUntil = e.frozenUntil + LIMITS.freezeImmunity * (ENEMIES[e.kind].boss ? 3 : 1);
    this.fx.push({ t: 'freeze', x: e.x, y: e.y });
    emit(this, 'freeze', { target: e, tags: src.tags, x: e.x, y: e.y, depth: src.depth + 1, chain: src.chain });
  }
  burn(e: Enemy, dps: number, src: Source) {
    const fresh = e.burnUntil <= this.time;
    e.burnUntil = this.time + COMBAT.burnDuration;
    e.burnDps = fresh ? dps : Math.max(e.burnDps, dps);
    e.burnPerk = src.perk;
    if (fresh) emit(this, 'burn', { target: e, tags: src.tags, x: e.x, y: e.y, depth: src.depth + 1, chain: src.chain });
  }

  chainFrom(start: Enemy, jumps: number, dmg: number, type: DamageType, src: Source) {
    const used = new Set([start.id]);
    let from = start;
    const pts = [start.x, start.y - 10];
    for (let i = 0; i < Math.min(jumps, 12); i++) {
      const next = this.nearestEnemy(from.x, from.y, 110, used);
      if (!next) break;
      used.add(next.id);
      pts.push(next.x, next.y - 10);
      src.chain.n++;
      this.damage(next, dmg, type, src, false);
      from = next;
    }
    if (pts.length > 2) this.fx.push({ t: 'arc', pts });
  }

  bolt(target: Enemy, amount: number, src: Source) {
    if (!target.alive) return;
    this.fx.push({ t: 'bolt', x: target.x, y: target.y });
    this.damage(target, amount, 'lightning', src, false);
  }

  /** Single entry point for harming enemies. Returns damage actually dealt. */
  damage(e: Enemy, amount: number, type: DamageType, src: Source, crit: boolean, silent = false): number {
    if (!e.alive || !Number.isFinite(amount) || amount <= 0) return 0;
    const def = ENEMIES[e.kind];
    let dmg = amount;
    const bonuses: [string, number][] = [];
    if (e.frozenUntil > this.time && this.build.flag('shatter')) {
      const f = 1 + this.build.flag('shatter');
      dmg *= f; bonuses.push([this.build.flagCard('shatter')!, 1 - 1 / f]);
    }
    if (crit && this.build.flag('execute') && e.hp < e.maxHp * 0.5) {
      const f = 1 + this.build.flag('execute');
      dmg *= f; bonuses.push(['executioner', 1 - 1 / f]);
    }
    dmg *= 1 - (def.resist[type] ?? 0);
    if (type === 'physical' || type === 'explosive') dmg = Math.max(dmg * COMBAT.minArmourFraction, dmg - def.armor);
    const dealt = Math.min(dmg, e.hp);
    e.hp -= dmg;
    e.flash = 0.09;

    const st = this.stats;
    st.damage += dealt;
    if (src.perk) bump(st.byPerk, src.perk, dealt);
    else {
      if (src.key in TROOPS) bump(st.byTroop, src.key, dealt);
      else if (src.key in TOWERS) bump(st.byTower, src.key, dealt);
      else st.baseDamage += dealt;
      for (const [card, share] of src.shares ?? []) bump(st.byPerk, card, dealt * share);
    }
    for (const [card, share] of bonuses) bump(st.byPerk, card, dealt * share);
    if (crit) st.largestCrit = Math.max(st.largestCrit, Math.round(dmg));
    if (!silent) this.fx.push({ t: 'num', x: e.x, y: e.y - e.r * 2, v: dmg, crit });
    if (type === 'lightning' && e.hp > 0) emit(this, 'lightningHit', { target: e, tags: src.tags, x: e.x, y: e.y, depth: src.depth, chain: src.chain });
    if (e.hp <= 0) this.killEnemy(e, src, type);
    return dealt;
  }

  private killEnemy(e: Enemy, src: Source, type: DamageType) {
    e.alive = false;
    const def = ENEMIES[e.kind];
    this.stats.kills++;
    this.stats.largestChain = Math.max(this.stats.largestChain, src.chain.n);
    this.fx.push({ t: 'death', x: e.x, y: e.y, kind: e.kind, friendly: false, boss: !!def.boss });
    const frozen = e.frozenUntil > this.time, burning = e.burnUntil > this.time;
    const ctx = { unit: src.attacker, target: e, x: e.x, y: e.y, depth: src.depth, chain: src.chain, frozen, burning, lightningKill: type === 'lightning' };
    if (!src.perk && (src.attacker || src.key === 'base')) emit(this, 'kill', { ...ctx, tags: src.tags });
    else emit(this, 'kill', { ...ctx, unit: undefined, tags: src.tags });
    emit(this, 'enemyDeath', { ...ctx, tags: src.tags });
  }

  // ------------------------------------------------------------ enemies
  private updateEnemy(e: Enemy, dt: number) {
    e.px = e.x; e.py = e.y;
    e.swing = Math.max(0, e.swing - dt * 4); e.flash = Math.max(0, e.flash - dt);
    e.moving = false;
    if (e.burnUntil > this.time) {
      e.burnTick -= dt;
      if (e.burnTick <= 0) {
        e.burnTick = 0.5;
        this.damage(e, e.burnDps * 0.5, 'fire', { key: 'perk', perk: e.burnPerk ?? 'burn', tags: ['all'], depth: 1, chain: { n: 1 } }, false, true);
        if (!e.alive) return;
      }
    }
    if (e.frozenUntil > this.time) return;
    const slow = e.slowUntil > this.time ? COMBAT.slowFactor : 1;
    const def = ENEMIES[e.kind];
    e.cd -= dt * slow;
    if (def.boss) updateBoss(this, e, dt * slow);

    let target = this.byId.get(e.targetId) as Troop | undefined;
    if (!target?.alive || --e.think <= 0) {
      e.think = 7;
      target = undefined;
      let bd = Infinity;
      const reach = def.range > 100 ? def.range : 46 + e.r;
      for (const t of this.troops) {
        if (!t.alive) continue;
        const d = Math.hypot(t.x - e.x, t.y - e.y);
        const taunt = TROOPS[t.kind].stats.taunt || t.champion ? this.statsOf(t).stats.taunt : 0;
        if (d > Math.max(reach, taunt)) continue;
        const score = d - taunt; // taunting units win ties decisively
        if (score < bd) { bd = score; target = t; }
      }
      e.targetId = target?.id ?? 0;
    }
    const dHut = Math.hypot(HUT.x - e.x, HUT.y - e.y);
    const reachHut = def.range + BASE.radius;
    const speed = e.speed * slow;

    if (target) {
      const dx = target.x - e.x, dy = target.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 2) e.facing = Math.sign(dx);
      if (d <= def.range + target.r) this.enemyStrike(e, target);
      else this.walk(e, dx / d, dy / d, speed, dt);
    } else if (dHut <= reachHut) {
      e.facing = Math.sign(HUT.x - e.x) || 1;
      this.enemyStrike(e, null);
    } else {
      const dir = { x: 0, y: 0 };
      flowDir(e.x, e.y, dir);
      // A little per-enemy wander so a lane reads as a mob rather than a queue.
      const wobble = dHut > 160 ? e.jitter : 0;
      const nx = dir.x - dir.y * wobble, ny = dir.y + dir.x * wobble;
      const len = Math.hypot(nx, ny) || 1;
      this.walk(e, nx / len, ny / len, speed, dt);
    }
  }

  private enemyStrike(e: Enemy, target: Troop | null) {
    if (e.cd > 0) return;
    const def = ENEMIES[e.kind];
    e.cd = 1 / (def.attackSpeed * (e.enraged ? 1.4 : 1) * (1 + 0.01 * (this.wave - 1)));
    e.swing = 1;
    if (def.range > 100) {
      const tx = target?.x ?? HUT.x, ty = target?.y ?? HUT.y - 20;
      this.projectiles.push({ x: e.x, y: e.y - 20, px: e.x, py: e.y - 20, tx, ty, targetId: target?.id ?? 0, speed: 260, look: 'hex', damage: e.dmg, damageType: 'physical', hostile: true, src: { key: 'perk', tags: [], depth: 0, chain: { n: 0 } } });
    } else if (target) {
      this.hurtTroop(target, e.dmg, e);
    } else this.hurtBase(e.dmg, e);
  }

  hurtTroop(t: Troop, amount: number, from?: Enemy) {
    if (!t.alive) return;
    const s = this.statsOf(t).stats;
    const dmg = Math.max(amount * COMBAT.minArmourFraction, amount - s.armor);
    t.hp -= dmg;
    t.flash = 0.1;
    this.fx.push({ t: 'num', x: t.x, y: t.y - 24, v: dmg, crit: false, hostile: true });
    emit(this, 'damaged', { unit: t, tags: this.tagsOf(t), target: from, x: t.x, y: t.y, depth: 0, chain: { n: 1 } });
    if (t.hp <= 0) this.killTroop(t);
  }

  private killTroop(t: Troop, expired = false) {
    t.alive = false;
    this.fx.push({ t: 'death', x: t.x, y: t.y, kind: t.kind, friendly: true, boss: false });
    const tags = this.tagsOf(t);
    const chain = { n: 1 };
    const rez = Math.min(LIMITS.resurrectCap, this.build.flag('resurrect'));
    emit(this, 'troopDeath', { unit: t, tags, x: t.x, y: t.y, depth: 0, chain });
    if (!expired && !t.summonUntil && rez > 0 && this.rng.chance(rez)) {
      const { x, y } = t;
      const entry = { id: t.rosterId, kind: t.kind, champion: t.champion };
      this.queue.push({ at: this.time + 0.9, fn: () => {
        const n = this.spawnTroop(entry, 0, { x, y });
        if (this.build.flag('phoenix')) n.phoenix = true;
        this.unitCache.delete(n.id);
        n.maxHp = this.statsOf(n).stats.maxHp; n.hp = n.maxHp * 0.6;
        this.stats.resurrections++;
        this.fx.push({ t: 'resurrect', x, y });
        emit(this, 'resurrect', { unit: n, tags: this.tagsOf(n), x, y, depth: 0, chain: { n: 1 } });
      } });
      return;
    }
    if (!t.summonUntil) {
      this.stats.troopsLost++;
      this.fallen.push({ entry: { id: t.rosterId, kind: t.kind, champion: t.champion }, at: this.time });
    }
  }

  /** The outpost keeps sending fallen soldiers back out. */
  private reinforce() {
    if (this.time < this.reinforceAt) return;
    this.reinforceAt = this.time + COMBAT.reinforceEvery * (1 - Math.min(0.6, this.build.flag('redeploy')));
    const delay = COMBAT.reinforceDelay * (1 - Math.min(0.75, this.build.flag('redeploy')));
    const i = this.fallen.findIndex((f) => this.time - f.at >= (f.entry.champion ? delay * 0.6 : delay));
    if (i < 0) return;
    const [f] = this.fallen.splice(i, 1);
    const t = this.spawnTroop(f.entry, 0, { x: HUT.x + this.rng.range(-30, 30), y: HUT.y + 55 });
    this.fx.push({ t: 'summon', x: t.x, y: t.y });
  }

  hurtBase(amount: number, from?: Enemy) {
    const dmg = amount * (1 - Math.min(0.6, this.build.flag('baseArmor')));
    this.baseHp -= dmg;
    this.fx.push({ t: 'baseHit', x: from?.x ?? HUT.x, y: from?.y ?? HUT.y, big: dmg > 30 });
    const thorns = this.build.flag('thorns');
    if (thorns && from?.alive) {
      const src: Source = { key: 'perk', perk: 'thorns', tags: ['base'], depth: 1, chain: { n: 1 } };
      this.burn(from, thorns * 0.6, src);
      this.damage(from, thorns, 'fire', src, false);
    }
  }
  healBase(amount: number) { this.baseHp = Math.min(this.baseMaxHp, this.baseHp + amount); }

  // ------------------------------------------------------------ towers, base, projectiles
  private updateTower(t: Tower, dt: number) {
    t.cd -= dt;
    t.recoil = Math.max(0, t.recoil - dt * 4);
    if (t.buffs.length && t.buffs.every((b) => b.until <= this.time)) t.buffs = [];
    if (t.cd > 0) return;
    const slot = SLOTS[t.slot];
    const { stats, shares } = this.statsOf(t);
    let target: Enemy | null = null, best = Infinity;
    // Focus whatever is closest to the outpost.
    for (const e of this.enemiesNear(slot.x, slot.y, stats.range)) {
      if (!onField(e)) continue;
      const d = (e.x - HUT.x) ** 2 + (e.y - HUT.y) ** 2;
      if (d < best) { best = d; target = e; }
    }
    if (!target) { t.cd = 0.15; return; }
    t.cd = 1 / Math.max(0.05, stats.attackSpeed);
    t.aim = Math.atan2(target.y - slot.y, target.x - slot.x);
    t.recoil = 1;
    this.attack(t, target, stats, shares);
  }

  private updateBaseAttack(dt: number) {
    this.baseCd -= dt;
    if (this.baseCd > 0) return;
    const r = this.resolve('base', { ...TOWERS.arrow.stats, damage: BASE.shotDamage, attackSpeed: BASE.shotRate, range: BASE.shotRange, crit: 0.05 }, ['all', 'base', 'ranged']);
    const target = this.nearestEnemy(HUT.x, HUT.y, r.stats.range);
    if (!target) { this.baseCd = 0.2; return; }
    this.baseCd = 1 / r.stats.attackSpeed;
    const y = HUT.y - 70;
    this.projectiles.push({ x: HUT.x, y, px: HUT.x, py: y, tx: target.x, ty: target.y, targetId: target.id, speed: 520, look: r.stats.splash ? 'ball' : 'arrow', damage: r.stats.damage, damageType: r.stats.splash ? 'explosive' : 'physical', hostile: false, src: { key: 'base', tags: ['all', 'base', 'ranged'], depth: 0, chain: { n: 1 }, stats: r.stats, shares: r.shares } });
    this.fx.push({ t: 'shoot', x: HUT.x, y, look: 'arrow' });
  }

  private updateProjectiles(dt: number) {
    const keep: Projectile[] = [];
    // Iterate by index: hits can spawn extra shots, which must survive this pass.
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      p.px = p.x; p.py = p.y;
      const target = p.targetId ? this.byId.get(p.targetId) : undefined;
      if (target?.alive) { p.tx = target.x; p.ty = target.y - 10; }
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), step = p.speed * dt;
      if (d > step) { p.x += (dx / d) * step; p.y += (dy / d) * step; keep.push(p); continue; }
      if (p.hostile) {
        if (target?.alive) this.hurtTroop(target as Troop, p.damage);
        else if (!p.targetId) this.hurtBase(p.damage);
        continue;
      }
      let victim = target?.alive ? (target as Enemy) : null;
      // Spent shots still land on whatever is standing there.
      victim ??= this.nearestEnemy(p.tx, p.ty + 10, p.src.stats?.splash ? p.src.stats.splash : 24);
      if (victim) this.hit(victim, p.damage, p.damageType, p.src);
    }
    this.projectiles = keep;
  }

  private updateTelegraphs(dt: number) {
    this.telegraphs = this.telegraphs.filter((g) => {
      g.t += dt;
      if (g.t < g.dur) return true;
      this.fx.push({ t: 'slam', x: g.x, y: g.y, r: g.r });
      for (const t of this.troops.slice()) if (t.alive && Math.hypot(t.x - g.x, t.y - g.y) < g.r + t.r) this.hurtTroop(t, g.damage);
      if (Math.hypot(HUT.x - g.x, HUT.y - g.y) < g.r + BASE.radius * 0.5) this.hurtBase(g.damage * 0.8);
      return false;
    });
  }

  private updateTimers() {
    for (const tr of this.build.triggers) {
      if (tr.def.on !== 'timer' || this.time < tr.readyAt || !this.enemies.some(onField)) continue;
      tr.readyAt = this.time + tr.def.period!;
      emit(this, 'timer', { x: HUT.x, y: HUT.y, depth: 0, chain: { n: 1 }, tags: [] }, tr);
    }
    if (!this.queue.length) return;
    const due = this.queue.filter((q) => q.at <= this.time);
    if (!due.length) return;
    this.queue = this.queue.filter((q) => q.at > this.time);
    for (const q of due) q.fn();
  }

  private separate() {
    for (const list of this.grid.values()) push(list, 0.5);
    const live = this.troops.filter((t) => t.alive);
    push(live, 0.35);
  }

  // ------------------------------------------------------------ persistence
  save(): SaveData {
    return structuredClone({
      v: 2 as const, seed: this.seed, rng: this.rng.state, wave: this.wave, phase: this.phase, endless: this.endless,
      owned: this.build.owned, roster: this.roster, rally: this.rally,
      towers: this.towers.map((t) => ({ slot: t.slot, kind: t.kind, level: t.level })),
      baseHp: this.baseHp, rerolls: this.rerolls, offer: this.offer, pendingTower: this.pendingTower,
      stats: this.stats, plan: this.plan, nextId: this.nextId, time: this.time,
    });
  }
  static load(d: SaveData): World {
    const w = new World(d.seed);
    const c = structuredClone(d);
    w.rng.state = c.rng; w.wave = c.wave; w.phase = c.phase; w.endless = c.endless;
    w.build.load(c.owned); w.roster = c.roster; w.rally = c.rally; w.nextId = c.nextId;
    w.towers = c.towers.map((t) => w.makeTower(t.slot, t.kind, t.level));
    w.baseHp = c.baseHp; w.rerolls = c.rerolls; w.offer = c.offer; w.pendingTower = c.pendingTower;
    w.stats = c.stats; w.plan = c.plan; w.time = c.time;
    // Redeploy with the same unit ids, so a restored run plays out identically.
    w.nextId = c.nextId - c.roster.length;
    w.deploy();
    return w;
  }
}

const onField = (e: Enemy) => e.x > -10 && e.x < WORLD.w + 10 && e.y > -10 && e.y < WORLD.h + 10;

function push(list: (Troop | Enemy)[], strength: number) {
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (!b.alive) continue;
      const dx = b.x - a.x, dy = b.y - a.y, min = (a.r + b.r) * 0.85, d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.1, o = ((min - d) / d) * strength * 0.5;
      const ox = d2 ? dx * o : 1, oy = dy * o;
      a.x -= ox; a.y -= oy; b.x += ox; b.y += oy;
    }
  }
}
