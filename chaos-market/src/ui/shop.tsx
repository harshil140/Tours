import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { game, useGame } from './game'
import { Board, Icon, ItemCard, Portrait, Rules, Sheet, Svg, Tile } from './bits'
import { Dial, Medals, Table } from './table'
import { baseHp, check, CONFIG, expandCost, fuseCost, income, interest, maxHp, odds, place, priceOf, rerollCost, sellValue, sideOf, upgradeCost } from '../core/run'
import { CATS, CAT_NAME, ItemDef, ItemInst, MAX_LEVEL, Placed, RARITIES } from '../core/types'
import { ability, describe, fmt } from '../core/describe'
import { fuseDefs } from '../core/generator'
import { lawText } from '../core/laws'
import { character, CHARACTERS } from '../core/characters'
import { buildGraph, summarize } from '../ai/graph'
import { estimate } from '../ai/model'
import { persona } from '../ai/personas'
import { chestSvg, gateSvg, itemSvg, orbSvg, purseSvg, RARITY_COLOR } from './art'
import { sfx } from './audio'

type Sel = { kind: 'offer'; i: number } | { kind: 'own'; uid: number } | null
interface Drag { src: NonNullable<Sel>; d: ItemDef; x: number; y: number; w: number; h: number; pos: number | null; zone: string }

export function TopBar() {
  const g = useGame(), r = g.run!
  return <div class="top"><span class="st gold" title="Gold"><Icon k="gold" /><b>{r.gold}</b><small>+{income(r) + interest(r)}</small></span><span class="st" title="Lives"><Icon k="heart" /><b>{r.mode === 'practice' ? '∞' : r.lives}</b></span><span class="st" title="Wins"><Icon k="win" /><b>{r.wins}{r.mode === 'standard' || r.mode === 'hardcore' ? `/${CONFIG.goal}` : ''}</b></span><span class="st rd">Round {r.round}</span><button class="ib" aria-label="Menu" onClick={() => { g.saveRun(true); g.go('menu') }}><Icon k="gear" s={22} /></button></div>
}
export const LawList = () => { const r = game.run!, c = character(r.char); return <div class="lawlist">{r.laws.map(l => <section key={l.id}><h3>{l.name}</h3>{lawText(l).map(t => <Rules text={t} key={t} />)}</section>)}<section><h3>{c.name}</h3>{lawText({ abilities: c.abilities, mods: c.mods }).map(t => <Rules text={t} key={t} />)}</section>{r.boons.map(b => <section key={b.id}><h3>{b.name}</h3>{b.abilities.map(a => <Rules text={ability(a)} key={ability(a)} />)}</section>)}<p class="dim">World laws apply to every rival at this market as well.</p></div> }

export function Shop() {
  const g = useGame(), r = g.run!, [sel, setSel] = useState<Sel>(null), [drag, setDrag] = useState<Drag | null>(null), [fuse, setFuse] = useState<number | null>(null), [sheet, setSheet] = useState<'' | 'bank' | 'graph' | 'foe' | 'conjure' | 'fuse'>(''), [mate, setMate] = useState<number | null>(null)
  const board = useRef<HTMLDivElement>(null), dr = useRef<Drag | null>(null)
  const own = (u: number): ItemInst | undefined => r.bag.find(b => b.uid === u) ?? r.stash.find(b => b.uid === u)
  const cur = sel?.kind === 'offer' ? (r.shop[sel.i] && !r.shop[sel.i].sold ? r.shop[sel.i].def : null) : sel ? own(sel.uid)?.def ?? null : null
  useEffect(() => { if (sel && !cur) setSel(null) })

  // Which board items does the selection touch? Shown as outlines, never as advice.
  const links = useMemo(() => {
    if (!sel || !cur || !g.settings.hints) return new Map<number, string>()
    const onB = sel.kind === 'own' && r.bag.some(b => b.uid === sel.uid), ghost = { uid: -5, def: cur, level: 1, pow: 0, spd: 0, crit: 0, mem: 0, paid: 0, pos: 50 }
    const items = [...r.bag, ...(onB ? [] : [ghost])].sort((a, b) => a.pos - b.pos), me = items.findIndex(x => onB ? x.uid === (sel as any).uid : x === ghost), m = new Map<number, string>()
    for (const e of buildGraph(items).edges) { const o = e.from === me ? e.to : e.to === me ? e.from : -1; if (o >= 0) m.set(items[o].uid, [...new Set([...(m.get(items[o].uid)?.split(', ') ?? []), e.label])].slice(0, 3).join(', ')) }
    return m
  }, [sel, cur, r.bag.map(b => b.uid + ':' + b.pos).join(), g.settings.hints])

  const warned = useRef(0)
  const fight = () => { if (!r.bag.length && Date.now() - warned.current > 4000) { warned.current = Date.now(); return g.say('Your board is empty. Tap Fight again to go in with nothing.') } g.toBattle() }
  const slotAt = (x: number, size: number) => { const b = board.current!.querySelector('.board')!.getBoundingClientRect(); return Math.round((x - b.left) / b.width * r.slots - size / 2) }
  const down = (e: PointerEvent, src: NonNullable<Sel>, d: ItemDef) => {
    if (e.button) return
    const x0 = e.clientX, y0 = e.clientY, el = e.currentTarget as HTMLElement, id = e.pointerId, w = board.current!.querySelector('.board')!.getBoundingClientRect().width / r.slots
    const move = (m: PointerEvent) => {
      if (m.pointerId !== id) return
      if (!dr.current && Math.hypot(m.clientX - x0, m.clientY - y0) < 9) return
      if (!dr.current) { sfx('pick'); try { el.setPointerCapture(id) } catch { /* pointer already gone */ } }
      const y = m.clientY - (m.pointerType === 'touch' ? 44 : 0), hit = document.elementsFromPoint(m.clientX, y), z = hit.map(h => (h as HTMLElement).closest?.('[data-zone]')?.getAttribute('data-zone')).find(Boolean) ?? ''
      dr.current = { src, d, x: m.clientX, y, w: w * d.size, h: w * 2.1, zone: z, pos: z === 'board' ? Math.max(0, Math.min(r.slots - d.size, slotAt(m.clientX, d.size))) : null }
      setDrag(dr.current); m.preventDefault()
    }
    const end = (u: PointerEvent) => {
      if (u.pointerId !== id) return
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end)
      const q = dr.current; dr.current = null; setDrag(null)
      if (u.type === 'pointercancel') return
      if (q) dropOn(q); else tap(src)
    }
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', end); addEventListener('pointercancel', end)
  }
  const dropOn = (q: Drag) => {
    if (q.src.kind === 'offer') { if (q.zone === 'board' && q.pos !== null) g.try({ t: 'buy', i: q.src.i, pos: q.pos }); else if (q.zone === 'stash') g.try({ t: 'buy', i: q.src.i, stash: true }) }
    else { const uid = q.src.uid; if (q.zone === 'board' && q.pos !== null) g.try({ t: 'move', uid, pos: q.pos }); else if (q.zone === 'stash' && r.bag.some(b => b.uid === uid)) g.try({ t: 'stash', uid }); else if (q.zone === 'sell') g.try({ t: 'sell', uid }) }
    setSel(null)
  }
  const tap = (s: NonNullable<Sel>) => {
    sfx('tap')
    if (fuse !== null) { if (s.kind === 'own' && s.uid !== fuse) { setMate(s.uid); setSheet('fuse') } return }
    setSel(p => JSON.stringify(p) === JSON.stringify(s) ? null : s)
  }
  /** Tap an empty slot to place whatever is selected. */
  const slotTap = (e: MouseEvent) => { if (!sel || !cur || (e.target as HTMLElement).closest('.tile')) return; const p = Math.max(0, Math.min(r.slots - cur.size, slotAt(e.clientX, cur.size))); if (sel.kind === 'offer') g.try({ t: 'buy', i: sel.i, pos: p }); else g.try({ t: 'move', uid: sel.uid, pos: p }); setSel(null) }
  const preview: Placed[] = drag?.pos != null ? place(r.bag, drag.src.kind === 'own' ? own(drag.src.uid)! : { uid: -9, def: drag.d, level: 1, pow: 0, spd: 0, crit: 0, mem: 0, paid: 0 }, drag.pos, r.slots) ?? r.bag : r.bag
  const foe = g.foe(), i = sel?.kind === 'own' ? own(sel.uid) : undefined, o = sel?.kind === 'offer' ? r.shop[sel.i] : undefined, ready = foe.ready >= r.round

  const total = r.shop.reduce((a, x) => a + x.def.size, 0), at = sel?.kind === 'offer' ? r.shop.slice(0, sel.i).reduce((a, x) => a + x.def.size, 0) / Math.max(1, total) : i ? ((i as Placed).pos ?? 0) / r.slots : 0
  const others = CHARACTERS.filter(c => c.id !== r.char), keeper = others[(r.round * 3 + r.seed % 7) % others.length].id
  const card = cur && !drag && fuse === null && <div class={'inspect ' + (at >= .45 ? 'atl' : 'atr')}><button class="x" aria-label="Close" onClick={() => setSel(null)}><Icon k="close" /></button><ItemCard d={cur} i={i} />
          {links.size > 0 && <div class="ties"><b>Touches</b>{[...links].map(([u, l]) => <span key={u}>{r.bag.find(b => b.uid === u)?.def.name}: {l}</span>)}</div>}
          <div class="acts">{o ? <><button class="cta" disabled={!!check(r, { t: 'buy', i: (sel as any).i })} onClick={() => { g.try({ t: 'buy', i: (sel as any).i }); setSel(null) }}>{check(r, { t: 'buy', i: (sel as any).i }) ?? <>Buy for {priceOf(r, o)} {o.blood ? 'max health' : 'gold'}</>}</button><button aria-pressed={!!o.locked} onClick={() => g.try({ t: 'lock', i: (sel as any).i })}>{o.locked ? 'Kept' : 'Keep on reroll'}</button></> : i && <>
            <button class="cta" disabled={!!check(r, { t: 'upgrade', uid: i.uid })} onClick={() => g.try({ t: 'upgrade', uid: i.uid })}>{i.level >= MAX_LEVEL ? 'Level 4 is the limit' : `Upgrade for ${upgradeCost(r, i)}`}</button>
            <button onClick={() => { setFuse(i.uid); setSel(null) }}>Fuse</button>{r.bag.some(b => b.uid === i.uid) ? <button onClick={() => { g.try({ t: 'stash', uid: i.uid }); setSel(null) }}>Stash</button> : <button onClick={() => { const p = Math.max(0, r.slots - i.def.size); g.try({ t: 'move', uid: i.uid, pos: p }); setSel(null) }}>Place</button>}<button onClick={() => { g.try({ t: 'sell', uid: i.uid }); setSel(null) }}>Sell for {sellValue(r, i)}</button></>}</div></div>
  const tileCls = (u: number) => (sel?.kind === 'own' && sel.uid === u ? 'sel ' : '') + (links.has(u) ? 'link ' : '') + (fuse !== null && fuse !== u ? 'pick ' : '')
  const priceTag = (s: typeof r.shop[0], k: number) => <button class={'tag ' + (check(r, { t: 'buy', i: k }) ? 'poor' : '')} aria-label={`Buy ${s.def.name} for ${priceOf(r, s)}`} onClick={() => { g.try({ t: 'buy', i: k }); setSel(null) }}><Icon k={s.blood ? 'heart' : 'gold'} s={15} />{priceOf(r, s)}</button>
  return <Table cls="shop" seed={r.seed} left={<Dial />}
    right={<><button class="ib" aria-label="Menu" onClick={() => { g.saveRun(true); g.go('menu') }}><Icon k="gear" s={24} /></button><button onClick={() => setSheet('graph')}>Study</button><button onClick={() => setSheet('foe')}>Rivals</button>{r.mode === 'practice' && <button onClick={() => setSheet('conjure')}>Conjure</button>}</>}
    top={<><button class="pod" disabled={!!check(r, { t: 'reroll' })} onClick={() => { g.try({ t: 'reroll' }); setSel(null) }} aria-label={`Reroll for ${rerollCost(r)} gold`}><Svg html={orbSvg()} box="0 0 100 100" /><b>Reroll <Icon k="gold" s={14} />{rerollCost(r)}</b></button><Medals half={0} auras={r.laws} /><div class="face"><Portrait char={keeper} /></div><Medals half={1} auras={r.laws} /><button class="pod gate" onClick={fight} disabled={!!g.busy}><Svg html={gateSvg()} box="0 0 100 100" /><b>{g.busy && g.busy !== 'settle' ? 'Waiting' : 'Fight'}</b><small>{foe.name}{ready ? '' : ', shopping'}</small></button></>}
    upper={<div class="goods" data-zone={drag?.src.kind === 'own' ? 'sell' : 'offers'} style={{ '--n': Math.max(10, total) }}>{r.shop.map((s, k) => <div key={s.def.id + k} class={'good ' + (s.sold ? 'gone' : '')} style={{ '--w': s.def.size }}>{!s.sold && <><Tile d={s.def} cls={sel?.kind === 'offer' && sel.i === k ? 'sel' : ''} role="button" tabIndex={0} aria-label={s.def.name} onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap({ kind: 'offer', i: k }) } }} onPointerDown={(e: any) => down(e, { kind: 'offer', i: k }, s.def)} />{s.locked && <span class="kept"><Icon k="lock" s={13} /></span>}{priceTag(s, k)}{s.discount && <small class="deal">sale</small>}</>}</div>)}
      {drag?.src.kind === 'own' && <div class={'sellzone ' + (drag.zone === 'sell' ? 'hot' : '')}>Sell for {sellValue(r, own(drag.src.uid)!)} gold</div>}</div>}
    middle={<div class="mid">{card || (fuse !== null ? <div class="inspect atr fusing"><h3>Fuse {own(fuse)?.def.name}</h3><p>Tap a second item. This item's body stays and gains the other's abilities, up to four. The other is used up.</p><button onClick={() => setFuse(null)}>Cancel</button></div> : <ul class="brief">{r.shop.map((s, k) => !s.sold && <li key={s.def.id} style={{ '--rc': RARITY_COLOR[s.def.rarity] }}><button class="txt" onClick={() => tap({ kind: 'offer', i: k })}><b>{s.def.name}</b> <small>{RARITIES[s.def.rarity]} {CAT_NAME[s.def.cat].toLowerCase()}</small>{describe(s.def).map(t => <Rules key={t} text={t} />)}</button></li>)}</ul>)}</div>}
    lower={<div ref={board} data-zone="board" onClick={slotTap as any}><Board items={preview} slots={r.slots} cls={drag ? 'drop' : ''} render={(b, style) => <div class={'cell ' + (b.uid === -9 || (drag?.src.kind === 'own' && drag.src.uid === b.uid) ? 'ghost' : '')} style={style} key={b.uid}><Tile d={b.def} i={b} cls={tileCls(b.uid)} role="button" tabIndex={0} aria-label={b.def.name} onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap({ kind: 'own', uid: b.uid }) } if (e.key === 'ArrowLeft') g.try({ t: 'move', uid: b.uid, pos: b.pos - 1 }); if (e.key === 'ArrowRight') g.try({ t: 'move', uid: b.uid, pos: b.pos + 1 }); if (e.key === 'Delete') g.try({ t: 'sell', uid: b.uid }) }} onPointerDown={(e: any) => down(e, { kind: 'own', uid: b.uid }, b.def)} /></div>} /></div>}
    bottom={<><div class={'pod chest ' + (drag?.zone === 'stash' ? 'hot' : '')} data-zone="stash"><Svg html={chestSvg()} box="0 0 100 100" /><div class="stash">{Array.from({ length: CONFIG.stash }, (_, k) => { const s = r.stash[k]; return <div class="sslot" key={k}>{s && <Tile d={s.def} i={s} cls={tileCls(s.uid)} role="button" aria-label={s.def.name} onPointerDown={(e: any) => down(e, { kind: 'own', uid: s.uid }, s.def)} />}</div> })}</div></div><Medals half={0} char={r.char} auras={r.boons} /><div class="face"><Portrait char={r.char} /><span class="plate">{fmt(maxHp(r))} health</span></div><Medals half={1} char={r.char} auras={r.boons} /><button class="pod purse" onClick={() => setSheet('bank')} aria-label={`${r.gold} gold. Open the counting house`}><Svg html={purseSvg()} box="0 0 100 100" /><b><Icon k="gold" s={16} />{r.gold}</b><small>+{income(r) + interest(r)}</small></button></>}>
    {drag && <div class="ghosttile" style={{ width: drag.w, height: drag.h, left: drag.x - drag.w / 2, top: drag.y - drag.h / 2 }}><Tile d={drag.d} /></div>}
    {g.busy && g.busy !== 'settle' && <div class="waiting">{g.busy}</div>}
    {sheet === 'bank' && <Bank onClose={() => setSheet('')} />}{sheet === 'graph' && <Study onClose={() => setSheet('')} />}{sheet === 'foe' && <FoeSheet onClose={() => setSheet('')} />}{sheet === 'conjure' && <Conjure onClose={() => setSheet('')} />}
    {sheet === 'fuse' && fuse !== null && mate !== null && own(fuse) && own(mate) && <FusePreview a={own(fuse)!} b={own(mate)!} onClose={(done, swap) => { if (swap) { const f = fuse; setFuse(mate); setMate(f); return } setSheet(''); setMate(null); if (done) setFuse(null) }} />}
  </Table>
}
function FusePreview({ a, b, onClose }: { a: ItemInst; b: ItemInst; onClose: (done: boolean, swap?: boolean) => void }) {
  const r = game.run!, d = fuseDefs(a.def, b.def), act = { t: 'fuse', a: a.uid, b: b.uid } as const, e = check(r, act)
  return <Sheet title="Fusion" onClose={() => onClose(false)}>{d ? <ItemCard d={d} i={{ ...a, def: d, level: Math.max(a.level, b.level), pow: Math.max(a.pow, b.pow), spd: Math.max(a.spd, b.spd), crit: Math.max(a.crit, b.crit) }} /> : <p>These two have nothing to add to each other.</p>}<div class="acts"><button class="cta" disabled={!!e || !d} onClick={() => { game.try(act); onClose(true) }}>{e ?? `Fuse for ${fuseCost(r, a, b)} gold`}</button><button onClick={() => onClose(false, true)}>Swap which body is kept</button></div></Sheet>
}
function Bank({ onClose }: { onClose: () => void }) {
  const g = useGame(), r = g.run!, od = odds(r), tot = od.reduce((a, b) => a + b, 0)
  return <Sheet title="Counting house" onClose={onClose}><div class="ledger"><p><span>Wages next round</span><b>+{income(r)}</b></p><p><span>Interest: 1 per {CONFIG.interestPer} gold left after the fight</span><b>+{interest(r)}</b></p><p><span>A win pays {CONFIG.winGold}, a loss {CONFIG.lossGold}</span><b /></p>{r.bonds.map((b, k) => <p key={k}><span>Payout in {b.rounds} round{b.rounds > 1 ? 's' : ''}</span><b>+{b.amt}</b></p>)}{r.loan && <p class="bad"><span>Loan, {r.loan.rounds} payment{r.loan.rounds > 1 ? 's' : ''} left</span><b>-{r.loan.due}</b></p>}</div>
    <div class="acts col"><button disabled={!!check(r, { t: 'expand' })} onClick={() => g.try({ t: 'expand' })}>Add a slot for {expandCost(r)} gold ({r.slots} of {CONFIG.maxSlots})</button><button disabled={!!check(r, { t: 'bond' })} onClick={() => g.try({ t: 'bond' })}>Buy a bond: {CONFIG.bondCost} now, {CONFIG.bondPays} back in {CONFIG.bondRounds} rounds</button><button disabled={!!check(r, { t: 'loan' })} onClick={() => g.try({ t: 'loan' })}>Take a loan: {CONFIG.loanGives} now, repay {CONFIG.loanDue} a round for {CONFIG.loanRounds} rounds</button>{r.mode === 'practice' && <button onClick={() => g.practiceGold()}>Practice: add 200 gold</button>}</div>
    <h3>Shop odds this round</h3><div class="odds">{od.map((w, k) => w > 0 && <span key={k} style={{ '--rc': RARITY_COLOR[k] }}><i style={{ width: `${w / tot * 100}%` }} />{RARITIES[k]} <b>{Math.round(w / tot * 100)}%</b></span>)}</div></Sheet>
}
export function Study({ onClose, items, title = 'Your board' }: { onClose: () => void; items?: Placed[]; title?: string }) {
  const r = game.run, bag = [...(items ?? r!.bag)].sort((a, b) => a.pos - b.pos), G = buildGraph(bag), n = bag.length, [pick, setPick] = useState<number | null>(null)
  const s = r && !items ? sideOf(r, '') : null, e = s ? estimate(s.items, s.slots, s.gold, s.hp, s.auras, s.wins) : null
  const X = (i: number) => n < 2 ? 160 : 160 - Math.cos(Math.PI * i / (n - 1)) * 128, Y = (i: number) => n < 2 ? 60 : (n < 4 ? 40 : 158) - Math.sin(Math.PI * i / (n - 1)) * (n < 4 ? 0 : 104)
  const col = { trigger: '#ff8d6b', resource: '#e8c87a', boost: '#e07ae6', position: '#7cc7df' }, sel = pick === null ? G.edges : G.edges.filter(x => x.from === pick || x.to === pick)
  return <Sheet title={title} onClose={onClose}><p>{summarize(bag)}</p>
    {n > 0 && <svg viewBox={n < 4 ? "0 0 320 130" : "0 0 320 250"} class="graph">{sel.map((x, k) => { const a = [X(x.from), Y(x.from)], b = [X(x.to), Y(x.to)], mx = (a[0] + b[0]) / 2 + (a[1] - b[1]) * .22, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * .22 + 30; return <g key={k}><path d={`M${a[0]} ${a[1]}Q${mx} ${my} ${b[0]} ${b[1]}`} fill="none" stroke={col[x.kind]} stroke-width={pick === null ? 1.4 : 2.2} opacity={pick === null ? .6 : 1} marker-end="url(#ah)" />{pick !== null && <text x={mx * .5 + (a[0] + b[0]) / 4} y={my * .5 + (a[1] + b[1]) / 4} class="el">{x.label}</text>}</g> })}<defs><marker id="ah" viewBox="0 0 8 8" refX="17" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#efe4cc" /></marker></defs>{bag.map((b, i) => <g key={b.uid} transform={`translate(${X(i) - 18} ${Y(i) - 18})`} onClick={() => setPick(pick === i ? null : i)} class={'gn ' + (pick === i ? 'on' : '')}><circle cx="18" cy="18" r="21" /><svg width="36" height="36" viewBox="0 0 64 64" dangerouslySetInnerHTML={{ __html: itemSvg(b.def) }} /></g>)}</svg>}
    <p class="key"><span style={{ '--c': col.trigger }}>sets off</span><span style={{ '--c': col.resource }}>feeds</span><span style={{ '--c': col.boost }}>boosts</span><span style={{ '--c': col.position }}>needs position</span></p>
    {G.loops.length > 0 && <div class="ties"><b>Feedback loops</b>{G.loops.map((l, k) => <span key={k}>{l.map(i => bag[i].def.name).join(' → ')}</span>)}</div>}
    {G.missing.length > 0 && <div class="ties warn"><b>Loose ends</b>{G.missing.slice(0, 5).map(m => <span key={m}>{m}</span>)}</div>}
    {r?.mode === 'practice' && !items && <Bench />}
    {e && <><h3>Rough estimate per second</h3><div class="ledger"><p><span>Direct damage</span><b>{fmt(e.dmg)}</b></p><p><span>Poison and burn</span><b>{fmt(e.dot)}</b></p><p><span>Healing and shield</span><b>{fmt(Math.max(0, e.def))}</b></p><p><span>Your health this round</span><b>{fmt(maxHp(r!))}{maxHp(r!) !== baseHp(r!.round) ? ` (base ${fmt(baseHp(r!.round))})` : ''}</b></p></div><p class="dim">An average over a 14 second fight that ignores the enemy. Real fights will differ.</p></>}
  </Sheet>
}
/** Practice only: real simulated fights against reference boards for this round. */
function Bench() {
  const g = useGame(), r = g.run!, [res, set] = useState<string>(''), [on, setOn] = useState(false)
  const test = async () => { setOn(true); try { const o = await g.pool.call<{ win: number; n: number; time: number }>({ t: 'odds', a: sideOf(r, 'You'), laws: r.laws, round: r.round }, true); set(`Won ${Math.round(o.win * 100)}% of ${o.n} test fights, averaging ${o.time.toFixed(1)}s.`) } catch { set('The test could not run.') } setOn(false) }
  const order = async () => { setOn(true); try { const a = await g.pool.call<any>({ t: 'layout', run: r }, true); if (a) { g.try(a); set('Moved to a stronger order.') } else set('No better order found in 60 tries.') } catch { set('The search could not run.') } setOn(false) }
  return <><h3>Test bench</h3><div class="acts"><button class="cta" disabled={on} onClick={test}>Test this board</button><button disabled={on} onClick={order}>Look for a better order</button></div><p role="status">{on ? 'Running fights' : res}</p></>
}
function FoeSheet({ onClose }: { onClose: () => void }) {
  const r = game.run!, f = game.foe(), p = persona(f.persona), l = game.lobby!
  const met = r.history.filter(h => h.foe === f.name)
  return <Sheet title={f.name} onClose={onClose}><div class="foehead"><Portrait char={f.run.char} /><div><h3>{p.name}</h3><p>{p.blurb}</p><p class="dim">{f.run.wins} wins, {f.run.losses} losses. Trading as {character(f.run.char).name}.</p></div></div>
    {met.length > 0 ? <p>You have met {met.length} time{met.length > 1 ? 's' : ''}: {met.map(h => h.result === 1 ? 'won' : h.result === 0 ? 'lost' : 'drew').join(', ')}. This is the board they brought in round {met[met.length - 1].round}.</p> : <p>You have not met yet, so their board is unknown until the fight.</p>}
    {met.length > 0 && (() => { const q = game.replays.find(x => x.b.name === f.name); return q ? <Board items={q.b.items} slots={q.b.slots} /> : null })()}
    <h3>The table</h3><table><tbody>{[{ name: 'You', w: r.wins, l: r.losses }, ...l.rivals.map(v => ({ name: v.name, w: v.run.wins, l: v.run.losses }))].sort((a, b) => b.w - a.w).map(v => <tr key={v.name} class={v.name === 'You' ? 'me' : ''}><td>{v.name}</td><td>{v.w} won</td><td>{v.l} lost</td></tr>)}</tbody></table><p class="dim">Rivals get the same wages, odds and prices as you. They cannot see your board while they shop.</p></Sheet>
}
function Conjure({ onClose }: { onClose: () => void }) {
  const [rar, setR] = useState(2), [cat, setC] = useState('')
  return <Sheet title="Conjure an item" onClose={onClose}><p>Practice only. Conjured items appear free in the shop.</p><label>Rarity<select id="cj-r" value={rar} onChange={e => setR(+(e.target as HTMLSelectElement).value)}>{RARITIES.map((x, k) => <option value={k} key={x}>{x}</option>)}</select></label><label>Category<select id="cj-c" value={cat} onChange={e => setC((e.target as HTMLSelectElement).value)}><option value="">Any</option>{CATS.map(c => <option value={c} key={c}>{CAT_NAME[c]}</option>)}</select></label><div class="acts"><button class="cta" onClick={() => game.conjure({ rarity: rar, cat: (cat || undefined) as any })}>Conjure</button><button onClick={onClose}>Done</button></div></Sheet>
}
