import { describe, expect, it } from 'vitest'
import { hash, Rng, codeToSeed, seedToCode } from '../src/core/rng'
import { generateItem, fuseDefs, mutateDef, canFuse } from '../src/core/generator'
import { checkItem, itemId, MAX_ABILITIES } from '../src/core/validate'
import { CATS, ItemDef, n, Placed, RUN_EVENTS, SideInput, Ability } from '../src/core/types'
import { ability, describe as text } from '../src/core/describe'
import { MAX_DEPTH, MAX_EVENTS_PER_STEP, MAX_FIRES_PER_SEC, PURSE_GAIN_CAP, simulate, TIME_LIMIT, wardAt, wardSecs, WARD_MAX, WARD_START } from '../src/core/combat'
import { generateLaws, LAW_IDS, makeLaw } from '../src/core/laws'
import { sanitizeSide } from '../src/core/share'
import { usedSlots } from '../src/core/run'

const item = (abilities: Ability[], o: Partial<ItemDef> = {}): ItemDef => ({ id: 't', name: 'T', cat: 'sword', size: 1, rarity: 0, element: 'fire', cd: 2, crit: 0, abilities, path: 'might', flavor: '', cost: 1, art: 1, ...o })
const put = (defs: ItemDef[], gap = 0): Placed[] => { let pos = 0; return defs.map((def, i) => { const p = { uid: i + 1, def, level: 1, pow: 0, spd: 0, crit: 0, mem: 0, paid: 1, pos }; pos += def.size + gap; return p }) }
const side = (items: Placed[], o: Partial<SideInput> = {}): SideInput => ({ name: 's', hp: 1000, gold: 10, slots: 10, wins: 0, items, auras: [], ...o })
const hit = (v: number): Ability => ({ on: { on: 'activate', scope: 'self' }, do: [{ op: 'dmg', amt: n(v) }] })
const dummy = () => side([], { hp: 1e9 })
const randomSide = (seed: number): SideInput => { const r = new Rng(seed), defs: ItemDef[] = []; let u = 0; while (u < 10) { const d = generateItem(r.int(1e9), { rarity: r.int(7) }); if (u + d.size > 10) break; defs.push(d); u += d.size } return side(put(defs).map(p => ({ ...p, level: 1 + r.int(4) })), { gold: r.int(40), wins: r.int(10), hp: 600 + r.int(5000), auras: generateLaws(seed) }) }

describe('randomness', () => {
  it('is reproducible and streams are independent', () => { const a = new Rng(5), b = new Rng(5); expect([a.next(), a.next()]).toEqual([b.next(), b.next()]); expect(hash('a', 1)).not.toBe(hash('b', 1)); expect(hash('ab', 'c')).not.toBe(hash('a', 'bc')) })
  it('round-trips seed codes', () => { for (const s of [0, 1, 123456789, 4294967295]) expect(codeToSeed(seedToCode(s))).toBe(s); expect(codeToSeed('hello world')).toBe(codeToSeed(' HELLO WORLD ')) })
})
describe('item generation', () => {
  it('makes 6000 valid, diverse, reproducible items', () => {
    const ids = new Set<string>(), cats = new Set<string>()
    for (let i = 0; i < 6000; i++) { const d = generateItem(i, { rarity: i % 7 }); expect(checkItem(d)).toBeNull(); ids.add(d.id); cats.add(d.cat); for (const t of text(d)) expect(t).not.toMatch(/undefined|NaN|null|\[object/) }
    expect(ids.size).toBeGreaterThan(5980); expect(cats.size).toBe(CATS.length); expect(generateItem(42, { rarity: 3 })).toEqual(generateItem(42, { rarity: 3 }))
  })
  it('derives the id from the mechanics only', () => { const d = generateItem(9, { rarity: 2 }); const { id, name, flavor, art, ...core } = d; expect(itemId(core)).toBe(id); expect(itemId({ ...core, cd: core.cd + 1 })).not.toBe(id) })
  it('fuses and mutates into valid items', () => {
    let f = 0
    for (let i = 0; i < 800; i++) { const a = generateItem(i, { rarity: i % 7 }), b = generateItem(i + 9e5, { rarity: (i * 3) % 7 }); if (canFuse(a, b)) { const d = fuseDefs(a, b); expect(d).not.toBeNull(); expect(checkItem(d!)).toBeNull(); expect(d!.abilities.length).toBeGreaterThan(a.abilities.length); f++ } const m = mutateDef(a, i); expect(checkItem(m)).toBeNull(); expect(m.abilities.length).toBeLessThanOrEqual(MAX_ABILITIES) }
    expect(f).toBeGreaterThan(600)
  })
})
describe('effect language', () => {
  it('rejects malformed definitions', () => {
    const bad: any[] = [{ cd: .1 }, { size: 4 }, { abilities: [] }, { cat: 'gun' }, { abilities: [{ on: { on: 'nope' }, do: [{ op: 'dmg', amt: n(1) }] }] }, { abilities: [{ on: { on: 'start' }, do: [{ op: 'eval', amt: n(1) }] }] }, { abilities: [{ on: { on: 'start' }, do: [{ op: 'dmg', amt: { k: 'n', v: Infinity } }] }] }, { abilities: [{ on: { on: 'start' }, do: [{ op: 'dmg', amt: { k: 'js', v: 'x' } }] }] }, { abilities: [{ on: { on: 'buy' }, do: [{ op: 'dmg', amt: n(5) }] }] }, { cd: 0, abilities: [hit(1)] }]
    for (const b of bad) expect(checkItem(item([hit(5)], b))).not.toBeNull(); expect(checkItem(item([hit(5)]))).toBeNull()
  })
  it('describes the example item from the brief', () => { const a: Ability = { on: { on: 'activate', scope: 'self' }, cost: { res: 'gold', amt: 1 }, do: [{ op: 'dmg', amt: { k: 'mul', a: n(2), b: { k: 'res', r: 'gold' } } }] }; expect(ability(a)).toBe('On activation, for 1 gold: deal 2 per gold damage.') })
})
describe('combat', () => {
  it('is deterministic, with or without recording', () => { for (let i = 0; i < 60; i++) { const a = randomSide(i), b = randomSide(i + 500), x = simulate(a, b, i), y = simulate(structuredClone(a), structuredClone(b), i), z = simulate(a, b, i, true); expect(y.items).toEqual(x.items); expect([z.winner, z.time, z.hp, z.dealt, z.gold]).toEqual([x.winner, x.time, x.hp, x.dealt, x.gold]) } })
  it('holds the ward longer in later rounds', () => { const d = (round: number) => simulate(side(put([item([hit(10)])]), { round }), dummy(), 1, false, 20).dealt[0]; expect(d(10)).toBeLessThan(d(1) * .8); expect(wardAt(0, 12)).toBeCloseTo(WARD_START); expect(wardAt(99, 12)).toBe(1); expect(wardSecs(40)).toBe(WARD_MAX) })
  it('never mutates its inputs', () => { const a = randomSide(3), b = randomSide(4), s = JSON.stringify([a, b]); simulate(a, b, 1, true); expect(JSON.stringify([a, b])).toBe(s) })
  it('fires on cooldown and scales with level', () => {
    const w = (level: number) => simulate(side(put([item([hit(10)])]).map(p => ({ ...p, level }))), dummy(), 1, false, 20).dealt[0]
    expect(simulate(side(put([item([hit(10)])])), dummy(), 1, false, 20).items[0][0].acts).toBe(10); expect(w(2)).toBeGreaterThan(w(1) * 1.4)
  })
  it('lets position decide adjacency', () => {
    const drum = item([{ on: { on: 'activate', scope: 'adj' }, do: [{ op: 'shield', amt: n(5) }] }], { cd: 0 })
    const sh = (g: number) => simulate(side(put([item([hit(1)]), drum], g)), dummy(), 1, false, 10).items[0][1].shield
    expect(sh(0)).toBe(25); expect(sh(1)).toBe(0)
  })
  it('keeps gold accounting exact and capped', () => {
    const mint = item([{ on: { on: 'activate', scope: 'self' }, do: [{ op: 'gain', res: 'gold', amt: n(5) }] }]), pay = item([{ on: { on: 'activate', scope: 'self' }, cost: { res: 'gold', amt: 3 }, do: [{ op: 'dmg', amt: n(1) }] }])
    expect(simulate(side(put([mint])), dummy(), 1, false, 20).gold[0]).toBe(10 + PURSE_GAIN_CAP); const r = simulate(side(put([pay])), dummy(), 1, false, 20); expect(r.gold[0]).toBe(1); expect(r.spent[0]).toBe(9)
  })
  it('poison ignores shield, burn does not', () => {
    const p = simulate(side([], { auras: [{ id: 'p', name: 'p', abilities: [{ on: { on: 'start' }, do: [{ op: 'poison', amt: n(10) }] }] }] }), side([], { hp: 500, auras: [{ id: 's', name: 's', abilities: [{ on: { on: 'start' }, do: [{ op: 'shield', amt: n(1e6) }] }] }] }), 1, false, 20); expect(p.hp[1]).toBeLessThan(500)
    const b = simulate(side([], { auras: [{ id: 'p', name: 'p', abilities: [{ on: { on: 'start' }, do: [{ op: 'burn', amt: n(50) }] }] }] }), side([], { hp: 500, auras: [{ id: 's', name: 's', abilities: [{ on: { on: 'start' }, do: [{ op: 'shield', amt: n(1e6) }] }] }] }), 1, false, 20); expect(b.hp[1]).toBe(500)
  })
  it('orders simultaneous triggers by board position', () => { const mk = (e: string) => item([{ on: { on: 'start' }, do: [{ op: 'dmg', amt: n(1) }] }], { cd: 0, name: e }); const r = simulate(side(put([mk('a'), mk('b'), mk('c')])), dummy(), 1, true, 1); expect(r.log.filter(x => x[1] === 'dmg').map(x => x[3])).toEqual([0, 1, 2]) })
  it('contains infinite loops', () => {
    const a = item([{ on: { on: 'heal', scope: 'ally' }, do: [{ op: 'shield', amt: n(5) }] }, { on: { on: 'timer', sec: 1 }, do: [{ op: 'heal', amt: n(5) }] }], { cd: 0 }), b = item([{ on: { on: 'shieldGain', scope: 'ally' }, do: [{ op: 'heal', amt: n(5) }] }], { cd: 0 }), c = item([{ on: { on: 'activate', scope: 'ally' }, do: [{ op: 'repeat', sel: { s: 'all' } }] }, hit(1)], { cd: 1 })
    for (const s of [[a, b], [c, c, c, c], [a, b, c, c, c]]) { const r = simulate(side(put(s)), dummy(), 1, true); expect(r.time).toBeLessThanOrEqual(TIME_LIMIT); expect(r.saturated).toBe(true); expect(r.maxChain).toBeLessThanOrEqual(MAX_DEPTH); expect(r.events).toBeLessThan(r.steps * MAX_EVENTS_PER_STEP + 1); for (const i of r.items[0]) expect(i.acts).toBeLessThanOrEqual((r.time + 1) * MAX_FIRES_PER_SEC) }
  })
  it('always ends and stays finite under fuzzing', () => {
    let longest = 0
    for (let i = 0; i < 2500; i++) { const r = simulate(randomSide(i * 2 + 1), randomSide(i * 2 + 7e6), i); longest = Math.max(longest, r.time); for (const v of [...r.hp, ...r.dealt, ...r.gold, ...r.items.flat().flatMap(x => [x.dmg, x.heal, x.shield, x.growPow])]) expect(Number.isFinite(v)).toBe(true); expect([-1, 0, 1]).toContain(r.winner) }
    expect(longest).toBeLessThanOrEqual(TIME_LIMIT)
  })
  it('is fair to both seats', () => { let w = 0, m = 0; for (let i = 0; i < 1200; i++) { const a = randomSide(i), b = randomSide(i + 4000); const r = simulate(a, b, i), q = simulate(b, a, i + 9); w += +(r.winner === 0) + +(q.winner === 0); m += +(r.winner >= 0) + +(q.winner >= 0) } expect(w / m).toBeGreaterThan(.46); expect(w / m).toBeLessThan(.54) })
})
describe('laws and sharing', () => {
  it('builds valid laws without clashes', () => { for (let i = 0; i < 400; i++) { const l = generateLaws(i); expect(l.length).toBe(2); expect(l[0].id).not.toBe(l[1].id) } for (const id of LAW_IDS) for (const a of makeLaw(id, 3).abilities) expect(RUN_EVENTS).not.toContain(a.on.on) })
  it('accepts a real board and refuses tampering', () => {
    const s = randomSide(12); const c = sanitizeSide(JSON.parse(JSON.stringify(s))); expect(simulate(c, randomSide(2), 5).dealt).toEqual(simulate(s, randomSide(2), 5).dealt)
    expect(() => sanitizeSide({ ...s, items: s.items.map(i => ({ ...i, pos: 0 })) })).toThrow(); expect(() => sanitizeSide({ ...s, items: [{ def: { name: '<img>' } }] })).toThrow(); expect(() => sanitizeSide(null)).toThrow(); expect(usedSlots(c.items)).toBeLessThanOrEqual(10)
  })
})
