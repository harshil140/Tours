import { Aura, Cat, CAT_NAME, ItemDef, RARITIES } from './types'
import { Rng, stream } from './rng'
import { generateItem } from './generator'
import type { Run } from './run'
import { ability } from './describe'

/** One possible result. Options list every outcome with its true probability. */
export interface Outcome {
  p: number; text: string
  gold?: number; hp?: number; life?: number; slots?: number
  item?: ItemDef
  /** Applied to the chosen item. */
  target?: 'upgrade' | 'mutate' | 'destroy' | 'duplicate' | 'sell'
  mult?: number
  /** Permanent percent change to all items. */
  allSpd?: number; allPow?: number
  bond?: { amt: number; rounds: number }
  loan?: { due: number; rounds: number }
  aura?: Aura
  fuseVoucher?: number
}
export interface Option { label: string; cost?: number; refund?: boolean; needs?: 'item'; blocked?: string; out: Outcome[] }
export interface GameEvent { id: string; title: string; text: string; show?: ItemDef; options: Option[] }

const pass = (gold = 0): Option => ({ label: gold ? `Leave with ${gold} gold` : 'Walk on', out: [{ p: 100, text: gold ? `Gain ${gold} gold.` : 'Nothing happens.', gold }] })
const usable = (r: Run) => r.bag.length + r.stash.length > 0
type Mk = (r: Run, g: Rng, tier: number) => GameEvent | null
const EVENTS: Record<string, Mk> = {
  stranger: (_, g, t) => { const it = generateItem(g.int(1e9), { rarity: Math.min(5, t + 1) }); const c = Math.max(2, Math.round(it.cost * .6)); return { id: 'stranger', title: 'The wrapped parcel', text: `A merchant slides a parcel across the counter. It is ${/^[AEIOU]/.test(RARITIES[it.rarity]) ? 'an' : 'a'} ${RARITIES[it.rarity].toLowerCase()} ${CAT_NAME[it.cat].toLowerCase()}, size ${it.size}. That is all they will say.`, options: [{ label: 'Buy it unseen', cost: c, out: [{ p: 100, text: `Receive the unidentified ${CAT_NAME[it.cat].toLowerCase()}.`, item: it }] }, pass(1)] } },
  cursed: (_, g, t) => { const it = generateItem(g.int(1e9), { rarity: Math.min(5, t + 1), cat: 'cursed', budget: 1.35 }); const hp = 60 + 40 * t; return { id: 'cursed', title: 'Something under glass', text: 'The case is unlocked. The label only lists what it takes.', show: it, options: [{ label: 'Take it', out: [{ p: 100, text: `Gain the item. Permanently lose ${hp} max health.`, item: it, hp: -hp }] }, pass()] } },
  alchemist: r => ({ id: 'alchemist', title: 'A borrowed crucible', text: 'An alchemist needs the furnace kept hot overnight.', options: [{ label: 'Tend the furnace', out: [{ p: 100, text: 'Your next fusion is free.', fuseVoucher: 1 }] }, ...(usable(r) ? [{ label: 'Try the leftover brew on an item', needs: 'item' as const, out: [{ p: 100, text: 'The chosen item mutates.', target: 'mutate' as const }] }] : []), pass(2)] }),
  auction: (_, g, t) => { const it = generateItem(g.int(1e9), { rarity: Math.min(5, t + 2), budget: 1.12 }); const b = Math.max(4, Math.round(it.cost * .55)); return { id: 'auction', title: 'The midnight auction', text: 'One lot, sealed bids. Losing bids are returned.', show: it, options: [[.7, 25], [1, 55], [1.45, 90]].map(([m, p]) => ({ label: `Bid ${Math.round(b * m)}`, cost: Math.round(b * m), refund: true, out: [{ p, text: 'Win the lot.', item: it }, { p: 100 - p, text: 'Outbid. Your gold is returned.', gold: Math.round(b * m) }] })).concat([pass() as any]) } },
  venture: (_, g, t) => { const c = 5 + t; const p = 55 + 5 * g.int(4); return { id: 'venture', title: 'A share in the caravan', text: 'It leaves tonight and returns in three rounds, probably.', options: [{ label: 'Invest', cost: c, out: [{ p, text: `Receive ${Math.round(c * 2.3)} gold in 3 rounds.`, bond: { amt: Math.round(c * 2.3), rounds: 3 } }, { p: 100 - p, text: `Receive ${Math.round(c * .5)} gold in 3 rounds.`, bond: { amt: Math.round(c * .5), rounds: 3 } }] }, pass(1)] } },
  collector: r => usable(r) ? { id: 'collector', title: 'A collector with cold hands', text: 'They will overpay for one thing you own. They do not say why.', options: [{ label: 'Sell one item at 2.5 times its resale value', needs: 'item', out: [{ p: 100, text: 'The item leaves with them.', target: 'sell', mult: 2.5 }] }, pass()] } : null,
  storm: (_, g) => { const v = 8 + 2 * g.int(3); return { id: 'storm', title: 'Storm over the stalls', text: 'The clocks on every stall run at different speeds.', options: [{ label: 'Stand in it', out: [{ p: 60, text: `All your current items permanently gain ${v}% speed.`, allSpd: v }, { p: 40, text: `All your current items permanently lose ${Math.round(v * .6)}% speed.`, allSpd: -Math.round(v * .6) }] }, { label: 'Hold the awning down', out: [{ p: 100, text: 'The stallkeeper pays you 3 gold.', gold: 3 }] }] } },
  contract: (r, g, t) => {
    const all = r.bag, reward = 6 + 2 * t
    const cats = new Set(all.map(i => i.def.cat)).size, empty = r.slots - all.reduce((s, i) => s + i.def.size, 0)
    const [need, ok, now] = g.pick<[string, boolean, string]>([['at least four different categories on your board', cats >= 4, `${cats} now`], ['at least three empty slots', empty >= 3, `${empty} now`], ['no item above Uncommon', all.length > 0 && all.every(i => i.def.rarity <= 1), all.every(i => i.def.rarity <= 1) ? 'met' : 'not met'], ['three items of the same element', Object.values(all.reduce((m, i) => (m[i.def.element] = (m[i.def.element] ?? 0) + 1, m), {} as Record<string, number>)).some(x => x >= 3), 'checked now']])
    return { id: 'contract', title: 'An odd clause', text: `A clerk will pay for an unusual arrangement: ${need} (${now}).`, options: [{ label: 'Show your board', blocked: ok ? undefined : 'Your board does not qualify', out: [{ p: 100, text: `Gain ${reward} gold.`, gold: reward }] }, pass(1)] }
  },
  altar: (r, g, t) => {
    if (r.bag.length < 2) return null
    for (let k = 0; k < 20; k++) {
      const it = generateItem(g.int(1e9), { rarity: Math.min(4, 1 + t), cat: 'relic', budget: .75 })
      const a = it.abilities.find(a => !['self', 'left', 'right', 'adj'].includes(a.on.scope ?? '') && !['end', 'round', 'buy', 'sell', 'upgrade', 'reroll'].includes(a.on.on) && a.do.every(f => !['grow', 'destroy', 'drain', 'copy', 'mutate'].includes(f.op) && (!('sel' in f) || !['self', 'left', 'right', 'adj', 'nearest', 'farthest'].includes(f.sel.s))))
      if (a) return { id: 'altar', title: 'The altar behind the tannery', text: 'It accepts one item and gives one habit.', options: [{ label: 'Sacrifice an item', needs: 'item', out: [{ p: 100, text: `You permanently gain: ${ability(a)}`, target: 'destroy', aura: { id: 'boon-' + it.id, name: 'Altar boon', abilities: [a] } }] }, pass()] }
    }
    return null
  },
  pool: r => usable(r) ? { id: 'pool', title: 'The changing pool', text: 'Things dropped in come back as cousins of themselves.', options: [{ label: 'Drop an item in', needs: 'item', out: [{ p: 75, text: 'It mutates.', target: 'mutate' }, { p: 25, text: 'It mutates and gains a level.', target: 'mutate', mult: 1 }] }, pass(1)] } : null,
  smith: r => usable(r) ? { id: 'smith', title: 'A smith between jobs', text: 'The forge is lit and nobody is waiting.', options: [{ label: 'Upgrade an item', needs: 'item', out: [{ p: 100, text: 'The item gains one level.', target: 'upgrade' }] }, { label: 'Ask for work instead', out: [{ p: 100, text: 'Gain 5 gold.', gold: 5 }] }] } : null,
  lender: (_, __, t) => ({ id: 'lender', title: 'The polite moneylender', text: 'The terms are written in very small, very accurate letters.', options: [{ label: `Borrow ${10 + 2 * t}`, out: [{ p: 100, text: `Gain ${10 + 2 * t} gold now. Pay ${4 + t} gold per round for 3 rounds.`, gold: 10 + 2 * t, loan: { due: 4 + t, rounds: 3 } }] }, pass()] }),
  healer: (r, _, t) => ({ id: 'healer', title: 'The night surgeon', text: 'Clean tools, no questions.', options: [...(r.lives < r.maxLives ? [{ label: 'Buy back a life', cost: 12 + 2 * t, out: [{ p: 100, text: 'Regain one life.', life: 1 }] }] : []), { label: 'Take the tonic', cost: 3, out: [{ p: 100, text: `Permanently gain ${90 + 60 * t} max health.`, hp: 90 + 60 * t }] }, pass()] }),
  carpenter: r => r.slots < 14 ? { id: 'carpenter', title: 'The shelf-maker', text: 'She measures your stall without asking.', options: [{ label: 'Commission a shelf', cost: 3, out: [{ p: 100, text: 'Gain one inventory slot.', slots: 1 }] }, pass(1)] } : null,
  mirror: r => usable(r) ? { id: 'mirror', title: 'The mirror seller', text: 'For a fee, the reflection steps out.', options: [{ label: 'Duplicate an item', cost: 9, needs: 'item', out: [{ p: 100, text: 'Gain a level 1 copy of the chosen item.', target: 'duplicate' }] }, pass(1)] } : null,
}
export function rollEvent(run: Run, seed: number): GameEvent {
  const g = stream('event', seed, run.round)
  const tier = Math.min(4, Math.floor(run.round / 3))
  const seen = run.seenEvents
  const keys = g.shuffle(Object.keys(EVENTS)).sort((a, b) => +seen.includes(a) - +seen.includes(b))
  for (const k of keys) { const e = EVENTS[k](run, g, tier); if (e) return e }
  return { id: 'quiet', title: 'A quiet night', text: 'Nothing for sale but sleep.', options: [pass(2)] }
}
export const EVENT_IDS = Object.keys(EVENTS)
export type { Cat }
