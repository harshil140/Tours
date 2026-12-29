import { SideInput } from '../core/types'
import { hash, Rng } from '../core/rng'
import { simulate, CombatResult } from '../core/combat'
import { applyAction, baseHp, cloneRun, newRun, resolveFight, Run, sideOf } from '../core/run'
import { Law } from '../core/laws'
import { CHARACTERS } from '../core/characters'
import { utilityShop } from './utility'

/**
 * Reference opponents for "how good is this build?". They are ordinary legal runs under the same
 * laws, played by the cheap utility agent with unrelated seeds, so they carry no hidden information.
 */
export function fightScore(r: CombatResult, side: 0 | 1): number {
  const me = r.hp[side] / r.maxHp[side], foe = r.hp[1 - side] / r.maxHp[1 - side]
  if (r.winner === side) return .62 + .2 * me + .18 * Math.max(0, 1 - r.time / 45)
  if (r.winner === -1) return .5
  return .38 * (.75 * (1 - foe) + .25 * Math.min(1, r.time / 45))
}
export class Arena {
  private runs: Run[]; private at: SideInput[][] = []
  sims = 0
  cache = new Map<string, number>()
  constructor(laws: Law[], public size = 6, seed = 1) {
    this.runs = Array.from({ length: size }, (_, i) => { const r = newRun(hash('arena', seed, i, laws.map(l => l.id).join()), CHARACTERS[(i * 3 + seed) % CHARACTERS.length].id, 'endless', laws); r.lives = r.maxLives = 99; return r })
  }
  /** Opponents as they stand at a round. Rounds are played out lazily. */
  panel(round: number): SideInput[] {
    while (this.at.length < round) {
      const k = this.at.length + 1
      for (const r of this.runs) utilityShop(r, new Rng(hash('arena-shop', r.seed, k)))
      const sides = this.runs.map((r, i) => { const s = sideOf(r, 'ref' + i); return { ...s, items: s.items.map(x => ({ ...x })), hp: baseHp(k) + r.hpBonus } })
      this.at.push(sides)
      for (let i = 0; i < this.runs.length; i++) { const r = this.runs[i]; applyAction(r, { t: 'ready' }); resolveFight(r, simulate(sides[i], sides[(i + 1) % sides.length], hash('af', k, i)), 0, 'ref') }
    }
    return this.at[round - 1]
  }
  /** Mean score against the panel, with common random numbers so comparisons between builds are low-noise. */
  score(side: SideInput, round: number, foes: number, extra?: SideInput[]): number[] {
    const p = extra ? [...extra, ...this.panel(round)] : this.panel(round), out: number[] = []
    for (let i = 0; i < Math.min(foes, p.length); i++) { this.sims++; out.push(fightScore(simulate(side, p[i], hash('crn', round, i), false, 45), 0)) }
    return out
  }
  key(side: SideInput, round: number, foes: number) { return round + '|' + foes + '|' + side.hp + '|' + side.gold + '|' + side.slots + '|' + side.items.map(i => i.def.id + i.level + '@' + i.pos + '+' + Math.round(i.pow) + '/' + i.spd).join() }
  mean(side: SideInput, round: number, foes: number, extra?: SideInput[]): number {
    const k = this.key(side, round, foes) + (extra?.length ?? 0)
    let v = this.cache.get(k)
    if (v === undefined) { const s = this.score(side, round, foes, extra); v = s.reduce((a, b) => a + b, 0) / s.length; if (this.cache.size > 20000) this.cache.clear(); this.cache.set(k, v) }
    return v
  }
}
/** What an agent is allowed to see: its own run with the seed swapped, so imagined futures are samples. */
export function observe(r: Run, salt: number): Run {
  const c = cloneRun(r)
  c.seed = hash('imagined', salt, r.round, r.rolls)
  return c
}
