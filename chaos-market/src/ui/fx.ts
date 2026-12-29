import { EL } from './art'
import type { Element } from '../core/types'

/** Canvas effects over the arena. Reads recorded events only; it has no influence on the result. */
type Pt = { x: number; y: number }
interface Part { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; r: number; c: string; k: number; rot: number }
interface Shot { a: Pt; b: Pt; m: Pt; t: number; d: number; c: string; kind: string; hit: () => void; big: number }
interface Num { x: number; y: number; vy: number; t: number; s: string; c: string; size: number }
interface Ring { x: number; y: number; t: number; d: number; r: number; c: string; w: number }
export class Fx {
  private g: CanvasRenderingContext2D; private parts: Part[] = []; private shots: Shot[] = []; private nums: Num[] = []; private rings: Ring[] = []; private bolts: { p: Pt[]; t: number; c: string }[] = []
  private stars: { x: number; y: number; t: number; c: string; r: number }[] = []
  private w = 0; private h = 0; shake = 0
  constructor(private cv: HTMLCanvasElement, public light: boolean) { this.g = cv.getContext('2d')!; this.size() }
  size() { const r = this.cv.getBoundingClientRect(), d = Math.min(this.light ? 1 : 2, devicePixelRatio || 1); this.w = r.width; this.h = r.height; this.cv.width = r.width * d; this.cv.height = r.height * d; this.g.setTransform(d, 0, 0, d, 0, 0) }
  clear() { this.parts = []; this.shots = []; this.nums = []; this.rings = []; this.bolts = []; this.stars = [] }
  shoot(a: Pt, b: Pt, el: Element, kind: string, big: number, hit: () => void) {
    if (this.shots.length > (this.light ? 14 : 36)) { hit(); return }
    if (el === 'lightning' && kind === 'dmg') { const p: Pt[] = [a]; for (let i = 1; i < 8; i++) { const f = i / 8; p.push({ x: a.x + (b.x - a.x) * f + (Math.random() - .5) * 34, y: a.y + (b.y - a.y) * f + (Math.random() - .5) * 14 }) } p.push(b); this.bolts.push({ p, t: .22, c: EL[el].glow }); hit(); return }
    const m = { x: (a.x + b.x) / 2 + (Math.random() - .5) * 90, y: (a.y + b.y) / 2 }
    this.shots.push({ a, b, m, t: 0, d: .3 + Math.random() * .1, c: EL[el].glow, kind, hit, big })
  }
  burst(p: Pt, el: Element, n: number, mode: 'spark' | 'cloud' | 'shard' | 'rise' = 'spark') {
    n = Math.min(this.light ? n * .35 : n, 260 - this.parts.length)
    const e = EL[el]
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (mode === 'cloud' ? 26 : mode === 'rise' ? 18 : 130) * (.3 + Math.random()); this.parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: mode === 'rise' ? -40 - Math.random() * 50 : Math.sin(a) * v, g: mode === 'spark' || mode === 'shard' ? 240 : mode === 'cloud' ? -14 : -10, life: 0, max: (mode === 'cloud' ? .9 : .5) * (.6 + Math.random() * .7), r: mode === 'cloud' ? 8 + Math.random() * 12 : 1.6 + Math.random() * 3, c: Math.random() < .5 ? e.glow : e.a, k: mode === 'cloud' ? 1 : mode === 'shard' ? 2 : 0, rot: a }) }
  }
  /** Muzzle flash on the card that just fired. */
  flash(p: Pt, el: Element) { if (this.stars.length < 14) this.stars.push({ x: p.x, y: p.y, t: 0, c: EL[el].glow, r: Math.random() * 6 }) }
  slash(p: Pt, c: string, big: number) { this.rings.push({ x: p.x, y: p.y, t: 0, d: .24, r: -(22 + big * 16), c, w: 5 + big * 3 }) }
  ring(p: Pt, c: string, r = 34) { this.rings.push({ x: p.x, y: p.y, t: 0, d: .4, r, c, w: 3 }) }
  num(p: Pt, s: string, c: string, size = 17) { if (/^(CRIT )?[-+]0(\.|!|$)/.test(s)) return; if (this.nums.length > 26) this.nums.shift(); this.nums.push({ x: p.x + (Math.random() - .5) * 76, y: p.y + (Math.random() - .5) * 20, vy: -34, t: 0, s, c, size }) }
  frame(dt: number) {
    const g = this.g
    g.clearRect(0, 0, this.w, this.h); g.save()
    if (this.shake > .3) { g.translate((Math.random() - .5) * this.shake, (Math.random() - .5) * this.shake); this.shake *= .86 } else this.shake = 0
    g.globalCompositeOperation = 'lighter'
    this.shots = this.shots.filter(s => { s.t += dt / s.d; const q = Math.min(1, s.t), i = 1 - q, x = i * i * s.a.x + 2 * i * q * s.m.x + q * q * s.b.x, y = i * i * s.a.y + 2 * i * q * s.m.y + q * q * s.b.y; const R = 4 + s.big * 3; const q0 = Math.max(0, q - .32), i0 = 1 - q0, tx = i0 * i0 * s.a.x + 2 * i0 * q0 * s.m.x + q0 * q0 * s.b.x, ty = i0 * i0 * s.a.y + 2 * i0 * q0 * s.m.y + q0 * q0 * s.b.y, L = Math.hypot(x - tx, y - ty) || 1, nx = -(y - ty) / L * R, ny = (x - tx) / L * R; const gr = g.createLinearGradient(tx, ty, x, y); gr.addColorStop(0, 'transparent'); gr.addColorStop(1, s.c); g.fillStyle = gr; g.globalAlpha = .9; g.beginPath(); g.moveTo(tx, ty); g.lineTo(x + nx, y + ny); g.lineTo(x - nx, y - ny); g.fill(); g.fillStyle = s.c; g.globalAlpha = .28; g.beginPath(); g.arc(x, y, R * 2.4, 0, 7); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, R * .45, 0, 7); g.fill(); if (!this.light && this.parts.length < 240) this.parts.push({ x, y, vx: 0, vy: 0, g: 0, life: 0, max: .22, r: R * .8, c: s.c, k: 0, rot: 0 }); if (s.t >= 1) { s.hit(); return false } return true })
    this.stars = this.stars.filter(z => { z.t += dt / .28; if (z.t >= 1) return false; const R = 15 + 20 * z.t; g.save(); g.translate(z.x, z.y); g.rotate(z.r); g.globalAlpha = 1 - z.t; for (const [k, c] of [[1, z.c], [.5, '#fff']] as const) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = (i % 2 ? .32 : 1) * R * k; g.lineTo(Math.cos(a) * q, Math.sin(a) * q) } g.fill() } g.restore(); return true })
    this.bolts = this.bolts.filter(b => { b.t -= dt; g.globalAlpha = Math.max(0, b.t / .22); for (const [w, c] of [[7, b.c], [2.4, '#fff']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); b.p.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke() } return b.t > 0 })
    this.parts = this.parts.filter(p => { p.life += dt; const q = p.life / p.max; if (q >= 1) return false; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; g.fillStyle = p.c; if (p.k === 1) { g.globalAlpha = .16 * (1 - q); g.beginPath(); g.arc(p.x, p.y, p.r * (1 + q), 0, 7); g.fill() } else if (p.k === 2) { g.globalAlpha = 1 - q; g.save(); g.translate(p.x, p.y); g.rotate(p.rot + q * 4); g.fillRect(-p.r, -p.r * 2.2, p.r * 1.6, p.r * 4); g.restore() } else { g.globalAlpha = 1 - q; g.beginPath(); g.arc(p.x, p.y, p.r * (1 - q * .6), 0, 7); g.fill() } return true })
    this.rings = this.rings.filter(r => { r.t += dt / r.d; if (r.t >= 1) return false; g.globalAlpha = 1 - r.t; g.strokeStyle = r.c; if (r.r < 0) { const R = -r.r; g.lineWidth = r.w * (1 - r.t); g.beginPath(); g.moveTo(r.x - R, r.y - R * .7); g.quadraticCurveTo(r.x + R * .5, r.y - R * .4, r.x - R + 2 * R * Math.min(1, r.t * 2), r.y - R * .7 + 1.4 * R * Math.min(1, r.t * 2)); g.stroke() } else { g.lineWidth = r.w * (1 - r.t); g.beginPath(); g.arc(r.x, r.y, r.r * (.3 + r.t), 0, 7); g.stroke() } return true })
    g.globalCompositeOperation = 'source-over'; g.textAlign = 'center'; g.lineJoin = 'round'
    this.nums = this.nums.filter(n => { n.t += dt; if (n.t > .95) return false; n.y += n.vy * dt; n.vy *= .96; g.globalAlpha = n.t > .6 ? 1 - (n.t - .6) / .35 : 1; const z = n.size * (n.t < .1 ? .7 + n.t * 4.5 : 1.15 - Math.min(.15, (n.t - .1))); g.font = `700 ${z}px "Cabin", sans-serif`; g.lineWidth = 4; g.strokeStyle = '#120c0a'; g.strokeText(n.s, n.x, n.y); g.fillStyle = n.c; g.fillText(n.s, n.x, n.y); return true })
    g.restore(); g.globalAlpha = 1
  }
}
