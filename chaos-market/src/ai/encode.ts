import { ItemDef, ItemInst, LEVEL_MUL, Placed } from '../core/types'
import { CH, estimate, Est } from './model'
import { Action, applyAction, baseHp, cloneRun, CONFIG, expandCost, income, interest, maxHp, mods, priceOf, rerollCost, Run, sideOf, upgradeCost, usedSlots } from '../core/run'
import { UNIT } from '../core/generator'

/**
 * Machine-readable observation. Tokens describe what items do, never which item they are,
 * so the network can only generalise through mechanics. Zones: 0 board, 1 stash, 2 shop.
 */
const OUTS = ['dmg', 'heal', 'shield', 'poison', 'burn', 'energy', 'souls', 'gold', 'freeze', 'haste', 'pow', 'spd', 'crit', 'repeat', 'summon', 'convert', 'destroy', 'econ', 'grow', 'self'] as const
const OI = Object.fromEntries(OUTS.map((o, i) => [o, i])) as Record<string, number>
const RATE: Record<string, number> = { activate: .6, attack: .5, crit: .14, heal: .25, overheal: .12, shieldGain: .3, poisonApply: .28, poisonTick: .7, burnApply: .28, burnTick: .7, freeze: .15, destroyed: .1, goldGain: .2, goldSpend: .18, energyGain: .25, soulGain: .15, convert: .15, summon: .15, dmgDealt: .6, dmgTaken: 1, start: 1 / 14, lowHp: 1 / 17, threshold: 1 / 24, shieldBreak: .08 }
const ST = OUTS.length + CH.length + 8
export const TOKEN = ST + 12
const stat = new WeakMap<ItemDef, Float32Array>()
const lg = (v: number) => v >= 0 ? Math.log1p(v) : -Math.log1p(-v)
function staticVec(d: ItemDef): Float32Array {
  let v = stat.get(d)
  if (v) return v
  v = new Float32Array(ST)
  const o = OUTS.length
  for (const a of d.abilities) {
    const on = a.on
    let f = on.on === 'timer' ? 1 / on.sec! : on.on === 'activate' && on.scope === 'self' ? 1 / Math.max(.5, d.cd) : RATE[on.on] ?? 0
    f = f / (on.every ?? 1) * (a.p ?? 100) / 100
    const ci = (CH as readonly string[]).indexOf(on.on)
    if (ci >= 0 && on.scope !== 'self') v[o + ci] += on.scope === 'foe' ? .3 : 1
    if (on.scope === 'left') v[o + CH.length] = 1
    if (on.scope === 'right') v[o + CH.length + 1] = 1
    if (on.scope === 'adj') v[o + CH.length + 2] = 1
    if (a.cost) v[o + CH.length + 3 + (a.cost.res === 'energy' ? 0 : a.cost.res === 'gold' ? 1 : 2)] += f * a.cost.amt / 3
    if (on.cat) v[o + CH.length + 6] = 1
    for (const x of a.do) {
      if ('sel' in x && ['left', 'right', 'adj'].includes(x.sel.s)) v[o + CH.length + 7] = 1
      // Magnitude with every scaling source at a nominal value of its own expectation.
      const m = 'amt' in x ? nominal(x.amt) : 1
      const add = (k: string, q: number) => { v![OI[k]] += q }
      switch (x.op) {
        case 'dmg': case 'heal': case 'shield': add(x.op, m * f / 5); break
        case 'poison': add('poison', m * f); break
        case 'burn': add('burn', m * f * .6); break
        case 'selfDmg': case 'selfPoison': case 'selfBurn': add('self', m * f / 4); break
        case 'freeze': case 'slow': case 'silence': add('freeze', m * f * 2); break
        case 'haste': case 'charge': add('haste', m * f * 2); break
        case 'gain': case 'steal': if (RATE[on.on] === undefined && on.on !== 'timer') add('econ', m); else add(x.res === 'maxHp' ? 'shield' : x.res, m * f * (x.res === 'gold' ? 4 : 1)); break
        case 'buff': add(x.stat === 'spd' ? 'spd' : x.stat === 'crit' || x.stat === 'critd' ? 'crit' : 'pow', x.stat === 'mul' || x.stat === 'multi' ? m * 5 * (f > .2 ? 2 : 1) : m * f / 4); break
        case 'repeat': case 'copy': add('repeat', f * 5); break
        case 'summon': add('summon', m * f); break
        case 'convert': add('convert', 1); break
        case 'destroy': case 'drain': add('destroy', 1); break
        case 'grow': add('grow', m); break
        case 'ward': add('shield', m * f / 5); break
        default: break
      }
    }
  }
  for (let i = 0; i < OUTS.length; i++) v[i] = lg(v[i])
  stat.set(d, v)
  return v
}
type E = import('../core/types').Expr
const NOM: Record<string, number> = { gold: 9, energy: 6, souls: 2.5, shield: 60, poison: 9, burn: 9, hp: 300, maxHp: 500, missHp: 38, time: 9, acts: 3.2, empty: 1.8, cat: 1.2, adjCat: .6, items: 5, destroyed: .8, spent: 2, wins: 3.5, summons: 1.2, mem: 1, level: 1, dealt: 100 }
const nominal = (e: E): number => e.k === 'n' ? e.v : e.k === 'ev' ? 15 : e.k === 'res' ? NOM[e.r] : e.k === 'stat' ? NOM[e.s] : e.k === 'add' ? nominal(e.a) + nominal(e.b) : e.k === 'mul' ? nominal(e.a) * nominal(e.b) : e.k === 'floor' ? nominal(e.a) : e.k === 'min' ? Math.min(nominal(e.a), nominal(e.b)) : Math.max(nominal(e.a), nominal(e.b))

const KINDS = ['none', 'buy', 'sell', 'upgrade', 'fuse', 'reroll', 'expand', 'bond', 'loan', 'ready', 'event'] as const
export const GLOBAL = 34 + KINDS.length + 14
export interface Obs { n: number; tokens: Float32Array; zones: Uint8Array; g: Float32Array }
export const MAX_TOKENS = 26

export const estOf = (r: Run): Est => { const s = sideOf(r, ''); return estimate(s.items, s.slots, s.gold, s.hp, s.auras, s.wins) }
/** What a middling build manages at this round; used to put strength on one scale across a run. */
export const refStrength = (round: number) => 14 + 9 * round + 1.6 * round * round

export function encode(r: Run, kind: (typeof KINDS)[number] = 'none', before?: Est, out?: Obs): Obs {
  const o = out ?? { n: 0, tokens: new Float32Array(MAX_TOKENS * TOKEN), zones: new Uint8Array(MAX_TOKENS), g: new Float32Array(GLOBAL) }
  o.tokens.fill(0); o.g.fill(0); o.n = 0
  const e = estOf(r), m = mods(r)
  const bag = [...r.bag].sort((a, b) => a.pos - b.pos)
  const tok = (d: ItemDef, i: ItemInst | null, zone: number, per: number, price: number) => {
    if (o.n >= MAX_TOKENS) return
    const b = o.n * TOKEN, t = o.tokens
    t.set(staticVec(d), b)
    let k = b + ST
    t[k++] = d.size / 3; t[k++] = d.rarity / 6; t[k++] = d.cd / 8; t[k++] = d.cd ? 1 : 0; t[k++] = i ? i.level / 4 : .25; t[k++] = i ? lg(i.pow / 25) : 0
    t[k++] = (d.crit + (i?.crit ?? 0)) / 50; t[k++] = lg(per / 4); t[k++] = price / 10; t[k++] = price > 0 && price <= r.gold ? 1 : 0; t[k++] = i ? lg(LEVEL_MUL[i.level] * (1 + i.pow / 100)) : 0; t[k++] = d.curse ? 1 : 0
    o.zones[o.n++] = zone
  }
  bag.forEach((i, k) => tok(i.def, i, 0, e.per[k] ?? 0, 0))
  r.stash.forEach(i => tok(i.def, i, 1, 0, 0))
  if (kind !== 'reroll') for (const s of r.shop) if (!s.sold) tok(s.def, null, 2, 0, s.blood ? s.price : priceOf(r, s))
  const g = o.g, ref = refStrength(r.round)
  let k = 0
  g[k++] = lg(e.dmg / 5); g[k++] = lg(e.dot / 5); g[k++] = lg(e.def / 5); g[k++] = lg(e.ctrl / 4); g[k++] = Math.log(e.strength / ref); g[k++] = lg(e.gold); g[k++] = lg(e.energy / 2); g[k++] = lg(e.souls); g[k++] = lg(e.growth); g[k++] = lg(e.econ); g[k++] = lg(e.burst / 50); g[k++] = e.links / 10
  g[k++] = r.gold / 20; g[k++] = lg(r.gold) / 3; g[k++] = interest(r) / 5; g[k++] = income(r) / 10; g[k++] = r.lives / 5; g[k++] = r.wins / 10; g[k++] = r.round / 15; g[k++] = r.streak / 4; g[k++] = r.slots / 14; g[k++] = usedSlots(r.bag) / 14; g[k++] = r.stash.length / 3; g[k++] = r.bag.length / 8
  g[k++] = maxHp(r) / baseHp(r.round) - 1; g[k++] = r.loan ? r.loan.due * r.loan.rounds / 12 : 0; g[k++] = r.bonds.reduce((s, b) => s + b.amt, 0) / 12; g[k++] = Math.min(r.rolls, 8) / 5; g[k++] = Math.min(4, rerollCost(r)) / 3; g[k++] = r.slots < CONFIG.maxSlots ? expandCost(r) / 12 : 1.5
  let up = 99; for (const i of r.bag) up = Math.min(up, upgradeCost(r, i)); g[k++] = Math.min(up, 30) / 12
  g[k++] = before ? Math.log(e.strength / before.strength) : 0; g[k++] = r.boons.length / 2; g[k++] = r.maxLives === 3 ? 1 : 0
  g[k + KINDS.indexOf(kind)] = 1; k += KINDS.length
  for (const x of [m.inflation, m.bloodPrice / 30, m.sellDecay / 10, m.sellBonus / 25, m.interestCap / 2, m.income / 2, m.rerollCost, m.offers / 2, m.rarity / 2, m.mutateEvery / 3, m.upgradeCost / 20, m.fuseCost / 40, m.hp / 10, m.discount / 20]) g[k++] = x
  for (let i = 0; i < g.length; i++) g[i] = g[i] !== g[i] ? 0 : Math.max(-6, Math.min(6, g[i]))
  for (let i = 0; i < o.n * TOKEN; i++) { const v = o.tokens[i]; if (!(v > -8 && v < 8)) o.tokens[i] = v > 0 ? 8 : v < 0 ? -8 : 0 }
  return o
}

/** The state an action leads to. Rerolls lead to "gold spent, shop unknown", never to a peek. */
export function afterstate(r: Run, a: Action): Run {
  const c = cloneRun(r)
  if (a.t === 'reroll') { c.gold -= rerollCost(c); c.rolls++; c.shop = []; return c }
  if (a.t === 'ready') return c
  if (a.t === 'event') { c.event = { ...c.event! } }
  return applyAction(c, a)
}
export const actionKind = (a: Action): (typeof KINDS)[number] => (KINDS as readonly string[]).includes(a.t) ? a.t as any : 'none'
export type { Placed }
