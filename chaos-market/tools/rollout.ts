/** Self-play worker pool for training/train.py. Reads one JSON request per line, writes one binary file per thread. */
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { openSync, writeSync, closeSync, readFileSync } from 'node:fs'
import { leagueEpisode, Decision } from '../src/ai/env'
import { Net } from '../src/ai/net'
import { GLOBAL, TOKEN } from '../src/ai/encode'

interface Req { weights: string; past: string[]; episodes: number; seed: number; temp: number; keep: number; mix: { utility: number; greedy: number; past: number }; out: string }
const load = (p: string) => new Net(JSON.parse(readFileSync(p, 'utf8')))
if (isMainThread) {
  const T = +(process.argv[2] ?? 4), file = fileURLToPath(import.meta.url)
  const ws = Array.from({ length: T }, () => new Worker(file))
  process.stdout.write(JSON.stringify({ token: TOKEN, global: GLOBAL }) + '\n')
  for await (const line of createInterface({ input: process.stdin })) {
    const q = JSON.parse(line) as Req
    const rs = await Promise.all(ws.map((w, i) => new Promise<any>(r => { w.once('message', r); w.postMessage({ ...q, episodes: Math.ceil(q.episodes / T), seed: q.seed + i * 100000, out: `${q.out}.${i}` }) })))
    const s = rs.reduce((a, b) => ({ wins: a.wins + b.wins, runs: a.runs + b.runs, clears: a.clears + b.clears, steps: a.steps + b.steps, decisions: a.decisions + b.decisions }))
    process.stdout.write(JSON.stringify({ ...s, files: rs.map(r => r.file) }) + '\n')
  }
  process.exit(0)
} else parentPort!.on('message', (q: Req) => {
  const net = load(q.weights), past = q.past.map(load), sum = { wins: 0, runs: 0, clears: 0, steps: 0, decisions: 0, file: q.out }
  const all: Decision[] = []
  for (let e = 0; e < q.episodes; e++) { const r = leagueEpisode(q.seed + e, net, past, q.mix, q.temp, q.keep); sum.wins += r.wins; sum.runs += r.runs; sum.clears += r.clears; sum.steps += r.steps; all.push(...r.decisions) }
  sum.decisions = all.length
  // Layout: counts, then per-decision, per-candidate and per-token arrays.
  const C = all.reduce((a, d) => a + d.obs.length, 0), K = all.reduce((a, d) => a + d.obs.reduce((x, o) => x + o.n, 0), 0)
  const head = new Int32Array([all.length, C, K, TOKEN, GLOBAL])
  const dI = new Int32Array(all.length * 2), dF = new Float32Array(all.length * 4), cN = new Int32Array(C), G = new Float32Array(C * GLOBAL), Z = new Int32Array(K), X = new Float32Array(K * TOKEN)
  let c = 0, k = 0
  all.forEach((d, i) => { dI[i * 2] = d.obs.length; dI[i * 2 + 1] = d.pick; dF.set([d.logp, d.value, d.ret, d.adv], i * 4); for (const o of d.obs) { cN[c] = o.n; G.set(o.g, c * GLOBAL); c++; Z.set(o.zones, k); X.set(o.tokens, k * TOKEN); k += o.n } })
  const f = openSync(q.out, 'w')
  for (const a of [head, dI, dF, cN, Z, G, X]) { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); let o = 0; while (o < b.length) o += writeSync(f, b, o) }
  closeSync(f)
  parentPort!.postMessage(sum)
})
