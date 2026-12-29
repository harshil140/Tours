import { GLOBAL, Obs, TOKEN } from './encode'

/**
 * Policy/value network, inference only. Shared token MLP, pooled per zone (a set encoder),
 * joined with run features. Weights come from training/train.py as base64 float32.
 */
export interface Weights { meta: Record<string, unknown>; shapes: Record<string, number[]>; data: string }
export const H = 48, POOL = 4, H2 = 96, H3 = 64
export class Net {
  private w: Record<string, Float32Array> = {}
  private h1 = new Float32Array(H); private h2 = new Float32Array(H)
  private pool = new Float32Array(H * POOL + GLOBAL); private a = new Float32Array(H2); private b = new Float32Array(H3)
  constructor(public weights: Weights) {
    const bin = atob(weights.data), u = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
    const f = new Float32Array(u.buffer)
    let o = 0
    for (const k of ['t1.weight', 't1.bias', 't2.weight', 't2.bias', 'g1.weight', 'g1.bias', 'g2.weight', 'g2.bias', 'pi.weight', 'pi.bias', 'v.weight', 'v.bias']) {
      const n = weights.shapes[k].reduce((a, b) => a * b, 1)
      this.w[k] = f.subarray(o, o + n); o += n
    }
    if (weights.shapes['t1.weight'][1] !== TOKEN || weights.shapes['g1.weight'][1] !== H * POOL + GLOBAL) throw new Error('Weights do not match this observation layout')
  }
  private lin(W: Float32Array, B: Float32Array, x: Float32Array, xo: number, nx: number, y: Float32Array, relu: boolean) {
    for (let i = 0; i < y.length; i++) {
      let s = B[i]
      const r = i * nx
      for (let j = 0; j < nx; j++) s += W[r + j] * x[xo + j]
      y[i] = relu && s < 0 ? 0 : s
    }
  }
  /** Returns [action logit, state value]. */
  run(o: Obs): [number, number] {
    const w = this.w, p = this.pool
    p.fill(0)
    for (let t = 0; t < o.n; t++) {
      this.lin(w['t1.weight'], w['t1.bias'], o.tokens, t * TOKEN, TOKEN, this.h1, true)
      this.lin(w['t2.weight'], w['t2.bias'], this.h1, 0, H, this.h2, true)
      const z = o.zones[t]
      for (let i = 0; i < H; i++) {
        const v = this.h2[i]
        if (z === 0) { p[i] += v * .2; if (v > p[H + i]) p[H + i] = v }
        else if (z === 1) p[2 * H + i] += v * .3
        else if (v > p[3 * H + i]) p[3 * H + i] = v
      }
    }
    p.set(o.g, H * POOL)
    this.lin(w['g1.weight'], w['g1.bias'], p, 0, p.length, this.a, true)
    this.lin(w['g2.weight'], w['g2.bias'], this.a, 0, H2, this.b, true)
    let l = w['pi.bias'][0], v = w['v.bias'][0]
    for (let i = 0; i < H3; i++) { l += w['pi.weight'][i] * this.b[i]; v += w['v.weight'][i] * this.b[i] }
    return [l, v]
  }
}
