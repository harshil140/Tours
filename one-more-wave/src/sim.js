'use strict';
/* Deterministic, DOM-free combat simulation with an event-driven synergy engine.
   Safeguards: event depth + per-step budget, queued (never recursive) explosions with a queue cap,
   chain length cap, cooldown-reduction bank and attack lockout, clamped numbers, enemy cap. */
(function () {
  const { safe, clamp, MAP } = OMW;
  const LIMIT = { depth: 6, budget: 900, explosionsPerStep: 24, queue: 160, chain: 80, enemies: 320, fx: 260, lockout: 0.08 };
  OMW.LIMIT = LIMIT;
  OMW.DT = 1 / 30;
  OMW.EVENTS = ['onAttack', 'onHit', 'onCriticalHit', 'onKill', 'onBurn', 'onPoison', 'onFreeze', 'onExplosion', 'onTowerActivation', 'onGoldEarned', 'onEnergyGenerated', 'onWaveStart', 'onWaveEnd'];

  class Bus {
    constructor() { this.subs = {}; this.depth = 0; this.used = 0; this.dropped = 0; for (const e of OMW.EVENTS) this.subs[e] = []; }
    on(evt, fn, n) { if (!this.subs[evt]) throw new Error('Unknown event ' + evt); this.subs[evt].push({ fn, n }); }
    emit(evt, sim, payload) {
      const list = this.subs[evt];
      if (!list.length) return;
      if (this.depth >= LIMIT.depth || this.used >= LIMIT.budget) { this.dropped++; return; }
      this.depth++; this.used++;
      try { for (let i = 0; i < list.length; i++) list[i].fn(sim, payload, list[i].n); }
      finally { this.depth--; }
    }
  }
  OMW.Bus = Bus;

  /* Tower-intrinsic behaviour expressed as ordinary subscribers. */
  const INTRINSIC = {
    onTowerActivation(sim, ev) {
      for (const t of sim.run.towers) {
        if (t === ev.tower || (t.type !== 'reactor' && t.type !== 'overload')) continue;
        if (sim.isAdjacent(t, ev.tower)) sim.addEnergy(t, 1);
      }
    },
    onKill(sim, ev) {
      const dead = ev.enemy;
      for (const t of sim.run.towers) {
        if (OMW.TOWERS[t.type].kind !== 'bone') continue;
        const s = sim.stats4(t);
        if ((dead.x - t.x) ** 2 + (dead.y - t.y) ** 2 > s.range * s.range) continue;
        const r = sim.rt(t);
        if (++r.souls >= s.ex.souls) { r.souls = 0; sim.raise(t, s); }
      }
      const e = ev.enemy;
      if (e.infectT > 0 && e.infectSrc) {
        const src = e.infectSrc, s = sim.stats4(src);
        if (s.ex.growth) src.perm = Math.min(6, src.perm + s.ex.growth * (e.boss ? 10 : 1));
        if (src.type === 'frozeninfection') {
          sim.synergy('Spore Burst', e.x, e.y);
          sim.explode({ x: e.x, y: e.y, radius: 1.2, dmg: e.baseHp * 0.12 + s.damage, tower: src, chain: ev.chain, chill: 1, infect: src, color: '#8fb8ff' });
        }
      }
      const b = e.burnSrc;
      if (e.burnN > 0 && b) {
        if (b.type === 'plaguefire') {
          sim.synergy('Plague Eruption', e.x, e.y);
          sim.explode({ x: e.x, y: e.y, radius: 1.3, dmg: (e.burnN * e.burnDps + e.poisonN * e.poisonDps) * OMW.TOWERS.plaguefire.ex.erupt + e.baseHp * 0.06 * (OMW.TOWERS.plaguefire.ex.erupt / 0.8), tower: b, chain: ev.chain, burn: Math.ceil(e.burnN * 0.4), burnDps: e.burnDps, poison: Math.min(20, Math.ceil(e.poisonN * 0.4)), poisonDps: e.poisonDps, color: '#c8f03a' });
        } else if (b.type === 'inferno') {
          const near = sim.enemiesNear(e.x, e.y, 1.2, e).slice(0, 2);
          for (const o of near) sim.applyBurn(o, Math.ceil(e.burnN / 2), e.burnDps, b, true);
        }
      }
    }
  };

  class Sim {
    constructor(run, opts = {}) {
      this.run = run;
      OMW.useMap(run.map);
      this.visual = !!opts.visual;
      this.rts = new Map();
      this.fxq = [];
      this.time = 0;
      this.active = false;
      this.enemies = []; this.shots = []; this.beams = []; this.booms = []; this.pending = []; this.minions = [];
      this.rng = new OMW.Rng(OMW.hash(run.seed + ':sim' + run.wave));
      this.stats = this.emptyStats();
      this.counters = { collapse: 0, explosions: 0 };
      this.wave = run.wave;
      this.hero = OMW.Hero.make(run);
      this.refresh();
    }
    emptyStats() { return { dmgByTower: {}, dmgByType: {}, crits: 0, gold: 0, syn: {}, maxChain: 0, kills: 0, leaks: 0, hpLost: 0, duration: 0, explosions: 0, energy: 0, heroDmg: 0, heroKills: 0 }; }

    /* Call whenever towers or mutations change. */
    refresh() {
      const run = this.run;
      this.muts = Object.keys(run.muts).filter(id => OMW.MUT[id]).map(id => [OMW.MUT[id], run.muts[id]]);
      this.commander = OMW.COMMANDERS[run.commander];
      const pk = this.pk = {}; for (const id in OMW.PERKS) pk[id] = OMW.Perks.of(run, id); /* what the player's lasting perks are worth */
      this.bus = new Bus();
      for (const k in INTRINSIC) this.bus.on(k, INTRINSIC[k], 1);
      for (const [m, n] of this.muts) if (m.on) for (const k in m.on) this.bus.on(k, m.on[k], n);
      this._adj = new Map(); this._true = new Map(); this._apex = undefined; this._clocks = this._lords = null; this._pairs = null;
    }
    mut(id) { return this.run.muts[id] || 0; }

    rt(t) {
      let r = this.rts.get(t.id);
      if (!r) { r = { cd: 0.2, lock: 0, attacks: 0, ramp: 0, last: -1, charge: 0, evo: 0, boost: 0, boostRate: 0, boostDmg: 0, energy: 0, bank: 1, angle: -Math.PI / 2, anim: 0, dcd: 0, souls: 0, heat: {}, squad: [] }; this.rts.set(t.id, r); }
      return r;
    }
    /* every tower standing inside t's range: whom t supports, feeds on or counts */
    trueNeighbors(t) {
      let l = this._true.get(t.id);
      if (!l) { l = OMW.Run.inReach(this.run, t); this._true.set(t.id, l); }
      return l;
    }
    neighbors(t) {
      if (!this.mut('ley_lines')) return this.trueNeighbors(t);
      let l = this._adj.get(t.id);
      if (!l) { l = this.run.towers.filter(o => o.id !== t.id); this._adj.set(t.id, l); }
      return l;
    }
    /* does a's range hold b? */
    isAdjacent(a, b) { return a !== b && this.neighbors(a).some(o => o.id === b.id); }
    /* the links worth drawing: support from its source to all it reaches, pairs that can fuse, and towers inside each other's range (`near`: among the three nearest of either; the rest show once one of them is picked). `over`: it runs across the road; it works like any other but is never drawn */
    pairs() {
      if (this._pairs) return this._pairs; const l = this._pairs = [], T = this.run.towers, src = t => t.type === 'chronos' || t.type === 'eternity' || t.type === 'reactor' || t.type === 'overload', holds = (a, b) => src(a) && this.trueNeighbors(a).some(o => o.id === b.id);
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
        const a = T[i], b = T[j], fusion = OMW.FUSIONS.some(f => (f.a === a.type && f.b === b.type) || (f.b === a.type && f.a === b.type)) && OMW.Run.paired(this.run, a, b), ab = holds(a, b), ba = holds(b, a), close = OMW.linked(a, b), both = OMW.Run.linkedPair(this.run, a, b);
        if (fusion || ab || ba || both) l.push({ a: ba && !ab ? b : a, b: ba && !ab ? a : b, fusion, support: ab || ba ? (ab ? a : b).type : '', close, near: fusion || ab || ba || close, over: OMW.MAP.crosses(a, b), d: OMW.apart(a, b) });
      }
      const n = {}; for (const p of l.filter(p => !p.over).sort((x, y) => x.d - y.d)) { const i = p.a.id, j = p.b.id; if ((n[i] || 0) < 3 || (n[j] || 0) < 3) p.near = true; n[i] = (n[i] || 0) + 1; n[j] = (n[j] || 0) + 1; }
      return l;
    }
    /* how much the fused towers around it lift a plain tower */
    lords() { return this._lords || (this._lords = this.run.towers.filter(t => OMW.TOWERS[t.type].fused)); }
    inspired(t) { if (OMW.TOWERS[t.type].fused || !OMW.TOWERS[t.type].dmg) return 0; let v = 0, n = 0; for (const o of this.lords()) if (this.isAdjacent(o, t)) v += OMW.INSPIRE / (1 << n++); return v; }
    clocks() { return this._clocks || (this._clocks = this.run.towers.filter(t => OMW.TOWERS[t.type].kind === 'pulse')); }
    apex() {
      if (this._apex === undefined) this._apex = this.run.towers.reduce((m, t) => (OMW.TOWERS[t.type].dmg && (!m || t.spent > m.spent) ? t : m), null);
      return this._apex;
    }

    /* Stats from definition + upgrade tiers only (cheap, no recursion). */
    baseStats(t) {
      const d = OMW.TOWERS[t.type];
      const s = { dmg: d.dmg, add: 0, mul: 1, rate: 0, range: d.range, minRange: d.minRange || 0, crit: d.crit, critMul: 2, cd: d.cd, ex: Object.assign({}, d.ex) };
      const tiers = [t.a || 0, t.b || 0];
      for (let p = 0; p < d.paths.length; p++) for (let i = 0; i < tiers[p]; i++) {
        const m = d.paths[p].tiers[i].mod;
        if (m.dmg) s.add += m.dmg; if (m.mul) s.mul *= m.mul; if (m.rate) s.rate += m.rate;
        if (m.range) s.range += m.range; if (m.crit) s.crit += m.crit; if (m.critMul) s.critMul += m.critMul;
        if (m.ex) for (const k in m.ex) s.ex[k] = (s.ex[k] || 0) + m.ex[k];
      }
      return s;
    }
    stats4(t) {
      const s = this.baseStats(t);
      if (t.fusion) { s.add += 0.18 * t.fusion; }
      s.add += t.perm || 0;
      if (t.emp) s.mul *= 1 + 0.35 * t.emp;
      s.mul *= 1 + this.inspired(t);
      const pk = this.pk; s.mul *= (1 + pk.edge) * (OMW.TOWERS[t.type].fused ? 1 + pk.master : 1) * (OMW.TOWERS[t.type].kind === 'guard' ? 1 + pk.drill : 1); s.rate += pk.swift; s.critMul += pk.cruel; if (s.dmg) s.crit += pk.keen;
      for (const [m, n] of this.muts) if (m.mod) m.mod(s, { sim: this, tower: t, n });
      if (this.commander.mod) this.commander.mod(s, { sim: this, tower: t });
      /* the strongest clock in reach counts in full, every further one half of the one before */
      const haste = this.clocks().filter(o => o.id !== t.id && this.isAdjacent(o, t)).map(o => this.baseStats(o).ex.haste).sort((a, b) => b - a);
      for (let i = 0; i < haste.length; i++) s.rate += haste[i] / (1 << i);
      const r = this.rts.get(t.id);
      if (r && r.boost > 0) { s.rate += r.boostRate; s.add += r.boostDmg; }
      if (s.ex.freezeNeed) s.ex.freezeNeed = Math.max(2, s.ex.freezeNeed);
      if (s.ex.souls !== undefined) s.ex.souls = Math.max(2, s.ex.souls);
      s.range *= (OMW.Run ? OMW.Run.widen(t) : 1) * (1 + pk.reach);
      if (s.range && MAP.high(t.x, t.y)) s.range *= 1 + MAP.HIGH;
      s.damage = safe(s.dmg * (1 + s.add) * s.mul);
      s.cooldown = Math.max(0.1, s.cd / (1 + Math.min(s.rate, 4)));
      return s;
    }

    /* ---------- waves ---------- */
    /* the enemies of the current wave, from `from` seconds on */
    line(from) {
      const queue = [], plan = OMW.lanes(OMW.wavePlan(this.run.seed, this.wave, this.diffId, this.run.mode), this.wave);
      const late = MAP.sides.map(() => 1.6); let at = 0.6; /* late: the clock of every other rift */
      const lords = plan.filter(g => g.boss);
      /* at a fork they come out of one rift in one line, and go left and right in turn */
      if (MAP.side && MAP.side.fork) for (let i = 0; i < plan.length; i++) { const g = plan[i], h = plan[i + 1]; if (!g.boss && h && !h.boss && h.lane && !g.lane && h.type === g.type) { plan.splice(i, 2, { ...g, count: g.count + h.count, turns: true }); } }
      /* a marching column, never a heap (the player's wish: at most two side by side): the small quick ones two abreast, the rest one behind another, each a clear step behind the one ahead.
         Where two roads are open at once, each road carries one file, so that the stretch they share holds two */
      const both = MAP.side && !MAP.side.fork && !MAP.side.meet && plan.some(g => g.lane), speed = type => OMW.ENEMIES[type].speed * OMW.PACE * (this.diff ? this.diff.speed : 1);
      for (const g of plan) {
        if (g.boss) continue;
        const pair = !both && OMW.PAIRS[g.type] ? 2 : 1, row = i => (both ? (g.lane ? 1 : -1) : pair === 2 ? (i % 2 ? 1 : -1) : 0), lane = i => (g.turns ? Math.floor(i / pair) % 2 : g.lane || 0);
        const beat = { swarm: 0.17, runner: 0.38, hound: 0.6, tank: 1.0, raven: 0.7, jelly: 0.8 }[g.type] || 0.65, gap = Math.max(beat * OMW.BREATH * OMW.HORDE.gap, (OMW.STEP[g.type] || 0.6) / speed(g.type)); /* a slower march must not press them closer together */
        /* shield bearers walk among the others, beside the file; ravens overtake them */
        if ((g.type === 'pavise' || g.type === 'watcher' || g.type === 'raven') && plan.length > 1) { for (let i = 0; i < g.count; i++) queue.push({ at: g.type === 'raven' ? 3 + i * gap : at + 0.8 + i * 2.6 * OMW.BREATH, type: g.type, lane: lane(i), row: g.type === 'raven' ? 0 : 1 }); continue; }
        /* both rifts pour out at the same time */
        if (g.lane) { for (let i = 0; i < g.count; i++) { queue.push({ at: late[g.lane - 1], type: g.type, lane: g.lane, row: row(i) }); if (i % pair === pair - 1) late[g.lane - 1] += gap; } late[g.lane - 1] += 0.9; continue; }
        for (let i = 0; i < g.count; i++) { queue.push({ at, type: g.type, lane: lane(i), row: row(i) }); if (i % pair === pair - 1) at += gap; }
        at += 0.9;
      }
      /* one boss walks last; of several the first comes in the middle (or after a third), the last at the end */
      const end = Math.max(0, ...queue.map(q => q.at)); lords.forEach((g, i) => queue.push({ at: (end + 1.5) * (i + 1) / lords.length, type: g.type, lane: g.lane || 0 }));
      for (const q of queue) q.at += from;
      return queue.sort((a, b) => a.at - b.at);
    }
    startWave(diffId) {
      const run = this.run;
      OMW.useMap(run.map);
      this.wave = run.wave; this.woken = OMW.Run.wealth(run);
      this.diffId = diffId || 'normal';
      this.diff = OMW.diffAt(this.diffId, run.wave, run.mode);
      this.refresh();
      this.rng = new OMW.Rng(OMW.hash(run.seed + ':sim' + run.wave + this.diffId));
      this.stats = this.emptyStats();
      this.counters = { collapse: 0, explosions: 0 };
      this.enemies = []; this.shots = []; this.beams = []; this.booms = []; this.pending = []; this.minions = []; this.fxq = [];
      this.rts = new Map(); this.time = 0; this.active = true; this.lost = false; this.nextEnemy = 1; this.goldFrac = 0; this.lastLabel = {};
      this.haze = MAP.def.haze || 0; this.learn = MAP.def.learns && this.run.learn || null; this.learnt = OMW.learnt(this.run); this.camps = []; this.mines = []; this.fields = []; this.drops = [];
      this.limit = 900;
      const queue = this.queue = this.line(0); this.qi = 0;
      this.total = queue.length;
      OMW.Hero.muster(this);
      this.bus.emit('onWaveStart', this, { wave: run.wave });
    }
    /* thrown back down the road: it slides there within half a second, fast at first */
    /* wind never throws anyone back (the player's wish): it holds them up. `n`: the share of their pace it takes, for `secs`; the strongest gust counts, a boss feels a third */
    hinder(e, n, secs) { n = Math.min(0.75, e.boss ? n / 3 : n); if (!(e.gustT > 0) || n >= e.gust) e.gust = n; e.gustT = Math.max(e.gustT || 0, secs); }
    place(e) { e.out = e.d - MAP.start(e.lane); if (e.def.fly) MAP.sky(e.d, e, e.lane); else { MAP.pos(e.d, e, e.lane); if (e.row) this.aside(e); } }
    /* one of two files: a little to its side of the middle of the road */
    aside(e) { const a = MAP.pos(Math.max(MAP.start(e.lane), e.d - 0.15), {}, e.lane), b = MAP.pos(Math.min(MAP.length, e.d + 0.15), {}, e.lane), l = Math.hypot(b.x - a.x, b.y - a.y); if (l > 0.01) { e.x -= (b.y - a.y) / l * OMW.ROW * e.row; e.y += (b.x - a.x) / l * OMW.ROW * e.row; } }
    spawn(type, dist, lane) {
      if (this.enemies.length >= LIMIT.enemies) return null;
      const d = OMW.ENEMIES[type], diff = this.diff;
      const hp = safe(d.hp * (d.boss ? 1 + OMW.BOSS_HP * Math.max(0, this.wave - 5) : 1) * OMW.hpScale(this.wave) * diff.hp * MAP.tough(this.wave, d.boss) * (d.boss ? OMW.bossShare(this.wave) : 1) * (this.woken ? OMW.WEALTH.hp : 1));
      const e = {
        id: this.nextEnemy++, type, def: d, boss: d.boss || null, lane: lane || 0, d: dist ? Math.max(dist, MAP.start(lane)) : MAP.start(lane), out: 0, rush: 1, rushT: 0, x: 0, y: 0,
        hp, maxHp: hp, baseHp: hp / diff.hp, shield: hp * ((d.shield || 0) + diff.shield), armor: d.armor * (1 + 0.14 * (this.wave - 1)),
        speed: d.speed * OMW.PACE * diff.speed * (1 - this.pk.mire) * (0.95 + this.rng.next() * 0.1),
        burnN: 0, burnT: 0, burnDps: 0, burnSrc: null, poisonN: 0, poisonT: 0, poisonDps: 0, poisonSrc: null, poisonMax: 60,
        chillT: 0, chillN: 0, slow: 0, frozen: 0, freezes: 0, freezeSrc: null, mark: 0, markGold: 0, infectT: 0, infectSrc: null, pyreT: 0,
        guard: false, hurry: false, holdT: 0, claim: 0, engaged: 0, gust: 0, gustT: 0, adapt: null, seen: {}, timer: 0, timer2: 0, haste: 0, phase: 0, dot: 0, numAcc: 0, flash: 0, dead: false
      };
      e.maxShield = e.shield; e.lent = 0; e.soaks = 0; e.armor0 = e.armor; e.wall = d.wall || 0; e.cover = null; e.struck = false; e.dash = 0; e.bolted = false; e.cast = 0;
      if (d.fly) e.speed *= MAP.length / MAP.flight(lane);
      this.place(e);
      this.enemies.push(e);
      if (e.boss) this.fx('boss', { type });
      return e;
    }

    /* ---------- effects API used by mutations ---------- */
    fx(k, o) { if (this.visual && this.fxq.length < LIMIT.fx) { o.k = k; this.fxq.push(o); } }
    synergy(name, x, y) {
      this.stats.syn[name] = (this.stats.syn[name] || 0) + 1;
      if (!this.visual || x === undefined) return;
      if (this.time - (this.lastLabel[name] === undefined ? -9 : this.lastLabel[name]) > 1.8) { this.lastLabel[name] = this.time; this.fx('label', { x, y, text: name }); }
    }
    enemiesNear(x, y, r, except) {
      const out = [], r2 = r * r;
      for (const e of this.enemies) if (!e.dead && e !== except && (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y) <= r2) out.push(e);
      return out;
    }
    gold(amount, tower) {
      amount = safe(amount);
      if (!amount) return;
      this.run.earned = safe(OMW.Run.earned(this.run) + amount); this.run.gift = Math.min(this.run.gift || 0, this.run.gold); this.run.gold = safe(this.run.gold + amount); OMW.Run.wealth(this.run);
      this.stats.gold += amount;
      if (this._earning) return;
      this._earning = true;
      this.bus.emit('onGoldEarned', this, { amount, tower });
      this._earning = false;
    }
    spend(n) { this.run.gold = Math.max(0, this.run.gold - n); }
    reduceCooldown(t, sec) {
      const r = this.rt(t);
      if (r.cd <= 0) return 0;
      const take = Math.min(sec, r.bank, r.cd);
      if (take <= 0.001) return 0;
      r.bank -= take; r.cd -= take;
      return take;
    }
    feedNearest(from, n) {
      let best = null, bd = 1e9;
      for (const t of this.run.towers) {
        if (t.type !== 'reactor' && t.type !== 'overload') continue;
        const q = (t.x - from.x) ** 2 + (t.y - from.y) ** 2;
        if (q < bd) { bd = q; best = t; }
      }
      if (!best) return false;
      this.addEnergy(best, n);
      return true;
    }
    addEnergy(t, n) {
      if (!this.active) return;
      const r = this.rt(t), s = this.stats4(t);
      n *= this.commander.energy || 1;
      r.energy = Math.min(s.ex.capacity * 2, r.energy + n);
      this.stats.energy += n;
      this.bus.emit('onEnergyGenerated', this, { tower: t, amount: n });
      if (r.energy >= s.ex.capacity && r.dcd <= 0) this.discharge(t, r, s);
    }
    discharge(t, r, s) {
      const all = t.type === 'overload';
      const targets = all ? this.enemies.filter(e => !e.dead).slice(0, 40) : this.inRange(t, s).slice(0, 3);
      const friends = this.neighbors(t);
      if (!targets.length && !friends.length) return;
      r.energy -= s.ex.capacity; r.dcd = 0.7; r.anim = 0.4;
      for (const o of friends) { const q = this.rt(o); q.boost = s.ex.boostDur; q.boostRate = s.ex.boostRate; q.boostDmg = s.ex.boostDmg; this.fx('arc', { x: t.x, y: t.y, x2: o.x, y2: o.y, c: '#4ac8ff' }); }
      for (const e of targets) { this.fx('bolt', { x: t.x, y: t.y, x2: e.x, y2: e.y, c: all ? '#e29bff' : '#7fd8ff' }); this.hit(t, e, s.damage * (all ? 1.5 : 1), s, { type: 'lightning' }); }
      if (all) { t.perm = Math.min(6, t.perm + s.ex.growth); this.fx('shake', { a: 4 }); }
      this.synergy(all ? 'Overload Discharge' : 'Overcharge', t.x, t.y);
      this.fx('hex', { x: t.x, y: t.y, r: all ? 3 : 1.6, c: all ? '#d06bff' : '#4ac8ff' });
      this.bus.emit('onEnergyGenerated', this, { tower: t, amount: 0, discharge: true });
    }

    /* ---------- barracks soldiers ---------- */
    /* the stretch of road nearest a barracks, where its soldiers stand */
    rally(t) {
      if (t.post) { const p = MAP.pos(t.post, {}); if (Math.hypot(p.x - t.x, p.y - t.y) <= this.reach(t) + 0.05) return t.post; }
      let best = 1, bd = 1e9;
      for (const [d, x, y] of MAP.spots) { const q = (x - t.x) ** 2 + (y - t.y) ** 2; if (q < bd - 1e-9) { bd = q; best = d; } }
      return best;
    }
    /* how far from the barracks its soldiers may be posted */
    reach(t) { return this.stats4(t).range + 1.6; }
    /* the player plants a squad's flag: on the road and inside the barracks' circle, nowhere else */
    postSquad(t, x, y) {
      const far = this.reach(t);
      let best = 0, bd = 1e9;
      for (const [d, a, b] of MAP.spots) { if (Math.hypot(a - t.x, b - t.y) > far) continue; const q = (a - x) ** 2 + (b - y) ** 2; if (q < bd - 1e-9) { bd = q; best = d; } }
      if (!best || bd > 0.8 * 0.8) return false; /* only the road inside the circle takes a flag; .8 of a tile is a finger's breadth */
      t.post = best;
      if (this.active) { const r = this.rt(t); r.rally = best; for (const m of r.squad) m.target = null; }
      this.fx('heroflag', { ...MAP.pos(best, {}), c: OMW.TOWERS[t.type].color });
      return true;
    }
    /* each soldier's own spot: staggered along the road, alternating sides */
    post(d, i, out) {
      const step = [0, -0.4, 0.4, -0.8, 0.8, -1.2, 1.2][i % 7], n = d < 0 && MAP.named(d), at = d < 0 ? MAP.name(n.lane, Math.max(0.8, Math.min(MAP.road(n.lane).len, n.q + step))) : Math.max(0.8, Math.min(MAP.length - 0.3, d + step));
      const q = MAP.pos(d < 0 ? at - 0.1 : Math.min(MAP.length, at + 0.1), {});
      MAP.pos(at, out);
      const dx = q.x - out.x, dy = q.y - out.y, len = Math.hypot(dx, dy) || 1, side = i % 2 ? 0.17 : -0.17;
      out.x -= dy / len * side; out.y += dx / len * side;
      return out;
    }
    /* Who fights whom, for soldiers and the commander alike: one each. An enemy beyond their number walks on. Whoever finds nobody free
       joins in on a boss, else on the foremost, and leaves again for the next free enemy as long as somebody stays. */
    stepSquads(dt) {
      for (const e of this.enemies) { e.claim = 0; e.engaged = 0; e.near = 0; }
      const lord = this.hero; if (!lord.dead && lord.target && !lord.target.dead) lord.target.claim++;
      const squads = [];
      for (const t of this.run.towers) if (OMW.TOWERS[t.type].kind === 'guard') squads.push(t);
      squads.push(...this.camps);
      if (!squads.length) return;
      for (const t of squads) for (const m of this.rt(t).squad) if (m.target && !m.target.dead && !m.dead) m.target.claim++;
      const goal = {};
      for (const t of squads) {
        const r = this.rt(t), s = this.stats4(t);
        if (r.rally === undefined) r.rally = this.rally(t);
        const list = this.inRange(t.camp ? t : MAP.pos(r.rally, {}), s).filter(e => e.out >= 0.8); /* a squad guards the ground where it stands, however far back its barracks lies */
        while (!t.camp && r.squad.length < s.ex.guards) { r.squad.push({ x: t.x, y: t.y + 0.25, hp: 1, dead: false, respawn: 0, target: null, engaged: false, swing: 0, face: 1, wait: 0.15 * r.squad.length, tough: 1 });
          if (this.time < 0.2) { const m = r.squad[r.squad.length - 1]; this.post(r.rally, r.squad.length - 1, m); m.wait = 0; } } /* already on duty when the wave begins */
        for (let i = 0; i < r.squad.length; i++) {
          const m = r.squad[i];
          m.tough = s.ex.holdDur / 0.8 * (1 + this.pk.drill); m.engaged = false; m.moving = false;
          if (m.swing > 0) m.swing -= dt;
          if (m.dead) {
            if ((m.respawn -= dt) > 0) continue;
            m._way = null; m.dead = false; m.hp = 1; m.x = t.x; m.y = t.y + 0.25;
          }
          if (m.wait > 0) { m.wait -= dt; continue; }
          if (m.target && (m.target.dead || !list.includes(m.target))) m.target = null;
          /* spread out: leave a shared enemy as soon as a free one is in reach */
          if (!m.target || m.target.claim > 1) {
            let free = null, any = null;
            for (const e of list) { if (!any || (e.boss ? !any.boss : !any.boss && e.d > any.d)) any = e; if (!e.claim && (!free || (e.boss ? !free.boss : !free.boss && e.d > free.d))) free = e; } /* somebody always steps up to a boss first */
            const next = free || m.target || any;
            if (next !== m.target) { if (m.target) m.target.claim--; if (next) next.claim++; m.target = next; }
          }
          const e = m.target;
          if (e) { const n = e.near = (e.near || 0) + 1; MAP.pos(Math.min(MAP.length, e.d + [0.36, 0.54, 0.4][n % 3] * (e.boss ? 1.4 : 1)), goal, e.lane); goal.y += [-0.26, 0.04, 0.32][n % 3] * (e.boss ? 1.25 : 1); } /* in its way, each with room for the blade */
          else this.post(r.rally, i, goal);
          MAP.stride(m, goal, 1.8 * dt, this.run.towers); /* straight across country */
          if (e && (e.x - m.x) ** 2 + (e.y - m.y) ** 2 <= (e.boss ? 0.8 : 0.45)) {
            m.engaged = true; e.engaged++;
            if (Math.abs(e.x - m.x) > 0.02) m.face = e.x < m.x ? -1 : 1;
            e.holdT = Math.max(e.holdT, 0.1); /* bosses stop and fight as well */
          } else if (!e) m.hp = Math.min(1, m.hp + 0.35 * dt);
        }
      }
      /* enemies strike back, sharing their blows between the soldiers around them */
      for (const t of squads) for (const m of this.rt(t).squad) {
        const e = m.target;
        if (m.dead || !m.engaged || e.frozen > 0) continue;
        m.hp -= (e.boss ? OMW.BOSS_HIT : OMW.HORDE.blow * (0.11 + 0.08 * e.def.leak) / e.engaged) * this.diff.bite * dt / OMW.BREATH / m.tough; /* a boss sweeps them all at once */
        if (m.hp <= 0) { m.dead = true; m.respawn = 6; m.target = null; m.engaged = false; this.fx('clash', { x: m.x, y: m.y, x2: t.x, y2: t.y, c: '#ff5a5a' }); }
      }
    }

    /* a skeleton starts at the stretch of road nearest the gate that its shrine can see, and walks back to the portal */
    raise(t, s) {
      if (this.minions.length >= 40) return;
      const p = {}, s2 = s.range * s.range;
      let d = -1;
      for (let q = MAP.length; q > 0; q -= 0.25) { MAP.pos(q, p); if ((p.x - t.x) ** 2 + (p.y - t.y) ** 2 <= s.range * s.range) { d = q; break; } }
      if (MAP.sides.length > 1) { /* they set out on whichever roads the shrine can see, in turn */
        const see = []; MAP.sides.forEach((s, n) => { if (OMW.shares(this.wave)[n + 1]) for (let q = s.len; q > 0; q -= 0.25) { MAP.pos(MAP.name(n + 1, q), p); if ((p.x - t.x) ** 2 + (p.y - t.y) ** 2 <= s2) { see.push([s.start + q, n + 1]); break; } } }); if (d >= 0) see.push([d, 0]); if (!see.length) return;
        const [at, on] = see[this.minions.length % see.length], m = { d: at, lane: on, x: 0, y: 0, tower: t, dmg: s.damage * s.ex.skull, ex: s.ex }; MAP.pos(at, m, on); this.minions.push(m); this.synergy('Raise Dead', t.x, t.y); return;
      }
      let lane = 0; if (d < 0 && MAP.side) for (let q = MAP.side.len; q > 0; q -= 0.25) { MAP.pos(-q, p); if ((p.x - t.x) ** 2 + (p.y - t.y) ** 2 <= s.range * s.range) { d = MAP.side.start + q; lane = 1; break; } }
      if (!lane && d >= 0 && MAP.side && MAP.side.exit && OMW.rift(this.wave) && this.minions.length % 2) for (let q = MAP.side.len; q > 0; q -= 0.25) { MAP.pos(MAP.side.start + q, p, 1); if ((p.x - t.x) ** 2 + (p.y - t.y) ** 2 <= s.range * s.range) { d = MAP.side.start + q; lane = 1; break; } } /* towards the other rift, if its road is in reach too */
      if (d < 0) return;
      if (!lane && OMW.rift(this.wave) && d >= MAP.side.join) lane = this.minions.length % 2; /* they march on both rifts */
      const m = { d, lane, x: 0, y: 0, tower: t, dmg: s.damage * s.ex.skull, ex: s.ex };
      MAP.pos(d, m, lane);
      this.minions.push(m);
      this.synergy('Raise Dead', t.x, t.y);
    }
    stepMinions(dt) {
      for (const m of this.minions) {
        m.d -= 1.3 * dt;
        if (m.d <= MAP.start(m.lane)) { m.done = true; continue; }
        MAP.pos(m.d, m, m.lane);
        if (!this.enemiesNear(m.x, m.y, 0.4).length) continue;
        m.done = true;
        const x = m.ex; if (m.moth) this.fx('moonburst', { x: m.x, y: m.y, r: x.radius });
        this.explode({ x: m.x, y: m.y, radius: x.radius, dmg: m.dmg, tower: m.hero ? null : m.tower, fromTower: !m.hero, hero: m.hero, delay: 0, bare: m.moth, color: OMW.TOWERS[m.tower.type].color, poison: x.poison, poisonDps: x.poison ? x.poisonDps + this.wave * 0.2 : 0 });
      }
      this.minions = this.minions.filter(m => !m.done);
    }

    applyPoison(e, n, dps, tower, dur, spread) {
      if (e.dead || n <= 0) return;
      const s = tower && tower.type ? OMW.TOWERS[tower.type].ex : null;
      e.poisonMax = Math.max(e.poisonMax, (tower && tower._pmax) || (s && s.poisonMax) || 60);
      e.poisonN = Math.min(e.poisonMax, e.poisonN + n);
      e.poisonDps = safe(Math.max(e.poisonDps, dps));
      e.poisonT = Math.max(e.poisonT, dur || 6);
      e.poisonSrc = tower || e.poisonSrc;
      this.bus.emit('onPoison', this, { enemy: e, tower, stacks: n, spread });
    }
    applyBurn(e, n, dps, tower, spread) {
      if (e.dead || n <= 0) return;
      const max = (tower && tower._bmax) || (tower && tower.type && OMW.TOWERS[tower.type].ex.burnMax) || 20;
      e.burnN = Math.min(Math.max(max, e.burnN), e.burnN + n);
      e.burnDps = safe(Math.max(e.burnDps, dps));
      e.burnT = 3.2;
      e.burnSrc = tower || e.burnSrc;
      this.bus.emit('onBurn', this, { enemy: e, tower, stacks: n, spread });
    }
    applyChill(e, slow, tower, need, dur) {
      if (e.dead) return;
      e.chillT = 2.2;
      e.slow = clamp(Math.max(e.slow, slow * (e.boss ? 0.5 : 1)), 0, 0.75);
      if (e.frozen > 0) return;
      if (++e.chillN >= need) {
        e.chillN = 0;
        const d = dur * (e.boss ? 0.35 : 1) * Math.pow(0.82, e.freezes);
        if (d < 0.12) return;
        e.frozen = d; e.freezes++; e.freezeSrc = tower;
        this.fx('freeze', { x: e.x, y: e.y });
        this.bus.emit('onFreeze', this, { enemy: e, tower });
      }
    }
    infect(e, tower) { e.infectT = 5; e.infectSrc = tower; }

    explode(o) {
      o.dmg = safe(o.dmg);
      if (!o.chain) o.chain = { n: 0 };
      if (o.chain.n >= LIMIT.chain) return;
      o.delay = o.delay === undefined ? 0.08 : o.delay;
      if (this.booms.length >= LIMIT.queue) { const l = this.booms[this.booms.length - 1]; l.dmg = safe(l.dmg + o.dmg * 0.5); return; }
      this.booms.push(o);
    }
    runBoom(o) {
      if (o.chain.n >= LIMIT.chain) return;
      o.chain.n++;
      this.stats.maxChain = Math.max(this.stats.maxChain, o.chain.n);
      this.stats.explosions++;
      const doom = this.mut('doomsday') ? Math.min(OMW.DOOM, 1 + 0.05 * this.counters.explosions) : 1;
      this.counters.explosions++;
      const dmg = safe(o.dmg * doom), radius = Math.min(3.5, o.radius);
      const hit = this.enemiesNear(o.x, o.y, radius + 0.15);
      if (!o.bare) this.fx('boom', { x: o.x, y: o.y, r: radius, c: o.color || '#ff9a3a', soft: o.soft });
      if (radius > 1.8) this.fx('shake', { a: 5 });
      for (const e of hit) {
        if (o.poison) this.applyPoison(e, o.poison, o.poisonDps, o.tower, 5, true);
        if (o.burn) this.applyBurn(e, o.burn, o.burnDps, o.tower, true);
        if (o.chill) for (let i = 0; i < o.chill; i++) this.applyChill(e, 0.3, o.tower, 3, 0.9);
        if (o.infect) this.infect(e, o.infect);
      }
      this.bus.emit('onExplosion', this, { x: o.x, y: o.y, radius, dmg: o.dmg, tower: o.tower, chain: o.chain, hit, echoed: o.echoed, fromTower: o.fromTower, color: o.color });
      for (const e of hit) if (!e.dead) this.damage(e, dmg, { tower: o.tower, type: 'explosion', chain: o.chain, loot: o.loot, hero: o.hero });
    }

    damage(e, amt, info) {
      if (e.dead || !(amt > 0)) return 0;
      const type = info.type;
      /* poison and fire bite harder into toughened foes, so ailment builds keep pace on higher risk levels */
      if (this.diff.risk > 1) {
        if (info.dot) amt *= Math.pow(this.diff.risk, MAP.def.dot === undefined ? OMW.RISK_DOT : MAP.def.dot); /* a long road gives them time enough */
        /* soldiers who pin a foe find the gaps in its armour */
        else if ((e.holdT > 0 && !e.boss) || (this.run.commander === 'marshal' && info.type === 'physical')) amt *= Math.pow(this.diff.risk, OMW.RISK_HELD);
        /* cold makes toughened foes brittle; sunbeams focus well enough on their own */
        else if (e.chillT > 0 || e.frozen > 0 || e.infectT > 0) amt *= Math.pow(this.diff.risk, type === 'light' ? OMW.RISK_LIGHT : type === 'blood' ? OMW.RISK_BLOOD : e.chillT > 0 || e.frozen > 0 ? OMW.RISK_COLD : 0);
      }
      for (const [m, n] of this.muts) if (m.taken) amt *= m.taken(this, e, info, n);
      if (this.commander.taken) amt *= this.commander.taken(this, e, info);
      if (e.guard) amt *= 0.75;
      if (e.cover && !e.cover.dead && e.cover.wall > 0) { const w = e.cover; w.struck = true; amt *= OMW.COVERED; if (type === 'explosion' && w === e && (w.wall -= 0.7) <= 0) this.breakWall(w); }
      if (e.adapt === type) amt *= 0.6;
      if (e.out < this.haze) amt *= 0.5;
      if (this.learn === type) amt *= 1 - this.learnt;
      if (!info.dot) {
        /* a beam delivers one hit in slices, so each slice meets the same share of the armour */
        let armor = (e.armor - (info.pierce || 0)) * (info.share === undefined ? 1 : info.share);
        if (armor > 0) amt = Math.max(amt * 0.2, amt - armor);
        if (info.share === undefined) e.flash = 0.1;
      }
      amt = safe(amt);
      const before = e.hp + e.shield;
      let rest = amt;
      if (e.shield > 0) {
        const k = type === 'lightning' ? 2 : 1;
        const soak = Math.min(e.shield, rest * k);
        e.shield -= soak; rest -= soak / k; e.lent = Math.max(0, e.lent - soak); e.soaks++;
      }
      e.hp -= rest;
      const dealt = Math.min(amt, before);
      if (info.hero) this.stats.heroDmg = safe(this.stats.heroDmg + dealt);
      const t = info.tower;
      if (t) {
        const rec = this.stats.dmgByTower[t.id] || (this.stats.dmgByTower[t.id] = { type: t.type, dmg: 0 });
        rec.dmg = safe(rec.dmg + dealt);
        t.dealt = safe((t.dealt || 0) + dealt);
      }
      this.stats.dmgByType[type] = safe((this.stats.dmgByType[type] || 0) + dealt);
      if (e.boss === 'colossus' && type === 'explosion') e.armor = Math.max(e.armor0 * 0.3, e.armor - e.armor0 * 0.05);
      if (e.boss === 'devourer') e.seen[type] = (e.seen[type] || 0) + dealt;
      if (info.dot) e.numAcc += amt; else if (info.share === undefined) this.fx('num', { x: e.x, y: e.y, v: amt, crit: info.crit, c: info.crit ? '#ffe36b' : '#fff' });
      if (e.hp <= 0) this.kill(e, info, -e.hp);
      else if (e.def.bolt && !e.bolted) { e.bolted = true; e.dash = e.def.bolt; this.fx('bolted', { x: e.x, y: e.y }); }
      return dealt;
    }

    breakWall(e) { e.wall = 0; this.fx('ring', { x: e.x, y: e.y, r: e.def.cover, c: '#ffd88a' }); this.fx('label', { x: e.x, y: e.y, text: 'Shield broken' }); }
    kill(e, info, excess) {
      e.dead = true;
      this.stats.kills++; if (info.hero) this.stats.heroKills++;
      OMW.Hero.fell(this, e, info);
      const t = info.tower;
      if (t) t.kills = (t.kills || 0) + 1;
      let g = (1 + this.pk.bounty) * e.def.bounty * OMW.BOUNTY * this.diff.gold * (1 + 0.025 * (this.wave - 1)) + (e.mark > 0 ? e.markGold : 0);
      if (info.loot) g += 2;
      g *= !e.boss ? OMW.HORDE.pay : OMW.twins(this.wave) || this.diffId === 'nightmare' ? 0.5 : 1; /* three times the enemies, the same gold for the wave */
      this.goldFrac += g;
      const whole = Math.floor(this.goldFrac);
      if (whole) { this.goldFrac -= whole; this.gold(whole, t); }
      if (e.mark > 0) this.fx('coin', { x: e.x, y: e.y });
      this.fx('die', { x: e.x, y: e.y, c: e.def.color, s: e.def.size, boss: !!e.boss, type: e.type, e });
      if (e.def.split) for (let i = 0; i < e.def.split; i++) this.spawn('shard', Math.max(0, e.d - i * 0.35));
      this.bus.emit('onKill', this, { enemy: e, tower: t, type: info.type, dot: info.dot, excess, overflow: info.overflow, chain: info.chain });
    }

    hit(t, e, dmg, s, opts = {}) {
      if (!e || e.dead) return;
      const type = opts.type || 'physical';
      let crit = !!opts.forceCrit || this.rng.next() < s.crit;
      if (type === 'lightning' && this.mut('superconductor') && (e.chillT > 0 || e.frozen > 0)) crit = true;
      if (crit) {
        dmg *= s.critMul;
        if (s.crit > 1 && this.rng.next() < s.crit - 1) dmg *= 2;
      }
      this.damage(e, dmg, { tower: t, type, crit, pierce: s.ex.armorPen, chain: opts.chain });
      this.bus.emit('onHit', this, { enemy: e, tower: t, damage: dmg });
      if (crit) { this.stats.crits++; this.bus.emit('onCriticalHit', this, { enemy: e, tower: t }); }
      return crit;
    }

    /* beams: the crit roll and on-hit triggers happen once when the beam connects; the damage then
       streams into the target for one attack cycle. If it dies early, what is left moves on. */
    beamLink(t, e, dmg, s) {
      let crit = this.rng.next() < s.crit;
      if (this.mut('superconductor') && (e.chillT > 0 || e.frozen > 0)) crit = true;
      if (crit) {
        dmg *= s.critMul;
        if (s.crit > 1 && this.rng.next() < s.crit - 1) dmg *= 2;
      }
      return { e, total: dmg, left: dmg, crit, shown: 0 };
    }
    stepBeams(dt) {
      for (const b of this.beams) {
        const t = b.tower, frac = Math.min(1, dt / Math.max(dt, b.dur - b.t));
        b.t += dt; b.numT += dt;
        const flush = b.numT >= 0.3 || b.t >= b.dur - 1e-9;
        if (flush) b.numT = 0;
        for (let i = 0; i < b.nodes.length; i++) {
          const n = b.nodes[i];
          if (n.e.dead) {
            const from = i ? b.nodes[i - 1].e : t, reach = i ? 2.2 : b.s.range;
            let next = null, nd = reach * reach;
            for (const e of this.enemies) if (!e.dead && e.x >= -0.4 && !b.nodes.some(o => o.e === e)) { const q = (e.x - from.x) ** 2 + (e.y - from.y) ** 2; if (q <= nd) { nd = q; next = e; } }
            if (!next) continue;
            n.e = next; n.shown = 0;
          }
          const d = n.left * frac;
          n.left -= d;
          const e = n.e;
          n.shown += this.damage(e, d, { tower: t, type: 'lightning', crit: n.crit, pierce: b.s.ex.armorPen, share: d / n.total });
          if (n.shown > 0 && (flush || e.dead)) { this.fx('num', { x: e.x, y: e.y, v: n.shown, crit: n.crit, c: n.crit ? '#ffe36b' : '#fff' }); n.shown = 0; }
        }
      }
      this.beams = this.beams.filter(b => b.t < b.dur - 1e-9);
    }

    inRange(t, s) {
      const kind = (OMW.TOWERS[t.type] || { kind: 'guard' }).kind, low = kind === 'mortar' || kind === 'guard'; /* shells and soldiers stay on the ground */
      const r2 = s.range * s.range, m2 = s.minRange * s.minRange, out = [];
      for (const e of this.enemies) {
        if (e.dead || e.x < -0.4 || (low && e.def.fly) || (kind === 'guard' && e.def.free)) continue;
        const q = (e.x - t.x) ** 2 + (e.y - t.y) ** 2;
        if (q <= r2 && q >= m2) out.push(e);
      }
      return out;
    }
    pickTarget(t, list) {
      const mode = t.target || OMW.TOWERS[t.type].target;
      /* a jet does not flit about: Plaguefire stays with its victim until the poison has taken */
      const held = OMW.TOWERS[t.type].kind === 'plaguefire' ? this.rt(t)._aim : null;
      let best = null, score = -Infinity;
      for (const e of list) {
        let v;
        if (mode === 'strong') v = e.hp + e.shield + e.d * 0.001;
        else if (mode === 'healthy') v = (e.poisonN < 8 ? 1000 - e.poisonN * 50 + (e === held ? 1000 : 0) : 0) + e.d;
        else if (mode === 'unmarked') v = (e.mark > 0 ? 0 : 1000) + e.d;
        else if (mode === 'uninfected') v = (e.infectT > 0 ? 0 : 1000) + e.d;
        else if (mode === 'last') v = -e.d;
        else if (mode === 'close') v = -((e.x - t.x) ** 2 + (e.y - t.y) ** 2);
        else v = e.d;
        if (v > score) { score = v; best = e; }
      }
      return best;
    }

    /* ---------- tower actions ---------- */
    attack(t, r, s, target, list, echo) {
      const def = OMW.TOWERS[t.type], ex = s.ex, kind = def.kind;
      const shot = { dmg: s.damage, golden: false };
      t._pmax = ex.poisonMax; t._bmax = ex.burnMax;
      if (kind === 'mortar') {
        if (r.charge > 0) { shot.dmg *= 1 + 0.05 * r.charge; ex.radius *= 1 + Math.min(1, 0.025 * r.charge); this.synergy('Siege Choir Volley', t.x, t.y); if (!echo) r.charge = 0; }
        if (ex.ammo) {
          if (this.run.gold >= ex.ammo) { this.spend(ex.ammo); shot.dmg *= 1 + Math.min(4, this.run.gold * ex.wealth); shot.golden = true; }
          else shot.dmg *= 0.4;
        }
      }
      r.anim = 0.18;
      if (target) r.angle = Math.atan2(target.y - t.y, target.x - t.x);
      this.bus.emit('onAttack', this, { tower: t, target, shot, echo });
      const color = def.color;
      if (target && (kind === 'flame' || kind === 'plaguefire' || t.type === 'cyclone' || t.type === 'blizzard')) { r._aim = target; r._shot = this.time; r._pause = s.cooldown; } /* for the picture only: the jet stays lit between two hits */
      const fire = (e, speed, extra) => this.shots.push(Object.assign({ x: t.x, y: t.y, tx: e.x, ty: e.y, target: e, speed, tower: t, s, dmg: shot.dmg, kind, c: shot.golden ? '#ffd24a' : color }, extra));

      if (kind === 'bolt') {
        if (r.last === target.id) r.ramp = Math.min(ex.rampMax, r.ramp + 1); else { r.ramp = 0; r.last = target.id; }
        shot.dmg *= 1 + r.ramp * ex.ramp;
        fire(target, 15);
        /* split arrows: the others in range, the furthest along first, get an arrow each */
        if (ex.split) for (const o of list.filter(e => e !== target).sort((a, b) => b.d - a.d).slice(0, ex.split)) fire(o, 15, { dmg: shot.dmg * OMW.SPLIT, side: true });
      } else if (kind === 'flame' || kind === 'plaguefire' || kind === 'frost' || kind === 'venom' || kind === 'midas') {
        fire(target, kind === 'midas' ? 11 : kind === 'venom' ? 10 : 9);
      } else if (kind === 'mortar') {
        /* one shell from every tube, one tube after the other, each at a foe of its own: first those the blasts so far do not reach, then the rest */
        const aims = [target], tubes = ex.tubes || 1, flight = ex.tubes ? 1 : 0.7;
        if (tubes > 1) {
          const rest = list.filter(e => e !== target).sort((a, b) => b.d - a.d);
          for (const apart of [ex.radius, 0]) for (const e of rest) if (aims.length < tubes && !aims.includes(e) && aims.every(o => (o.x - e.x) ** 2 + (o.y - e.y) ** 2 >= apart * apart)) aims.push(e);
        }
        aims.forEach((e, i) => {
          const wait = i * 0.13, v = e.frozen > 0 ? 0 : e.speed * (1 - (e.chillT > 0 ? e.slow : 0)) * (e.gustT > 0 ? 1 - e.gust : 1), p = MAP.pos(Math.min(MAP.length, e.d + v * (flight + wait)), {}, e.lane);
          this.shots.push({ x: t.x, y: t.y, sx: t.x, sy: t.y, tx: p.x, ty: p.y, t: -wait, flight, tower: t, s, dmg: shot.dmg * (i ? OMW.SHELL : 1), kind, tube: i, side: i > 0, c: shot.golden ? '#ffd24a' : ex.field ? def.color : '#ff8a5a' });
        });
      } else if (kind === 'chain' || kind === 'overload') {
        const seen = new Set(); let cur = target, px = t.x, py = t.y, dmg = shot.dmg, left = ex.chains, hits = 0, crits = 0;
        const links = [];
        while (cur && hits < Math.min(24, 1 + left)) {
          seen.add(cur.id);
          px = cur.x; py = cur.y;
          const link = this.beamLink(t, cur, dmg, s);
          links.push(link);
          this.bus.emit('onHit', this, { enemy: cur, tower: t, damage: link.total });
          if (link.crit) { this.stats.crits++; this.bus.emit('onCriticalHit', this, { enemy: cur, tower: t }); if (crits < 4) { left += ex.critChains; crits++; } }
          hits++; dmg *= Math.min(1, ex.falloff);
          let next = null, nd = 2.2 * 2.2;
          for (const e of this.enemies) if (!e.dead && !seen.has(e.id)) { const q = (e.x - px) ** 2 + (e.y - py) ** 2; if (q < nd) { nd = q; next = e; } }
          cur = next;
        }
        /* arcs with nowhere left to jump surge back into the toughest foe on the line */
        const spare = Math.min(8, 1 + ex.chains - hits);
        if (spare > 0) { const top = links.reduce((a, b) => (b.e.maxHp > a.e.maxHp ? b : a)); top.total = safe(top.total * (1 + OMW.SURGE * spare)); }
        if (this.beams.length < LIMIT.chain) this.beams.push({ tower: t, s, t: 0, dur: s.cooldown, numT: 0, nodes: links, c: color });
        this.fx('zap', {});
        if (kind === 'overload') this.addEnergy(t, Math.min(4, hits));
      } else if (kind === 'storm') {
        let pool = list.slice(), again = 1;
        for (let i = 0; i < ex.strikes; i++) {
          if (!pool.length) { pool = list.filter(e => !e.dead); again = OMW.RESTRIKE; if (!pool.length) break; } /* spare bolts strike the same foes again, weaker */
          const e = pool.splice(this.rng.int(pool.length), 1)[0];
          const wasFrozen = e.frozen > 0;
          this.fx('storm', { x: e.x, y: e.y });
          this.hit(t, e, shot.dmg * again, s, { type: 'lightning', forceCrit: wasFrozen });
          if (wasFrozen) {
            this.synergy('Forked Ice', e.x, e.y);
            for (const o of this.enemiesNear(e.x, e.y, 1.3, e).slice(0, 3)) { this.fx('bolt', { x: e.x, y: e.y, x2: o.x, y2: o.y, c: '#9fe6ff' }); this.hit(t, o, shot.dmg * 0.45, s, { type: 'lightning' }); this.applyChill(o, ex.slow, t, ex.freezeNeed, ex.freezeDur); }
          }
          this.applyChill(e, ex.slow, t, ex.freezeNeed, ex.freezeDur);
        }
      } else if (kind === 'drain' || kind === 'spores') {
        const drain = target.hp * ex.pct * (target.boss ? 0.3 : 1);
        this.fx('drain', { x: target.x, y: target.y, x2: t.x, y2: t.y, c: color });
        this.infect(target, t);
        if (kind === 'spores') this.applyChill(target, ex.slow, t, ex.freezeNeed, ex.freezeDur);
        this.hit(t, target, shot.dmg + drain, s, { type: 'blood' });
      } else if (kind === 'guard') {
        for (const m of r.squad) {
          const e = m.target;
          if (!m.engaged || !e || e.dead) continue;
          m.swing = 0.22;
          if (ex.bounty) { e.mark = 9; e.markGold = Math.max(e.markGold, ex.bounty); }
          this.fx('clash', { x: e.x, y: e.y, x2: t.x, y2: t.y, c: color });
          this.hit(t, e, shot.dmg, s, { type: 'physical' });
        }
      } else if (kind === 'ray') {
        const aim = [target].concat(list.filter(e => e !== target).sort((a, b) => b.d - a.d)).slice(0, ex.rays);
        const heat = {};
        for (const e of aim) {
          const n = heat[e.id] = Math.min(ex.focusMax, r.heat[e.id] === undefined ? 0 : r.heat[e.id] + 1);
          this.fx('ray', { x: t.x, y: t.y, x2: e.x, y2: e.y, c: color, w: n / Math.max(1, ex.focusMax), life: s.cooldown });
          if (ex.slow) this.applyChill(e, ex.slow, t, ex.freezeNeed, ex.freezeDur);
          if (ex.burn) this.applyBurn(e, ex.burn, ex.burnDps * (1 + s.add * 0.5) * Math.sqrt(s.mul), t);
          this.hit(t, e, shot.dmg * (1 + n * ex.focus), s, { type: 'light' });
        }
        r.heat = heat;
      } else if (kind === 'gust') {
        this.fx('gust', { x: t.x, y: t.y, r: s.range, c: color });
        for (const e of list) {
          this.hinder(e, ex.gust, 2);
          if (ex.burn) this.applyBurn(e, ex.burn, ex.burnDps * (1 + s.add * 0.5) * Math.sqrt(s.mul), t);
          if (ex.slow) this.applyChill(e, ex.slow, t, ex.freezeNeed, ex.freezeDur);
          this.hit(t, e, shot.dmg, s, { type: 'wind' });
        }
      } else if (kind === 'bone') {
        fire(target, 9);
      } else if (kind === 'pulse') {
        let any = 0;
        for (const o of this.neighbors(t)) if (OMW.TOWERS[o.type].kind !== 'pulse') any += this.reduceCooldown(o, ex.rewind);
        if (any) this.synergy('Rewind', t.x, t.y);
        if (ex.stasis) for (const e of list) { e.chillT = 1.5; e.slow = Math.max(e.slow, e.boss ? 0.2 : 0.4); }
        if (ex.halt) { /* time stops: they stand where they are, and the stroke strikes them */
          this.fx('timestop', { x: t.x, y: t.y, r: s.range });
          for (const e of list) { e.halt = ex.halt * (e.boss ? 0.3 : 1); this.hit(t, e, shot.dmg, s, { type: 'light' }); }
        } else this.fx('pulse', { x: t.x, y: t.y });
      }
      this.bus.emit('onTowerActivation', this, { tower: t, echo });
    }

    /* frozen ground: whoever stands on it stays slow, and is bitten by the cold every 0.6 s; it never freezes anyone solid by itself. Lava and poison give one more stack each time */
    stepFields(dt) {
      for (const f of this.fields) {
        f.left -= dt; if ((f.beat -= dt) > 0) continue; f.beat += 0.6;
        for (const e of this.enemiesNear(f.x, f.y, f.r)) if (e.def.fly) continue; else if (f.ground === 'fire') this.applyBurn(e, 1, f.dps, f.tower, true); else if (f.ground === 'venom') this.applyPoison(e, 1, f.dps, f.tower, 6, true); else { e.chillT = Math.max(e.chillT, 0.9); e.slow = clamp(Math.max(e.slow, f.slow * (e.boss ? 0.5 : 1)), 0, 0.75); this.damage(e, f.dmg, { tower: f.tower, type: 'frost', dot: true }); }
      }
      if (this.fields.length) this.fields = this.fields.filter(f => f.left > 0);
    }
    land(p) {
      const t = p.tower, s = p.s, ex = s.ex;
      let e = p.target;
      if (p.kind === 'mortar') {
        const radius = ex.radius * (p.side ? OMW.SHELL_SIZE : 1);
        if (ex.field) { /* ice, lava or poison: it takes hold of all it reaches, and stays on the ground */
          const near = this.enemiesNear(p.tx, p.ty, radius + 0.15).filter(o => !o.def.fly), soak = 1 + s.add * 0.5, dps = (ex.burnDps || ex.poisonDps || 0) * soak * Math.sqrt(s.mul);
          this.fx('impact', { x: p.tx, y: p.ty, kind: { frost: 'icebomb', venom: 'flaskbreak', fire: 'mortar' }[ex.ground], r: radius, life: ex.field });
          for (const o of near) { if (ex.slow) this.applyChill(o, ex.slow, t, ex.freezeNeed, ex.freezeDur); if (ex.burn) this.applyBurn(o, ex.burn, dps, t); if (ex.poison) this.applyPoison(o, ex.poison, dps, t, ex.poisonDur); }
          if (this.fields.length > 14) this.fields.shift(); this.fields.push({ x: p.tx, y: p.ty, r: radius, left: ex.field, life: ex.field, beat: 0.6, dmg: p.dmg * ex.fieldDmg, dps, ground: ex.ground, slow: ex.slow, tower: t });
        } else this.fx('impact', { x: p.tx, y: p.ty, kind: 'mortar', r: radius, gold: t.type === 'goldcannon' });
        this.explode({ x: p.tx, y: p.ty, radius, soft: !!ex.field && ex.ground !== 'fire', dmg: p.dmg * (this.rng.next() < s.crit ? s.critMul : 1), tower: t, delay: 0, fromTower: true, color: p.c, loot: ex.loot });
        return;
      }
      if (!e || e.dead) e = this.enemiesNear(p.tx, p.ty, 0.8)[0];
      if (!e) return;
      this.fx('impact', { x: e.x, y: e.y, kind: p.kind });
      if (p.kind === 'bone') { this.hit(t, e, p.dmg, s, { type: 'death' }); if (e.boss) { const r = this.rt(t); if (++r.souls >= s.ex.souls) { r.souls = 0; this.raise(t, s); } } if (ex.poison) this.applyPoison(e, ex.poison, ex.poisonDps + this.wave * 0.2, t, ex.poisonDur); }
      if (p.kind === 'bolt') {
        const own = OMW.TOWERS[t.type].fused, near = own && ex.leap && !p.side ? this.enemiesNear(e.x, e.y, 1.7, e).slice(0, ex.leap) : [];
        this.hit(t, e, p.dmg * (own && ex.brittle && e.frozen > 0 ? 1 + ex.brittle : 1), s, { type: 'physical' });
        if (own && ex.burn) this.applyBurn(e, ex.burn, ex.burnDps * (1 + s.add * 0.5) * Math.sqrt(s.mul), t);
        if (own && ex.slow) this.applyChill(e, ex.slow, t, ex.freezeNeed, ex.freezeDur);
        if (own && ex.poison) { this.applyPoison(e, ex.poison, ex.poisonDps * (1 + s.add * 0.6) * Math.sqrt(s.mul), t, ex.poisonDur); if (e.poisonN >= ex.spill) for (const o of this.enemiesNear(e.x, e.y, 1.1, e).slice(0, 3)) this.applyPoison(o, 1, ex.poisonDps, t, ex.poisonDur, true); }
        for (const o of near) { this.fx('bolt', { x: e.x, y: e.y, x2: o.x, y2: o.y, c: '#b9a4ff' }); this.hit(t, o, p.dmg * ex.leapDmg, s, { type: 'lightning' }); }
      }
      else if (p.kind === 'midas') { e.mark = 9; e.markGold = Math.max(e.markGold, ex.bounty); this.hit(t, e, p.dmg, s, { type: 'gold' }); }
      else if (p.kind === 'flame' || p.kind === 'plaguefire') {
        this.applyBurn(e, ex.burn, ex.burnDps * (1 + s.add * 0.5) * Math.sqrt(s.mul), t);
        if (p.kind === 'plaguefire') this.applyPoison(e, ex.poison, ex.poisonDps * (1 + s.add * 0.5) * Math.sqrt(s.mul), t, ex.poisonDur);
        if (this.rng.next() < ex.spread) { const o = this.enemiesNear(e.x, e.y, 1.1, e)[0]; if (o) { this.applyBurn(o, ex.burn, ex.burnDps, t, true); if (p.kind === 'plaguefire') this.applyPoison(o, ex.poison, ex.poisonDps, t, ex.poisonDur, true); this.fx('arc', { x: e.x, y: e.y, x2: o.x, y2: o.y, c: '#ff7a2f' }); } }
        this.hit(t, e, p.dmg, s, { type: 'fire' });
      } else if (p.kind === 'frost') {
        const list = ex.splash > 0 ? this.enemiesNear(e.x, e.y, ex.splash) : [e];
        for (const o of list) { this.hit(t, o, p.dmg, s, { type: 'frost' }); this.applyChill(o, ex.slow, t, ex.freezeNeed, ex.freezeDur); }
        if (ex.splash > 0) this.fx('ring', { x: e.x, y: e.y, r: ex.splash, c: '#9fe6ff' });
      } else if (p.kind === 'venom') {
        const list = ex.cloud > 0 ? this.enemiesNear(e.x, e.y, ex.cloud) : [e];
        const dps = ex.poisonDps * (1 + s.add * 0.6) * Math.sqrt(s.mul);
        for (const o of list) this.applyPoison(o, ex.poison, dps, t, ex.poisonDur);
        if (ex.cloud > 0) this.fx('cloud', { x: e.x, y: e.y, r: ex.cloud });
        this.hit(t, e, p.dmg, s, { type: 'physical' });
      }
    }

    /* ---------- main loop ---------- */
    step(dt = OMW.DT) {
      if (!this.active) return;
      this.time += dt;
      this.stats.duration = this.time;
      this.bus.used = 0;
      while (this.qi < this.queue.length && this.queue[this.qi].at <= this.time) { const q = this.queue[this.qi++], e = this.spawn(q.type, 0, q.lane); if (e && q.row) { e.row = q.row; this.place(e); } }

      this.stepEnemies(dt);
      if (!this.active) return;
      this.stepFields(dt);

      this.stepSquads(dt);
      OMW.Hero.step(this, dt);
      OMW.Items.step(this, dt);

      for (const t of this.run.towers) {
        const r = this.rt(t);
        r.bank = Math.min(1.2, r.bank + dt * 0.7);
        if (r.anim > 0) r.anim -= dt;
        if (r.dcd > 0) r.dcd -= dt;
        if (r.boost > 0) r.boost -= dt;
        if (r.lock > 0) r.lock -= dt;
        if (r.stun > 0) { r.stun -= dt; continue; }
        if (t.type === 'reactor') { if (r.energy >= 1 && r.dcd <= 0) { const s = this.stats4(t); if (r.energy >= s.ex.capacity) this.discharge(t, r, s); } continue; }
        r.cd -= dt;
        if (r.cd > 0 || r.lock > 0) continue;
        const s = this.stats4(t);
        const list = this.inRange(t, s);
        const support = OMW.TOWERS[t.type].kind === 'pulse';
        /* a barracks strikes only when one of its soldiers has someone in reach */
        const guard = OMW.TOWERS[t.type].kind === 'guard';
        if (guard ? !r.squad.some(m => m.engaged) : !list.length && !(support && this.enemies.length)) { r.cd = 0; continue; }
        const target = support ? null : guard ? r.squad.find(m => m.engaged).target : this.pickTarget(t, list);
        r.cd = s.cooldown; r.lock = LIMIT.lockout;
        r.attacks++;
        this.attack(t, r, s, target, list, false);
        if (!support) {
          const echo = this.mut('echo');
          let extra = 0;
          if (echo && r.attacks % (echo > 1 ? 5 : 7) === 0) { extra++; this.synergy('Echo', t.x, t.y); }
          if (this.mut('hydra') && r.attacks % 3 === 0) { extra++; this.synergy('Hydra Protocol', t.x, t.y); }
          for (let i = 0; i < extra; i++) this.pending.push({ at: this.time + 0.14 * (i + 1), tower: t });
        }
      }

      for (let i = this.pending.length - 1; i >= 0; i--) {
        const p = this.pending[i];
        if (p.at > this.time) continue;
        this.pending.splice(i, 1);
        const t = p.tower, s = this.stats4(t), list = this.inRange(t, s);
        if (list.length) this.attack(t, this.rt(t), s, this.pickTarget(t, list), list, true);
      }

      this.stepBeams(dt);
      if (!this.active) return;
      this.stepMinions(dt);

      for (let i = 0; i < this.shots.length; i++) {
        const p = this.shots[i];
        if (p.kind === 'mortar') {
          p.t += dt;
          const k = Math.max(0, Math.min(1, p.t / p.flight));
          p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k;
          if (k >= 1) p.done = true;
        } else {
          if (p.target && !p.target.dead) { p.tx = p.target.x; p.ty = p.target.y; }
          const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), m = p.speed * dt;
          if (d <= m) { p.x = p.tx; p.y = p.ty; p.done = true; } else { p.x += dx / d * m; p.y += dy / d * m; }
        }
        if (p.done) this.land(p);
      }
      this.shots = this.shots.filter(p => !p.done);

      let n = 0;
      const later = [];
      const q = this.booms; this.booms = [];
      for (const b of q) {
        if (b.delay > 0) { b.delay -= dt; later.push(b); }
        else if (n < LIMIT.explosionsPerStep) { n++; this.runBoom(b); }
        else later.push(b);
      }
      this.booms = later.concat(this.booms);

      this.enemies = this.enemies.filter(e => !e.dead);
      if (this.run.hp <= 0 && !this.lastStand()) { this.run.hp = 0; this.lost = true; this.active = false; return; }
      if (this.qi >= this.queue.length && !this.enemies.length && !this.booms.length) this.endWave();
      /* hard stop: a wave can never run forever */
      else if (this.time > this.limit) { for (const e of this.enemies) this.run.hp -= OMW.toll(e); this.enemies = []; this.queue = []; this.qi = 0; if (this.run.hp <= 0 && !this.lastStand()) { this.run.hp = 0; this.lost = true; this.active = false; } else this.endWave(); }
    }

    /* the Last Stand perk: the citadel holds once in a battle, and the road freezes over */
    lastStand() {
      if (!this.pk.stand || this.run.stood) return false; this.run.stood = true; this.run.hp = this.pk.stand;
      for (const e of [...this.enemies]) if (!e.dead) { this.applyChill(e, 0.6, null, 1, 1); if (!e.dead) e.frozen = Math.max(e.frozen, e.boss ? 2 : 4); }
      this.fx('frostbomb', { left: 4 }); this.fx('label', { x: MAP.door - 1.5, y: MAP.way[MAP.way.length - 1][1], text: 'Last Stand' }); return true;
    }
    /* nobody lingers where nothing can hurt them: with no tower, soldier or commander near, enemies break into a run */
    hurried(e) {
      const h = this.hero; if (h && !h.dead && (h.x - e.x) ** 2 + (h.y - e.y) ** 2 < 9) return false;
      for (const t of this.run.towers) { const r = (OMW.TOWERS[t.type].range || 1.5) + 1.6; if ((t.x - e.x) ** 2 + (t.y - e.y) ** 2 < r * r) return false; }
      return true;
    }
    stepEnemies(dt) {
      const supports = this.enemies.filter(e => !e.dead && e.def.aura), walls = this.enemies.filter(e => !e.dead && e.wall > 0), eyes = this.enemies.filter(e => !e.dead && e.def.lend);
      for (const w of walls) if (w.struck && (w.wall -= dt) <= 0) this.breakWall(w);
      const coldRot = this.mut('cold_rot');
      for (const e of this.enemies) {
        if (e.dead) continue;
        e.guard = false; e.hurry = false;
        for (const s of supports) if (s !== e && (s.x - e.x) ** 2 + (s.y - e.y) ** 2 < s.def.aura ** 2) { e.guard = e.hurry = true; break; }
        e.cover = null; if (!e.def.fly && !e.boss) for (const w of walls) if (w.wall > 0 && !w.dead && (w.x - e.x) ** 2 + (w.y - e.y) ** 2 < w.def.cover ** 2) { e.cover = w; break; }
        /* a watcher's gift grows while it is near and is gone a moment after it falls or stays behind */
        if (eyes.length || e.lent > 0) {
          let near = false; if (!e.boss && !e.def.lend) for (const w of eyes) if (!w.dead && (w.x - e.x) ** 2 + (w.y - e.y) ** 2 < w.def.lend ** 2) { near = true; break; }
          const most = e.maxHp * OMW.LENT.most, was = e.lent; e.lent = near ? Math.min(most, was + e.maxHp * OMW.LENT.grow * dt) : Math.max(0, was - most * 4 * dt);
          if (e.lent !== was) { e.shield = Math.max(0, e.shield + e.lent - was); e.maxShield = Math.max(e.maxShield, e.shield, near ? most : 0); }
        }
        if (e.flash > 0) e.flash -= dt;
        if (e.dash > 0) e.dash -= dt;
        if (e.mark > 0) e.mark -= dt;
        if (e.infectT > 0) e.infectT -= dt;
        if (e.pyreT > 0) e.pyreT -= dt;
        if (e.holdT > 0) e.holdT -= dt;
        if (e.gustT > 0) e.gustT -= dt;
        if (e.def.regen) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * e.def.regen * dt * (e.poisonN > 0 ? 0.5 : 1));
        if (e.boss) this.bossStep(e, dt);
        /* damage over time, ticking 4x a second */
        e.dot += dt;
        if (e.dot >= 0.25) {
          const tick = e.dot; e.dot = 0;
          if (e.burnN > 0) {
            let dmg = e.burnN * e.burnDps * tick;
            if (e.burnSrc && e.burnSrc.type === 'plaguefire') dmg *= 1 + e.poisonN / OMW.TOWERS.plaguefire.ex.fuel;
            this.damage(e, dmg, { tower: e.burnSrc, type: 'burn', dot: true });
          }
          if (!e.dead && e.poisonN > 0) {
            let dmg = e.poisonN * e.poisonDps * tick;
            if (coldRot && (e.chillT > 0 || e.frozen > 0)) { dmg *= 1 + 0.75 * coldRot; if (!e.rotted) { e.rotted = true; this.synergy('Cold Rot', e.x, e.y); } }
            this.damage(e, dmg, { tower: e.poisonSrc, type: 'poison', dot: true });
          }
          if (e.numAcc >= 1) { this.fx('num', { x: e.x, y: e.y, v: e.numAcc, c: e.poisonN > e.burnN ? '#a6f05a' : '#ffa04a', small: true }); e.numAcc = 0; }
          if (e.dead) continue;
        }
        if (e.burnN > 0 && (e.burnT -= dt) <= 0) { e.burnN = 0; e.burnDps = 0; }
        if (e.poisonN > 0 && (e.poisonT -= dt) <= 0) { e.poisonN = 0; e.poisonDps = 0; }
        if (e.chillT > 0 && (e.chillT -= dt) <= 0) { e.slow = 0; e.chillN = 0; }
        if (e.haste > 0) e.haste -= dt;
        if (e.frozen > 0) e.frozen -= dt;
        else {
          if (e.halt > 0) { e.halt -= dt; continue; }
          if (e.holdT > 0 || e.cast > 0) continue;
          if (MAP.big && !e.def.fly) { if ((e.rushT -= dt) <= 0) { e.rushT = 0.25; e.run = this.hurried(e); } e.rush += ((e.run && !(e.poisonN > 0 || e.burnN > 0) ? OMW.RUSH : 1) - e.rush) * Math.min(1, dt * 2); }
          e.d += e.speed * e.rush * (1 - (e.chillT > 0 ? e.slow : 0)) * (e.gustT > 0 ? 1 - e.gust : 1) * (e.hurry ? 1.15 : 1) * (e.haste > 0 ? 1.6 : 1) * (e.dash > 0 ? 2 : 1) * dt;
        }
        this.place(e);
        if (e.d >= MAP.length) {
          e.dead = true;
          this.stats.leaks++;
          const toll = OMW.toll(e) + (e.boss === 'devourer' ? this.pk.walls : 0) /* thicker walls do not stop the last one */, lost = Math.min(this.run.hp, toll);
          this.stats.hpLost += lost;
          this.run.hp -= toll;
          this.fx('leak', { x: e.x, y: e.y, lane: e.lane });
        }
      }
    }

    bossStep(e, dt) {
      e.timer += dt / OMW.BREATH; e.timer2 += dt / OMW.BREATH;
      const frac = e.hp / e.maxHp;
      if (e.boss === 'colossus') {
        const phase = frac < 0.33 ? 2 : frac < 0.66 ? 1 : 0;
        if (phase > e.phase) { e.phase = phase; for (let i = 0; i < 4; i++) this.spawn('grunt', Math.max(0, e.d - 0.3 * i), e.lane); e.haste = 2.2; this.fx('ring', { x: e.x, y: e.y, r: 1.3, c: '#ffb070' }); this.fx('label', { x: e.x, y: e.y, text: 'Guards! Charge!' }); }
      } else if (e.boss === 'brood') {
        if (frac < 0.5 && !e.phase) { e.phase = 1; e.haste = 1.8; this.fx('label', { x: e.x, y: e.y, text: 'Enraged' }); }
        if (e.timer >= (e.phase ? 2.4 : 3.2)) { e.timer = 0; for (let i = 0; i < 4; i++) this.spawn('swarm', Math.max(0, e.d - 0.25 * i), e.lane); }
      } else if (e.boss === 'shade') {
        /* it stands still and gathers power for a moment, for all to see; ice in that moment breaks the spell */
        if (e.cast > 0) {
          if (e.frozen > 0) { e.cast = 0; e.timer = 0; this.fx('ring', { x: e.x, y: e.y, r: 1.2, c: '#9fe6ff' }); this.fx('label', { x: e.x, y: e.y, text: 'Spell broken!' }); return; }
          if ((e.cast -= dt) > 0) return;
          e.cast = 0; e.timer = 0; e.burnN = Math.floor(e.burnN / 2); e.poisonN = Math.floor(e.poisonN / 2); e.chillT = 0; e.slow = 0; e.frozen = 0;
          e.shield = Math.min(e.maxShield, e.shield + e.maxShield * 0.4); e.haste = 1.2;
          this.fx('ring', { x: e.x, y: e.y, r: 1.5, c: '#8a7bff' }); this.fx('label', { x: e.x, y: e.y, text: 'Unbinding' });
        } else if (e.timer >= 6 && !(e.frozen > 0)) { e.cast = 1.3; this.fx('label', { x: e.x, y: e.y, text: 'Gathering power' }); }
      } else if (e.boss === 'devourer') {
        if (e.timer >= 6) {
          e.timer = 0;
          let top = null, v = 0;
          for (const k in e.seen) if (e.seen[k] > v) { v = e.seen[k]; top = k; }
          e.seen = {}; e.adapt = top;
          if (top) this.fx('label', { x: e.x, y: e.y, text: 'Adapted: ' + top });
        }
        if (e.timer2 >= 8) {
          e.timer2 = 0;
          const pool = this.run.towers.slice();
          for (let i = 0; i < 2 && pool.length; i++) { const t = pool.splice(this.rng.int(pool.length), 1)[0]; this.rt(t).stun = 2.5; this.fx('ring', { x: t.x, y: t.y, r: 0.8, c: '#ff4a5a' }); this.fx('label', { x: t.x, y: t.y, text: 'Stunned' }); }
        }
      }
    }

    payWave() {
      this.bus.emit('onWaveEnd', this, { wave: this.wave });
      const bonus = Math.round(OMW.clearBonus(this.wave, this.diff, this.run.commander) * (1 + this.pk.bounty)) + OMW.levy(this.wave);
      this.gold(bonus, null);
      this.bonus = bonus;
    }
    endWave() {
      this.bus.used = 0;
      this.payWave();
      this.shots = []; this.beams = []; this.pending = []; this.minions = []; this.camps = []; this.mines = []; this.fields = []; this.drops = [];
      this.rts = new Map();
      this.active = false;
    }
    /* run the current wave to completion without rendering (tests, balance bots) */
    resolve(policy) { let n = 0; while (this.active && n++ < 30000) { if (policy && n % 10 === 0) policy(this); this.step(OMW.DT); } return this; }
  }
  OMW.Sim = Sim;
})();
