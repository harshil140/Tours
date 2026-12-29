import { ItemInst, Placed } from '../core/types'
import { Rng } from '../core/rng'
import { Action, applyAction, check, CONFIG, interest, legalActions, rerollCost, Run, sideOf, usedSlots } from '../core/run'
import { estimate, Est } from './model'
import { afterstate, estOf, refStrength } from './encode'
import { NEUTRAL, Persona, taste } from './personas'

/** Packs an ordering of owned items onto the board, left to right. Whatever does not fit goes to the stash. */
export function decode(all: ItemInst[], order: number[], slots: number): { bag: Placed[]; rest: ItemInst[] } {
  const bag: Placed[] = [], rest: ItemInst[] = []
  let p = 0
  for (const k of order) { const it = all[k]; if (p + it.def.size <= slots) { bag.push({ ...it, pos: p }); p += it.def.size } else rest.push(it) }
  return { bag, rest }
}
/** Hill-climbs item order and board/stash choice. `score` may be the analytic model or real fights. */
export function arrange(r: Run, rng: Rng, iters: number, score: (bag: Placed[]) => number): Action | null {
  const all: ItemInst[] = [...[...r.bag].sort((a, b) => a.pos - b.pos), ...r.stash]
  const n = all.length
  if (n < 2) return null
  let order = all.map((_, i) => i)
  const legal = (o: number[]) => { const d = decode(all, o, r.slots); return d.rest.length <= CONFIG.stash && d.bag.length ? d.bag : null }
  let cur = legal(order)
  if (!cur) return null
  let best = score(cur)
  const base = best = Math.max(best, score(r.bag))
  let bestOrder: number[] | null = null
  for (let k = 0; k < iters; k++) {
    const o = [...order], i = rng.int(n), j = rng.int(n)
    if (i === j) continue
    if (rng.chance(.5)) { const t = o[i]; o[i] = o[j]; o[j] = t } else { const [x] = o.splice(i, 1); o.splice(j, 0, x) }
    const b = legal(o)
    if (!b) continue
    const v = score(b)
    if (v > best + 1e-6) { best = v; order = o; bestOrder = o }
  }
  if (!bestOrder || best <= base) return null
  return { t: 'arrange', layout: decode(all, bestOrder, r.slots).bag.map(b => [b.uid, b.pos]) }
}
export function estScore(r: Run): (bag: Placed[]) => number {
  const s = sideOf(r, '')
  return bag => estimate(bag, s.slots, s.gold, s.hp, s.auras, s.wins).strength
}
export function tidy(r: Run, rng: Rng, iters = 24) { const a = arrange(r, rng, iters, estScore(r)); if (a) applyAction(r, a) }

/** Heuristic value of a position, on roughly a log-strength scale. */
export function heuristic(r: Run, p: Persona = NEUTRAL, e: Est = estOf(r)): number {
  const left = Math.max(0, 11 - r.wins), late = Math.min(1, r.round / 9), desperate = r.lives <= 2 ? .6 : 1
  let v = Math.log(e.strength / refStrength(r.round))
  v += (.028 - .014 * late) * p.gold * desperate * Math.min(r.gold, 40) + .035 * p.gold * interest(r) * Math.min(1, left / 5) * desperate
  v += .035 * p.econ * e.econ * Math.min(1, left / 5) + .012 * p.growth * Math.min(12, e.growth) * Math.min(1, left / 4) + .02 * p.econ * Math.min(3, e.gold * 14)
  v += .012 * r.bonds.reduce((s, b) => s + b.amt, 0) - (r.loan ? .016 * r.loan.due * r.loan.rounds : 0)
  v += .0003 * r.hpBonus + .25 * r.lives + .03 * (r.slots - 10) + .02 * r.boons.length + .05 * r.fuseVouchers
  for (const s of r.stash) v += .012 * Math.min(6, s.paid)
  v += taste(p, r.bag.map(b => b.def), e)
  return v
}

/** Utility agent: one-step lookahead on the analytic model. No combat simulation. */
export function utilityAct(r: Run, rng: Rng, p: Persona = NEUTRAL): Action {
  const e0 = estOf(r), v0 = heuristic(r, p, e0)
  let best: Action = { t: 'ready' }, bv = v0 + .004
  let bestOffer = -9
  for (const a of legalActions(r)) {
    if (a.t === 'ready' || a.t === 'reroll' || a.t === 'loan' || (a.t === 'fuse' && rng.chance(.75))) continue
    const s = afterstate(r, a)
    if (a.t === 'buy' && s.stash.length > r.stash.length || a.t === 'fuse' || a.t === 'event') tidy(s, rng, 14)
    const v = heuristic(s, p)
    if (a.t === 'buy') bestOffer = Math.max(bestOffer, v - v0)
    if (v > bv) { bv = v; best = a }
  }
  if (best.t === 'ready' && r.phase === 'shop') {
    const c = rerollCost(r), spare = r.gold - c
    const want = (r.lives <= 2 ? 3 : 8) / p.reroll
    if (!check(r, { t: 'reroll' }) && spare >= want && r.rolls < 5 * p.reroll) return { t: 'reroll' }
    if (!r.bag.length) { const b = legalActions(r).find(a => a.t === 'buy'); if (b) return b }
  }
  if (best.t === 'ready' && r.phase === 'event') return legalActions(r).slice(-1)[0]
  return best
}
export function utilityShop(r: Run, rng: Rng, p: Persona = NEUTRAL): Run {
  for (let k = 0; k < 40 && (r.phase === 'shop' || r.phase === 'event'); k++) {
    const a = utilityAct(r, rng, p)
    if (a.t === 'ready') break
    applyAction(r, a)
    if (['buy', 'fuse', 'sell', 'event'].includes(a.t)) tidy(r, rng, 20)
  }
  tidy(r, rng, 40)
  return r
}
export { usedSlots }
