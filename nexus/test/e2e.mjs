// Drives the built game in a phone-sized touch browser.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? '/opt/node-tools/node_modules/playwright');
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const url = 'file://' + resolve('dist/nexus.html');
const shots = process.env.SHOTS ?? 'node_modules/.cache/shots';
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch();
let failures = 0;
const check = (ok, what) => { if (!ok) { failures++; console.log('FAIL', what); } };

for (const [w, h] of [[360, 640], [390, 844], [430, 932]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  const tap = (sel) => page.locator(sel).first().tap();
  const run = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__nexus.run)));
  const layout = async (name) => {
    await page.screenshot({ path: `${shots}/${w}-${name}.png` });
    const bad = await page.evaluate(() => {
      const out = [];
      if (document.querySelector('#app').scrollWidth > innerWidth) out.push('horizontal scroll');
      for (const el of document.querySelectorAll('#app .bar .btn, #app .board, #app .stash, #app .top')) {
        const r = el.getBoundingClientRect();
        if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1) out.push(`${el.className} off screen (${Math.round(r.bottom)}/${innerHeight})`);
      }
      const bench = document.querySelector('.bench'), panel = document.querySelector('.panel, .arena');
      if (bench && panel && panel.getBoundingClientRect().bottom > bench.getBoundingClientRect().top + 1) out.push('panel overlaps grid');
      return out;
    });
    check(!bad.length, `${w} ${name}: ${bad.join('; ')}`);
  };

  await layout('1-title');
  await tap('[data-act=new]');
  await layout('2-heroes');
  await tap('[data-act=pick][data-arg=chrono]');
  await tap('#modal [data-act=close]');
  await layout('3-prep');

  // Wire blade -> crystal by tapping.
  await tap('[data-act=wiremode]');
  await tap('.board .item[data-uid="1"]');
  await tap('.board .item[data-uid="2"]');
  await tap('[data-act=wiremode]');
  let r = await run();
  check(r.wires.length === 1 && r.wires[0].from === 1 && r.wires[0].to === 2, 'tap wiring');
  await page.waitForSelector('.wires g.on', { timeout: 2000 }).catch(() => check(false, 'wire shown as active'));

  // Buy the cheapest offer, then sell it.
  const goldBefore = r.gold;
  await tap('.offer[data-act=offer]');
  await layout('4-offer');
  await tap('[data-act=buy][data-arg=new]');
  r = await run();
  check(r.items.length === 4 && r.gold < goldBefore, 'buy');
  const bought = r.items[3].uid;
  await tap(`.item[data-uid="${bought}"]`);
  await layout('5-detail');
  await tap('[data-act=sell]');
  r = await run();
  check(r.items.length === 3, 'sell');

  // Tap-to-move and storage.
  await tap('.board .item[data-uid="3"]');
  await tap('.cell[data-arg="4,2"]');
  r = await run();
  check(r.items.find((i) => i.uid === 3).x === 4, 'tap to move');
  await tap('[data-act=store]');
  r = await run();
  check(r.items.find((i) => i.uid === 3).x === -1, 'move to storage');
  await tap('[data-act=equip]');
  r = await run();
  check(r.items.find((i) => i.uid === 3).x >= 0, 'equip from storage');
  await tap('[data-act=back]');

  // Forge upgrade.
  await page.evaluate(() => { window.__nexus.run.gold = 50; });
  await tap('.board .item[data-uid="1"]');
  await tap('[data-act=forge]');
  r = await run();
  check(r.items.find((i) => i.uid === 1).lvl === 2, 'forge upgrade');
  await tap('[data-act=back]');

  // Save and reload.
  await page.reload();
  await tap('[data-act=continue]');
  const again = await run();
  check(again.items.find((i) => i.uid === 1).lvl === 2 && again.wires.length === 1, 'save and load');

  // Fight.
  await tap('[data-act=fight]');
  await page.waitForTimeout(2500);
  await layout('6-combat');
  await tap('[data-act=speed][data-arg="4"]');
  await tap('[data-act=pause]');
  await tap('[data-act=pause]');
  await page.waitForSelector('#app.report', { timeout: 30000 });
  await layout('7-report');
  for (const t of ['items', 'wires', 'log']) await tap(`[data-act=tab][data-arg=${t}]`);
  await tap('[data-act=next]');
  await page.waitForSelector('#app.reward');
  await layout('8-reward');
  await tap('[data-act=take]');
  r = await run();
  check(r.fight === 2 && r.relics.length === 1, 'reward and progress');

  // Defeat and restart.
  await page.evaluate(() => { const x = window.__nexus.run; x.hearts = 1; x.fight = 11; x.enemyId = 'wolf'; });
  await tap('[data-act=fight]');
  await tap('[data-act=skip]');
  await tap('[data-act=next]');
  await page.waitForSelector('#app.end');
  await layout('9-end');
  await tap('[data-act=new]');
  await tap('[data-act=pick][data-arg=jugg]');
  r = await run();
  check(r.fight === 1 && r.hearts === 3 && r.hero === 'jugg', 'restart');

  // Sandbox: build, simulate and watch.
  await page.reload();
  await tap('[data-act=sandbox]');
  await tap('[data-act=clear]');
  await tap('[data-act=level]'); await tap('[data-act=level]');
  for (const id of ['rapid_blade', 'blood_crystal', 'time_engine', 'splitter', 'needle_swarm', 'vampire_fang', 'mirror', 'berserker_axe', 'necro_staff', 'death_bomb', 'world_tree', 'retribution_orb', 'frost_crystal', 'thunder_heart']) {
    await tap(`[data-act=add][data-arg=${id}]`);
  }
  await page.evaluate(() => {
    const x = window.__nexus.run;
    const id = (n) => x.items.find((i) => i.id === n).uid;
    x.wires = [['rapid_blade', 'blood_crystal'], ['blood_crystal', 'time_engine'], ['time_engine', 'rapid_blade'], ['needle_swarm', 'splitter'], ['splitter', 'vampire_fang'], ['splitter', 'mirror'], ['berserker_axe', 'blood_crystal']].map(([a, b]) => ({ from: id(a), to: id(b) }));
    x.fight = 10; x.enemyId = 'troll';
  });
  await tap('[data-act=simulate]');
  await layout('10-sandbox');
  check((await page.locator('.sim').count()) === 1, 'simulate');
  await tap('[data-act=fight]');
  await tap('[data-act=speed][data-arg="1"]');
  await page.waitForTimeout(3500);
  await layout('11-busy');
  const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 1000 ? requestAnimationFrame(f) : res(n); }; requestAnimationFrame(f); }));
  console.log(`${w}x${h} combat fps ${fps}`);
  await tap('[data-act=skip]');
  await tap('[data-act=tab][data-arg=wires]');
  await layout('12-wires');

  check(!errors.length, `${w} errors: ${errors.join(' | ')}`);
  await page.close();
}
await browser.close();
console.log(failures ? `${failures} failure(s)` : 'all e2e checks passed');
process.exit(failures ? 1 : 0);
