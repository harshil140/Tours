import { Ability, BUFFS, CATS, Cond, Effect, ELEMENTS, EVENTS, Expr, ItemDef, RESOURCES, RUN_EVENTS, SCOPES, SELECTORS, Sel, STATS } from './types'
import { hash } from './rng'

/** Structural validation. Every item, law and imported build passes through here before the engine sees it. */
const num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const inn = (a: readonly string[], v: unknown) => typeof v === 'string' && a.includes(v)
export const MIN_CD = 0.5
export const MAX_ABILITIES = 5

export function checkExpr(e: Expr, d = 0): string | null {
  if (!e || typeof e !== 'object') return 'missing expression'
  if (d > 6) return 'expression too deep'
  switch (e.k) {
    case 'n': return num(e.v, -1e6, 1e6) ? null : 'bad number'
    case 'ev': return null
    case 'res': return inn(RESOURCES, e.r) ? null : 'unknown resource'
    case 'stat': return !inn(STATS, e.s) ? 'unknown stat' : (e.s === 'cat' || e.s === 'adjCat') && !inn(CATS, e.cat) ? 'stat needs category' : null
    case 'floor': return checkExpr(e.a, d + 1)
    case 'add': case 'mul': case 'min': case 'max': return checkExpr(e.a, d + 1) ?? checkExpr(e.b, d + 1)
    default: return 'unknown expression'
  }
}
const checkCond = (c: Cond) => (c.op !== '>=' && c.op !== '<') ? 'unknown comparison' : checkExpr(c.a) ?? checkExpr(c.b)
const checkSel = (s: Sel) => !s || !inn(SELECTORS, s.s) ? 'unknown selector' : ['cat', 'nearest', 'farthest'].includes(s.s) && !inn(CATS, s.cat) ? 'selector needs category' : null

const RUN_OPS = ['gain', 'grow', 'mem']
export function checkEffect(f: Effect): string | null {
  if (!f || typeof f !== 'object') return 'missing effect'
  switch (f.op) {
    case 'dmg': case 'selfDmg': case 'heal': case 'shield': case 'poison': case 'burn': case 'selfPoison': case 'selfBurn': case 'cleanse': case 'luck': case 'mem': return checkExpr(f.amt)
    case 'freeze': case 'slow': case 'haste': case 'charge': case 'silence': case 'drain': case 'destroy': return checkSel(f.sel) ?? checkExpr(f.amt)
    case 'gain': case 'spend': case 'steal': return !inn(['energy', 'souls', 'gold', 'maxHp'], f.res) ? 'bad resource' : checkExpr(f.amt)
    case 'convert': return !inn(RESOURCES, f.from) || !inn(RESOURCES, f.to) || f.from === f.to || !num(f.rate, 0, 1000) ? 'bad conversion' : checkExpr(f.amt)
    case 'buff': return !inn(BUFFS, f.stat) ? 'unknown buff' : checkSel(f.sel) ?? checkExpr(f.amt)
    case 'grow': return !inn(['pow', 'spd', 'crit'], f.stat) ? 'unknown growth' : checkExpr(f.amt)
    case 'repeat': case 'copy': case 'mutate': return checkSel(f.sel)
    case 'summon': return !inn(CATS, f.cat) || !num(f.secs, 0.5, 60) ? 'bad summon' : checkExpr(f.amt)
    case 'ward': return !num(f.secs, 0.1, 60) ? 'bad ward' : checkExpr(f.amt)
    default: return 'unknown effect'
  }
}
export function checkAbility(a: Ability): string | null {
  const t = a?.on
  if (!t || !inn(EVENTS, t.on)) return 'unknown trigger'
  if (t.scope !== undefined && !inn(SCOPES, t.scope)) return 'unknown scope'
  if (t.every !== undefined && (!Number.isInteger(t.every) || !num(t.every, 1, 1000))) return 'bad every'
  if (t.on === 'timer' && !num(t.sec, MIN_CD, 60)) return 'timer needs seconds'
  if (t.on === 'threshold' && (!inn(RESOURCES, t.res) || !num(t.at, 0, 1e9))) return 'threshold needs resource'
  if (t.on === 'lowHp' && !num(t.at, 1, 99)) return 'lowHp needs percent'
  if (t.cat !== undefined && !inn(CATS, t.cat)) return 'unknown category'
  if (a.cost && (!inn(['energy', 'souls', 'gold', 'hp', 'shield'], a.cost.res) || !num(a.cost.amt, 0, 1e6))) return 'bad cost'
  if (a.p !== undefined && !num(a.p, 1, 100)) return 'bad chance'
  if (a.limit !== undefined && !num(a.limit, 1, 1000)) return 'bad limit'
  if (!Array.isArray(a.do) || !a.do.length || a.do.length > 6) return 'bad effect list'
  if (a.if) { const c = checkCond(a.if); if (c) return c }
  for (const f of a.do) {
    const c = checkEffect(f)
    if (c) return c
    if (RUN_EVENTS.includes(t.on) && !RUN_OPS.includes(f.op)) return `${f.op} cannot happen in the market`
  }
  return null
}
export function checkItem(d: ItemDef): string | null {
  if (!d || typeof d.id !== 'string' || typeof d.name !== 'string' || d.name.length > 80 || typeof d.flavor !== 'string') return 'bad identity'
  if (!inn(CATS, d.cat) || !inn(ELEMENTS, d.element)) return 'bad category or element'
  if (![1, 2, 3].includes(d.size)) return 'bad size'
  if (!Number.isInteger(d.rarity) || !num(d.rarity, 0, 6)) return 'bad rarity'
  if (!(d.cd === 0 || num(d.cd, MIN_CD, 60))) return 'bad cooldown'
  if (!num(d.crit, 0, 100) || !num(d.cost, 0, 1e6) || !num(d.art, 0, 4294967295)) return 'bad stats'
  if (!inn(['might', 'haste', 'precision', 'echo'], d.path)) return 'bad upgrade path'
  if (!Array.isArray(d.abilities) || !d.abilities.length || d.abilities.length > MAX_ABILITIES) return 'bad ability count'
  for (const a of d.abilities) { const c = checkAbility(a); if (c) return c }
  if (d.cd === 0 && d.abilities.some(a => a.on.on === 'activate' && a.on.scope === 'self')) return 'reactive item waits for its own cooldown'
  return null
}

const canon = (v: unknown): string => v && typeof v === 'object'
  ? Array.isArray(v) ? '[' + v.map(canon).join() + ']'
    : '{' + Object.keys(v).sort().filter(k => (v as any)[k] !== undefined).map(k => k + ':' + canon((v as any)[k])).join() + '}'
  : JSON.stringify(v)
/** Deterministic id from the mechanics: same rules, same id, on any machine. */
export function itemId(d: Omit<ItemDef, 'id' | 'name' | 'flavor' | 'art' | 'from'>): string {
  const s = canon([d.cat, d.size, d.rarity, d.element, d.cd, d.crit, d.abilities, d.path, d.curse ?? false, d.cost])
  return hash('a', s).toString(36).padStart(7, '0') + hash('b', s).toString(36).padStart(7, '0')
}
