/** How hard is each setting? Plays full runs in the seat of the human, at three skill levels, against real lobbies. */
import { fileURLToPath } from 'node:url'
import { isMainThread } from 'node:worker_threads'
import { arg, loadNet, parallel } from './lib'
import { newLobby, opponentIndex, settleRound, shopRival } from '../src/ai/lobby'
import { Arena } from '../src/ai/arena'
import { AgentKind, brain, BUDGETS, Difficulty, playShop } from '../src/ai/agents'
import { applyAction, defaultFightSeed, newRun, resolveFight, sideOf } from '../src/core/run'
import { simulate } from '../src/core/combat'
import { CHARACTERS } from '../src/core/characters'
const net = loadNet(arg('weights', 'src/ai/weights.json')), N = +arg('n', '8')
interface J { d: Difficulty; k: AgentKind; s: number }
const work = (j: J) => {
  const r = newRun(j.s, CHARACTERS[j.s % 4].id), l = newLobby(j.s, r.laws, 'standard', j.d), ar = new Arena(r.laws, 6, 1), mine = brain(j.k, { arena: new Arena(r.laws, 6, 2), net: null, budget: { ...BUDGETS.hard, netWeight: 0, slip: 0, rerollSamples: 2 } })
  while (r.phase !== 'over' && r.round < 18) {
    playShop(r, mine, j.s)
    const round = r.round, i = opponentIndex(l, round, r.wins)
    l.rivals.forEach((_, k) => shopRival(l, k, ar, net))
    const a = sideOf(r, 'You'), res = simulate(a, l.rivals[i].board!, defaultFightSeed(r.seed, round, i))
    applyAction(r, { t: 'ready' }); settleRound(l, i, res, a, round); resolveFight(r, res, 0, 'x')
  }
  return { ...j, won: r.won, wins: r.wins }
}
const DS = arg('d', 'easy,normal,hard,nightmare').split(',') as Difficulty[]
const jobs = DS.flatMap(d => (['greedy', 'utility', 'search'] as AgentKind[]).flatMap(k => Array.from({ length: N }, (_, s) => ({ d, k, s: +arg("seed", "77000") + s }))))
const out = await parallel(fileURLToPath(import.meta.url), jobs, work)
if (isMainThread) { console.table(Object.fromEntries(DS.map(d => [d, Object.fromEntries((['greedy', 'utility', 'search'] as const).map(k => { const x = out.filter(o => o.d === d && o.k === k); return [k, `${x.filter(o => o.won).length}/${x.length} cleared, ${(x.reduce((a, o) => a + o.wins, 0) / x.length).toFixed(1)} wins`] }))]))); process.exit(0) }
