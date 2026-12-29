import { useEffect, useState } from 'preact/hooks'
import { hash } from '../core/rng'
import { Action, applyAction, check, CONFIG, defaultFightSeed, lastOutcome, Mode, newRun, resolveFight, Run, sideOf } from '../core/run'
import { CombatResult, simulate } from '../core/combat'
import { SideInput } from '../core/types'
import { generateItem, GenOpts } from '../core/generator'
import { Lobby, newLobby, opponentIndex, Rival, settleRound } from '../ai/lobby'
import { Difficulty } from '../ai/agents'
import { defaultSettings, freshProfile, get, Profile, put, Replay, Save, Settings } from './store'
import { sfx, tension, volume } from './audio'
import MarketWorker from '../ai/worker?worker&inline'
import type { Msg } from '../ai/worker'
import weights from '../ai/weights.json'

export type Screen = 'menu' | 'new' | 'laws' | 'shop' | 'event' | 'versus' | 'fight' | 'result' | 'over' | 'records' | 'settings' | 'sandbox' | 'replays' | 'help'
export interface Fight { a: SideInput; b: SideInput; seed: number; result: CombatResult; round: number; foePersona?: string; foeChar?: string; replay?: boolean; back: Screen }
export const ACHIEVEMENTS: { id: string; name: string; text: string; test: (p: Profile, r: Run | null, f: CombatResult | null) => boolean }[] = [
  { id: 'first', name: 'Open for business', text: 'Win a fight.', test: p => p.fightWins >= 1 },
  { id: 'clear', name: 'Market master', text: 'Win a run.', test: p => p.runWins >= 1 },
  { id: 'clean', name: 'Not a scratch', text: 'Win a run without losing a life.', test: (_, r) => !!r && r.won && r.losses === 0 },
  { id: 'hit10k', name: 'Five figures', text: 'Deal 10,000 damage in one fight.', test: p => p.bestDamage >= 1e4 },
  { id: 'hit1m', name: 'The abacus broke', text: 'Deal 1,000,000 damage in one fight.', test: p => p.bestDamage >= 1e6 },
  { id: 'chain', name: 'One thing led to another', text: 'Set off a chain eight triggers deep.', test: p => p.bestChain >= 8 },
  { id: 'fuse', name: 'Two become one', text: 'Fuse five items.', test: p => p.fusions >= 5 },
  { id: 'common', name: 'Beneath notice', text: 'Win a fight in round 6 or later with only common items.', test: p => p.commonsWin > 0 },
  { id: 'max', name: 'Nothing left to teach it', text: 'Raise an item to level 4.', test: p => p.maxLevel >= 4 },
  { id: 'rich', name: 'Compound interest', text: 'Hold 60 gold.', test: p => p.bestGold >= 60 },
  { id: 'fast', name: 'Before the bell', text: 'Win a fight in under 5 seconds.', test: p => p.fastest > 0 && p.fastest < 5 },
  { id: 'endless', name: 'Past the last stall', text: 'Reach round 16 in Endless.', test: p => p.bestEndless >= 16 },
]

/** Worker pool. Everything heavier than one fight happens here, never on the UI thread. */
class Pool {
  private ws: Worker[] = []; private busy: number[] = []; private wait = new Map<number, { ok: (v: any) => void; no: (e: Error) => void; w: number }>(); private q: { m: any; ok: any; no: any }[] = []; private id = 1
  constructor() {
    const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1))
    for (let i = 0; i < n; i++) { const w = new MarketWorker(); this.busy.push(0); w.onmessage = e => this.done(e.data); w.onerror = () => { for (const [k, v] of this.wait) if (v.w === i) { this.wait.delete(k); this.busy[i] = 0; v.no(new Error('worker failed')) } }; w.postMessage({ id: 0, t: 'init', weights }); this.ws.push(w) }
  }
  call<T>(m: Omit<Msg, 'id'> & Record<string, unknown>, first = false): Promise<T> { return new Promise((ok, no) => { first ? this.q.unshift({ m, ok, no }) : this.q.push({ m, ok, no }); this.pump() }) }
  private pump() { for (let i = 0; i < this.ws.length && this.q.length; i++) if (!this.busy[i]) { const j = this.q.shift()!, id = this.id++; this.busy[i] = 1; this.wait.set(id, { ok: j.ok, no: j.no, w: i }); this.ws[i].postMessage({ ...j.m, id }) } }
  private done(d: any) { const w = this.wait.get(d.id); if (!w) return; this.wait.delete(d.id); this.busy[w.w] = 0; d.err ? w.no(new Error(d.err)) : w.ok(d.ok); this.pump() }
}

export class Game {
  screen: Screen = 'menu'; run: Run | null = null; lobby: Lobby | null = null
  settings: Settings = defaultSettings(); profile: Profile = freshProfile(); replays: Replay[] = []
  fight: Fight | null = null; toast: { text: string; k: number } | null = null; loaded = false; fresh: string[] = []
  aiMs = 0; effort = 1; busy = ''; undo: Run | null = null; outcome = ''
  private subs = new Set<() => void>(); private _pool: Pool | null = null; private pending = new Map<number, Promise<void>>(); private saveT: any = 0; private gen = 0
  get pool() { return this._pool ??= new Pool() }
  sub(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f) } }
  emit() { this.subs.forEach(f => f()) }
  go(s: Screen) { this.screen = s; tension(s === 'fight'); this.emit(); scrollTo(0, 0) }
  say(text: string) { this.toast = { text, k: Date.now() }; this.emit() }
  async load() {
    const [s, p, sv, rp] = await Promise.all([get<Settings>('settings'), get<Profile>('profile'), get<Save>('save'), get<Replay[]>('replays')])
    this.settings = { ...this.settings, ...s }; this.profile = { ...this.profile, ...p }; this.replays = (rp ?? []).filter(x => x.a.round) // Older recordings used shorter wards and would play out differently.
    if (sv?.run?.v === 1) { this.run = sv.run; this.lobby = sv.lobby }
    volume(this.settings.sfx, this.settings.music); this.loaded = true; this.emit()
  }
  set(s: Partial<Settings>) { this.settings = { ...this.settings, ...s }; volume(this.settings.sfx, this.settings.music); put('settings', this.settings); this.emit() }
  saveRun(now = false) {
    clearTimeout(this.saveT)
    const f = () => put('save', this.run && this.run.phase !== 'over' ? { run: this.run, lobby: this.lobby } : undefined)
    if (now) return f(); this.saveT = setTimeout(f, 250); return Promise.resolve()
  }
  saveProfile() { return put('profile', this.profile) }

  start(seed: number, char: string, mode: Mode, difficulty: Difficulty, adaptive: boolean) {
    this.gen++; this.pending.clear()
    this.run = newRun(seed, char, mode); this.lobby = newLobby(seed, this.run.laws, mode, difficulty, adaptive); this.undo = null
    this.saveRun(true); this.prepare(); this.go('laws'); sfx('law')
  }
  resume() { if (!this.run) return; this.prepare(); this.go(this.run.phase === 'event' ? 'event' : 'shop') }
  abandon() { this.gen++; this.run = null; this.lobby = null; this.pending.clear(); this.saveRun(true); this.go('menu') }

  // ---------- rivals ----------
  foeIndex() { return opponentIndex(this.lobby!, this.run!.round, this.run!.wins) }
  foe(): Rival { return this.lobby!.rivals[this.foeIndex()] }
  /** Rivals shop in the background while the player does, starting with the one the player meets next. */
  prepare() {
    const l = this.lobby, r = this.run
    if (!l || !r || r.phase === 'over') return
    const round = r.round, gen = this.gen, f = this.foeIndex()
    for (const i of [f, ...l.rivals.map((_, i) => i).filter(i => i !== f)]) {
      if (l.rivals[i].ready >= round || this.pending.has(i)) continue
      const eff = this.settings.ai === 'low' ? .5 : this.settings.ai === 'full' ? 1 : this.effort
      const p = this.pool.call<{ r: Rival; ms: number }>({ t: 'rival', lobby: { ...l, rivals: l.rivals.map((v, k) => k === i ? v : { ...v, run: null as any, seen: [], board: null }) }, i, effort: eff }).then(o => {
        if (gen !== this.gen) return
        l.rivals[i] = o.r; this.aiMs = o.ms
        // Slow device: trim search effort instead of making the player wait.
        if (this.settings.ai === 'auto') this.effort = Math.max(.35, Math.min(1, o.ms > 2500 ? this.effort * .75 : o.ms < 1200 ? this.effort * 1.1 : this.effort))
        this.saveRun()
      }).catch(() => { if (gen === this.gen) { const v = l.rivals[i]; v.board = JSON.parse(JSON.stringify(sideOf(v.run, v.name))); v.ready = round } }).finally(() => { this.pending.delete(i); this.emit() })
      this.pending.set(i, p)
    }
  }
  readyCount() { return this.lobby ? this.lobby.rivals.filter(v => v.ready >= this.run!.round).length : 0 }

  // ---------- player ----------
  try(a: Action): boolean {
    const r = this.run!, e = check(r, a)
    if (e) { this.say(e); sfx('no'); return false }
    applyAction(r, a)
    sfx(({ buy: 'buy', sell: 'sell', reroll: 'reroll', upgrade: 'up', fuse: 'fuse', expand: 'up', bond: 'gold', loan: 'gold', move: 'drop', stash: 'drop', lock: 'tap' } as Record<string, string>)[a.t] ?? 'tap')
    const p = this.profile
    if (a.t === 'fuse') p.fusions++
    if (a.t === 'upgrade') p.maxLevel = Math.max(p.maxLevel, ...r.bag.map(i => i.level))
    if (r.gold > p.bestGold && r.mode !== 'practice') p.bestGold = r.gold
    this.award(null); this.saveRun(); this.emit(); return true
  }
  chooseEvent(i: number, uid?: number) {
    const o = this.run!.event!.options[i]
    if (!this.try({ t: 'event', i, uid })) return
    this.outcome = o.out[lastOutcome]?.text ?? ''
    if (o.out.length > 1 || o.needs) this.say(this.outcome)
    this.prepare(); this.go('shop')
  }
  conjure(o: GenOpts) { const r = this.run!; if (r.mode !== 'practice') return; const d = generateItem(Math.floor(Math.random() * 2 ** 31), o); r.shop = [{ def: d, price: 0 }, ...r.shop].slice(0, 9); this.saveRun(); this.emit() }
  practiceGold() { const r = this.run!; if (r.mode === 'practice') { r.gold += 200; this.emit() } }

  async toBattle() {
    const r = this.run!, l = this.lobby!, i = this.foeIndex()
    if (l.rivals[i].ready < r.round) { this.busy = `${l.rivals[i].name} is still haggling`; this.emit(); this.prepare(); await this.pending.get(i); this.busy = ''; this.emit() }
    if (l.rivals[i].ready >= r.round) this.go('versus')
  }
  fightNow() {
    const r = this.run!, l = this.lobby!, i = this.foeIndex(), v = l.rivals[i], seed = defaultFightSeed(r.seed, r.round, i)
    const a: SideInput = structuredClone(sideOf(r, 'You')), b = v.board!
    const result = simulate(a, b, seed, true)
    this.fight = { a, b, seed, result, round: r.round, foePersona: v.persona, foeChar: v.run.char, back: 'result' }
    this.go('fight'); sfx('law')
  }
  watch(a: SideInput, b: SideInput, seed: number, back: Screen, extra: Partial<Fight> = {}) { this.fight = { a, b, seed, result: simulate(a, b, seed, true), round: a.wins + 1, replay: true, back, ...extra }; this.go('fight') }
  /** Applies the fight that was just watched. Mechanics were settled by the simulator before the first frame. */
  async finishFight() {
    const f = this.fight!, r = this.run!
    if (f.replay) return this.go(f.back)
    const res = f.result, i = this.foeIndex(), l = this.lobby!, p = this.profile
    const best = Math.max(0, ...res.log.filter(x => x[2] === 0 && (x[1] === 'dmg' || x[1] === 'crit')).map(x => x[4]))
    p.fights++; p.bestHit = Math.max(p.bestHit, best); p.bestDamage = Math.max(p.bestDamage, res.dealt[0]); p.bestChain = Math.max(p.bestChain, res.maxChain); p.bestEnergy = Math.max(p.bestEnergy, res.items[0].reduce((s, x) => s + x.energy, 0))
    if (res.winner === 0) { p.fightWins++; if (!p.fastest || res.time < p.fastest) p.fastest = res.time; if (r.round >= 6 && r.bag.every(b => b.def.rarity === 0)) p.commonsWin++ }
    for (const k of res.links.filter(x => x.side === 0 && x.from < 100 && x.to < 100 && x.n >= 5)) { const A = res.items[0].find(x => x.idx === k.from)?.def.cat, B = res.items[0].find(x => x.idx === k.to)?.def.cat; const t = `${A}>${k.ev}>${B}`; if (A && B && !p.found.includes(t)) p.found.push(t) }
    this.replays = [{ id: Date.now(), at: Date.now(), a: f.a, b: f.b, seed: f.seed, winner: res.winner, round: r.round, note: `Round ${r.round} against ${f.b.name}` }, ...this.replays].slice(0, 12); put('replays', this.replays)
    applyAction(r, { t: 'ready' }); this.go('result'); sfx(res.winner === 0 ? 'win' : res.winner === 1 ? 'lose' : 'drop')
    const round = r.round, gen = this.gen
    this.busy = 'settle'
    await Promise.all([...this.pending.values()])
    if (gen !== this.gen) return
    // A rival whose worker failed falls back to last round's board, so the lobby can always continue.
    for (const v of l.rivals) if (v.ready < round) { v.board = JSON.parse(JSON.stringify(sideOf(v.run, v.name))); v.ready = round }
    settleRound(l, i, res, f.a, round)
    resolveFight(r, res, 0, f.b.name)
    if (r.mode === 'endless') p.bestEndless = Math.max(p.bestEndless, r.round)
    if (r.mode === 'practice') { r.lives = r.maxLives; if (r.phase === 'over') r.phase = 'shop' }
    p.streak = Math.max(p.streak, r.streak)
    if (r.phase === 'over') {
      p.runs++; if (r.won) p.runWins++
      p.history = [{ at: Date.now(), seed: r.seed, char: r.char, mode: r.mode, difficulty: l.difficulty, wins: r.wins, losses: r.losses, won: r.won, round: r.round, laws: r.laws.map(x => x.name), best: Math.max(0, ...r.history.map(h => h.dealt)), items: r.bag.map(b => b.def.name) }, ...p.history].slice(0, 60)
    }
    this.busy = ''; this.award(res); this.saveProfile(); this.saveRun(true); this.prepare(); this.emit()
  }
  award(f: CombatResult | null) { for (const a of ACHIEVEMENTS) if (!this.profile.achievements.includes(a.id) && a.test(this.profile, this.run, f)) { this.profile.achievements.push(a.id); this.say(`Achievement: ${a.name}`); this.saveProfile() } }
  next() { const r = this.run!; this.go(r.phase === 'over' ? 'over' : r.phase === 'event' ? 'event' : 'shop') }
  dailySeed() { const d = new Date(); return hash('daily', d.getFullYear(), d.getMonth() + 1, d.getDate()) }
}
export const game = new Game()
export function useGame(): Game { const [, f] = useState(0); useEffect(() => game.sub(() => f(x => x + 1)), []); return game }
export { CONFIG }
