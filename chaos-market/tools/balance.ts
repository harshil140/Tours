/** Procedural balance report: validity, marginal power by effect/trigger/rarity, pacing, side bias, loops, economy. */
import { fileURLToPath } from 'node:url'
import { writeFileSync } from 'node:fs'
import { isMainThread } from 'node:worker_threads'
import { arg, parallel } from './lib'
import { generateItem } from '../src/core/generator'
import { checkItem } from '../src/core/validate'
import { generateLaws } from '../src/core/laws'
import { Arena, fightScore } from '../src/ai/arena'
import { simulate } from '../src/core/combat'
import { hash, Rng } from '../src/core/rng'
import { CATS, ItemDef, RARITIES } from '../src/core/types'
import { usedSlots } from '../src/core/run'

const N = +arg('n', '64'), out = arg('out', '')
interface Sample { op: string; trig: string; rarity: number; cat: string; size: number; el: string; curse: boolean; delta: number; round: number }
interface Res { samples: Sample[]; fights: { round: number; time: number; w: number; sat: boolean; chain: number; dmg: number; ev: number; storm: boolean }[]; bad: number; n: number; ids: string[] }
const key = (d: ItemDef) => { const a = d.abilities[d.curse ? 1 : 0]; const f = a.do[0]; return [f.op + ('stat' in f ? ':' + f.stat : 'res' in f ? ':' + f.res : ''), a.on.on === 'activate' ? 'activate/' + a.on.scope : a.on.on] }
function job(seed: number): Res {
  const laws = generateLaws(seed), ar = new Arena(laws, 8, seed), rng = new Rng(hash('bal', seed))
  const samples: Sample[] = [], fights: Res['fights'] = [], ids: string[] = []
  let bad = 0
  for (const round of [2, 4, 6, 8, 10]) {
    const p = ar.panel(round)
    for (let i = 0; i < p.length; i++) for (let j = 0; j < p.length; j++) if (i !== j) { const r = simulate(p[i], p[j], hash(seed, round, i, j)); fights.push({ round, time: r.time, w: r.winner, sat: r.saturated, chain: r.maxChain, dmg: Math.max(...r.dealt), ev: r.events, storm: r.time > 30 }) }
    for (let k = 0; k < 60; k++) {
      const rarity = rng.int(7), d = generateItem(rng.int(2 ** 31), { rarity }); ids.push(d.id)
      if (checkItem(d)) { bad++; continue }
      // Contextual power: change in score when the item replaces the same space on a real board, per slot.
      const s = p[rng.int(p.length)], items = [...s.items].sort((a, b) => a.pos - b.pos)
      let pos = 0; const kept: typeof items = []
      const room = s.slots - d.size
      for (const x of rng.shuffle([...items])) if (usedSlots(kept) + x.def.size <= room) kept.push(x)
      kept.sort((a, b) => a.pos - b.pos); const at = rng.int(kept.length + 1)
      const mk = (withIt: boolean) => { pos = 0; const l: typeof items = []; kept.forEach((x, q) => { if (q === at) { if (withIt) l.push({ uid: 9999, def: d, level: 1 + +(round > 5), pow: 0, spd: 0, crit: 0, mem: 0, paid: 1, pos }); pos += d.size } l.push({ ...x, pos }); pos += x.def.size }); if (at === kept.length && withIt) l.push({ uid: 9999, def: d, level: 1 + +(round > 5), pow: 0, spd: 0, crit: 0, mem: 0, paid: 1, pos }); return { ...s, items: l } }
      const A = mk(true), B = mk(false); let dl = 0
      for (let f = 0; f < p.length; f++) dl += fightScore(simulate(A, p[f], f), 0) - fightScore(simulate(B, p[f], f), 0)
      const [op, trig] = key(d)
      samples.push({ op, trig, rarity, cat: d.cat, size: d.size, el: d.element, curse: !!d.curse, delta: dl / p.length / d.size * 100, round })
    }
  }
  return { samples, fights, bad, n: ids.length, ids }
}
const rs = await parallel(fileURLToPath(import.meta.url), Array.from({ length: N }, (_, i) => 5000 + i), job)
if (isMainThread) {
  const S = rs.flatMap(r => r.samples), F = rs.flatMap(r => r.fights)
  const by = (f: (s: Sample) => string | number, min = 30) => { const m = new Map<string | number, number[]>(); for (const s of S) { const k = f(s); (m.get(k) ?? m.set(k, []).get(k)!).push(s.delta) } return [...m].filter(x => x[1].length >= min).map(([k, v]) => { const mean = v.reduce((a, b) => a + b, 0) / v.length; const v2 = [...v].sort((a, b) => a - b); return { key: k, n: v.length, mean: +mean.toFixed(1), se: +(Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length / v.length)).toFixed(1), p90: +v2[Math.floor(v.length * .9)].toFixed(1) } }).sort((a, b) => b.mean - a.mean) }
  const rep = {
    items: { generated: rs.reduce((a, r) => a + r.n, 0), invalid: rs.reduce((a, r) => a + r.bad, 0), distinct: new Set(rs.flatMap(r => r.ids)).size, categories: new Set(S.map(s => s.cat)).size + '/' + CATS.length },
    pacing: [2, 4, 6, 8, 10].map(r => { const f = F.filter(x => x.round === r), t = f.map(x => x.time).sort((a, b) => a - b), d = f.map(x => x.dmg).sort((a, b) => a - b); return { round: r, median: t[t.length >> 1], p10: t[Math.floor(t.length * .1)], p90: t[Math.floor(t.length * .9)], storm: +(f.filter(x => x.storm).length / f.length).toFixed(2), draws: +(f.filter(x => x.w < 0).length / f.length).toFixed(3), firstSide: +(f.filter(x => x.w === 0).length / f.filter(x => x.w >= 0).length).toFixed(3), saturated: +(f.filter(x => x.sat).length / f.length).toFixed(3), medDmg: Math.round(d[d.length >> 1]), maxDmg: Math.round(d[d.length - 1]) } }),
    effect: by(s => s.op), trigger: by(s => s.trig), rarity: by(s => RARITIES[s.rarity]), size: by(s => s.size), category: by(s => s.cat), element: by(s => s.el), curse: by(s => String(s.curse)),
    commonBeatsMedianLegendary: +(() => { const l = S.filter(s => s.rarity === 4).map(s => s.delta).sort((a, b) => a - b), m = l[l.length >> 1], c = S.filter(s => s.rarity === 0); return c.filter(s => s.delta > m).length / c.length })().toFixed(3),
  }
  console.log(rep.items, 'common > median legendary, per slot:', rep.commonBeatsMedianLegendary); console.table(rep.pacing); for (const k of ['effect', 'trigger', 'rarity', 'size', 'category', 'curse'] as const) { console.log(k); console.log((rep[k] as any[]).map(x => `${x.key} ${x.mean}±${x.se} (n${x.n}, p90 ${x.p90})`).join('\n')) }
  if (out) writeFileSync(out, JSON.stringify(rep, null, 1))
  process.exit(0)
}
