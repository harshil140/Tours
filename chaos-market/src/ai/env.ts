import { hash, Rng } from '../core/rng'
import { simulate } from '../core/combat'
import { Action, applyAction, check, newRun, resolveFight, Run, sideOf } from '../core/run'
import { generateLaws, Law } from '../core/laws'
import { CHARACTERS } from '../core/characters'
import { Net } from './net'
import { encode, estOf, Obs, afterstate, actionKind } from './encode'
import { brain, candidates, playShop, policyAct } from './agents'
import { observe } from './arena'
import { tidy } from './utility'
import { PERSONAS } from './personas'
import { SideInput } from '../core/types'

/**
 * Reinforcement learning environment. One step is one market decision; pressing "ready" also plays
 * the fight. Variable action sets are handled by describing each legal action through its afterstate,
 * so the legal-action mask is simply the list returned by `actions()`.
 */
export interface StepOut { reward: number; done: boolean }
export const REWARD = { win: .15, loss: -.15, draw: 0, clear: .6, out: -.4 }
export class MarketEnv {
  run!: Run; private salt = 0; private rng = new Rng(1); last: SideInput | null = null
  constructor(private opponent: (round: number, laws: Law[]) => SideInput) {}
  reset(seed: number, char = CHARACTERS[seed % CHARACTERS.length].id): void { this.run = newRun(seed, char); this.rng = new Rng(hash('env', seed)); this.salt = seed }
  /** Legal actions in the current state. Anything not listed is masked. */
  actions(): Action[] { return candidates(this.run) }
  observation(): Obs { return encode(this.run) }
  /** Encodings of what each action leads to, without revealing hidden dice. */
  actionObservations(): Obs[] { const o = observe(this.run, this.salt++), e = estOf(o); return this.actions().map(a => { const s = afterstate(o, a); if (a.t === 'event') s.shop = []; return encode(s, actionKind(a), e) }) }
  step(a: Action): StepOut {
    const r = this.run, err = check(r, a)
    if (err) throw new Error('masked action: ' + err)
    if (a.t !== 'ready') { applyAction(r, a); if (['buy', 'fuse', 'sell', 'event'].includes(a.t)) tidy(r, this.rng, 16); return { reward: 0, done: false } }
    applyAction(r, a)
    this.last = this.opponent(r.round, r.laws)
    const res = simulate(sideOf(r, 'env'), this.last, hash(r.seed, 'env', r.round))
    resolveFight(r, res, 0, 'env')
    const over = r.phase === 'over' || r.round > 24
    return { reward: (res.winner === 0 ? REWARD.win : res.winner === 1 ? REWARD.loss : REWARD.draw) + (over ? r.won ? REWARD.clear : REWARD.out : 0), done: over }
  }
}

/** `obs` holds one encoding per legal action, then the undecided state itself (value training only). */
export interface Decision { obs: Obs[]; pick: number; logp: number; value: number; ret: number; adv: number }
interface Seat { run: Run; kind: 'learner' | 'past' | 'utility' | 'greedy'; net?: Net; traj: { obs: Obs[]; pick: number; logp: number; value: number; reward: number }[]; k: number; done: boolean; last?: SideInput }
const copy = (o: Obs): Obs => ({ n: o.n, tokens: o.tokens.slice(0, o.n * (o.tokens.length / o.zones.length)), zones: o.zones.slice(0, o.n), g: o.g.slice() })

/** Self-play league episode: eight legal runs in one lobby, fighting each other round by round. */
export function leagueEpisode(seed: number, learner: Net, past: Net[], mix: { utility: number; greedy: number; past: number }, temp: number, keep: number): { decisions: Decision[]; wins: number; runs: number; clears: number; steps: number } {
  const rng = new Rng(hash('league', seed)), laws = generateLaws(seed)
  const kinds: Seat['kind'][] = []
  for (let i = 0; i < mix.utility; i++) kinds.push('utility')
  for (let i = 0; i < mix.greedy; i++) kinds.push('greedy')
  for (let i = 0; i < mix.past && past.length; i++) kinds.push('past')
  while (kinds.length < 8) kinds.push('learner')
  const seats: Seat[] = kinds.map((kind, k) => ({ kind, k, run: newRun(hash('seat', seed, k), rng.pick(CHARACTERS).id, 'standard', laws), net: kind === 'learner' ? learner : kind === 'past' ? rng.pick(past) : undefined, traj: [], done: false }))
  for (let round = 1; round <= 22 && seats.some(s => !s.done && s.kind === 'learner'); round++) {
    const live = seats.filter(s => !s.done)
    for (const s of live) {
      const srng = new Rng(hash('act', seed, s.k, round))
      if (s.kind === 'utility') playShop(s.run, brain('utility', { persona: PERSONAS[(seed + s.k) % PERSONAS.length] }), hash(seed, s.k))
      else if (s.kind === 'greedy') playShop(s.run, brain('greedy'), hash(seed, s.k))
      else for (let n = 0; n < 24; n++) {
        const o = observe(s.run, srng.int(1e9))
        let rec: Seat['traj'][0] | null = null
        const a = policyAct(o, s.net!, temp, srng, (obs, pick, logp) => { rec = { obs: [...obs, encode(o)], pick, logp, value: 0, reward: 0 } })
        if (rec && s.kind === 'learner') { (rec as any).value = s.net!.run(encode(o))[1]; s.traj.push(rec) }
        if (a.t === 'ready') break
        applyAction(s.run, a)
        if (['buy', 'fuse', 'sell', 'event'].includes(a.t)) tidy(s.run, srng, 14)
      }
      if (s.run.phase === 'event') playShop(s.run, brain('utility'), seed)
      if (!s.run.bag.length) playShop(s.run, brain('greedy'), seed)
      tidy(s.run, srng, 24)
      s.last = sideOf(s.run, '' + s.k); applyAction(s.run, { t: 'ready' })
    }
    rng.shuffle(live)
    for (let i = 0; i < live.length; i += 2) {
      const a = live[i], b: Seat | null = live[i + 1] ?? null
      const ghost = b ? b.last! : seats.filter(s => s !== a && s.last).map(s => s.last!)[rng.int(seats.filter(s => s !== a && s.last).length)]
      const res = simulate(a.last!, ghost, hash(seed, round, i))
      for (const [s, side] of [[a, 0], [b, 1]] as const) if (s) {
        resolveFight(s.run, res, side as 0 | 1, 'x')
        let rw = res.winner === side ? REWARD.win : res.winner < 0 ? 0 : REWARD.loss
        if (s.run.phase === 'over') { s.done = true; rw += s.run.won ? REWARD.clear : REWARD.out }
        if (s.traj.length) s.traj[s.traj.length - 1].reward += rw
      }
    }
  }
  const decisions: Decision[] = [], L = seats.filter(s => s.kind === 'learner')
  for (const s of L) {
    let adv = 0, next = 0
    for (let t = s.traj.length - 1; t >= 0; t--) {
      const d = s.traj[t], delta = d.reward + .995 * next - d.value
      adv = delta + .995 * .95 * adv; next = d.value
      if (rng.next() < keep && d.obs.length > 2) decisions.push({ obs: d.obs.map(copy), pick: d.pick, logp: d.logp, value: d.value, ret: adv + d.value, adv })
    }
  }
  return { decisions, wins: L.reduce((a, s) => a + s.run.wins, 0), runs: L.length, clears: L.filter(s => s.run.won).length, steps: L.reduce((a, s) => a + s.traj.length, 0) }
}
