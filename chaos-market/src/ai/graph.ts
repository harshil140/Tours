import { Aura, Effect, Expr, Placed, Res, Sel } from '../core/types'
import { trigger } from '../core/describe'

/** Directed interaction graph used by the synergy view, build summaries and combat analysis. */
export interface Edge { from: number; to: number; kind: 'trigger' | 'resource' | 'boost' | 'position'; label: string }
export interface BuildGraph { edges: Edge[]; loops: number[][]; missing: string[]; produces: string[][] }

const OUT: Partial<Record<Effect['op'], string[]>> = { dmg: ['dmgDealt'], heal: ['heal', 'overheal'], shield: ['shieldGain'], poison: ['poisonApply', 'poisonTick'], burn: ['burnApply', 'burnTick'], freeze: ['freeze'], summon: ['summon', 'destroyed', 'soulGain'], destroy: ['destroyed', 'soulGain'], convert: ['convert'], selfDmg: ['dmgTaken'] }
const RES_EV: Partial<Record<Res, string[]>> = { gold: ['goldGain'], energy: ['energyGain'], souls: ['soulGain'], shield: ['shieldGain'], hp: ['heal', 'overheal'], poison: ['poisonApply', 'poisonTick'], burn: ['burnApply', 'burnTick'] }
export function eventsOf(d: Placed['def']): Set<string> {
  const s = new Set<string>()
  if (d.cd) { s.add('activate'); if (d.abilities.some(a => a.on.on === 'activate' && a.on.scope === 'self' && a.do.some(f => f.op === 'dmg'))) s.add('attack') }
  if (d.crit) s.add('crit')
  for (const a of d.abilities) {
    if (a.cost?.res === 'gold') s.add('goldSpend')
    for (const f of a.do) {
      OUT[f.op]?.forEach(x => s.add(x))
      if (f.op === 'gain' || f.op === 'steal') RES_EV[f.res]?.forEach(x => s.add(x))
      if (f.op === 'convert') { RES_EV[f.to]?.forEach(x => s.add(x)); if (f.from === 'gold') s.add('goldSpend') }
    }
  }
  return s
}
const reads = (e: Expr, out: Set<Res>) => { if (e.k === 'res') out.add(e.r); else if ('a' in e) { reads(e.a, out); if ('b' in e) reads(e.b, out) } }
function resourceIO(d: Placed['def']) {
  const make = new Set<Res>(), use = new Set<Res>()
  for (const a of d.abilities) {
    if (a.cost && a.cost.res !== 'hp') use.add(a.cost.res)
    if (a.if) reads(a.if.a, use)
    for (const f of a.do) {
      if ('amt' in f) reads(f.amt, use)
      if (f.op === 'gain' || f.op === 'steal') make.add(f.res)
      if (f.op === 'convert') { use.add(f.from); make.add(f.to) }
      if (f.op === 'shield' || f.op === 'poison' || f.op === 'burn') make.add(f.op)
    }
  }
  return { make, use }
}
export function targetsOf(items: Placed[], i: number, s: Sel): number[] {
  const it = items[i], touch = (j: number) => j >= 0 && j < items.length && (j < i ? items[j].pos + items[j].def.size === it.pos : it.pos + it.def.size === items[j].pos)
  const idx = items.map((_, j) => j), cds = idx.filter(j => j !== i && items[j].def.cd)
  switch (s.s) {
    case 'left': return touch(i - 1) ? [i - 1] : []
    case 'right': return touch(i + 1) ? [i + 1] : []
    case 'adj': return [i - 1, i + 1].filter(touch)
    case 'all': case 'others': return idx.filter(j => j !== i)
    case 'cat': return idx.filter(j => j !== i && items[j].def.cat === s.cat)
    case 'small': return idx.filter(j => j !== i && items[j].def.size === 1)
    case 'common': return idx.filter(j => j !== i && items[j].def.rarity === 0)
    case 'fastest': return cds.length ? [cds.reduce((a, b) => items[b].def.cd < items[a].def.cd ? b : a)] : []
    case 'slowest': return cds.length ? [cds.reduce((a, b) => items[b].def.cd > items[a].def.cd ? b : a)] : []
    case 'nearest': case 'farthest': { const c = idx.filter(j => j !== i && items[j].def.cat === s.cat); return c.length ? [c.reduce((a, b) => (Math.abs(items[b].pos - it.pos) < Math.abs(items[a].pos - it.pos)) === (s.s === 'nearest') ? b : a)] : [] }
    default: return []
  }
}
const EVN: Record<string, string> = { activate: 'activations', attack: 'attacks', crit: 'critical hits', heal: 'healing', overheal: 'overhealing', shieldGain: 'shield', poisonApply: 'poison', poisonTick: 'poison damage', burnApply: 'burn', burnTick: 'burn damage', freeze: 'freezing', destroyed: 'destruction', goldGain: 'gold', goldSpend: 'spent gold', energyGain: 'energy', soulGain: 'souls', convert: 'conversion', summon: 'summons', dmgDealt: 'damage', dmgTaken: 'damage taken' }
export const eventNoun = (e: string) => EVN[e] ?? e
const RES_SHOW: Partial<Record<Res, string>> = { gold: 'gold', energy: 'energy', souls: 'souls', shield: 'shield', poison: 'poison', burn: 'burn' }

export function buildGraph(bag: Placed[], _auras: Aura[] = []): BuildGraph {
  const items = [...bag].sort((a, b) => a.pos - b.pos)
  const evs = items.map(i => eventsOf(i.def)), io = items.map(i => resourceIO(i.def))
  const edges: Edge[] = [], missing = new Set<string>()
  const push = (e: Edge) => { if (e.from !== e.to && !edges.some(x => x.from === e.from && x.to === e.to && x.label === e.label)) edges.push(e) }
  items.forEach((it, i) => {
    const near = (j: number, sc: string) => { const L = targetsOf(items, i, { s: 'left' })[0] === j, R = targetsOf(items, i, { s: 'right' })[0] === j; return sc === 'adj' ? L || R : sc === 'left' ? L : sc === 'right' ? R : true }
    for (const a of it.def.abilities) {
      const on = a.on, sc = on.scope ?? 'ally'
      if (sc !== 'self' && sc !== 'foe' && EVN[on.on] && on.on !== 'dmgTaken') {
        let any = evs[i].has(on.on) && sc === 'ally'
        items.forEach((x, j) => { if (j !== i && evs[j].has(on.on) && near(j, sc) && (!on.cat || x.def.cat === on.cat)) { any = true; push({ from: j, to: i, kind: 'trigger', label: EVN[on.on] }) } })
        if (!any) missing.add(`${it.def.name} needs a source: "${trigger(on).toLowerCase()}"`)
      }
      for (const f of a.do) {
        if ('sel' in f && !f.sel.s.startsWith('foe')) for (const j of targetsOf(items, i, f.sel)) push({ from: i, to: j, kind: ['left', 'right', 'adj', 'nearest', 'farthest'].includes(f.sel.s) ? 'position' : 'boost', label: f.op === 'buff' ? { pow: 'power', mul: 'power', spd: 'speed', crit: 'critical chance', critd: 'critical damage', multi: 'extra triggers' }[f.stat] : f.op })
      }
    }
    for (const r of io[i].use) if (RES_SHOW[r]) {
      let any = io[i].make.has(r) || r === 'gold' || r === 'energy'
      items.forEach((_, j) => { if (j !== i && io[j].make.has(r)) { any = true; push({ from: j, to: i, kind: 'resource', label: RES_SHOW[r]! }) } })
      if (!any) missing.add(`${it.def.name} uses ${RES_SHOW[r]}, and nothing you own makes it`)
    }
  })
  // Feedback loops: strongly connected components (Tarjan).
  const adj = items.map((_, i) => edges.filter(e => e.from === i).map(e => e.to))
  const idx: number[] = [], low: number[] = [], st: number[] = [], on = new Set<number>(), loops: number[][] = []
  let k = 0
  const visit = (v: number) => {
    idx[v] = low[v] = k++; st.push(v); on.add(v)
    for (const w of adj[v]) if (idx[w] === undefined) { visit(w); low[v] = Math.min(low[v], low[w]) } else if (on.has(w)) low[v] = Math.min(low[v], idx[w])
    if (low[v] === idx[v]) { const c: number[] = []; let w: number; do { w = st.pop()!; on.delete(w); c.push(w) } while (w !== v); if (c.length > 1) loops.push(c.reverse()) }
  }
  items.forEach((_, i) => { if (idx[i] === undefined) visit(i) })
  return { edges, loops, missing: [...missing], produces: evs.map(e => [...e].filter(x => x !== 'activate')) }
}
/** Plain summary of what a build is doing, from its mechanics. */
export function summarize(bag: Placed[]): string {
  if (!bag.length) return 'An empty stall.'
  const g = buildGraph(bag), items = [...bag].sort((a, b) => a.pos - b.pos)
  const c: Record<string, number> = {}
  for (const p of g.produces) for (const e of p) if (['attack', 'poisonApply', 'burnApply', 'heal', 'shieldGain', 'freeze', 'summon', 'goldGain', 'energyGain', 'soulGain'].includes(e)) c[e] = (c[e] ?? 0) + 1
  const top = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => EVN[x[0]])
  const hub = items.map((_, i) => g.edges.filter(e => e.from === i || e.to === i).length)
  const best = hub.indexOf(Math.max(...hub))
  return `Built on ${top.join(' and ') || 'odds and ends'}.` + (hub[best] >= 3 ? ` ${items[best].def.name} is the hub, tied to ${hub[best]} interactions.` : '') + (g.loops.length ? ` ${g.loops[0].length} items feed each other in a loop.` : '')
}
