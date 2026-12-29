import { Aura, Cat, Element, ELEMENTS, Ev, ItemDef, ItemInst, MAX_LEVEL, Placed, SideInput, LEVEL_UTIL, Expr } from './types'
import { hash, stream } from './rng'
import { canFuse, fuseDefs, generateItem, mutateDef, PRICE } from './generator'
import { generateLaws, Law, Mods, NO_MODS } from './laws'
import { character } from './characters'
import { GameEvent, rollEvent } from './events'
import type { CombatResult } from './combat'

/** The full economy. Player, rivals, training and tournaments all go through legalActions/applyAction. */
export type Mode = 'standard' | 'hardcore' | 'endless' | 'practice'
export const CONFIG = { goal: 10, lives: 5, hardcoreLives: 3, slots: 10, maxSlots: 14, stash: 3, startGold: 11, income: 7, winGold: 2, lossGold: 4, drawGold: 3, offers: 5, reroll: 1, interestPer: 5, interestCap: 3, maxGold: 9999, bondCost: 5, bondPays: 8, bondRounds: 3, maxBonds: 2, loanGives: 8, loanDue: 3, loanRounds: 4, maxRounds: 40 }
export interface Offer { def: ItemDef; price: number; blood?: boolean; sold?: boolean; locked?: boolean; discount?: boolean }
export interface HistoryRow { round: number; result: 1 | 0 | -1; foe: string; time: number; dealt: number; taken: number }
export interface Run {
  v: 1; seed: number; mode: Mode; char: string; laws: Law[]; boons: Aura[]
  round: number; phase: 'event' | 'shop' | 'fight' | 'over'; won: boolean
  gold: number; lives: number; maxLives: number; wins: number; losses: number; draws: number; streak: number
  hpBonus: number; slots: number; bag: Placed[]; stash: ItemInst[]
  shop: Offer[]; rolls: number; bought: number; discount: number
  bonds: { amt: number; rounds: number }[]; loan: { due: number; rounds: number } | null; fuseVouchers: number
  event: GameEvent | null; seenEvents: string[]
  uid: number; theme: Element[]
  history: HistoryRow[]
  totals: { goldEarned: number; goldSpent: number; bought: number; sold: number; rerolls: number; upgrades: number; fusions: number; mutations: number }
}

export type Action =
  | { t: 'buy'; i: number; pos?: number; stash?: boolean }
  | { t: 'sell'; uid: number }
  | { t: 'move'; uid: number; pos: number }
  | { t: 'stash'; uid: number }
  | { t: 'arrange'; layout: [number, number][] }
  | { t: 'upgrade'; uid: number }
  | { t: 'fuse'; a: number; b: number }
  | { t: 'lock'; i: number }
  | { t: 'reroll' } | { t: 'expand' } | { t: 'bond' } | { t: 'loan' }
  | { t: 'event'; i: number; uid?: number }
  | { t: 'ready' }

export function mods(r: Run): Mods {
  const m = { ...NO_MODS }
  for (const src of [character(r.char).mods, ...r.laws.map(l => l.mods)]) for (const k in src) (m as any)[k] += (src as any)[k]
  return m
}
export function newRun(seed: number, char: string, mode: Mode = 'standard', laws?: Law[]): Run {
  const c = character(char)
  const lives = mode === 'hardcore' ? CONFIG.hardcoreLives : CONFIG.lives
  const th = stream('theme', seed)
  const run: Run = {
    v: 1, seed, mode, char: c.id, laws: laws ?? generateLaws(seed), boons: [], round: 1, phase: 'shop', won: false,
    gold: CONFIG.startGold + c.gold, lives, maxLives: lives, wins: 0, losses: 0, draws: 0, streak: 0, hpBonus: 0, slots: CONFIG.slots, bag: [], stash: [],
    shop: [], rolls: 0, bought: 0, discount: 0, bonds: [], loan: null, fuseVouchers: 0, event: null, seenEvents: [], uid: 1, theme: th.shuffle([...ELEMENTS]).slice(0, 3), history: [],
    totals: { goldEarned: 0, goldSpent: 0, bought: 0, sold: 0, rerolls: 0, upgrades: 0, fusions: 0, mutations: 0 },
  }
  const s = generateItem(hash(seed, 'start', c.id), { rarity: 0, ...c.start, budget: 1.05 })
  run.bag.push({ ...inst(run, s, 1), pos: 0 })
  if (mode === 'practice') run.gold = 500
  fillShop(run)
  return run
}
function inst(r: Run, def: ItemDef, paid: number): ItemInst { return { uid: r.uid++, def, level: 1, pow: 0, spd: 0, crit: 0, mem: 0, paid } }
export const cloneRun = (r: Run): Run => ({ ...r, bag: r.bag.map(i => ({ ...i })), stash: r.stash.map(i => ({ ...i })), shop: r.shop.map(o => ({ ...o })), bonds: r.bonds.map(b => ({ ...b })), loan: r.loan && { ...r.loan }, boons: [...r.boons], seenEvents: [...r.seenEvents], history: [...r.history], totals: { ...r.totals } })

// ---------- shop ----------
const ODDS: number[][] = [
  // common .. mythic, anomalous (weights by effective round)
  [72, 24, 4, 0, 0, 0, 2], [62, 29, 8, 1, 0, 0, 2.5], [50, 34, 13, 3, 0, 0, 3], [40, 35, 18, 6, 1, 0, 3.5], [32, 34, 23, 9, 2, 0, 4], [25, 32, 27, 12, 3.5, .5, 4.5], [20, 29, 29, 16, 5, 1, 5], [16, 26, 30, 20, 7, 1.5, 5.5], [13, 23, 30, 23, 9, 2.5, 6], [11, 20, 29, 25, 12, 4, 6.5], [10, 18, 27, 26, 15, 5.5, 7], [9, 16, 25, 27, 17, 7.5, 7.5],
]
export const odds = (r: Run) => ODDS[Math.max(0, Math.min(ODDS.length - 1, r.round - 1 + mods(r).rarity))]
export function makeOffer(r: Run, slot: number): Offer {
  const g = stream(r.seed, 'shop', r.round, r.rolls, slot), m = mods(r), c = character(r.char)
  const rarity = g.weighted(odds(r).map((w, i) => [i, w] as const))
  const elements: Partial<Record<Element, number>> = { ...c.elements }, cats: Partial<Record<Cat, number>> = { ...c.cats }
  for (const e of r.theme) elements[e] = (elements[e] ?? 1) * 2.2
  for (const l of r.laws) { for (const e in l.elements) elements[e as Element] = (elements[e as Element] ?? 1) * l.elements[e as Element]!; for (const k in l.cats) cats[k as Cat] = (cats[k as Cat] ?? 1) * l.cats[k as Cat]! }
  const def = generateItem(g.int(2 ** 31), { rarity, elements, cats })
  const discount = g.next() * 100 < 9 + m.discount
  const blood = g.next() * 100 < m.bloodPrice
  return { def, price: Math.max(1, discount ? Math.floor(def.cost * .6) : def.cost), discount, blood }
}
function fillShop(r: Run) {
  const k = CONFIG.offers + mods(r).offers, keep = r.shop.filter(o => o.locked && !o.sold)
  r.shop = [...keep]
  for (let i = keep.length; i < k; i++) r.shop.push(makeOffer(r, i))
}
export const BLOOD_RATE = 18
export const priceOf = (r: Run, o: Offer) => o.blood ? o.price * BLOOD_RATE : o.price + mods(r).inflation * r.bought
export const rerollCost = (r: Run) => Math.max(0, CONFIG.reroll + mods(r).rerollCost + Math.floor(r.rolls / 2))
export const upgradeCost = (r: Run, i: ItemInst) => i.level >= MAX_LEVEL ? Infinity : Math.max(1, Math.round((2 + PRICE[i.def.rarity] * [0, .8, 1.3, 1.8][i.def.size] * .9) * [0, 1, 1.7, 2.8][i.level] * (1 + mods(r).upgradeCost / 100)))
export const fuseCost = (r: Run, a: ItemInst, b: ItemInst) => r.fuseVouchers > 0 ? 0 : Math.max(1, Math.round((3 + 1.5 * Math.max(a.def.rarity, b.def.rarity)) * (1 + mods(r).fuseCost / 100)))
export const expandCost = (r: Run) => 4 + 3 * (r.slots - CONFIG.slots)
export function sellValue(r: Run, i: ItemInst): number {
  const m = mods(r)
  const base = i.paid * .5 + (i.level - 1) * 1.5
  return Math.max(1, Math.floor(base * (1 + m.sellBonus / 100) * Math.max(.1, 1 - m.sellDecay / 100 * (r.round - 1))))
}
export const interest = (r: Run) => Math.min(CONFIG.interestCap + mods(r).interestCap, Math.floor(r.gold / CONFIG.interestPer))
export const income = (r: Run) => Math.max(2, CONFIG.income + Math.floor(r.round / 3) + mods(r).income)
/** Base health by round, identical for everyone; permanent bonuses are added on top. */
export const baseHp = (round: number) => 450 + 150 * round + 50 * round * round + 5 * round * round * round
export const maxHp = (r: Run) => Math.max(50, Math.round(baseHp(r.round) * (1 + mods(r).hp / 100) + r.hpBonus))

// ---------- inventory ----------
export const usedSlots = (items: { def: ItemDef }[]) => items.reduce((s, i) => s + i.def.size, 0)
export function legalLayout(items: Placed[], slots: number): boolean {
  const s = [...items].sort((a, b) => a.pos - b.pos)
  let end = 0
  for (const i of s) { if (!Number.isInteger(i.pos) || i.pos < end) return false; end = i.pos + i.def.size }
  return end <= slots
}
/** Places an item at pos and slides neighbours just enough to make room. Returns null if it cannot fit. */
export function place(bag: Placed[], it: ItemInst, pos: number, slots: number): Placed[] | null {
  const rest = bag.filter(b => b.uid !== it.uid)
  if (usedSlots(rest) + it.def.size > slots) return null
  pos = Math.max(0, Math.min(slots - it.def.size, Math.round(pos)))
  const mid = pos + it.def.size / 2
  const seq = [...rest.map(b => ({ b, key: b.pos + b.def.size / 2 })), { b: { ...it, pos } as Placed, key: mid - .01 }].sort((a, b) => a.key - b.key).map(x => ({ ...x.b }))
  let end = 0
  for (const s of seq) { if (s.pos < end) s.pos = end; end = s.pos + s.def.size }
  let lim = slots
  for (let k = seq.length - 1; k >= 0; k--) { const s = seq[k]; if (s.pos + s.def.size > lim) s.pos = lim - s.def.size; lim = s.pos }
  return seq
}
export function freeSpot(bag: Placed[], size: number, slots: number): number {
  const s = [...bag].sort((a, b) => a.pos - b.pos)
  let end = 0
  for (const i of s) { if (i.pos - end >= size) return end; end = i.pos + i.def.size }
  return slots - end >= size ? end : -1
}
const find = (r: Run, uid: number): ItemInst | undefined => r.bag.find(b => b.uid === uid) ?? r.stash.find(b => b.uid === uid)
const drop = (r: Run, uid: number) => { r.bag = r.bag.filter(b => b.uid !== uid); r.stash = r.stash.filter(b => b.uid !== uid) }
function store(r: Run, it: ItemInst, pos?: number, stash = false): boolean {
  if (!stash) {
    const p = pos ?? freeSpot(r.bag, it.def.size, r.slots)
    const b = place(r.bag, it, p < 0 ? r.slots : p, r.slots)
    if (b) { r.bag = b; return true }
    if (pos !== undefined) return false
  }
  if (r.stash.length < CONFIG.stash) { r.stash.push(it); return true }
  return false
}
export const canStore = (r: Run, size: number) => usedSlots(r.bag) + size <= r.slots || r.stash.length < CONFIG.stash

// ---------- market triggers ----------
const evalRun = (e: Expr, r: Run, i: ItemInst): number => e.k === 'n' ? e.v : e.k === 'add' ? evalRun(e.a, r, i) + evalRun(e.b, r, i) : e.k === 'mul' ? evalRun(e.a, r, i) * evalRun(e.b, r, i) : e.k === 'res' && e.r === 'gold' ? r.gold : e.k === 'stat' ? ({ wins: r.wins, items: r.bag.length, level: i.level, empty: r.slots - usedSlots(r.bag), cat: r.bag.filter(b => b.def.cat === e.cat).length } as Record<string, number>)[e.s] ?? 0 : 0
/** At most this much gold per item per round can come from buy/sell/reroll/upgrade triggers. */
export const MARKET_GOLD_CAP = 4
function fire(r: Run, ev: Ev) {
  for (const it of r.bag) for (const a of it.def.abilities) {
    if (a.on.on !== ev) continue
    if (a.on.every && a.on.every > 1 && (ev === 'buy' ? r.totals.bought : ev === 'sell' ? r.totals.sold : ev === 'reroll' ? r.totals.rerolls : r.round) % a.on.every) continue
    for (const f of a.do) {
      if (f.op === 'gain' && f.res === 'gold') {
        const key = it as any, left = ev === 'round' ? 99 : MARKET_GOLD_CAP - (key.mg?.[0] === r.round ? key.mg[1] : 0)
        const v = Math.min(left, Math.round(evalRun(f.amt, r, it) * LEVEL_UTIL[it.level]))
        if (v > 0) { earn(r, v); if (ev !== 'round') key.mg = [r.round, (key.mg?.[0] === r.round ? key.mg[1] : 0) + v] }
      } else if (f.op === 'grow') { const v = evalRun(f.amt, r, it); if (f.stat === 'pow') it.pow = Math.min(5000, it.pow + v); else if (f.stat === 'spd') it.spd = Math.min(150, it.spd + v); else it.crit = Math.min(100, it.crit + v) }
    }
  }
}
const earn = (r: Run, v: number) => { r.gold = Math.min(CONFIG.maxGold, r.gold + v); if (v > 0) r.totals.goldEarned += v }
const spend = (r: Run, v: number) => { r.gold -= v; r.totals.goldSpent += v }

// ---------- actions ----------
export function check(r: Run, a: Action): string | null {
  if (a.t === 'event') {
    if (r.phase !== 'event' || !r.event) return 'No event'
    const o = r.event.options[a.i]
    if (!o) return 'No such option'
    if (o.blocked) return o.blocked
    if ((o.cost ?? 0) > r.gold) return 'Not enough gold'
    if (o.needs === 'item' && (a.uid === undefined || !find(r, a.uid))) return 'Choose an item'
    if (o.out.some(x => x.target === 'upgrade') && find(r, a.uid!)!.level >= MAX_LEVEL) return 'Already at maximum level'
    const give = o.out.find(x => x.item)
    if (give && !canStore(r, give.item!.size)) return 'No room for the item'
    if (o.out.some(x => x.target === 'duplicate') && !canStore(r, find(r, a.uid!)!.def.size)) return 'No room for the copy'
    return null
  }
  if (r.phase !== 'shop') return 'The shop is closed'
  switch (a.t) {
    case 'buy': {
      const o = r.shop[a.i]
      if (!o || o.sold) return 'Already sold'
      const p = priceOf(r, o)
      if (o.blood ? maxHp(r) - p < 200 : p > r.gold) return o.blood ? 'Not enough health' : 'Not enough gold'
      const fits = usedSlots(r.bag) + o.def.size <= r.slots
      return (a.stash || (!fits && a.pos === undefined)) ? (r.stash.length < CONFIG.stash ? null : 'No room') : fits ? null : 'No room on the board'
    }
    case 'sell': return find(r, a.uid) ? null : 'Not yours'
    case 'move': { const i = find(r, a.uid); return !i ? 'Not yours' : place(r.bag, i, a.pos, r.slots) ? null : 'No room on the board' }
    case 'stash': return !r.bag.some(b => b.uid === a.uid) ? 'Not on the board' : r.stash.length < CONFIG.stash ? null : 'The stash is full'
    case 'arrange': {
      const ids = new Set(a.layout.map(l => l[0]))
      if (ids.size !== a.layout.length || a.layout.some(l => !find(r, l[0]))) return 'Unknown item'
      const items = a.layout.map(([u, p]) => ({ ...find(r, u)!, pos: p }))
      if (!legalLayout(items, r.slots)) return 'Illegal layout'
      return r.bag.length + r.stash.length - ids.size <= CONFIG.stash ? null : 'The stash is full'
    }
    case 'upgrade': { const i = find(r, a.uid); return !i ? 'Not yours' : i.level >= MAX_LEVEL ? 'Already at maximum level' : upgradeCost(r, i) > r.gold ? 'Not enough gold' : null }
    case 'fuse': { const x = find(r, a.a), y = find(r, a.b); return !x || !y || x === y ? 'Choose two items' : fuseCost(r, x, y) > r.gold ? 'Not enough gold' : !canFuse(x.def, y.def) ? 'These cannot be fused' : r.bag.some(b => b.uid === a.a) && usedSlots(r.bag.filter(b => b.uid !== a.a && b.uid !== a.b)) + Math.max(x.def.size, y.def.size) > r.slots ? 'No room for the result' : null }
    case 'lock': return r.shop[a.i] && !r.shop[a.i].sold ? null : 'Already sold'
    case 'reroll': return rerollCost(r) > r.gold ? 'Not enough gold' : null
    case 'expand': return r.slots >= CONFIG.maxSlots ? 'Fully expanded' : expandCost(r) > r.gold ? 'Not enough gold' : null
    case 'bond': return r.bonds.length >= CONFIG.maxBonds ? 'Two bonds at most' : r.gold < CONFIG.bondCost ? 'Not enough gold' : null
    case 'loan': return r.loan ? 'You already owe money' : null
    case 'ready': return null // Always legal, even empty-handed, so no run can get stuck.
  }
}
/** Mutates `r`. Illegal actions throw, so nothing can skip the rules. */
export function applyAction(r: Run, a: Action): Run {
  const err = check(r, a)
  if (err) throw new Error(`Illegal ${a.t}: ${err}`)
  switch (a.t) {
    case 'buy': {
      const o = r.shop[a.i], p = priceOf(r, o)
      if (o.blood) r.hpBonus -= p; else spend(r, p)
      o.sold = true; o.locked = false; r.bought++; r.totals.bought++
      store(r, inst(r, o.def, o.price), a.pos, a.stash)
      fire(r, 'buy'); break
    }
    case 'sell': { const i = find(r, a.uid)!; const v = sellValue(r, i); drop(r, a.uid); earn(r, v); r.totals.sold++; fire(r, 'sell'); break }
    case 'move': { const i = find(r, a.uid)!; r.bag = place(r.bag, i, a.pos, r.slots)!; r.stash = r.stash.filter(s => s.uid !== a.uid); break }
    case 'stash': { const { pos: _, ...i } = r.bag.find(b => b.uid === a.uid)!; drop(r, a.uid); r.stash.push(i); break }
    case 'arrange': {
      const all = [...r.bag, ...r.stash], m = new Map(a.layout)
      r.bag = all.filter(i => m.has(i.uid)).map(i => ({ ...i, pos: m.get(i.uid)! })).sort((x, y) => x.pos - y.pos)
      r.stash = all.filter(i => !m.has(i.uid)).map(i => { const { pos: _, ...q } = i as Placed; return q }); break
    }
    case 'upgrade': { const i = find(r, a.uid)!; spend(r, upgradeCost(r, i)); i.level++; r.totals.upgrades++; fire(r, 'upgrade'); break }
    case 'fuse': {
      const x = find(r, a.a)!, y = find(r, a.b)!, def = fuseDefs(x.def, y.def) ?? x.def
      const c = fuseCost(r, x, y); if (r.fuseVouchers > 0) r.fuseVouchers--; else spend(r, c)
      const on = (x as Placed).pos
      const it: ItemInst = { uid: r.uid++, def, level: Math.max(x.level, y.level), pow: Math.max(x.pow, y.pow), spd: Math.max(x.spd, y.spd), crit: Math.max(x.crit, y.crit), mem: x.mem + y.mem, paid: x.paid + y.paid }
      const wasBag = r.bag.some(b => b.uid === a.a)
      drop(r, a.a); drop(r, a.b); store(r, it, wasBag ? on : undefined, !wasBag); r.totals.fusions++; break
    }
    case 'lock': r.shop[a.i].locked = !r.shop[a.i].locked; break
    case 'reroll': spend(r, rerollCost(r)); r.rolls++; r.totals.rerolls++; fillShop(r); fire(r, 'reroll'); break
    case 'expand': spend(r, expandCost(r)); r.slots++; break
    case 'bond': spend(r, CONFIG.bondCost); r.bonds.push({ amt: CONFIG.bondPays, rounds: CONFIG.bondRounds }); break
    case 'loan': earn(r, CONFIG.loanGives); r.loan = { due: CONFIG.loanDue, rounds: CONFIG.loanRounds }; break
    case 'ready': r.phase = 'fight'; break
    case 'event': resolveEvent(r, a.i, a.uid); break
  }
  return r
}
export let lastOutcome = -1
function resolveEvent(r: Run, i: number, uid?: number) {
  const o = r.event!.options[i]
  if (o.cost) spend(r, o.cost)
  let roll = stream(r.seed, 'outcome', r.round, i).next() * 100, k = 0
  while (k < o.out.length - 1 && roll >= o.out[k].p) roll -= o.out[k++].p
  lastOutcome = k
  const x = o.out[k]
  const it = uid !== undefined ? find(r, uid) : undefined
  if (x.gold) { if (o.refund) { r.gold += x.gold; r.totals.goldSpent -= x.gold } else earn(r, x.gold) }
  if (x.hp) r.hpBonus += x.hp
  if (x.life) r.lives = Math.min(r.maxLives, r.lives + x.life)
  if (x.slots) r.slots = Math.min(CONFIG.maxSlots, r.slots + x.slots)
  if (x.item) store(r, inst(r, x.item, x.item.cost))
  if (x.fuseVoucher) r.fuseVouchers += x.fuseVoucher
  if (x.bond) r.bonds.push({ ...x.bond })
  if (x.loan) r.loan = r.loan ? { due: r.loan.due + x.loan.due, rounds: Math.max(r.loan.rounds, x.loan.rounds) } : { ...x.loan }
  if (x.allSpd) for (const b of [...r.bag, ...r.stash]) b.spd = Math.max(-50, Math.min(150, b.spd + x.allSpd))
  if (x.allPow) for (const b of [...r.bag, ...r.stash]) b.pow += x.allPow
  if (it) {
    if (x.target === 'sell') { earn(r, Math.round(sellValue(r, it) * (x.mult ?? 1))); drop(r, it.uid) }
    if (x.target === 'destroy') drop(r, it.uid)
    if (x.target === 'upgrade') it.level++
    if (x.target === 'duplicate') store(r, inst(r, it.def, it.def.cost))
    if (x.target === 'mutate') { it.def = mutateDef(it.def, hash(r.seed, 'pool', r.round)); r.totals.mutations++; if (x.mult && it.level < MAX_LEVEL) it.level++; fixLayout(r) }
  }
  if (x.aura) r.boons.push(x.aura)
  r.event = null
  openShop(r)
}
function fixLayout(r: Run) { if (!legalLayout(r.bag, r.slots)) { let e = 0; for (const b of r.bag) { b.pos = Math.max(b.pos, e); e = b.pos + b.def.size } } }
function openShop(r: Run) { r.phase = 'shop'; r.rolls = 0; r.bought = 0; fillShop(r); r.shop.forEach(o => { o.locked = false }) }

/** Everything a fight needs, and nothing about the future. */
export function sideOf(r: Run, name: string): SideInput {
  return { name, hp: maxHp(r), gold: r.gold, slots: r.slots, wins: r.wins, round: r.round, items: r.bag, auras: [character(r.char), ...r.laws, ...r.boons].filter(a => a.abilities.length).map(auraOf) }
}
const auraMemo = new WeakMap<object, Aura>()
function auraOf(a: Aura): Aura { let x = auraMemo.get(a); if (!x) { x = { id: a.id, name: a.name, abilities: a.abilities }; auraMemo.set(a, x) } return x }

/** Applies a finished fight to a run and moves it to the next round. `side` says which half of the result is ours. */
export function resolveFight(r: Run, res: CombatResult, side: 0 | 1, foe: string): Run {
  if (r.phase !== 'fight') throw new Error('Not in a fight')
  const win = res.winner === side, draw = res.winner === -1
  const purse = res.gold[side] - r.gold
  if (purse >= 0) earn(r, purse); else spend(r, -purse)
  for (const rep of res.items[side]) {
    if (rep.temp || rep.aura) continue
    const it = r.bag.find(b => b.uid === rep.uid)
    if (!it) continue
    it.pow = Math.min(5000, it.pow + rep.growPow); it.spd = Math.min(150, it.spd + rep.growSpd); it.crit = Math.min(100, it.crit + rep.growCrit); it.mem = rep.mem
    if (rep.mutate) { it.def = mutateDef(it.def, hash(r.seed, 'fight', r.round, it.uid)); r.totals.mutations++ }
  }
  fixLayout(r)
  r.history.push({ round: r.round, result: win ? 1 : draw ? -1 : 0, foe, time: res.time, dealt: Math.round(res.dealt[side]), taken: Math.round(res.dealt[1 - side]) })
  if (win) { r.wins++; r.streak = Math.max(1, r.streak + 1); earn(r, CONFIG.winGold) }
  else if (draw) { r.draws++; earn(r, CONFIG.drawGold); if (r.draws > 2) { r.lives--; r.losses++ } }
  else { r.losses++; r.lives--; r.streak = Math.min(-1, r.streak - 1); earn(r, CONFIG.lossGold) }
  if (r.lives <= 0) { r.phase = 'over'; r.won = false; return r }
  if ((r.mode === 'standard' || r.mode === 'hardcore') && r.wins >= CONFIG.goal) { r.phase = 'over'; r.won = true; return r }
  // Income is paid in this order: interest on what is left, wages, bonds, then debts.
  earn(r, interest(r)); r.round++; earn(r, income(r))
  for (const b of r.bonds) b.rounds--
  for (const b of r.bonds.filter(b => b.rounds <= 0)) earn(r, b.amt)
  r.bonds = r.bonds.filter(b => b.rounds > 0)
  if (r.loan) { spend(r, Math.min(r.gold, r.loan.due)); if (--r.loan.rounds <= 0) r.loan = null }
  const m = mods(r)
  if (m.mutateEvery && r.round % m.mutateEvery === 0 && r.bag.length) { const it = stream(r.seed, 'lawmut', r.round).pick(r.bag); it.def = mutateDef(it.def, hash(r.seed, 'lawmut', r.round)); r.totals.mutations++; fixLayout(r) }
  fire(r, 'round')
  if (r.round % 2 === 0) { r.event = rollEvent(r, r.seed); r.seenEvents.push(r.event.id); r.phase = 'event' } else openShop(r)
  return r
}

/** Every distinct legal decision, except layouts, which are searched separately. */
export function legalActions(r: Run): Action[] {
  const out: Action[] = [], ok = (a: Action) => { if (!check(r, a)) out.push(a) }
  const all = [...r.bag, ...r.stash]
  if (r.phase === 'event') { r.event!.options.forEach((o, i) => o.needs ? all.forEach(x => ok({ t: 'event', i, uid: x.uid })) : ok({ t: 'event', i })); return out }
  if (r.phase !== 'shop') return out
  r.shop.forEach((o, i) => { if (!o.sold) ok({ t: 'buy', i }) })
  for (const x of all) { ok({ t: 'upgrade', uid: x.uid }); if (all.length > 1) ok({ t: 'sell', uid: x.uid }) }
  for (const x of all) for (const y of all) if (x !== y) ok({ t: 'fuse', a: x.uid, b: y.uid })
  ok({ t: 'reroll' }); ok({ t: 'expand' }); ok({ t: 'bond' }); ok({ t: 'loan' }); ok({ t: 'ready' })
  return out
}
export const defaultFightSeed = (seed: number, round: number, foe: number) => hash(seed, 'fight', round, foe)
