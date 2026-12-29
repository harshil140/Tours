import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { existsSync, readFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { Net } from '../src/ai/net'

/** Spreads jobs over worker threads. The calling file is re-entered in each worker with `job` handled by `work`. */
export async function parallel<J, R>(file: string, jobs: J[], work: (j: J) => R, onDone?: (r: R, k: number) => void, threads = cpus().length): Promise<R[]> {
  if (!isMainThread) { parentPort!.on('message', (m: { j: J; k: number }) => parentPort!.postMessage({ r: work(m.j), k: m.k })); return new Promise(() => {}) }
  const out: R[] = new Array(jobs.length)
  let next = 0, done = 0
  if (!jobs.length) return out
  return new Promise((res, rej) => {
    const ws = Array.from({ length: Math.min(threads, jobs.length) }, () => new Worker(file, { workerData, argv: process.argv.slice(2) }))
    for (const w of ws) {
      const feed = () => { if (next < jobs.length) { w.postMessage({ j: jobs[next], k: next }); next++ } else w.terminate() }
      w.on('message', (m: { r: R; k: number }) => { out[m.k] = m.r; onDone?.(m.r, m.k); if (++done === jobs.length) res(out); feed() })
      w.on('error', rej); feed()
    }
  })
}
export const arg = (k: string, d: string) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d }
export function loadNet(path: string): Net | null { const w = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null; return w?.data ? new Net(w) : null }
/** 95% Wilson interval. */
export function wilson(w: number, n: number): [number, number] { if (!n) return [0, 1]; const z = 1.96, p = w / n, d = 1 + z * z / n, c = p + z * z / (2 * n), s = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(c - s) / d, (c + s) / d] }
