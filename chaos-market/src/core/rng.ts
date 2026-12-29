/** Seeded randomness. Only integer ops and IEEE-exact arithmetic, so results match across JS engines. */
export class Rng {
  private s: number
  constructor(seed: number) { this.s = seed >>> 0 }
  /** mulberry32 */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0
    let t = this.s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  int(n: number): number { return Math.floor(this.next() * n) }
  range(a: number, b: number): number { return a + (b - a) * this.next() }
  chance(p: number): boolean { return this.next() < p }
  pick<T>(a: readonly T[]): T { return a[this.int(a.length)] }
  weighted<T>(a: readonly (readonly [T, number])[]): T {
    let sum = 0
    for (const x of a) sum += Math.max(0, x[1])
    let r = this.next() * sum
    for (const x of a) { r -= Math.max(0, x[1]); if (r < 0) return x[0] }
    return a[a.length - 1][0]
  }
  shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t }
    return a
  }
}

/** FNV-1a based hash of mixed parts; derives independent streams from one run seed. */
export function hash(...parts: (string | number)[]): number {
  let h = 0x811c9dc5
  for (const p of parts) {
    const s = typeof p === 'number' ? 'n' + p : p
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
    h ^= 0x7c; h = Math.imul(h, 0x01000193)
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return h >>> 0
}
export const stream = (...parts: (string | number)[]) => new Rng(hash(...parts))

const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
export function seedToCode(seed: number): string {
  let s = '', v = seed >>> 0
  for (let i = 0; i < 7; i++) { s = ALPHA[v % 32] + s; v = Math.floor(v / 32) }
  return s
}
export function codeToSeed(code: string): number {
  const c = code.trim().toUpperCase()
  if (c.length === 7 && [...c].every(x => ALPHA.includes(x))) {
    let v = 0
    for (const x of c) v = v * 32 + ALPHA.indexOf(x)
    if (v <= 0xffffffff) return v
  }
  return hash('seed', c)
}
