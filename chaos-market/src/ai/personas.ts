import { Cat, Element, ItemDef } from '../core/types'
import { Est } from './model'
import { Rng } from '../core/rng'

/** Personalities bend preferences by small amounts; simulated results still dominate, so none ignores a great find. */
export interface Persona {
  id: string; name: string; blurb: string
  gold: number; growth: number; reroll: number; risk: number
  off: number; def: number; ctrl: number; links: number; econ: number
  cats: Partial<Record<Cat, number>>; elements: Partial<Record<Element, number>>
  char: string
}
const P = (id: string, name: string, blurb: string, char: string, o: Partial<Persona>): Persona => ({ id, name, blurb, char, gold: 1, growth: 1, reroll: 1, risk: 0, off: 0, def: 0, ctrl: 0, links: 0, econ: 1, cats: {}, elements: {}, ...o })
export const PERSONAS: Persona[] = [
  P('banker', 'The Banker', 'Lets money do the fighting until it has to.', 'merchant', { gold: 1.5, econ: 2, growth: 1.4, reroll: .7, cats: { asset: .06, crown: .03 } }),
  P('gambler', 'The Gambler', 'Rolls the shop until something ridiculous turns up.', 'gambler', { gold: .65, reroll: 1.9, risk: .12 }),
  P('engineer', 'The Engineer', 'Hunts cooldown loops.', 'engineer', { links: .05, cats: { machine: .05, crystal: .04, scroll: .03 }, elements: { lightning: .03, time: .03 } }),
  P('berserker', 'The Berserker', 'Wants the fight over in ten seconds.', 'berserker', { gold: .7, off: .1, def: -.03 }),
  P('alchemist', 'The Alchemist', 'Turns one thing into another until it kills you.', 'alchemist', { cats: { potion: .05, container: .04 }, elements: { poison: .05, fire: .03 }, links: .02 }),
  P('guardian', 'The Guardian', 'Outlasts, then answers.', 'necromancer', { def: .1, ctrl: .03, cats: { shield: .05 }, elements: { holy: .04, frost: .03 } }),
  P('opportunist', 'The Opportunist', 'Holds no loyalties to last round.', 'chronomancer', { reroll: 1.4, gold: .85, risk: .05 }),
  P('collector', 'The Collector', 'Wants many small things that agree.', 'merchant', { links: .04, growth: 1.2, cats: { ring: .04, talisman: .04, relic: .04 } }),
  P('predator', 'The Predator', 'Remembers how you beat them last time.', 'berserker', { off: .05, ctrl: .06 }),
  P('architect', 'The Architect', 'Builds something slow and enormous.', 'voidwalker', { growth: 1.7, links: .05, gold: 1.15 }),
]
export const persona = (id: string) => PERSONAS.find(p => p.id === id) ?? PERSONAS[0]
export const NEUTRAL = P('neutral', 'Neutral', '', 'merchant', {})
export function taste(p: Persona, defs: ItemDef[], e: Est): number {
  let v = 0
  const tot = Math.max(1, e.dmg + e.dot + Math.max(0, e.def) + e.ctrl)
  v += p.off * (e.dmg + e.dot) / tot + p.def * Math.max(0, e.def) / tot + p.ctrl * e.ctrl / tot + p.links * Math.min(2, e.links / 5)
  for (const d of defs) v += ((p.cats[d.cat] ?? 0) + (p.elements[d.element] ?? 0)) * .3
  return v
}
export const pickPersonas = (rng: Rng, k: number) => rng.shuffle([...PERSONAS]).slice(0, k)
