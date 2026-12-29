import { SideInput } from '../core/types'
import { hash, Rng } from '../core/rng'
import { simulate } from '../core/combat'
import { applyAction, newRun, resolveFight, Run, sideOf, Mode } from '../core/run'
import { Law } from '../core/laws'
import { Arena } from './arena'
import { brain, BUDGETS, Difficulty, playShop } from './agents'
import { Net } from './net'
import { Persona, persona, pickPersonas } from './personas'

/**
 * Seven rivals share the player's market night. Each is an ordinary Run: same gold, same odds, same actions.
 * They fight each other between rounds, and one of them (by a seeded rota) fights the player.
 */
export interface Rival { persona: string; name: string; run: Run; board: SideInput | null; ready: number; seen: SideInput[] }
export interface Lobby { seed: number; difficulty: Difficulty; adaptive: boolean; rivals: Rival[]; round: number; order: number[] }
const NAMES = ['Oda Vant', 'Kest', 'Mirrel', 'Pol Ashgrove', 'Sister Quill', 'Brannoc', 'Ysolde Tarn', 'Hob', 'Lady Umber', 'Teodric', 'Nim', 'Corvane', 'Old Saffer', 'Iskra', 'Wen Dovetail']
export function newLobby(seed: number, laws: Law[], mode: Mode, difficulty: Difficulty, adaptive = false): Lobby {
  const rng = new Rng(hash('lobby', seed)), names = rng.shuffle([...NAMES])
  return {
    seed, difficulty, adaptive, round: 0, order: rng.shuffle([0, 1, 2, 3, 4, 5, 6]),
    rivals: pickPersonas(rng, 7).map((p, i) => ({ persona: p.id, name: names[i], run: newRun(hash('rival', seed, i), p.char, mode === 'practice' ? 'endless' : 'endless', laws), board: null, ready: 0, seen: [] })),
  }
}
/** Who the player meets this round. Rota by default; adaptive mode picks the closest record, never a counter. */
export function opponentIndex(l: Lobby, round: number, wins: number): number {
  if (!l.adaptive) return l.order[(round - 1) % 7]
  const last = l.order[(round - 2 + 7) % 7]
  return l.rivals.map((r, i) => ({ i, d: Math.abs(r.run.wins - wins) + (i === last ? 3 : 0) + ((i * 7 + round) % 7) / 10 })).sort((a, b) => a.d - b.d)[0].i
}
/** Plays one rival's market phase. Runs in a worker. */
export function shopRival(l: Lobby, i: number, arena: Arena, net: Net | null, effort = 1): Rival {
  const v = l.rivals[i], p: Persona = persona(v.persona), B = BUDGETS[l.difficulty]
  const budget = effort >= 1 ? B : { ...B, topK: Math.max(3, Math.round(B.topK * effort)), foes: Math.max(2, Math.round(B.foes * effort)), layout: Math.round(B.layout * effort), evoGens: Math.floor(B.evoGens * effort), rerollSamples: Math.min(B.rerollSamples, Math.max(1, Math.round(B.rerollSamples * effort))) }
  if (v.run.phase === 'shop' || v.run.phase === 'event') playShop(v.run, brain('hybrid', { arena, net, persona: p, budget, seen: v.persona === 'predator' || l.difficulty === 'nightmare' ? v.seen.slice(-2) : undefined }), hash(l.seed, 'brain', i))
  v.board = JSON.parse(JSON.stringify(sideOf(v.run, v.name))); v.ready = v.run.round
  return v
}
/** After the player's fight: everyone else pairs up, all results are applied, and the rota moves on. */
export function settleRound(l: Lobby, playerFoe: number, foeResult: ReturnType<typeof simulate>, player: SideInput, round: number) {
  const rest = l.rivals.map((_, i) => i).filter(i => i !== playerFoe)
  new Rng(hash(l.seed, 'pairs', round)).shuffle(rest)
  const done = (i: number, res: ReturnType<typeof simulate>, side: 0 | 1, foe: SideInput) => { const v = l.rivals[i]; v.run.lives = v.run.maxLives; if (v.run.phase !== 'fight') applyAction(v.run, { t: 'ready' }); resolveFight(v.run, res, side, foe.name); v.seen = [...v.seen, foe].slice(-3) }
  done(playerFoe, foeResult, 1, player)
  for (let k = 0; k < 6; k += 2) { const a = rest[k], b = rest[k + 1], A = l.rivals[a].board!, B = l.rivals[b].board!; const r = simulate(A, B, hash(l.seed, 'rf', round, k)); done(a, r, 0, B); done(b, r, 1, A) }
  l.round = round
}
export type { Difficulty }
