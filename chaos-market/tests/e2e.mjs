// Plays the built game through its real interface on a phone viewport. Usage: npm run build && npm run e2e [shots-dir] [rounds] [landscape|portrait]
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, extname } from 'node:path'
import { execSync } from 'node:child_process'
const require = createRequire(import.meta.url)
let pw; try { pw = require('playwright') } catch { pw = require(join(execSync('npm root -g').toString().trim(), 'playwright')) }
const dir = new URL('../dist', import.meta.url).pathname, shots = process.argv[2], rounds = +(process.argv[3] ?? 99), view = process.argv[4] ?? 'landscape'
if (shots) mkdirSync(shots, { recursive: true })
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.png': 'image/png' }
const srv = createServer((q, r) => { const f = join(dir, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)) }).listen(0)
const url = `http://localhost:${srv.address().port}/`
const b = await pw.chromium.launch(), ctx = await b.newContext({ ...pw.devices[view === 'portrait' ? 'Pixel 7' : 'Pixel 7 landscape'] }), p = await ctx.newPage()
p.setDefaultTimeout(6000); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text()))
const shot = async n => { if (shots) await p.screenshot({ path: `${shots}/${n}.png` }) }
const ok = (c, m) => { if (!c) { console.error('FAIL', m, errs); process.exit(1) } }
await p.goto(url + '#debug'); await p.waitForSelector('.menu'); await p.waitForTimeout(500); await shot('01-menu')
await p.click('text=New run'); await p.fill('#seed', 'E2ETEST'); await p.waitForTimeout(300); await shot('02-new')
await p.click('text=Enter the market'); await p.waitForTimeout(1300); await shot('03-laws'); await p.click("text=See what's for sale")
let n = 0, longest = 0
await p.evaluate(() => { window.__long = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long = Math.max(window.__long, e.duration) }).observe({ entryTypes: ['longtask'] }) })
while (n < rounds) {
  if (await p.isVisible('.event h1')) { if (n < 3) await shot(`r${n}-event`); const o = p.locator('.opt:not([disabled])'); await o.last().click(); if (await p.isVisible('.picker')) { await p.locator('.picker button:not([disabled])').first().click(); await p.click('text=Yes, this one') } }
  await p.waitForSelector('.shop')
  if (n === 0) await shot('04-shop')
  // Buy with taps while something is affordable; the first purchase uses drag and drop.
  if (n === 0) {
    const g = p.locator('.good .tag:not(.poor)').first(); ok(await g.count(), 'something is affordable in round 1')
    const li = p.locator('.good:has(.tag:not(.poor))').first(), a = await li.locator('.tile').boundingBox(), t = await p.locator('.low .board').boundingBox(), before = await p.locator('.low .board .cell').count()
    await p.mouse.move(a.x + 20, a.y + 30); await p.mouse.down(); await p.mouse.move(a.x + 60, a.y + 90, { steps: 4 }); await p.mouse.move(t.x + t.width * .6, t.y + 30, { steps: 8 }); await shot('05-drag'); await p.mouse.up(); await p.waitForTimeout(200)
    ok(await p.locator('.low .board .cell').count() === before + 1, 'drag and drop buys an item')
    await p.locator('.low .board .tile').first().click(); await p.waitForTimeout(250); await shot('06-inspect'); await p.click('.inspect .x')
    await p.click('.sr >> text=Study'); await p.waitForTimeout(300); await shot('07-study'); await p.click('.sheet .x'); await p.click('.purse'); await p.waitForTimeout(300); await shot('08-bank'); await p.click('.sheet .x')
  }
  for (let k = 0; k < 6; k++) { const x = p.locator('.good .tag:not(.poor)'); if (!await x.count()) break; await x.first().click(); await p.waitForTimeout(60); if (await p.isVisible('.toast')) break }
  await p.locator('.gate').click(); await p.waitForSelector('.versus', { timeout: 60000 }); if (n < 6) { await p.waitForTimeout(250); await shot(`r${n}-versus`) }
  await p.click('text=Begin'); await p.waitForSelector('.fight')
  if (n === 0 || n === 5) { for (const w of [2500, 2500, 2500]) { await p.waitForTimeout(w); await shot(`r${n}-fight-${w}-${Math.random().toString(36).slice(2, 5)}`) } }
  if (n === 1) { // Leave and return mid-run: the save must bring us back to the same shop.
    const s0 = await p.evaluate(() => JSON.stringify([__game.run.gold, __game.run.bag.map(b => b.def.id)])); await p.waitForTimeout(500); await p.reload(); await p.waitForSelector('.menu'); await p.click('text=Continue'); await p.waitForSelector('.shop'); const s1 = await p.evaluate(() => JSON.stringify([__game.run.gold, __game.run.bag.map(b => b.def.id)])); ok(s0 === s1, 'save and load'); await p.locator('.gate').click(); await p.waitForSelector('.versus', { timeout: 60000 }); await p.click('text=Begin') }
  if (await p.isVisible('.fight')) await p.click('.sr >> text=Skip').catch(() => {}); await p.waitForSelector('.verdict', { timeout: 20000 }); await p.click('.verdict .cta'); await p.waitForSelector('.result')
  if (n === 0 || n === 5) { await p.waitForTimeout(300); await shot(`r${n}-result`); await p.locator('.tabs button').nth(1).click(); await p.waitForTimeout(200); await shot(`r${n}-items`); await p.locator('.tabs button').nth(3).click(); await p.waitForTimeout(100); await shot(`r${n}-log`) }
  await p.waitForSelector('.result .foot .cta:not([disabled])', { timeout: 60000 }); longest = Math.max(longest, await p.evaluate(() => window.__long ?? 0)); await p.click('.result .foot .cta'); n++
  await p.waitForTimeout(80); if (await p.isVisible('.over h1')) { await shot('99-over'); break }
}
const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
const st = await p.evaluate(() => ({ over: __game.screen, wins: __game.run?.wins, losses: __game.run?.losses, ai: Math.round(__game.aiMs) }))
ok(!errs.length, 'console errors'); ok(wide <= 0, 'no horizontal overflow: ' + wide)
console.log('e2e ok', { rounds: n, ...st, longestTaskMs: Math.round(longest) }); await b.close(); srv.close(); process.exit(0)
