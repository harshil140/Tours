import { Ability, add, Buff, Cat, CATS, CAT_NAME, Effect, Element, ELEMENTS, Expr, ItemDef, mul, n, Op, Res, Sel, StatName, Trigger, UpgradePath } from './types'
import { Rng, stream } from './rng'
import { checkItem, itemId } from './validate'
import { flavorFor, nameFor } from './names'

/**
 * Compositional item generator. An item is a power budget spent on (trigger, effect, scaling) triples.
 * Prices of effects and expected trigger rates live in the tables below and are calibrated by tools/balance.ts.
 */
type FxKey = 'dmg' | 'heal' | 'shield' | 'poison' | 'burn' | 'freeze' | 'slow' | 'silence' | 'haste' | 'charge' | 'energy' | 'souls' | 'gold' | 'steal' | 'pow' | 'spd' | 'crit' | 'critd' | 'multi' | 'mulp' | 'repeat' | 'copy' | 'destroy' | 'summon' | 'ward' | 'luck' | 'drain' | 'convert' | 'cleanse' | 'grow' | 'mutate' | 'maxHp'
type W = Partial<Record<FxKey, number>>

interface CatSpec { sizes: [number, number, number]; cd: [number, number]; passive: number; crit: number; w: W; el?: Element[] }
const C: Record<Cat, CatSpec> = {
  sword: { sizes: [2, 5, 2], cd: [3, 6], passive: .05, crit: 12, w: { dmg: 10, pow: 2, heal: 1 } },
  dagger: { sizes: [1, 0, 0], cd: [1.5, 3.5], passive: .05, crit: 20, w: { dmg: 8, poison: 5, crit: 2 }, el: ['poison', 'shadow'] },
  bow: { sizes: [1, 5, 1], cd: [3, 6], passive: .05, crit: 15, w: { dmg: 9, crit: 2, spd: 2, burn: 1 }, el: ['nature'] },
  hammer: { sizes: [0, 3, 4], cd: [6, 10], passive: .03, crit: 5, w: { dmg: 10, slow: 2, shield: 2 }, el: ['holy'] },
  spear: { sizes: [0, 5, 2], cd: [4, 7], passive: .05, crit: 10, w: { dmg: 9, charge: 2, crit: 1 } },
  scythe: { sizes: [0, 3, 4], cd: [5, 9], passive: .08, crit: 10, w: { dmg: 8, souls: 5, heal: 2 }, el: ['shadow', 'blood'] },
  shield: { sizes: [2, 5, 2], cd: [4, 8], passive: .3, crit: 0, w: { shield: 12, ward: 3, dmg: 1 }, el: ['holy'] },
  staff: { sizes: [1, 5, 1], cd: [4, 8], passive: .1, crit: 5, w: { burn: 4, freeze: 3, energy: 4, dmg: 3, repeat: 1 }, el: ['arcane', 'fire', 'frost'] },
  chakram: { sizes: [4, 2, 0], cd: [2, 4], passive: .1, crit: 10, w: { dmg: 7, multi: .6, charge: 3, haste: 2 }, el: ['lightning'] },
  claw: { sizes: [1, 0, 0], cd: [1.2, 3], passive: .08, crit: 15, w: { dmg: 8, spd: 3, heal: 2 }, el: ['blood', 'nature'] },
  spellbook: { sizes: [1, 5, 0], cd: [5, 9], passive: .25, crit: 0, w: { burn: 3, freeze: 3, poison: 2, repeat: 3, copy: 3, energy: 3 }, el: ['arcane'] },
  potion: { sizes: [1, 0, 0], cd: [4, 8], passive: .35, crit: 0, w: { heal: 6, poison: 4, haste: 2, cleanse: 1, pow: 2, burn: 2 }, el: ['poison', 'nature'] },
  scroll: { sizes: [1, 0, 0], cd: [6, 10], passive: .5, crit: 0, w: { repeat: 3, copy: 3, burn: 2, freeze: 2, charge: 3, luck: 1 }, el: ['arcane', 'time'] },
  crystal: { sizes: [4, 2, 0], cd: [3, 7], passive: .4, crit: 0, w: { energy: 9, shield: 3, crit: 3, charge: 2, freeze: 1 }, el: ['lightning', 'frost', 'arcane'] },
  relic: { sizes: [4, 3, 1], cd: [5, 10], passive: .6, crit: 0, w: { pow: 4, heal: 3, shield: 3, grow: 2, souls: 2, maxHp: 2 } },
  talisman: { sizes: [1, 0, 0], cd: [5, 9], passive: .75, crit: 0, w: { ward: 2, heal: 3, crit: 3, luck: 2, pow: 3, cleanse: 1 }, el: ['holy'] },
  ring: { sizes: [1, 0, 0], cd: [5, 9], passive: .8, crit: 0, w: { crit: 3, critd: 3, spd: 3, gold: 2, energy: 2, pow: 3 } },
  crown: { sizes: [3, 2, 0], cd: [6, 10], passive: .75, crit: 0, w: { pow: 5, multi: 1, gold: 3, mulp: 1, maxHp: 2 } },
  artifact: { sizes: [3, 3, 1], cd: [4, 9], passive: .5, crit: 0, w: { repeat: 2, copy: 2, mulp: 1.5, convert: 4, multi: 1, energy: 2, grow: 1 }, el: ['void', 'time'] },
  totem: { sizes: [0, 4, 3], cd: [4, 8], passive: .4, crit: 0, w: { pow: 4, haste: 3, heal: 3, summon: 3, burn: 2 }, el: ['nature'] },
  machine: { sizes: [1, 4, 3], cd: [2.5, 6], passive: .3, crit: 0, w: { charge: 6, haste: 4, spd: 3, energy: 3, repeat: 2, dmg: 3, shield: 2 }, el: ['lightning', 'time'] },
  familiar: { sizes: [4, 2, 0], cd: [2.5, 5.5], passive: .2, crit: 10, w: { dmg: 5, summon: 3, heal: 2, poison: 2, gold: 2, grow: 2 }, el: ['nature', 'shadow'] },
  container: { sizes: [3, 3, 1], cd: [5, 9], passive: .5, crit: 0, w: { summon: 5, gold: 3, convert: 4, energy: 2, shield: 2, mutate: .5 } },
  asset: { sizes: [5, 2, 0], cd: [4, 8], passive: .5, crit: 0, w: { gold: 10, steal: 3, convert: 4, grow: 2, dmg: 1 } },
  cursed: { sizes: [3, 3, 1], cd: [3, 7], passive: .35, crit: 5, w: { dmg: 5, drain: 3, destroy: 2, mulp: 2, poison: 3, mutate: 1, silence: 2 }, el: ['blood', 'void', 'shadow'] },
  effigy: { sizes: [2, 4, 1], cd: [4, 8], passive: .35, crit: 0, w: { summon: 10, souls: 4, pow: 1 }, el: ['shadow', 'nature'] },
}
const EW: Record<Element, W> = {
  fire: { burn: 9, dmg: 2, pow: 1 }, frost: { freeze: 6, slow: 4, shield: 3 }, poison: { poison: 10, slow: 1 }, lightning: { charge: 4, energy: 4, crit: 3, spd: 3 },
  shadow: { souls: 5, crit: 3, silence: 3, poison: 2, summon: 2 }, arcane: { energy: 5, repeat: 3, copy: 2, convert: 2, dmg: 1 }, holy: { heal: 5, shield: 5, ward: 2, cleanse: 1 },
  blood: { heal: 3, dmg: 4, maxHp: 1.5, critd: 2, convert: 2 }, nature: { heal: 4, poison: 3, summon: 3, grow: 2 }, time: { haste: 5, charge: 5, slow: 4, repeat: 1 }, void: { destroy: 3, silence: 3, drain: 3, mutate: 1, mulp: 2, convert: 3 },
}
/** Damage-equivalent price of one unit of each effect (per unit, or per second on one item for timed effects). */
export const UNIT: Record<FxKey, number> = {
  dmg: 1, heal: .95, shield: .95, poison: 7.5, burn: 3.6, freeze: 17, slow: 5, silence: 17, haste: 6.5, charge: 8, energy: 2.5, souls: 6.5, gold: 11, steal: 14, pow: .62, spd: .75, crit: 0.5, critd: .22, multi: 75, mulp: 80, repeat: 28, copy: 34, destroy: .9, summon: 3.2, ward: 1.4, luck: .5, drain: 0.4, convert: 0, cleanse: 1.6, grow: 12, mutate: 45, maxHp: 0.45,
}
export const RARITY_MUL = [1, 1.22, 1.5, 1.85, 2.3, 2.85, 2.1]
const RARITY_ABILITIES: [number, number][][] = [[[1, 7], [2, 3]], [[1, 4], [2, 6]], [[2, 8], [3, 2]], [[2, 6], [3, 4]], [[2, 3], [3, 7]], [[3, 7], [4, 3]], [[3, 6], [4, 4]]]
export const PRICE = [2, 3, 5, 7, 10, 14, 9]

/** Trigger table: rate = expected fires per second in an ordinary build; need = the build must supply it. */
interface TSpec { t: Trigger; rate: number; w: number; need?: boolean; el?: Element[]; once?: boolean; fxBan?: FxKey[] }
function triggers(rng: Rng): TSpec[] {
  const e = (a: number, b: number) => a + rng.int(b - a + 1)
  const every = e(3, 7), pct = 10 * e(3, 6), sec = e(2, 8)
  const thr = rng.pick([['gold', 5 * e(2, 5)], ['energy', 5 * e(2, 6)], ['souls', e(3, 7)], ['shield', 50 * e(2, 6)]] as [Res, number][])
  return [
    { t: { on: 'timer', sec }, rate: 1 / sec, w: 5 },
    { t: { on: 'start' }, rate: 1 / 14, w: 6, once: true },
    { t: { on: 'activate', scope: 'adj' }, rate: .4, w: 6, need: true },
    { t: { on: 'activate', scope: 'left' }, rate: .22, w: 3, need: true },
    { t: { on: 'activate', scope: 'right' }, rate: .22, w: 3, need: true },
    { t: { on: 'activate', scope: 'ally', every }, rate: .9 / every, w: 5 },
    { t: { on: 'activate', scope: 'ally', cat: rng.pick(CATS) }, rate: .2, w: 3, need: true },
    { t: { on: 'activate', scope: 'foe', every }, rate: .9 / every, w: 4 },
    { t: { on: 'attack', scope: 'ally' }, rate: .5, w: 4, need: true },
    { t: { on: 'dmgTaken', scope: 'ally' }, rate: 1, w: 3, el: ['blood', 'holy'] },
    { t: { on: 'crit', scope: 'ally' }, rate: .14, w: 3, need: true, el: ['shadow', 'lightning'], fxBan: ['critd'] },
    { t: { on: 'heal', scope: 'ally' }, rate: .25, w: 2.5, need: true, el: ['holy', 'nature', 'blood'], fxBan: ['heal'] },
    { t: { on: 'overheal', scope: 'ally' }, rate: .12, w: 1.5, need: true, el: ['holy', 'nature'], fxBan: ['heal'] },
    { t: { on: 'shieldGain', scope: 'ally' }, rate: .3, w: 3, need: true, el: ['holy', 'frost'], fxBan: ['shield'] },
    { t: { on: 'shieldBreak', scope: 'ally' }, rate: .08, w: 1, need: true, el: ['frost'] },
    { t: { on: 'poisonApply', scope: 'ally' }, rate: .28, w: 2.5, need: true, el: ['poison'], fxBan: ['poison'] },
    { t: { on: 'poisonTick', scope: 'ally' }, rate: .7, w: 2.5, need: true, el: ['poison', 'nature'] },
    { t: { on: 'burnApply', scope: 'ally' }, rate: .28, w: 2, need: true, el: ['fire'], fxBan: ['burn'] },
    { t: { on: 'burnTick', scope: 'ally' }, rate: .7, w: 2, need: true, el: ['fire'] },
    { t: { on: 'freeze', scope: 'ally' }, rate: .15, w: 2, need: true, el: ['frost'], fxBan: ['freeze'] },
    { t: { on: 'destroyed', scope: 'ally' }, rate: .1, w: 2, need: true, el: ['void', 'shadow'] },
    { t: { on: 'goldGain', scope: 'ally' }, rate: .2, w: 2.5, need: true, fxBan: ['gold', 'steal'] },
    { t: { on: 'goldSpend', scope: 'ally' }, rate: .18, w: 2, need: true, fxBan: ['gold', 'steal'] },
    { t: { on: 'energyGain', scope: 'ally' }, rate: .25, w: 3, need: true, el: ['lightning', 'arcane'], fxBan: ['energy'] },
    { t: { on: 'soulGain', scope: 'ally' }, rate: .15, w: 2, need: true, el: ['shadow'], fxBan: ['souls'] },
    { t: { on: 'convert', scope: 'ally' }, rate: .15, w: 1.5, need: true, el: ['void', 'arcane'], fxBan: ['convert'] },
    { t: { on: 'summon', scope: 'ally' }, rate: .15, w: 1.5, need: true, el: ['shadow', 'nature'], fxBan: ['summon'] },
    { t: { on: 'lowHp', at: pct }, rate: 1 / 17, w: 3, once: true, el: ['blood', 'holy'] },
    { t: { on: 'threshold', res: thr[0], at: thr[1] }, rate: 1 / 24, w: 2, once: true, need: true },
  ]
}
/** Scaling sources with the value a typical build reaches. */
interface SSpec { e: Expr; exp: number; w: number; el?: Element[]; cats?: Cat[] }
function scalers(rng: Rng, cat: Cat): SSpec[] {
  const st = (s: StatName, c?: Cat): Expr => c ? { k: 'stat', s, cat: c } : { k: 'stat', s }
  const r = (x: Res, foe?: boolean): Expr => foe ? { k: 'res', r: x, foe } : { k: 'res', r: x }
  const c2 = rng.chance(.4) ? cat : rng.pick(CATS)
  return [
    { e: r('gold'), exp: 9, w: 4, cats: ['asset', 'crown', 'container', 'ring'] },
    { e: r('energy'), exp: 6, w: 3, el: ['arcane', 'lightning'] },
    { e: r('souls'), exp: 2.5, w: 3, el: ['shadow'] },
    { e: r('shield'), exp: 60, w: 2.5, el: ['holy', 'frost'], cats: ['shield'] },
    { e: r('poison', true), exp: 9, w: 2.5, el: ['poison'] },
    { e: r('burn', true), exp: 9, w: 2, el: ['fire'] },
    { e: st('missHp'), exp: 38, w: 3, el: ['blood'] },
    { e: st('time'), exp: 9, w: 3, el: ['time', 'nature'] },
    { e: st('acts'), exp: 3.2, w: 3, cats: ['claw', 'chakram', 'machine'] },
    { e: st('empty'), exp: 1.8, w: 2, el: ['void'] },
    { e: st('cat', c2), exp: c2 === cat ? 1.6 : 1, w: 3 },
    { e: st('adjCat', c2), exp: .6, w: 2 },
    { e: st('items'), exp: 5, w: 1.5 },
    { e: st('destroyed'), exp: .8, w: 1, el: ['void', 'shadow'] },
    { e: st('spent'), exp: 2, w: 1.5, cats: ['asset', 'crown'] },
    { e: st('wins'), exp: 3.5, w: 1.5, cats: ['relic', 'crown', 'familiar'] },
    { e: st('summons'), exp: 1.2, w: 1, cats: ['effigy', 'totem'] },
  ]
}

const nice = (v: number): number => {
  const a = Math.abs(v)
  if (a >= 100) return Math.round(v / 5) * 5
  if (a >= 10) return Math.round(v)
  if (a >= 2) return Math.round(v * 2) / 2
  if (a >= .2) return Math.round(v * 20) / 20
  return Math.round(v * 200) / 200
}
const mySel = (rng: Rng, cat: Cat, wide: boolean): [Sel, number] => rng.weighted<[Sel, number]>([
  [[{ s: 'adj' }, 1.7], 6], [[{ s: 'left' }, .9], 3], [[{ s: 'right' }, .9], 3], [[{ s: 'fastest' }, 1.15], 1.5], [[{ s: 'slowest' }, 1], 1.5], [[{ s: 'random' }, .85], 1],
  [[{ s: 'self' }, 1], wide ? 3 : 0], [[{ s: 'all' }, 4], wide ? 1.5 : .6], [[{ s: 'cat', cat: rng.chance(.5) ? cat : rng.pick(CATS) }, 1.5], 2], [[{ s: 'small' }, 2.4], wide ? 1 : 0], [[{ s: 'common' }, 2], wide ? .6 : 0], [[{ s: 'nearest', cat: rng.pick(CATS) }, .7], .8], [[{ s: 'farthest', cat }, .6], .4],
])
const foeSel = (rng: Rng): [Sel, number] => rng.weighted<[Sel, number]>([[[{ s: 'foeRandom' }, 1], 5], [[{ s: 'foeFastest' }, 1.15], 2], [[{ s: 'foeSlowest' }, 1.05], 2], [[{ s: 'foeFirst' }, .95], 1.5], [[{ s: 'foeLast' }, .95], 1.5], [[{ s: 'foeAll' }, 4], .5]])

export interface GenOpts { rarity: number; cat?: Cat; element?: Element; elements?: Partial<Record<Element, number>>; cats?: Partial<Record<Cat, number>>; budget?: number; price?: number }
interface Ctx { rng: Rng; cat: Cat; el: Element; w: [FxKey, number][]; cd: number; used: Set<FxKey> }

/** Builds one effect worth `value` damage-equivalents per fire. Returns null when the value is too small to express. */
function makeFx(c: Ctx, key: FxKey, value: number, scaleP: number): Effect | null {
  const { rng, cat } = c
  let units = value / (UNIT[key] || 1)
  const amt = (u: number, min: number, whole = false): Expr | null => {
    if (whole && u < min) return null
    if (rng.chance(scaleP)) {
      const s = rng.weighted(scalers(rng, cat).map(x => [x, x.w * (x.el?.includes(c.el) ? 3 : 1) * (x.cats?.includes(cat) ? 3 : 1)] as const))
      const part = rng.pick([1, .7, .5]), k = nice(u * part * 1.22 / s.exp)
      if (k > 0) { const e = mul(n(k), s.e); return part === 1 ? e : add(n(whole ? Math.max(1, Math.round(u * (1 - part))) : nice(u * (1 - part))), e) }
    }
    const v = whole ? Math.round(u) : nice(u)
    return v < min ? null : n(v)
  }
  switch (key) {
    case 'dmg': case 'heal': case 'shield': case 'poison': case 'burn': case 'cleanse': { const a = amt(units, 1, true); return a && { op: key, amt: a } }
    case 'energy': case 'souls': case 'gold': { const a = amt(units, 1, true); return a && { op: 'gain', res: key, amt: a } }
    case 'maxHp': { const a = amt(units, 2, true); return a && { op: 'gain', res: 'maxHp', amt: a } }
    case 'steal': { const v = Math.min(5, Math.round(units)); return v < 1 ? null : { op: 'steal', res: 'gold', amt: n(v) } }
    case 'freeze': case 'slow': case 'silence': { const [s, k] = foeSel(rng); units /= k; const v = nice(Math.min(units, 5)); return v < .3 ? null : { op: key, sel: s, amt: n(v) } }
    case 'haste': case 'charge': { const [s, k] = mySel(rng, cat, false); units /= k; const v = nice(Math.min(units, 6)); return v < .2 ? null : { op: key, sel: s, amt: n(v) } }
    case 'pow': case 'spd': case 'crit': case 'critd': { const [s, k] = mySel(rng, cat, true); const a = amt(units / k, 1); return a && { op: 'buff', sel: s, stat: key as Buff, amt: a } }
    case 'multi': { const [s, k] = rng.chance(.5) ? [{ s: 'adj' } as Sel, 1.7] : [{ s: rng.pick(['left', 'right', 'slowest'] as const) } as Sel, 1]; return units / k < .6 ? null : { op: 'buff', sel: s, stat: 'multi', amt: n(Math.min(2, Math.max(1, Math.round(units / k)))) } }
    case 'mulp': { const [s, k] = mySel(rng, cat, true); const v = nice(units / k); return v < .05 ? null : { op: 'buff', sel: s, stat: 'mul', amt: n(Math.min(v, 1.5)) } }
    case 'drain': { const s: Sel = { s: rng.pick(['left', 'right', 'adj', 'random'] as const) }; const a = amt(units, 2); return a && { op: 'drain', sel: s, amt: a } }
    case 'repeat': case 'copy': { if (units < .5) return null; const s: Sel = { s: rng.pick(key === 'repeat' ? ['left', 'right', 'slowest', 'fastest', 'random', 'adj'] as const : ['left', 'right', 'slowest', 'adj'] as const) }; return { op: key, sel: s } }
    case 'destroy': return { op: 'destroy', sel: { s: rng.pick(['left', 'right'] as const) }, amt: n(Math.max(20, nice(units))) }
    case 'summon': { const secs = 4 + rng.int(7), v = Math.round(value / (secs / 2) / .68); return v < 2 ? null : { op: 'summon', amt: n(v), secs, cat: rng.weighted([['familiar', 3], ['effigy', 3], ['sword', 1], ['claw', 2], [cat, 2]] as const) } }
    case 'ward': { const secs = 3 + rng.int(6), v = nice(value / (secs * .22)); return v < 5 ? null : { op: 'ward', amt: n(Math.min(60, v)), secs } }
    case 'luck': { const v = nice(units); return v < 3 ? null : { op: 'luck', amt: n(v) } }
    case 'grow': { const stat = rng.weighted([['pow', 6], ['spd', 2], ['crit', 2]] as const); const v = nice(Math.min(40, units)); return v < .25 ? null : { op: 'grow', stat, amt: n(v) } }
    case 'convert': {
      const [from, to, fv, tv] = rng.weighted<[Res, Res, number, number]>([
        [['gold', 'shield', 8, .95], 3], [['gold', 'hp', 8, .95], 2], [['gold', 'energy', 8, 3.2], 1.5], [['gold', 'poison', 8, 7], 2], [['energy', 'shield', 3.2, .95], 3], [['energy', 'burn', 3.2, 3.6], 3], [['energy', 'poison', 3.2, 7], 1.5], [['energy', 'gold', 3.2, 15], 1.5], [['souls', 'poison', 8, 7], 2], [['souls', 'energy', 8, 3.2], 2], [['souls', 'hp', 8, .95], 2], [['souls', 'gold', 8, 15], 1], [['shield', 'burn', .9, 3.6], 1.5], [['shield', 'hp', .9, .95], 1.5], [['hp', 'energy', .9, 3.2], 2], [['hp', 'shield', .8, .95], 1.5],
      ])
      const cap = Math.min({ gold: 5, souls: 6, energy: 20, shield: 150, hp: 60 }[from as 'gold'], nice(Math.max(1, value / (fv * .8))))
      return { op: 'convert', from, to, amt: n(from === 'gold' || from === 'souls' ? Math.max(1, Math.round(cap)) : cap), rate: nice(fv * 2.3 / tv) }
    }
    case 'mutate': return { op: 'mutate', sel: { s: rng.pick(['left', 'right'] as const) } }
  }
}
/** Effects that only make sense from a slow or one-off trigger. */
const RARE_ONLY: FxKey[] = ['destroy', 'multi', 'mulp', 'luck', 'ward', 'mutate']
const ONCE_BAN: FxKey[] = ['convert', 'cleanse', 'grow', 'silence', 'slow', 'freeze']

function pickKey(c: Ctx, once: boolean, ban: FxKey[] = []): FxKey {
  return c.rng.weighted(c.w.filter(([k]) => !ban.includes(k) && (once ? !ONCE_BAN.includes(k) : !RARE_ONLY.includes(k)) && k !== 'grow').map(([k, w]) => [k, c.used.has(k) ? w * .3 : w] as const))
}
function build(c: Ctx, base: Omit<Ability, 'do'>, rate: number, share: number, once: boolean, ban: FxKey[], scaleP: number, repeatable = true): Ability | null {
  const { rng } = c
  const a: Ability = { ...base, do: [] }
  let value = share / rate
  if (!once && rng.chance(.13)) { a.p = 5 * (3 + rng.int(13)); value *= 100 / a.p * 1.08 }
  if (!once && rng.chance(c.el === 'arcane' || c.el === 'lightning' ? .28 : .1)) { const r = rng.weighted([['energy', 5], ['hp', c.el === 'blood' ? 5 : 1.5], ['gold', c.cat === 'asset' ? 4 : 1], ['souls', c.el === 'shadow' ? 4 : .5]] as const); const price = { energy: 3, hp: .75, gold: 7, souls: 7 }[r]; const k = Math.max(1, Math.round(value * rng.range(.25, .6) / price)); a.cost = { res: r, amt: Math.min(k, { energy: Math.max(2, Math.min(24, Math.round(1.5 / rate))), hp: 40, gold: 3, souls: 4 }[r]) }; value += a.cost.amt * price * 1.5 }
  const two = rng.chance(.2)
  for (let i = 0; i < (two ? 2 : 1); i++) {
    const v = two ? value * .53 : value
    let fx: Effect | null = null
    for (let t = 0; t < 8 && !fx; t++) {
      const key = pickKey(c, once, ban)
      fx = makeFx(c, key, v, scaleP)
      if (!fx && repeatable && !once && !two) {
        // Too weak per fire: ask for more triggers per fire instead.
        const m = 2 + rng.int(4)
        if ((base.on.every ?? 1) === 1 && base.on.on !== 'timer') { fx = makeFx(c, key, v * m, scaleP); if (fx) a.on = { ...a.on, every: m } }
      }
      if (fx && a.do.some(q => q.op === fx!.op)) fx = null
      if (fx) c.used.add(key)
    }
    if (fx) a.do.push(fx)
  }
  return a.do.length ? a : null
}

export const WEAPONS: Cat[] = ['sword', 'dagger', 'bow', 'hammer', 'spear', 'scythe', 'chakram', 'claw']

export function generateItem(seed: number, o: GenOpts): ItemDef {
  for (let k = 0; k < 40; k++) {
    const d = tryGenerate(stream('item', seed, k), o)
    if (d && !checkItem(d)) return d
  }
  throw new Error('generator failed for seed ' + seed)
}
function tryGenerate(rng: Rng, o: GenOpts): ItemDef | null {
  const rarity = o.rarity
  const cat = o.cat ?? rng.weighted(CATS.map(c => [c, (WEAPONS.includes(c) ? 1.35 : 1) * (o.cats?.[c] ?? 1)] as const))
  const spec = C[cat]
  const element = o.element ?? rng.weighted(ELEMENTS.map(e => [e, (spec.el?.includes(e) ? 3 : 1) * (o.elements?.[e] ?? 1)] as const))
  const size = rng.weighted([[1, spec.sizes[0]], [2, spec.sizes[1]], [3, spec.sizes[2]]] as const) as 1 | 2 | 3
  let budget = 6.4 * [0, 1, 1.95, 2.95][size] * RARITY_MUL[rarity] * (o.budget ?? 1)
  budget *= rarity === 6 ? rng.range(.7, 1.9) : rng.range(.82, 1.2)
  const curse = cat === 'cursed' || rng.chance(rarity === 6 ? .35 : .06)
  const w: Partial<Record<FxKey, number>> = {}
  for (const src of [spec.w, EW[element]]) for (const k in src) w[k as FxKey] = (w[k as FxKey] ?? 0) + src[k as FxKey]!
  if (rarity === 6) for (const k of ['copy', 'repeat', 'mulp', 'convert', 'destroy', 'multi', 'drain'] as FxKey[]) w[k] = (w[k] ?? 0) + 2.5
  const active = !rng.chance(spec.passive)
  const cd = active ? Math.round(rng.range(spec.cd[0], spec.cd[1]) * 2) / 2 : 0
  const c: Ctx = { rng, cat, el: element, w: Object.entries(w) as [FxKey, number][], cd, used: new Set() }
  const abilities: Ability[] = []
  const nAb = rng.weighted(RARITY_ABILITIES[rarity].map(([a, b]) => [a, b] as const))
  const scaleP = .22 + rarity * .05

  if (curse) {
    budget *= 1.5
    const k = rng.int(6)
    const per = Math.round(budget * .28 * 12)
    abilities.push([
      { on: { on: 'start' }, do: [{ op: 'selfPoison', amt: n(Math.max(1, Math.round(budget * .2 / 2))) }] },
      { on: { on: 'timer', sec: 4 }, do: [{ op: 'selfDmg', amt: n(Math.max(2, Math.round(budget * .25 * 4))) }] },
      { on: { on: 'start' }, do: [{ op: 'selfDmg', amt: n(per) }] },
      { on: { on: 'start' }, do: [{ op: 'silence', sel: { s: rng.pick(['left', 'right', 'adj'] as const) }, amt: n(3 + rng.int(4)) }] },
      { on: { on: 'timer', sec: 5 }, do: [{ op: 'slow', sel: { s: 'adj' }, amt: n(2) }] },
      { on: { on: 'start' }, do: [{ op: 'buff', sel: { s: 'others' }, stat: 'pow', amt: n(-10 - rng.int(9)) }] },
    ][k] as Ability)
  }
  const shares = nAb === 1 ? [1] : nAb === 2 ? [.62, .43] : nAb === 3 ? [.46, .34, .28] : [.36, .28, .24, .2]
  for (let i = 0; i < nAb; i++) {
    const share = budget * shares[i]
    let a: Ability | null = null
    for (let t = 0; t < 10 && !a; t++) {
      if (active && (i === 0 || rng.chance(.25))) a = build(c, { on: { on: 'activate', scope: 'self' } }, 1 / cd, share, false, i === 0 ? ['pow'] : [], scaleP, i > 0)
      else if (rng.chance(cat === 'asset' ? .3 : ['relic', 'familiar', 'crown'].includes(cat) ? .14 : .05) && i > 0) {
        // Market abilities: economy and permanent growth.
        const on = rng.pick(['round', 'sell', 'buy', 'reroll', 'upgrade', 'end'] as const), rate = { round: 1, sell: 1, buy: 2, reroll: 1, upgrade: .7, end: 1 }[on]
        const g = rng.chance(cat === 'asset' ? .65 : .3) && on !== 'end' && on !== 'reroll'
        const gv = share / 9 / rate
        a = g ? gv < .6 && on === 'buy' ? null : { on: { on, ...(on === 'buy' ? { every: 2 } : {}) }, do: [{ op: 'gain', res: 'gold', amt: n(Math.max(1, Math.min(4, Math.round(gv * (on === 'buy' ? 2 : 1))))) }] }
          : { on: { on }, do: [{ op: 'grow', stat: 'pow', amt: n(nice(share / 1.6 / rate)) }] }
      } else {
        const tr = rng.weighted(triggers(rng).map(x => [x, x.w * (x.el?.includes(element) ? 3 : 1)] as const))
        const base: Omit<Ability, 'do'> = { on: tr.t }
        let sh = share * (tr.need ? 1.3 : 1.05)
        if (!tr.once && rng.chance(.12)) {
          // Conditional: stronger but gated.
          const g = rng.weighted<[Ability['if'], number]>([
            [[{ a: { k: 'stat', s: 'missHp' }, op: '>=', b: n(50) }, 1.7], 2], [[{ a: { k: 'stat', s: 'empty' }, op: '>=', b: n(2 + rng.int(2)) }, 1.4], 2], [[{ a: { k: 'res', r: 'gold' }, op: '>=', b: n(5 * (2 + rng.int(3))) }, 1.4], 2],
            [[{ a: { k: 'stat', s: 'time' }, op: '>=', b: n(5 + rng.int(6)) }, 1.6], 2], [[{ a: { k: 'stat', s: 'cat', cat: rng.pick(CATS) }, op: '>=', b: n(1) }, 1.35], 2], [[{ a: { k: 'res', r: 'shield' }, op: '>=', b: n(50) }, 1.4], 1], [[{ a: { k: 'res', r: 'poison', foe: true }, op: '>=', b: n(5 + rng.int(6)) }, 1.4], 1.5], [[{ a: { k: 'stat', s: 'items' }, op: '<', b: n(4 + rng.int(2)) }, 1.35], 1.5],
          ])
          base.if = g[0]; sh *= g[1]
        }
        a = build(c, base, tr.rate, sh, !!tr.once, tr.fxBan ?? [], scaleP, true)
      }
      if (a && abilities.some(q => JSON.stringify(q.on) === JSON.stringify(a!.on) && q.do[0].op === a!.do[0].op)) a = null
    }
    if (a) abilities.push(a)
  }
  if (!abilities.length || (curse && abilities.length < 2)) return null
  const attacks = abilities.some(a => a.do.some(f => f.op === 'dmg'))
  const crit = attacks && spec.crit ? Math.max(0, spec.crit + 5 * (rng.int(5) - 2)) : 0
  const path = rng.weighted<UpgradePath>([['might', 5], ['haste', active || abilities.some(a => a.on.on === 'timer') ? 4 : 0], ['precision', attacks ? 3 : 0], ['echo', active && cd >= 4 ? 1.5 : 0]])
  const cost = Math.max(1, o.price ?? Math.round(PRICE[rarity] * [0, 1, 1.75, 2.5][size]))
  const core = { cat, size, rarity, element, cd, crit, abilities, path, cost, ...(curse ? { curse: true } : {}) }
  const art = Math.floor(rng.next() * 4294967295)
  return { id: itemId(core), ...core, name: nameFor(rng, core), flavor: flavorFor(rng, core), art }
}

export function withId(d: ItemDef): ItemDef { return { ...d, id: itemId(d) } }

/** Cheap test used by legality checks; anything passing it fuses into a valid item. */
export const canFuse = (a: ItemDef, b: ItemDef) => a !== b && a.abilities.length < 4 && b.abilities.some(x => !a.abilities.includes(x))
/** Fusion keeps the first item's body and adds the second item's strongest remaining ability on its own clock. */
export function fuseDefs(a: ItemDef, b: ItemDef): ItemDef | null {
  const abs = a.abilities.map(x => x)
  for (const x of b.abilities) {
    if (abs.length >= 4) break
    const y: Ability = x.on.on === 'activate' && x.on.scope === 'self' ? { ...x, on: { on: 'timer', sec: Math.max(.5, Math.min(60, Math.round(b.cd * (x.on.every ?? 1) * 10) / 10)) } } : x
    if (!abs.some(q => JSON.stringify(q) === JSON.stringify(y))) abs.push(y)
  }
  if (abs.length === a.abilities.length) return null
  const strip = (s: string) => s.split(' of ')[0].split(' ').slice(-1)[0]
  const d = withId({ ...a, size: Math.max(a.size, b.size) as 1 | 2 | 3, rarity: Math.max(a.rarity === 6 ? 5 : a.rarity, b.rarity === 6 ? 5 : b.rarity), abilities: abs, cost: a.cost + b.cost, curse: a.curse || b.curse || undefined, name: `${strip(b.name)}-bound ${a.name.replace(/^\S+-bound /, '')}`.slice(0, 60), flavor: `Once two things: ${a.name} and ${b.name}.`.slice(0, 160), from: [a.id, b.id] })
  return checkItem(d) ? null : d
}
/** Mutation re-rolls one ability with a slightly larger budget, or shifts element or tempo. */
export function mutateDef(d: ItemDef, seed: number): ItemDef {
  const rng = stream('mutate', seed, d.id)
  for (let k = 0; k < 12; k++) {
    let m: ItemDef = { ...d, abilities: [...d.abilities] }
    const donor = generateItem(hash2(rng), { rarity: Math.min(5, d.rarity + (rng.chance(.4) ? 1 : 0)), cat: d.cat, budget: 1.1 })
    const pickA = donor.abilities.filter(a => (a.on.on !== 'activate' || a.on.scope !== 'self') )
    const kind = rng.int(3)
    if (kind === 0 && pickA.length) { const i = d.cd ? 1 + rng.int(Math.max(1, d.abilities.length - 1)) : rng.int(d.abilities.length); m.abilities[Math.min(i, d.abilities.length)] = rng.pick(pickA) }
    else if (kind === 1 && d.cd) m.cd = Math.max(1, Math.round(d.cd * rng.range(.6, 1.15) * 2) / 2)
    else if (pickA.length && d.abilities.length < 4) m.abilities.push(pickA[0])
    m = withId({ ...m, name: rename(rng, d.name), flavor: 'It has been something else before. It remembers.', from: [d.id], art: (d.art ^ 0x5a5a5a) >>> 0 })
    if (!checkItem(m) && m.id !== d.id) return m
  }
  return d
}
const hash2 = (r: Rng) => Math.floor(r.next() * 4294967295)
const PRE = ['Warped', 'Molten', 'Whispering', 'Twinned', 'Hollow', 'Unquiet', 'Blooming', 'Fractured']
const rename = (r: Rng, s: string) => { const w = s.split(' '); if (PRE.includes(w[0])) w.shift(); return r.pick(PRE) + ' ' + w.join(' ') }
export const catLabel = (c: Cat) => CAT_NAME[c]
