import { Ability, Aura, Cat, Effect, EVENTS, Ev, Expr, ItemDef, LEVEL_MUL, LEVEL_UTIL, Placed, Res, Sel, SideInput } from './types'
import { Rng, hash } from './rng'

/**
 * Deterministic combat. Fixed 0.1s steps, FIFO event queue, stable item order.
 * Rendering never touches this file; headless callers simply leave `log` off.
 */
export const DT = 0.1
export const STORM_AT = 30
export const TIME_LIMIT = 60
export const MAX_DEPTH = 12
export const MAX_EVENTS_PER_STEP = 600
/** One ability fires, and one item activates, at most this often per second. Loops compound over time, not within an instant. */
export const MAX_FIRES_PER_SEC = 4
export const MIN_INTERVAL = 0.3
export const CAP = 1e15
export const MAX_SUMMONS = 6
export const PURSE_GAIN_CAP = 10
/**
 * Arena wards: damage starts at 2% and climbs to full, slowly at first. Builds compound faster every round,
 * so the climb takes longer too: 12s in rounds 1 and 2, then 1.5s more per round, up to 26s.
 */
export const WARD_START = 0.02, WARD_MIN = 12, WARD_MAX = 26
export const wardSecs = (round: number) => Math.min(WARD_MAX, WARD_MIN + 1.5 * Math.max(0, round - 2))
/** Share of damage that gets through at a given time. */
export const wardAt = (time: number, secs: number) => { const q = Math.min(1, time / secs); return WARD_START + (1 - WARD_START) * q * q }
/** Everyone gets a trickle of energy so energy costs are never dead text. It raises no event. */
export const ENERGY_PER_SEC = 1

const EV: Record<Ev, number> = Object.fromEntries(EVENTS.map((e, i) => [e, i])) as Record<Ev, number>
const NE = EVENTS.length
const clamp = (v: number) => v !== v ? 0 : v > CAP ? CAP : v < -CAP ? -CAP : v

// ---------- compiled form ----------
type Num = (it: Item, amt: number) => number
interface CAb { src: Ability; ev: number; scope: string; every: number; sec: number; cat?: Cat; cond: ((it: Item) => boolean) | null; costRes: Res | null; costAmt: number; p: number; limit: number; fx: CFx[]; act: boolean }
interface CFx { op: Effect['op']; f: any; amt: Num | null }

function cx(e: Expr): Num {
  switch (e.k) {
    case 'n': { const v = e.v; return () => v }
    case 'ev': return (_, a) => a
    case 'res': { const r = e.r; return e.foe ? it => it.side.foe[r] : it => it.side[r] }
    case 'stat': {
      const c = e.cat
      switch (e.s) {
        case 'missHp': return it => 100 * Math.max(0, 1 - it.side.hp / it.side.maxHp)
        case 'time': return it => it.side.sim.time
        case 'acts': return it => it.acts
        case 'empty': return it => it.side.empty
        case 'cat': return it => { let k = 0; for (const x of it.side.items) if (x.alive && x.def.cat === c) k++; return k }
        case 'adjCat': return it => (it.left?.alive && it.left.def.cat === c ? 1 : 0) + (it.right?.alive && it.right.def.cat === c ? 1 : 0)
        case 'items': return it => { let k = 0; for (const x of it.side.items) if (x.alive && !x.temp) k++; return k }
        case 'destroyed': return it => it.side.destroyed
        case 'spent': return it => it.side.spent
        case 'dealt': return it => it.s.dmg
        case 'wins': return it => it.side.wins
        case 'summons': return it => it.side.summons
        case 'mem': return it => it.mem
        case 'level': return it => it.level
      }
    }
    case 'add': { const a = cx(e.a), b = cx(e.b); return (i, x) => a(i, x) + b(i, x) }
    case 'mul': { const a = cx(e.a), b = cx(e.b); return (i, x) => a(i, x) * b(i, x) }
    case 'min': { const a = cx(e.a), b = cx(e.b); return (i, x) => Math.min(a(i, x), b(i, x)) }
    case 'max': { const a = cx(e.a), b = cx(e.b); return (i, x) => Math.max(a(i, x), b(i, x)) }
    case 'floor': { const a = cx(e.a); return (i, x) => Math.floor(a(i, x)) }
  }
}
const cache = new WeakMap<Ability[], CAb[]>()
function compile(abs: Ability[]): CAb[] {
  let c = cache.get(abs)
  if (!c) {
    c = abs.map(a => {
      let cond: CAb['cond'] = null
      if (a.if) { const l = cx(a.if.a), r = cx(a.if.b); cond = a.if.op === '>=' ? it => l(it, 0) >= r(it, 0) : it => l(it, 0) < r(it, 0) }
      return { src: a, ev: EV[a.on.on], scope: a.on.scope ?? 'ally', every: a.on.every ?? 1, sec: a.on.sec ?? 0, cat: a.on.cat, cond, costRes: a.cost?.res ?? null, costAmt: a.cost?.amt ?? 0, p: a.p ?? 100, limit: a.limit ?? 1e9, act: a.on.on === 'activate' && a.on.scope === 'self', fx: a.do.map(f => ({ op: f.op, f, amt: 'amt' in f ? cx(f.amt) : null })) }
    })
    cache.set(abs, c)
  }
  return c
}

// ---------- runtime ----------
export interface ItemStats { dmg: number; heal: number; shield: number; poison: number; burn: number; gold: number; energy: number; souls: number; acts: number; crits: number; haste: number; control: number }
const zero = (): ItemStats => ({ dmg: 0, heal: 0, shield: 0, poison: 0, burn: 0, gold: 0, energy: 0, souls: 0, acts: 0, crits: 0, haste: 0, control: 0 })

class Item {
  alive = true; prog = 0; acts = 0; frozen = 0; silenced = 0; haste = 0; slow = 0
  pow: number; mulp = 1; spd: number; crit: number; critd = 100; multi = 0; mem: number
  lvl: number; util: number
  s = zero()
  abs: CAb[]
  cnt: Int32Array; uses: Int32Array; tm: Float64Array; stepFires: Int32Array; stepAt: Int32Array
  left: Item | null = null; right: Item | null = null
  actAt = -1; actN = 0
  growPow = 0; growSpd = 0; growCrit = 0; mutate = false
  expire = 0; temp = false
  constructor(public side: Side, public idx: number, public def: ItemDef, public level: number, public pos: number, public uid: number, inst: { pow: number; spd: number; crit: number; mem: number }, public aura = false) {
    this.abs = compile(def.abilities)
    const k = this.abs.length
    this.cnt = new Int32Array(k); this.uses = new Int32Array(k); this.tm = new Float64Array(k); this.stepFires = new Int32Array(k); this.stepAt = new Int32Array(k).fill(-1)
    this.lvl = LEVEL_MUL[level]; this.util = LEVEL_UTIL[level]
    this.pow = inst.pow; this.spd = inst.spd; this.crit = def.crit + inst.crit; this.mem = inst.mem
    const over = level - 1
    if (over > 0) {
      if (def.path === 'might') this.pow += 15 * over
      else if (def.path === 'haste') this.spd += 18 * over
      else if (def.path === 'precision') this.crit += 18 * over
      else if (def.path === 'echo' && level >= 3) this.multi += level - 2
    }
  }
  power() { return this.lvl * Math.max(0.05, 1 + this.pow / 100) * this.mulp }
}
class Side {
  foe!: Side
  items: Item[] = []
  auras: Item[] = []
  hp: number; maxHp: number; shield = 0; poison = 0; burn = 0; energy = 0; souls = 0; gold: number
  empty: number; destroyed = 0; spent = 0; summons = 0; wins: number; luck = 0
  wardPct = 0; wardT = 0; lowFired = false; goldIn = 0
  dealt = 0; poisonBy: Item | null = null; burnBy: Item | null = null
  /** listeners[event] for abilities owned by this side */
  L: { it: Item; a: number }[][] = Array.from({ length: NE }, () => [])
  timers: { it: Item; a: number }[] = []
  constructor(public sim: Sim, public idx: number, public input: SideInput) {
    this.hp = this.maxHp = Math.max(1, input.hp); this.gold = input.gold; this.wins = input.wins
    const used = input.items.reduce((s, i) => s + i.def.size, 0)
    this.empty = Math.max(0, input.slots - used)
  }
  add(it: Item) {
    ;(it.aura ? this.auras : this.items).push(it)
    it.abs.forEach((ab, a) => { if (ab.ev === EV.timer) this.timers.push({ it, a }); else this.L[ab.ev].push({ it, a }) })
  }
}

/** Compact log rows: [time, kind, side, sourceItem, amount, targetSide, targetItem, causeItem] */
export type LogKind = 'act' | 'dmg' | 'crit' | 'poisonDmg' | 'burnDmg' | 'storm' | 'heal' | 'shield' | 'poison' | 'burn' | 'freeze' | 'slow' | 'haste' | 'charge' | 'silence' | 'gold' | 'spend' | 'energy' | 'souls' | 'buff' | 'destroy' | 'expire' | 'summon' | 'ward' | 'break' | 'repeat' | 'saturate' | 'self'
export type LogRow = [number, LogKind, number, number, number, number, number, number]
export interface Snap { t: number; s: [number[], number[]]; p: [number[], number[]] }
export interface ItemReport extends ItemStats { idx: number; uid: number; name: string; temp: boolean; alive: boolean; aura: boolean; def: ItemDef; level: number; growPow: number; growSpd: number; growCrit: number; mem: number; mutate: boolean }
export interface Link { side: number; from: number; to: number; ev: Ev; n: number }
export interface CombatResult {
  /** 0 or 1 for the winning side, -1 for a draw. */
  winner: number
  time: number
  hp: [number, number]; maxHp: [number, number]
  gold: [number, number]
  spent: [number, number]
  dealt: [number, number]
  steps: number; events: number; maxChain: number; saturated: boolean
  items: [ItemReport[], ItemReport[]]
  log: LogRow[]; snaps: Snap[]; links: Link[]
}

export class Sim {
  time = 0; step = 0; sides: [Side, Side]; rng: Rng
  private q: any[] = []; private qh = 0
  private stepEvents = 0; private fired = 0
  ward: number
  events = 0; maxChain = 0; saturated = false
  log: LogRow[] = []; snaps: Snap[] = []; links = new Map<string, Link>()
  constructor(a: SideInput, b: SideInput, seed: number, private rec: boolean) {
    this.rng = new Rng(hash('combat', seed))
    this.ward = wardSecs(Math.max(a.round ?? 1, b.round ?? 1))
    this.sides = [new Side(this, 0, a), new Side(this, 1, b)]
    this.sides[0].foe = this.sides[1]; this.sides[1].foe = this.sides[0]
    for (const s of this.sides) {
      const sorted = [...s.input.items].sort((x, y) => x.pos - y.pos)
      let prev: Item | null = null
      sorted.forEach((p: Placed, i) => {
        const it = new Item(s, i, p.def, p.level, p.pos, p.uid, p)
        if (prev && prev.pos + prev.def.size === p.pos) { prev.right = it; it.left = prev }
        s.add(it); prev = it
      })
      s.input.auras.forEach((u: Aura, i) => s.add(new Item(s, 100 + i, auraDef(u), 1, -9, -1 - i, { pow: 0, spd: 0, crit: 0, mem: 0 }, true)))
    }
  }

  private row(k: LogKind, side: number, src: number, amt: number, ts = -1, ti = -1, cause = -1) {
    if (this.rec && this.log.length < 40000) this.log.push([Math.round(this.time * 10) / 10, k, side, src, amt, ts, ti, cause])
  }

  // ---------- events ----------
  private emit(ev: number, side: Side, src: Item | null, amt: number, depth: number) {
    if (!side.L[ev].length && !side.foe.L[ev].length) return
    this.q.push(ev, side, src, amt, depth)
  }
  private drain() {
    while (this.qh < this.q.length) {
      const q = this.q, h = this.qh
      const ev = q[h] as number, side = q[h + 1] as Side, src = q[h + 2] as Item | null, amt = q[h + 3] as number, depth = q[h + 4] as number
      this.qh += 5
      this.events++
      if (++this.stepEvents > MAX_EVENTS_PER_STEP || depth > MAX_DEPTH) { this.sat(); if (this.stepEvents > MAX_EVENTS_PER_STEP) break; continue }
      if (depth > this.maxChain) this.maxChain = depth
      this.dispatch(side, side, ev, src, amt, depth)
      this.dispatch(side.foe, side, ev, src, amt, depth)
    }
    this.q.length = 0; this.qh = 0
  }
  private sat() { if (!this.saturated) { this.saturated = true; this.row('saturate', 0, -1, 0) } }
  private dispatch(mine: Side, side: Side, ev: number, src: Item | null, amt: number, depth: number) {
    const L = mine.L[ev]
    for (let i = 0; i < L.length; i++) {
      const { it, a } = L[i]
      if (!it.alive && ev !== EV.end) continue
      const ab = it.abs[a], sc = ab.scope
      if (sc === 'foe') { if (mine === side) continue }
      else {
        if (mine !== side) continue
        if (sc !== 'ally') {
          if (sc === 'self' ? src !== it : sc === 'other' ? (src === it || !src) : sc === 'adj' ? (!src || (src !== it.left && src !== it.right)) : sc === 'left' ? (!src || src !== it.left) : (!src || src !== it.right)) continue
        }
      }
      if (ab.cat && src?.def.cat !== ab.cat) continue
      this.tryFire(it, a, src, amt, depth)
    }
  }
  /** Counts, conditions, chance, cost, budgets; then effects. */
  private tryFire(it: Item, a: number, src: Item | null, amt: number, depth: number) {
    const ab = it.abs[a]
    if ((it.frozen > 0 || it.silenced > 0) && !it.aura && ab.ev !== EV.end && ab.ev !== EV.start) return
    if (ab.every > 1) { if (++it.cnt[a] < ab.every) return }
    if (it.uses[a] >= ab.limit) return
    if (ab.cond && !ab.cond(it)) { if (ab.every > 1) it.cnt[a] = ab.every - 1; return }
    const sec = (this.step / 10) | 0
    if (it.stepAt[a] !== sec) { it.stepAt[a] = sec; it.stepFires[a] = 0 }
    if (it.stepFires[a] >= MAX_FIRES_PER_SEC) { this.sat(); return }
    it.stepFires[a]++
    if (ab.every > 1) it.cnt[a] = 0
    const s = it.side
    if (ab.p < 100 && this.rng.next() * 100 >= ab.p * (1 + s.luck / 100)) return
    if (ab.costRes) {
      if (s[ab.costRes] < ab.costAmt || (ab.costRes === 'hp' && s.hp <= ab.costAmt)) return
      s[ab.costRes] -= ab.costAmt
      if (ab.costRes === 'gold') { s.spent += ab.costAmt; this.row('spend', s.idx, it.idx, ab.costAmt); this.emit(EV.goldSpend, s, it, ab.costAmt, depth + 1) }
    }
    it.uses[a]++; this.fired++
    if (this.rec && src && src !== it) {
      const k = s.idx + ':' + src.side.idx + ':' + src.idx + '>' + it.idx + ':' + ab.ev, l = this.links.get(k)
      if (l) l.n++
      else if (src.side === s) this.links.set(k, { side: s.idx, from: src.idx, to: it.idx, ev: EVENTS[ab.ev], n: 1 })
    }
    this.run(it, ab.fx, src, amt, depth, it)
  }
  /** `it` pays and powers the effects; `body` is whose text is being executed (differs for copies). */
  private run(it: Item, fx: CFx[], src: Item | null, amt: number, depth: number, body: Item) {
    const s = it.side, foe = s.foe, d = depth + 1
    for (const x of fx) {
      const f = x.f
      const raw = x.amt ? clamp(x.amt(body, amt)) : 0
      switch (x.op) {
        case 'dmg': this.hit(it, clamp(raw * it.power()), d); break
        case 'selfDmg': { const v = Math.min(raw, s.hp - 1); if (v > 0) { s.hp -= v; this.row('self', s.idx, it.idx, v); this.emit(EV.dmgTaken, s, it, v, d) } break }
        case 'heal': this.heal(s, it, clamp(raw * it.power()), d); break
        case 'shield': this.shield(s, it, clamp(raw * it.power()), d); break
        case 'poison': { const v = raw * it.power(); if (v > 0) { foe.poison = clamp(foe.poison + v); foe.poisonBy = it; it.s.poison += v; this.row('poison', s.idx, it.idx, v); this.emit(EV.poisonApply, s, it, v, d) } break }
        case 'burn': { const v = raw * it.power(); if (v > 0) { foe.burn = clamp(foe.burn + v); foe.burnBy = it; it.s.burn += v; this.row('burn', s.idx, it.idx, v); this.emit(EV.burnApply, s, it, v, d) } break }
        case 'selfPoison': s.poison = clamp(s.poison + raw); this.row('poison', s.idx, it.idx, raw, s.idx); break
        case 'selfBurn': s.burn = clamp(s.burn + raw); this.row('burn', s.idx, it.idx, raw, s.idx); break
        case 'cleanse': { const v = raw * it.power(); s.poison = Math.max(0, s.poison - v); s.burn = Math.max(0, s.burn - v); break }
        case 'freeze': case 'silence': {
          const v = Math.min(raw * it.util, 6)
          if (v > 0) for (const t of this.select(it, f.sel, src)) {
            // Diminishing returns: control on an already controlled item only tops it up.
            const cur = x.op === 'freeze' ? t.frozen : t.silenced
            if (cur >= v) continue
            if (x.op === 'freeze') { t.frozen = v; this.emit(EV.freeze, s, it, v, d) } else t.silenced = v
            it.s.control += v; this.row(x.op, s.idx, it.idx, v, t.side.idx, t.idx)
          }
          break
        }
        case 'slow': { const v = raw * it.util; if (v > 0) for (const t of this.select(it, f.sel, src)) { t.slow = Math.min(10, t.slow + v); it.s.control += v / 2; this.row('slow', s.idx, it.idx, v, t.side.idx, t.idx) } break }
        case 'haste': { const v = raw * it.util; if (v > 0) for (const t of this.select(it, f.sel, src)) if (t.def.cd > 0) { t.haste = Math.min(15, t.haste + v); it.s.haste += v; this.row('haste', s.idx, it.idx, v, t.side.idx, t.idx) } break }
        case 'charge': { const v = raw * it.util; if (v > 0) for (const t of this.select(it, f.sel, src)) if (t.def.cd > 0 && t.frozen <= 0) { t.prog += v; it.s.haste += v; this.row('charge', s.idx, it.idx, v, t.side.idx, t.idx) } break }
        case 'gain': this.gain(s, it, f.res, raw * it.util, d); break
        case 'spend': { const r = f.res as 'gold', v = Math.min(s[r], raw); if (v > 0) { s[r] -= v; if (r === 'gold') { s.spent += v; this.row('spend', s.idx, it.idx, v); this.emit(EV.goldSpend, s, it, v, d) } } break }
        case 'steal': { const r = f.res as 'gold', v = Math.min(foe[r], raw * it.util); if (v > 0) { foe[r] -= v; this.gain(s, it, r, v, d) } break }
        case 'convert': {
          const from = f.from as Res, to = f.to as Res
          const v = Math.min(raw, from === 'hp' ? Math.max(0, s.hp - 1) : s[from])
          if (v > 0) {
            s[from] -= v
            if (from === 'gold') { s.spent += v; this.row('spend', s.idx, it.idx, v); this.emit(EV.goldSpend, s, it, v, d) }
            const o = v * f.rate
            if (to === 'shield') this.shield(s, it, o, d)
            else if (to === 'hp') this.heal(s, it, o, d)
            else if (to === 'poison') { foe.poison = clamp(foe.poison + o); foe.poisonBy = it; it.s.poison += o; this.row('poison', s.idx, it.idx, o); this.emit(EV.poisonApply, s, it, o, d) }
            else if (to === 'burn') { foe.burn = clamp(foe.burn + o); foe.burnBy = it; it.s.burn += o; this.row('burn', s.idx, it.idx, o); this.emit(EV.burnApply, s, it, o, d) }
            else this.gain(s, it, to, o, d)
            this.emit(EV.convert, s, it, v, d)
          }
          break
        }
        case 'buff': {
          const v = f.stat === 'multi' ? raw : raw * it.util
          if (v) for (const t of this.select(it, f.sel, src)) {
            switch (f.stat) {
              case 'pow': t.pow = clamp(t.pow + v); break
              case 'mul': t.mulp = Math.min(1e9, t.mulp * (1 + v)); break
              case 'spd': t.spd = Math.min(900, t.spd + v); break
              case 'crit': t.crit = Math.min(300, t.crit + v); break
              case 'critd': t.critd = clamp(t.critd + v); break
              case 'multi': t.multi = Math.min(4, t.multi + v); break
            }
            this.row('buff', s.idx, it.idx, v, t.side.idx, t.idx)
          }
          break
        }
        case 'drain': for (const t of this.select(it, f.sel, src)) { const v = Math.min(raw * it.util, Math.max(0, t.pow + 90)); t.pow -= v; it.pow = clamp(it.pow + v); this.row('buff', s.idx, it.idx, v, s.idx, it.idx) } break
        case 'grow': if (f.stat === 'pow') { it.growPow = Math.min(2000, it.growPow + raw) } else if (f.stat === 'spd') it.growSpd = Math.min(150, it.growSpd + raw); else it.growCrit = Math.min(100, it.growCrit + raw); break
        case 'mem': it.mem = clamp(it.mem + raw * it.util); break
        case 'repeat': for (const t of this.select(it, f.sel, src)) if (t !== it && t.def.cd > 0) { this.row('repeat', s.idx, it.idx, 1, t.side.idx, t.idx); this.activate(t, d) } break
        case 'copy': for (const t of this.select(it, f.sel, src)) if (t !== it) for (const ab of t.abs) if (ab.act && d < MAX_DEPTH) { this.row('repeat', s.idx, it.idx, 1, t.side.idx, t.idx); this.run(it, ab.fx, src, amt, d, it) } break
        case 'destroy': for (const t of this.select(it, f.sel, src)) if (t !== it && !t.aura) { it.pow = clamp(it.pow + raw * it.util + t.pow); this.kill(t, it, d) } break
        case 'summon': this.summon(it, f.cat, clamp(raw * it.power()), f.secs, d); break
        case 'ward': s.wardPct = Math.min(80, Math.max(s.wardPct, raw * it.util)); s.wardT = Math.max(s.wardT, f.secs); this.row('ward', s.idx, it.idx, raw); break
        case 'luck': s.luck = Math.min(300, s.luck + raw * it.util); break
        case 'mutate': for (const t of this.select(it, f.sel, src)) if (!t.temp && !t.aura) t.mutate = true; break
      }
    }
  }

  private hit(it: Item, v: number, d: number) {
    if (v <= 0) return
    const s = it.side, foe = s.foe
    let crit = false
    if (it.crit > 0 && this.rng.next() * 100 < it.crit * (1 + s.luck / 100)) { crit = true; v = clamp(v * (1 + (it.critd + Math.max(0, it.crit - 100)) / 100)); it.s.crits++ }
    this.damage(foe, v, it, crit ? 'crit' : 'dmg', d, false)
    if (crit) this.emit(EV.crit, s, it, v, d)
  }
  private damage(t: Side, v: number, it: Item | null, kind: LogKind, d: number, pierce: boolean) {
    if (kind !== 'storm' && this.time < this.ward) v *= wardAt(this.time, this.ward)
    v = clamp(v)
    let left = v
    if (!pierce && t.shield > 0) {
      const a = Math.min(t.shield, left)
      t.shield -= a; left -= a
      if (t.shield <= 0.5) { t.shield = 0; this.row('break', t.idx, -1, 0); this.emit(EV.shieldBreak, t, null, a, d) }
    }
    t.hp -= left
    const by = t.foe
    by.dealt = clamp(by.dealt + v)
    if (it) it.s.dmg = clamp(it.s.dmg + v)
    this.row(kind, by.idx, it ? it.idx : -1, v, t.idx)
    if (kind !== 'storm' && kind !== 'ward') {
      if (kind === 'dmg' || kind === 'crit') this.emit(EV.dmgDealt, by, it, v, d)
      this.emit(EV.dmgTaken, t, null, v, d)
      if (t.wardT > 0 && (kind === 'dmg' || kind === 'crit')) this.damage(by, v * t.wardPct / 100, null, 'ward', d, false)
    }
  }
  private heal(s: Side, it: Item | null, v: number, d: number) {
    if (v <= 0) return
    const real = Math.min(v, s.maxHp - s.hp), over = v - Math.max(0, real)
    if (real > 0) { s.hp += real; if (it) it.s.heal += real; this.row('heal', s.idx, it ? it.idx : -1, real) }
    this.emit(EV.heal, s, it, v, d)
    if (over > 0) this.emit(EV.overheal, s, it, over, d)
  }
  private shield(s: Side, it: Item | null, v: number, d: number) {
    if (v <= 0) return
    s.shield = clamp(s.shield + v); if (it) it.s.shield += v
    this.row('shield', s.idx, it ? it.idx : -1, v); this.emit(EV.shieldGain, s, it, v, d)
  }
  private gain(s: Side, it: Item | null, r: Res, v: number, d: number) {
    if (v <= 0) return
    if (r === 'maxHp') { s.maxHp = clamp(s.maxHp + v); s.hp = clamp(s.hp + v); return }
    s[r] = clamp(s[r] + v)
    if (r === 'gold') { s.goldIn += v; if (it) it.s.gold += v; this.row('gold', s.idx, it ? it.idx : -1, v); this.emit(EV.goldGain, s, it, v, d) }
    else if (r === 'energy') { if (it) it.s.energy += v; this.row('energy', s.idx, it ? it.idx : -1, v); this.emit(EV.energyGain, s, it, v, d) }
    else if (r === 'souls') { if (it) it.s.souls += v; this.row('souls', s.idx, it ? it.idx : -1, v); this.emit(EV.soulGain, s, it, v, d) }
  }
  private kill(t: Item, by: Item | null, d: number) {
    if (!t.alive) return
    this.emit(EV.destroyed, t.side, t, 1, d)
    t.alive = false
    const s = t.side
    if (t.temp) { s.summons--; this.row('expire', s.idx, t.idx, 0) }
    else { s.destroyed++; s.empty += t.def.size; this.row('destroy', s.idx, by ? by.idx : -1, 0, s.idx, t.idx) }
    this.gain(s, null, 'souls', 1, d)
  }
  private summon(it: Item, cat: Cat, pow: number, secs: number, d: number) {
    const s = it.side
    if (s.summons >= MAX_SUMMONS) return
    // Reuse a dead summon's slot in the list so long fights stay bounded.
    const x = new Item(s, s.items.length, summonDef(cat), 1, -1, -99, { pow: 0, spd: 0, crit: it.crit, mem: pow })
    x.temp = true; x.expire = this.time + secs
    const dead = s.items.findIndex(q => q.temp && !q.alive)
    if (dead >= 0) {
      x.idx = dead; x.s = s.items[dead].s; s.items[dead] = x
      for (const L of s.L) for (let i = 0; i < L.length; i++) if (L[i].it.temp && !L[i].it.alive && L[i].it.idx === dead) { L.splice(i--, 1) }
      x.abs.forEach((ab, a) => s.L[ab.ev].push({ it: x, a }))
    } else s.add(x)
    s.summons++
    this.row('summon', s.idx, it.idx, pow, s.idx, x.idx)
    this.emit(EV.summon, s, it, pow, d)
  }

  private one: Item[] = [null as any]
  private select(it: Item, sel: Sel, src: Item | null): Item[] {
    const one = (x: Item | null | undefined): Item[] => x && x.alive ? [x] : []
    const my = it.side.items, en = it.side.foe.items
    const ext = (a: Item[], best: (x: Item, y: Item) => boolean, skip: Item | null) => { let b: Item | null = null; for (const x of a) if (x.alive && x !== skip && x.def.cd > 0 && (!b || best(x, b))) b = x; return b ? [b] : [] }
    const iv = (x: Item) => x.def.cd / Math.max(0.1, 1 + x.spd / 100)
    switch (sel.s) {
      case 'self': return one(it)
      case 'left': return one(it.left)
      case 'right': return one(it.right)
      case 'adj': return [...one(it.left), ...one(it.right)]
      case 'all': return my.filter(x => x.alive)
      case 'others': return my.filter(x => x.alive && x !== it)
      case 'cat': return my.filter(x => x.alive && x.def.cat === sel.cat)
      case 'small': return my.filter(x => x.alive && x.def.size === 1)
      case 'common': return my.filter(x => x.alive && x.def.rarity === 0 && !x.temp)
      case 'fastest': return ext(my, (x, y) => iv(x) < iv(y), it)
      case 'slowest': return ext(my, (x, y) => iv(x) > iv(y), it)
      case 'random': { const a = my.filter(x => x.alive && x !== it && x.def.cd > 0); return a.length ? [a[this.rng.int(a.length)]] : [] }
      case 'nearest': case 'farthest': {
        let b: Item | null = null, bd = 0
        for (const x of my) if (x.alive && x !== it && !x.temp && x.def.cat === sel.cat) { const k = Math.abs(x.pos - it.pos); if (!b || (sel.s === 'nearest' ? k < bd : k > bd)) { b = x; bd = k } }
        return b ? [b] : []
      }
      case 'source': return one(src)
      case 'foeRandom': { const a = en.filter(x => x.alive && !x.temp); return a.length ? [a[this.rng.int(a.length)]] : [] }
      case 'foeFastest': return ext(en, (x, y) => iv(x) < iv(y), null)
      case 'foeSlowest': return ext(en, (x, y) => iv(x) > iv(y), null)
      case 'foeFirst': return one(en.find(x => x.alive && !x.temp))
      case 'foeLast': { for (let i = en.length - 1; i >= 0; i--) if (en[i].alive && !en[i].temp) return [en[i]]; return [] }
      case 'foeAll': return en.filter(x => x.alive && !x.temp)
    }
  }

  private activate(it: Item, depth: number) {
    if (!it.alive || depth > MAX_DEPTH) { if (it.alive) this.sat(); return }
    const times = 1 + Math.floor(it.multi), sec = (this.step / 10) | 0
    if (it.actAt !== sec) { it.actAt = sec; it.actN = 0 }
    for (let k = 0; k < times; k++) {
      if (++it.actN > MAX_FIRES_PER_SEC) { this.sat(); return }
      it.acts++; it.s.acts++
      this.row('act', it.side.idx, it.idx, 0)
      let attack = false
      for (const ab of it.abs) if (ab.act && ab.fx.some(f => f.op === 'dmg')) attack = true
      this.emit(EV.activate, it.side, it, 1, depth)
      if (attack) this.emit(EV.attack, it.side, it, 1, depth)
    }
  }

  private snap() {
    const g = (s: Side) => [Math.max(0, s.hp), s.maxHp, s.shield, s.poison, s.burn, s.energy, s.souls, s.gold, s.dealt]
    const p = (s: Side) => s.items.map(i => !i.alive ? -1 : i.frozen > 0 ? 2 + Math.min(1, i.prog / (i.def.cd || 1)) : i.silenced > 0 ? 4 + Math.min(1, i.prog / (i.def.cd || 1)) : i.def.cd ? Math.min(1, i.prog / i.def.cd) : 0)
    this.snaps.push({ t: this.time, s: [g(this.sides[0]), g(this.sides[1])], p: [p(this.sides[0]), p(this.sides[1])] })
  }

  play(limit = TIME_LIMIT): CombatResult {
    const [A, B] = this.sides
    const first = this.rng.int(2)
    this.emit(EV.start, A, null, 0, 0); this.emit(EV.start, B, null, 0, 0)
    this.drain()
    if (this.rec) this.snap()
    const steps = Math.round(limit / DT)
    for (this.step = 1; this.step <= steps; this.step++) {
      this.time = this.step * DT
      this.stepEvents = 0
      const a = (this.step + first) & 1 ? A : B
      this.advance(a); this.advance(a.foe)
      this.drain()
      if (this.step % 10 === 0) { A.energy += ENERGY_PER_SEC; B.energy += ENERGY_PER_SEC; this.ticks(A); this.ticks(B); this.drain() }
      if (this.step % 10 === 5) { this.burnTick(A); this.burnTick(B); this.drain() }
      if (this.time > STORM_AT && this.step % 5 === 0) {
        // The market closes: rising, unblockable damage to both sides so fights always end.
        const k = (this.time - STORM_AT)
        for (const s of this.sides) this.damage(s, s.maxHp * (0.002 * k + 0.0004 * k * k) + 1, null, 'storm', 0, k > 10)
      }
      for (const s of this.sides) this.low(s)
      this.drain()
      if (this.rec && this.step % 2 === 0) this.snap()
      if (A.hp <= 0 || B.hp <= 0) break
    }
    // End-of-combat triggers see final state but cannot change who won.
    const ha = A.hp, hb = B.hp
    let winner = -1
    if (ha <= 0 !== hb <= 0) winner = ha > 0 ? 0 : 1
    else if (ha > 0) { const ra = ha / A.maxHp, rb = hb / B.maxHp; if (Math.abs(ra - rb) > 0.01) winner = ra > rb ? 0 : 1 }
    else { const ra = ha / A.maxHp, rb = hb / B.maxHp; if (Math.abs(ra - rb) > 0.05) winner = ra > rb ? 0 : 1 }
    this.stepEvents = 0; this.step++
    if (this.rec) this.snap()
    const logOn = this.rec; this.rec = false
    this.emit(EV.end, A, null, winner === 0 ? 1 : 0, 0); this.emit(EV.end, B, null, winner === 1 ? 1 : 0, 0)
    this.drain()
    this.rec = logOn
    const rep = (s: Side): ItemReport[] => [...s.items, ...s.auras].map(i => ({ ...i.s, idx: i.idx, uid: i.uid, name: i.def.name, temp: i.temp, alive: i.alive, aura: i.aura, def: i.def, level: i.level, growPow: i.growPow, growSpd: i.growSpd, growCrit: i.growCrit, mem: i.mem, mutate: i.mutate }))
    const purse = (s: Side) => Math.max(0, Math.min(Math.round(s.gold), s.input.gold + PURSE_GAIN_CAP))
    return {
      winner, time: Math.round(this.time * 10) / 10, hp: [Math.max(0, ha), Math.max(0, hb)], maxHp: [A.maxHp, B.maxHp], gold: [purse(A), purse(B)], spent: [A.spent, B.spent], dealt: [A.dealt, B.dealt],
      steps: this.step, events: this.events, maxChain: this.maxChain, saturated: this.saturated,
      items: this.rec ? [rep(A), rep(B)] : [rep(A), rep(B)], log: this.log, snaps: this.snaps, links: [...this.links.values()],
    }
  }

  private advance(s: Side) {
    if (s.wardT > 0) { s.wardT -= DT; if (s.wardT <= 0) s.wardPct = 0 }
    const items = s.items
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (!it.alive) continue
      if (it.temp && this.time >= it.expire) { this.kill(it, null, 0); continue }
      if (it.frozen > 0) { it.frozen -= DT; continue }
      if (it.silenced > 0) { it.silenced -= DT; continue }
      const cd = it.def.cd
      if (cd > 0) {
        let r = 1 + it.spd / 100
        if (it.haste > 0) { r += 1; it.haste -= DT }
        if (it.slow > 0) { r *= 0.5; it.slow -= DT }
        if (r < 0.1) r = 0.1
        // Minimum interval between natural activations.
        if (r > cd / MIN_INTERVAL) r = cd / MIN_INTERVAL
        it.prog += DT * r
        if (it.prog >= cd - 1e-9) {
          it.prog -= cd
          if (it.prog > cd) it.prog = cd
          this.activate(it, 0)
        }
      }
    }
    for (let i = 0; i < s.timers.length; i++) {
      const { it, a } = s.timers[i]
      if (!it.alive || it.frozen > 0 || it.silenced > 0) continue
      const r = 1 + Math.max(-90, it.spd) / 100
      it.tm[a] += DT * r
      const sec = Math.max(MIN_INTERVAL, it.abs[a].sec)
      if (it.tm[a] >= sec - 1e-9) { it.tm[a] = Math.min(it.tm[a] - sec, sec); this.tryFire(it, a, it, 1, 0) }
    }
  }
  private ticks(s: Side) {
    if (s.poison >= 0.5) {
      const v = s.poison
      this.damage(s, v, s.poisonBy, 'poisonDmg', 0, true)
      this.emit(EV.poisonTick, s.foe, s.poisonBy, v, 0)
    }
  }
  private burnTick(s: Side) {
    if (s.burn >= 0.5) {
      const v = s.burn
      this.damage(s, v, s.burnBy, 'burnDmg', 0, false)
      this.emit(EV.burnTick, s.foe, s.burnBy, v, 0)
      s.burn = Math.max(0, s.burn * 0.8 - 0.5)
    }
  }
  private low(s: Side) {
    for (let i = 0; i < s.L[EV.lowHp].length; i++) {
      const { it, a } = s.L[EV.lowHp][i]
      if (it.alive && it.uses[a] === 0 && s.hp > 0 && s.hp * 100 < s.maxHp * (it.abs[a].src.on.at ?? 50)) this.tryFire(it, a, it, 1, 0)
    }
    for (let i = 0; i < s.L[EV.threshold].length; i++) {
      const { it, a } = s.L[EV.threshold][i], on = it.abs[a].src.on
      if (it.alive && it.uses[a] === 0 && s[on.res!] >= on.at!) this.tryFire(it, a, it, 1, 0)
    }
  }
}

const auraCache = new WeakMap<Aura, ItemDef>()
function auraDef(u: Aura): ItemDef {
  let d = auraCache.get(u)
  if (!d) { d = { id: u.id, name: u.name, cat: 'relic', size: 1, rarity: 0, element: 'arcane', cd: 0, crit: 0, abilities: u.abilities, path: 'might', flavor: '', cost: 0, art: 0 }; auraCache.set(u, d) }
  return d
}
const summonCache = new Map<Cat, ItemDef>()
function summonDef(cat: Cat): ItemDef {
  let d = summonCache.get(cat)
  if (!d) {
    d = { id: 'summon-' + cat, name: 'Spirit ' + (cat === 'effigy' ? 'Effigy' : cat[0].toUpperCase() + cat.slice(1)), cat, size: 1, rarity: 0, element: 'shadow', cd: 2, crit: 0, path: 'might', flavor: '', cost: 0, art: 1, abilities: [{ on: { on: 'activate', scope: 'self' }, do: [{ op: 'dmg', amt: { k: 'stat', s: 'mem' } }] }] }
    summonCache.set(cat, d)
  }
  return d
}

export function simulate(a: SideInput, b: SideInput, seed: number, log = false, limit = TIME_LIMIT): CombatResult {
  return new Sim(a, b, seed, log).play(limit)
}
