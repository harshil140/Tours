// Plays the built game on an emulated phone with real touch input.  Usage: npm run build && npm run e2e
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const shots = process.env.SHOTS || path.join(root, 'e2e-shots');
const PORT = 4173;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(shots, { recursive: true });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  const errors = [];
  let failed = 0;
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(`http://localhost:${PORT}`); break; } catch { await sleep(200); } }
    const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const shot = (name) => page.screenshot({ path: path.join(shots, `${name}.png`) });
    const state = () => page.evaluate(() => { const w = window.app.world; return w && { phase: w.phase, wave: w.wave, hp: w.baseHp, rally: w.rally, towers: w.towers.length, pending: w.pendingTower, enemies: w.enemies.length, troops: w.troops.length, offer: w.offer }; });
    const screenOf = (x, y) => page.evaluate(([x, y]) => { const c = window.game.scene.scenes[0].cameras.main; return { x: (x - c.midPoint.x) * c.zoom + c.width / 2, y: (y - c.midPoint.y) * c.zoom + c.height / 2 }; }, [x, y]);

    await page.goto(`http://localhost:${PORT}/?debug`);
    await page.waitForFunction(() => window.game?.scene.scenes[0].sys.isActive() && document.querySelector('.menu'));
    await sleep(700);
    await shot('01-menu');
    await page.tap('[data-act="new"]');
    await sleep(2200);
    await shot('02-prep');
    check((await state()).phase === 'prep', 'new run starts in preparation');

    // drag the infantry banner with real touch events
    const before = (await state()).rally.infantry;
    const from = await screenOf(before.x, before.y - 20), to = await screenOf(560, 230);
    const cdp = await context.newCDPSession(page);
    const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
    await touch('touchStart', from);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 }); await sleep(30); }
    await touch('touchEnd');
    await sleep(200);
    const after = (await state()).rally.infantry;
    check(Math.hypot(after.x - before.x, after.y - before.y) > 60, 'banner drag repositions the squad');

    await page.tap('[data-act="start"]');
    await page.tap('[data-act="speed"]');
    await sleep(5000);
    await shot('03-battle');
    await page.tap('[data-act="pause"]');
    const t1 = await page.evaluate(() => window.app.world.time);
    await sleep(600);
    check(t1 === await page.evaluate(() => window.app.world.time), 'pause freezes the simulation');
    await shot('04-pause');
    await page.tap('[data-act="resume"]');

    await page.waitForFunction(() => window.app.world.phase !== 'battle', null, { timeout: 120000 });
    await sleep(1800);
    check((await state()).phase === 'reward', 'surviving a wave offers cards');
    check(await page.locator('.cards .card').count() === 3, 'exactly three cards');
    await shot('05-cards');
    const offer = (await state()).offer.join();
    await page.tap('[data-act="reroll"]');
    await sleep(900);
    check((await state()).offer.join() !== offer, 'reroll changes the offer');
    check(await page.locator('[data-act="reroll"]').isDisabled(), 'only one reroll');

    // save / restore across a reload
    const saved = await state();
    await page.reload();
    await page.waitForFunction(() => document.querySelector('[data-act="continue"]'));
    await page.tap('[data-act="continue"]');
    await sleep(900);
    const restored = await state();
    check(restored.phase === 'reward' && restored.offer.join() === saved.offer.join() && restored.wave === saved.wave, 'continue restores wave and card offer');
    await page.locator('.cards .card').first().tap();
    await sleep(200);
    await page.tap('[data-act="claim"]');
    await sleep(600);
    check((await state()).wave === 2 && (await state()).phase === 'prep', 'claiming a card advances to wave 2');

    // tower card placement by tapping a slot
    await page.evaluate(() => { const w = window.app.world; w.pendingTower = 'cannon'; });
    await sleep(300);
    await shot('06-place-tower');
    const slot = await screenOf(815, 290);
    await page.touchscreen.tap(slot.x, slot.y);
    await sleep(500);
    check((await state()).towers === 2 && !(await state()).pending, 'tapping a slot builds the tower');

    // late-game stress: large army, many towers, many enemies, legendary effects
    await page.evaluate(() => {
      const w = window.app.world;
      for (const id of ['horde', 'warband', 'warband', 'arcane_circle', 'royal_guard', 'eternal_storm', 'mirror', 'death_burst', 'chain_reaction', 'meteor', 'chosen', 'absolute_zero', 'wildfire', 'explosive_ammo', 'walls', 'walls', 'walls', 'watchfires', 'ballista']) w.takeCard(id);
      for (const [slot, kind] of [[0, 'frost'], [2, 'lightning'], [3, 'cannon'], [4, 'arrow'], [5, 'cannon'], [6, 'lightning']]) { w.pendingTower = kind; w.placeTower(slot); }
      w.wave = 14; w.baseHp = w.baseMaxHp;
      w.plan.spawns = Array.from({ length: 240 }, (_, i) => ({ time: i * 0.03, kind: ['undead', 'runner', 'swarm', 'brute', 'armoured', 'spitter'][i % 6], lane: ['north', 'east', 'south', 'west'][i % 4] }));
      w.plan.spawns.push({ time: 3, kind: 'hollowking', lane: 'north' });
      w.plan.hpMul = 3;
    });
    await sleep(300);
    await page.tap('[data-act="start"]');
    await sleep(5500);
    await shot('07-stress');
    const perf = await page.evaluate(async () => {
      const w = window.app.world;
      const t0 = performance.now(); let n = 0;
      const before = w.save; void before;
      const times = [];
      let last = performance.now();
      await new Promise((res) => { const f = (t) => { times.push(t - last); last = t; if (++n < 60) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      return { ms: (performance.now() - t0) / 60, enemies: w.enemies.length, troops: w.troops.length };
    });
    console.log(`     stress frame time (software GL): ${perf.ms.toFixed(1)}ms with ${perf.enemies} enemies, ${perf.troops} troops`);
    await page.tap('[data-act="perks"]');
    await sleep(300);
    await shot('08-build');
    await page.tap('[data-act="resume"]');

    // victory, endless, and results
    await page.evaluate(() => { const w = window.app.world; w.plan.spawns = []; w.enemies = []; w.spawnIndex = 0; w.wave = 15; });
    await page.waitForFunction(() => window.app.world.phase === 'victory');
    await sleep(500);
    await shot('09-victory');
    await page.tap('[data-act="endless"]');
    await sleep(900);
    check((await state()).phase === 'reward', 'endless mode continues with a reward');
    await page.locator('.cards .card').first().tap();
    await page.tap('[data-act="claim"]');
    await sleep(500);
    check((await state()).wave === 16, 'endless reaches wave 16');
    await page.evaluate(() => { const w = window.app.world; if (w.pendingTower) w.pendingTower = null; });
    await page.tap('[data-act="start"]');
    await sleep(1200);
    await page.evaluate(() => { window.app.world.baseHp = 0; });
    await page.waitForSelector('.results', { timeout: 10000 });
    await sleep(400);
    await shot('10-results');
    check(await page.locator('[data-act="again"]').evaluate((b) => b.getBoundingClientRect().bottom <= window.innerHeight), 'play again is on screen');
    check(await page.evaluate(() => localStorage.getItem('lo.run') === null), 'defeat clears the saved run');
    check(await page.evaluate(() => JSON.parse(localStorage.getItem('lo.history')).length === 1), 'run recorded in history');
    await page.tap('[data-act="again"]');
    await sleep(500);
    check((await state()).wave === 1 && (await state()).phase === 'prep', 'play again restarts cleanly');

    // a whole campaign through the real UI, at 8x, choosing cards by tapping
    const started = Date.now();
    await page.evaluate(() => { window.app.speed = 8; });
    let phase = '', reached = 1;
    while (Date.now() - started < 300000) {
      const s = await state();
      phase = s.phase; reached = s.wave;
      if (phase === 'over' || phase === 'victory') break;
      if (phase === 'prep') {
        if (s.pending) await page.evaluate(() => { const w = window.app.world; [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => !!w.towerAt(a) - !!w.towerAt(b)).some((i) => w.placeTower(i)); });
        await page.tap('[data-act="start"]');
      } else if (phase === 'reward' && await page.locator('.cards:not(.locked) .card').count()) {
        await page.locator('.cards .card').nth(reached % 3).tap({ force: true });
        await page.tap('[data-act="claim"]');
      }
      await sleep(250);
    }
    check(phase === 'over' || phase === 'victory', `a full run reaches an ending through the UI (${phase} on wave ${reached})`);
    if (phase === 'victory') await page.tap('[data-act="finish"]');
    await page.waitForSelector('.results', { timeout: 10000 });
    await page.tap('[data-act="menu"]');
    check(await page.locator('[data-act="continue"]').count() === 0, 'a finished run cannot be continued');
    await page.tap('[data-act="new"]');
    await sleep(500);
    await page.tap('[data-act="pause"]');
    await page.tap('[data-act="menu"]');
    for (const [act, name] of [['collection', '11-collection'], ['history', '12-history'], ['settings', '13-settings']]) {
      await page.tap(`[data-act="${act}"]`); await sleep(400); await shot(name); await page.tap('[data-act="close"]');
    }

    // offline: the service worker must serve the game with the network gone
    await page.evaluate(() => navigator.serviceWorker.ready);
    await sleep(800);
    await context.setOffline(true);
    await page.reload();
    check(await page.waitForSelector('.menu', { timeout: 10000 }).then(() => true, () => false), 'loads offline');
    await context.setOffline(false);

    // other screen shapes
    for (const [name, vp, mobile] of [['14-small-phone', { width: 667, height: 375 }, true], ['15-desktop', { width: 1440, height: 900 }, false], ['16-portrait', { width: 390, height: 844 }, true]]) {
      const c = await browser.newContext({ viewport: vp, hasTouch: mobile, isMobile: mobile });
      const p = await c.newPage();
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(`http://localhost:${PORT}/?debug`);
      await p.waitForSelector('.menu');
      if (name === '16-portrait') {
        await p.screenshot({ path: path.join(shots, '16-portrait-rotate.png') });
        await p.click('[data-act="portrait"]');
      }
      await p.click('[data-act="new"]');
      await sleep(2300);
      await p.screenshot({ path: path.join(shots, `${name}.png`) });
      if (name !== '16-portrait') {
        await p.evaluate(() => { const w = window.app.world; w.phase = 'reward'; w.offer = ['undying', 'storm_arrows', 'reinforcements']; });
        await sleep(1400);
        await p.screenshot({ path: path.join(shots, `${name}-cards.png`) });
      }
      await c.close();
    }
    await browser.close();
  } catch (e) {
    check(false, `script aborted: ${e.message}`);
  } finally {
    server.kill();
    check(errors.length === 0, `no console errors${errors.length ? ': ' + [...new Set(errors)].slice(0, 5).join(' | ') : ''}`);
    process.exit(failed ? 1 : 0);
  }
})();
