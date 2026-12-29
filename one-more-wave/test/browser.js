'use strict';
/* End-to-end test in real Chromium with touch. Needs Playwright (dev only): node test/browser.js [screenshotDir] */
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
let url = ''; /* set once tools/serve.js is up: the page fetches its pictures */
const ready = page => page.waitForFunction(() => globalThis.OMW && OMW.App && OMW.App.r && !document.querySelector('#loading'), null, { timeout: 90000 });
const out = process.argv[2];
let failures = 0;
const check = (ok, msg) => { console.log((ok ? '  ok   ' : '  FAIL ') + msg); if (!ok) failures++; };

async function tapTile(page, x, y, touch = true) {
  /* on a map larger than the screen the player would drag there first */
  const p = await page.evaluate(([x, y]) => { const r = OMW.App.r; if (OMW.MAP.big) { const X = r.sx(x, y), Y = r.sy(x, y), d = document.querySelector('#dock').getBoundingClientRect(), hid = d.width && X > d.left - 20 && X < d.right + 20 && Y > d.top - 20; if (hid || r.glide || X < 60 || Y < 80 || X > r.W - 60 || Y > r.H - 90) { r.look(x, y, 0, true); if (d.width) r.dragCam(d.left > r.W * .4 ? -d.width / 2 : 0, d.left > r.W * .4 ? 0 : -r.H * .22); } } const b = document.querySelector('#board').getBoundingClientRect(); return { x: b.left + r.sx(x, y) + r.pan.x, y: b.top + r.sy(x, y) + r.pan.y }; }, [x, y]);
  if (touch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
}
const shot = async (page, name) => { if (out) await page.screenshot({ path: path.join(out, name + '.png') }); };

/* no control may stick out of the viewport or be covered when it should be tappable */
async function layout(page, label) {
  const bad = await page.evaluate(() => {
    const W = innerWidth, H = innerHeight, out = [];
    if (document.documentElement.scrollWidth > W) out.push('horizontal overflow');
    for (const b of document.querySelectorAll('.screen.on button, #overlay.on footer button, #overlay.on header button')) {
      if (b.closest('.scroll, .panel-body, .shopgrid, #menu, .maps')) continue;
      if (document.querySelector('#overlay.on') && !b.closest('#overlay')) continue;
      const r = b.getBoundingClientRect();
      if (!r.width) continue;
      if (r.right > W + 1 || r.bottom > H + 1 || r.left < -1 || r.top < -1) out.push('off screen: ' + (b.textContent || b.getAttribute('aria-label')).trim().slice(0, 30));
      else if (r.height < 34 || r.width < 36) out.push('small target: ' + (b.textContent || b.getAttribute('aria-label')).trim().slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    }
    return out;
  });
  check(!bad.length, label + ' layout ' + bad.join('; '));
}

async function run(browser, name, viewport, touch) {
  console.log('\n== ' + name + ' ' + viewport.width + 'x' + viewport.height);
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url); await ready(page);
  const tap = sel => (touch ? page.tap(sel) : page.click(sel));
  await page.waitForTimeout(400); check(await page.evaluate(() => OMW.Audio.sounding && OMW.App.screen === 'menu'), 'music plays on the start page, before anything is pressed');
  await layout(page, 'menu'); await shot(page, name + '-1menu');
  check(await page.evaluate(() => [...document.querySelectorAll('#menu .orb i')].every(i => { const a = i.getBoundingClientRect(), b = i.firstElementChild.getBoundingClientRect(); return Math.abs(a.left + a.right - b.left - b.right) < 1 && Math.abs(a.top + a.bottom - b.top - b.bottom) < 1; })), 'the signs sit in the middle of their round stones');
  check(await page.evaluate(() => { const A = OMW.App, home = OMW.MAP.id, was = localStorage.getItem('omw.run'), on = m => { localStorage.setItem('omw.run', OMW.Run.serialize(OMW.Run.create('marshal', 5, m))); return !!A.savedRun(); }, ok = on('lagoon') && !on('temple') && !on('gorge'); if (was) localStorage.setItem('omw.run', was); else localStorage.removeItem('omw.run'); OMW.useMap(home); return ok; }), 'a battle saved on a land that is gone is let go, any other goes on');
  check(await page.evaluate(() => Object.keys(OMW.COMMANDERS).concat('random').every(id => OMW.Art.img('hall_' + id)) && !['citadel', 'gorge', 'temple'].some(m => OMW.Art.img('world_' + m))), 'every commander has a land behind her, and the discarded lands are not loaded');
  /* who is playing: a beginner unless the player says otherwise; the rest of this run is a professional's */
  check(await page.evaluate(() => OMW.App.level() === 'beginner' && document.querySelector('#menu .level small').textContent === 'Beginner'), 'a new player is a beginner');
  await tap('[data-a=levels]'); await page.waitForTimeout(250); await layout(page, 'difficulty'); await shot(page, name + '-1levels');
  await tap('[data-a=level][data-v=pro]'); check(await page.evaluate(() => document.querySelector('.levels .on').dataset.v === 'pro' && JSON.parse(localStorage.getItem('omw.settings')).level === 'pro'), 'professional is chosen and kept'); await tap('#overlay footer [data-a=close]');
  await tap('[data-a=new]'); await layout(page, 'commanders'); await shot(page, name + '-2commanders');
  for (const v of ['engineer', 'merchant', 'marshal', 'sunpriest', 'tempest', 'necromancer', 'random', 'alchemist']) {
    await tap(`[data-a=crest][data-v=${v}]`);
    const cut = await page.evaluate(() => { const box = document.querySelector('.hall').getBoundingClientRect(), a = document.querySelector('.about'), btn = document.querySelector('.choose').getBoundingClientRect(), last = Math.max(...[...a.querySelectorAll('li')].map(l => l.getBoundingClientRect().bottom)); return a.scrollHeight > a.clientHeight + 1 || last > btn.top + 1 || btn.bottom > box.bottom || document.querySelector('.crests').getBoundingClientRect().bottom > innerHeight; });
    check(!cut, v + ': the whole commander panel is visible');
  }
  /* the same page inside an app, with bars above and below */
  { const was = page.viewportSize(); for (const [w, h] of [[360, 643], [360, 580], [412, 700], [800, 330], [740, 300]]) { await page.setViewportSize({ width: w, height: h }); const bad = [];
    for (const v of ['necromancer', 'sunpriest', 'alchemist']) { await tap(`[data-a=crest][data-v=${v}]`); await page.waitForTimeout(330); const o = await page.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), hall = r('.hall'), btn = r('.choose'), row = r('.crests'), ul = document.querySelector('.about ul'); return hall.bottom > row.top + 1 || btn.bottom > hall.bottom - 8 || row.bottom > innerHeight || ul.getBoundingClientRect().bottom > btn.top + 1 || ul.scrollHeight > ul.clientHeight + 2; }); if (o) bad.push(v); }
    check(!bad.length, `commander page fits ${w}x${h} ${bad}`); }
    await page.setViewportSize(was); await page.waitForTimeout(100); }
  check(await page.evaluate(() => { const A = OMW.Art, B = (a, b) => ({ type: 'barracks', a, b }); return A.rank(B(0, 0)) === '' && A.rank(B(1, 0)) === '_red' && A.rank(B(3, 1)) === '_red3' && A.rank(B(0, 3)) === '_green3' && ['a_', 'x_', 'd_'].every(p => ['_red', '_red3', '_green', '_green3'].every(r => A.img(p + 'guard' + r))); }), 'soldiers have a uniform for every rank');
  await layout(page, 'commander'); await tap('.choose'); await layout(page, 'maps'); await shot(page, name + '-2maps');
  /* battle modes and the perk tree */
  check(await page.evaluate(() => { const l = document.querySelector('.maps'), b = l.getBoundingClientRect(), z = l.lastElementChild; l.scrollTop = 1e4; const r = z.getBoundingClientRect(), ok = r.bottom <= Math.min(innerHeight, b.bottom) + 1 && r.height >= 38; l.scrollTop = 0; return ok; }), 'every battlefield can be reached');
  for (const m of ['nightmare', 'elite']) await tap(`[data-a=mode][data-v=${m}]`);
  check(await page.evaluate(() => { const top = [...document.querySelectorAll('.modes .crest-mode')], under = [...document.querySelectorAll('.crowns .crest-mode')]; return top.length === 4 && under.length === 4 * OMW.LANDS.length && top.concat(under).every(i => i.src.startsWith('data:image') && i.naturalWidth > 100) && under.every(i => i.getBoundingClientRect().width < 40); }), 'every mode has its crest, on its button and under every land');
  check(await page.evaluate(() => OMW.App.settings.mode === 'elite' && !!document.querySelector('.modes .on[data-v=elite]')), 'a battle mode is chosen with the map');
  await tap('[data-a=map][data-v=lagoon]'); check(await page.evaluate(() => OMW.App.run.mode === 'elite'), 'the battle begins in that mode');
  { const was = page.viewportSize(), sizes = [[was.width, was.height], [360, 643], [360, 580], [412, 860], [800, 330], [844, 390]];
    await page.evaluate(() => { const A = OMW.App; A.perks = OMW.Perks.sound({ gems: 60, lv: {}, won: {} }); A.settings.mode = 'normal'; A.showPerks('arms', 'edge'); });
    for (const [w, h] of sizes) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(150); const bad = [];
      for (const b of ['arms', 'hero', 'gold', 'wall']) { await tap(`[data-a=branch][data-v=${b}]`); bad.push(...await page.evaluate(() => { const box = document.querySelector('.hall.perks').getBoundingClientRect(), n = [...document.querySelectorAll('.node')].map(e => [e.dataset.v, e.getBoundingClientRect(), e.querySelector('i').getBoundingClientRect()]), out = [], L = document.querySelector('.choose').getBoundingClientRect(), about = document.querySelector('.about');
        for (const [k, r, i] of n) { if (r.top < box.top - 2 || r.left < box.left - 2 || r.right > box.right + 2) out.push(k + ' outside'); if (i.width < 40) out.push(k + ' small'); for (const [q, o] of n) if (q !== k && i.left < o.right - 1 && i.right > o.left + 1 && i.top < o.bottom - 1 && i.bottom > o.top + 1) out.push(k + ' over ' + q); }
        if (L.bottom > innerHeight || L.height < 38 || about.scrollHeight > about.clientHeight + 2) out.push('learn button'); return out; })); }
      check(!bad.length, `perk tree fits ${w}x${h} ${[...new Set(bad)]}`); }
    await page.setViewportSize(was); await page.waitForTimeout(100); }
  await tap('[data-a=branch][data-v=arms]'); await tap('[data-a=perk][data-v=edge]'); await tap('[data-a=learn]'); await tap('[data-a=perk][data-v=keen]'); await tap('[data-a=learn]'); await layout(page, 'perks'); await shot(page, name + '-2perks');
  check(await page.evaluate(() => { const A = OMW.App, kept = JSON.parse(localStorage.getItem('omw.perks')); return A.perks.gems === 52 && kept.lv.edge === 1 && kept.lv.keen === 1; }), 'gems buy perks, and they are kept');
  await tap('[data-a=perks-reset]'); await tap('[data-a=perks-reset]'); check(await page.evaluate(() => OMW.App.perks.gems === 60 && !Object.keys(OMW.App.perks.lv).length), 'perks can be taken back');
  await page.evaluate(() => { localStorage.removeItem('omw.run'); OMW.App.showMaps('alchemist'); });
  await tap('[data-a=map][data-v=blossom]');
  check(await page.evaluate(() => OMW.App.run.towers.length === 1 && OMW.App.run.gold === 150 && OMW.App.run.hp === 20), 'run starts with 1 tower, 150 gold, 20 health');
  await page.waitForTimeout(300);
  await layout(page, 'build phase');

  /* buy a tower by tapping: card, tile, tile again */
  check(await page.evaluate(() => getComputedStyle(document.querySelector('#dock')).display === 'none'), 'no panel covers the map until it is asked for');
  /* a map larger than the screen: drag, the whole-map button, and every plot can be brought clear of the plates */
  await page.waitForTimeout(200);
  const camAt = () => page.evaluate(() => { const r = OMW.App.r; return [r.cam.x, r.cam.y, r.scale, OMW.App.sel ? 1 : 0]; }), cx = viewport.width / 2, cy = viewport.height / 2;
  await page.evaluate(() => { const r = OMW.App.r; r.look(6, 7, r.zoomRange().mid, true); }); const c0 = await camAt();
  const tall = viewport.height > viewport.width; /* a tall screen slides sideways over the land, a wide one up and down */ await page.mouse.move(cx, cy); await page.mouse.down(); for (const n of [40, 80]) await page.mouse.move(tall ? cx - n : cx, tall ? cy : cy - n, { steps: 3 }); await page.waitForTimeout(120); await page.mouse.up();
  const c1 = await camAt(); check(Math.abs((c1[tall ? 0 : 1] - c0[tall ? 0 : 1]) * c0[2] - 80) < 25 && !c1[3], 'a finger drags the map, and that is no tap');
  await page.waitForFunction(() => OMW.App.r.outland(), null, { timeout: 20000 });
  await tap('#zoom'); await page.waitForTimeout(1200); await shot(page, name + '-2whole'); check(await page.evaluate(() => { const r = OMW.App.r; return Math.abs(r.scale - r.zoomRange().min) < .2; }), 'one button shows the whole map');
  check(await page.evaluate(() => { const r = OMW.App.r, M = OMW.MAP; for (let i = 0; i <= 80; i++) { const p = M.pos(M.length * i / 80, {}), x = r.sx(p.x, p.y), y = r.sy(p.x, p.y); if (x < 4 || x > r.W - 4 || y < 40 || y > r.H - 40) return false; } return true; }), 'zoomed out, the whole road is in sight');
  check(await page.evaluate(() => { const r = OMW.App.r, a = r.outland(), s = r.scale; return r.ox + (a[0] + .5) * s < 1 && r.oy + (a[1] + .5) * s < 1 && r.ox + (a[2] + .5) * s > r.W - 1 && r.oy + (a[3] + .5) * s > r.H - 1; }), 'the land beyond reaches every edge of the screen');
  check(await page.evaluate(() => { const r = OMW.App.r, d = r.c.getImageData(0, 0, r.cv.width, r.cv.height).data; for (let i = 3; i < d.length; i += 4 * 997) if (d[i] < 250) return false; return true; }), 'nothing is left bare beyond the land');
  await tap('#zoom'); await page.waitForTimeout(1200);
  check(await page.evaluate(() => { const r = OMW.App.r, M = OMW.MAP, H = document.querySelector('#hud').getBoundingClientRect().bottom, F = document.querySelector('#foot').getBoundingClientRect().top, b = document.querySelector('#board').getBoundingClientRect().top; for (const [x, y] of M.sites) if (x % 1 === 0) { r.look(x, y, 0, true); const X = r.sx(x, y), Y = r.sy(x, y) + b; if (X < 15 || X > r.W - 15 || Y < H + 4 || Y > F) return false; const t = r.worldAt(X, Y - b); if (Math.hypot(t.x - x, t.y - y) > .12) return false; } return true; }), 'every plot can be seen and tapped');
  const board0 = await page.evaluate(() => { const r = OMW.App.r; return (OMW.MAP.big ? [r.scale, r.W, r.H] : [r.scale, r.ox, r.oy]).join(); });
  await tap('#buildToggle'); await page.waitForTimeout(250); await layout(page, 'tower shop'); await shot(page, name + '-3shop');
  check(await page.evaluate(() => { const c = [...document.querySelectorAll('#dock .shop')]; return c.length === 14 && c.every(b => { const r = b.getBoundingClientRect(); return r.top > 40 && r.bottom < innerHeight && r.left >= 0 && r.right <= innerWidth && r.height >= 44; }); }), 'every tower is offered without scrolling');
  await tap('[data-a=pick][data-v=frost]');
  const spot = await page.evaluate(() => { const t = OMW.App.run.towers[0]; const n = OMW.Run.nearest(OMW.App.run, t.x, t.y); return [n.x, n.y]; });
  await tapTile(page, ...spot, touch);
  check(await page.evaluate(() => !!OMW.App.ghost && OMW.App.run.towers.length === 1), 'first tap previews without buying');
  await page.waitForTimeout(100); await shot(page, name + '-3placing'); await layout(page, 'placing');
  /* onto the other tower: red, and no sale; back again: free */
  const grip = async (x, y) => { const g = await page.evaluate(([x, y]) => { const r = OMW.App.r, g = OMW.App.ghost, b = document.querySelector('#board').getBoundingClientRect(); return [r.sx(g.x, g.y), r.sy(g.x, g.y) + b.top, r.sx(x, y), r.sy(x, y) + b.top]; }, [x, y]); await page.mouse.move(g[0], g[1]); await page.mouse.down(); await page.mouse.move((g[0] + g[2]) / 2, (g[1] + g[3]) / 2, { steps: 3 }); await page.mouse.move(g[2], g[3], { steps: 3 }); /* near an edge the map slides along: aim again */ for (let i = 0; i < 6; i++) { const q = await page.evaluate(([x, y]) => { const r = OMW.App.r, b = document.querySelector('#board').getBoundingClientRect(); return [r.sx(x, y), r.sy(x, y) + b.top]; }, [x, y]); await page.mouse.move(q[0], q[1]); } await page.mouse.up(); await page.waitForTimeout(120); };
  await grip(...await page.evaluate(() => [OMW.App.run.towers[0].x, OMW.App.run.towers[0].y])); await shot(page, name + '-3blocked'); await layout(page, 'placing, blocked');
  check(await page.evaluate(() => !OMW.App.ghost.ok && document.querySelector('[data-a=place]').disabled && /close/.test(document.querySelector('.tell').textContent)), 'a tower dragged onto another one is refused, and says why');
  await grip(...spot); check(await page.evaluate(([x, y]) => OMW.App.ghost.ok && Math.hypot(OMW.App.ghost.x - x, OMW.App.ghost.y - y) < .3, spot), 'dragged back to free ground it may stand');
  await page.evaluate(([x, y]) => OMW.App.setGhost(x, y), spot);
  await tap('[data-a=place]');
  check(await page.evaluate(() => OMW.App.run.towers.length === 2 && OMW.App.run.gold === 80), 'placing spends gold');

  /* inspect, move, sell */
  const view = () => page.evaluate(() => { const r = OMW.App.r; return [r.portrait, r.scale.toFixed(2), r.W, r.H].join(); });
  const before0 = await view();
  await tapTile(page, ...spot, touch);
  await page.waitForTimeout(350);
  check(await page.evaluate(() => { const r = OMW.App.r; r.scenes = []; const cam = { ...r.cam }; OMW.useMap('lagoon'); const t = performance.now(); r.resize(); r.drawGround(); const quick = performance.now() - t < 5000; OMW.useMap('blossom'); r.resize(); r.cam = cam; r.placeCam(); r._cover = null; return quick; }), 'the landscape is painted quickly');
  /* the storm: no hour moves there, and lightning is a glow in one cloud that never lights the screen */
  { /* Settings, Always noon: on, it stays noon, through a wave too; off again, the day goes on from there */
    const set = on => page.evaluate(on => { const A = OMW.App; A.settings.day = on; A.applySettings(); return A.run.clock; }, on), now = () => page.evaluate(() => [OMW.App.run.clock, document.querySelector('#clock').lastChild.textContent, OMW.Sky.NOON, OMW.App.paused || !!OMW.App.modalName]);
    const was = await page.evaluate(() => { const A = OMW.App, c = A.run.clock; A.run.clock = 110; return c; }); await page.waitForTimeout(700); await set(false); await page.waitForTimeout(500); const a = await now(); await page.waitForTimeout(900); const b = await now(); await set(true); await page.waitForTimeout(1200); const c = await now();
    check(a[0] === a[2] && b[0] === a[2] && (a[3] || b[1] === 'Noon'), 'without day and night it is always noon ' + [a, b]); check(c[3] || c[0] > c[2] && c[0] < c[2] + 6, 'switched on again, the day goes on from noon ' + c);
    { const ok = await page.evaluate(async () => { const A = OMW.App, was = A.modalName, day = A.settings.day; A.settings.day = true; A.openSettings(); const sw = () => document.querySelector('[data-a=toggle][data-v=noon]'), lit = () => sw().classList.contains('on'), a = lit(); await new Promise(f => setTimeout(f, 300)); sw().click(); const b = lit() && A.settings.day === false; await new Promise(f => setTimeout(f, 300)); sw().click(); const c = !lit() && A.settings.day === true; A.settings.day = day; A.applySettings(); if (!was) A.closeModal(); return !a && b && c; }); check(ok, 'the switch Always noon is lit exactly when the day stands still'); } await page.evaluate(c => { OMW.App.run.clock = c; }, was); }
  check(await page.evaluate(() => { const A = OMW.App, r = A.r, cam = { ...r.cam }, v = { run: A.run, sim: A.sim }, clock = A.run.clock, st = OMW.Art.strike, was = A.tick, out = []; let ok = true; A.tick = () => {}; OMW.useMap('monsoon'); r.resize(); r.look(3.4, 6, r.zoomRange().min, true);
    const mean = age => { OMW.Art.strike = T => ({ n: 1, age, far: 0, wait: 3, cloud: 0, bolt: true, x: .5 }); r.draw(v, 0, 0); const q = document.createElement('canvas'); q.width = q.height = 160; const g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(r.cv, 0, 0, 160, 160); let m = 0; const d = g.getImageData(0, 0, 160, 160).data; for (let i = 0; i < d.length; i += 4) m += d[i] + d[i + 1] + d[i + 2]; return m / d.length * 4 / 3; };
    try { const dark = mean(-1), lit = mean(.32); out.push(dark, lit); ok = lit - dark < 4 && lit > dark && OMW.Sky.now(10) === OMW.Sky.now(100) && OMW.Sky.label(80) === 'Storm'; } finally { OMW.Art.strike = st; A.tick = was; A.run.clock = clock; OMW.useMap('blossom'); r.resize(); r.cam = cam; r.placeCam(); r._cover = null; } if (!ok) console.log('storm ' + out); return ok && OMW.Sky.label(20) !== 'Storm'; }), 'the storm keeps its hour, and lightning never lights the screen');
  check(before0 === await view(), 'selecting a tower keeps the board the same size and direction: ' + before0 + ' / ' + await view());
  check(await page.evaluate(() => { const r = OMW.App.r, t = OMW.App.sel, c = document.querySelector('#board').getBoundingClientRect(), d = document.querySelector('#dock').getBoundingClientRect(); const x = c.left + r.sx(t.x, t.y) + r.pan.x, y = c.top + r.sy(t.x, t.y) + r.pan.y; return x < d.left || y < d.top; }), 'selected tower is not hidden by its panel');
  check(await page.evaluate(() => OMW.App.sel && OMW.App.sel.type === 'frost'), 'tap selects tower');
  await shot(page, name + '-4inspect'); await layout(page, 'inspect');
  await page.waitForTimeout(200);
  check(await page.evaluate(() => { const body = document.querySelector('#dock .panel-body').getBoundingClientRect(), ups = [...document.querySelectorAll('#dock .up')]; return ups.length > 0 && ups.every(u => { const r = u.getBoundingClientRect(); return r.top >= body.top - 1 && r.bottom <= body.bottom + 1; }); }), 'all upgrades visible without scrolling');
  /* a finger that lifts off a tower where the panel then opens must not press what appears under it */
  if (touch) {
    const spots = await page.evaluate(() => [...document.querySelectorAll('#dock .up')].map(u => { const r = u.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })); let clean = 0;
    for (const [x, y] of spots) {
      await page.evaluate(() => OMW.App.select(null)); await page.waitForTimeout(350);
      await page.evaluate(() => { const A = OMW.App, t = A.run.towers[0]; A.r.towerAtPx = () => t; A.r.tileAt = () => t; });
      await page.touchscreen.tap(x, y); await page.waitForTimeout(60);
      if (await page.evaluate(() => { const A = OMW.App, t = A.sel, ok = t && !t.a && !t.b && !A.confirmSell; delete A.r.towerAtPx; delete A.r.tileAt; return ok; })) clean++; await page.waitForTimeout(300);
    }
    check(clean === spots.length && clean > 1, 'opening a tower never presses its buttons: ' + clean + ' of ' + spots.length);
    await page.evaluate(() => OMW.App.select(OMW.App.run.towers.find(t => t.type === 'frost'))); await page.waitForTimeout(350);
  }
  await tap('[data-a=up][data-v="0"]');
  check(await page.evaluate(() => OMW.App.sel.a === 1), 'upgrade from the panel');
  const free = await page.evaluate(() => { for (const [x, y] of OMW.MAP.sites) if (y > 5 && OMW.Run.canPlace(OMW.App.run, x, y)) return [x, y]; });
  await tap('[data-a=move]'); await page.waitForTimeout(300); await tapTile(page, ...free, touch);
  check(await page.evaluate(([x, y]) => OMW.App.sel.x === x && OMW.App.sel.y === y, free), 'move between waves');
  await tap('[data-a=sell]'); await tap('[data-a=sell]');
  check(await page.evaluate(() => OMW.App.run.towers.length === 1), 'sell needs a confirm tap');

  /* between waves: tap the commander, then open country */
  await tap('[data-a=cancel]').catch(() => 0);
  const h0 = await page.evaluate(() => [OMW.App.sim.hero.x, OMW.App.sim.hero.y]), dest = await page.evaluate(() => { const M = OMW.MAP, h = OMW.App.sim.hero; let best, bd = 0; for (const [x, y] of M.sites) if (x > 2 && x < M.cols - 2 && OMW.Run.canPlace(OMW.App.run, x, y) && M.away(x, y) > .9) { const d = Math.hypot(x - h.x, y - h.y); if (d < 9 && d > bd) { bd = d; best = { x, y }; } } return best; });
  await page.evaluate(() => OMW.App.select(null)); await page.waitForTimeout(150); await tapTile(page, h0[0], h0[1], touch); await tapTile(page, dest.x, dest.y, touch); await page.waitForTimeout(700); await shot(page, name + '-4walk');
  check(await page.evaluate(d => Math.hypot(OMW.App.run.hero.x - d.x, OMW.App.run.hero.y - d.y) < .3 && OMW.MAP.away(OMW.App.run.hero.x, OMW.App.run.hero.y) > .6 && OMW.App.sim.hero.moving, dest), 'the commander walks off the road, across open country');
  await page.evaluate(() => { const A = OMW.App; A.run.heroXp = 1; A.select(null); }); await tap('#herobar [data-a=hero]'); await page.waitForTimeout(150); await layout(page, 'commander panel'); await shot(page, name + '-4hero');
  check(await page.evaluate(() => { const b = document.querySelector('#dock .panel-body').getBoundingClientRect(), u = [...document.querySelectorAll('#dock .up')]; return u.length === 4 && u.every(e => { const r = e.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }); }), 'all four skills visible without scrolling');
  await tap('[data-a=train][data-v="0"]'); check(await page.evaluate(() => OMW.App.run.heroSk[0] === 1 && !OMW.Hero.points(OMW.App.run)), 'a skill point is spent');
  await tap('[data-a=march]'); check(await page.evaluate(() => OMW.App.cmd.kind === 'move' && getComputedStyle(document.querySelector('#dock')).display === 'none'), 'the commander panel steps aside for an order');
  await page.evaluate(() => { OMW.App.run.heroXp = 0; OMW.App.run.heroSk = [0, 0, 0, 0]; OMW.App.select(null); });

  /* barracks troops: ordered from the panel, then by tapping a soldier */
  const camp = await page.evaluate(() => { const { run, sim, r } = OMW.App; for (const [x, y] of OMW.MAP.sites) if (OMW.Run.canPlace(run, x, y)) { const t = OMW.Run.newTower(run, 'barracks', x, y, 0), d = sim.rally(t), p = OMW.MAP.pos(d, {}); if (Math.hypot(p.x - x, p.y - y) > 1.2 || d < 5 || d > OMW.MAP.length - 5) continue; run.towers.push(t); OMW.App.changed(); return { x, y, id: t.id, d }; } });
  const post = () => page.evaluate(id => { const a = OMW.App; return a.sim.rally(a.run.towers.find(t => t.id === id)); }, camp.id), roadAt = d => page.evaluate(d => OMW.MAP.pos(d, {}), d);
  await page.waitForTimeout(200); await tapTile(page, camp.x, camp.y, touch); await shot(page, name + '-4troops0'); await tap('[data-a=troops]'); await page.waitForTimeout(150); await shot(page, name + '-4troops1');
  const go1 = await roadAt(camp.d + 1.6); await tapTile(page, go1.x, go1.y, touch);
  check(Math.abs(await post() - camp.d) > 1, 'barracks troops are posted where you tap'); await page.waitForTimeout(2200); await shot(page, name + '-4troops2');
  const man = await page.evaluate(() => { const h = OMW.App.sim.hero, m = OMW.App.r.troops.slice().sort((a, b) => Math.hypot(b.x - h.x, b.y - h.y) - Math.hypot(a.x - h.x, a.y - h.y))[0]; return { x: m.x, y: m.y - .1 }; }); await tapTile(page, man.x, man.y, touch);
  check(await page.evaluate(() => !!OMW.App.cmd && OMW.App.cmd.kind === 'rally'), 'tapping a soldier picks up the troops');
  const go2 = await roadAt(camp.d - 1.2), was = await post(); await tapTile(page, go2.x, go2.y, touch); check(await post() < was - 1, 'and sends them back');

  /* a tap beside the road plants nothing and ends the order */
  const held = await post();
  const lawn = await page.evaluate(id => { const A = OMW.App, M = OMW.MAP, t = A.run.towers.find(t => t.id === id), far = A.sim.reach(t); for (const r of [.55, .4, .7, .85]) for (let a = 0; a < 6.28; a += .25) { const x = t.x + Math.cos(a) * far * r, y = t.y + Math.sin(a) * far * r; if (x > 1 && y > .5 && x < M.cols - 2 && y < M.rows - 1.5 && M.away(x, y) > 1.1 && !M.wade(x, y) && A.run.towers.every(o => Math.hypot(o.x - x, o.y - y) > .9)) return { x, y }; } }, camp.id);
  await page.evaluate(id => OMW.App.troopOrder(OMW.App.run.towers.find(t => t.id === id)), camp.id); await page.waitForTimeout(200); await shot(page, name + '-4flag'); await tapTile(page, lawn.x, lawn.y, touch);
  check(await page.evaluate(([id, was]) => { const A = OMW.App; return !A.cmd && A.sim.rally(A.run.towers.find(t => t.id === id)) === was; }, [camp.id, held]), 'a tap beside the road plants no flag and ends the order');

  await page.evaluate(([id, d]) => { const A = OMW.App, p = OMW.MAP.pos(d, {}); A.sim.postSquad(A.run.towers.find(t => t.id === id), p.x, p.y); }, [camp.id, camp.d]);

  /* a soldier standing at his post breathes as calmly in a wave as before it: his size once jumped with every step of the fight */
  check(await page.evaluate(() => {
    const A = OMW.App, R = A.r, keep = [A.run, A.sim], od = R.drawSoldier, run = OMW.Run.deserialize(OMW.Run.serialize(A.run)), sim = new OMW.Sim(run), seen = new Map(), t = run.towers.find(t => t.type === 'barracks'), at = OMW.MAP.pos(sim.rally(t), {}), cam = { ...R.cam }; let worst = 0, n = 0;
    R.look(at.x, at.y, null, true); sim.startWave('normal'); sim.queue = []; sim.spawn('grunt', .1).speed = 1e-6;
    R.drawSoldier = function (m) { if (m.hero) return od.apply(this, arguments); const c = this.c, sc = c.scale; let v; c.scale = function (x, y) { v = y; return sc.apply(c, arguments); }; try { od.apply(this, arguments); } finally { delete c.scale; } const o = m.src, was = seen.get(o); if (was !== undefined) { worst = Math.max(worst, Math.abs(v - was)); n++; } seen.set(o, v); };
    try { for (let i = 0; i < 40; i++) { OMW.Art.mark(sim); sim.step(OMW.DT); OMW.Art.between(sim, .5, () => R.draw({ run, sim }, 1 / 60, OMW.DT)); } } finally { R.drawSoldier = od; R.cam = cam; R.placeCam(); R._cover = null; }
    if (!(n > 30 && worst < .003)) console.log('soldiers ' + n + ' ' + worst); return n > 30 && worst < .003 && A.run === keep[0] && A.sim === keep[1];
  }), 'soldiers at their posts stand calmly when a wave begins');

  /* wave */
  await tap('[data-a=warroom]'); await page.waitForTimeout(450); await layout(page, 'war room'); await shot(page, name + '-5war');
  await tap('[data-a=diff][data-v=elite]'); await tap('[data-a=diff][data-v=normal]');
  await tap('[data-a=go]');
  check(await page.evaluate(() => OMW.App.sim.active), 'wave starts');
  await page.waitForTimeout(150); await tapTile(page, camp.x, camp.y, touch); await tap('[data-a=troops]'); await tapTile(page, go1.x, go1.y, touch);
  check(await post() > camp.d + 0.8 && await page.evaluate(() => !OMW.App.cmd && OMW.App.sim.active), 'troops can be moved during a wave');
  await page.waitForTimeout(1500);
  check(board0 === await page.evaluate(() => { const r = OMW.App.r; return (OMW.MAP.big ? [r.scale, r.W, r.H] : [r.scale, r.ox, r.oy]).join(); }), 'the map keeps its size and place during a wave');
  await shot(page, name + '-6combat'); await layout(page, 'combat');
  await tap('#pause');
  const t0 = await page.evaluate(() => OMW.App.sim.time); await page.waitForTimeout(300);
  check(t0 === await page.evaluate(() => OMW.App.sim.time), 'pause freezes the simulation');
  await tap('#pause'); await tap('#speed'); await tap('#speed');
  await page.evaluate(() => { OMW.App.speed = 24; });
  await page.waitForSelector('#card.cleared.go', { timeout: 60000 }); await page.waitForTimeout(900); /* looked at before the picture is taken: a large one takes longer than the banner stays */
  check(await page.evaluate(() => /Wave 1 cleared/.test(document.querySelector('#card').textContent) && !document.querySelector('#overlay .sheet')), 'a banner celebrates the cleared wave'); await shot(page, name + '-6cleared');
  await page.waitForSelector('#overlay.on [data-a=shop]', { timeout: 60000 });
  await shot(page, name + '-7report'); await layout(page, 'report');
  await tap('#overlay [data-a=shop]'); await page.waitForTimeout(1500); await shot(page, name + '-8shop'); await layout(page, 'shop');
  check(await page.evaluate(() => { const b = document.querySelector('.shelf').getBoundingClientRect(), w = [...document.querySelectorAll('.ware')]; return w.length === 4 && w.every(e => { const r = e.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }); }), 'every card in the shop is visible without scrolling');

  /* the other side of the stall: one-time skills */
  await page.evaluate(() => { OMW.App.run.gold += 30; }); await tap('[data-a=shopskills]'); await page.waitForTimeout(900); await shot(page, name + '-8skills'); await layout(page, 'skills');
  await tap('[data-a=buyitem][data-v=mine]'); check(await page.evaluate(() => { const b = document.querySelector('.shelf'), w = [...document.querySelectorAll('.skill .tag')]; return OMW.App.run.items.mine === 2 && w.length === 5 && b.scrollHeight - b.clientHeight < 3 && w.every(e => e.getBoundingClientRect().height >= 36); }), 'a skill is bought, and all five are in view');
  await page.evaluate(() => { OMW.App.save(); });
  /* reload restores the same shop */
  const before = await page.evaluate(() => JSON.stringify([OMW.App.run.gold, OMW.App.run.shop, OMW.App.run.towers.length]));
  await page.reload(); await ready(page); await tap('[data-a=continue]'); await tap('#shop'); await page.waitForTimeout(1200);
  check(before === await page.evaluate(() => JSON.stringify([OMW.App.run.gold, OMW.App.run.shop, OMW.App.run.towers.length])), 'reload brings back the same cards');
  await page.evaluate(() => { OMW.App.run.gold += 500; OMW.App.openShop(true); }); await tap('[data-a=buycard][data-v="0"]'); await page.waitForTimeout(400); await shot(page, name + '-8bought');
  check(await page.evaluate(() => { const r = OMW.App.run; return r.shop[0].sold && r.wave === 2 && r.phase === 'build' && !!document.querySelector('.ware.sold strong'); }), 'a card is bought and stamped');
  /* a hand of five: sell for the price paid, swap when it is full */
  await page.evaluate(() => { const A = OMW.App, r = A.run; r.gold = 3000; for (const m of OMW.MUTATIONS) if (OMW.Run.hand(r).length < 5 && !r.muts[m.id] && m.id !== 'rampart' && m.id !== 'blood_contract' && !r.shop.some(c => c.id === m.id)) { r.muts[m.id] = 1; r.paid[m.id] = 55; } A.openShop(true); });
  { const n = await page.evaluate(() => OMW.App.run.shop.findIndex(c => c.kind === 'mut' && !c.sold)); await page.waitForTimeout(200); await layout(page, 'full hand'); await shot(page, name + '-8hand'); await tap(`[data-a=buycard][data-v="${n}"]`); await page.waitForTimeout(200);
    check(await page.evaluate(n => { const r = OMW.App.run; return r.gold === 3000 && !r.shop[n].sold && OMW.Run.hand(r).length === 5 && OMW.App.modalName === 'shop'; }, n), 'a full hand buys no card');
    await tap('#overlay .mine'); await page.waitForTimeout(250); await layout(page, 'your cards'); await shot(page, name + '-8cards'); const id = await page.evaluate(() => document.querySelector('[data-a=sellcard]').dataset.v), g = await page.evaluate(id => OMW.App.run.gold + OMW.Run.cardWorth(OMW.App.run, id), id); await tap(`[data-a=sellcard][data-v="${id}"]`);
    check(await page.evaluate(([id, g]) => { const r = OMW.App.run; return !r.muts[id] && r.gold === g && OMW.Run.hand(r).length === 4 && document.querySelectorAll('.held').length === 4; }, [id, g]), 'a card sells for what it cost'); await tap('#overlay .x'); check(await page.evaluate(() => OMW.App.modalName === 'shop'), 'and back to the shop'); await tap(`[data-a=buycard][data-v="${n}"]`); check(await page.evaluate(n => OMW.App.run.shop[n].sold && OMW.Run.hand(OMW.App.run).length === 5, n), 'with a free place a card can be bought again'); }
  await tap('[data-a=reroll]'); check(await page.evaluate(() => OMW.App.run.shop.every(c => !c.sold) && OMW.App.run.rerolls === 1), 'new cards for gold'); await page.waitForTimeout(900); await tap('#overlay [data-a=close]');

  /* quit mid-wave, resume at the start of the wave */
  await tap('[data-a=warroom]'); await tap('[data-a=go]'); await page.waitForTimeout(800);
  check(await page.evaluate(() => { const bar = [...document.querySelectorAll('#herobar button')].map(b => b.getBoundingClientRect()), r = OMW.App.r, b = document.querySelector('#board').getBoundingClientRect(); return bar.length === 3 && bar.every(f => f.width >= 40 && f.height >= 40 && f.bottom <= innerHeight + 1 && (OMW.MAP.big || f.right <= b.left + r.ox + 1 || f.top >= b.top + r.sy(OMW.MAP.cols - 1, OMW.MAP.rows - 1) + r.scale / 2 - 1)); }), 'commander controls are finger sized and never over the playable tiles');
  const to = await page.evaluate(() => { const h = OMW.App.run.hero; return OMW.MAP.pos(OMW.Hero.nearest(h.x, h.y).d > 12 ? 6 : 20, {}); }), home = await page.evaluate(() => ({ ...OMW.App.run.hero }));
  await tap('[data-a=hero]'); await tapTile(page, to.x, to.y, touch);
  check(await page.evaluate(h => !OMW.App.cmd && Math.hypot(OMW.App.run.hero.x - h.x, OMW.App.run.hero.y - h.y) > 1, home), 'the commander is sent on during a wave');
  await tap('[data-a=power][data-v="0"]'); await tapTile(page, to.x, to.y, touch);
  check(await page.evaluate(() => OMW.App.sim.hero.ready[0] > 10), 'an aimed power is cast where you tap');
  await page.reload(); await ready(page); await tap('[data-a=continue]');
  check(await page.evaluate(() => OMW.App.run.wave === 2 && !OMW.App.sim.active), 'mid-wave reload returns to the start of the wave');

  /* a mid/late-game board for visuals and performance */
  await page.evaluate(() => {
    const A = OMW.App, run = A.run;
    run.wave = 17; run.gold = 99999; run.hp = run.maxHp = 999;
    const list = ['venom', 'frost', 'tesla', 'reactor', 'chronos', 'mortar', 'inferno', 'midas', 'parasite', 'ballista', 'tesla', 'venom', 'inferno'];
    for (const type of list) { let best, bv = -1; for (const [x, y] of OMW.MAP.sites) if (OMW.Run.canPlace(run, x, y)) { const v = OMW.MAP.coverage(x, y, 2.4) + run.towers.filter(t => Math.abs(t.x - x) < 2 && Math.abs(t.y - y) < 2).length; if (v > bv) { bv = v; best = [x, y]; } } const t = OMW.Run.buy(run, type, ...best); if (t) { OMW.Run.upgrade(run, t, 0); OMW.Run.upgrade(run, t, 0); OMW.Run.upgrade(run, t, 1); } }
    for (const m of ['contagion', 'necrotic_bloom', 'shatter', 'wildfire', 'static_harvest', 'cold_rot', 'pathogen', 'echo', 'shrapnel']) run.muts[m] = 1;
    A.changed();
  });
  await tap('[data-a=warroom]'); await tap('[data-a=go]');
  /* skip the long march: the fight should be on while we measure and look */
  await page.evaluate(() => { const s = OMW.App.sim; for (let i = 0; i < 9000 && s.active && !s.enemies.some(e => OMW.App.run.towers.some(t => Math.hypot(t.x - e.x, t.y - e.y) < 2.2)); i++) s.step(OMW.DT); const t = OMW.App.run.towers[1]; if (OMW.MAP.big) OMW.App.r.look(t.x, t.y, 0, true); });
  const perf = await page.evaluate(() => new Promise(res => { OMW.App.speed = 2; let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = now => { worst = Math.max(worst, now - last); last = now; n++; if (now - t0 < 5000) requestAnimationFrame(f); else res({ fps: n / ((now - t0) / 1000), worst }); }; requestAnimationFrame(f); }));
  console.log('  info stress fps ' + perf.fps.toFixed(0) + ' (worst frame ' + perf.worst.toFixed(0) + 'ms, software rendering)');
  await shot(page, name + '-9big');
  check(await page.evaluate(() => { const look = (t, a, b) => { const c = document.createElement('canvas'); c.width = c.height = 90; const g = c.getContext('2d'); g.translate(45, 45); OMW.Art.towerIcon(g, t, 90, { a, b, emp: 0 }); return c.toDataURL(); };
      return Object.keys(OMW.TOWERS).filter(t => !OMW.TOWERS[t].fused).every(t => new Set([[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [0, 2], [0, 3]].map(q => look(t, ...q))).size === 7); }), 'every upgrade of every tower looks different');
  check(await page.evaluate(() => { const f = document.querySelector('#feed').getBoundingClientRect(), b = document.querySelector('#board').getBoundingClientRect(); return f.width > 0 && document.querySelector('#feed').children.length > 0 && (OMW.MAP.big ||f.top >= b.top + OMW.App.r.sy(OMW.MAP.cols - 1, OMW.MAP.rows - 1) + OMW.App.r.scale / 2 - 1 || f.bottom <= b.top + OMW.App.r.oy + 1); }), 'battle notifications stay over the scenery, never over the playable tiles');
  await tap('#buildToggle'); await layout(page, 'combat build panel');
  await page.evaluate(() => { OMW.App.select(OMW.App.run.towers.find(t => t.a + t.b >= 4) || OMW.App.run.towers[1]); });
  await page.waitForTimeout(300);
  check(await page.evaluate(() => { const body = document.querySelector('#dock .panel-body').getBoundingClientRect(), ups = [...document.querySelectorAll('#dock .up')]; return ups.length >= 2 && ups.every(u => u.getBoundingClientRect().bottom <= body.bottom + 1); }), 'upgraded tower: every upgrade row visible');
  await shot(page, name + '-9upgrades');

  /* defeat */
  await page.evaluate(() => { OMW.App.run.hp = 1; OMW.App.run.towers.length = 0; OMW.App.sim.refresh(); OMW.App.speed = 24; });
  await page.waitForSelector('#overlay.on [data-a=restart]', { timeout: 90000 });
  check(await page.evaluate(() => !localStorage.getItem('omw.run')), 'defeat clears the save');
  await layout(page, 'defeat'); await shot(page, name + '-10defeat');
  await tap('[data-a=restart]');
  check(await page.evaluate(() => OMW.App.run.wave === 1 && OMW.App.run.hp === 20), 'restart');

  /* a busy battle stays light: nobody off screen is drawn, and the ground never shakes */
  check(await page.evaluate(() => { const A = OMW.App, r = A.r, o = r.drawTowerAt, seen = new Set(), v = { run: A.run, sim: A.sim }, out = A.run.towers.filter(t => !r.seen(r.sx(t.x, t.y), r.sy(t.x, t.y), r.scale * 2.4)); r.drawTowerAt = function (t) { seen.add(t.id); return o.apply(this, arguments); }; try { r.draw(v, 0, 0); } finally { delete r.drawTowerAt; } return !r.opts.shake && !r.shake && seen.size + out.length === A.run.towers.length && out.every(t => !seen.has(t.id)); }), 'only what is in view is drawn');
  /* between two steps of the rules everyone glides, and is put back exactly */
  check(await page.evaluate(() => { const m = { x: 1, y: 2, d: 3 }, sim = { enemies: [m], shots: [], minions: [], rts: new Map(), hero: null }; OMW.Art.mark(sim); m.x = 1.2; m.d = 3.2; let seen = 0; OMW.Art.between(sim, .5, () => { seen = m.x; }); return Math.abs(seen - 1.1) < 1e-9 && m.x === 1.2 && m.d === 3.2; }), 'figures glide between steps');
  check(await page.evaluate(() => { const drawn = (hz, slow) => { const P = Object.assign({}, OMW.Pace, { gaps: [], every: 1, last: 0, done: 0 }); let t = 1, n = 0, uneven = 0, was = 0; for (let i = 0; i < 1200; i++) { t += slow && i % 7 === 0 ? 2 / hz : 1 / hz; const d = P.beat(t); if (i >= 600 && d) { n++; if (was && !slow && Math.abs(t - was - (hz > 105 ? 2 : 1) / hz) > .001) uneven++; was = t; } } return uneven ? 0 : P.every; }; return drawn(120) === 2 && drawn(120, 1) === 2 && drawn(60) === 1 && drawn(60, 1) === 1 && drawn(90) === 1; }), 'sixty even pictures a second, on a fast screen too');
  /* the picture: `best` never softens, `auto` softens on a slow phone and comes back on a rested one */
  check(await page.evaluate(() => { const r = OMW.App.r, was = r.quality, time = r.time, run = (dt, n) => { for (let i = 0; i < n; i++) { r.time += dt; r.watch(dt); } }, full = r.dpr; r.setQuality('best'); run(.05, 3000); const a = r.dpr === full; r.setQuality('auto'); run(.05, 3000); const b = r.calm && r.dpr >= Math.min(full, 2.4); run(.016, 15000); const c = !r.calm && r.dpr === full; localStorage.removeItem('omw.sharp2'); r.time = time; r.setQuality(was); return a && b && c; }), 'the picture stays sharp, or comes back');
  /* the phone's back button: closes what is open, pauses, resumes, and lets go only at the title */
  check(await page.evaluate(() => { const A = OMW.App; A.closeModal(); A.select(null); A.dockOpen = true; const a = A.back() && !A.dockOpen && !A.modalName, b = A.back() && A.modalName === 'pause', c = A.back() && !A.modalName; return a && b && c; }), 'back steps out one thing at a time');
  /* damage numbers are written, readable, and share a small stock of canvases */
  check(await page.evaluate(() => {
    const r = OMW.App.r, c = r.c, v = document.createElement('canvas'), g = v.getContext('2d'), t = r.time; v.width = v.height = 300; r.c = g; r.digits = null; let ok = true;
    try { for (let i = 0; i < 200; i++) { r.time += .1; g.clearRect(0, 0, 300, 300); r.drawNumber('' + (100 + i), '#fff', 14, 150, 150, 1); if (i % 50 === 0) { const d = g.getImageData(0, 0, 300, 300).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 200 && d[k] > 200) n++; ok = ok && n > 20; } } ok = ok && Object.values(r.digits)[0].size <= 40; } finally { r.c = c; r.time = t; r.digits = null; }
    const n = []; r.nums = []; const was = r.drawNumber, on = r.opts.numbers; r.opts.numbers = true; r.drawNumber = function (x) { n.push(x); }; r.number({ x: 5, y: 5, v: 123 }); const made = r.nums.length; r.drawNumber = was; r.opts.numbers = on; r.nums = []; return ok && made === 1;
  }), 'damage numbers can be read and cost no new canvases');
  /* the balls roll with the road, one picture for every angle; round creatures never turn over on a bend */
  check(await page.evaluate(() => {
    const A = OMW.App, R = A.r, foe = (type, d, face) => ({ type, def: OMW.ENEMIES[type], id: 4, d, x: 5, y: 5, hp: 9, maxHp: 9, out: 2, frozen: 0, holdT: 0, chillT: 0, _face: face });
    R.foes = new Map(); const ball = foe('hound', 3, 1), back = foe('runner', 3, -1), shell = foe('grunt', 3, -1), at = e => { R.drawUnit(e, R.sx(5, 5), R.sy(5, 5), R.time); };
    at(ball); at(back); at(shell); const a = ball._roll, b = back._roll, n = R.sprites.size; for (let i = 0; i < 40; i++) { ball.d += .05; back.d += .05; at(ball); at(back); } at(shell);
    return ball._roll - a > 2 && back._roll - b < -2 && R.sprites.size - n <= 2 && shell._side === 1 && OMW.Art.stepN('hound') === 1 && OMW.Art.fallN('hound') === 15;
  }), 'balls roll with the road and round creatures never flip');
  /* the map sticks to the finger from the first pixel: no dead stretch, no jump */
  check(await page.evaluate(() => {
    const A = OMW.App, R = A.r, el = document.querySelector('#board'), b = el.getBoundingClientRect(), was = A.onBoard; let taps = 0; if (!OMW.MAP.big || A.screen !== 'game' || A.modalName) return true; A.onBoard = () => { taps++; };
    R.look(6, 7, R.zoomRange().mid, true); const x = b.left + b.width / 2, y = b.top + b.height / 2, ev = (t, dx) => el.dispatchEvent(new PointerEvent(t, { pointerId: 77, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: tall ? x + dx : x, clientY: tall ? y : y + dx })), tall = innerHeight > innerWidth, at = () => (tall ? R.cam.x : R.cam.y) * R.scale;
    let c = at(), even = true; ev('pointerdown', 0); for (const d of [2, 5, 9, 14, 30]) { ev('pointermove', d); if (Math.abs(at() - (c - d)) > .01) even = false; } ev('pointerup', 30); const drag = taps; ev('pointerdown', 0); ev('pointermove', 2); ev('pointerup', 2); A.onBoard = was; R.stopCam(); return even && drag === 0 && taps === 1;
  }), 'the map follows the finger from the first pixel, and a tap is still a tap');
  /* Android's web view keeps canvases below 128 x 129 pixels off the graphics chip. A pattern from one of them drags the whole board off it, and one that is mixed anew
     in every picture is copied back and forth: the waterfall once ran at 20 pictures a second in the app and at 60 in the browser */
  check(await page.evaluate(() => {
    const A = OMW.App, R = A.r, was = A.tick; if (!OMW.MAP.big || A.screen !== 'game') return true; const P = CanvasRenderingContext2D.prototype, d = P.drawImage, p = P.createPattern, small = v => v instanceof HTMLCanvasElement && v.width * v.height < 128 * 129, v = { run: A.run, sim: A.sim }, home = OMW.MAP.id, bad = new Map(); let n = 0;
    A.tick = () => {}; P.createPattern = function (im) { if (n > 30 && (this.canvas === R.cv || small(this.canvas) || small(im))) bad.set('pattern', (bad.get('pattern') || 0) + 1); return p.apply(this, arguments); };
    P.drawImage = function (im) { if (n > 30 && small(this.canvas) && im instanceof HTMLCanvasElement && !small(im)) { const k = 'copy to ' + this.canvas.width + 'x' + this.canvas.height; bad.set(k, (bad.get(k) || 0) + 1); } return d.apply(this, arguments); };
    try { for (const id of ['blossom', 'lagoon', 'monsoon', 'desert', 'autumn', 'ruins', 'winter', 'sky', 'harbour', 'garden']) { OMW.useMap(id); n = 0; const f = { blossom: [8, 10], lagoon: [4, 8], monsoon: [4, 8], desert: [4, 8], autumn: [4, 8], ruins: [4, 8], winter: [4, 8], sky: [12, 3], harbour: [12, 3], garden: [12, 4] }[id]; for (; n < 120; n++) { R.look(f[0] + 7 * Math.sin(n / 12), f[1] + 4 * Math.sin(n / 19), null, true); R.time += 1 / 60; R.draw(v, 1 / 60, 0); } } } finally { P.drawImage = d; P.createPattern = p; A.tick = was; OMW.useMap(home); }
    const often = [...bad].filter(q => q[0] === 'pattern' || q[1] > 40); if (often.length) console.log('small canvases ' + JSON.stringify(often)); return !often.length;
  }), 'the water is mixed on canvases that Android keeps on the graphics chip');
  /* dragging must not make new pictures: thrown-away map pieces once filled the phone's memory */
  check(await page.evaluate(async () => {
    const A = OMW.App, R = A.r, was = A.tick; if (!OMW.MAP.big || A.screen !== 'game' || !R.hasSharp()) return true; const wait = ms => new Promise(r => setTimeout(r, ms)), v = { run: A.run, sim: A.sim };
    R.look(6, 7, R.zoomRange().mid, true); let st; for (let i = 0; i < 400; i++) { await wait(20); st = R.sharpState(); if (st.held >= 20 && st.at === st.held && (st.held === 40 || st.bytes > 7e7)) break; }
    const o = CanvasRenderingContext2D.prototype.drawImage; let fresh = 0; A.tick = () => {}; CanvasRenderingContext2D.prototype.drawImage = function (im) { if (im instanceof ImageBitmap && im.width > 200 && im.width === Math.round((34.7 + 3.7) / 8 * 220 * st.level)) fresh++; return o.apply(this, arguments); };
    try { for (let i = 0; i < 160; i++) { R.dragCam(i % 80 < 40 ? -14 : 14, 0); R.draw(v, 1 / 60, 0); if (i % 8 === 0) await wait(4); } } finally { CanvasRenderingContext2D.prototype.drawImage = o; A.tick = was; }
    const end = R.sharpState(); return end.bytes < 1e8 && (st.held < 40 || fresh === 0) && st.held >= 12;
  }), 'a drag unpacks nothing again, and the map stays within its share of memory');
  /* the user's wish: lightning never lights up the whole screen */
  check(await page.evaluate(() => {
    const A = OMW.App, R = A.r, c = R.c, real = c.fillRect; let big = 0;
    c.fillRect = function (x, y, w, h) { if (w >= R.W * .9 && h >= R.H * .9 && c.globalCompositeOperation === 'lighter') big++; return real.apply(this, arguments); };
    A.sim.fxq.push({ k: 'storm', x: 5, y: 5 }, { k: 'bolt', x: 5, y: 5, x2: 6, y2: 5, c: '#b58cff' });
    for (let i = 0; i < 4; i++) A.tick(.0167); delete c.fillRect; return big === 0;
  }), 'lightning does not flash the screen');
  /* the plants at a tower's foot lie under the links, never over them */
  check(await page.evaluate(async () => {
    const A = OMW.App, R = A.r, seen = [], foot = R.footing, at = R.drawTowerAt, was = A.run.towers.slice(), s = R.scale, t = OMW.Run.newTower(A.run, 'venom', (R.W / 2 - R.sx(0, 0)) / s, (R.H / 2 - R.sy(0, 0)) / (R.sy(0, 1) - R.sy(0, 0)), 0); /* in the middle of the picture: what is out of view is skipped */ A.run.towers.push(t); R.footing = function (...a) { seen.push('foot'); return foot.apply(this, a); }; R.drawTowerAt = function (...a) { if (a[0].id !== undefined) seen.push('tower'); return at.apply(this, a); };
    R.drawFeet(A.run, {}, (x, y) => R.sx(x, y), (x, y) => R.sy(x, y)); const alone = seen.length && !seen.includes('tower'); seen.length = 0; R.drawTowerAt(t, 'venom', 0, 0, 0, 0); const clean = !seen.includes('foot'); delete R.footing; R.footing = foot; R.drawTowerAt = at; A.run.towers = was; return !!alone && clean;
  }), 'no bush at a tower covers a link');
  /* the mortar shows as many tubes as it fires */
  check(await page.evaluate(() => { const A = OMW.App.r && OMW.Art, st = (a, b) => A.stage.of('mortar', a, b, 0); return !!A.tubes('mortar') && [[0, 0, 1], [1, 1, 1], [2, 0, 2], [1, 2, 2], [3, 1, 3], [1, 3, 3]].every(([a, b, n]) => A.tubes('mortar', st(a, b)).at.length === n && OMW.Run && 1 + (a > 1) + (a > 2) + (b > 1) + (b > 2) === n) && A.tubes('goldcannon', A.stage.of('goldcannon', 0, 0, 0)).at.length === 3; }), 'the mortar grows to three tubes and no more');
  /* fire towers pour one unbroken stream: once lit it stays lit while there is something to burn */
  check(await page.evaluate(async () => {
    const A = OMW.App, R = A.r; await new Promise(r => setTimeout(r, 300)); const t = { id: 991, type: 'inferno', x: 5, y: 5, a: 0, b: 0 }, foe = { x: 6, y: 5.5, def: {} }, rt = {}, sim = { active: true, time: 1, rt: () => rt }, was = R._jets, X = (x, y) => R.sx(x, y), Y = (x, y) => R.sy(x, y), time = R.time; R._jets = null; let ok = 0;
    for (let i = 0; i < 90; i++) { if (i % 18 === 0) { rt._aim = foe; rt._shot = sim.time; rt._pause = .6; } sim.time += 1 / 30; R.time += 1 / 30; R.drawJets(sim, { towers: [t] }, X, Y); const j = R._jets.get(991); if (j && !j.gone) ok++; }
    for (let i = 0; i < 60; i++) { sim.time += 1 / 30; R.time += 1 / 30; R.drawJets(sim, { towers: [t] }, X, Y); } const out = !R._jets.size; R._jets = was; R.time = time; return ok === 90 && out;
  }), 'the flame tower burns without a break and goes out when all is quiet');
  /* music and every effect, at every hour, really make a sound */
  check(await page.evaluate(async () => {
    const A = OMW.Audio, loud = async (level, hour, name, map) => { const c = new OfflineAudioContext(2, 8000 * (name ? 2 : 8), 8000), b = await A.sketch(c, 8, level, hour, name, map); let p = 0; for (const v of b.getChannelData(0)) { if (!(v === v)) return 9; p = Math.max(p, Math.abs(v)); } return p; }, out = [];
    for (const h of ['morning', 'noon', 'evening', 'night']) out.push(await loud(1, h), await loud(1, h, null, 'lagoon')); out.push(await loud(1, 'storm', null, 'monsoon'), await loud(4, 'storm', null, 'monsoon'), await loud(1, 'storm', 'rain'), await loud(1, 'storm', 'thunder')); out.push(await loud(4, 'evening'), await loud(4, 'evening', null, 'lagoon')); for (const n of A.names) out.push(await loud(1, 'noon', n));
    return out.every(v => v > .01 && v <= 1.05);
  }), 'music and effects sound at every hour');
  /* fusing in the middle of a wave, from the panel */
  await page.evaluate(() => { const A = OMW.App, R = OMW.Run, r = A.run; r.towers = []; const n = R.nearest(r, 9, 6); r.towers.push(Object.assign(R.newTower(r, 'venom', n.x, n.y, 60), { a: 3, b: 1 })); const m = R.nearest(r, n.x + .4, n.y); r.towers.push(Object.assign(R.newTower(r, 'inferno', m.x, m.y, 60), { a: 1, b: 3 })); r.gold = 500; r.hp = r.maxHp = 1e6; A.speed = 1; A.startWave('normal'); A.select(r.towers[0]); });
  await page.waitForTimeout(500); await shot(page, name + '-10fuse'); await layout(page, 'fusion panel'); await tap('.fuse-now');
  check(await page.evaluate(() => { const r = OMW.App.run; return OMW.App.sim.active && r.towers.length === 1 && r.towers[0].type === 'plaguefire' && r.gold < 400; }), 'two towers fuse during a wave');

  /* victory and endless */
  await page.evaluate(() => { const A = OMW.App; A.run.wave = 20; A.run.hp = A.run.maxHp = 1e6; A.speed = 24; A.startWave('normal'); const s = A.sim; s.queue = s.queue.slice(0, 1); s.queue[0].at = 0; });
  await page.waitForSelector('#overlay.on [data-a=end-win]', { timeout: 90000 });
  await tap('[data-a=end-win]'); await layout(page, 'victory'); await shot(page, name + '-11victory');
  await tap('[data-a=endless]');
  check(await page.evaluate(() => OMW.App.run.endless && OMW.App.run.phase === 'build' && !!document.querySelector('.ware')), 'endless mode continues');
  await page.waitForTimeout(900); await tap('#overlay [data-a=close]');
  check(await page.evaluate(() => OMW.App.run.wave === 21), 'wave 21');

  /* menus */
  await tap('[data-a=gamemenu]'); await layout(page, 'pause menu'); await tap('[data-a=menu]');
  await tap('[data-a=codex]'); await tap('[data-a=tab][data-v=mutations]'); await page.waitForTimeout(400); await shot(page, name + '-12codex'); await layout(page, 'codex');
  await tap('#overlay [data-a=close]'); await tap('[data-a=settings]'); await layout(page, 'settings');
  { const box = await page.locator('[data-vol=music]').boundingBox(), y = box.y + box.height / 2; await page.mouse.move(box.x + box.width * .75, y); await page.mouse.down(); await page.mouse.move(box.x + box.width * .3, y, { steps: 4 }); await page.mouse.up();
    check(await page.evaluate(() => { const v = OMW.App.settings.musicVol, kept = JSON.parse(localStorage.getItem('omw.settings')).musicVol; return v > 15 && v < 45 && kept === v && OMW.Audio.vol.music === v && document.querySelector('.vol output').textContent === v + '%'; }), 'the music slider can be dragged and is remembered'); } await tap('#overlay [data-a=close]');
  await tap('[data-a=help]'); await tap('#overlay [data-a=close]'); await tap('[data-a=stats]'); await tap('#overlay [data-a=close]');
  check(!errors.length, 'no console errors ' + errors.slice(0, 3).join(' | '));
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch(), server = await require('../tools/serve')(); url = server.url;
  /* an optional last argument picks one screen: land, port, small or desk */
  const only = process.argv[3], screens = [['land', 844, 390, true], ['port', 390, 844, true], ['small', 640, 360, true], ['desk', 1366, 768, false]];
  for (const [name, width, height, touch] of screens) if (!only || only === name) await run(browser, name, { width, height }, touch);
  await browser.close();
  console.log('\n' + (failures ? failures + ' FAILURES' : 'all browser checks passed'));
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
