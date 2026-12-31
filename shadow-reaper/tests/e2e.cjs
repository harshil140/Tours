// Browser end-to-end test: node tests/e2e.cjs   (needs Playwright + Chromium)
const { chromium } = require('playwright');
const path = require('node:path');
const url = 'file://' + path.join(__dirname, '..', 'dist', 'index.html');

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  await page.waitForFunction(() => window.shadowReaper);
  await page.evaluate(() => {
    const g = window.shadowReaper;
    const update = g.update.bind(g);
    g.update = () => {}; // the test drives the clock itself
    window.T = {
      g,
      tick(n, drawEvery = 6) {
        const draw = g.draw.bind(g);
        for (let i = 0; i < n; i++) {
          g.draw = i % drawEvery === 0 ? draw : () => {};
          g.stop = 0;
          update(1 / 60);
        }
        g.draw = draw;
        draw(0, 1 / 60);
        g.scene.render();
      },
      start(seed = 11, mode = 'standard') { g.ui.close(); g.startRun(mode, { seed }); g.player.dashCd = 1e9; },
      // place a calm enemy in front of the player in open ground
      duel(type = 'guard', dist = 34) {
        const p = g.player;
        for (const e of g.enemies) e.destroy();
        g.enemies.length = 0;
        const e = g.spawnEnemy(type, p.x + dist, p.y, { trait: 'disciplined', patrol: [{ x: p.x + dist, y: p.y }] });
        e.facing = Math.PI;
        p.facing = 0;
        g.input.mouse.moved = false;
        return e;
      },
    };
  });
  const results = [];
  const check = (name, ok, info = '') => results.push({ name, ok: !!ok, info });

  // movement and collision
  let r = await page.evaluate(() => {
    T.start();
    const g = T.g, p = g.player;
    let inside = true;
    const x0 = p.x;
    for (const key of ['KeyD', 'KeyS', 'KeyA', 'KeyW']) {
      g.input.keys.add(key);
      for (let i = 0; i < 150; i++) { p.hp = 100; T.tick(1, 99); inside &&= g.nav.fits(p.x, p.y, p.radius, true); }
      g.input.keys.delete(key);
    }
    return { inside, moved: Math.abs(p.x - x0) >= 0 };
  });
  check('player never enters a wall', r.inside);

  // every weapon damages a foe through its real animation hit window
  r = await page.evaluate(() => {
    const out = {};
    for (const id of Object.keys(T.g.dev.WEAPONS)) {
      T.g.save.weapon = id;
      T.start(21);
      const g = T.g;
      const e = T.duel('knight', id === 'spear' ? 70 : 36);
      e.hp = e.maxHp = 100000;
      e.setState('combat'); // already fighting, so this is not an assassination
      e.update = () => {}; // hold still so every swing is measured
      let early = false;
      g.input.press('attack'); g.input.release('attack');
      T.tick(2);
      early = e.hp < e.maxHp; // no damage before the active window
      T.tick(70);
      const light = e.maxHp - e.hp;
      const before = e.hp;
      e.x = g.player.x + (id === 'spear' ? 70 : 36); e.y = g.player.y;
      g.input.press('attack');
      g.input.pressedAt.attack -= 1000;
      T.tick(40);
      g.input.release('attack');
      T.tick(100);
      out[id] = { early, light: Math.round(light), heavy: Math.round(before - e.hp) };
    }
    T.g.save.weapon = 'daggers';
    return out;
  });
  for (const [id, v] of Object.entries(r)) check('weapon ' + id, !v.early && v.light > 0 && v.heavy > 0, JSON.stringify(v));

  r = await page.evaluate(() => {
    T.start(31);
    const g = T.g, p = g.player;
    let e = T.duel('guard', 40);
    e.facing = 0; // back turned
    T.tick(2);
    const ctx = g.context?.kind;
    g.input.press('interact'); T.tick(60);
    const assassinated = !e.alive;
    e = T.duel('guard', 130);
    e.facing = 0;
    p.energy = 100;
    g.input.press('dagger'); T.tick(2); g.input.release('dagger'); T.tick(120);
    const dagger = e.hp < e.maxHp, returned = g.abilities.daggers.length === 0;
    for (const t of g.level.torches) t.lit = false;
    g.scene.theme = { ...g.scene.theme, sunny: false }; // darkness everywhere, so any spot will do
    g.scene.bakeLight();
    const x = p.x;
    g.input.press('step'); T.tick(12); g.input.release('step'); T.tick(10);
    return { ctx, assassinated, dagger, returned, stepped: Math.abs(p.x - x) > 20 || p.stepUsed > 0, inside: g.nav.fits(p.x, p.y, p.radius, true) };
  });
  const smart = await page.evaluate(() => {
    const press = (dist) => {
      T.start(31);
      const g = T.g;
      const e = T.duel('guard', dist);
      e.facing = 0;
      T.tick(2);
      g.input.press('attack'); T.tick(2); g.input.release('attack');
      return { thrown: g.abilities.daggers.length > 0, act: g.player.action?.type };
    };
    return { far: press(170), near: press(40) };
  });
  check('attack throws at range, strikes up close', smart.far.thrown && !smart.near.thrown, JSON.stringify(smart));
  const rush = await page.evaluate(() => {
    const run = (press) => {
      T.start(31);
      const g = T.g, p = g.player;
      p.dashCd = 0;
      const e = T.duel('guard', 95);
      p.invuln = 99;
      const x = p.x;
      if (press) { g.input.press('attack'); T.tick(2); g.input.release('attack'); }
      T.tick(40);
      return { hit: e.hp < e.maxHp, dead: !e.alive, moved: p.x - x };
    };
    return { pressed: run(true), idle: run(false) };
  });
  check('attack dash-kills a foe in the circle', rush.pressed.dead && rush.pressed.moved > 20 && !rush.idle.hit && Math.abs(rush.idle.moved) < 5, JSON.stringify(rush));
  const seenRule = await page.evaluate(() => {
    T.start(31);
    const g = T.g, p = g.player;
    p.dashCd = 0; p.invuln = 99;
    const e = T.duel('guard', 95);
    e.lastSeen = { x: p.x, y: p.y };
    e.setState('combat');
    g.input.press('attack'); T.tick(2); g.input.release('attack');
    T.tick(20);
    return { alive: e.alive, spotted: p.spotted() };
  });
  check('no dash kill once spotted', seenRule.alive && seenRule.spotted, JSON.stringify(seenRule));
  const oneHero = await page.evaluate(() => {
    T.start(33);
    T.tick(3);
    const rig = T.g.player.rig, seen = [];
    for (const blade of ['dagger', 'sword', 'katana', 'hammer', 'bow', 'mirror']) {
      rig.weapon = { ...rig.weapon, blade };
      rig.gfx.clear();
      rig.draw();
      seen.push(rig.sprites?.[1]?.visible === true && rig.gfx.getLocalBounds().width === 0);
    }
    return seen;
  });
  check('the hero is the painted figure with every weapon', oneHero.every(Boolean), JSON.stringify(oneHero));
  const rushRun = await page.evaluate(() => {
    T.g.ui.close();
    T.g.startRun('rush', { seed: 5 });
    const g = T.g, m = g.mission;
    const near = g.enemies.filter((e) => Math.hypot(e.x - g.player.x, e.y - g.player.y) < 340).length;
    const clock = m.left;
    for (const e of g.targets().slice(0, 3)) g.kill(e, {});
    const out = { near, crowd: g.enemies.length, score: m.score, gained: m.left - clock };
    m.left = 0.01;
    T.tick(2);
    out.state = g.state;
    out.best = g.save.records.rush;
    g.ui.close();
    return out;
  });
  check('rush: foes close by, streak scores, clock ends the run', rushRun.near >= 2 && rushRun.crowd >= 14 && rushRun.score === 600 && rushRun.gained > 4 && rushRun.state === 'over' && rushRun.best === 600, JSON.stringify(rushRun));
  const slash = await page.evaluate(() => {
    T.g.ui.close();
    T.g.startRun('rush', { seed: 9 });
    const g = T.g, p = g.player, cs = g.chainSlash;
    p.invuln = 99;
    const early = (cs.start(), !!cs.aim);
    cs.charge(1);
    g.targets().slice(0, 3).forEach((e, i) => { e.x = p.x + 60 + i * 40; e.y = p.y; });
    const marked = g.targets().slice(0, 3);
    cs.start();
    const aiming = !!cs.aim;
    cs.aim.marks.push(...marked);
    cs.release();
    for (const e of marked) e.setState('combat'); // it works even when seen
    T.tick(60);
    return { early, aiming, dead: marked.filter((e) => !e.alive).length, focus: g.run.focus, goals: g.save.goals.length };
  });
  check('chain slash: earned, then cuts down every marked foe', !slash.early && slash.aiming && slash.dead === 3 && slash.focus === 0 && slash.goals === 3, JSON.stringify(slash));
  check('assassination', r.ctx === 'assassinate' && r.assassinated, JSON.stringify(r));
  check('spectral dagger hits and returns', r.dagger && r.returned);
  check('shadow step', r.stepped && r.inside);

  // the sun city: building shade hides, open sun exposes
  const sun = await page.evaluate(() => {
    T.start(31);
    const g = T.g, l = g.level, p = g.player;
    const seen = { sun: null, shade: null };
    for (let i = 0; i < l.tiles.length; i++) {
      if (l.tiles[i] !== 1) continue;
      p.x = (i % l.w + 0.5) * 48; p.y = (Math.floor(i / l.w) + 0.5) * 48;
      p.vx = p.vy = 0; p.crouch = true; p.updateVisibility();
      seen[g.scene.lightAt(p.x, p.y) > 0.5 ? 'sun' : 'shade'] = p.vis;
      if (seen.sun !== null && seen.shade !== null) break;
    }
    return { theme: l.theme, ...seen };
  });
  check('shade hides in the sun city', sun.theme === 'city' && sun.shade < 0.22 && sun.sun > 0.4, JSON.stringify(sun));

  // stealth: walls block sight, light raises visibility, detection is gradual
  r = await page.evaluate(() => {
    T.start(41);
    const g = T.g, p = g.player;
    const e = T.duel('guard', 150);
    for (const t of g.level.torches) t.lit = true;
    p.invuln = 99;
    T.tick(1);
    const first = e.detect;
    T.tick(240);
    const seen = e.state;
    const blind = T.duel('guard', 150);
    const los = g.nav.los;
    g.nav.los = () => false;
    T.tick(240);
    g.nav.los = los;
    return { first, seen, blind: blind.detect };
  });
  check('detection is gradual', r.first < 0.3 && r.seen === 'combat', JSON.stringify(r));
  check('no sight through obstacles', r.blind === 0);

  // abilities
  r = await page.evaluate(() => {
    const out = {};
    for (const id of ['blossom', 'nova', 'clone', 'veil', 'time', 'possess', 'chain', 'eclipse', 'phantom']) {
      T.start(51);
      const g = T.g, p = g.player;
      g.abilities.owned = [id];
      g.abilities.index = 0;
      const e = T.duel('guard', 80);
      e.hp = e.maxHp = 500;
      p.invuln = 999;
      g.input.press('ability');
      T.tick(3);
      out[id] = id === 'blossom' ? e.hp < e.maxHp : id === 'nova' ? e.frozen > 0 : id === 'clone' || id === 'phantom' ? g.allies.length > 0
        : id === 'veil' ? g.veils.length > 0 : id === 'time' ? g.timeScale < 1
        : id === 'possess' ? g.controlled === e : id === 'chain' ? e.hp < e.maxHp : g.scene.darkness > 0;
      T.tick(900, 30);
    }
    return out;
  });
  for (const [k, v] of Object.entries(r)) check('ability ' + k, v);

  // all upgrades at once, in a crowd: no runaway chains, no NaN
  r = await page.evaluate(async () => {
    T.start(61);
    const g = T.g, p = g.player;
    const save = g.run;
    const list = g.ui.constructor && null;
    const ids = ['learn_blossom','learn_nova','vitality','reservoir','edge','swift','siphon','hush','quickreturn','charge','shortcut','critflow','nightblade','rhythm','hide','linger','bloodpact','triple','bounce','marker','echostep','mimic','shatter','storm','perfect','orbit','detonate','stormdagger','battery','cloneknives','living','passage','deathecho','monarch','eternal','soulstorm','thousand','eclipse','phantom','learn_clone','learn_veil','learn_time','learn_possess','learn_chain','mastery','keen'];
    for (const id of ids) save.upgrades[id] = 1;
    g.startMission();
    let finite = true;
    for (let round = 0; round < 12; round++) {
      for (let i = 0; i < 6; i++) {
        const s = g.nav.snap(g.player.x + Math.cos(i) * 60, g.player.y + Math.sin(i) * 60, 10, false);
        if (s) g.spawnEnemy(['guard', 'mage', 'archer', 'knight', 'beast', 'summoner'][i], s.x, s.y);
      }
      g.player.hp = g.player.stats.maxHp;
      g.player.energy = g.player.stats.maxEnergy;
      g.abilities.cooldowns = {};
      g.abilities.index = round;
      for (const k of ['step', 'dagger', 'ability', 'attack']) { g.input.press(k); T.tick(4); g.input.release(k); T.tick(30, 10); }
      finite &&= [g.player.x, g.player.y, g.player.hp, g.player.energy].every(Number.isFinite) && g.enemies.every((e) => Number.isFinite(e.x + e.y + e.hp));
    }
    return { finite, kills: g.stats.kills, dropped: g.bus.dropped, allies: g.allies.length, state: g.state };
  });
  check('every upgrade combined stays stable', r.finite && r.allies <= 8, JSON.stringify(r));

  // full run: every mission completes, cards appear, bosses change phase, run is won
  r = await page.evaluate(async () => {
    T.start(71);
    const g = T.g;
    const seen = [];
    for (let m = 0; m < 6; m++) {
      const mi = g.mission;
      seen.push(mi.type);
      g.player.invuln = 1e9;
      if (mi.boss) {
        const b = mi.boss;
        b.lastSeen = { x: g.player.x, y: g.player.y };
        b.setState('combat');
        for (const k of [0.6, 0.3]) { b.invuln = 0; b.hp = b.maxHp * k; b.lost = 0; T.tick(600, 20); }
        seen.push('phase' + b.phase);
        b.invuln = 0;
        g.damageEnemy(b, 1e9);
      }
      for (const e of g.enemies) if (e.target) { e.invuln = 0; g.damageEnemy(e, 1e9); }
      for (const i of mi.items) {
        if (i.kind === 'anchor') g.damageEnemy(i, 1e9);
        if (i.kind === 'relic' || i.kind === 'spirit') mi.take(i);
        if (i.kind === 'circle') {
          g.player.x = i.x; g.player.y = i.y;
          for (let w = 0; w < 4 && !mi.done; w++) { T.tick(30); for (const e of g.enemies) if (e.ambusher) g.damageEnemy(e, 1e9); T.tick(30); }
        }
      }
      T.tick(5);
      if (!mi.done) return { seen, stuck: mi.type };
      g.player.x = g.level.exit.x; g.player.y = g.level.exit.y;
      g.player.action = null;
      T.tick(260);
      if (g.state === 'cards') {
        await new Promise((res) => setTimeout(res, 600));
        const cards = document.querySelectorAll('.card');
        if (cards.length !== 3) return { seen, stuck: 'cards ' + cards.length };
        cards[0].click();
      }
    }
    return { seen, state: g.state, wins: g.save.stats.wins };
  });
  check('six-mission run can be won', r.state === 'over' && r.wins === 1, JSON.stringify(r));

  // every mission type populates and finishes its setup
  r = await page.evaluate(() => {
    const got = new Set();
    for (let s = 1; s < 80 && got.size < 10; s++) {
      T.start(s * 977);
      T.g.run.depth = 1;
      T.g.startMission();
      got.add(T.g.mission.type);
      T.tick(20);
    }
    return [...got];
  });
  check('all ten mission types appear', r.length === 10, r.join(' '));

  r = await page.evaluate(() => {
    T.start(81);
    const g = T.g;
    const count = () => [g.bus.map.get('attackStart')?.length, g.scene.actors.children.length];
    const a = count();
    for (let i = 0; i < 5; i++) g.startMission();
    const b = count();
    g.run.upgrades.edge = 2;
    g.startMission();
    const saved = !!JSON.parse(localStorage.getItem('shadow-reaper-save-v1')).run;
    g.quitToMenu();
    g.ui.close();
    g.continueRun();
    const dmg = g.player.stats.dmg;
    g.player.invuln = 0;
    g.player.hurt(1e6);
    T.tick(200);
    return { a, b, saved, dmg, state: g.state, cleared: g.save.run === null };
  });
  check('restarts do not duplicate listeners or entities', r.a[0] === r.b[0] && r.a[1] === r.b[1], JSON.stringify(r));
  check('save and continue', r.saved && Math.abs(r.dmg - 1.3) < 1e-9);
  check('death ends the run', r.state === 'over' && r.cleared);

  r = await page.evaluate(() => {
    const g = T.g;
    g.startRun('siege');
    const s = g.siege;
    for (let i = 0; i < 40; i++) s.spawn('guard', 60);
    g.input.press('attack');
    T.tick(120);
    g.input.release('attack');
    const kills = s.kills;
    s.gain(200);
    const level = s.level;
    s.skills.flame = 3; s.skills.wave = 3;
    const fusion = s.choices().some((c) => c.id === 'phoenix' || c.kind === 'ult');
    s.take({ kind: 'ult', id: 'sun' });
    s.ults[0].charge = s.ults[0].need;
    g.state = 'play'; s.pending = 0;
    g.player.invuln = 99;
    const before = s.foes.length;
    s.unleash(0);
    const burnt = before - s.foes.filter((f) => f.hp > 0).length;
    s.time = 359.99;
    T.tick(3);
    const h = g.siege, won = h.time >= 360;
    g.over = false; g.state = 'play'; h.time = 100; h.foes = []; h.gems = []; h.hearts = []; h.pending = 0; h.gain = () => {};
    g.player.hp = 50;
    h.hearts.push({ x: g.player.x + 40, y: g.player.y, t: 0, pulled: false });
    T.tick(40);
    const heart = g.player.hp;
    g.player.hp = 50; h.skills.leech = 5; g.player.invuln = 99;
    h.hit(h.spawn({ hp: 500, speed: 0, dmg: 0, xp: 1, r: 10, h: 50, boss: false, sheet: 'guard' }, 200), 500, 0, 0);
    T.tick(40);
    const steal = g.player.hp;
    for (let i = 0; i < 20; i++) h.spawn('mage', 220);
    T.tick(150);
    const thrown = g.projectiles.length + (h.shots?.length ?? 0);
    g.over = true;
    const out = { heart, steal, thrown, kills, level, fusion, burnt, over: g.over, won, record: g.save.records.siege };
    g.quitToMenu();
    return out;
  });
  check('siege: slash, level, ultimate, six minutes', r.kills > 0 && r.level > 5 && r.fusion && r.burnt > 0 && r.over && r.won && r.record > 0, JSON.stringify(r));
  check('siege: health drops, lifesteal, nothing thrown', r.heart > 70 && r.steal > 50 && r.thrown === 0, JSON.stringify(r));
  r = await page.evaluate(async () => {
    const { g } = T;
    g.startRun('siege');
    const s = g.siege;
    g.player.invuln = 1e9;
    for (const id of ['khamsin', 'freeze', 'judgment']) s.take({ kind: 'ult', id });
    const slots = s.ults.length;
    const used = [];
    for (const [i, key] of ['chainslash', 'ult2', 'ult3'].entries()) {
      for (let n = 0; n < 30; n++) s.spawn('guard', 150);
      s.ults[i].charge = s.ults[i].need;
      g.input.press(key);
      T.tick(8);
      g.input.release(key);
      used.push(s.ults[i].charge < s.ults[i].need);
    }
    const effects = [s.vortex > 0, s.frozen > 0, !!s.rain];
    s.take({ kind: 'ult', id: 'anubis' });
    for (const id of ['pharaoh', 'embers', 'thunder', 'quake', 'flare']) s.take({ kind: 'fusion', id });
    Object.assign(s.skills, { blades: 3, bolt: 3, sand: 3, flame: 3 });
    g.input.press('attack');
    T.tick(400);
    g.input.release('attack');
    const kills = s.kills;
    g.quitToMenu();
    return { slots, used, effects, kills };
  });
  check('siege: three ultimate buttons and new fusions', r.slots === 3 && r.used.every(Boolean) && r.effects.every(Boolean) && r.kills > 20, JSON.stringify(r));

  for (const x of results) console.log(x.ok ? 'PASS' : 'FAIL', x.name, x.ok ? '' : x.info);
  console.log(`${results.filter((x) => x.ok).length}/${results.length} checks passed, ${errors.length} page errors`);
  for (const e of errors.slice(0, 6)) console.log(e);
  await browser.close();
  process.exit(results.some((x) => !x.ok) || errors.length ? 1 : 0);
})();
