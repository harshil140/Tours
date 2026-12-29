import { ItemInst, Placed, SideInput } from '../core/types'
import { Rng } from '../core/rng'
import { Action, applyAction, check, cloneRun, CONFIG, interest, Run, sideOf } from '../core/run'
import { Arena } from './arena'
import { estimate } from './model'
import { decode, estScore } from './utility'
import { estOf } from './encode'
import { Persona, NEUTRAL, taste } from './personas'

/**
 * Evolutionary shopping. A genome is a priority order over everything owned plus everything on sale,
 * and a priority list of upgrades. Decoding plays legal actions on a copy of the run, so illegal
 * genomes are repaired rather than trusted. Selection is Pareto-based over three objectives.
 */
interface Genome { order: string[]; ups: string[] }
export interface Plan { actions: Action[]; run: Run; obj: number[]; genome: Genome }
const KEEP_GOLD = [0, 5, 10, 15]

function develop(base: Run, g: Genome, floor: number): Plan {
  const r = cloneRun(base), actions: Action[] = []
  const doit = (a: Action) => { if (check(r, a)) return false; applyAction(r, a); actions.push(a); return true }
  const uidOf = new Map<string, number>()
  for (const x of [...r.bag, ...r.stash]) uidOf.set('u' + x.uid, x.uid)
  // Which keys fit, in priority order?
  let room = r.slots, gold = r.gold
  const want: string[] = []
  for (const k of g.order) {
    const own = k[0] === 'u', o = own ? null : r.shop[+k.slice(1)]
    const def = own ? [...r.bag, ...r.stash].find(x => 'u' + x.uid === k)?.def : o?.def
    if (!def || def.size > room) continue
    if (!own) { if (o!.sold || gold - o!.price < floor) continue; gold -= o!.blood ? 0 : o!.price }
    want.push(k); room -= def.size
  }
  const buys = want.filter(k => k[0] === 'o')
  if (buys.length) {
    // Sell what the plan has no place for, lowest priority first, but only as many as needed.
    const losers = [...uidOf.keys()].filter(k => !want.includes(k)).sort((a, b) => g.order.indexOf(b) - g.order.indexOf(a))
    let spare = losers.length - CONFIG.stash
    for (const k of losers) if (spare-- > 0 || r.stash.length >= CONFIG.stash) doit({ t: 'sell', uid: uidOf.get(k)! })
    for (const k of buys) {
      const i = +k.slice(1), a: Action = { t: 'buy', i }, uid = r.uid
      const lose = () => [...r.bag].find(b => { const kk = [...uidOf].find(e => e[1] === b.uid)?.[0]; return kk && !want.includes(kk) })
      if (check(r, a)) { const l = lose(); if (l) doit({ t: 'sell', uid: l.uid }) }
      if (doit(a)) uidOf.set(k, uid)
    }
  }
  const all: ItemInst[] = [...r.bag, ...r.stash]
  const pr = (x: ItemInst) => { const k = [...uidOf].find(e => e[1] === x.uid)![0], i = g.order.indexOf(k); return want.includes(k) ? i : 1000 + i }
  const idx = all.map((_, i) => i).sort((a, b) => pr(all[a]) - pr(all[b]))
  const d = decode(all, idx, r.slots)
  if (d.rest.length <= CONFIG.stash && d.bag.length) doit({ t: 'arrange', layout: d.bag.map(b => [b.uid, b.pos]) })
  for (const k of g.ups) { const u = uidOf.get(k); if (u !== undefined && r.bag.some(b => b.uid === u)) { const g0 = r.gold; const c = cloneRun(r); if (!check(c, { t: 'upgrade', uid: u })) { applyAction(c, { t: 'upgrade', uid: u }); if (c.gold >= floor || g0 < floor) doit({ t: 'upgrade', uid: u }) } } }
  return { actions, run: r, obj: [], genome: g }
}
export const dominates = (a: number[], b: number[]) => { let s = false; for (let i = 0; i < a.length; i++) { if (a[i] < b[i]) return false; if (a[i] > b[i]) s = true } return s }
/** Non-dominated rank for each point; 0 is the Pareto front. */
export function paretoRanks(p: number[][]): number[] {
  const rank = new Array(p.length).fill(-1)
  let left = p.length, r = 0
  while (left > 0) {
    const front = p.map((_, i) => i).filter(i => rank[i] < 0 && !p.some((q, j) => rank[j] < 0 && j !== i && dominates(q, p[i])))
    for (const i of front) rank[i] = r
    left -= front.length; r++
  }
  return rank
}
export interface EvoOpts { pop: number; gens: number; foes: number; persona?: Persona; extra?: SideInput[] }
export function evolveShop(base: Run, arena: Arena, rng: Rng, o: EvoOpts): Plan[] {
  const p = o.persona ?? NEUTRAL
  const own = [...base.bag].sort((a, b) => a.pos - b.pos).concat(base.stash as Placed[]).map(x => 'u' + x.uid)
  const offers = base.shop.map((s, i) => s.sold ? '' : 'o' + i).filter(Boolean)
  const keys = [...own, ...offers]
  const evalPlan = (pl: Plan) => {
    const s = sideOf(pl.run, ''), e = estOf(pl.run)
    const now = arena.score(s, base.round, o.foes, o.extra)
    const mean = now.reduce((a, b) => a + b, 0) / now.length
    pl.obj = [mean + taste(p, pl.run.bag.map(b => b.def), e) * .5, Math.min(...now) + .1 * mean, .012 * Math.min(40, pl.run.gold) * p.gold + .03 * interest(pl.run) * p.gold + .03 * e.econ * p.econ + .008 * p.growth * Math.min(12, e.growth)]
    return pl
  }
  const floorOf = () => rng.pick(KEEP_GOLD)
  const pop: Plan[] = []
  const seedG: Genome = { order: [...own, ...offers], ups: [...own] }
  pop.push(evalPlan(develop(base, { order: own, ups: [] }, 0)), evalPlan(develop(base, seedG, 0)))
  while (pop.length < o.pop) {
    const order = rng.shuffle([...keys])
    pop.push(evalPlan(develop(base, { order, ups: rng.shuffle([...keys]).slice(0, rng.int(3)) }, floorOf())))
  }
  for (let g = 0; g < o.gens; g++) {
    const kids: Plan[] = []
    for (let k = 0; k < o.pop; k++) {
      const pick = () => { const a = pop[rng.int(pop.length)], b = pop[rng.int(pop.length)]; return scalar(a, p, base) > scalar(b, p, base) ? a : b }
      const a = pick().genome, b = pick().genome
      // Order crossover: a slice from one parent, the rest in the other's order.
      const src = a.order.length >= keys.length ? a.order : [...a.order, ...keys.filter(x => !a.order.includes(x))]
      const i = rng.int(src.length), j = i + rng.int(src.length - i)
      const cut = src.slice(i, j + 1), rest = [...b.order, ...keys.filter(x => !b.order.includes(x))].filter(x => !cut.includes(x))
      const order = [...rest.slice(0, i), ...cut, ...rest.slice(i)]
      for (let m = 0; m < 1 + rng.int(2); m++) { const x = rng.int(order.length), y = rng.int(order.length); const [q] = order.splice(x, 1); order.splice(y, 0, q) }
      let ups = rng.chance(.5) ? [...a.ups] : [...b.ups]
      if (rng.chance(.4)) ups = rng.chance(.5) ? [rng.pick(keys), ...ups] : ups.slice(1)
      kids.push(evalPlan(develop(base, { order, ups: [...new Set(ups)] }, floorOf())))
    }
    const all = [...pop, ...kids], rank = paretoRanks(all.map(x => x.obj))
    const idx = all.map((_, i) => i).sort((x, y) => rank[x] - rank[y] || scalar(all[y], p, base) - scalar(all[x], p, base))
    const seen = new Set<string>(); pop.length = 0
    for (const i of idx) { const k = sig(all[i].run); if (seen.has(k)) continue; seen.add(k); pop.push(all[i]); if (pop.length >= o.pop) break }
  }
  return pop.sort((a, b) => scalar(b, p, base) - scalar(a, p, base))
}
const sig = (r: Run) => r.gold + '|' + r.bag.map(b => b.def.id + b.level).join()
export const scalar = (pl: Plan, p: Persona, r: Run) => pl.obj[0] * (1 - .25 * p.risk) + pl.obj[1] * .25 + pl.obj[2] * (r.lives <= 2 ? .5 : 1) * Math.min(1, (11 - r.wins) / 5)

/** Position-only evolution against real fights; used to polish a board and by the Build Lab hint. */
export function evolveLayout(r: Run, arena: Arena, rng: Rng, evals: number, foes: number, extra?: SideInput[]): Action | null {
  const all: ItemInst[] = [...[...r.bag].sort((a, b) => a.pos - b.pos), ...r.stash]
  if (all.length < 2) return null
  const s = sideOf(r, ''), quick = estScore(r)
  const real = (bag: Placed[]) => arena.mean({ ...s, items: bag }, r.round, foes, extra)
  let best = { o: all.map((_, i) => i), v: -1, bag: r.bag as Placed[] }
  best.v = real(r.bag)
  const v0 = best.v
  const pool = [best]
  for (let k = 0; k < evals; k++) {
    // Propose several cheap variants, spend a real evaluation only on the analytic favourite.
    let cand: { o: number[]; bag: Placed[]; q: number } | null = null
    for (let t = 0; t < 4; t++) {
      const o = [...rng.pick(pool).o]
      for (let m = 0; m < 1 + rng.int(2); m++) { const i = rng.int(o.length), j = rng.int(o.length); const [x] = o.splice(i, 1); o.splice(j, 0, x) }
      const d = decode(all, o, r.slots)
      if (d.rest.length > CONFIG.stash || !d.bag.length) continue
      const q = quick(d.bag) * rng.range(.8, 1.25)
      if (!cand || q > cand.q) cand = { o, bag: d.bag, q }
    }
    if (!cand) continue
    const v = real(cand.bag)
    pool.push({ o: cand.o, v, bag: cand.bag })
    pool.sort((a, b) => b.v - a.v)
    if (pool.length > 5) pool.length = 5
  }
  best = pool[0]
  return best.v > v0 + 1e-4 ? { t: 'arrange', layout: best.bag.map(b => [b.uid, b.pos]) } : null
}
export { estimate }
