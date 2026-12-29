/// <reference lib="webworker" />
import { Arena } from './arena'
import { Lobby, shopRival } from './lobby'
import { Net } from './net'
import type { SideInput } from '../core/types'
import type { Run } from '../core/run'
import type { Law } from '../core/laws'
import { evolveLayout } from './evolve'
import { Rng } from '../core/rng'
import { simulate } from '../core/combat'
import { AgentKind, brain, BUDGETS, Difficulty, playShop } from './agents'
import { applyAction, newRun, sideOf } from '../core/run'
import { generateLaws } from '../core/laws'
import { hash } from '../core/rng'
import { CHARACTERS } from '../core/characters'

let net: Net | null = null
const arenas = new Map<string, Arena>()
const arena = (laws: Law[]) => { const k = laws.map(l => l.id + JSON.stringify(l.mods) + JSON.stringify(l.abilities)).join(); let a = arenas.get(k); if (!a) { if (arenas.size > 2) arenas.clear(); a = new Arena(laws, 6, 1); arenas.set(k, a) } return a }
export type Msg =
  | { id: number; t: 'init'; weights: any }
  | { id: number; t: 'rival'; lobby: Lobby; i: number; effort: number }
  | { id: number; t: 'layout'; run: Run }
  | { id: number; t: 'odds'; a: SideInput; laws: Law[]; round: number; foe?: SideInput }
  | { id: number; t: 'duel'; a: AgentKind; b: AgentKind; diff: Difficulty; seed: number }
self.onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data
  try { (self as any).postMessage({ id: m.id, ok: handle(m) }) } catch (x) { (self as any).postMessage({ id: m.id, err: String((x as Error)?.message ?? x) }) }
}
function handle(m: Msg): unknown {
  switch (m.t) {
    case 'init': try { net = m.weights?.data ? new Net(m.weights) : null } catch { net = null } return !!net
    case 'rival': { const t = performance.now(), r = shopRival(m.lobby, m.i, arena(m.lobby.rivals[m.i].run.laws), net, m.effort); return { r, ms: performance.now() - t } }
    case 'layout': { const a = evolveLayout(m.run, arena(m.run.laws), new Rng(5), 60, 5); return a }
    case 'odds': {
      // Practice view: win rate against reference boards of this round, or repeated fights with one opponent.
      const p = m.foe ? Array(24).fill(m.foe) : arena(m.laws).panel(m.round); let w = 0, n = 0, t = 0
      for (let s = 0; s < (m.foe ? 1 : 4); s++) p.forEach((f, i) => { const r = simulate(m.a, f, s * 100 + i); w += r.winner === 0 ? 1 : r.winner < 0 ? .5 : 0; t += r.time; n++ })
      return { win: w / n, n, time: t / n }
    }
    case 'duel': {
      // One full sandbox match: two agents, same seed family and laws, ten rounds.
      const laws = generateLaws(m.seed), ar = arena(laws), ch = CHARACTERS[m.seed % 8].id
      const rs = [m.a, m.b].map((_, i) => newRun(hash('duel', m.seed, i), ch, 'endless', laws)), score = [0, 0]
      let last: [SideInput, SideInput] | null = null
      for (let r = 1; r <= 10; r++) {
        rs.forEach((x, i) => { const k = i ? m.b : m.a; playShop(x, brain(k === 'rl' && !net ? 'utility' : k, { arena: ar, net, budget: BUDGETS[m.diff] }), hash(m.seed, i)) })
        const S = rs.map((x, i) => sideOf(x, i ? m.b : m.a)) as [SideInput, SideInput]; last = JSON.parse(JSON.stringify(S))
        const res = simulate(S[0], S[1], hash(m.seed, r)); if (res.winner >= 0) score[res.winner]++
        rs.forEach((x, i) => { applyAction(x, { t: 'ready' }); x.lives = x.maxLives; advance(x, res, i as 0 | 1) })
      }
      return { score, last, laws: laws.map(l => l.name) }
    }
  }
}
import { resolveFight } from '../core/run'
const advance = (r: Run, res: any, side: 0 | 1) => resolveFight(r, res, side, 'duel')
