import { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { CAT_NAME, ItemDef, ItemInst, LEVEL_MUL, LEVEL_UTIL, MAX_LEVEL, RARITIES, SideInput } from '../core/types'
import { ability, effective, fmt } from '../core/describe'
import { cardBg, courtyardSvg, EL, itemSvg, marketSvg, portraitSvg, RARITY_COLOR } from './art'

export const Svg = ({ html, box = '0 0 64 64', cls = '' }: { html: string; box?: string; cls?: string }) => <svg viewBox={box} class={cls} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
export const Portrait = ({ char, tint = 0, cls = '' }: { char: string; tint?: number; cls?: string }) => <Svg html={portraitSvg(char, tint)} box="0 0 100 100" cls={'portrait ' + cls} />
export const Backdrop = ({ tone = 'market', seed = 3 }: { tone?: 'market' | 'arena'; seed?: number }) => <div class={'backdrop ' + tone} dangerouslySetInnerHTML={{ __html: marketSvg(seed, tone) }} />
export const Courtyard = ({ seed = 1 }: { seed?: number }) => <div class="backdrop court" dangerouslySetInnerHTML={{ __html: courtyardSvg(seed) }} />
const I: Record<string, string> = {
  gold: '<circle cx="12" cy="12" r="9" fill="#e8a93c" stroke="#7a4d12" stroke-width="2"/><path d="M12 7l3 5-3 5-3-5z" fill="#7a4d12"/>', heart: '<path d="M12 20C4 14 2 10 4 6.500C6 3.500 10 4 12 7.500C14 4 18 3.500 20 6.500C22 10 20 14 12 20Z" fill="#d8434a"/>', win: '<path d="M5 3H19V9C19 14 15 16 12 16C9 16 5 14 5 9ZM10 16H14V19H17V21H7V19H10Z" fill="#e8c87a"/>',
  dmg: '<path d="M4 20L7 14L18 3H21V6L10 17Z" fill="#ff8d6b"/><path d="M5 13l6 6" stroke="#ff8d6b" stroke-width="2.400"/>', heal: '<path d="M9 4H15V9H20V15H15V20H9V15H4V9H9Z" fill="#8fd47c"/>', shield: '<path d="M12 2L20 5V12C20 17 16 20 12 22C8 20 4 17 4 12V5Z" fill="#a9c6d6"/>', poison: '<path d="M12 2C17 9 19 12 19 15A7 7 0 0 1 5 15C5 12 7 9 12 2Z" fill="#a9dc3c"/>', burn: '<path d="M12 2C14 7 19 9 18 15C17 20 14 22 12 22C9 22 5 20 6 14C7 12 9 12 9 9C11 9 12 6 12 2Z" fill="#ff7a33"/>',
  freeze: '<path d="M12 2V22M3 7L21 17M21 7L3 17" stroke="#8fe3ff" stroke-width="2.600" stroke-linecap="round"/>', energy: '<path d="M14 2L5 13H11L9 22L19 10H13Z" fill="#ffe45c"/>', souls: '<path d="M12 3C17 3 19 7 19 11V21L16 18.500L13.500 21L12 18.500L10.500 21L8 18.500L5 21V11C5 7 7 3 12 3Z" fill="#b9a6ee"/><circle cx="9.500" cy="11" r="1.500" fill="#2a2145"/><circle cx="14.500" cy="11" r="1.500" fill="#2a2145"/>',
  time: '<circle cx="12" cy="12" r="9" fill="none" stroke="#f2b878" stroke-width="2.500"/><path d="M12 7V12L15.500 14" stroke="#f2b878" stroke-width="2.500" fill="none"/>', buff: '<path d="M12 3L20 12H15V21H9V12H4Z" fill="#e07ae6"/>', summon: '<path d="M12 3a5 5 0 0 1 5 5c0 3 4 6 4 13H3c0-7 4-10 4-13a5 5 0 0 1 5-5z" fill="#8f78d6"/>', lock: '<path d="M6 11H18V21H6Z" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.400"/>', back: '<path d="M15 4L7 12L15 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>', close: '<path d="M5 5L19 19M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>', gear: '<path d="M4 6.500H20M4 12H20M4 17.500H20" stroke="currentColor" stroke-width="2.800" stroke-linecap="round"/>',
}
export const Icon = ({ k, s = 18 }: { k: string; s?: number }) => <svg viewBox="0 0 24 24" width={s} height={s} class="icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: I[k] ?? '' }} />

/** The one or two numbers worth showing on a tile. */
export function chips(d: ItemDef, i?: ItemInst): { k: string; v: string }[] {
  const out: { k: string; v: string; w: number }[] = [], p = i ? LEVEL_MUL[i.level] * (1 + i.pow / 100) : 1, u = i ? LEVEL_UTIL[i.level] : 1
  for (const a of d.abilities) for (const f of a.do) {
    const base = 'amt' in f ? f.amt.k === 'n' ? f.amt.v : f.amt.k === 'add' && f.amt.a.k === 'n' ? f.amt.a.v : NaN : NaN, plus = 'amt' in f && f.amt.k !== 'n' ? '+' : ''
    const s = (m: number) => Number.isNaN(base) ? '×' : fmt(base * m) + plus
    const k = ({ dmg: 'dmg', heal: 'heal', shield: 'shield', poison: 'poison', burn: 'burn', freeze: 'freeze', silence: 'freeze', slow: 'freeze', haste: 'time', charge: 'time', buff: 'buff', repeat: 'buff', copy: 'buff', grow: 'buff', drain: 'buff', summon: 'summon', steal: 'gold', convert: 'buff', destroy: 'buff', ward: 'shield', cleanse: 'heal' } as Record<string, string>)[f.op] ?? (f.op === 'gain' ? f.res === 'maxHp' ? 'heal' : f.res : '')
    if (k && I[k] && !out.some(o => o.k === k)) out.push({ k, v: ['dmg', 'heal', 'shield', 'poison', 'burn', 'summon'].includes(f.op) ? s(p) : f.op === 'gain' ? s(u) : '', w: f.op === 'dmg' ? 2 : 1 })
  }
  return out.sort((a, b) => b.w - a.w).slice(0, 2)
}
/** Cards are full-bleed paintings in a metal frame; value tags sit on the rim so they read at arm's length. */
export function Tile({ d, i, cls = '', price, children, style, ...rest }: { d: ItemDef; i?: ItemInst; cls?: string; price?: ComponentChildren; children?: ComponentChildren } & Record<string, any>) {
  const e = EL[d.element], c = chips(d, i).slice(0, d.size)
  return <div class={`tile s${d.size} r${d.rarity} ${cls}`} style={{ '--rc': RARITY_COLOR[d.rarity], '--glow': e.glow, '--deep': e.c, ...style }} {...rest}>
    <div class="pic"><svg viewBox="0 0 120 120" class="bg" preserveAspectRatio="xMidYMid slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: cardBg(d.element, d.art) }} /><Svg html={itemSvg(d)} cls={'art ' + (LONG.includes(d.cat) ? 'long' : '')} /></div>
    {c.length > 0 && <span class="chips">{c.map(c => <b class={'c-' + c.k} key={c.k}>{c.v && c.v !== '×' ? c.v : <Icon k={c.k} s={12} />}</b>)}</span>}
    {d.cd > 0 && <span class="cdt">{fmt(d.cd)}</span>}{i && i.level > 1 && <span class="lv">{Array.from({ length: i.level - 1 }, (_, k) => <i key={k} />)}</span>}{price}{children}
  </div>
}
const LONG = ['sword', 'dagger', 'spear', 'staff', 'hammer', 'scythe', 'bow']
/** Board strip. Percent geometry keeps items and slots aligned at any width. */
export function Board({ items, slots, render, cls = '', over }: { items: { def: ItemDef; pos: number; uid: number; level: number; pow: number; spd: number; crit: number; mem: number; paid: number }[]; slots: number; render?: (i: any, style: any) => ComponentChildren; cls?: string; over?: ComponentChildren }) {
  return <div class={'board ' + cls} style={{ '--slots': slots }} data-slots={slots}><div class="slots">{Array.from({ length: slots }, (_, k) => <i key={k} />)}</div>
    {items.map(i => { const style = { left: `${i.pos / slots * 100}%`, width: `${i.def.size / slots * 100}%` }; return render ? render(i, style) : <div class="cell" style={style} key={i.uid}><Tile d={i.def} i={i} /></div> })}{over}</div>
}
const KW: [RegExp, string][] = [[/\b(damage)\b/g, 'dmg'], [/\b(heal(?:s|ing)?|max health|health)\b/g, 'heal'], [/\b(shield)\b/g, 'shield'], [/\b(poison(?:s)?)\b/g, 'poison'], [/\b(burns?)\b/g, 'burn'], [/\b(freezes?|frozen|slow|disable)\b/g, 'freeze'], [/\b(energy)\b/g, 'energy'], [/\b(souls?)\b/g, 'souls'], [/\b(gold)\b/g, 'gold'], [/\b(haste|charge|speed)\b/g, 'time']]
/** Colours rules keywords. Input is always generated by describe(), never user text. */
export function Rules({ text }: { text: string }) {
  let s = text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const at = s.indexOf(': '); const head = at > 0 ? s.slice(0, at + 1) : '', body = at > 0 ? s.slice(at + 2) : s
  const col = (x: string) => { for (const [r, c] of KW) x = x.replace(r, `\u0001${c}\u0002$1\u0003`); return x.replace(/([+-]?\d[\d.,]*[%×kMBT]?s?)/g, '<b>$1</b>').replace(/\u0001(\w+)\u0002/g, '<span class="k-$1">').replace(/\u0003/g, '</span>') }
  return <p class="rule" dangerouslySetInnerHTML={{ __html: (head ? `<em>${col(head)}</em> ` : '') + col(body) }} />
}
export function ItemCard({ d, i, compact }: { d: ItemDef; i?: ItemInst; compact?: boolean }) {
  const now = i ? effective(i) : d, base = d.abilities.map(ability), cur = now.abilities.map(ability), [raw, setRaw] = useState(false)
  const changed = base.some((b, k) => b !== cur[k]), show = raw ? base : cur
  const sp = i ? i.spd + (d.path === 'haste' ? 18 * (i.level - 1) : 0) : 0, cr = d.crit + (i?.crit ?? 0) + (i && d.path === 'precision' ? 18 * (i.level - 1) : 0)
  return <div class="icard" style={{ '--rc': RARITY_COLOR[d.rarity], '--glow': EL[d.element].glow }}>
    <header><div class="iart"><Svg html={itemSvg(d)} /></div><div><h3>{d.name}</h3><p class="meta"><b style={{ color: RARITY_COLOR[d.rarity] }}>{RARITIES[d.rarity]}</b> {CAT_NAME[d.cat].toLowerCase()}, {EL[d.element].name.toLowerCase()}, size {d.size}{d.curse ? ', cursed' : ''}{i ? `, level ${i.level}` : ''}</p>
      <p class="stats">{d.cd > 0 ? <span><Icon k="time" s={14} /> {sp ? <><s>{fmt(d.cd)}s</s> <b>{fmt(d.cd / Math.max(.1, 1 + sp / 100))}s</b></> : `${fmt(d.cd)}s`}</span> : <span>Reacts to events</span>}{cr > 0 && <span><Icon k="dmg" s={14} /> {cr}% critical</span>}{i && i.pow !== 0 && <span class="pos">{i.pow > 0 ? '+' : ''}{fmt(i.pow)}% power</span>}</p></div></header>
    {show.map((t, k) => <Rules key={k} text={t} />)}
    {!compact && <footer>{changed && <button class="link" onClick={() => setRaw(!raw)}>{raw ? 'Show current values' : 'Show base values'}</button>}{(!i || i.level < MAX_LEVEL) && <span>Each upgrade adds {{ might: 'power, more than most', haste: 'power and speed', precision: 'power and critical chance', echo: 'power, and extra triggers from level 3' }[d.path]}.</span>}<i>{d.flavor}</i></footer>}
  </div>
}
export function Sheet({ onClose, children, title }: { onClose: () => void; children: ComponentChildren; title?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; addEventListener('keydown', k); ref.current?.focus(); return () => removeEventListener('keydown', k) }, [])
  return <div class="scrim" onClick={e => { if (e.target === e.currentTarget) onClose() }}><div class="sheet" role="dialog" aria-label={title ?? 'Details'} tabIndex={-1} ref={ref}><button class="x" aria-label="Close" onClick={onClose}><Icon k="close" /></button>{title && <h2>{title}</h2>}{children}</div></div>
}
export const Head = ({ title, back }: { title: string; back: () => void }) => <header class="head"><button class="ib" aria-label="Back" onClick={back}><Icon k="back" s={22} /></button><h1>{title}</h1></header>
export type { SideInput }
