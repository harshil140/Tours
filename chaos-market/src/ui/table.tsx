import { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { game } from './game'
import { Courtyard, Portrait, Rules, Sheet, Svg } from './bits'
import { Aura } from '../core/types'
import { ability } from '../core/describe'
import { modText } from '../core/laws'
import { character } from '../core/characters'
import { CONFIG } from '../core/run'

/** The shared table: every market and arena screen is laid out on it, so the player's board never moves. */
export function Table({ cls = '', seed, top, upper, lower, bottom, left, right, middle, children }: Record<'top' | 'upper' | 'lower' | 'bottom' | 'left' | 'right', ComponentChildren> & { cls?: string; seed: number; middle?: ComponentChildren; children?: ComponentChildren }) {
  return <div class={'screen tbl ' + cls}><Courtyard seed={seed % 7 + 1} /><aside class="side sl">{left}</aside><div class="frame"><div class="panel ptop">{top}</div><div class="shelf up">{upper}</div>{middle}<div class="shelf low">{lower}</div><div class="panel pbot">{bottom}</div></div><aside class="side sr">{right}</aside>{children}</div>
}
const GL: Record<string, string> = { law: '<path d="M50 14V84M28 84H72M22 30H78M22 30L10 56H34ZM78 30L66 56H90Z" fill="none" stroke="#ffe3a0" stroke-width="7" stroke-linejoin="round"/>', boon: '<path d="M50 12L60 38L88 40L66 57L74 85L50 69L26 85L34 57L12 40L40 38Z" fill="#a9efe6"/>' }
/** Passive effects around the portrait: character trait, world laws and altar boons. */
export function Medals({ char, auras, half }: { char?: string; auras: (Aura & { mods?: any })[]; half: 0 | 1 }) {
  const [open, set] = useState<any>(null), c = char ? character(char) : null
  const all: any[] = [...(c ? [{ ...c, kind: 'char' }] : []), ...auras.map(a => ({ ...a, kind: a.id.startsWith('boon') ? 'boon' : 'law' }))].slice(0, 12), mine = all.filter((_, k) => k % 2 === half), n = Math.max(3, mine.length)
  return <div class="medals">{Array.from({ length: n }, (_, k) => { const m = mine[k]; return m ? <button key={k} class={'medal ' + m.kind} aria-label={m.name} title={m.name} onClick={() => set(m)}>{m.kind === 'char' ? <Portrait char={m.id} /> : <Svg html={GL[m.kind]} box="0 0 100 100" />}</button> : <i class="medal none" key={k} /> })}
    {open && <Sheet title={open.name} onClose={() => set(null)}>{open.abilities.map((a: any) => <Rules key={ability(a)} text={ability(a)} />)}{open.mods && modText(open.mods).map(t => <Rules key={t} text={t} />)}<p class="dim">{open.kind === 'law' ? 'A world law. It binds everyone at this market.' : open.kind === 'char' ? 'A character trait.' : 'Earned at the altar, and yours for the rest of the run.'}</p></Sheet>}</div>
}
/** Round, wins and lives, as one brass instrument. */
export function Dial() {
  const r = game.run; if (!r) return null
  const goal = r.mode === 'standard' || r.mode === 'hardcore', W = CONFIG.goal, pt = (a: number, R: number) => [60 + Math.cos(a) * R, 60 + Math.sin(a) * R]
  return <div class="dial" role="img" aria-label={`Round ${r.round}, ${r.wins} wins, ${r.lives} lives`}><svg viewBox="0 0 120 120"><circle cx="60" cy="62" r="57" fill="#0006" /><circle cx="60" cy="60" r="56" fill="#7a4d25" stroke="#2a160d" stroke-width="3" /><circle cx="60" cy="60" r="51" fill="#241a18" stroke="#d9a441" stroke-width="2" />{Array.from({ length: W }, (_, k) => { const a = Math.PI * (.8 + 1.4 * k / (W - 1)), [x, y] = pt(a, 42.5); return <circle key={k} cx={x} cy={y} r="5.200" fill={k < r.wins ? '#ffcf5e' : '#150e0c'} stroke={k < r.wins ? '#fff1c4' : '#80592c'} stroke-width="1.600" /> })}<circle cx="60" cy="58" r="26" fill="#38251a" stroke="#d9a441" stroke-width="2.500" /><text x="60" y="51" class="dr">Round</text><text x="60" y="73" class="dn">{r.round}</text>{Array.from({ length: Math.min(5, r.maxLives) }, (_, k) => <path key={k} transform={`translate(${60 + (k - (Math.min(5, r.maxLives) - 1) / 2) * 14} 97) scale(.62)`} d="M0 9C-10 2 -11 -3 -9 -7C-7 -11 -2 -10 0 -5C2 -10 7 -11 9 -7C11 -3 10 2 0 9Z" fill={k < r.lives ? '#e2474f' : '#1a0f0e'} stroke="#f0a59f" stroke-width="1.500" />)}</svg><span>{goal ? `${r.wins} of ${W} wins` : `${r.wins} wins`}</span></div>
}
export function Ribbon({ text, win }: { text: string; win: boolean | null }) {
  const c = win === null ? ['#6b5c4b', '#3d3329'] : win ? ['#c98a22', '#7a4a10'] : ['#b5303a', '#651521']
  return <svg viewBox="0 0 600 170" class="ribbon" role="img" aria-label={text}><path d="M40 72L4 40L20 96L2 140L92 128V62Z" fill={c[1]} stroke="#1c0d0a" stroke-width="4" /><path d="M560 72L596 40L580 96L598 140L508 128V62Z" fill={c[1]} stroke="#1c0d0a" stroke-width="4" /><path d="M46 52C180 18 420 18 554 52L540 134C420 102 180 102 60 134Z" fill={c[0]} stroke="#1c0d0a" stroke-width="5" /><path d="M60 64C190 33 410 33 540 64M70 121C190 92 410 92 530 121" fill="none" stroke="#ffe6a8" stroke-width="3" opacity=".8" /><text x="300" y="98">{text}</text></svg>
}
