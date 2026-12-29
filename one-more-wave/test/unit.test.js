'use strict';
/* node --test test/   — engine, synergy, economy, persistence and safety tests. */
const test = require('node:test');
const assert = require('node:assert');
const load = require('./load');
const OMW = load();
const { Run, Sim, TOWERS, MUTATIONS, FUSIONS, ENEMIES, MAP } = OMW;

/* a drill ground of its own, so tests with fixed plots survive new maps */
OMW.MAPS.push({ id: 'drill', name: 'Drill Ground', note: '', hp: 1.47, way: [[-0.7, 1.2], [3, 1], [7.5, 1.4], [11.6, 0.9], [13.6, 2.3], [11.6, 4], [7.5, 3.8], [3.8, 4.1], [2, 5.7], [4, 7.1], [8, 6.7], [12, 7.1], [21.7, 6.7]] });
/* a run with an explicit board */
function setup(types, muts = [], opts = {}) {
  const run = Run.create(opts.commander || 'alchemist', opts.seed || 1, 'drill');
  run.towers = []; run.gold = opts.gold === undefined ? 0 : opts.gold; run.wave = opts.wave || 8;
  run.hp = run.maxHp = opts.hp || 1000;
  for (const t of types) {
    const [type, x, y] = t;
    assert.ok(Run.canPlace(run, x, y), `cannot place ${type} at ${x},${y}`);
    run.towers.push(Run.newTower(run, type, x, y, 0));
  }
  for (const m of muts) run.muts[m] = (run.muts[m] || 0) + 1;
  return run;
}
function fight(run, diff) { const sim = new Sim(run); sim.startWave(diff || 'normal'); sim.resolve(); assert.ok(!sim.active, 'wave ends'); return sim; }
const ROW2 = types => types.map((t, i) => [t, 1 + i, 2]);

test('content meets the design minimums', () => {
  assert.strictEqual(OMW.BASE_TOWERS.length, 14);
  assert.ok(MUTATIONS.length >= 30);
  for (const r of ['common', 'rare', 'epic', 'legendary']) assert.ok(MUTATIONS.some(m => m.rarity === r), r);
  assert.strictEqual(new Set(MUTATIONS.map(m => m.id)).size, MUTATIONS.length);
  assert.ok(FUSIONS.length >= 5);
  assert.strictEqual(Object.values(ENEMIES).filter(e => e.boss).length, 4);
  assert.ok(Object.values(ENEMIES).filter(e => !e.boss).length >= 8);
  assert.strictEqual(Object.keys(OMW.COMMANDERS).length, 7);
  for (const m of MUTATIONS) for (const ev in m.on || {}) assert.ok(OMW.EVENTS.includes(ev), m.id + ' ' + ev);
  for (const t of OMW.BASE_TOWERS) assert.strictEqual(TOWERS[t].paths.length, 2);
});

test('path is valid and boards have room', () => {
  assert.ok(MAP.sites.length >= 24 * 9);
});

test('same seed and same actions give the same result', () => {
  const go = () => { const r = setup(ROW2(['venom', 'tesla', 'frost', 'mortar']), ['contagion', 'midas_touch'], { seed: 42 }); const s = fight(r); return JSON.stringify([s.stats.kills, s.stats.dmgByType, r.gold, r.hp]); };
  assert.strictEqual(go(), go());
});

test('Infinite Infection chain: poison, explode, spread, cooldowns', () => {
  const s = fight(setup(ROW2(['venom', 'frost', 'venom', 'venom']), ['cold_rot', 'necrotic_bloom', 'contagion', 'pathogen'], { wave: 3 }));
  for (const k of ['Necrotic Bloom', 'Contagion', 'Pathogen Clock', 'Cold Rot']) assert.ok(s.stats.syn[k] > 0, k);
  assert.ok(s.stats.maxChain >= 3, 'chain ' + s.stats.maxChain);
});

test('Machine Gun chain: crits feed the reactor which overcharges', () => {
  const s = fight(setup(ROW2(['tesla', 'reactor', 'tesla']), ['static_harvest', 'crit_evolution', 'lens'], { commander: 'engineer' }));
  assert.ok(s.stats.crits > 0 && s.stats.energy > 0);
  assert.ok(s.stats.syn['Overcharge'] > 0);
  assert.ok(s.stats.syn['Critical Evolution'] > 0);
});

test('Economic Empire: marks pay, interest accrues, wealth adds damage', () => {
  const run = setup(ROW2(['midas', 'ballista', 'midas']), ['interest', 'war_chest'], { commander: 'merchant', gold: 500 });
  const sim = new Sim(run);
  const rich = sim.stats4(run.towers[1]).damage; run.gold = 0;
  assert.ok(rich > sim.stats4(run.towers[1]).damage);
  run.gold = 500;
  const s = fight(run);
  assert.ok(s.stats.syn['Compound Interest'] === 1 && run.gold > 560);
});

test('a mortar grows to three tubes and no more, and every tube has a foe of its own', () => {
  for (const [a, b, n] of [[0, 0, 1], [1, 0, 1], [1, 1, 1], [2, 1, 2], [0, 2, 2], [3, 1, 3], [1, 3, 3]]) {
    const run = setup([['mortar', 3, 2]], [], { wave: 6 }), t = run.towers[0]; t.a = a; t.b = b; const sim = new Sim(run); sim.startWave('normal'); sim.queue = []; sim.enemies.length = 0;
    const s = sim.stats4(t), foes = []; let d0 = 0, best = 99; for (let d = 1; d < OMW.MAP.length; d += .5) { const p = OMW.MAP.pos(d, {}, 0), q = Math.abs(Math.hypot(p.x - t.x, p.y - t.y) - 2.2); if (q < best) { best = q; d0 = d; } }
    for (let i = 0; i < 6; i++) { const e = sim.spawn('grunt', d0 + (i - 3) * .3); foes.push(e); }
    sim.attack(t, sim.rt(t), s, foes[5], foes, false); const shells = sim.shots.filter(p => p.kind === 'mortar');
    assert.equal(shells.length, n, a + '/' + b); assert.equal(new Set(shells.map(p => p.tx + ' ' + p.ty)).size, n, 'each its own mark'); assert.ok(shells.every((p, i) => p.t <= 0 && (!i || p.t < shells[i - 1].t)), 'one tube after the other');
    sim.shots.length = 0; sim.attack(t, sim.rt(t), s, foes[0], [foes[0]], false); assert.equal(sim.shots.length, 1, 'a lone foe gets one shell');
  }
});

test('One Punch: adjacent activations charge the mortar', () => {
  const s = fight(setup([['mortar', 3, 2], ['ballista', 2, 2], ['chronos', 4, 2], ['inferno', 3, 0]], ['resonance'], {}));
  assert.ok(s.stats.syn['Siege Choir Volley'] > 0);
});

test('Permafrost: freeze, shatter, rewind', () => {
  const run = setup([['frost', 3, 2], ['frost', 4, 2], ['frost', 5, 2], ['ballista', 4, 3], ['ballista', 5, 3], ['tesla', 3, 3]], ['brittle', 'shatter', 'glacial_clock', 'permashard'], { wave: 6 });
  for (const t of run.towers) t.a = 2; /* enough punch to kill while the ice holds */
  const s = fight(run);
  assert.ok(s.stats.syn['Shatter'] > 0 && s.stats.syn['Glacial Clock'] > 0);
});

test('every fusion can be forged and uses its mechanic', () => {
  const proof = { plaguefire: 'Plague Eruption', thunderstorm: 'Forked Ice', goldcannon: null, overload: 'Overload Discharge', frozeninfection: 'Spore Burst' };
  for (const f of FUSIONS) {
    const run = setup([[f.a, 3, 2], [f.b, 4, 2]], [], { gold: 1000, wave: 6 }); run.level = 'pro'; run.gift = 1000; /* given, not earned: they stay as healthy as ever */
    const [a, b] = run.towers;
    assert.strictEqual(Run.fuse(run, a, f.result), null, 'needs upgrades');
    for (const t of [a, b]) { t.a = 2; t.b = 1; } assert.strictEqual(Run.fuse(run, a, f.result), null, 'nearly is not enough'); a.a = 3; assert.strictEqual(Run.fuse(run, a, f.result), null, 'both of them'); b.a = 3;
    const n = Run.fuse(run, a, f.result);
    assert.ok(n && n.type === f.result && run.towers.length === 1);
    run.towers.push(Run.newTower(run, 'ballista', 6, 2, 0));
    const s = fight(run);
    assert.ok(s.stats.dmgByTower[n.id].dmg > 0, f.result);
    if (proof[f.result]) assert.ok(s.stats.syn[proof[f.result]] > 0, f.result + ' ' + JSON.stringify(s.stats.syn));
  }
});

test('mutations: overkill, echo, golden ammo, blood contract, isolation, recycling', () => {
  let s = fight(setup(ROW2(['ballista', 'ballista', 'ballista', 'ballista']), ['overkill', 'echo', 'golden_ammo'], { gold: 400, wave: 2 }));
  for (const k of ['Overkill', 'Echo', 'Golden Ammunition']) assert.ok(s.stats.syn[k] > 0, k);
  const run = Run.create('engineer', 3);
  run.gold = 50; run.shop = [{ kind: 'mut', id: 'blood_contract', price: 60 }];
  assert.ok(!Run.buyCard(run, 0), 'too dear'); run.gold = 70; assert.ok(Run.buyCard(run, 0) && run.gold === 10 && !Run.buyCard(run, 0), 'once');
  assert.strictEqual(run.maxHp, 15);
  const iso = setup([['ballista', 1, 2], ['ballista', 6, 5], ['ballista', 7, 5]], ['isolation']);
  const sim = new Sim(iso);
  assert.ok(sim.stats4(iso.towers[0]).damage > sim.stats4(iso.towers[1]).damage * 1.9);
  iso.muts.recycling = 1;
  iso.towers[1].perm = 1;
  const heir = iso.towers[2];
  Run.sell(iso, iso.towers[1]);
  assert.ok(heir.perm >= 1);
});

test('upgrade paths, pricing, selling and movement rules', () => {
  const run = setup(ROW2(['ballista']), [], { gold: 1e5 });
  const t = run.towers[0];
  for (let i = 0; i < 3; i++) assert.ok(Run.upgrade(run, t, 0));
  assert.ok(!Run.upgrade(run, t, 0), 'tier 3 is max');
  assert.ok(Run.upgrade(run, t, 1));
  assert.ok(!Run.upgrade(run, t, 1), 'other path locked');
  assert.ok(Run.upgrade(run, t, 'emp'));
  assert.ok(Run.price(run, 'ballista') > TOWERS.ballista.cost);
  assert.ok(!Run.buy(run, 'ballista', 0, 1), 'not on the road');
  assert.ok(!Run.buy(run, 'plaguefire', 5, 6), 'fusions are not for sale');
  run.phase = 'combat'; assert.ok(!Run.move(run, t, 5, 6));
  run.phase = 'build'; assert.ok(Run.move(run, t, 5, 6));
  const gold = run.gold; Run.sell(run, t); assert.ok(run.gold > gold);
  run.gold = 0; assert.ok(!Run.buy(run, 'ballista', 5, 6));
});

test('save and load round-trips; garbage is rejected', () => {
  const run = Run.create('merchant', 9);
  Run.buy(run, 'frost', 4, 2); run.muts.lens = 2; run.wave = 6;
  const back = Run.deserialize(Run.serialize(run));
  assert.strictEqual(Run.serialize(back), Run.serialize(run));
  run.phase = 'combat';
  assert.strictEqual(Run.deserialize(Run.serialize(run)).phase, 'build');
  for (const bad of ['', '{', 'null', '{"v":99}', '{"v":1,"commander":"x","towers":[]}']) assert.strictEqual(Run.deserialize(bad), null);
});

test('victory on wave 20, endless afterwards, defeat at zero health', () => {
  let run = setup(ROW2(['ballista']), [], { wave: 20, hp: 1e9 });
  let sim = fight(run); Run.finishWave(run, sim);
  assert.strictEqual(run.phase, 'won');
  Run.goEndless(run);
  assert.ok(run.endless && run.phase === 'build' && run.shop.length);
  assert.strictEqual(run.wave, 21);
  run = setup(ROW2(['ballista']), [], { wave: 12, hp: 2 });
  sim = fight(run); Run.finishWave(run, sim);
  assert.strictEqual(run.phase, 'over');
  assert.strictEqual(run.hp, 0);
});

test('the shop: fresh cards each wave, never one you own, dearer the rarer, better with risk', () => {
  const run = Run.create('alchemist', 5); assert.ok(!run.shop, 'opens after the first wave'); const seen = new Set(), back = new Set(); let last = [];
  for (let w = 2; w <= 30; w++) for (const d of ['normal', 'elite', 'nightmare']) {
    run.wave = w; run.diff = d; run.rerolls = 0; Run.stock(run);
    const ids = run.shop.filter(r => r.kind === 'mut').map(r => r.id), rare = r => OMW.MUT[r.id].rarity;
    assert.strictEqual(new Set(ids).size, ids.length); assert.ok(ids.every(id => !run.muts[id]), 'a bought card stays away'); assert.strictEqual(run.shop.length, d === 'nightmare' ? 5 : 4); assert.ok(run.shop.every(c => c.price >= 0 && c.price % 5 === 0));
    if (d === 'elite') assert.ok(['epic', 'legendary'].includes(rare(run.shop[0])));
    if (d === 'nightmare') for (const r of run.shop) if (r.kind === 'mut') assert.ok(['epic', 'legendary'].includes(rare(r)));
    for (const id of ids) { if (seen.has(id)) back.add(id); seen.add(id); } assert.notDeepStrictEqual(ids, last); last = ids;
    run.gold = 1e4; if (w % 6 === 0) Run.buyCard(run, 0);
  }
  assert.ok(back.size > 5, 'cards left behind come back');
  const price = r => OMW.LEVELS.pro.price[r]; assert.ok(price('common') < price('rare') && price('rare') < price('epic') && price('epic') < price('legendary'));
});

test('safety: every mutation at once on a full board stays finite and terminates', () => {
  const run = setup([], [], { commander: 'engineer', gold: 1e6, wave: 45, hp: 1e9 });
  const types = OMW.BASE_TOWERS.concat(FUSIONS.map(f => f.result));
  let i = 0;
  for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) if (MAP.isOpen(x, y)) { const t = Run.newTower(run, types[i++ % types.length], x, y, 500); t.a = 3; t.b = 1; if (TOWERS[t.type].fused) t.a = t.b = 0; t.emp = 8; run.towers.push(t); }
  for (const m of MUTATIONS) run.muts[m.id] = m.max;
  const sim = new Sim(run);
  sim.startWave('nightmare');
  let worst = 0, total = 0, steps = 0;
  while (sim.active && steps < 40000) {
    const a = process.hrtime.bigint(); sim.step(); const ms = Number(process.hrtime.bigint() - a) / 1e6;
    worst = Math.max(worst, ms); total += ms; steps++;
    assert.ok(sim.enemies.length <= OMW.LIMIT.enemies && sim.booms.length <= OMW.LIMIT.queue * 3);
  }
  assert.ok(!sim.active, 'terminates');
  assert.ok(Number.isFinite(run.gold) && run.gold <= OMW.MAX_NUM);
  for (const v of Object.values(sim.stats.dmgByType)) assert.ok(Number.isFinite(v) && v <= OMW.MAX_NUM);
  console.log(`  stress: ${run.towers.length} towers, ${steps} steps, avg ${(total / steps).toFixed(2)}ms, worst ${worst.toFixed(1)}ms, longest chain ${sim.stats.maxChain}, dropped events ${sim.bus.dropped}`);
});

test('safety: self-triggering listeners cannot recurse forever; cooldowns cannot reach zero', () => {
  const run = setup(ROW2(['ballista']));
  const sim = new Sim(run); sim.startWave('normal');
  let calls = 0;
  sim.bus.on('onHit', s => { calls++; s.bus.emit('onHit', s, {}); }, 1);
  sim.bus.emit('onHit', sim, {});
  assert.ok(calls > 0 && calls <= OMW.LIMIT.depth);
  const t = run.towers[0], r = sim.rt(t);
  r.cd = 100; r.bank = 1.2;
  let taken = 0; for (let k = 0; k < 1000; k++) taken += sim.reduceCooldown(t, 5);
  assert.ok(taken <= 1.2001);
  assert.ok(sim.stats4(Object.assign({}, t, { perm: 1e30 })).cooldown >= 0.1);
});

test('Tesla beams drain health steadily and deliver the whole hit', () => {
  const run = setup([['tesla', 3, 2]], [], { wave: 8 });
  const sim = new Sim(run);
  sim.startWave('normal');
  let guard = 0;
  while (!sim.beams.length && guard++ < 2000) sim.step();
  const beam = sim.beams[0], node = beam.nodes[0], first = node.e;
  assert.ok(beam.nodes.length > 1, 'chains to more than one enemy');
  let last = first.hp + first.shield, drops = 0;
  for (let i = 0; i < 20; i++) { sim.step(); if (node.e !== first) break; const now = first.hp + first.shield; if (now < last) drops++; last = now; }
  assert.ok(drops >= 15, 'health falls on nearly every frame, got ' + drops);
  guard = 0;
  while (sim.beams.includes(beam) && guard++ < 2000) sim.step();
  for (const n of beam.nodes) assert.ok(n.left < 1e-6 || n.e.dead, 'nothing left undelivered');
});

const MAP_LINE = id => OMW.useMap(id).line;
test('every map is playable: road crosses the board, room to build, saves round-trip', () => {
  assert.ok(OMW.MAPS.length >= 2);
  assert.strictEqual(new Set(OMW.MAPS.map(m => m.id)).size, OMW.MAPS.length);
  for (const m of OMW.MAPS.filter(m => !m.hidden)) {
    for (let i = 2; i < MAP_LINE(m.id).length; i++) { const [a, b, c] = MAP.line.slice(i - 2, i + 1), turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); assert.ok(turn < 0.35, m.id + ' bends smoothly'); }
    const run = Run.create('engineer', 3, m.id);
    assert.strictEqual(run.map, m.id);
    const packed = []; for (const [x, y] of MAP.sites) if (packed.every(p => Math.hypot(p[0] - x, p[1] - y) >= OMW.SPACE)) packed.push([x, y]);
    assert.ok(packed.length >= (m.fit ? 22 : m.view ? 30 : 40) && packed.length <= 95, m.id + ' room for ' + packed.length);
    if (m.zones) m.zones.forEach((z, i) => assert.ok(packed.filter(p => MAP.zone(...p) === i).length >= 2, m.id + ' clearing ' + i));
    assert.ok(MAP.pos(0, {}).x < 0 && MAP.pos(MAP.length, {}).x > MAP.door - 1 && MAP.length + (MAP.side && MAP.side.exit ? MAP.side.len : 0) > 35 /* where two roads run apart, both count */, m.id + ' runs from the left edge to the gate');
    const sim = new Sim(run); sim.startWave('normal'); sim.resolve();
    assert.ok(!sim.active, m.id);
    OMW.useMap('citadel');
    assert.strictEqual(Run.deserialize(Run.serialize(run)).map, m.id);
    assert.strictEqual(MAP.id, m.id, 'loading a save switches the battlefield');
  }
  assert.strictEqual(Run.deserialize(Run.serialize({ ...Run.create('engineer', 3), map: 'serpent' })), null, 'a run on a removed map is let go');
  const old = JSON.parse(Run.serialize(Run.create('engineer', 3)));
  delete old.map; delete old.daily;
  assert.strictEqual(Run.deserialize(JSON.stringify(old)).map, 'citadel', 'saves from before maps still load');
});

test('risk levels climb with the wave and the daily challenge is fixed per date', () => {
  for (const d of ['reinforced', 'elite', 'nightmare']) assert.ok(OMW.diffAt(d, 1).hp < OMW.diffAt(d, 10).hp && OMW.diffAt(d, 10).hp < OMW.diffAt(d, 20).hp, d);
  assert.strictEqual(OMW.diffAt('normal', 20).hp, OMW.diffAt('normal', 20, 'normal').hp, 'a run without a mode is a Normal one');
  const a = Run.daily('2026-03-01'), b = Run.daily('2026-03-01');
  assert.strictEqual(Run.serialize(a), Run.serialize(b));
  assert.strictEqual(a.daily, '2026-03-01');
  const seen = new Set();
  for (const m of ['02', '03', '04']) for (let i = 1; i <= 28; i++) seen.add(Run.daily('2026-' + m + '-' + i).map); /* ten lands: one month does not always bring every one */
  assert.deepStrictEqual([...seen].sort(), ['autumn', 'blossom', 'desert', 'garden', 'harbour', 'lagoon', 'monsoon', 'ruins', 'sky', 'winter'], 'only the lands on offer, and all of them');
});

test('higher risk rewards ailments; Normal is untouched', () => {
  const dealt = (diff, chill) => {
    const sim = new Sim(setup([['ballista', 3, 2]]));
    sim.startWave(diff);
    const e = sim.spawn('grunt', 3); e.hp = e.maxHp = 1e6; e.shield = 0;
    if (chill) e.chillT = 1;
    return sim.damage(e, 100, { type: 'physical' });
  };
  assert.strictEqual(dealt('normal', true), dealt('normal', false));
  assert.ok(dealt('nightmare', true) > dealt('nightmare', false));
});

test('the four new towers hold, burn, slow and raise', () => {
  const one = (type) => {
    const sim = new Sim(setup([[type, 3, 2]]));
    sim.startWave('normal');
    sim.queue = [{ at: 1e9, type: 'grunt' }];
    sim.hero.dead = true; sim.hero.respawn = 1e9; /* the tower is tested alone */
    return sim;
  };
  const put = (sim, d) => { const e = sim.spawn('grunt', d); e.hp = e.maxHp = 1e6; return e; };
  const near = sim => { const t = sim.run.towers[0]; let best = 0, bd = 1e9; const p = {}; for (let d = 0; d < OMW.MAP.length; d += 0.2) { OMW.MAP.pos(d, p); const q = (p.x - t.x) ** 2 + (p.y - t.y) ** 2; if (q < bd) { bd = q; best = d; } } return best; };
  const run = (sim, secs) => { for (let i = 0; i < secs / OMW.DT; i++) sim.step(OMW.DT); };

  let sim = one('barracks'), e = put(sim, near(sim)), d0 = e.d;
  run(sim, 0.5);
  assert.ok(e.holdT > 0 && e.d < d0 + 0.6, 'held');
  const squad = sim.rt(sim.run.towers[0]).squad;
  assert.strictEqual(squad.length, 2, 'two soldiers come out');
  assert.ok(squad.some(m => m.engaged), 'and fight');
  run(sim, 3); assert.ok(e.d < d0 + 0.6, 'and keep holding'); run(sim, 16 * OMW.BREATH);
  assert.ok(e.d > d0 + 0.6, 'fallen soldiers let the enemy through');
  e.dead = true; run(sim, 8);
  assert.ok(squad.every(m => !m.dead && m.hp === 1), 'soldiers return and recover');

  sim = one('mirror'); e = put(sim, near(sim)); e.speed = 0;
  run(sim, 0.4); const first = 1e6 - e.hp; run(sim, 3); const before = e.hp; run(sim, 0.5);
  assert.ok(before - e.hp > first * 1.5, 'beam heats up');

  sim = one('gale'); const calm = one('bone'), free = put(calm, near(sim)); calm.run.towers = []; e = put(sim, near(sim)); e.speed = free.speed; d0 = e.d;
  let back = 0, d1 = e.d; for (let i = 0; i < 2 / OMW.DT; i++) { sim.step(OMW.DT); calm.step(OMW.DT); if (e.d < d1) back++; d1 = e.d; } assert.equal(back, 0, 'nobody is thrown back any more');
  assert.ok(e.gustT > 0 && Math.abs(e.gust - .4) < 1e-9 && e.d > d0 && e.d - d0 < (free.d - d0) * .75, 'the wind holds it up'); const lord = sim.spawn('colossus', near(sim)); sim.hinder(lord, .6, 1); assert.ok(Math.abs(lord.gust - .2) < 1e-9, 'a boss feels a third');
  for (const t of Object.values(TOWERS)) assert.ok(!('push' in t.ex)); assert.equal(sim.shove, undefined);

  sim = one('bone');
  for (let i = 0; i < 12; i++) { const g = sim.spawn('grunt', near(sim)); g.hp = g.maxHp = 1; g.speed = 0; }
  let raised = 0; for (let i = 0; i < 600 && !raised; i++) { sim.step(OMW.DT); raised = sim.minions.length; }
  assert.ok(raised > 0, 'skeleton raised');
});

test('a run saved on the old, smaller boards moves to the new ones with every tower', () => {
  for (const m of OMW.MAPS.filter(m => !m.hidden)) {
    const run = Run.create('engineer', 5, m.id); run.v = 1; run.towers = [];
    for (let i = 0; i < 24; i++) run.towers.push(Run.newTower(run, 'tesla', i % 12, i % 7, 0));
    const back = Run.deserialize(Run.serialize(run));
    assert.strictEqual(back.v, OMW.VERSION); assert.strictEqual(back.towers.length, 24);
    assert.ok(back.towers.every(t => MAP.isOpen(t.x, t.y)));
    assert.strictEqual(new Set(back.towers.map(t => t.x + ',' + t.y)).size, 24);
  }
});

test('the commander holds the road, falls, returns, obeys orders and uses both powers', () => {
  const { Hero, HEROES, COMMANDERS } = OMW;
  for (const id of Object.keys(COMMANDERS)) {
    assert.strictEqual(HEROES[id].powers.length, 2, id);
    const run = Run.create(id, 4, 'citadel'); run.towers.length = 1; run.towers[0].x = 0; run.towers[0].y = 7; run.hero = 12;
    const sim = new Sim(run); sim.startWave('normal'); sim.queue.length = 0; sim.qi = 0;
    const e = sim.spawn('grunt', 11); e.hp = e.maxHp = 1e6; const go = s => { for (let i = 0; i < s * 30; i++) sim.step(OMW.DT); };
    go(3); assert.ok(sim.hero.engaged && sim.stats.heroDmg > 0, id + ' fights'); const d = e.d; go(1); assert.ok(e.d - d < 0.1, id + ' blocks');
    const hp = () => [...sim.enemies].map(q => q.hp + q.poisonN + q.chillT * 100 - q.d).join() + sim.minions.length + sim.run.towers.map(t => sim.rt(t).boost).join() + sim.enemies.map(q => q.holdT > 1).join();
    for (const i of [0, 1]) { run.towers[0].x = Math.round(sim.hero.x); run.towers[0].y = Math.round(sim.hero.y); const was = hp(); assert.ok(Hero.power(sim, i, e.x, e.y), id); for (let k = 0; k < 4 + (OMW.HEROES[id].powers[i].fly || 0.32) / OMW.DT; k++) sim.step(OMW.DT); assert.notStrictEqual(hp(), was); assert.ok(!Hero.power(sim, i, e.x, e.y), 'cooling down'); }
    for (const q of sim.enemies) q.holdT = 0; Object.assign(e, { d: 11.5, frozen: 0, chillT: 0, chillN: 0, slow: 0, freezes: 99 }); go(1); sim.hero.hp = 0.0001; go(3); assert.ok(sim.hero.dead, id + ' falls'); assert.ok(!Hero.power(sim, 0, e.x, e.y));
    go(Hero.RESPAWN); assert.ok(!sim.hero.dead, id + ' returns');
    run.towers[0].x = 0; run.towers[0].y = 7; const p = MAP.pos(20, {}); Hero.order(sim, p.x, p.y); go(6); assert.ok(Math.hypot(sim.hero.x - p.x, sim.hero.y - p.y) < 1.3, id + ' marches');
    const back = Run.deserialize(Run.serialize(run)); assert.strictEqual(JSON.stringify(back.hero), JSON.stringify(run.hero));
  }
  const old = Run.create('engineer', 5, 'gorge'); delete old.hero; assert.ok(new Sim(Run.deserialize(Run.serialize(old))).hero.x > 0, 'older saves get a commander');
});

test('walkers cross open country, use the bridges and step around towers', () => {
  for (const m of OMW.MAPS.filter(m => !m.hidden)) {
    OMW.useMap(m.id); const towers = [{ x: 10, y: 4 }, { x: 11, y: 4 }], rng = new OMW.Rng(9);
    for (let n = 0; n < 40; n++) {
      const a = MAP.stand(rng.next() * 21, rng.next() * 7, towers), b = MAP.stand(rng.next() * 21, rng.next() * 7, towers), w = { ...a }; let left = 60 * 30, len = 0;
      for (const t of towers) assert.ok(Math.hypot(b.x - t.x, b.y - t.y) > 0.3, 'nobody is posted on a tower');
      while (left-- && !MAP.stride(w, b, 0.12, towers)) { len += 0.12; assert.ok(!MAP.river || MAP.away(w.x, w.y, MAP.river) > 0.45 || MAP.away(w.x, w.y) < 0.75 || MAP.ice(w.x, w.y), m.id + ' stays out of the water at ' + w.x + ',' + w.y); }
      assert.ok(left > 0, m.id + ' arrives'); assert.ok(len < Math.hypot(a.x - b.x, a.y - b.y) * 1.5 + (m.river ? 16 : 3), m.id + ' takes a sensible way');
    }
  }
});

test('the commander learns from nearby kills and spends points between waves', () => {
  const { Hero } = OMW, run = Run.create('marshal', 4, 'citadel'); run.hero = 12;
  const sim = new Sim(run); sim.startWave('normal'); const xp = sim.hero.xp;
  let e = sim.spawn('grunt', 12); sim.damage(e, 1e9, { type: 'physical' }); assert.ok(sim.hero.xp > xp, 'near'); const near = sim.hero.xp;
  e = sim.spawn('grunt', 30); sim.damage(e, 1e9, { type: 'physical' }); assert.strictEqual(sim.hero.xp, near, 'far away teaches nothing');
  run.phase = 'combat'; run.heroXp = 2.2; assert.ok(!Hero.train(run, 0), 'not during a wave'); run.phase = 'build';
  assert.strictEqual(Hero.level(2.2), 3); assert.strictEqual(Hero.points(run), 2); const cd = Hero.cooldown(run, 0);
  assert.ok(Hero.train(run, 0) && Hero.train(run, 0) && !Hero.train(run, 0)); assert.strictEqual(Hero.cooldown(run, 0), cd - 6);
  run.heroXp = 12; assert.ok(Hero.train(run, 0) && !Hero.train(run, 0), 'three ranks at most');
  assert.strictEqual(Run.deserialize(Run.serialize(run)).heroSk.join(), '3,0,0,0');
  const old = Run.create('engineer', 5, 'gorge'); old.heroXp = 'x'; old.heroSk = [9]; new Sim(old); assert.strictEqual(old.heroXp, 0); assert.strictEqual(old.heroSk.join(), '0,0,0,0');
});

test('the dragon leaves the road burning, her breath changes, and the phoenix rises in fire', () => {
  const { Hero } = OMW, fight = id => { const run = Run.create(id, 4, 'citadel'); run.towers = []; run.hero = 12; const sim = new Sim(run); sim.startWave('normal'); sim.queue = []; const e = sim.spawn('grunt', 12); e.hp = e.maxHp = 1e6; return { sim, e }; }, go = (sim, s) => { for (let i = 0; i < s / OMW.DT; i++) sim.step(OMW.DT); };
  let { sim, e } = fight('alchemist'), kinds = new Set(); for (let i = 0; i < 5 / OMW.DT; i++) { sim.step(OMW.DT); if (e.burnN > 0) kinds.add('fire'); if (e.poisonN > 0) kinds.add('poison'); if (e.chillT > 0) kinds.add('frost'); } assert.strictEqual(kinds.size, 3);
  assert.ok(Hero.power(sim, 0, e.x, e.y)); go(sim, 1); assert.strictEqual(sim.hero.pools.length, 1); go(sim, 4.5); assert.strictEqual(sim.hero.pools.length, 0, 'burnt out');
  ({ sim, e } = fight('sunpriest')); assert.ok(Hero.power(sim, 0, e.x, e.y)); go(sim, 0.5); assert.strictEqual(e.burnN, 0, 'the rock is still falling'); go(sim, 0.3); assert.ok(e.burnN > 0 && e.hp < 1e6, 'the meteor');
  ({ sim, e } = fight('sunpriest')); go(sim, 1); sim.hero.hp = 1e-4; go(sim, 2); assert.ok(sim.hero.dead); for (let i = 0; i < 20 / OMW.DT && sim.hero.dead; i++) { e.d = 12; e.burnN = 0; sim.step(OMW.DT); } assert.ok(!sim.hero.dead && e.burnN > 0, 'a burst of fire');
});

test('hero powers survive every mutation at once', () => {
  for (const id of Object.keys(OMW.COMMANDERS)) {
    const run = Run.create(id, 9, 'gorge'); run.wave = 14; run.hp = run.maxHp = 1e4; for (const m of OMW.MUTATIONS) run.muts[m.id] = 1;
    const sim = new Sim(run); sim.startWave('elite'); sim.resolve(OMW.Hero.auto); assert.ok(!sim.active && Number.isFinite(sim.stats.heroDmg) && sim.stats.heroDmg > 0);
  }
});

/* (on the lagoon no clearing lies back from the road) */
test('soldiers fight where they stand, also when their barracks lies back from the road', () => {
  for (const map of ['blossom']) {
    const run = Run.create('engineer', 5, map), M = OMW.MAP; run.towers = []; run.hero = { x: 31, y: 1 }; let n = 0;
    for (const [x, y] of M.sites) {
      const a = M.away(x, y); if (a < 1.7 || a > 2.6 || !Run.canPlace(run, x, y) || n > 5) continue; run.towers = [Run.newTower(run, 'barracks', x, y)];
      const sim = new Sim(run); sim.startWave('normal'); sim.queue = []; const d = sim.rally(run.towers[0]); if (d < 4) { run.towers = []; continue; } n++;
      const e = sim.spawn('grunt', d - 1.5); e.hp = e.maxHp = 1e6; let held = 0; for (let i = 0; i < 6 / OMW.DT; i++) { sim.step(OMW.DT); if (e.holdT > 0) held += OMW.DT; } assert.ok(held > 3 && e.hp < 1e6, map + ' ' + [x, y, held]); run.towers = [];
    }
    assert.ok(n > 2, map);
  }
});
test('a barracks squad can be posted along the road and holds there', () => {
  const run = setup([['barracks', 4, 2]]), sim = new Sim(run), t = run.towers[0];
  const home = sim.rally(t), p = OMW.MAP.pos(home + 2, {});
  assert.ok(sim.postSquad(t, p.x, p.y)); assert.ok(sim.rally(t) > home + 1, 'moved down the road');
  assert.ok(!sim.postSquad(t, 99, 99), 'nothing far away'); const q = OMW.MAP.pos(sim.rally(t), {});
  assert.ok(Math.hypot(q.x - t.x, q.y - t.y) <= sim.reach(t) + 0.05, 'never beyond reach');
  sim.startWave('normal'); sim.step(OMW.DT); sim.postSquad(t, p.x, p.y);
  const m = sim.rt(t).squad[0], goal = sim.post(sim.rally(t), 0, {}); for (let i = 0; i < 3 / OMW.DT && !m.target; i++) sim.step(OMW.DT);
  assert.ok(m.target || Math.hypot(m.x - goal.x, m.y - goal.y) < 0.3, 'the soldiers march there mid-wave');
  assert.strictEqual(JSON.parse(JSON.stringify(run)).towers.find(o => o.id === t.id).post, t.post, 'the post is saved');
});
test('a barracks flag goes down on the road inside the circle and nowhere else', () => {
  for (const map of ['blossom', 'lagoon', 'monsoon', 'desert', 'autumn', 'ruins', 'winter', 'sky', 'harbour', 'garden']) {
    const run = Run.create('engineer', 5, map), M = OMW.MAP; let n = 0, hit = 0, miss = 0;
    for (const [x, y] of M.sites) {
      run.towers = []; if (n > 5 || M.away(x, y) > 1.4 || !Run.canPlace(run, x, y)) continue; n++; const t = Run.newTower(run, 'barracks', x, y); run.towers = [t]; const sim = new Sim(run), far = sim.reach(t);
      for (let a = 0; a < 6.28; a += .5) for (const r of [.4, .9, 3]) { const u = x + Math.cos(a) * far * r, v = y + Math.sin(a) * far * r, was = sim.rally(t), ok = sim.postSquad(t, u, v), p = M.pos(sim.rally(t), {}); if (!ok) { assert.equal(sim.rally(t), was); miss++; } else { hit++; assert.ok(M.away(u, v) <= .85 && r < 3); } assert.ok(M.away(p.x, p.y) < .3 && Math.hypot(p.x - x, p.y - y) <= far + .05, map); }
    }
    assert.ok(n > 2 && hit > 5 && miss > 20, map + hit + ' ' + miss);
  }
});

test('rendered map: level plots, an even road, and walkers keep off the cliffs', () => {
  const M = OMW.useMap('citadel'); assert.ok(M.big && M.relief);
  let plots = 0, high = 0;
  for (const [x, y] of M.sites) { plots++; assert.ok(M.away(x, y) > .85 && M.zone(x, y) >= 0); assert.ok(!M.crag(x, y) && Math.abs(M.lift(x, y) - M.lift(x + .3, y)) < .41 && !M.wade(x, y)); if (M.lift(x, y) > .8) high++; }
  assert.ok(plots > 400 && high > 60, plots + ' spots, ' + high + ' on high ground');
  for (let i = 10; i < M.line.length; i++) { const a = M.line[i - 10], b = M.line[i]; assert.ok(Math.abs(M.lift(...a) - M.lift(...b)) < .4, 'no step in the road at ' + b); }
  for (const [a, b] of [[[4, 1], [4, 6]], [[8, 8], [8, 11]], [[22, 8], [22, 12]], [[3, 12], [29, 4]]]) {
    const m = { x: a[0], y: a[1] }, goal = M.stand(b[0], b[1], []); let n = 0;
    while (!M.stride(m, goal, .1, []) && n++ < 2000) assert.ok(!(M.crag(m.x, m.y) && M.away(m.x, m.y) > .75), 'on a cliff at ' + m.x + ',' + m.y);
    assert.ok(n < 2000);
  }
  /* a saved run from the smaller board finds free, separate plots */
  const run = OMW.Run.create('marshal', 4, 'citadel'); run.v = 3; run.towers[0].x = 21; run.towers[0].y = 7; run.towers.push({ ...run.towers[0], id: 99, x: 20 });
  const back = OMW.Run.deserialize(JSON.stringify(run)); assert.ok(back.towers.every(t => M.isOpen(t.x, t.y)) && back.towers[0].x + ',' + back.towers[0].y !== back.towers[1].x + ',' + back.towers[1].y);
});

test('a map with a second rift: two roads, high ground, bridges, hurrying', () => {
  /* neither land has a side road any more, the rules for one stay for lands to come */
  const { MAP, Run, Sim } = OMW; OMW.MAPS.push({ ...OMW.mapDef('citadel'), id: 'fork', land: 'citadel', side: { from: 6, name: 'South rift', way: [[-0.7, 14.6], [1.8, 14.9], [4.4, 14.3], [6.2, 13.3], [7.6, 12.9]] } });
  assert.ok(!OMW.useMap('citadel').side && !OMW.useMap('gorge').side && !OMW.useMap('temple').side); const run = Run.create('engineer', 11, 'fork'); OMW.useMap('fork');
  const S = MAP.side, p = MAP.pos(S.join - 0.01, {}, 1), q = MAP.pos(S.join, {}); assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 0.1, 'the roads meet');
  assert.equal(MAP.bridges.length, 3);
  /* the second road is shut before wave 6, and every enemy is accounted for after */
  for (const w of [5, 6, 12, 20]) { const plan = OMW.wavePlan(run.seed, w, 'normal'), l = OMW.lanes(plan, w), sum = a => a.reduce((n, g) => n + g.count, 0); assert.equal(sum(l), sum(plan)); assert.equal(l.some(g => g.lane), w >= 6, 'wave ' + w); }
  const cell = f => { for (const [x, y] of MAP.sites) if (Run.canPlace(run, x, y) && f(x, y)) return { x, y }; };
  const a = cell((x, y) => MAP.high(x, y)), b = cell((x, y) => !MAP.high(x, y)), t = o => Object.assign(Run.newTower(run, 'ballista', o.x, o.y));
  const sim = new Sim(run); assert.ok(Math.abs(sim.stats4(t(a)).range / sim.stats4(t(b)).range - 1 - MAP.HIGH) < 1e-6);
  run.wave = 12; run.hp = 1e6; run.towers = []; run.hero = { x: 30, y: 9 }; sim.startWave('normal'); const seen = new Set(); let fast = 0;
  for (let i = 0; i < 700; i++) { sim.step(OMW.DT); for (const e of sim.enemies) { seen.add(e.lane); if (e.rush > 1.6) fast++; if (!e.def.fly) assert.ok(MAP.away(e.x, e.y) < (e.row ? OMW.ROW : 0) + 0.06, 'on a road'); } }
  assert.equal(seen.size, 2); assert.ok(fast > 0, 'nobody lingers on an empty road');
  /* a named spot on the side road works for soldiers */
  const c = cell((x, y) => MAP.spots.some(s => s[0] < -3 && s[0] > -7 && Math.hypot(s[1] - x, s[2] - y) < 1.7)), camp = Run.newTower(run, 'barracks', c.x, c.y); run.towers = [camp];
  const s = MAP.spots.find(s => s[0] < -4); assert.ok(sim.postSquad(camp, s[1], s[2])); assert.ok(camp.post < 0 && sim.rally(camp) === camp.post);
  OMW.MAPS.pop(); OMW.useMap('citadel');
});

test('ravens fly past soldiers and mortars, hounds bolt, a pavise shields and breaks', () => {
  const run = Run.create('engineer', 5, 'citadel'); run.towers = []; run.wave = 6; run.hp = 1e5; run.hero = { x: 1, y: 14 }; const sim = new Sim(run); sim.startWave('normal'); sim.queue = []; sim.spawn('grunt', 0).holdT = 1e9;
  const hurt = (e, o) => { const h = e.hp + e.shield; sim.damage(e, 1, { type: 'fire', ...o }); return h - e.hp - e.shield; }, go = n => { for (let i = 0; i < n / OMW.DT; i++) sim.step(OMW.DT); };
  const bird = sim.spawn('raven', 40), t = type => ({ type, x: bird.x, y: bird.y }), far = { range: 3, minRange: 0 };
  assert.ok(sim.inRange(t('ballista'), far).includes(bird) && !sim.inRange(t('mortar'), far).includes(bird) && !sim.inRange(t('barracks'), far).includes(bird));
  const slow = sim.spawn('grunt', 40), d0 = [bird.d, slow.d]; slow.rushT = 1e9; go(2); assert.ok(bird.d - d0[0] > 2 * (slow.d - d0[1]), 'the air is shorter');
  const dog = sim.spawn('hound', 30), cat = sim.spawn('hound', 30); dog.speed = cat.speed; dog.rushT = cat.rushT = 1e9; hurt(dog); go(1); assert.ok(dog.d - cat.d > 0.8 * dog.speed, 'wounded, it bolts'); go(3); const a = dog.d; go(1); assert.ok(dog.d - a < 2, 'for a while');
  for (const e of sim.enemies) if (e !== dog) e.dead = true; const w = sim.spawn('pavise', 50), near = sim.spawn('grunt', 50), off = sim.spawn('grunt', 56); for (const e of [w, near, off]) { e.hp = e.maxHp = 1e6; e.armor = 0; e.speed = 0; } go(0.1);
  assert.ok(Math.abs(hurt(near) / hurt(off) - OMW.COVERED) < 0.01, 'covered'); go(w.def.wall + 0.2); assert.ok(!(w.wall > 0)); assert.ok(Math.abs(hurt(near) - hurt(off)) < 0.01, 'broken');
});
test('a jelly drifts past soldiers, a watcher lends shields until it falls', () => {
  const run = Run.create('marshal', 5, 'citadel'); run.towers = []; run.wave = 6; run.hp = 1e5; const at = OMW.MAP.pos(30, {}); run.hero = { x: at.x, y: at.y }; const sim = new Sim(run); sim.startWave('normal'); sim.queue = []; sim.spawn('grunt', 0).holdT = 1e9; const go = n => { for (let i = 0; i < n / OMW.DT; i++) sim.step(OMW.DT); };
  const still = (t, d) => { const e = sim.spawn(t, d); e.hp = e.maxHp = 1e6; e.shield = e.maxShield = 0; e.armor = 0; e.speed = 0; return e; };
  const jelly = sim.spawn('jelly', 29), foe = sim.spawn('grunt', 29); jelly.hp = foe.hp = 1e6; jelly.rushT = foe.rushT = 1e9; const spot = { type: 'barracks', x: jelly.x, y: jelly.y }, far = { range: 3, minRange: 0 };
  assert.ok(!sim.inRange(spot, far).includes(jelly) && sim.inRange(spot, far).includes(foe) && sim.inRange({ ...spot, type: 'mortar' }, far).includes(jelly)); go(4); assert.ok(jelly.d - foe.d > 1, 'the commander stops the one and not the other');
  const w = still('watcher', 60), near = still('grunt', 60), off = still('grunt', 66), other = still('watcher', 60); go(6);
  assert.ok(Math.abs(near.shield / near.maxHp - OMW.LENT.most) < 1e-6 && off.shield === 0 && w.shield === 0 && other.shield === 0, 'lent'); const h = near.hp; sim.damage(near, 1000, { type: 'fire' }); assert.equal(near.hp, h, 'the shield takes it');
  w.dead = other.dead = true; go(0.5); assert.ok(near.shield < 1e-6 && near.lent === 0, 'gone');
});
test('every upgrade widens the circle, and fusing never narrows it', () => {
  for (const [id, d] of Object.entries(TOWERS)) {
    if (!d.range) continue; const run = setup([[id, 5, 3]], [], {}), t = run.towers[0], sim = new Sim(run), r = () => { sim.refresh(); const v = sim.stats4(t).range; assert.ok(Math.abs(v - Run.reach(run, t)) < 1e-6 || run.commander === 'sunpriest', id + ' ' + v + ' ' + Run.reach(run, t)); return v; };
    let was = r(); for (const k of d.fused ? ['emp', 'emp'] : ['a', 'a', 'a', 'b', 'b', 'emp']) { t[k]++; const now = r(); assert.ok(now > was * 1.03, id + ' ' + k); was = now; }
  }
  for (const f of OMW.FUSIONS) for (const h of [f.a, f.b]) if (TOWERS[f.result].kind !== 'guard') assert.ok(Run.widen({ type: f.result }) * TOWERS[f.result].range >= TOWERS[h].range, f.result);
});
test('one-time skills are cheap at the shop, a few per visit', () => {
  const run = Run.create('engineer', 5, 'citadel'); run.gold = 1000; OMW.Items.stock(run); assert.equal(Run.buyItem(run, 'mine'), false, 'no stall before the first wave'); Run.nextWave(run);
  assert.equal(Run.buyItem(run, 'coins'), false, 'the purse is a gift');
  for (const id in OMW.ITEMS) { if (!OMW.ITEMS[id].price) continue; const p = Run.itemPrice(run, id); assert.ok(p > 0 && p < OMW.LEVELS.beginner.price.common, id); run.items[id] = 0; let n = 0; const g = run.gold; while (Run.buyItem(run, id)) n++; assert.equal(n, OMW.ITEMS[id].shelf); assert.equal(run.items[id], n); assert.equal(run.gold, g - n * p); }
  Run.nextWave(run); assert.ok(Run.buyItem(run, 'mine')); assert.equal(Run.buyItem(run, 'mine'), false, 'the bag is full'); run.gold = 0; run.items.meteor = 0; assert.equal(Run.buyItem(run, 'meteor'), false);
});
test('two towers can be fused in the middle of a wave', () => {
  for (const f of OMW.FUSIONS) {
    const run = setup(ROW2([f.a, f.b]), [], { gold: 5000, wave: 8, hp: 1e9 }); for (const t of run.towers) { t.a = 3; t.b = 1; }
    const sim = new Sim(run); run.phase = 'combat'; sim.startWave('normal'); for (let i = 0; i < 5 / OMW.DT; i++) sim.step(OMW.DT);
    const n = Run.fuse(run, run.towers.find(t => t.type === f.a), f.result); assert.ok(n, f.result); sim.refresh(); sim.resolve(); assert.ok(!sim.active && run.towers.includes(n), f.result); Run.finishWave(run, sim); assert.equal(run.phase, 'build');
  }
});
test('each land has its own twenty waves, and seeds vary them', () => {
  const plans = (map, seed) => { OMW.useMap(map); return Array.from({ length: 20 }, (_, i) => OMW.wavePlan(seed, i + 1, 'normal').map(g => g.type).join()); };
  for (const m of ['blossom', 'lagoon', 'monsoon', 'desert', 'autumn', 'ruins', 'winter', 'sky', 'harbour', 'garden']) { assert.equal(OMW.WAVES[m].length, 20); for (const w of OMW.WAVES[m]) for (const p of w) for (const [type, n] of p) assert.ok(ENEMIES[type] && n > 0, type); for (const w of [5, 10, 15, 20]) assert.ok(OMW.WAVES[m][w - 1].every(p => p.some(g => ENEMIES[g[0]].boss))); }
  const a = plans('citadel', 1), b = plans('gorge', 1); assert.ok(a.filter((p, i) => p === b[i]).length <= 2); assert.deepEqual(plans('citadel', 1), a); assert.ok([2, 3, 4, 5].some(s => plans('citadel', s).join('|') !== a.join('|')));
});
test('twenty-five royal purses in every mode, never filled again; fewer frost bombs in every harder one', () => {
  const { Run, Sim, Items, Perks } = OMW;
  for (const [mode, coins, frost] of [['normal', 25, 5], ['reinforced', 25, 4], ['elite', 25, 3], ['nightmare', 25, 2]]) {
    const run = Perks.equip(Run.create('engineer', 5, 'lagoon'), mode, {}), sim = new Sim(run); Items.stock(run); assert.deepEqual([run.items.coins, run.items.freeze], [coins, frost]);
    const g = run.gold; assert.equal(Items.use(sim, 'coins'), coins > 0, 'between waves too'); assert.equal(Items.use(sim, 'freeze'), false);
    sim.startWave('normal'); while (Items.use(sim, 'coins')); assert.equal(run.gold, g + coins * 2500); Items.refill(run); assert.equal(run.items.coins, 0);
  }
  const old = { items: { freeze: 14, coins: 9, mine: 1 } }; Items.stock(old); assert.deepEqual([old.items.freeze, old.items.coins], [5, 9], 'an older battle keeps no more than the mode grants');
});
test('battle items: used once, refilled by a boss, and each does its job', () => {
  const { Run, Sim, Items, MAP } = OMW;
  for (const map of ['blossom', 'lagoon', 'monsoon', 'desert', 'autumn', 'ruins', 'winter', 'sky', 'harbour', 'garden']) {
    const run = Run.create('engineer', 5, map); run.wave = 7; run.hp = 1e5; run.maxHp = 1e5 + 9; run.towers = []; run.hero = { x: 1, y: 7 }; Items.stock(run); const sim = new Sim(run);
    assert.equal(Items.use(sim, 'heal'), false, 'only during a wave'); sim.startWave('normal'); for (let i = 0; i < 6 / OMW.DT; i++) sim.step(OMW.DT);
    assert.ok(Items.use(sim, 'heal') && run.hp > 1e5 && !Items.use(sim, 'heal'));
    const lead = () => sim.enemies.reduce((m, e) => (!m || e.d > m.d ? e : m), null); let e = lead();
    assert.ok(Items.use(sim, 'freeze', e.x, e.y)); for (let i = 0; i < 0.7 / OMW.DT; i++) sim.step(OMW.DT); assert.ok(sim.enemies.some(e => e.frozen > 2), 'frozen');
    e = lead(); const p = MAP.pos(e.d + 3, {}, e.lane), dmg = () => Object.values(sim.stats.dmgByType).reduce((a, b) => a + b, 0), d0 = dmg();
    assert.ok(Items.use(sim, 'mine', p.x, p.y + 0.2)); assert.equal(sim.mines.length, 1); for (let i = 0; i < 12 / OMW.DT && sim.mines.length; i++) sim.step(OMW.DT); sim.step(OMW.DT); sim.step(OMW.DT); assert.ok(!sim.mines.length && dmg() > d0, 'the mine goes off');
    e = sim.enemies.reduce((m, e) => (e.def.free || e.def.fly || (m && e.d <= m.d) ? m : e), null); /* one that soldiers can hold */ if (!e) continue; const q = MAP.pos(e.d + 1, {}, e.lane), d1 = dmg(); assert.ok(Items.use(sim, 'reinforce', q.x, q.y)); assert.equal(sim.camps.length, 1);
    for (let i = 0; i < 6 / OMW.DT; i++) sim.step(OMW.DT); assert.ok(dmg() > d1, 'the soldiers fight'); for (let i = 0; i < 16 / OMW.DT && sim.active; i++) sim.step(OMW.DT); assert.equal(sim.camps.length, 0, 'and leave');
    assert.deepEqual([run.items.reinforce, run.items.freeze, run.items.mine, run.items.meteor], [0, 4, 0, 1]); Items.refill(run); assert.equal(run.items.meteor, 2);
    const back = Run.deserialize(JSON.stringify(run)); assert.deepEqual(back.items, run.items);
  }
});

test('rift haze halves damage, the rift learns, the crown pays for towers', () => {
  const { Run, Sim, MAP } = OMW, run = Run.create('engineer', 3, 'lagoon'); run.towers = []; run.wave = 4; const sim = new Sim(run); sim.startWave('normal');
  const hurt = out => { const e = sim.spawn('grunt', out); e.hp = e.maxHp = 1e6; e.armor = 0; const h = e.hp; sim.damage(e, 1000, { type: 'explosion' }); return h - e.hp; };
  assert.ok(Math.abs(hurt(MAP.def.haze + 3) / hurt(2) - 2) < 0.01, 'half inside the haze');
  const full = hurt(20); sim.learn = 'explosion'; assert.ok(Math.abs(hurt(20) / full - (1 - OMW.learnt(run))) < 0.01, 'learned type is weaker');
  const end = (wave, types) => { run.wave = wave; const s = new Sim(run); s.wave = wave; s.diffId = 'normal'; s.stats.dmgByType = types; Run.finishWave(run, s); };
  end(6, { poison: 90, fire: 10 }); assert.equal(run.learn, 'poison'); assert.equal(run.grants, 1); const once = OMW.learnt(run); end(7, { poison: 90, fire: 10 }); assert.ok(OMW.learnt(run) > once, 'twice in a row weighs more');
  end(7, { poison: 45, fire: 40, light: 15 }); assert.equal(run.learn, null, 'a mixed defence teaches it nothing');
  assert.equal(Run.price(run, 'mortar'), 0); run.gold = 0; const p = Run.bestSpot(run, 'mortar'); assert.ok(Run.buy(run, 'mortar', p.x, p.y)); assert.equal(run.grants, 0); assert.ok(Run.price(run, 'mortar') > 0);
  assert.equal(Run.create('engineer', 3, 'gorge').learn, undefined);
});

test('the building grid: every tower keeps its own ground, and links with all that stands in its range', () => {
  const run = Run.create('marshal', 3, 'drill'); run.towers = []; run.gold = 1e5; const sim = () => new Sim(run);
  const put = (type, x, y) => Run.buy(run, type, x, y);
  const [x, y] = MAP.sites.find(([x, y]) => [[1, 0], [1.25, .75], [.75, .75], [.5, 0], [1.75, 0], [1, .25]].every(([a, b]) => MAP.isOpen(x + a, y + b)));
  const c = put('chronos', x, y); assert.ok(c);
  assert.equal(put('ballista', x + .5, y), null, 'circles may not overlap'); assert.equal(put('ballista', x + .1, y + 1.03), null, 'only on the grid'); assert.equal(Run.crowd(run, x + .75, y + .5)[0], c);
  const R = Run.reach(run, c), at = (type, a, b, id) => ({ ...Run.newTower(run, type, x + a, y + b), id }); assert.ok(Math.abs(R - sim().stats4(c).range) < 1e-9, 'the circle on screen is the one that counts');
  for (const id in OMW.COMMANDERS) for (const muts of [{}, { isolation: 1 }]) { const r = { ...run, commander: id, muts }; for (const t of [c, at('ballista', 0, 0, 5)]) { r.towers = [t]; const s = new Sim(r); assert.ok(Math.abs(Run.reach(r, t) - s.stats4(t).range) < 1e-9, id); } }
  /* three towers at once: two inside, one just outside */
  const l = [at('ballista', 1, 0, 901), at('mortar', 0, R - .05, 902), at('ballista', R + .1, 0, 903)]; run.towers = [c, ...l]; let s = sim(); const lone = t => { const r = { ...run, towers: [t] }; return new Sim(r).stats4(t).rate; };
  l.forEach((t, i) => {
    const near = i < 2; assert.equal(s.trueNeighbors(c).includes(t), near); assert.equal(s.isAdjacent(c, t), near); assert.equal(s.stats4(t).rate > lone(t) + .01, near, 'Chronos hastes exactly what its circle holds');
    assert.equal(Run.previewLinks(run, t.type, t.x, t.y, t.id).some(q => q.kind === 'buff'), near, 'the preview tells the truth');
  });
  /* any two towers inside each other's circles show a link: Frost and Venom two tiles apart, but not when only one reaches */
  { const f = at('frost', 0, 0, 920), v = at('venom', 1.2, 1.6, 921), g = at('barracks', -2, 0, 922), q = l => l.map(p => [p.a.type, p.b.type].sort().join()); run.towers = [f, v]; assert.deepEqual(q(sim().pairs()), ['frost,venom']); run.towers = [f, g]; assert.deepEqual(q(sim().pairs()), []); }
  /* before a tower stands, the preview names every tower it will link with, across the road too; once it stands the line over the road is hidden, the link is not */
  for (const m of ['lagoon', 'monsoon', 'desert', 'autumn', 'ruins', 'winter', 'sky', 'citadel']) {
    const r = Run.create('marshal', 3, m); let over = 0, beside = 0;
    for (const base of MAP.sites.filter((_, i) => i % (m === 'ruins' ? 19 : 23) === 0)) for (const [px, py] of MAP.sites.filter((q, i) => i % 5 === 0 && Math.hypot(q[0] - base[0], q[1] - base[1]) < 3)) {
      const a = { ...Run.newTower(r, 'frost', ...base), id: 1 }, b = { ...Run.newTower(r, 'midas', px, py), id: 2 }; if (OMW.apart(a, b) < 1) continue;
      r.towers = [a]; const seen = Run.previewLinks(r, 'midas', px, py).some(l => l.tower === a); r.towers = [a, b]; const p = new Sim(r).pairs();
      assert.equal(p.length > 0, seen, 'shown before as it is after'); if (p.length) { assert.equal(p[0].over, MAP.crosses(a, b)); if (p[0].over) over++; else beside++; }
    }
    assert.ok(over && beside, m + ': both kinds were tried');
  }
  OMW.useMap('drill');
  /* a second clock adds half, a third a quarter */
  const h = OMW.TOWERS.chronos.ex.haste; run.towers = [c, at('chronos', 0, 1, 904), at('chronos', 1, 1, 905), l[0]]; assert.ok(Math.abs(sim().stats4(l[0]).rate - lone(l[0]) - h * 1.75) < 1e-9);
  /* a reactor feeds on every shot in its range, however many towers fire */
  const re = at('reactor', 0, 0, 906), rr = Run.reach(run, re); run.towers = [re, at('ballista', rr - .1, 0, 907), at('ballista', 0, rr - .1, 908), at('ballista', -rr - .1, 0, 909)]; s = sim(); s.active = true; for (const t of run.towers.slice(1)) s.bus.emit('onTowerActivation', s, { tower: t }); assert.equal(s.rt(re).energy, 2);
  /* a pair can fuse when either one's range holds the other */
  const f = OMW.FUSIONS[0], p = at(f.a, 0, 0, 910), q = at(f.b, 1, .25, 911); run.towers = [p, q]; const far = Math.max(Run.reach(run, p), Run.reach(run, q));
  assert.ok(Run.fusionOptions(run, p).find(o => o.recipe === f).adjacent); assert.ok(Run.move(run, q, x + 1, y), 'a quarter step');
  q.x = x + far - .05; q.y = y; assert.ok(Run.fusionOptions(run, p).find(o => o.recipe === f).adjacent); q.x = x + far + .1; assert.ok(!Run.fusionOptions(run, p).find(o => o.recipe === f).adjacent);
  /* no spot has room for more neighbours than before */
  for (const m of ['blossom', 'lagoon', 'monsoon', 'desert', 'autumn', 'ruins', 'winter', 'sky', 'harbour', 'garden']) { const r = Run.create('marshal', 1, m), n = Run.nearest(r, r.towers[0].x, r.towers[0].y); assert.ok(n && Math.hypot(n.x - r.towers[0].x, n.y - r.towers[0].y) >= 1); }
});

test('a day can be tried again: everything stands as it began, and a boss pays its gems once', () => {
  const run = Run.create('marshal', 9, 'lagoon'), acc = OMW.Perks.account ? OMW.Perks.account({}) : { gems: 0, lv: {}, won: {} }; OMW.Perks.equip(run, 'normal', {}); run.wave = 5; run.gold = 900;
  const text = Run.serialize(run), fight = r => { const s = new Sim(r); s.startWave('normal'); s.resolve(); return [s.stats.kills, r.hp, r.gold].join(); };
  const spot = Run.nearest(run, 4, 8); assert.ok(Run.buy(run, 'frost', spot.x, spot.y)); fight(run); run.report = { wave: 5, diff: 'normal' }; const first = OMW.Perks.earn(acc, run); assert.ok(first > 0);
  const again = Run.retry(text, run); assert.strictEqual(again.gold, 900); assert.strictEqual(again.towers.length, JSON.parse(text).towers.length); assert.strictEqual(again.wave, 5); assert.strictEqual(again.phase, 'build');
  again.report = { wave: 5, diff: 'normal' }; assert.strictEqual(OMW.Perks.earn(acc, again), 0); assert.strictEqual(acc.gems, first); assert.strictEqual(again.gems, first);
  assert.strictEqual(fight(Run.deserialize(text)), fight(Run.deserialize(text)), 'the same towers meet the same wave');
});

test('the hours only colour the picture: a day comes round, and no rule reads the clock', () => {
  const a = Run.create('engineer', 5), b = Run.create('engineer', 5); b.clock = 270; const s = [a, b].map(r => { const q = new Sim(r); q.startWave('normal'); q.resolve(); return [q.stats.kills, r.hp, r.gold].join(); }); assert.strictEqual(s[0], s[1]);
});

test('bosses: a worn-down one costs less at the gate, and ice breaks the shade\'s spell', () => {
  const toll = (type, f) => OMW.toll({ boss: ENEMIES[type].boss, def: ENEMIES[type], hp: f, maxHp: 1 });
  assert.equal(toll('shade', 1), ENEMIES.shade.leak); assert.ok(toll('shade', .5) < ENEMIES.shade.leak); assert.equal(toll('shade', .01), 3); assert.equal(toll('devourer', .01), ENEMIES.devourer.leak); assert.equal(toll('tank', .1), ENEMIES.tank.leak);
  for (const ice of [false, true]) {
    const sim = new Sim(Run.create('engineer', 3)); sim.startWave('normal'); const e = sim.spawn('shade', 3, 0); e.poisonN = 40; e.poisonT = 99; e.timer = 6; sim.bossStep(e, .1); assert.ok(e.cast > 1, 'it stops and gathers power first');
    if (ice) e.frozen = 1; for (let i = 0; i < 16; i++) sim.bossStep(e, .1);
    assert.equal(e.cast, 0); assert.equal(e.poisonN, ice ? 40 : 20); assert.equal(e.haste > 0, !ice);
  }
});

test('a fused tower inspires the plain ones inside its circle, never another fused one', () => {
  const run = Run.create('engineer', 3), c = run.towers[0], at = (type, a, id) => ({ ...Run.newTower(run, type, c.x + a, c.y), id }), f = at('thunderstorm', 0, 900), near = at('ballista', 1, 901), g = at('overload', 1, 902);
  const dmg = (l, t) => { run.towers = l; return new Sim(run).stats4(t).damage; };
  assert.ok(Math.abs(dmg([near, f], near) / dmg([near], near) - 1 - OMW.INSPIRE) < 1e-9); run.towers = [f, g]; assert.equal(new Sim(run).inspired(g), 0);
  const far = at('ballista', Run.reach(run, f) + .5, 903); run.towers = [f, far]; assert.equal(new Sim(run).inspired(far), 0);
});

test('soldiers and commander take one enemy each, extras pass, and a boss is fought by all who are free', () => {
  const run = Run.create('engineer', 5, 'citadel'); run.towers = []; const site = OMW.MAP.sites.find(([x, y]) => Run.canPlace(run, x, y) && OMW.MAP.away(x, y) < 1.4 && x > 4 && x < 28); run.towers = [Run.newTower(run, 'barracks', ...site)];
  const t = run.towers[0], at = new Sim(run).rally(t), p = OMW.MAP.pos(at, {}); run.hero = { x: p.x, y: p.y }; const sim = new Sim(run); sim.startWave('normal'); sim.queue = []; sim.stepSquads(OMW.DT); const r = sim.rt(t);
  const put = (type, d) => { const e = sim.spawn(type, d, 0); e.out = 1; e.hp = e.maxHp = 1e9; sim.place(e); return e; };
  const men = r.squad.length, boss = put('colossus', at - .3), few = []; for (let i = 0; i < men + 1; i++) few.push(put('grunt', at - .25 * i));
  const all = [boss, ...few], fighters = () => [sim.hero, ...r.squad].filter(m => !m.dead);
  for (let i = 0; i < 20; i++) sim.stepSquads(OMW.DT), OMW.Hero.step(sim, OMW.DT);
  assert.equal(new Set(fighters().map(m => m.target)).size, men + 1, 'everyone has their own'); assert.ok(fighters().some(m => m.target === boss));
  assert.equal(all.filter(e => !fighters().some(m => m.target === e)).length, 1, 'one is left to walk by');
  for (const e of few) e.dead = true; sim.enemies = [boss]; for (let i = 0; i < 40; i++) sim.stepSquads(OMW.DT), OMW.Hero.step(sim, OMW.DT);
  assert.ok(fighters().length > 1 && fighters().every(m => m.target === boss), 'then all of them on the boss');
  const d = boss.d; sim.stepEnemies(OMW.DT); assert.ok(Math.abs(boss.d - d) < 1e-9, 'he stands and fights');
  const next = put('grunt', at - .2); for (let i = 0; i < 5; i++) sim.stepSquads(OMW.DT), OMW.Hero.step(sim, OMW.DT);
  assert.equal(fighters().filter(m => m.target === next).length, 1, 'one of them turns to the newcomer'); assert.ok(fighters().some(m => m.target === boss));
  sim.hero.hp = 0; for (const m of r.squad) { m.dead = true; m.respawn = 99; } sim.hero.dead = true; sim.hero.respawn = 99; for (let i = 0; i < 40; i++) { sim.stepSquads(OMW.DT); sim.stepEnemies(OMW.DT); } assert.ok(boss.d > d + .1, 'once they are beaten he goes on');
});

/* ---------- battle modes, gems and perks ---------- */
test('a harder mode toughens every wave, and its waves can still be called at a risk', () => {
  const { Run, Sim, Perks } = OMW, hp = (mode, risk, wave) => { const r = Perks.equip(Run.create('marshal', 5, 'citadel'), mode, {}); r.wave = wave; r.phase = 'combat'; const s = new Sim(r); s.startWave(risk); return s.spawn('grunt', 1).maxHp; };
  for (const w of [1, 10, 20]) { const l = Object.keys(OMW.MODES).map(m => hp(m, 'normal', w)); for (let i = 1; i < l.length; i++) assert.ok(l[i] > l[i - 1], 'wave ' + w); assert.ok(hp('nightmare', 'nightmare', w) > hp('nightmare', 'normal', w) && hp('nightmare', 'nightmare', w) > hp('normal', 'nightmare', w)); }
  const k = Object.values(OMW.MODES); for (let i = 1; i < k.length; i++) assert.ok(k[i].hp > k[i - 1].hp && k[i].learnt > k[i - 1].learnt && k[i].share < k[i - 1].share && k[i].frost < k[i - 1].frost, 'every step is harder');
});
test('perks open level by level, cost gems and can all be taken back', () => {
  const { Perks, PERKS } = OMW, a = Perks.sound(null, 3); assert.strictEqual(a.gems, 15);
  assert.ok(!Perks.learn(a, 'keen'), 'the branch below comes first'); assert.ok(Perks.learn(a, 'edge')); assert.ok(Perks.learn(a, 'keen')); assert.ok(!Perks.learn(a, 'master'));
  assert.strictEqual(a.gems, 15 - Perks.spent(a)); Perks.reset(a); assert.strictEqual(a.gems, 15); assert.ok(!Object.keys(a.lv).length);
  a.gems = 1e5; for (let n = 0; n < 60; n++) for (const id in PERKS) Perks.learn(a, id); assert.deepEqual({ ...a.lv }, { ...Perks.full() });
  for (const id in PERKS) { assert.ok(OMW.BRANCHES[PERKS[id].branch], id); for (const n of PERKS[id].need) assert.strictEqual(PERKS[n].branch, PERKS[id].branch); assert.ok(PERKS[id].text(PERKS[id].v).length > 10); }
  const odd = Perks.sound({ gems: -4, lv: { edge: 99, nope: 2, keen: 'x' }, won: { 'citadel:normal': 2 } }); assert.strictEqual(odd.gems, 0); assert.strictEqual(odd.lv.edge, 5); assert.ok(!('nope' in odd.lv) && !('keen' in odd.lv));
});
test('gems: bosses pay a little, the first victory double, risky waves more, a lost battle keeps its boss gems', () => {
  const { Perks, Run } = OMW, fight = (a, mode, risk) => { const r = Perks.equip(Run.create('marshal', 9, 'gorge'), mode, a.lv); for (let w = 1; w <= 20; w++) { r.phase = w === 20 ? 'won' : 'build'; r.report = { wave: w, diff: risk, lost: false }; Perks.earn(a, r); } return r; };
  const a = Perks.sound(null, 0), m = OMW.MODES.elite;
  assert.strictEqual(fight(a, 'elite', 'normal').gems, 3 * m.boss + 2 * m.win); assert.strictEqual(fight(a, 'elite', 'normal').gems, 3 * m.boss + m.win); assert.strictEqual(fight(a, 'elite', 'nightmare').gems, 3 * m.boss + 2 * m.win);
  const r = Perks.equip(Run.create('marshal', 9, 'gorge'), 'normal', {}); r.report = { wave: 5, diff: 'normal', lost: true }; assert.strictEqual(Perks.earn(a, r), 0);
});
test('perks do in a battle what they say', () => {
  const { Perks, Run, Sim } = OMW, make = lv => Perks.equip(Run.create('marshal', 4, 'citadel'), 'normal', lv), plain = make({}), full = make(Perks.full());
  assert.strictEqual(plain.gold, 150); assert.strictEqual(plain.hp, 20); assert.strictEqual(full.gold, 225); assert.strictEqual(full.hp, 30); assert.strictEqual(OMW.Hero.level(full.heroXp), 4);
  const s = new Sim(plain).stats4(plain.towers[0]), f = new Sim(full).stats4(full.towers[0]); assert.ok(f.damage > s.damage * 1.2 && f.crit > s.crit && f.cooldown < s.cooldown && f.range > s.range);
  assert.ok(Math.abs(Run.reach(full, full.towers[0]) - f.range) < 1e-9, 'the drawn circle is the real one');
  assert.ok(Run.upgradeInfo(full, full.towers[0], 0).cost < Run.upgradeInfo(plain, plain.towers[0], 0).cost); assert.ok(Run.itemPrice(full, 'heal') < Run.itemPrice(plain, 'heal') || Run.itemPrice(plain, 'heal') < 20);
  /* the last stand: once, and only once */
  full.phase = 'combat'; const q = new Sim(full); q.startWave('normal'); full.hp = 0; q.step(OMW.DT); assert.ok(q.active && full.hp === 5); full.hp = 0; q.step(OMW.DT); assert.ok(q.lost);
  const again = Run.deserialize(Run.serialize(Object.assign(make({ edge: 2 }), { mode: 'elite' }))); assert.strictEqual(again.mode, 'elite'); assert.strictEqual(again.perks.edge, 2);
});
test('split arrows give each enemy an arrow of its own, and every fused bow has its element', () => {
  const field = (type, b) => {
    const run = Run.create('engineer', 5, 'temple'); run.wave = 5; run.towers = []; run.hero = { x: 1, y: 7 }; const q = OMW.MAP.pos(8, {}), n = Run.nearest(run, q.x, q.y - 1.2), t = Run.newTower(run, type, n.x, n.y, 60); t.b = b; run.towers.push(t);
    const sim = new Sim(run); const fx = sim.fx; sim.fx = function (k) { if (k === 'bolt') leaps++; return fx.apply(this, arguments); }; let leaps = 0; sim.startWave('normal'); sim.queue = []; const foes = Array.from({ length: 7 }, (_, i) => { const e = sim.spawn('tank', 7 + i * .35, 0); e.rushT = 0; e.out = 1; e.hp = e.maxHp = 1e7; e.armor = 0; e.speed = 0; return e; }), seen = new Set(); let volley = 0, fire = 0, poison = 0, cold = 0;
    for (let i = 0; i < 5 / OMW.DT; i++) { sim.step(OMW.DT); volley = Math.max(volley, new Set(sim.shots.map(p => p.target)).size); for (const e of foes) { if (e.hp < e.maxHp) seen.add(e); fire = Math.max(fire, e.burnN); poison = Math.max(poison, e.poisonN); if (e.frozen > 0 || e.chillT > 0) cold++; } }
    return { volley, hurt: seen.size, fire, poison, cold, leaps };
  };
  assert.equal(field('ballista', 0).volley, 1); assert.equal(field('ballista', 2).volley, 3); assert.equal(field('ballista', 3).volley, 5);
  const [f, w, l, v] = ['dragonbow', 'winterbow', 'stormlance', 'serpentbow'].map(t => field(t, 0)); for (const o of [f, w, l, v]) assert.ok(o.volley === 3 && o.hurt >= 3);
  assert.ok(f.fire > 0 && !f.poison && w.cold > 0 && !w.fire && l.leaps > 0 && !w.leaps && v.poison > 0 && !v.cold);
});

test('the second four mystical heroes: crystals hold, the griffin marks, the herd chills all, moths of moonlight burst without fire', () => {
  const { Hero, Run, Sim } = OMW, set = id => { const run = Run.create(id, 5, 'citadel'); run.towers = []; run.wave = 6; const at = OMW.MAP.pos(20, {}); run.hero = { x: at.x, y: at.y }; const sim = new Sim(run); sim.visual = true; sim.startWave('normal'); sim.queue = []; const foes = [19.6, 20, 20.4].map(d => { const e = sim.spawn('grunt', d); e.hp = e.maxHp = 1e7; return e; }); return { sim, foes, at }; };
  const cast = (id, i) => { const q = set(id), seen = []; q.sim.step(OMW.DT); assert.ok(Hero.power(q.sim, i, q.at.x, q.at.y)); const wait = OMW.HEROES[id].powers[i].fly || 0.32; for (let t = 0; t < wait + 0.1; t += OMW.DT) { q.sim.fxq.length = 0; q.sim.step(OMW.DT); seen.push(...q.sim.fxq.map(f => f.k)); } return { ...q, seen }; };
  assert.ok(cast('engineer', 0).foes.every(e => e.holdT > 1 && e.hp < 1e7));
  const g = cast('merchant', 0); assert.ok(g.foes.every(e => e.mark > 0 && e.markGold >= 3)); assert.ok(!g.seen.includes('boom'));
  { const s = g.sim, first = s.camps[0]; assert.ok(first.gold && s.rt(first).squad.length === 3); for (let i = 0; i < 4 / OMW.DT; i++) s.step(OMW.DT); assert.ok(g.foes.some(e => e.hp < 1e7), 'the knights fight');
    /* a second troop while the first still stands: each keeps its own three */
    OMW.Items.camp(s, g.at.x, g.at.y, 1, 20); assert.equal(s.camps.length, 2); s.camps[0].left = 0; s.step(OMW.DT); OMW.Items.camp(s, g.at.x, g.at.y, 1, 20); assert.deepEqual(s.camps.map(t => s.rt(t).squad.length), [3, 3]); }
  assert.ok(cast('tempest', 1).foes.every(e => e.chillT > 0));
  const m = cast('necromancer', 1); assert.ok(m.seen.includes('moonburst') || m.sim.minions.some(x => x.moth)); assert.ok(!m.seen.includes('boom'));
});

test('a hand holds five cards; any of them sells for what it cost and undoes what it did', () => {
  const run = Run.create('engineer', 5, 'blossom'); run.wave = 5; run.gold = 1e4; const ids = MUTATIONS.filter(m => m.id !== 'rampart' && m.id !== 'blood_contract').slice(0, 9).map(m => m.id);
  run.shop = ids.map((id, i) => ({ kind: 'mut', id, price: 50 + 5 * i })).concat({ kind: 'heal', amount: 6, price: 40 });
  run.level = 'pro'; for (let i = 0; i < 5; i++) assert.ok(Run.buyCard(run, i)); const g = run.gold;
  assert.ok(Run.full(run) && !Run.buyCard(run, 7) && run.gold === g && !run.shop[7].sold, 'no sixth'); assert.ok(Run.buyCard(run, 9), 'supplies are no cards');
  run.gold = 40; assert.ok(Run.sellCard(run, ids[0]) && run.gold === 90 && !Run.full(run)); assert.ok(Run.buyCard(run, 8) && run.gold === 0 && Run.hand(run).length === 5 && !run.muts[ids[0]], 'a sold card makes room');
  const back = Run.deserialize(Run.serialize(run)); assert.ok(Run.sellCard(back, ids[3]) && back.gold === 65 && !Run.sellCard(back, ids[3]));
  run.phase = 'combat'; assert.ok(!Run.sellCard(run, ids[8]), 'not in a fight');
  const two = Run.create('engineer', 5, 'blossom'); two.gold = 500; two.hp = 12; two.shop = ['rampart', 'blood_contract'].map(id => ({ kind: 'mut', id, price: 60 }));
  Run.buyCard(two, 0); Run.buyCard(two, 1); assert.deepEqual([two.hp, two.maxHp], [18, 21]); Run.sellCard(two, 'rampart'); Run.sellCard(two, 'blood_contract'); assert.deepEqual([two.hp, two.maxHp, two.gold], [12, 20, 500]);
});
test('the rarer a card, the seldomer it lies on the counter', () => {
  const n = { common: 0, rare: 0, epic: 0, legendary: 0 }; let all = 0;
  for (let s = 0; s < 150; s++) { const run = Run.create('engineer', s, 'blossom'); for (const w of [3, 8, 13, 18]) { run.wave = w; run.diff = 'normal'; Run.stock(run); for (const c of run.shop) if (c.kind === 'mut') { n[OMW.MUT[c.id].rarity]++; all++; } } }
  assert.ok(n.common > n.rare && n.rare > n.epic * 3 && n.epic > n.legendary * 3 && n.legendary > 0, JSON.stringify(n)); assert.ok(n.epic / all < 0.1 && n.legendary / all < 0.02, JSON.stringify(n));
});
test('great waves: three times the enemies, two bosses after wave seven, one more on nightmare, spread over the wave', () => {
  for (const map of ['blossom', 'lagoon', 'monsoon', 'desert', 'autumn', 'ruins', 'winter', 'sky', 'harbour', 'garden']) { OMW.useMap(map); for (let w = 1; w <= 25; w++) for (const diff of ['normal', 'nightmare']) {
    const plan = OMW.wavePlan(5, w, diff), lords = plan.filter(g => g.boss), want = (w % 5 ? 0 : w > 7 ? 2 : 1) + (diff === 'nightmare' ? 1 : 0); assert.equal(lords.length, want, map + w + diff); assert.equal(new Set(lords.map(g => g.type)).size, want, 'all different');
    assert.ok(plan.reduce((a, g) => a + g.count, 0) >= 15);
    const run = Run.create('engineer', 5, map); run.wave = w; const sim = new Sim(run); sim.wave = w; sim.diffId = diff; const line = sim.line(0), end = line[line.length - 1].at, at = line.filter(q => ENEMIES[q.type].boss).map(q => q.at / end);
    if (want) assert.ok(at[want - 1] === 1); if (want === 2) assert.ok(Math.abs(at[0] - .5) < .08, map + w + ' ' + at);
  } }
});

test('two roads that run their whole way apart: each has its own rift, its own castle and its own boss', () => {
  const run = Run.create('marshal', 3, 'ruins'), S = MAP.side; assert.ok(S.exit && MAP.ends().length === 2 && Math.hypot(MAP.end(0)[0] - MAP.end(1)[0], MAP.end(0)[1] - MAP.end(1)[1]) > 4);
  for (const lane of [0, 1]) { const a = MAP.pos(MAP.start(lane), {}, lane), z = MAP.pos(MAP.length, {}, lane); assert.ok(lane ? a.x > MAP.cols - 1 : a.x < 0, 'rift ' + lane); assert.ok(Math.hypot(z.x - MAP.end(lane)[0], z.y - MAP.end(lane)[1]) < .4, 'castle ' + lane); }
  let shared = 0; for (let d = 0; d < MAP.length; d += .25) if (MAP.away(MAP.pos(d, {}).x, MAP.pos(d, {}).y, S.line) < .1) shared++; assert.ok(shared * .25 > 6, 'they share a stretch in the middle');
  const lanes = w => OMW.lanes(OMW.wavePlan(run.seed, w, 'normal', 'normal'), w), count = (l, k) => l.filter(g => !g.boss && g.lane === k).reduce((n, g) => n + g.count, 0);
  for (const w of [1, 2, 3]) assert.equal(count(lanes(w), 1), 0, 'one rift to begin with'); for (let w = S.from; w <= 20; w++) { const l = lanes(w); assert.ok(count(l, 1) > 0 && count(l, 0) > 0 && count(l, 1) <= count(l, 0) + l.length); }
  for (const w of [10, 15, 20]) assert.deepEqual(lanes(w).filter(g => g.boss).map(g => g.lane).sort().join(), '0,1', 'two bosses, two roads');
  run.wave = 10; run.towers = []; run.maxHp = run.hp = 1e6; const sim = new Sim(run); sim.visual = true; sim.startWave('normal'); const hit = [0, 0], was = new Map();
  for (let i = 0; i < 30 * 300 && sim.active; i++) { sim.step(1 / 30); for (const e of sim.enemies) { const o = was.get(e.id); if (o) assert.ok(Math.hypot(e.x - o[0], e.y - o[1]) < .6, 'no jumps'); was.set(e.id, [e.x, e.y]); } for (const f of sim.fxq) if (f.k === 'leak') { hit[f.lane]++; const c = MAP.end(f.lane); assert.ok(Math.hypot(f.x - c[0], f.y - c[1]) < 1, 'through the right door'); } sim.fxq.length = 0; }
  assert.ok(!sim.active && hit[0] > 5 && hit[1] > 5, hit.join());
});

test('a road that forks: one rift, one castle, every group parts in two and meets again', () => {
  const run = Run.create('marshal', 3, 'winter'), S = MAP.side; assert.ok(S.fork && MAP.rift2() === null && MAP.ends().length === 1);
  const at = (d, lane) => MAP.pos(d, {}, lane), gap = d => { const a = at(MAP.start(0) + d, 0); return MAP.away(a.x, a.y, S.line); };
  assert.ok(gap(.5) < .1 && gap(MAP.length - .5) < .3, 'they begin and end together'); let wide = 0; for (let d = 0; d < MAP.length; d += .25) wide = Math.max(wide, gap(d)); assert.ok(wide > 2, 'and part far in between: ' + wide);
  for (let w = 1; w <= 20; w++) { const l = OMW.lanes(OMW.wavePlan(run.seed, w, 'normal', 'normal'), w), n = k => l.filter(g => !g.boss && g.lane === k).reduce((a, g) => a + g.count, 0); assert.ok(n(1) > 0 && n(0) >= n(1) && n(0) - n(1) <= l.length, 'wave ' + w); assert.equal(OMW.levy(w), 0); }
  run.wave = 7; /* no Broodmother, whose young all take her road */ run.towers = []; run.maxHp = run.hp = 1e6; const sim = new Sim(run); sim.startWave('normal'); const lanes = [0, 0]; let near = 9; const seen = new Set();
  for (let i = 0; i < 30 * 300 && sim.active; i++) { sim.step(1 / 30); for (const e of sim.enemies) if (!seen.has(e.id)) { seen.add(e.id); lanes[e.lane]++; } const l = sim.enemies.filter(e => e.out < 1.5 && !e.boss && !e.def.fly); for (let a = 1; a < l.length; a++) near = Math.min(near, Math.hypot(l[a].x - l[a - 1].x, l[a].y - l[a - 1].y)); }
  assert.ok(!sim.active && Math.abs(lanes[0] - lanes[1]) < 8, lanes.join());
});

test('a wave marches as a column: at most two side by side, a clear step between the ranks, everyone counted', () => {
  for (const map of ['lagoon', 'autumn', 'ruins', 'winter', 'sky']) for (const w of [2, 9, 18]) {
    const run = Run.create('marshal', 7, map); run.wave = w; const sim = new Sim(run); sim.startWave('normal'); const line = sim.queue, want = OMW.lanes(OMW.wavePlan(run.seed, w, 'normal', 'normal'), w).reduce((n, g) => n + g.count, 0);
    assert.equal(line.length, want, 'nobody is lost on the way into the line');
    for (const type of Object.keys(OMW.STEP)) for (const lane of [0, 1]) { const l = line.filter(q => q.type === type && q.lane === lane), pace = ENEMIES[type].speed * OMW.PACE * sim.diff.speed; if (type === 'pavise' || type === 'watcher') continue;
      for (let i = 2; i < l.length; i++) assert.ok((l[i].at - l[i - 2].at) * pace > (OMW.STEP[type] || .6) - 1e-6, map + w + type + ': never a third beside two'); }
  }
  const run = Run.create('marshal', 7, 'lagoon'); run.towers = []; const sim = new Sim(run); sim.startWave('normal'); for (let i = 0; i < 300; i++) sim.step(1 / 30);
  const two = sim.enemies.filter(e => e.row); assert.ok(two.some(e => e.row > 0) && two.some(e => e.row < 0), 'the small ones walk in two files'); for (const e of two) assert.ok(Math.abs(MAP.away(e.x, e.y) - OMW.ROW) < .07, 'a little aside, still on the road');
});

test('wealth wakes them: 600 gold held or 800 earned makes every enemy three times as healthy, once and for good; purses do not count', () => {
  const W = OMW.WEALTH, fresh = () => { const r = Run.create('marshal', 7, 'lagoon'); r.level = 'pro'; r.towers = []; r.hp = r.maxHp = 1e6; return r; }, hp = (r, type) => { const s = new Sim(r); s.startWave('normal'); return s.spawn(type, 0, 0).maxHp; };
  assert.deepEqual([W.held, W.earned, W.hp], [600, 800, 3]);
  const poor = fresh(); poor.gold = 599; for (const type of ['grunt', 'colossus', 'raven']) { const rich = fresh(); rich.gold = 600; assert.ok(Math.abs(hp(rich, type) / hp(poor, type) - 3) < 1e-6, type); assert.ok(rich.rich); } assert.ok(!poor.rich);
  const spent = fresh(); spent.gold = 700; Run.wealth(spent); spent.gold = 0; assert.ok(Run.wealth(spent), 'spending it does not send them back to sleep'); assert.equal(Run.deserialize(Run.serialize(spent)).rich, true);
  const gift = fresh(), g = new Sim(gift); for (let i = 0; i < 4; i++) OMW.ITEMS.coins.use(g); assert.equal(gift.gold, 10150); assert.ok(!Run.wealth(gift), 'a purse is a gift'); g.gold(449, null); assert.ok(!gift.rich); g.gold(1, null); assert.ok(gift.rich, 'own gold beside it counts');
  const slow = fresh(), s = new Sim(slow); s.startWave('normal'); const before = s.spawn('grunt', 0, 0).maxHp; for (let i = 0; i < 16; i++) { s.gold(50, null); s.spend(200); } assert.equal(Run.earned(slow), 800); assert.ok(slow.rich, 'earned, though never held'); assert.equal(s.spawn('grunt', 0, 0).maxHp, before, 'only from the next wave on');
});

test('a beginner plays the relaxed game, a professional the strict one; a battle keeps its level', () => {
  const at = level => { const r = Run.create('marshal', 7, 'lagoon'); if (level) r.level = level; r.wave = 2; r.gold = 1e4; return r; }, ids = MUTATIONS.filter(m => !m.take).slice(0, 9).map(m => m.id);
  for (const [level, hand, price, rich, tiers] of [[undefined, 7, 45, false, 2], ['beginner', 7, 45, false, 2], ['pro', 5, 80, true, 4], ['nonsense', 7, 45, false, 2]]) {
    const r = at(level); assert.equal(Run.wealth(r), rich, level); assert.equal(Run.cardPrice(r, { kind: 'mut', id: MUTATIONS.find(m => m.rarity === 'common').id }), Run.haggle(r, price));
    r.shop = ids.map(id => ({ kind: 'mut', id, price: 1 })); let n = 0; for (let i = 0; i < 9; i++) if (Run.buyCard(r, i)) n++; assert.equal(n, hand);
    const f = FUSIONS[0]; r.towers = [Run.newTower(r, f.a, MAP.sites[0][0], MAP.sites[0][1], 0)]; const t = r.towers[0]; t.b = 1; t.a = tiers - 2; assert.ok(!Run.fusionOptions(r, t)[0].selfOk); t.a++; assert.ok(Run.fusionOptions(r, t)[0].selfOk, level);
    if (level) assert.equal(Run.deserialize(Run.serialize(r)).level, level);
  }
  assert.ok(!new Sim(at('beginner')).woken);
});

test('three roads to one castle: Rosecrown Gardens opens its gates in turn and shares every wave among them', () => {
  const M = OMW.useMap('garden'); assert.equal(M.sides.length, 2); assert.equal(M.ends().length, 1); assert.equal(M.rifts().length, 2);
  for (const lane of [0, 1, 2]) { const a = M.pos(M.start(lane), {}, lane), b = M.pos(M.length, {}, lane); assert.ok(Math.hypot(b.x - 12.3, b.y - 5.3) < .1, 'lane ' + lane + ' ends at the castle'); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 4); }
  for (const lane of [1, 2]) { const at = M.name(lane, 5), p = M.pos(at, {}), g = M.progress(at), q = M.pos(g.d, {}, g.lane); assert.equal(g.lane, lane); assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 1e-6, 'a named spot and its progress are one place'); }
  assert.deepEqual(OMW.shares(1).map(v => v > 0), [true, true, false]); assert.deepEqual(OMW.shares(9).map(v => v > 0), [true, true, true]); for (const w of [1, 7, 20]) assert.ok(Math.abs(OMW.shares(w).reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const run = Run.create('marshal', 3, 'garden'); run.towers = []; run.hp = run.maxHp = 1e6; run.wave = 8; const sim = new Sim(run); sim.startWave('normal'); const plan = OMW.wavePlan(run.seed, 8, 'normal', run.mode).reduce((n, g) => n + g.count, 0); assert.equal(sim.queue.length, plan, 'nobody is lost or doubled'); assert.deepEqual([...new Set(sim.queue.map(q => q.lane))].sort(), [0, 1, 2]);
  for (let i = 0; i < 30 * 140 && sim.active; i++) sim.step(OMW.DT); assert.ok(run.hp < 1e6 && !sim.active, 'all of them arrive');
  const p = M.pos(M.name(2, 8), {}), t = Run.newTower(run, 'barracks', p.x, p.y + .9, 0); run.towers.push(t); assert.ok(sim.postSquad(t, p.x, p.y), 'a flag on the third road'); assert.ok(t.post < -1000); const m = sim.post(t.post, 1, {}); assert.ok(Math.hypot(m.x - p.x, m.y - p.y) < 1.2);
});

test('Frost Mortar: ice bombs wound and chill an area and leave frozen ground that slows and hurts, but not flyers', () => {
  assert.ok(FUSIONS.some(f => f.result === 'frostmortar' && f.a === 'mortar' && f.b === 'frost'));
  const run = Run.create('marshal', 7, 'lagoon'); run.hp = run.maxHp = 1e6; run.towers = [Run.newTower(run, 'frostmortar', MAP.sites[0][0], MAP.sites[0][1], 0)]; const sim = new Sim(run); sim.startWave('normal'); sim.queue.length = 0; sim.qi = 0;
  const t = run.towers[0], s = sim.stats4(t), a = sim.spawn('tank', 6, 0), far = sim.spawn('tank', 20, 0), bird = sim.spawn('raven', 6, 0); Object.assign(bird, { x: a.x, y: a.y }); const hp = [a.hp, far.hp];
  sim.land({ kind: 'mortar', tower: t, s, tx: a.x, ty: a.y, dmg: 40, c: '#fff' }); assert.ok(a.slow >= s.ex.slow && a.chillN === 1 && !(bird.chillN > 0) && !(far.chillN > 0)); assert.equal(sim.fields.length, 1);
  const at = [a.x, a.y]; let struck = 0, last = a.hp; for (let i = 0; i < 100; i++) { Object.assign(a, { x: at[0], y: at[1] }); sim.stepFields(1 / 30); if (a.hp + a.shield < last) { struck++; } last = a.hp + a.shield; } assert.ok(struck >= 4, 'the frozen ground bites: ' + struck); assert.ok(a.hp < hp[0] && far.hp === hp[1]); assert.equal(sim.fields.length, 0, 'and thaws');
  for (let i = 0; i < 2; i++) sim.land({ kind: 'mortar', tower: t, s, tx: a.x, ty: a.y, dmg: 1, c: '#fff' }); assert.ok(a.frozen > 0, 'the third blast freezes');
});

test('the later fusions: lava burns, flasks poison, the blizzard freezes, the lens sets alight, the clock stops time', () => {
  const field = (type, foe = 'tank') => { const run = Run.create('marshal', 7, 'lagoon'); run.hp = run.maxHp = 1e6; const at = MAP.sites.find(s => MAP.away(s[0], s[1]) < 1.6); run.towers = [Run.newTower(run, type, at[0], at[1], 0)]; const sim = new Sim(run); sim.startWave('normal'); sim.queue.length = sim.qi = 0; const t = run.towers[0]; let d = 3, best = 9; for (let q = 2; q < MAP.length; q += .25) { const p = MAP.pos(q, {}), w = Math.hypot(p.x - t.x, p.y - t.y); if (w > .95 && w < best) { best = w; d = q; } } const e = sim.spawn(foe, d, 0); e.hp = e.maxHp = 1e7; return { run, sim, t, e, d }; };
  const go = (f, s) => { for (let i = 0; i < s * 30; i++) f.sim.step(1 / 30); return f; };
  const v = go(field('volcano'), 4); assert.ok(v.e.burnN > 3 && v.sim.fields.concat({ ground: 'fire' }).every(f => f.ground === 'fire')); const p = go(field('plaguemortar'), 4); assert.ok(p.e.poisonN > 4);
  const b = field('blizzard'); let ice = 0; for (let i = 0; i < 240; i++) { b.sim.step(1 / 30); if (b.e.frozen > 0) ice++; } assert.ok(ice > 10, 'frozen in the storm'); assert.ok(b.e.d < b.d + b.e.speed * 8 * .7);
  assert.ok(go(field('sunlens'), 2).e.burnN > 1);
  const c = field('eternity'), run = c.run; let still = 0, was = c.e.d; for (let i = 0; i < 180; i++) { c.sim.step(1 / 30); if (c.e.d === was) still++; was = c.e.d; } assert.ok(still >= 20, 'it stood still ' + still); const n = Run.nearest(run, c.t.x + 1.1, c.t.y), o = Run.newTower(run, 'ballista', n.x, n.y, 0), slow = c.sim.stats4(o).cooldown; run.towers.push(o); c.sim.refresh(); assert.ok(c.sim.stats4(o).cooldown < slow * .85, 'hastened');
  assert.equal(new Set(OMW.FUSIONS.map(f => [f.a, f.b].sort().join())).size, OMW.FUSIONS.length, 'no pair twice'); for (const t of OMW.BASE_TOWERS) assert.ok(OMW.FUSIONS.some(f => f.a === t || f.b === t), t + ' has a fusion');
});

