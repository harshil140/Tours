import { CombatResult, ItemReport } from '../core/combat'
import { eventNoun } from './graph'
import { fmt } from '../core/describe'

/** Explanations assembled only from recorded combat data. Every sentence cites something in the log. */
export interface Analysis { headline: string; lines: string[]; chains: { text: string; n: number }[]; dps: [number[], number[]]; peak: [{ t: number; v: number }, { t: number; v: number }]; turning: number | null }
export function itemName(r: CombatResult, side: number, idx: number): string { return r.items[side].find(i => i.idx === idx)?.name ?? (idx < 0 ? 'the arena' : 'an item') }
export function analyse(r: CombatResult, me: 0 | 1, names: [string, string]): Analysis {
  const T = Math.max(1, Math.ceil(r.time)), dps: [number[], number[]] = [Array(T).fill(0), Array(T).fill(0)]
  const kinds = [{} as Record<string, number>, {} as Record<string, number>]
  for (const [t, k, side, , amt] of r.log) if (k === 'dmg' || k === 'crit' || k === 'poisonDmg' || k === 'burnDmg' || k === 'ward') { dps[side][Math.min(T - 1, Math.floor(t))] += amt; const q = k === 'crit' ? 'dmg' : k; kinds[side][q] = (kinds[side][q] ?? 0) + amt }
  const peak = dps.map(a => { let v = 0, t = 0; a.forEach((x, i) => { if (x > v) { v = x; t = i } }); return { t, v } }) as Analysis['peak']
  const chains = r.links.filter(l => l.from < 100 && l.to < 100).sort((a, b) => b.n - a.n).slice(0, 8).map(l => ({ n: l.n, text: `${l.side === me ? '' : names[l.side] + ': '}${itemName(r, l.side, l.from)} → ${eventNoun(l.ev)} → ${itemName(r, l.side, l.to)}` }))
  const lines: string[] = [], foe = (1 - me) as 0 | 1, w = r.winner
  const who = (s: number) => s === me ? 'You' : names[s], whose = (s: number) => s === me ? 'Your' : names[s] + "'s"
  const top = (s: number, f: (i: ItemReport) => number) => { const l = r.items[s].filter(i => f(i) > 0).sort((a, b) => f(b) - f(a)); return l[0] }
  const headline = w === -1 ? `Neither side fell. ${Math.round(r.hp[me] / r.maxHp[me] * 100)}% health against ${Math.round(r.hp[foe] / r.maxHp[foe] * 100)}%.` : w === me ? `You won in ${r.time.toFixed(1)}s with ${Math.round(r.hp[me] / r.maxHp[me] * 100)}% health left.` : `You fell after ${r.time.toFixed(1)}s. ${names[foe]} had ${Math.round(r.hp[foe] / r.maxHp[foe] * 100)}% health left.`
  const lead = w === -1 ? foe : w
  const best = top(lead, i => i.dmg)
  if (best && r.dealt[lead] > 0) lines.push(`${whose(lead)} ${best.name} dealt ${fmt(best.dmg)} damage, ${Math.round(best.dmg / r.dealt[lead] * 100)}% of the total.`)
  const dot = (kinds[lead].poisonDmg ?? 0) + (kinds[lead].burnDmg ?? 0)
  if (dot > r.dealt[lead] * .3) lines.push(`${Math.round(dot / r.dealt[lead] * 100)}% of that side's damage came from ${(kinds[lead].poisonDmg ?? 0) >= (kinds[lead].burnDmg ?? 0) ? 'poison' : 'burn'}, which does not need attacks to land.`)
  // Feedback loops seen in the links: A triggered B and B triggered A.
  const L = r.links.filter(l => l.side === lead && l.from < 100 && l.to < 100 && l.from !== l.to)
  const loop = L.filter(a => L.some(b => b.from === a.to && b.to === a.from)).sort((a, b) => b.n - a.n)[0]
  if (loop) { const back = L.filter(b => b.from === loop.to && b.to === loop.from).sort((a, b) => b.n - a.n)[0]; lines.push(`${itemName(r, lead, loop.from)} and ${itemName(r, lead, loop.to)} fed each other: ${loop.n} triggers from ${eventNoun(loop.ev)} one way, ${back.n} from ${eventNoun(back.ev)} the other.`) }
  else { const l = L.sort((a, b) => b.n - a.n)[0]; if (l && l.n >= 4) lines.push(`${itemName(r, lead, l.from)} set off ${itemName(r, lead, l.to)} ${l.n} times through ${eventNoun(l.ev)}.`) }
  for (const s of [lead, 1 - lead]) { const p = peak[s], early = dps[s].slice(0, Math.max(1, Math.floor(T / 3))).reduce((a, b) => a + b, 0) / Math.max(1, Math.floor(T / 3)); if (p.v > early * 4 && p.v > 40 && p.t > 3) { lines.push(`${whose(s)} damage climbed from ${early < 1 ? 'almost nothing' : `about ${fmt(early)} per second early on`} to ${fmt(p.v)} per second at ${p.t}s.`); break } }
  const sh = top(1 - lead, i => i.shield + i.heal), ls = 1 - lead
  if (sh) { const def = r.items[ls].reduce((a, i) => a + i.shield + i.heal, 0); lines.push(`${who(ls)} gained ${fmt(def)} shield and healing in total, against ${fmt(r.dealt[lead])} incoming damage.`) } else lines.push(`${who(ls)} had no healing or shield.`)
  const ctl = r.log.filter(x => (x[1] === 'freeze' || x[1] === 'silence') && x[2] === lead && x[5] === ls), sec = ctl.reduce((a, x) => a + x[4], 0)
  if (sec > r.time * .6) lines.push(`${whose(ls)} items lost about ${fmt(sec)} item-seconds to freezing and disabling.`)
  const storm = r.log.filter(x => x[1] === 'storm').length
  if (storm) lines.push('The market closed on this fight: arena damage was hitting both sides after 30s.')
  if (r.saturated) lines.push('At least one trigger reached the limit of 4 per second.')
  let turning: number | null = null
  for (let i = 1, last = 0; i < r.snaps.length; i++) { const s = r.snaps[i], a = s.s[me][0] / s.s[me][1], b = s.s[foe][0] / s.s[foe][1], d = Math.abs(a - b) < .02 ? 0 : a > b ? 1 : -1; if (d && last && d !== last) turning = Math.round(s.t); if (d) last = d }
  if (turning !== null) lines.push(`The lead last changed hands at ${turning}s.`)
  return { headline, lines, chains, dps, peak, turning }
}
