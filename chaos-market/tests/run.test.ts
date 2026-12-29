import { describe, expect, it } from 'vitest'
import { Rng } from '../src/core/rng'
import { simulate } from '../src/core/combat'
import { Action, applyAction, check, cloneRun, CONFIG, income, interest, legalActions, legalLayout, maxHp, newRun, place, priceOf, resolveFight, Run, sellValue, sideOf, upgradeCost, usedSlots } from '../src/core/run'
import { character, CHARACTERS } from '../src/core/characters'
import { makeLaw, LAW_IDS } from '../src/core/laws'
import { Arena, observe } from '../src/ai/arena'
import { brain, BUDGETS, playShop, policyAct, candidates } from '../src/ai/agents'
import { estimate } from '../src/ai/model'
import { buildGraph, summarize } from '../src/ai/graph'
import { evolveShop, paretoRanks, dominates } from '../src/ai/evolve'
import { newLobby, opponentIndex, settleRound, shopRival } from '../src/ai/lobby'
import { analyse } from '../src/ai/analysis'
import { encode, GLOBAL, TOKEN } from '../src/ai/encode'
import { H, H2, H3, Net, POOL } from '../src/ai/net'
import { leagueEpisode, MarketEnv } from '../src/ai/env'

const sane = (r: Run) => { expect(r.gold).toBeGreaterThanOrEqual(0); expect(Number.isInteger(r.gold)).toBe(true); expect(legalLayout(r.bag, r.slots)).toBe(true); expect(r.stash.length).toBeLessThanOrEqual(CONFIG.stash); const ids = [...r.bag, ...r.stash].map(i => i.uid); expect(new Set(ids).size).toBe(ids.length); expect(maxHp(r)).toBeGreaterThan(0) }
const blank = (seed = 1) => { const sizes: Record<string, [number, number]> = { 't1': [H, TOKEN], 't2': [H, H], 'g1': [H2, H * POOL + GLOBAL], 'g2': [H3, H2], 'pi': [1, H3], 'v': [1, H3] }, r = new Rng(seed), shapes: any = {}, d: number[] = []; for (const k in sizes) { shapes[k + '.weight'] = sizes[k]; shapes[k + '.bias'] = [sizes[k][0]]; for (let i = 0; i < sizes[k][0] * sizes[k][1]; i++) d.push((r.next() - .5) * .3); for (let i = 0; i < sizes[k][0]; i++) d.push(0) } const u = new Uint8Array(new Float32Array(d).buffer); let s = ''; for (const x of u) s += String.fromCharCode(x); return new Net({ meta: {}, shapes, data: btoa(s) }) }

describe('economy', () => {
  it('survives random legal play from start to finish on every character and law', () => {
    let ended = 0, steps = 0
    for (let g = 0; g < 160; g++) {
      const rng = new Rng(g), r = newRun(g, CHARACTERS[g % 8].id, g % 5 === 0 ? 'hardcore' : 'standard', [makeLaw(LAW_IDS[g % LAW_IDS.length], g), makeLaw(LAW_IDS[(g * 7 + 3) % LAW_IDS.length], g + 1)])
      for (let k = 0; k < 900 && r.phase !== 'over'; k++) {
        const l = legalActions(r); expect(l.length).toBeGreaterThan(0)
        const a = rng.pick(l); applyAction(r, a); steps++; sane(r); expect(r.gold).toBe(CONFIG.startGold + character(r.char).gold + r.totals.goldEarned - r.totals.goldSpent)
        if (r.phase === 'fight') { const foe = newRun(g * 31 + r.round, 'merchant'); foe.round = r.round; resolveFight(r, simulate(sideOf(r, 'a'), sideOf(foe, 'b'), k), 0, 'b'); sane(r) }
      }
      if (r.phase === 'over') { ended++; expect(r.won ? r.wins : r.lives).toBe(r.won ? CONFIG.goal : 0) }
    }
    expect(ended).toBeGreaterThan(120); expect(steps).toBeGreaterThan(3000)
  })
  it('never offers a dead end, even broke with an empty board', () => { const r = newRun(3, 'merchant'); r.gold = 0; r.bag = []; r.loan = { due: 1, rounds: 1 }; expect(legalActions(r)).toContainEqual({ t: 'ready' }) })
  it('charges and refunds exactly what it shows', () => {
    const r = newRun(8, 'merchant'); r.gold = 100; const p = priceOf(r, r.shop[0]); applyAction(r, { t: 'buy', i: 0 }); expect(r.gold).toBe(100 - p)
    const it = r.bag[r.bag.length - 1], u = upgradeCost(r, it), g = r.gold; applyAction(r, { t: 'upgrade', uid: it.uid }); expect(r.gold).toBe(g - u); expect(r.bag.find(b => b.uid === it.uid)!.level).toBe(2); const v = sellValue(r, r.bag.find(b => b.uid === it.uid)!), h = r.gold; r.bag.forEach(b => { b.def = { ...b.def, abilities: b.def.abilities.filter(a => a.on.on !== 'sell') } }); applyAction(r, { t: 'sell', uid: it.uid }); expect(r.gold).toBe(h + v)
  })
  it('refuses illegal actions', () => { const r = newRun(8, 'merchant'); r.gold = 0; for (const a of [{ t: 'buy', i: 0 }, { t: 'sell', uid: 999 }, { t: 'fuse', a: 1, b: 1 }, { t: 'event', i: 0 }, { t: 'arrange', layout: [[1, 11]] }] as Action[]) { expect(check(r, a)).not.toBeNull(); expect(() => applyAction(r, a)).toThrow() } })
  it('caps interest and pays income', () => { const r = newRun(2, 'berserker', 'standard', []); r.gold = 500; expect(interest(r)).toBe(CONFIG.interestCap); expect(income(r)).toBeGreaterThanOrEqual(CONFIG.income) })
  it('places items by sliding neighbours without overlap', () => { const rng = new Rng(4); for (let i = 0; i < 400; i++) { const r = newRun(i, 'engineer'); r.gold = 300; for (let k = 0; k < 4; k++) if (!check(r, { t: 'buy', i: k })) applyAction(r, { t: 'buy', i: k }); const it = rng.pick([...r.bag, ...r.stash]), b = place(r.bag, it, rng.int(10), r.slots); if (b) { expect(legalLayout(b, r.slots)).toBe(true); expect(usedSlots(b)).toBeLessThanOrEqual(r.slots) } } })
  it('saves and loads without changing the future', () => { const a = newRun(77, 'gambler'), b: Run = JSON.parse(JSON.stringify(a)); for (const r of [a, b]) { r.gold = 50; applyAction(r, { t: 'reroll' }); applyAction(r, { t: 'buy', i: 1 }) } expect(JSON.stringify(a)).toBe(JSON.stringify(b)) })
  it('gives the same shop for the same seed and different ones otherwise', () => { expect(newRun(5, 'merchant').shop).toEqual(newRun(5, 'merchant').shop); expect(newRun(5, 'merchant').shop).not.toEqual(newRun(6, 'merchant').shop) })
})
describe('AI', () => {
  it('sees a copy whose hidden future is different from the real one', () => { const r = newRun(9, 'merchant'), o = observe(r, 1); expect(o.seed).not.toBe(r.seed); expect(o.shop).toEqual(r.shop); r.gold = o.gold = 50; applyAction(r, { t: 'reroll' }); applyAction(o, { t: 'reroll' }); expect(o.shop.map(s => s.def.id)).not.toEqual(r.shop.map(s => s.def.id)) })
  it('plays legally and reproducibly at every kind and difficulty', () => {
    const net = blank()
    for (const k of ['random', 'greedy', 'utility', 'search', 'evo', 'rl', 'hybrid'] as const) { const go = () => { const r = newRun(21, 'engineer'); playShop(r, brain(k, { arena: new Arena(r.laws, 4, 1), net, budget: { ...BUDGETS.nightmare, evoGens: 1, layout: 6 } }), 3); sane(r); return JSON.stringify([r.bag, r.gold, r.stash]) }; expect(go()).toBe(go()) }
  })
  it('only ever samples legal actions from the policy', () => { const net = blank(3), rng = new Rng(1), r = newRun(4, 'alchemist'); r.gold = 40; for (let i = 0; i < 25; i++) { const a = policyAct(cloneRun(r), net, 1, rng); expect(check(r, a)).toBeNull() } expect(candidates(r).every(a => !check(r, a))).toBe(true) })
  it('ranks Pareto fronts correctly', () => { expect(dominates([2, 2], [1, 2])).toBe(true); expect(dominates([2, 1], [1, 2])).toBe(false); expect(paretoRanks([[3, 1], [1, 3], [1, 1], [0, 0]])).toEqual([0, 0, 1, 2]) })
  it('evolves plans that replay as legal actions', () => { const r = newRun(33, 'merchant'); r.gold = 25; const ps = evolveShop(r, new Arena(r.laws, 4, 1), new Rng(2), { pop: 8, gens: 2, foes: 2 }); const c = cloneRun(r); for (const a of ps[0].actions) applyAction(c, a); sane(c); expect(c.gold).toBe(ps[0].run.gold) })
  it('recognises an adjacency synergy without names', () => {
    const r = newRun(1, 'merchant', 'standard', []), base = r.bag[0].def, mk = (abilities: any, o: any) => ({ ...base, abilities, cd: 0, size: 1, ...o }), sw = mk([{ on: { on: 'activate', scope: 'self' }, do: [{ op: 'dmg', amt: { k: 'n', v: 20 } }] }], { cd: 2, id: 'x' }), dr = mk([{ on: { on: 'activate', scope: 'left' }, do: [{ op: 'dmg', amt: { k: 'n', v: 20 } }] }], { id: 'y' }), P = (def: any, uid: number, pos: number) => ({ uid, def, level: 1, pow: 0, spd: 0, crit: 0, mem: 0, paid: 0, pos })
    expect(estimate([P(sw, 1, 0), P(dr, 2, 1)], 10, 0, 600, [], 0).dmg).toBeGreaterThan(estimate([P(sw, 1, 0), P(dr, 2, 3)], 10, 0, 600, [], 0).dmg * 1.5); expect(buildGraph([P(sw, 1, 0), P(dr, 2, 1)]).edges.length).toBeGreaterThan(0); expect(buildGraph([P(sw, 1, 0), P(dr, 2, 3)]).edges.length).toBe(0); expect(summarize([P(sw, 1, 0)])).toContain('attacks')
  })
  it('runs a full lobby with rivals who pay like the player', () => {
    const r = newRun(55, 'merchant'), l = newLobby(55, r.laws, 'standard', 'easy'), ar = new Arena(r.laws, 3, 1)
    for (let round = 1; round <= 5 && r.phase !== 'over'; round++) {
      l.rivals.forEach((_, i) => shopRival(l, i, ar, null)); for (const v of l.rivals) { sane(v.run); expect(v.run.gold).toBe(CONFIG.startGold + character(v.run.char).gold + v.run.totals.goldEarned - v.run.totals.goldSpent); expect(v.board!.hp).toBe(maxHp(v.run)); expect(v.run.round).toBe(round) }
      if (r.phase === 'event') applyAction(r, legalActions(r)[0]); const i = opponentIndex(l, round, r.wins), a = sideOf(r, 'You'), res = simulate(a, l.rivals[i].board!, 9, true); const t = analyse(res, 0, ['You', 'Foe']); expect(t.lines.length).toBeGreaterThan(0); expect(t.lines.join()).not.toMatch(/undefined|NaN/); applyAction(r, { t: 'ready' }); settleRound(l, i, res, a, round); resolveFight(r, res, 0, 'x')
    }
    expect(l.rivals.every(v => v.run.history.length >= 4)).toBe(true)
  })
})
describe('learning environment', () => {
  it('resets, steps, masks and reproduces', () => {
    const go = () => {
      const e = new MarketEnv((round, laws) => { const f = newRun(500 + round, 'merchant', 'standard', laws); f.round = round; return sideOf(f, 'f') })
      e.reset(12); const rng = new Rng(3), log: number[] = []; let done = false, n = 0
      while (!done && n++ < 900) { const A = e.actions(); expect(e.actionObservations().length).toBe(A.length); const end = A.find(a => a.t === 'ready'), s = e.step(end && rng.chance(.3) ? end : rng.pick(A)); log.push(s.reward); done = s.done }
      expect(done).toBe(true); return log
    }
    const e = new MarketEnv(() => { throw new Error('no fight expected') }); e.reset(12); expect(() => e.step({ t: 'sell', uid: 999 })).toThrow('masked')
    const a = go(); expect(a.filter(x => x !== 0).length).toBeGreaterThan(3); expect(go()).toEqual(a)
  })
  it('produces finite training data', () => { const net = blank(5), e = leagueEpisode(4, net, [net], { utility: 2, greedy: 1, past: 1 }, 1, 1); expect(e.decisions.length).toBeGreaterThan(50); for (const d of e.decisions) { expect(d.pick).toBeLessThan(d.obs.length - 1); expect(Number.isFinite(d.adv + d.ret + d.logp)).toBe(true) } const o = encode(newRun(1, 'merchant')); expect([...o.tokens, ...o.g].every(Number.isFinite)).toBe(true) })
})
