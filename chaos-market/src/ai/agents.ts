import { SideInput } from '../core/types'
import { hash, Rng } from '../core/rng'
import { Action, applyAction, check, cloneRun, legalActions, rerollCost, Run, sideOf, baseHp } from '../core/run'
import { PRICE } from '../core/generator'
import { Arena, observe } from './arena'
import { Net } from './net'
import { actionKind, afterstate, encode, estOf, refStrength } from './encode'
import { heuristic, tidy, utilityAct } from './utility'
import { NEUTRAL, Persona } from './personas'
import { evolveLayout, evolveShop, scalar } from './evolve'
import { makeOffer } from '../core/run'

export type AgentKind = 'random' | 'greedy' | 'utility' | 'search' | 'evo' | 'rl' | 'hybrid'
export const AGENT_KINDS: AgentKind[] = ['random', 'greedy', 'utility', 'search', 'evo', 'rl', 'hybrid']

/** Computation and judgement, never statistics: the only things difficulty changes. `slip` is the chance of playing a whole round carelessly. */
export interface Budget { width: number; depth: number; topK: number; foes: number; future: number; rerollSamples: number; evoPop: number; evoGens: number; layout: number; netWeight: number; temperature: number; slip: number }
export const BUDGETS = {
  easy: { width: 1, depth: 1, topK: 3, foes: 2, future: 0, rerollSamples: 0, evoPop: 0, evoGens: 0, layout: 0, netWeight: 0, temperature: .12, slip: .85 },
  normal: { width: 1, depth: 2, topK: 4, foes: 3, future: 0, rerollSamples: 0, evoPop: 0, evoGens: 0, layout: 4, netWeight: 0, temperature: .05, slip: .35 },
  hard: { width: 1, depth: 2, topK: 6, foes: 4, future: 2, rerollSamples: 1, evoPop: 0, evoGens: 0, layout: 12, netWeight: 4, temperature: 0, slip: .3 },
  nightmare: { width: 3, depth: 4, topK: 9, foes: 6, future: 2, rerollSamples: 4, evoPop: 14, evoGens: 3, layout: 30, netWeight: 4, temperature: 0, slip: 0 },
} satisfies Record<string, Budget>
export type Difficulty = keyof typeof BUDGETS

export interface Brain {
  kind: AgentKind; persona: Persona; budget: Budget
  arena?: Arena; net?: Net | null
  /** Boards actually met in earlier fights: legitimate opponent knowledge. */
  seen?: SideInput[]
}
const WORK: Budget = BUDGETS.hard

/** Plays the open shop (or event) to the point of being ready. Only `observe()` copies are ever inspected. */
export function playShop(run: Run, b: Brain, seed: number): { steps: number } {
  const rng = new Rng(hash('agent', seed, run.round))
  let steps = 0, salt = seed
  const act = (a: Action) => { applyAction(run, a); steps++ }
  if (b.kind === 'random') {
    while (steps < 14) { const l = legalActions(run); if (!l.length) break; const a = rng.pick(l); if (a.t === 'ready' || (run.phase === 'shop' && rng.chance(.15))) break; if (a.t === 'loan' && rng.chance(.7)) continue; act(a) }
  } else if (b.kind === 'greedy') {
    while (steps < 30) {
      const l = legalActions(run)
      if (run.phase === 'event') { act(l[0]); continue }
      // Highest sticker value first; no notion of interaction.
      const buys = l.filter(a => a.t === 'buy').map(a => ({ a, v: PRICE[run.shop[(a as any).i].def.rarity] * run.shop[(a as any).i].def.size })).sort((x, y) => y.v - x.v)
      const ups = l.filter(a => a.t === 'upgrade')
      if (buys.length) act(buys[0].a); else if (ups.length) act(ups[0]); else if (!check(run, { t: 'reroll' }) && run.gold - rerollCost(run) >= 6) act({ t: 'reroll' }); else break
    }
  } else if (b.kind === 'utility') {
    while (steps < 40) { const a = utilityAct(observe(run, salt++), rng, b.persona); if (a.t === 'ready') break; act(a); if (['buy', 'fuse', 'sell', 'event'].includes(a.t)) tidy(run, rng, 20) }
    tidy(run, rng, 40)
  } else if (b.kind === 'rl') {
    while (steps < 40) { const a = policyAct(observe(run, salt++), b.net!, 0, rng); if (a.t === 'ready') break; act(a); if (['buy', 'fuse', 'sell', 'event'].includes(a.t)) tidy(run, rng, 20) }
    tidy(run, rng, 40)
  } else if (b.kind === 'evo') {
    const ar = b.arena!, B = b.budget
    for (let g = 0; g < 6; g++) {
      if (run.phase === 'event') { act(utilityAct(observe(run, salt++), rng, b.persona)); continue }
      const o = observe(run, salt++), plans = evolveShop(o, ar, rng, { pop: Math.max(12, B.evoPop), gens: Math.max(3, B.evoGens), foes: B.foes, persona: b.persona, extra: b.seen })
      for (const a of plans[0].actions) if (!check(run, a)) act(a)
      if (rerollGain(observe(run, salt++), b, rng) > 0) act({ t: 'reroll' }); else break
    }
  } else searchShop(run, b, rng, act, () => salt++)
  if (run.phase === 'event') act(legalActions(run).slice(-1)[0])
  if (!run.bag.length) { const s = run.stash[0]; if (s) act({ t: 'move', uid: s.uid, pos: 0 }) }
  if (!run.bag.length) { const a = legalActions(run).find(x => x.t === 'buy') ?? (check(run, { t: 'loan' }) ? null : { t: 'loan' } as Action); if (a) { act(a); if (a.t === 'loan') { const c = legalActions(run).find(x => x.t === 'buy'); if (c) act(c) } } }
  return { steps }
}

/** Value of a position: simulated fights now and two rounds out, plus what the economy is worth later. */
export function evaluate(r: Run, b: Brain): number {
  const B = b.budget, ar = b.arena!, e = estOf(r), s = sideOf(r, '')
  const now = ar.mean(s, r.round, B.foes, b.seen)
  const fut = B.future ? ar.mean({ ...s, hp: s.hp + baseHp(r.round + B.future) - baseHp(r.round) }, r.round + B.future, Math.max(2, B.foes >> 1)) : now
  const h = heuristic(r, b.persona, e) - Math.log(e.strength / refStrength(r.round))
  let v = 2.2 * now + 1.6 * fut + h + .12 * Math.log(e.strength / refStrength(r.round))
  if (b.net && B.netWeight) v += B.netWeight * b.net.run(encode(r))[1]
  return v
}
interface Node { r: Run; v: number; path: Action[] }
function searchShop(run: Run, b: Brain, rng: Rng, act: (a: Action) => void, salt: () => number) {
  const B = b.budget
  if (B.slip && run.phase === 'event') act(rng.chance(B.slip) ? rng.pick(legalActions(run)) : bestEvent(observe(run, salt()), b, rng))
  if (rng.chance(B.slip)) {
    // A careless round: whatever looks expensive, wherever it fits, no second thoughts.
    for (let k = 0; k < 6; k++) { const l = legalActions(run).filter(a => a.t === 'buy' || a.t === 'upgrade'); if (!l.length) break; act(rng.pick(l)) }
    return
  }
  for (let cycle = 0; cycle < 8; cycle++) {
    if (run.phase === 'event') { act(bestEvent(observe(run, salt()), b, rng)); continue }
    const root = observe(run, salt())
    let best: Node = { r: root, v: evaluate(root, b), path: [] }
    let beam = [best]
    for (let d = 0; d < B.depth && beam.length; d++) {
      const next: Node[] = []
      for (const nd of beam) for (const c of proposals(nd.r, b, rng)) {
        const r = c.r
        const v = evaluate(r, b) + (B.temperature ? (rng.next() - .5) * 2 * B.temperature : 0)
        next.push({ r, v, path: [...nd.path, ...c.path] })
      }
      next.sort((x, y) => y.v - x.v)
      const seen = new Set<string>()
      beam = next.filter(x => { const k = x.r.gold + x.r.bag.map(i => i.def.id + i.level).sort().join() + x.r.stash.length; if (seen.has(k)) return false; seen.add(k); return true }).slice(0, B.width)
      if (beam[0] && beam[0].v > best.v + .003) best = beam[0]
    }
    if (B.evoPop && b.kind === 'hybrid') {
      // Evolution proposes multi-step swaps that a beam reaches only through a worse position.
      const pl = evolveShop(root, b.arena!, rng, { pop: B.evoPop, gens: B.evoGens, foes: 3, persona: b.persona, extra: b.seen })
      for (const x of pl.sort((p, q) => scalar(q, b.persona, root) - scalar(p, b.persona, root)).slice(0, 3)) { const v = evaluate(x.run, b); if (v > best.v + .003) best = { r: x.run, v, path: x.actions } }
    }
    for (const a of best.path) act(a)
    if (B.rerollSamples && rerollGain(observe(run, salt()), b, rng) > 0) act({ t: 'reroll' }); else break
  }
  if (B.layout) { const a = evolveLayout(observe(run, salt()), b.arena!, rng, B.layout, Math.min(4, B.foes), b.seen); if (a) act(a) } else tidy(run, rng, 12)
}
/** Legal actions ranked by the analytic model and, when present, the learned policy; only the top few get fights. */
function proposals(r: Run, b: Brain, rng: Rng): { r: Run; path: Action[] }[] {
  const B = b.budget, cand: { r: Run; path: Action[]; q: number }[] = []
  const before = estOf(r)
  const acts = candidates(r).filter(a => a.t !== 'reroll' && a.t !== 'ready' && a.t !== 'loan')
  for (const a of acts) {
    const s = afterstate(r, a)
    const path: Action[] = [a]
    if (a.t === 'buy' || a.t === 'fuse') {
      const bagIds = s.bag.map(x => x.uid + ':' + x.pos).join()
      tidy(s, rng, 16)
      if (s.bag.map(x => x.uid + ':' + x.pos).join() !== bagIds) path.push({ t: 'arrange', layout: s.bag.map(x => [x.uid, x.pos]) })
    }
    let q = heuristic(s, b.persona)
    if (b.net && B.netWeight) q += .25 * B.netWeight * b.net.run(encode(s, actionKind(a), before))[1]
    cand.push({ r: s, path, q })
  }
  // Replace: sell one board item to make room for an offer.
  r.shop.forEach((o, i) => {
    if (o.sold) return
    for (const x of r.bag) {
      if (x.def.size < o.def.size && r.stash.length < 3) continue
      const s = cloneRun(r), sell: Action = { t: 'sell', uid: x.uid }, buy: Action = { t: 'buy', i }
      if (!check(s, buy) && s.stash.length < 3) continue
      if (check(s, sell)) continue
      applyAction(s, sell)
      if (check(s, buy)) continue
      applyAction(s, buy); tidy(s, rng, 12)
      cand.push({ r: s, path: [sell, buy, { t: 'arrange', layout: s.bag.map(q => [q.uid, q.pos]) }], q: heuristic(s, b.persona) })
    }
  })
  return cand.sort((x, y) => y.q - x.q).slice(0, B.topK)
}
/** Expected improvement from an unknown shop, by sampling imagined ones, minus what the gold is worth. */
function rerollGain(r: Run, b: Brain, rng: Rng): number {
  if (r.phase !== 'shop' || check(r, { t: 'reroll' }) || r.rolls >= 9) return -1
  const cost = rerollCost(r), left = r.gold - cost
  if (left < 3) return -1
  const k = Math.max(1, b.budget.rerollSamples), p = b.persona
  const v0 = heuristic(r, p)
  let sum = 0
  for (let i = 0; i < k; i++) {
    const c = cloneRun(r)
    c.seed = hash('dream', rng.int(1e9)); c.gold = left; c.rolls++
    c.shop = r.shop.map((_, j) => makeOffer(c, j))
    let best = heuristic(c, p)
    const e0 = estOf(c)
    for (let j = 0; j < c.shop.length; j++) {
      const buy: Action = { t: 'buy', i: j }
      if (!check(c, buy)) { const s = afterstate(c, buy); tidy(s, rng, 8); best = Math.max(best, heuristic(s, p)) }
      else {
        // Consider the swap for the weakest board item.
        let w = -1, wv = 1e9
        c.bag.forEach((x, q) => { if (e0.per[q] < wv) { wv = e0.per[q]; w = x.uid } })
        if (w >= 0) { const s = cloneRun(c); if (!check(s, { t: 'sell', uid: w })) { applyAction(s, { t: 'sell', uid: w }); if (!check(s, buy)) { applyAction(s, buy); tidy(s, rng, 8); best = Math.max(best, heuristic(s, p)) } } }
      }
    }
    sum += best
  }
  return sum / k - v0 - .02 / p.reroll + p.risk * .1
}
function bestEvent(r: Run, b: Brain, rng: Rng): Action {
  let best: Action | null = null, bv = -1e9
  for (const a of legalActions(r)) {
    if (a.t !== 'event') continue
    // Average over imagined dice, since the true outcome is hidden from the agent.
    const k = r.event!.options[a.i].out.length > 1 ? 4 : 1
    let v = 0
    for (let i = 0; i < k; i++) { const c = cloneRun(r); c.seed = hash('dice', rng.int(1e9)); applyAction(c, a); c.shop = []; tidy(c, rng, 14); v += evaluate(c, b) / k }
    if (v > bv) { bv = v; best = a }
  }
  return best!
}

/** Legal actions with the long tail of sells and fusions trimmed to the plausible ones. A pure function of the visible state. */
export function candidates(r: Run): Action[] {
  const all = legalActions(r)
  if (r.phase !== 'shop') return all
  const e = estOf(r), sorted = [...r.bag].sort((a, b) => a.pos - b.pos), val = new Map(sorted.map((x, i) => [x.uid, e.per[i] / x.def.size]))
  const weak = [...r.bag, ...r.stash].sort((a, b) => (val.get(a.uid) ?? 0) - (val.get(b.uid) ?? 0)).map(x => x.uid)
  const keepSell = new Set(weak.slice(0, 3)), strong = new Set(weak.slice(-2)), feed = new Set(weak.slice(0, 2))
  return all.filter(a => a.t === 'sell' ? keepSell.has(a.uid) : a.t === 'fuse' ? strong.has(a.a) && feed.has(a.b) : true)
}
/** Greedy or sampled action from the learned policy over legal actions only. */
export function policyAct(r: Run, net: Net, temp: number, rng: Rng, rec?: (o: ReturnType<typeof encode>[], pick: number, logp: number) => void): Action {
  const acts = candidates(r), before = estOf(r), obs = acts.map(a => {
    if (a.t === 'event') { const c = cloneRun(r); applyAction(c, a); c.shop = []; return encode(c, 'event', before) }
    return encode(afterstate(r, a), actionKind(a), before)
  })
  const L = obs.map(o => net.run(o)[0])
  let i = 0
  if (temp > 0) {
    const m = Math.max(...L), p = L.map(x => Math.exp((x - m) / temp)), s = p.reduce((a, b) => a + b, 0)
    let u = rng.next() * s
    for (i = 0; i < p.length - 1; i++) { u -= p[i]; if (u < 0) break }
    rec?.(obs, i, Math.log(p[i] / s))
  } else for (let k = 1; k < L.length; k++) if (L[k] > L[i]) i = k
  return acts[i]
}
export const brain = (kind: AgentKind, o: Partial<Brain> = {}): Brain => ({ kind, persona: NEUTRAL, budget: WORK, ...o })
