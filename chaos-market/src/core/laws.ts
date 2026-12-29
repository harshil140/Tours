import { Ability, add, Aura, Cat, Element, mul, n } from './types'
import { Rng, stream } from './rng'
import { ability } from './describe'
import { checkAbility } from './validate'
import { generateItem } from './generator'

/** Run-level numbers that characters, laws and events may change. All additive. */
export interface Mods {
  /** Each purchase raises prices by this many gold until the next round. */
  inflation: number
  /** Chance (percent) that an offer costs max health instead of gold. */
  bloodPrice: number
  /** Percent of resale value lost per round. */
  sellDecay: number
  sellBonus: number
  interestCap: number
  income: number
  rerollCost: number
  offers: number
  /** Shifts the round used for rarity odds. */
  rarity: number
  /** Every N rounds one random item mutates. 0 = never. */
  mutateEvery: number
  /** Percent. */
  upgradeCost: number
  fuseCost: number
  hp: number
  discount: number
}
export const NO_MODS: Mods = { inflation: 0, bloodPrice: 0, sellDecay: 0, sellBonus: 0, interestCap: 0, income: 0, rerollCost: 0, offers: 0, rarity: 0, mutateEvery: 0, upgradeCost: 0, fuseCost: 0, hp: 0, discount: 0 }
const MOD_TEXT: Record<keyof Mods, (v: number) => string> = {
  inflation: v => `Each purchase raises shop prices by ${v} gold until the next round.`,
  bloodPrice: v => `${v}% of offers cost max health instead of gold.`,
  sellDecay: v => `Resale values fall by ${v}% each round.`,
  sellBonus: v => `Items sell for ${v > 0 ? v + '% more' : -v + '% less'}.`,
  interestCap: v => `Interest cap ${v > 0 ? '+' : ''}${v} gold per round.`,
  income: v => `Income ${v > 0 ? '+' : ''}${v} gold per round.`,
  rerollCost: v => `Rerolls cost ${Math.abs(v)} gold ${v > 0 ? 'more' : 'less'}.`,
  offers: v => `The shop shows ${Math.abs(v)} ${v > 0 ? 'more' : 'fewer'} item${Math.abs(v) === 1 ? '' : 's'}.`,
  rarity: v => v > 0 ? 'Higher rarities appear earlier.' : 'Higher rarities appear later.',
  mutateEvery: v => `Every ${v} rounds, one of your items mutates.`,
  upgradeCost: v => `Upgrades cost ${Math.abs(v)}% ${v > 0 ? 'more' : 'less'}.`,
  fuseCost: v => `Fusion costs ${Math.abs(v)}% ${v > 0 ? 'more' : 'less'}.`,
  hp: v => `Max health ${v > 0 ? '+' : ''}${v}%.`,
  discount: v => `${v}% more offers are discounted.`,
}
export const modText = (m: Partial<Mods>) => (Object.keys(m) as (keyof Mods)[]).filter(k => m[k]).map(k => MOD_TEXT[k](m[k]!))

export interface Law extends Aura { mods: Partial<Mods>; tags: string[]; elements?: Partial<Record<Element, number>>; cats?: Partial<Record<Cat, number>> }
export const lawText = (l: { abilities: Ability[]; mods: Partial<Mods> }) => [...l.abilities.map(ability), ...modText(l.mods)]

type Mk = (r: Rng) => Omit<Law, 'id'>
const LAWS: Record<string, Mk> = {
  hyperinflation: r => ({ name: 'Hyperinflation', abilities: [], mods: { inflation: 1, income: 2 + r.int(2) }, tags: ['price'] }),
  blood: r => ({ name: 'Blood Economy', abilities: [], mods: { bloodPrice: 25 + 5 * r.int(4), hp: 12 }, tags: ['price'], elements: { blood: 2 } }),
  temporal: r => { const v = 5 + r.int(5); return { name: 'Temporal Collapse', abilities: [{ on: { on: 'timer', sec: 4 }, do: [{ op: 'buff', sel: { s: 'all' }, stat: 'spd', amt: n(v) }] }], mods: {}, tags: ['tempo'], elements: { time: 1.6 } } },
  dividend: r => ({ name: 'Death Dividend', abilities: [{ on: { on: 'destroyed', scope: 'ally' }, do: [{ op: 'buff', sel: { s: 'all' }, stat: 'pow', amt: n(10 + 2 * r.int(5)) }] }], mods: {}, tags: ['death'], elements: { shadow: 2, void: 2 }, cats: { effigy: 2 } }),
  reverse: r => ({ name: 'Reverse Rarity', abilities: [{ on: { on: 'start' }, do: [{ op: 'buff', sel: { s: 'common' }, stat: 'pow', amt: n(45 + 5 * r.int(6)) }] }], mods: {}, tags: ['rarity'] }),
  mutation: r => ({ name: 'Chaotic Mutation', abilities: [], mods: { mutateEvery: 2 + r.int(2) }, tags: ['mutate'] }),
  echo: r => ({ name: 'Echo Universe', abilities: [{ on: { on: 'activate', scope: 'ally', every: 6 + r.int(4) }, do: [{ op: 'repeat', sel: { s: 'source' } }] }], mods: {}, tags: ['echo'], elements: { arcane: 1.6 } }),
  crash: r => ({ name: 'Market Crash', abilities: [], mods: { sellDecay: 10 + 5 * r.int(2), discount: 25 }, tags: ['sell'] }),
  empty: r => ({ name: 'Empty Kingdom', abilities: [{ on: { on: 'start' }, do: [{ op: 'buff', sel: { s: 'all' }, stat: 'pow', amt: mul(n(8 + r.int(5)), { k: 'stat', s: 'empty' }) }] }], mods: {}, tags: ['empty'], elements: { void: 1.6 } }),
  overheal: r => { const to = r.pick(['shield', 'energy', 'poison'] as const); return { name: 'Overflowing Cup', abilities: [{ on: { on: 'overheal', scope: 'ally' }, do: [to === 'shield' ? { op: 'shield', amt: mul(n(.8), { k: 'ev' }) } : to === 'energy' ? { op: 'gain', res: 'energy', amt: mul(n(.25), { k: 'ev' }) } : { op: 'poison', amt: mul(n(.1), { k: 'ev' }) }] }], mods: {}, tags: ['heal'], elements: { holy: 2, nature: 1.8, blood: 1.5 } } },
  plague: r => ({ name: 'Plague Year', abilities: [{ on: { on: 'poisonTick', scope: 'ally' }, do: [{ op: 'poison', amt: n(1 + r.int(2)) }] }], mods: {}, tags: ['poison'], elements: { poison: 2.4 } }),
  pyre: () => ({ name: 'Long Summer', abilities: [{ on: { on: 'burnApply', scope: 'ally' }, do: [{ op: 'gain', res: 'energy', amt: n(2) }] }, { on: { on: 'timer', sec: 6 }, do: [{ op: 'burn', amt: add(n(3), mul(n(.3), { k: 'res', r: 'burn', foe: true })) }] }], mods: {}, tags: ['burn'], elements: { fire: 2.4 } }),
  goldRush: r => ({ name: 'Gilded Arena', abilities: [{ on: { on: 'timer', sec: 5 }, do: [{ op: 'gain', res: 'gold', amt: n(1) }] }, { on: { on: 'goldGain', scope: 'ally' }, do: [{ op: 'dmg', amt: mul(n(1 + r.int(2)), { k: 'res', r: 'gold' }) }] }], mods: { interestCap: 1 }, tags: ['gold'], cats: { asset: 2.2, crown: 1.5 } }),
  frostbite: () => ({ name: 'Endless Winter', abilities: [{ on: { on: 'freeze', scope: 'ally' }, do: [{ op: 'dmg', amt: mul(n(1.2), { k: 'stat', s: 'time' }) }] }, { on: { on: 'start' }, do: [{ op: 'slow', sel: { s: 'foeAll' }, amt: n(3) }] }], mods: {}, tags: ['tempo'], elements: { frost: 2.4 } }),
  duel: r => ({ name: 'Knife Season', abilities: [{ on: { on: 'start' }, do: [{ op: 'buff', sel: { s: 'all' }, stat: 'crit', amt: n(10 + 5 * r.int(3)) }] }, { on: { on: 'crit', scope: 'ally', every: 3 }, do: [{ op: 'charge', sel: { s: 'all' }, amt: n(.5) }] }], mods: {}, tags: ['crit'], elements: { shadow: 1.4, lightning: 1.6 }, cats: { dagger: 1.6, claw: 1.6 } }),
  small: r => ({ name: 'Law of Small Things', abilities: [{ on: { on: 'start' }, do: [{ op: 'buff', sel: { s: 'small' }, stat: 'spd', amt: n(20 + 5 * r.int(4)) }] }], mods: {}, tags: ['size'] }),
  guild: r => ({ name: 'Guild Charter', abilities: [], mods: { upgradeCost: -(20 + 5 * r.int(3)), rerollCost: 1 }, tags: ['upgrade'] }),
  bazaar: () => ({ name: 'Night Bazaar', abilities: [], mods: { offers: 2, rarity: 2, income: -1 }, tags: ['shop'] }),
  crucible: r => ({ name: 'The Crucible', abilities: [], mods: { fuseCost: -(40 + 10 * r.int(2)), sellBonus: -25 }, tags: ['fuse'] }),
}
const CLASH = [['price', 'sell'], ['tempo', 'tempo'], ['price', 'price']]

/** Two laws per run. A third kind, anomalies, is assembled by the item generator from the same effect language. */
export function generateLaws(seed: number, count = 2): Law[] {
  const rng = stream('laws', seed), out: Law[] = []
  let guard = 0
  while (out.length < count && guard++ < 60) {
    let law: Law
    if (rng.chance(.16)) {
      const it = generateItem(rng.int(1e9), { rarity: 2, cat: 'artifact', budget: .8 })
      const abs = it.abilities.filter(a => !['self', 'left', 'right', 'adj'].includes(a.on.scope ?? '') && !['round', 'buy', 'sell', 'reroll', 'upgrade', 'end'].includes(a.on.on) && a.do.every(f => !('sel' in f) || !['self', 'left', 'right', 'adj', 'nearest', 'farthest'].includes(f.sel.s)) && a.do.every(f => !['destroy', 'mutate', 'drain', 'copy'].includes(f.op)))
      if (!abs.length) continue
      law = { id: 'anomaly-' + it.id, name: 'Unwritten Law', abilities: [abs[0]], mods: {}, tags: ['anomaly'], elements: { [it.element]: 1.5 } }
    } else { const k = rng.pick(Object.keys(LAWS)); law = { id: k, ...LAWS[k](rng) } }
    if (out.some(o => o.id === law.id || CLASH.some(([a, b]) => (o.tags.includes(a) && law.tags.includes(b)) || (o.tags.includes(b) && law.tags.includes(a))))) continue
    if (law.abilities.some(checkAbility)) continue
    out.push(law)
  }
  return out
}
export const LAW_IDS = Object.keys(LAWS)
export const makeLaw = (id: string, seed: number): Law => ({ id, ...LAWS[id](stream('law', id, seed)) })
