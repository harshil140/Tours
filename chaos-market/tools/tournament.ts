/** Lobby tournaments: one seat per agent kind (plus fillers), same seed, same laws, everybody shops legally. */
import { fileURLToPath } from 'node:url'
import { writeFileSync } from 'node:fs'
import { isMainThread } from 'node:worker_threads'
import { arg, loadNet, parallel, wilson } from './lib'
import { AGENT_KINDS, AgentKind, brain, BUDGETS, Difficulty, playShop } from '../src/ai/agents'
import { Arena } from '../src/ai/arena'
import { applyAction, newRun, resolveFight, Run, sideOf } from '../src/core/run'
import { generateLaws } from '../src/core/laws'
import { simulate } from '../src/core/combat'
import { CHARACTERS } from '../src/core/characters'
import { hash, Rng } from '../src/core/rng'

const kinds = arg('agents', AGENT_KINDS.join()).split(',') as AgentKind[]
const diff = arg('budget', 'hard') as Difficulty
const lobbies = +arg('lobbies', '40'), seed0 = +arg('seed', '900000'), out = arg('out', '')
const net = loadNet(arg('weights', 'src/ai/weights.json'))
/** `hybrid~netWeight=1.5` overrides one budget field for that seat. */
const spec = (k: string) => { const [kind, ...o] = k.split('~'); return { kind: kind as AgentKind, over: Object.fromEntries(o.map(x => x.split('=')).map(([a, b]) => [a, +b])) } }
const use = kinds.filter(k => k !== 'rl' || net)
interface Row { w: number[][]; stat: { wins: number; losses: number; done: number; ms: number; gold: number; lives: number; steps: number }[]; builds: string[][]; laws: string; dealt: number[] }

function lobby(seed: number): Row {
  const laws = generateLaws(seed), k = use.length
  // Panels are shared by several seats, so build them first and keep them out of everyone's timing.
  const arena = new Arena(laws, 6, hash('tour', seed) % 1000)
  // Everybody gets the same character, so results reflect decisions.
  const char = CHARACTERS[seed % CHARACTERS.length].id
  const runs: Run[] = use.map((_, i) => newRun(hash('seat', seed, i), char, 'standard', laws))
  arena.panel(16)
  const brains = use.map(x => brain(spec(x).kind, { arena, net: spec(x).kind === 'search' || spec(x).kind === 'evo' ? null : net, budget: { ...BUDGETS[diff], ...spec(x).over } }))
  const w = use.map(() => use.map(() => 0)), ms = use.map(() => 0), steps = use.map(() => 0), dealt = use.map(() => 0), end: (Run | null)[] = use.map(() => null)
  for (let round = 1; round <= 14; round++) {
    runs.forEach((r, i) => { const t = performance.now(); steps[i] += playShop(r, brains[i], hash(seed, i)).steps; ms[i] += performance.now() - t; if (r.phase === 'shop') applyAction(r, { t: 'ready' }) })
    const sides = runs.map((r, i) => sideOf(r, use[i]))
    // Full round robin for the ratings; one of those fights, by rotation, counts for each run.
    const opp = pairs(k, round)
    const real: any[] = []
    for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) {
      const r = simulate(sides[a], sides[b], hash(seed, round, a, b))
      if (r.winner === 0) w[a][b]++; else if (r.winner === 1) w[b][a]++; else { w[a][b] += .5; w[b][a] += .5 }
      dealt[a] = Math.max(dealt[a], r.dealt[0]); dealt[b] = Math.max(dealt[b], r.dealt[1])
      if (opp[a] === b) real.push([a, r, 0], [b, r, 1])
    }
    for (let a = 0; a < k; a++) if (opp[a] === a) { const g = arena.panel(round)[0]; real.push([a, simulate(sides[a], g, hash(seed, round, a)), 0]) }
    for (const [i, r, s] of real) { resolveFight(runs[i], r, s, 'x'); if (runs[i].phase === 'over') { end[i] ??= { ...runs[i] }; revive(runs[i]) } }
  }
  return { w, dealt, stat: runs.map((r, i) => { const e = end[i] ?? r; return { wins: e.wins, losses: e.losses, done: +(end[i]?.won ?? false), ms: ms[i], gold: r.totals.goldEarned, lives: e.lives, steps: steps[i] } }), builds: runs.map(r => r.bag.map(b => b.def.cat)), laws: laws.map(l => l.id).join('+') }
}
/** Finished runs keep playing for the ratings, so late rounds are not missing the best agents. */
function revive(r: Run) { r.mode = 'endless'; r.lives = 99; r.maxLives = 99; r.round++; r.phase = 'shop'; r.gold += 9; r.rolls = 0; r.shop.forEach(o => { o.sold = true }) ; if (!r.shop.length) return }
function pairs(n: number, round: number): number[] {
  const m = n % 2 ? n + 1 : n, o = Array.from({ length: m }, (_, i) => i), rot = [o[0], ...o.slice(1).map((_, i, a) => a[(i + round) % a.length])], p = o.map((_, i) => i)
  for (let i = 0; i < m / 2; i++) { const a = rot[i], b = rot[m - 1 - i]; p[a] = b >= n ? a : b; p[b] = a >= n ? b : a }
  return p.slice(0, n)
}
/** Bradley-Terry strengths on the Elo scale. */
export function elo(w: number[][]): number[] {
  const n = w.length; let g = new Array(n).fill(1)
  for (let it = 0; it < 400; it++) { const h = g.map((_, i) => { let W = .5, D = 0; for (let j = 0; j < n; j++) if (j !== i) { W += w[i][j]; D += (w[i][j] + w[j][i]) / (g[i] + g[j]) } return W / (D + 1 / (g[i] + 1)) }); const s = Math.exp(h.reduce((a, b) => a + Math.log(b), 0) / n); g = h.map(x => x / s) }
  return g.map(x => 1500 + 400 * Math.log10(x))
}
const jobs = Array.from({ length: lobbies }, (_, i) => seed0 + i)
const rows = await parallel(fileURLToPath(import.meta.url), jobs, lobby)
if (isMainThread) {
  const k = use.length, W = use.map((_, i) => use.map((_, j) => rows.reduce((s, r) => s + r.w[i][j], 0)))
  const E = elo(W)
  // Bootstrap over lobbies, because fights inside one lobby are not independent.
  const rng = new Rng(7), boots = Array.from({ length: 200 }, () => { const pick = rows.map(() => rng.pick(rows)); return elo(use.map((_, i) => use.map((_, j) => pick.reduce((s, r) => s + r.w[i][j], 0)))) })
  const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))]
  const table = use.map((name, i) => {
    const wins = W[i].reduce((a, b) => a + b, 0), n = wins + W.reduce((s, r) => s + r[i], 0), st = rows.map(r => r.stat[i]), m = (f: (s: typeof st[0]) => number) => st.reduce((a, s) => a + f(s), 0) / st.length
    const cats = new Set(rows.flatMap(r => r.builds[i])).size, ci = wilson(st.reduce((a, s) => a + s.done, 0), st.length)
    return { agent: name, elo: Math.round(E[i]), eloLo: Math.round(q(boots.map(b => b[i]), .025)), eloHi: Math.round(q(boots.map(b => b[i]), .975)), winRate: +(wins / n).toFixed(3), fights: n, runs: st.length, completed: +m(s => s.done).toFixed(3), completedLo: +ci[0].toFixed(3), completedHi: +ci[1].toFixed(3), runWins: +m(s => s.wins).toFixed(2), msPerRound: +m(s => s.ms / 14).toFixed(1), gold: +m(s => s.gold).toFixed(1), categories: cats }
  }).sort((a, b) => b.elo - a.elo)
  console.table(table.map(({ eloLo, eloHi, completedLo, completedHi, ...r }) => ({ ...r, eloCI: `${eloLo}..${eloHi}`, completedCI: `${completedLo}..${completedHi}` })))
  if (out) writeFileSync(out, JSON.stringify({ lobbies, seed0, budget: diff, rounds: 14, agents: use, wins: W, table }, null, 1))
  process.exit(0)
}
