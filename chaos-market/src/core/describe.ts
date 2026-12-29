import { Ability, CAT_NAME, Cat, Cond, Effect, Expr, ItemDef, ItemInst, LEVEL_MUL, LEVEL_UTIL, Res, Sel, Trigger } from './types'

/** Renders rules text from the executable definition. Nothing here is authored per item. */
export function fmt(v: number): string {
  const a = Math.abs(v)
  if (a >= 1e15) return v.toExponential(1)
  for (const [m, s] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e4, 'k']] as const) if (a >= m) {
    const q = v / (m === 1e4 ? 1e3 : m)
    return (Math.abs(q) >= 100 ? Math.round(q) : Math.round(q * 10) / 10) + s
  }
  return a >= 20 || Number.isInteger(v) ? String(Math.round(v)) : a >= 1 ? String(Math.round(v * 10) / 10) : String(Math.round(v * 100) / 100)
}
const RES_NAME: Record<Res, string> = { hp: 'health', maxHp: 'max health', shield: 'shield', poison: 'poison', burn: 'burn', energy: 'energy', souls: 'souls', gold: 'gold' }
export const resName = (r: Res) => RES_NAME[r]
const plural = (c: Cat) => c === 'cursed' ? 'cursed objects' : c === 'effigy' ? 'effigies' : CAT_NAME[c].toLowerCase() + 's'
const an = (s: string) => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s

function noun(e: Expr): string {
  switch (e.k) {
    case 'ev': return 'that amount'
    case 'res': return `${e.foe ? "the enemy's" : 'your'} ${RES_NAME[e.r]}`
    case 'stat': return {
      missHp: '1% health missing', time: 'second of combat', acts: "activation of this item", empty: 'empty slot', cat: e.cat ? CAT_NAME[e.cat].toLowerCase() + ' you own' : '', adjCat: e.cat ? 'adjacent ' + CAT_NAME[e.cat].toLowerCase() : '',
      items: 'item you own', destroyed: 'item of yours destroyed', spent: 'gold spent this combat', dealt: "damage this item has dealt", wins: 'win this run', summons: 'active summon', mem: 'stored charge', level: 'level',
    }[e.s]
    default: return expr(e)
  }
}
export function expr(e: Expr): string {
  switch (e.k) {
    case 'n': return fmt(e.v)
    case 'ev': return 'that amount'
    case 'res': return noun(e)
    case 'stat': return `1 per ${noun(e)}`
    case 'floor': return `${expr(e.a)} (rounded down)`
    case 'mul': {
      const [c, x] = e.a.k === 'n' ? [e.a.v, e.b] : e.b.k === 'n' ? [e.b.v, e.a] : [NaN, e.a]
      if (Number.isNaN(c)) return `${expr(e.a)} × ${expr(e.b)}`
      if (x.k === 'res' && ['gold', 'energy', 'souls'].includes(x.r)) return `${fmt(c)} per ${x.r === 'souls' ? 'soul' : x.r}${x.foe ? ' the enemy has' : ''}`
      if (x.k === 'res' && c >= 3) return `${fmt(c)}× ${noun(x)}`
      if (x.k === 'ev' || x.k === 'res') return `${fmt(c * 100)}% of ${noun(x)}`
      if (x.k === 'stat') return x.s === 'dealt' ? `${fmt(c * 100)}% of the ${noun(x)}` : `${fmt(c)} per ${noun(x)}`
      return `${fmt(c)} × (${expr(x)})`
    }
    case 'add': return `${expr(e.a)} + ${expr(e.b)}`
    case 'min': return e.b.k === 'n' ? `${expr(e.a)} (up to ${expr(e.b)})` : `the lower of ${expr(e.a)} and ${expr(e.b)}`
    case 'max': return `the higher of ${expr(e.a)} and ${expr(e.b)}`
  }
}
export function sel(s: Sel): string {
  const c = s.cat ? CAT_NAME[s.cat].toLowerCase() : ''
  return { self: 'this item', left: 'the item to the left', right: 'the item to the right', adj: 'adjacent items', all: 'all your items', others: 'all your other items', cat: `your ${s.cat ? plural(s.cat) : ''}`, small: 'your small items', common: 'your common items', fastest: 'your fastest item', slowest: 'your slowest item', random: 'a random other item of yours', nearest: `the nearest ${c}`, farthest: `the farthest ${c}`, source: 'the item that caused it', foeRandom: 'a random enemy item', foeFastest: "the enemy's fastest item", foeSlowest: "the enemy's slowest item", foeFirst: "the enemy's leftmost item", foeLast: "the enemy's rightmost item", foeAll: 'all enemy items' }[s.s]
}
const ord = (k: number) => k + (k % 100 > 10 && k % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] ?? 'th')

export function trigger(t: Trigger): string {
  const e = t.every && t.every > 1 ? t.every : 0
  const who = { self: 'this item', adj: 'an adjacent item', left: 'the item to the left', right: 'the item to the right', ally: 'one of your items', other: 'another item of yours', foe: 'an enemy item' }[t.scope ?? 'ally']
  const subj = t.cat ? (t.scope === 'adj' ? 'an adjacent ' : t.scope === 'foe' ? 'an enemy ' : 'your ') + CAT_NAME[t.cat].toLowerCase() : who
  const w = (one: string) => e ? `Every ${ord(e)} time ${one}` : `When ${one}`
  const foe = t.scope === 'foe', you = foe ? 'the enemy' : 'you', s = foe ? 's' : ''
  const by = t.scope && t.scope !== 'ally' && t.scope !== 'foe' ? ` with ${who}` : ''
  switch (t.on) {
    case 'start': return 'At combat start'
    case 'end': return 'After each combat'
    case 'activate': return t.scope === 'self' ? (e ? `Every ${ord(e)} activation` : 'On activation') : w(`${subj} activates`)
    case 'attack': return w(`${subj} attacks`)
    case 'dmgDealt': return w(`${foe ? 'the enemy deals' : t.scope && t.scope !== 'ally' ? who + ' deals' : 'you deal'} damage`)
    case 'dmgTaken': return w(`${foe ? 'the enemy takes' : 'you take'} damage`)
    case 'crit': return w(`${subj} lands a critical hit`)
    case 'heal': return w(`${you} heal${s}${by}`)
    case 'overheal': return w(`${you} overheal${s}`)
    case 'shieldGain': return w(`${you} gain${s} shield${by}`)
    case 'shieldBreak': return w(`${foe ? "the enemy's" : 'your'} shield breaks`)
    case 'poisonApply': return w(`${foe ? 'the enemy poisons you' : 'you apply poison' + by}`)
    case 'poisonTick': return w(foe ? 'poison hurts you' : 'your poison hurts the enemy')
    case 'burnApply': return w(`${foe ? 'the enemy burns you' : 'you apply burn' + by}`)
    case 'burnTick': return w(foe ? 'burn hurts you' : 'your burn hurts the enemy')
    case 'freeze': return w(foe ? 'one of your items is frozen' : 'you freeze an enemy item')
    case 'destroyed': return w(`${foe ? 'an enemy item' : subj === 'one of your items' ? 'one of your items or summons' : subj} is destroyed or expires`)
    case 'goldGain': return w(`${you} gain${s} gold in combat`)
    case 'goldSpend': return w(`${you} spend${s} gold in combat`)
    case 'energyGain': return w(`${you} gain${s} energy${by}`)
    case 'soulGain': return w(`${you} gain${s} souls`)
    case 'convert': return w(`${you} convert${s} a resource`)
    case 'summon': return w(`${you} summon${s} something`)
    case 'timer': return `Every ${fmt(t.sec ?? 1)}s`
    case 'lowHp': return `The first time you fall below ${t.at}% health`
    case 'threshold': return `The first time you reach ${fmt(t.at ?? 0)} ${RES_NAME[t.res ?? 'gold']}`
    case 'buy': return w('you buy an item')
    case 'sell': return w('you sell an item')
    case 'upgrade': return w('you upgrade an item')
    case 'reroll': return w('you reroll the shop')
    case 'round': return 'At the start of each round'
  }
}
function cond(c: Cond): string {
  const v = c.b.k === 'n' ? fmt(c.b.v) : expr(c.b), ge = c.op === '>='
  if (c.a.k === 'res') return `${c.a.foe ? 'the enemy has' : 'you have'} ${ge ? 'at least' : 'less than'} ${v} ${RES_NAME[c.a.r]}`
  if (c.a.k === 'stat') switch (c.a.s) {
    case 'missHp': return ge ? `you are missing at least ${v}% health` : `you are missing less than ${v}% health`
    case 'time': return ge ? `combat has lasted ${v}s` : `combat is under ${v}s old`
    case 'empty': return ge ? `you have ${v}+ empty slots` : `you have fewer than ${v} empty slots`
    case 'cat': return ge ? `you own ${v}+ ${plural(c.a.cat!)}` : `you own fewer than ${v} ${plural(c.a.cat!)}`
    case 'adjCat': return ge ? `${an(CAT_NAME[c.a.cat!].toLowerCase())} is adjacent` : `no ${CAT_NAME[c.a.cat!].toLowerCase()} is adjacent`
    case 'items': return ge ? `you own ${v}+ items` : `you own fewer than ${v} items`
  }
  return `${expr(c.a)} is ${ge ? 'at least' : 'below'} ${v}`
}
const secs = (e: Expr) => e.k === 'n' ? `${fmt(e.v)}s` : `${expr(e)} seconds`
export function effect(f: Effect): string {
  switch (f.op) {
    case 'dmg': return `deal ${expr(f.amt)} damage`
    case 'selfDmg': return `lose ${expr(f.amt)} health`
    case 'heal': return `heal ${expr(f.amt)}`
    case 'shield': return `gain ${expr(f.amt)} shield`
    case 'poison': return `apply ${expr(f.amt)} poison`
    case 'burn': return `apply ${expr(f.amt)} burn`
    case 'selfPoison': return `poison yourself for ${expr(f.amt)}`
    case 'selfBurn': return `burn yourself for ${expr(f.amt)}`
    case 'cleanse': return `remove ${expr(f.amt)} poison and burn from yourself`
    case 'freeze': return `freeze ${sel(f.sel)} for ${secs(f.amt)}`
    case 'slow': return `slow ${sel(f.sel)} for ${secs(f.amt)}`
    case 'haste': return `haste ${sel(f.sel)} for ${secs(f.amt)}`
    case 'silence': return `disable ${sel(f.sel)} for ${secs(f.amt)}`
    case 'charge': return `charge ${sel(f.sel)} by ${secs(f.amt)}`
    case 'gain': return `gain ${expr(f.amt)} ${RES_NAME[f.res]}`
    case 'spend': return `spend up to ${expr(f.amt)} ${RES_NAME[f.res]}`
    case 'steal': return `steal ${expr(f.amt)} ${RES_NAME[f.res]}`
    case 'convert': return `convert up to ${expr(f.amt)} ${RES_NAME[f.from]} into ${RES_NAME[f.to]} at ${fmt(f.rate)} each`
    case 'buff': {
      const w = sel(f.sel), k = f.amt.k === 'n' ? f.amt.v : NaN, one = !['all', 'others', 'adj', 'cat', 'small', 'common', 'foeAll'].includes(f.sel.s)
      if (f.stat === 'multi') return `${w} trigger${one ? 's' : ''} ${expr(f.amt)} extra time${k === 1 ? '' : 's'} per activation this combat`
      if (f.stat === 'mul') return `multiply the power of ${w} by ${Number.isNaN(k) ? '1 + ' + expr(f.amt) : fmt(1 + k)} this combat`
      const nm = { pow: 'power', spd: 'speed', crit: 'critical chance', critd: 'critical damage' }[f.stat]
      return Number.isNaN(k) ? `${w} gain${one ? 's' : ''} % ${nm} equal to ${expr(f.amt)} this combat` : k < 0 ? `${w} lose${one ? 's' : ''} ${fmt(-k)}% ${nm} this combat` : `${w} gain${one ? 's' : ''} ${fmt(k)}% ${nm} this combat`
    }
    case 'drain': return `take ${f.amt.k === 'n' ? fmt(f.amt.v) + '% power' : '% power equal to ' + expr(f.amt)} from ${sel(f.sel)}`
    case 'grow': return `this item permanently gains +${expr(f.amt)}% ${{ pow: 'power', spd: 'speed', crit: 'critical chance' }[f.stat]}`
    case 'mem': return `store ${expr(f.amt)} charge on this item`
    case 'repeat': return `activate ${sel(f.sel)} again`
    case 'copy': return `copy the activation effects of ${sel(f.sel)}`
    case 'destroy': return `destroy ${sel(f.sel)} for this combat and gain +${expr(f.amt)}% power plus its power bonuses`
    case 'summon': return `summon ${an(f.cat === 'effigy' ? 'spirit effigy' : 'spirit ' + CAT_NAME[f.cat].toLowerCase())} for ${fmt(f.secs)}s that deals ${expr(f.amt)} damage every 2s`
    case 'ward': return `reflect ${expr(f.amt)}% of damage taken for ${fmt(f.secs)}s`
    case 'luck': return `gain ${expr(f.amt)}% luck this combat`
    case 'mutate': return `${sel(f.sel)} mutates after this combat`
  }
}
export function ability(a: Ability): string {
  let s = trigger(a.on)
  if (a.if) s += `, if ${cond(a.if)}`
  if (a.cost) s += `, for ${a.cost.amt} ${a.cost.amt === 1 && a.cost.res === 'souls' ? 'soul' : RES_NAME[a.cost.res]}`
  if (a.p !== undefined && a.p < 100) s += `, ${a.p}% chance`
  s += ': '
  s += a.do.map(effect).join(', then ')
  if (a.limit) s += a.limit === 1 ? ' (once per combat)' : ` (${a.limit} times per combat)`
  return s + '.'
}
export const describe = (d: ItemDef): string[] => d.abilities.map(ability)

/** Multiplies the magnitude of an additive expression by m. */
export function scaleExpr(e: Expr, m: number): Expr {
  switch (e.k) {
    case 'n': return { k: 'n', v: e.v * m }
    case 'add': case 'min': case 'max': return { ...e, a: scaleExpr(e.a, m), b: scaleExpr(e.b, m) }
    case 'mul': return e.a.k === 'n' ? { ...e, a: scaleExpr(e.a, m) } : e.b.k === 'n' ? { ...e, b: scaleExpr(e.b, m) } : { k: 'mul', a: { k: 'n', v: m }, b: e }
    case 'floor': return { k: 'floor', a: scaleExpr(e.a, m) }
    default: return { k: 'mul', a: { k: 'n', v: m }, b: e }
  }
}
export const POWER_OPS = ['dmg', 'heal', 'shield', 'poison', 'burn', 'summon', 'cleanse']
export const UTIL_OPS = ['freeze', 'slow', 'haste', 'silence', 'charge', 'gain', 'steal', 'buff', 'luck', 'ward', 'mem', 'drain', 'destroy']
/** The definition as it currently performs: level and permanent growth applied to every number. */
export function effective(i: ItemInst): ItemDef {
  const p = LEVEL_MUL[i.level] * (1 + i.pow / 100), u = LEVEL_UTIL[i.level]
  return { ...i.def, abilities: i.def.abilities.map(a => ({ ...a, do: a.do.map(f => 'amt' in f && POWER_OPS.includes(f.op) ? { ...f, amt: scaleExpr(f.amt, p) } : 'amt' in f && UTIL_OPS.includes(f.op) && !(f.op === 'buff' && f.stat === 'multi') ? { ...f, amt: scaleExpr(f.amt, u) } : f) as Effect[] })) }
}
