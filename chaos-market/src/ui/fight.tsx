import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { game, useGame } from './game'
import { Backdrop, Board, Icon, ItemCard, Portrait, Sheet, Svg, Tile } from './bits'
import { Dial, Medals, Ribbon, Table } from './table'
import { chestSvg, purseSvg } from './art'
import { CHARACTERS } from '../core/characters'
import { sideOf } from '../core/run'
import { fmt } from '../core/describe'
import { CombatResult, ItemReport, LogRow, wardAt, wardSecs } from '../core/combat'
import { analyse, itemName } from '../ai/analysis'
import { summarize } from '../ai/graph'
import { Element, SideInput } from '../core/types'
import { Fx } from './fx'
import { sfx } from './audio'
import { Study } from './shop'
import { encodeShare } from './store'

const RUN_CHAR = () => game.run?.char ?? 'merchant'
const lawsOf = (s: SideInput) => { const w = game.run?.laws ?? []; return s.auras.filter(a => !CHARACTERS.some(c => c.id === a.id)).map(a => ({ ...a, mods: w.find(l => l.id === a.id)?.mods })) }
const charOf = (s: SideInput, d: string) => s.auras.find(a => CHARACTERS.some(c => c.id === a.id))?.id ?? d
export function Versus() {
  const g = useGame(), r = g.run!, v = g.foe(), b = v.board!, [see, setSee] = useState<any>(null), mine = sideOf(r, 'You')
  const row = (items: any[], slots: number) => <Board items={items} slots={slots} render={(x, s) => <div class="cell" style={s} key={x.uid}><Tile d={x.def} i={x} role="button" aria-label={x.def.name} onClick={() => setSee(x)} /></div>} />
  return <Table cls="versus" seed={r.seed} left={<Dial />} right={<button class="cta big" onClick={() => g.fightNow()}>Begin</button>}
    top={<><div class="pod"><Svg html={chestSvg('#7a2433')} box="0 0 100 100" /></div><Medals half={0} char={v.run.char} auras={lawsOf(b)} /><div class="face"><Portrait char={v.run.char} /></div><Medals half={1} char={v.run.char} auras={lawsOf(b)} /><div class="pod"><Svg html={purseSvg()} box="0 0 100 100" /><b><Icon k="gold" s={14} />{b.gold}</b></div></>}
    upper={<div class="reveal">{row(b.items, b.slots)}</div>} lower={row(r.bag, r.slots)}
    middle={<div class="mid vsline"><h2>{v.name}</h2><p>{summarize(b.items)}</p><p class="dim">{fmt(b.hp)} health against your {fmt(mine.hp)}. Tap any item to read it.</p></div>}
    bottom={<><div class="pod"><Svg html={chestSvg()} box="0 0 100 100" /></div><Medals half={0} char={r.char} auras={lawsOf(mine)} /><div class="face"><Portrait char={r.char} /></div><Medals half={1} char={r.char} auras={lawsOf(mine)} /><div class="pod"><Svg html={purseSvg()} box="0 0 100 100" /><b><Icon k="gold" s={14} />{r.gold}</b></div></>}>
    {see && <Sheet onClose={() => setSee(null)}><ItemCard d={see.def} i={see} /></Sheet>}</Table>
}

const SPEEDS = [.5, 1, 2, 4]
const COL: Record<string, string> = { dmg: '#ffd9c7', crit: '#ffd23e', poisonDmg: '#b9ea4c', burnDmg: '#ff9a4d', heal: '#8ff08a', shield: '#bfe4f7', gold: '#f2c14e', energy: '#ffee7a', ward: '#cfe0ff', storm: '#e6a0a0' }
export function FightView() {
  const g = useGame(), f = g.fight!, R = f.result, root = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), [speed, setSpeed] = useState(g.settings.speed), [paused, setPaused] = useState(false), [done, setDone] = useState(false), [see, setSee] = useState<{ d: any; i: any } | null>(null)
  const ctl = useRef({ t: 0, speed, paused, skip: false, seek: -1 }); ctl.current.speed = speed; ctl.current.paused = paused || !!see
  const temps = useMemo(() => [0, 1].map(s => R.items[s].filter(i => i.temp).slice(0, 6)), [R])
  useEffect(() => {
    const el = root.current!, fx = new Fx(cv.current!, g.settings.effects === 'light' || matchMedia('(prefers-reduced-motion: reduce)').matches), q = (s: string) => el.querySelector<HTMLElement>(s)
    const items = [0, 1].map(s => new Map([...el.querySelectorAll<HTMLElement>(`[data-s="${s}"]`)].map(e => [+e.dataset.i!, { e, cd: e.querySelector<HTMLElement>('.cool')!, tm: e.querySelector<HTMLElement>('.left')!, until: 0, x: 0, y: 0, last: -9, st: '' }])))
    const faces = [0, 1].map(s => ({ e: q(`.face.hud${s}`)!, x: 0, y: 0 })), bars = [0, 1].map(s => ({ hp: q(`.plaque.hud${s} .hp i`)!, lag: q(`.hud${s} .hp u`)!, sh: q(`.hud${s} .hp b`)!, tx: q(`.hud${s} .hp span`)!, rs: q(`.hud${s} .res`)!, was: '' }))
    const ward = wardSecs(Math.max(f.a.round ?? 1, f.b.round ?? 1)), wtx = q('.wardt')!, clock = q('.clock')!, prog = q('.scrub') as HTMLInputElement
    const measure = () => { fx.size(); const o = cv.current!.getBoundingClientRect(); for (const m of items) for (const v of m.values()) { const b = v.e.getBoundingClientRect(); v.x = b.left + b.width / 2 - o.left; v.y = b.top + b.height / 2 - o.top } for (const v of faces) { const b = v.e.getBoundingClientRect(); v.x = b.left + b.width / 2 - o.left; v.y = b.top + b.height / 2 - o.top } }
    measure(); const ro = new ResizeObserver(measure); ro.observe(el)
    const elem = (s: number, i: number): Element => R.items[s].find(x => x.idx === i)?.def.element ?? 'arcane'
    let li = 0, prev = performance.now(), raf = 0, end = 0, seen = 0
    const pulse = (s: number, i: number, k: string, t: number) => { const v = items[s].get(i); if (!v || t - v.last < 90) return; v.last = t; v.e.animate(k === 'act' ? [{ transform: 'none', zIndex: 4 }, { transform: `translateY(${s ? -5 : 5}%) scale(.97)`, offset: .2 }, { transform: `translateY(${s ? 17 : -17}%) scale(1.08)`, filter: 'brightness(1.7)', offset: .45, zIndex: 4 }, { transform: 'none', zIndex: 4 }] : [{ filter: 'none' }, { filter: 'brightness(1.8)' }, { filter: 'none' }], { duration: k === 'act' ? 300 / Math.max(1, ctl.current.speed * .7) : 190, easing: 'ease-out' }) }
    const play = (r: LogRow, now: number) => {
      const [, k, s, src, amt, ts, ti] = r, from = items[s].get(src) ?? faces[s], foe = faces[1 - s], me = faces[s], E = elem(s, src), big = Math.min(3, Math.log10(1 + amt) / 1.6)
      switch (k) {
        case 'act': pulse(s, src, 'act', now); { const v = items[s].get(src); if (v) fx.flash(v, E) } break
        case 'dmg': case 'crit': fx.shoot(from, foe, E, 'dmg', big, () => { fx.slash(foe, k === 'crit' ? '#ffd23e' : '#ffffff', big); fx.burst(foe, E, k === 'crit' ? 18 : 7, E === 'frost' ? 'shard' : 'spark'); fx.num(foe, (k === 'crit' ? 'CRIT ' : '') + '-' + fmt(amt), COL[k], k === 'crit' ? 25 : 15 + big * 3); if (g.settings.shake && amt > R.maxHp[1 - s] * .06) fx.shake = 9; sfx(k === 'crit' ? 'crit' : E === 'lightning' ? 'zap' : 'hit') }); break
        case 'poisonDmg': case 'burnDmg': fx.burst(foe, k === 'poisonDmg' ? 'poison' : 'fire', 6, k === 'poisonDmg' ? 'cloud' : 'rise'); fx.num(foe, '-' + fmt(amt), COL[k], 15); break
        case 'storm': if (Math.random() < .5) fx.burst(foe, 'blood', 5, 'rise'); fx.num(foe, fmt(amt), COL.storm, 13); break
        case 'ward': fx.ring(me, '#cfe0ff', 44); if (amt > 0 && ts >= 0) fx.num(foe, fmt(amt), COL.ward, 14); break
        case 'heal': fx.burst(me, 'nature', 6, 'rise'); fx.num(me, '+' + fmt(amt), COL.heal, 15); sfx('heal'); break
        case 'shield': fx.ring(me, '#bfe4f7', 46); fx.num(me, '+' + fmt(amt), COL.shield, 14); sfx('shield'); break
        case 'break': fx.burst(me, 'frost', 16, 'shard'); sfx('brk'); break
        case 'poison': case 'burn': { const tgt = ts === s ? me : foe; fx.shoot(from, tgt, k === 'poison' ? 'poison' : 'fire', k, .6, () => fx.burst(tgt, k === 'poison' ? 'poison' : 'fire', 5, 'cloud')); sfx(k); break }
        case 'freeze': case 'silence': case 'slow': { const v = items[ts]?.get(ti); if (v) { v.until = R.log[li][0] + amt; fx.burst(v, k === 'freeze' ? 'frost' : k === 'slow' ? 'time' : 'void', 10, k === 'freeze' ? 'shard' : 'cloud'); fx.ring(v, k === 'freeze' ? '#8fe3ff' : '#4fd6c8', 30) } if (k === 'freeze') sfx('freeze'); break }
        case 'haste': case 'charge': case 'buff': case 'repeat': { const v = items[ts]?.get(ti); if (v) { pulse(ts, ti, 'x', now); fx.ring(v, k === 'buff' ? '#e07ae6' : '#f2b878', 24) } break }
        case 'gold': fx.num(from, '+' + fmt(amt), COL.gold, 15); fx.burst(from, 'holy', 4, 'rise'); sfx('gold'); break
        case 'energy': fx.burst(from, 'lightning', 3, 'rise'); break
        case 'souls': fx.burst(me, 'shadow', 5, 'rise'); sfx('soul'); break
        case 'summon': fx.burst(items[ts]?.get(ti) ?? from, 'shadow', 14, 'cloud'); sfx('summon'); break
        case 'destroy': { const v = items[ts]?.get(ti); if (v) fx.burst(v, 'fire', 24, 'shard'); sfx('boom'); break }
        case 'saturate': break
      }
    }
    const paint = (t: number) => {
      const S = R.snaps, k = Math.min(S.length - 1, Math.max(0, Math.floor(t / .2))), a = S[k], b = S[Math.min(S.length - 1, k + 1)], m = Math.min(1, Math.max(0, (t - a.t) / Math.max(.05, b.t - a.t)))
      for (const s of [0, 1]) {
        const x = a.s[s], y = b.s[s], hp = x[0] + (y[0] - x[0]) * m, mx = x[1], B = bars[s]
        B.hp.style.transform = B.lag.style.transform = `scaleX(${Math.max(0, hp / mx)})`; B.sh.style.transform = `scaleX(${Math.min(1, x[2] / mx)})`; const tx = `${fmt(Math.ceil(hp))}${x[2] >= 1 ? ` +${fmt(x[2])}` : ''}`; if (B.tx.textContent !== tx) B.tx.textContent = tx
        const rs = ([['poison', x[3]], ['burn', x[4]], ['energy', x[5]], ['souls', x[6]], ['gold', x[7]]] as const).map(([n, v]) => v >= .5 ? `${n}:${fmt(v)}` : '').join('|')
        if (rs !== B.was) { B.was = rs; for (const c of B.rs.children as any) { const v = rs.split('|').find(z => z.startsWith(c.dataset.k + ':')); c.hidden = !v; if (v) c.lastChild.textContent = v.split(':')[1] } }
        for (const [i, v] of items[s]) { const c = a.p[s][i], c2 = b.p[s][i]; const st = c === undefined || c < 0 ? 'dead' : c >= 4 ? 'off' : c >= 2 ? 'ice' : ''; if (st !== v.st) { v.st = st; v.e.dataset.st = st } if (st !== 'dead') { const p = c % 2, p2 = c2 === undefined || c2 < 0 ? p : c2 % 2, z = p2 >= p ? p + (p2 - p) * m : p + (1 - p) * m; v.cd.style.transform = `translateY(${-z * 100}%)` }
          if (st === 'ice' || st === 'off') { const q = Math.max(0, v.until - t).toFixed(1); if (v.tm.textContent !== q) v.tm.textContent = q } }
      }
      clock.textContent = t.toFixed(1); clock.classList.toggle('storm', t > 30); const wt = t > 30 ? 'closing' : t >= ward ? 'full damage' : `${Math.round(wardAt(t, ward) * 100)}% damage`; if (wtx.textContent !== wt) wtx.textContent = wt; prog.value = String(Math.round(t * 10))
    }
    const loop = (now: number) => {
      const dt = Math.min(.05, (now - prev) / 1000), c = ctl.current; prev = now
      if (c.seek >= 0) { c.t = c.seek; c.seek = -1; li = R.log.findIndex(r => r[0] > c.t); if (li < 0) li = R.log.length; fx.clear(); end = 0; if (seen) { seen = 0; setDone(false) } }
      if (c.skip) { c.t = R.time; li = R.log.length; fx.clear() }
      // Very short fights are played back slower so they can be followed. The result is already fixed.
      if (!c.paused) c.t = Math.min(R.time, c.t + dt * c.speed * Math.max(.4, Math.min(1, R.time / 11)))
      let n = 0
      // Keep the picture legible: at most a dozen effects start per frame, whatever the build is doing.
      while (li < R.log.length && R.log[li][0] <= c.t) { if (n++ < (fx.light ? 6 : 12)) play(R.log[li], now); li++ }
      paint(c.t); fx.frame(c.paused ? 0 : dt * Math.min(2, Math.max(1, c.speed)))
      if (c.t >= R.time) { if (!end) { end = now; for (const s of [0, 1]) if (R.hp[s] <= 0) { fx.burst(faces[s], 'fire', 60, 'shard'); fx.ring(faces[s], '#ffb84d', 120); fx.shake = g.settings.shake ? 16 : 0; sfx('boom') } } if (!seen && (c.skip || now - end > 650)) { seen = 1; setDone(true) } }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [f])
  const bar = (s: number) => <div class={'hud' + s + ' plaque'}><div class="hp"><u /><i /><b /><em>{(s ? f.b : f.a).name}</em><span /></div><div class="res">{['poison', 'burn', 'energy', 'souls', 'gold'].map(k => <span data-k={k} hidden key={k} class={'k-' + k} title={k}><Icon k={k} s={15} /><em /></span>)}</div></div>
  const panel = (s: number, side: SideInput, char: string) => <><div class="pod"><Svg html={chestSvg(s ? '#7a2433' : '#2f4f86')} box="0 0 100 100" /></div><Medals half={0} char={char} auras={lawsOf(side)} /><div class={`face hud${s}`}><Portrait char={char} /></div><Medals half={1} char={char} auras={lawsOf(side)} /><div class="pod"><Svg html={purseSvg()} box="0 0 100 100" /></div></>
  const row = (s: 0 | 1, side: SideInput) => { const sorted = [...side.items].sort((a, b) => a.pos - b.pos); return <><Board items={sorted} slots={side.slots} render={(b, st) => <div class="cell" style={st} key={b.uid} data-s={s} data-i={sorted.indexOf(b)} onClick={() => setSee({ d: b.def, i: b })}><Tile d={b.def} i={b} /><span class="clip"><span class="cool" /></span><span class="left" /></div>} /><div class="temps">{temps[s].map(t => <div class="cell" key={t.idx} data-s={s} data-i={t.idx} data-st="dead"><Tile d={t.def} /><span class="clip"><span class="cool" /></span><span class="left" /></div>)}</div></> }
  const verdict = R.winner === -1 ? 'Draw' : f.replay && f.a.name !== 'You' ? `${R.winner ? f.b.name : f.a.name} wins` : R.winner === 0 ? 'Victory' : 'Defeat'
  return <div ref={root} class="fightroot"><Table cls="fight" seed={game.run?.seed ?? 3} left={<div class="clockface"><span class="clock">0.0</span><small class="wardt" /></div>}
    right={<><button onClick={() => { const n = SPEEDS[(SPEEDS.indexOf(speed) + 1) % 4]; setSpeed(n); g.set({ speed: n }) }} aria-label={`Speed ${speed} times`}>{speed}×</button><button onClick={() => setPaused(!paused)}>{paused ? 'Play' : 'Pause'}</button><button onClick={() => { ctl.current.skip = true; setPaused(false) }}>Skip</button></>}
    top={<>{panel(1, f.b, charOf(f.b, f.foeChar ?? 'gambler'))}{bar(1)}</>} upper={row(1, f.b)} lower={row(0, f.a)} bottom={<>{bar(0)}{panel(0, f.a, charOf(f.a, RUN_CHAR()))}</>} middle={<div class="mid gap" />}>
    <canvas ref={cv} class="fx" /><input class="scrub" type="range" min="0" max={Math.round(R.time * 10)} aria-label="Time" onInput={e => { ctl.current.skip = false; ctl.current.seek = +(e.target as HTMLInputElement).value / 10 }} />
    {done && <div class="verdict"><Ribbon text={verdict} win={R.winner === -1 ? null : R.winner === 0} /><button class="cta big" onClick={() => g.finishFight()}>{f.replay ? 'Done' : 'See what happened'}</button></div>}
    {see && <Sheet onClose={() => setSee(null)}><ItemCard d={see.d} i={see.i} /></Sheet>}</Table></div>
}

function Spark({ a, b, t }: { a: number[]; b: number[]; t: number | null }) {
  const cum = (x: number[]) => { let s = 0; return x.map(v => s += v) }, A = cum(a), B = cum(b), m = Math.max(1, ...A, ...B), n = Math.max(2, A.length), lg = m > 2e4 ? (v: number) => Math.log1p(v) / Math.log1p(m) : (v: number) => v / m
  const P = (x: number[]) => 'M0 90' + x.map((v, i) => `L${(i + 1) / n * 300} ${90 - lg(v) * 82}`).join('')
  return <figure class="spark"><svg viewBox="0 0 300 92" preserveAspectRatio="none"><path d={P(B)} fill="none" stroke="#e2574c" stroke-width="2.5" vector-effect="non-scaling-stroke" /><path d={P(A)} fill="none" stroke="#e8c87a" stroke-width="2.5" vector-effect="non-scaling-stroke" />{t !== null && <path d={`M${t / n * 300} 0V92`} stroke="#efe4cc" stroke-dasharray="3 4" vector-effect="non-scaling-stroke" />}</svg><figcaption><span class="ya">You {fmt(A[A.length - 1] ?? 0)}</span><span class="yb">Them {fmt(B[B.length - 1] ?? 0)}</span><span>total damage over {n}s{m > 2e4 ? ', log scale' : ''}</span></figcaption></figure>
}
const COLS: [string, keyof ItemReport][] = [['dmg', 'dmg'], ['heal', 'heal'], ['shield', 'shield'], ['poison', 'poison'], ['burn', 'burn'], ['energy', 'energy'], ['souls', 'souls'], ['gold', 'gold'], ['time', 'haste'], ['freeze', 'control']]
const COLN: Record<string, string> = { dmg: 'damage', heal: 'healing', shield: 'shield', poison: 'poison applied', burn: 'burn applied', energy: 'energy', souls: 'souls', gold: 'gold', time: 'seconds of haste and charge given', freeze: 'seconds of control' }
function Breakdown({ R, s }: { R: CombatResult; s: 0 | 1 }) {
  const all = R.items[s].filter(i => !i.temp), tm = R.items[s].filter(i => i.temp)
  if (tm.length) all.push({ ...tm[0], name: 'Summons', aura: true, dmg: tm.reduce((a, x) => a + x.dmg, 0), acts: tm.reduce((a, x) => a + x.acts, 0), idx: -50 })
  const list = all.filter(i => !i.aura || COLS.some(([, k]) => (i[k] as number) > 0)).sort((a, b) => b.dmg - a.dmg || b.acts - a.acts), m = Math.max(1, ...list.map(i => i.dmg))
  return <div class="brk">{list.map(i => <div class="bi" key={i.idx}><div class="bt">{i.aura ? <span class="au"><Icon k="buff" /></span> : <Tile d={i.def} />}</div><div><b>{i.name}</b><div class="bar"><i style={{ width: `${i.dmg / m * 100}%` }} /></div><p>{COLS.filter(([, k]) => (i[k] as number) >= .5).map(([c, k]) => <span key={c} title={COLN[c]} class={'k-' + c}><Icon k={c} s={13} />{fmt(i[k] as number)}</span>)}<span class="dim">{i.acts ? `${i.acts} activations` : 'reactive'}{i.crits ? `, ${i.crits} critical` : ''}{i.growPow ? `, grew ${fmt(i.growPow)}%` : ''}</span></p></div></div>)}</div>
}
const LOGT: Record<string, (r: LogRow, R: CombatResult) => string> = {
  dmg: (r, R) => `${itemName(R, r[2], r[3])} deals ${fmt(r[4])}`, crit: (r, R) => `${itemName(R, r[2], r[3])} deals ${fmt(r[4])}, critical`, poisonDmg: r => `Poison deals ${fmt(r[4])}`, burnDmg: r => `Burn deals ${fmt(r[4])}`, storm: r => `The arena deals ${fmt(r[4])}`, ward: r => r[5] >= 0 ? `Reflected ${fmt(r[4])}` : `Reflection raised`, heal: (r, R) => `${itemName(R, r[2], r[3])} heals ${fmt(r[4])}`, shield: (r, R) => `${itemName(R, r[2], r[3])} shields ${fmt(r[4])}`, poison: (r, R) => `${itemName(R, r[2], r[3])} applies ${fmt(r[4])} poison`, burn: (r, R) => `${itemName(R, r[2], r[3])} applies ${fmt(r[4])} burn`, freeze: (r, R) => `${itemName(R, r[2], r[3])} freezes ${itemName(R, r[5], r[6])} for ${fmt(r[4])}s`, silence: (r, R) => `${itemName(R, r[2], r[3])} disables ${itemName(R, r[5], r[6])} for ${fmt(r[4])}s`, slow: (r, R) => `${itemName(R, r[2], r[3])} slows ${itemName(R, r[5], r[6])}`, gold: (r, R) => `${itemName(R, r[2], r[3])} earns ${fmt(r[4])} gold`, spend: (r, R) => `${itemName(R, r[2], r[3])} spends ${fmt(r[4])} gold`, energy: (r, R) => `${itemName(R, r[2], r[3])} makes ${fmt(r[4])} energy`, souls: r => `Gains ${fmt(r[4])} souls`, buff: (r, R) => `${itemName(R, r[2], r[3])} strengthens ${itemName(R, r[5], r[6])} by ${fmt(r[4])}`, destroy: (r, R) => `${itemName(R, r[5], r[6])} is destroyed`, summon: (r, R) => `${itemName(R, r[2], r[3])} summons`, repeat: (r, R) => `${itemName(R, r[2], r[3])} repeats ${itemName(R, r[5], r[6])}`, break: () => 'Shield breaks', self: (r, R) => `${itemName(R, r[2], r[3])} costs its owner ${fmt(r[4])} health`, haste: (r, R) => `${itemName(R, r[2], r[3])} hastes ${itemName(R, r[5], r[6])}`, charge: (r, R) => `${itemName(R, r[2], r[3])} charges ${itemName(R, r[5], r[6])} by ${fmt(r[4])}s`, saturate: () => 'A trigger reaches its limit',
}
export function Result() {
  const g = useGame(), f = g.fight!, R = f.result, [tab, setTab] = useState<'why' | 'you' | 'them' | 'log'>('why'), [flt, setFlt] = useState('all'), [st, setSt] = useState(false), A = useMemo(() => analyse(R, 0, ['You', f.b.name]), [f]), h = g.run?.history[g.run.history.length - 1]
  const log = useMemo(() => R.log.filter(r => LOGT[r[1]] && (flt === 'all' || (flt === 'you' ? r[2] === 0 : r[2] === 1))).slice(0, 700), [f, flt])
  return <div class="screen page result"><Backdrop tone="arena" seed={f.round} /><div class="col"><header class={'verd ' + (R.winner === 0 ? 'w' : R.winner === 1 ? 'l' : '')}><h1>{R.winner === 0 ? 'Victory' : R.winner === 1 ? 'Defeat' : 'Draw'}</h1><p>{A.headline}</p>{h && !g.busy && g.run && <p class="purse">{g.run.lives} {g.run.lives === 1 ? 'life' : 'lives'}, {g.run.wins} wins, {g.run.gold} gold</p>}</header>
    <nav class="tabs" role="tablist">{([['why', 'What happened'], ['you', 'Your items'], ['them', `${f.b.name}'s items`], ['log', 'Log']] as const).map(([k, n]) => <button role="tab" aria-selected={tab === k} key={k} onClick={() => setTab(k)}>{n}</button>)}</nav>
    {tab === 'why' && <><Spark a={A.dps[0]} b={A.dps[1]} t={A.turning} /><ul class="why">{A.lines.map(l => <li key={l}>{l}</li>)}</ul>{A.chains.length > 0 && <><h3>Busiest triggers</h3><ul class="chains">{A.chains.slice(0, 6).map(c => <li key={c.text}><b>{c.n}×</b> {c.text}</li>)}</ul></>}<p class="dim">Peak damage per second: you {fmt(A.peak[0].v)} at {A.peak[0].t}s, them {fmt(A.peak[1].v)} at {A.peak[1].t}s. Longest chain: {R.maxChain} triggers.</p></>}
    {tab === 'you' && <><Board items={f.a.items} slots={f.a.slots} /><Breakdown R={R} s={0} /></>}{tab === 'them' && <><p>{summarize(f.b.items)}</p><Board items={f.b.items} slots={f.b.slots} /><button onClick={() => setSt(true)}>Study this board</button><Breakdown R={R} s={1} /></>}
    {tab === 'log' && <><label>Show<select id="log-f" value={flt} onChange={e => setFlt((e.target as HTMLSelectElement).value)}><option value="all">Both sides</option><option value="you">You</option><option value="them">{f.b.name}</option></select></label><ol class="log">{log.map((r, k) => <li key={k} class={r[2] ? 'b' : 'a'}><time>{r[0].toFixed(1)}</time>{LOGT[r[1]](r, R)}</li>)}</ol>{log.length === 700 && <p class="dim">First 700 entries.</p>}</>}
    </div><footer class="foot"><button onClick={() => { game.watch(f.a, f.b, f.seed, 'result', { foeChar: f.foeChar }); game.fight = { ...game.fight!, back: 'result' } }}>Watch again</button><Share data={{ k: 'replay', a: f.a, b: f.b, seed: f.seed }} label="Copy replay" /><button class="cta" disabled={g.busy === 'settle'} onClick={() => g.next()}>{g.busy === 'settle' ? 'Rivals are finishing' : 'Continue'}</button></footer>{st && <Study title={f.b.name} items={f.b.items} onClose={() => setSt(false)} />}</div>
}
export function Share({ data, label }: { data: unknown; label: string }) {
  const [code, set] = useState('')
  return <><button onClick={async () => { const c = await encodeShare(data); try { await navigator.clipboard.writeText(c); game.say('Copied to the clipboard') } catch { set(c) } }}>{label}</button>{code && <Sheet title="Copy this code" onClose={() => set('')}><textarea id="share-code" readOnly rows={8} value={code} onFocus={e => (e.target as HTMLTextAreaElement).select()} /></Sheet>}</>
}
