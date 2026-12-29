// Screenshots of a late, full-board fight on phone and desktop. Usage: node tests/late.mjs out-dir
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join, extname } from 'node:path'; import { execSync } from 'node:child_process'
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright') } catch { pw = require(join(execSync('npm root -g').toString().trim(), 'playwright')) }
const dir = new URL('../dist', import.meta.url).pathname, out = process.argv[2], T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const srv = createServer((q, r) => { const f = join(dir, q.url === '/' ? 'index.html' : q.url); if (!existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)) }).listen(0)
const b = await pw.chromium.launch()
await Promise.all([['phone', { ...pw.devices['Pixel 7 landscape'] }], ['desk', { viewport: { width: 1440, height: 860 } }], ['tall', { ...pw.devices['Pixel 7'] }]].map(async ([n, o]) => {
  const p = await (await b.newContext(o)).newPage(), errs = []; p.on('pageerror', e => errs.push(String(e))); await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('.menu'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${n}-menu.png` })
  await p.evaluate(async () => { const g = __game, r = await g.pool.call({ t: 'duel', a: 'search', b: 'utility', diff: 'normal', seed: 4242 }); g.watch({ ...r.last[0], name: 'You' }, { ...r.last[1], name: 'Iskra' }, 4242, 'menu') })
  await p.waitForSelector('.fight', { timeout: 60000 })
  const fps = p.evaluate(() => new Promise(res => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 4000 ? requestAnimationFrame(f) : res(Math.round(n / 4)) }; f() }))
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/${n}-${i}.png` }) }
  const f = await fps; if (!await p.isVisible('.verdict')) await p.click('text=Skip', { timeout: 3000 }).catch(() => {}); await p.waitForSelector('.verdict'); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${n}-end.png` }); console.log(n, 'fps', f, errs)
})); await b.close(); srv.close()
