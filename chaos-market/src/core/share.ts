import { Placed, SideInput } from './types'
import { checkAbility, checkItem } from './validate'
import { legalLayout } from './run'

/** Rebuilds an imported board field by field. Unknown keys are dropped, and anything invalid is refused. */
const num = (v: unknown, lo: number, hi: number, d: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d
export function sanitizeSide(o: any): SideInput {
  if (!o || !Array.isArray(o.items) || o.items.length > 14) throw new Error('The board is malformed')
  const items: Placed[] = o.items.map((i: any, k: number) => {
    const d = i?.def, err = checkItem(d)
    if (err) throw new Error('An item is invalid: ' + err)
    const def = { id: String(d.id).slice(0, 40), name: String(d.name).slice(0, 80), cat: d.cat, size: d.size, rarity: d.rarity, element: d.element, cd: d.cd, crit: d.crit, abilities: d.abilities, path: d.path, curse: !!d.curse || undefined, flavor: String(d.flavor).slice(0, 200), cost: d.cost, art: d.art }
    return { uid: k + 1, def, level: Math.round(num(i.level, 1, 4, 1)), pow: num(i.pow, -100, 5000, 0), spd: num(i.spd, -90, 150, 0), crit: num(i.crit, 0, 100, 0), mem: num(i.mem, 0, 1e9, 0), paid: 0, pos: Math.round(num(i.pos, 0, 14, 0)) }
  })
  const slots = Math.round(num(o.slots, 1, 14, 10))
  if (!legalLayout(items, slots)) throw new Error('The board layout is not legal')
  const auras = (Array.isArray(o.auras) ? o.auras.slice(0, 12) : []).map((a: any) => { if (!Array.isArray(a.abilities) || a.abilities.length > 6) throw new Error('A law is invalid'); for (const x of a.abilities) { const e = checkAbility(x); if (e) throw new Error('A law is invalid: ' + e) } return { id: String(a.id).slice(0, 60), name: String(a.name).slice(0, 60), abilities: a.abilities } })
  return { name: String(o.name ?? 'Stranger').slice(0, 40), hp: num(o.hp, 1, 1e7, 500), gold: num(o.gold, 0, 9999, 0), slots, wins: num(o.wins, 0, 200, 0), round: Math.round(num(o.round, 1, 200, 1)), items, auras }
}
