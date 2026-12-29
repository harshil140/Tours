import { Ability, Aura, Cat, Effect, Expr, ItemDef, LEVEL_MUL, LEVEL_UTIL, Placed, Sel } from '../core/types'

/**
 * Analytic flow model of a build. Items are nodes; triggers, buffs and resources are edges.
 * It propagates event rates through the graph a few times and reads off sustained output.
 * Works from mechanics only, so it handles items nobody has seen before. Costs a few microseconds.
 */
export const CH = ['activate', 'attack', 'crit', 'heal', 'overheal', 'shieldGain', 'poisonApply', 'poisonTick', 'burnApply', 'burnTick', 'freeze', 'destroyed', 'goldGain', 'goldSpend', 'energyGain', 'soulGain', 'convert', 'summon', 'dmgDealt', 'dmgTaken'] as const
const CI: Record<string, number> = Object.fromEntries(CH.map((c, i) => [c, i]))
const NC = CH.length
const T = 14

export interface Est {
  /** Damage-equivalents per second: direct, over-time, mitigation, disruption. */
  dmg: number; dot: number; def: number; ctrl: number
  gold: number; energy: number; souls: number; growth: number; econ: number
  burst: number
  /** Combined strength: kill speed times staying power. */
  strength: number
  per: number[]
  links: number
}
interface Ctx { gold: number; energy: number; souls: number; shield: number; poison: number; burn: number; empty: number; items: Placed[]; i: number; wins: number; destroyed: number; summons: number; spent: number; acts: number; dealt: number; ev: number; hp: number }
function ev(e: Expr, c: Ctx): number {
  switch (e.k) {
    case 'n': return e.v
    case 'ev': return c.ev
    case 'add': return ev(e.a, c) + ev(e.b, c)
    case 'mul': return ev(e.a, c) * ev(e.b, c)
    case 'min': return Math.min(ev(e.a, c), ev(e.b, c))
    case 'max': return Math.max(ev(e.a, c), ev(e.b, c))
    case 'floor': return Math.floor(ev(e.a, c))
    case 'res': switch (e.r) { case 'gold': return c.gold; case 'energy': return c.energy; case 'souls': return c.souls; case 'shield': return c.shield; case 'poison': return c.poison; case 'burn': return c.burn; default: return c.hp * .6 }
    case 'stat': switch (e.s) {
      case 'missHp': return 38; case 'time': return 8; case 'acts': return c.acts; case 'empty': return c.empty
      case 'cat': { let k = 0; for (const x of c.items) if (x.def.cat === e.cat) k++; return k }
      case 'adjCat': return +(adjL(c.items, c.i)?.def.cat === e.cat) + +(adjR(c.items, c.i)?.def.cat === e.cat)
      case 'items': return c.items.length; case 'destroyed': return c.destroyed; case 'spent': return c.spent; case 'dealt': return c.dealt; case 'wins': return c.wins; case 'summons': return c.summons; case 'mem': return 1; case 'level': return 1
    }
  }
}
const adjL = (a: Placed[], i: number) => i > 0 && i < 100 && a[i - 1].pos + a[i - 1].def.size === a[i].pos ? a[i - 1] : undefined
const adjR = (a: Placed[], i: number) => i >= 0 && i < a.length - 1 && a[i].pos + a[i].def.size === a[i + 1].pos ? a[i + 1] : undefined
const hasDmg = new WeakMap<ItemDef, boolean>()
const isAttack = (d: ItemDef) => { let v = hasDmg.get(d); if (v === undefined) { v = d.abilities.some(a => a.on.on === 'activate' && a.on.scope === 'self' && a.do.some(f => f.op === 'dmg')); hasDmg.set(d, v) } return v }

export function estimate(bag: Placed[], slots: number, gold: number, hp: number, auras: Aura[], wins: number): Est {
  const items = bag.length > 1 ? [...bag].sort((a, b) => a.pos - b.pos) : bag
  const N = items.length, M = N + auras.length
  const abs: Ability[][] = []
  for (const i of items) abs.push(i.def.abilities)
  for (const a of auras) abs.push(a.abilities)
  let used = 0
  for (const i of items) used += i.def.size
  const spd = new Float64Array(N), pow = new Float64Array(N), crit = new Float64Array(N), critd = new Float64Array(N), rep = new Float64Array(N), multi = new Float64Array(N)
  let E = new Float64Array(M * NC)
  const S = { gold, energy: 6, souls: 0, shield: 0, poison: 0, burn: 0, destroyed: 0, summons: 0, spent: 0 }
  const per = new Array<number>(N).fill(0)
  let o = { dmg: 0, dot: 0, def: 0, ctrl: 0, gold: 0, energy: 0, souls: 0, growth: 0, econ: 0, burst: 0, links: 0 }
  let supE = 1, supS = 1, supG = 1
  const act = new Float64Array(N)
  for (let pass = 0; pass < 3; pass++) {
    const nE = new Float64Array(M * NC)
    for (let i = 0; i < N; i++) {
      const it = items[i], d = it.def
      const sp = 1 + (it.spd + spd[i] + (d.path === 'haste' ? 18 * (it.level - 1) : 0)) / 100
      act[i] = d.cd ? (Math.min(1 / .3, Math.max(.1, sp) / d.cd) + Math.min(rep[i], 2)) * (1 + multi[i] + (d.path === 'echo' && it.level > 2 ? it.level - 2 : 0)) : 0
      nE[i * NC] = act[i]
      if (isAttack(d)) nE[i * NC + 1] = act[i]
    }
    const sum = new Float64Array(NC)
    for (let i = 0; i < M; i++) for (let c = 2; c < NC; c++) sum[c] += E[i * NC + c]
    for (let i = 0; i < N; i++) { sum[0] += nE[i * NC]; sum[1] += nE[i * NC + 1] }
    if (S.poison > .5) sum[CI.poisonTick] = 1
    if (S.burn > .5) sum[CI.burnTick] = 1
    sum[CI.dmgTaken] += 1.1; sum[CI.dmgDealt] += sum[1]
    const nspd = new Float64Array(N), npow = new Float64Array(N), ncrit = new Float64Array(N), ncritd = new Float64Array(N), nrep = new Float64Array(N), nmulti = new Float64Array(N)
    o = { dmg: 0, dot: 0, def: 0, ctrl: 0, gold: 0, energy: 0, souls: 0, growth: 0, econ: 0, burst: 0, links: 0 }
    let needE = 0, needS = 0, needG = 0, poisonIn = 0, burnIn = 0, destroyed = 0, summons = 0, spent = 0
    const val = new Array<number>(N).fill(0)
    for (let i = 0; i < M; i++) {
      const it = i < N ? items[i] : null, L = adjL(items, i < N ? i : -1), R = i < N ? adjR(items, i) : undefined
      const lv = it ? LEVEL_MUL[it.level] : 1, ut = it ? LEVEL_UTIL[it.level] : 1
      const pw = it ? lv * Math.max(.05, 1 + (it.pow + pow[i] + (it.def.path === 'might' ? 15 * (it.level - 1) : 0)) / 100) : 1
      const cr = it ? Math.min(2, (it.def.crit + it.crit + crit[i] + (it.def.path === 'precision' ? 18 * (it.level - 1) : 0)) / 100) : 0
      const ctx: Ctx = { gold: S.gold, energy: S.energy, souls: S.souls, shield: S.shield, poison: S.poison, burn: S.burn, destroyed: S.destroyed, summons: S.summons, spent: S.spent, empty: slots - used, items, i: i < N ? i : 100, wins, acts: it ? act[i] * T / 2 : 0, dealt: 100, ev: 15, hp }
      for (const a of abs[i]) {
        const on = a.on, c = CI[on.on]
        let f = 0, once = false
        if (c !== undefined) {
          const sc = on.scope ?? 'ally'
          if (sc === 'self') f = c < 2 && i < N ? nE[i * NC + c] : E[i * NC + c]
          else if (sc === 'foe') f = c === 0 ? 1.1 : c === 1 ? .6 : .2
          else if (c < 2 && (on.cat || sc !== 'ally')) for (let j = 0; j < N; j++) {
            const x = items[j]
            if (on.cat && x.def.cat !== on.cat) continue
            if (sc === 'adj' ? x !== L && x !== R : sc === 'left' ? x !== L : sc === 'right' ? x !== R : sc === 'other' ? j === i : false) continue
            f += nE[j * NC + c]
          }
          else f = sum[c]
          if (f > .02 && sc !== 'self') o.links++
        } else switch (on.on) {
          case 'timer': f = (1 + (it ? (it.spd + spd[i]) / 100 : 0)) / Math.max(.3, on.sec!); break
          case 'start': f = 1 / T; once = true; break
          case 'lowHp': f = .8 / (T * 1.3); once = true; break
          case 'threshold': { const v = on.res === 'gold' ? S.gold : on.res === 'energy' ? S.energy * 2 : on.res === 'souls' ? S.souls * 2 : on.res === 'shield' ? S.shield * 1.5 : 0; f = v >= on.at! ? .7 / T : 0; once = true; break }
          case 'shieldBreak': f = S.shield > 0 ? .1 : .02; break
          case 'end': f = 0; break
        }
        if (c === undefined && ['end', 'round', 'buy', 'sell', 'upgrade', 'reroll'].includes(on.on)) {
          const k = on.on === 'end' || on.on === 'round' ? 1 : on.on === 'buy' ? 1.6 : on.on === 'reroll' ? 1.2 : .7
          for (const x of a.do) { if (x.op === 'gain') o.econ += k / (on.every ?? 1) * ev(x.amt, ctx); else if (x.op === 'grow') o.growth += k * ev(x.amt, ctx) * (it ? it.def.size : 1) }
          continue
        }
        f /= on.every ?? 1
        f = Math.min(f, 4)
        if (a.limit) f = Math.min(f, a.limit / T)
        f *= (a.p ?? 100) / 100
        if (a.if) { const x = ev(a.if.a, ctx), y = ev(a.if.b, ctx); f *= (a.if.a.k === 'stat' && (a.if.a.s === 'missHp' || a.if.a.s === 'time')) ? .5 : (a.if.op === '>=' ? x >= y : x < y) ? 1 : .08 }
        if (a.cost) {
          if (a.cost.res === 'energy') { needE += f * a.cost.amt; f *= supE } else if (a.cost.res === 'souls') { needS += f * a.cost.amt; f *= supS }
          else if (a.cost.res === 'gold') { needG += f * a.cost.amt; f *= supG; spent += f * a.cost.amt * T; nE[i * NC + CI.goldSpend] += f } else o.def -= f * a.cost.amt * .8
        }
        if (f <= 0) continue
        let v = 0
        for (const x of a.do) v += fx(x, i, f, once, ctx, pw, ut, cr, critd[i] ?? 0)
        if (it) val[i] += v
      }
    }
    function targets(s: Sel, i: number): number[] {
      const r: number[] = []
      const li = i < N ? items.indexOf(adjL(items, i)!) : -1, ri = i < N ? items.indexOf(adjR(items, i)!) : -1
      const ext = (sgn: number) => { let b = -1; for (let j = 0; j < N; j++) if (j !== i && items[j].def.cd && (b < 0 || sgn * (items[j].def.cd - items[b].def.cd) > 0)) b = j; if (b >= 0) r.push(b) }
      switch (s.s) {
        case 'self': if (i < N) r.push(i); break
        case 'left': if (li >= 0) r.push(li); break
        case 'right': if (ri >= 0) r.push(ri); break
        case 'adj': if (li >= 0) r.push(li); if (ri >= 0) r.push(ri); break
        case 'all': for (let j = 0; j < N; j++) r.push(j); break
        case 'others': for (let j = 0; j < N; j++) if (j !== i) r.push(j); break
        case 'cat': for (let j = 0; j < N; j++) if (items[j].def.cat === s.cat) r.push(j); break
        case 'small': for (let j = 0; j < N; j++) if (items[j].def.size === 1) r.push(j); break
        case 'common': for (let j = 0; j < N; j++) if (items[j].def.rarity === 0) r.push(j); break
        case 'nearest': case 'farthest': { let b = -1; for (let j = 0; j < N; j++) if (j !== i && items[j].def.cat === s.cat && (b < 0 || (s.s === 'nearest') === (Math.abs(items[j].pos - (items[i]?.pos ?? 0)) < Math.abs(items[b].pos - (items[i]?.pos ?? 0))))) b = j; if (b >= 0) r.push(b); break }
        case 'fastest': ext(-1); break
        case 'slowest': ext(1); break
        case 'random': ext(1); break
        case 'source': if (i < N) r.push(i); else ext(1); break
      }
      return r
    }
    function fx(x: Effect, i: number, f: number, once: boolean, ctx: Ctx, pw: number, ut: number, cr: number, cd: number): number {
      const add = (ch: number, r: number) => { nE[i * NC + ch] += r }
      switch (x.op) {
        case 'dmg': { const v = Math.max(0, ev(x.amt, ctx)) * pw * (1 + Math.min(cr, 1) * (1 + (cd + Math.max(0, cr * 100 - 100)) / 100)) * f; o.dmg += v; if (once) o.burst += v * T; if (cr > 0) add(2, f * Math.min(1, cr)); return v }
        case 'heal': { const v = ev(x.amt, ctx) * pw * f; o.def += v * .75; add(3, f); add(4, f * .35); return v * .8 }
        case 'shield': { const v = ev(x.amt, ctx) * pw * f; o.def += v * .9; add(5, f); return v * .9 }
        case 'poison': { const v = ev(x.amt, ctx) * pw * f; poisonIn += v; add(6, f); return v * 7 }
        case 'burn': { const v = ev(x.amt, ctx) * pw * f; burnIn += v; add(8, f); return v * 3.5 }
        case 'selfDmg': case 'selfPoison': case 'selfBurn': { const v = ev(x.amt, ctx) * f * (x.op === 'selfDmg' ? 1 : x.op === 'selfPoison' ? 7 : 3.5); o.def -= v * .85; return -v }
        case 'cleanse': { const v = Math.min(6, ev(x.amt, ctx) * f); o.def += v; return v }
        case 'freeze': case 'silence': case 'slow': { const w = (x.sel.s === 'foeAll' ? 4 : 1) * ({ self: 1, left: 1, right: 1, adj: 1.8 } as any)[x.sel.s] || (x.sel.s === 'foeAll' ? 4 : 1); const v = Math.min(5, ev(x.amt, ctx) * ut) * f * w * (x.op === 'slow' ? 4 : 9); if (!x.sel.s.startsWith('foe')) { o.def -= v; return -v } o.ctrl += Math.min(v, 14); if (x.op === 'freeze') add(10, f); return v }
        case 'haste': case 'charge': { const s = ev(x.amt, ctx) * ut * f; let v = 0; for (const t of targets(x.sel, i)) if (items[t].def.cd) { nspd[t] += 100 * Math.min(s, x.op === 'haste' ? 1 : 3); v += s * items[t].def.size * 5 } return v }
        case 'gain': case 'steal': {
          const q = ev(x.amt, ctx) * ut * f
          if (x.res === 'gold') { o.gold += q; add(12, f); return q * 9 }
          if (x.res === 'energy') { o.energy += q; add(14, f); return q * 1.5 }
          if (x.res === 'souls') { o.souls += q; add(15, f); return q * 4 }
          o.def += q * .9; return q * .9
        }
        case 'spend': return 0
        case 'convert': {
          const sup = x.from === 'gold' ? S.gold / T : x.from === 'energy' ? S.energy / 6 + .6 : x.from === 'souls' ? S.souls / 7 : x.from === 'shield' ? S.shield / 6 : 4
          const q = Math.min(sup, ev(x.amt, ctx) * f), out = q * x.rate
          if (q <= .01) return 0
          add(16, f * .8); if (x.from === 'gold') { add(13, f * .8); spent += q * T; needG += q } if (x.from === 'hp') o.def -= q * .8; if (x.from === 'shield') o.def -= q * .6
          if (x.to === 'shield') { o.def += out * .9; add(5, f) } else if (x.to === 'hp') { o.def += out * .75; add(3, f) } else if (x.to === 'poison') { poisonIn += out; add(6, f) } else if (x.to === 'burn') { burnIn += out; add(8, f) } else if (x.to === 'energy') { o.energy += out; add(14, f) } else if (x.to === 'souls') { o.souls += out; add(15, f) } else if (x.to === 'gold') { o.gold += out; add(12, f) }
          return out * ({ shield: .9, hp: .75, poison: 7, burn: 3.5, energy: 1.5, souls: 4, gold: 9 } as any)[x.to]
        }
        case 'buff': {
          const a = ev(x.amt, ctx) * (x.stat === 'multi' ? 1 : ut), acc = once ? a : a * f * T * .5
          let v = 0
          for (const t of targets(x.sel, i)) {
            if (x.stat === 'pow') npow[t] += acc; else if (x.stat === 'mul') npow[t] += acc * 100; else if (x.stat === 'spd') nspd[t] += acc; else if (x.stat === 'crit') ncrit[t] += acc; else if (x.stat === 'critd') ncritd[t] += acc; else nmulti[t] += Math.min(3, acc)
            v += acc / 100 * items[t].def.size * 6 * (x.stat === 'mul' || x.stat === 'multi' ? 100 : x.stat === 'critd' ? .2 : 1)
          }
          return v
        }
        case 'drain': { if (i < N) { const a = ev(x.amt, ctx) * f * T * .5; for (const t of targets(x.sel, i)) npow[t] -= Math.min(90, a); npow[i] += a } return 0 }
        case 'repeat': { let v = 0; for (const t of targets(x.sel, i)) if (t !== i && items[t].def.cd) { nrep[t] += f; v += f * items[t].def.cd * items[t].def.size * 6 } return v }
        case 'copy': { let v = 0; for (const t of targets(x.sel, i)) if (t !== i) for (const ab of items[t].def.abilities) if (ab.on.on === 'activate' && ab.on.scope === 'self') for (const y of ab.do) if (y.op !== 'copy' && y.op !== 'repeat') v += fx(y, i, f, once, ctx, pw, ut, cr, cd); return v }
        case 'destroy': { for (const t of targets(x.sel, i)) if (t !== i && i < N) { npow[t] -= 200; npow[i] += ev(x.amt, ctx) + items[t].pow; destroyed++; add(11, .1) } return 0 }
        case 'summon': { const n = Math.min(6, f * x.secs), v = ev(x.amt, ctx) * pw / 2 * n; summons += n; o.dmg += v * .9; add(17, f); add(11, Math.min(f, 1)); add(0, 0); return v }
        case 'ward': { const v = 12 * Math.min(.6, ev(x.amt, ctx) / 100) * Math.min(1, f * x.secs); o.dmg += v; return v }
        case 'luck': return 2
        case 'grow': case 'mem': return 0
        case 'mutate': return 0
      }
    }


    S.poison = Math.min(1e6, poisonIn * T * .5); S.burn = Math.min(1e6, burnIn * 4.2)
    o.dot = poisonIn * T * .5 + burnIn * 4
    S.shield = Math.max(0, o.def) * 3; S.destroyed = destroyed; S.summons = summons; S.spent = spent * .5
    S.energy = Math.min(1e6, (1 + o.energy) * (needE > 0 ? 3 : 7)); S.souls = (o.souls + sum[11]) * 6
    S.gold = Math.max(0, gold + (o.gold - needG) * T * .5)
    supE = needE > 0 ? Math.min(1, (1 + o.energy) / needE) : 1
    supS = needS > 0 ? Math.min(1, (o.souls + sum[11]) / needS) : 1
    supG = needG > 0 ? Math.min(1, (gold / T + o.gold) / needG) : 1
    for (let i = 0; i < N; i++) { spd[i] = Math.min(900, nspd[i]); pow[i] = Math.min(1e5, npow[i]); crit[i] = ncrit[i]; critd[i] = ncritd[i]; rep[i] = nrep[i]; multi[i] = Math.min(4, nmulti[i]); per[i] = val[i] }
    E = nE
  }
  const off = Math.max(.5, o.dmg + o.dot)
  const ehp = Math.max(.25, 1 + (o.def * 12 + o.ctrl * 10) / hp)
  return { ...o, strength: off * ehp, per }
}
export type { Cat }
