import type { SideInput } from '../core/types'
import type { Run } from '../core/run'
import type { Lobby } from '../ai/lobby'

/** Local persistence only: IndexedDB with a memory fallback. Nothing leaves the device. */
export interface Replay { id: number; at: number; a: SideInput; b: SideInput; seed: number; winner: number; round: number; note: string }
export interface RunRecord { at: number; seed: number; char: string; mode: string; difficulty: string; wins: number; losses: number; won: boolean; round: number; laws: string[]; best: number; items: string[] }
export interface Profile {
  runs: number; runWins: number; fights: number; fightWins: number; fusions: number; bestHit: number; bestDamage: number; bestChain: number; bestGold: number; bestEnergy: number; bestEndless: number; fastest: number
  streak: number; maxLevel: number; commonsWin: number; achievements: string[]; history: RunRecord[]; seenHelp: boolean
  /** Interactions the player has actually produced, as "from → event → to" categories. */
  found: string[]
}
export interface Settings { sfx: number; music: number; effects: 'full' | 'light'; ai: 'auto' | 'low' | 'full'; hints: boolean; speed: number; shake: boolean }
export interface Save { run: Run; lobby: Lobby }
export const freshProfile = (): Profile => ({ runs: 0, runWins: 0, fights: 0, fightWins: 0, fusions: 0, bestHit: 0, bestDamage: 0, bestChain: 0, bestGold: 0, bestEnergy: 0, bestEndless: 0, fastest: 0, streak: 0, maxLevel: 1, commonsWin: 0, achievements: [], history: [], seenHelp: false, found: [] })
export const defaultSettings = (): Settings => ({ sfx: .6, music: .3, effects: 'full', ai: 'auto', hints: true, speed: 1, shake: true })

let db: Promise<IDBDatabase | null> | null = null
const mem = new Map<string, unknown>()
const open = () => db ??= new Promise(res => { try { const q = indexedDB.open('chaos-market', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => res(q.result); q.onerror = () => res(null); q.onblocked = () => res(null) } catch { res(null) } })
export async function get<T>(k: string): Promise<T | undefined> {
  const d = await open()
  if (!d) return mem.get(k) as T | undefined
  return new Promise(res => { try { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result as T); q.onerror = () => res(undefined) } catch { res(undefined) } })
}
export async function put(k: string, v: unknown): Promise<void> {
  mem.set(k, v)
  const d = await open()
  if (!d) return
  return new Promise(res => { try { const t = d.transaction('kv', 'readwrite'); v === undefined ? t.objectStore('kv').delete(k) : t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => res(); t.onabort = () => res() } catch { res() } })
}

/** Shareable text codes: deflated JSON in base64url. Imports are validated before use. */
export async function encodeShare(o: unknown): Promise<string> {
  const s = new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  const b = new Uint8Array(await new Response(s).arrayBuffer()); let t = ''
  for (const x of b) t += String.fromCharCode(x)
  return 'CM1.' + btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export async function decodeShare(t: string): Promise<any> {
  t = t.trim(); if (!t.startsWith('CM1.') || t.length > 400000) throw new Error('That is not a Chaos Market code')
  const b = atob(t.slice(4).replace(/-/g, '+').replace(/_/g, '/')), u = Uint8Array.from(b, c => c.charCodeAt(0))
  const rd = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); const parts: Uint8Array[] = []; let n = 0
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > 4e6) throw new Error('That code is too large'); parts.push(value) }
  return JSON.parse(await new Blob(parts as BlobPart[]).text())
}
