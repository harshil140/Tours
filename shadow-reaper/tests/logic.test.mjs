import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, validate, TEMPLATES, THEMES } from '../src/gen.js';
import { Nav } from '../src/nav.js';
import { Bus, makeRng } from '../src/core.js';
import { rollCards, UPGRADES, RARITY } from '../src/upgrades.js';

test('templates are all 13x10', () => {
  for (const t of TEMPLATES) {
    assert.equal(t.rows.length, 10, t.id);
    for (const r of t.rows) assert.equal(r.length, 13, `${t.id}: "${r}"`);
  }
});

test('1500 seeds generate valid, completable levels', () => {
  let retries = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const level = generate(seed * 2654435761, { cols: seed % 5 === 0 ? 4 : 3, rows: seed % 3 === 0 ? 2 : 3, theme: [undefined, 'wilds', 'city'][seed % 3] });
    assert.deepEqual(validate(level), []);
    retries += level.attempts - 1;
    const nav = new Nav(level);
    // A* can walk from the start to the exit and to every objective spot
    for (const goal of [level.exit, ...level.rooms.map((r) => r.spot)]) {
      assert.ok(nav.path(level.start.x, level.start.y, goal.x, goal.y, 20000), `seed ${seed}: no path`);
    }
    assert.ok(nav.fits(level.start.x, level.start.y, 9, true));
    for (const s of level.spawns) assert.ok(nav.fits(s.x, s.y, 10, false), `seed ${seed}: enemy in wall`);
    assert.ok(THEMES[level.theme]);
  }
  console.log('regenerated layouts:', retries);
});

test('same seed gives the same level', () => {
  assert.deepEqual(generate(42).tiles, generate(42).tiles);
});

test('fast movement cannot tunnel through walls', () => {
  const level = generate(7);
  const nav = new Nav(level);
  const rng = makeRng(1);
  const e = { x: level.start.x, y: level.start.y, radius: 9 };
  for (let i = 0; i < 5000; i++) {
    nav.move(e, rng.range(-200, 200), rng.range(-200, 200), true);
    assert.ok(nav.fits(e.x, e.y, e.radius, true));
  }
});

test('event bus stops runaway chains', () => {
  const bus = new Bus();
  let n = 0;
  bus.on('a', () => { n++; bus.emit('a'); });
  bus.emit('a');
  assert.equal(n, bus.maxDepth);
});

test('card rolls are three distinct valid cards and respect minimum rarity', () => {
  const rng = makeRng(3);
  const ranks = Object.keys(RARITY);
  for (let i = 0; i < 2000; i++) {
    const cards = rollCards(rng, {}, ['clone'], i % 8, i % 2 ? 2 : 0);
    assert.equal(new Set(cards.map((c) => c.id)).size, 3);
    if (i % 2) for (const c of cards) assert.ok(ranks.indexOf(c.rarity) >= 2);
  }
  assert.equal(new Set(UPGRADES.map((u) => u.id)).size, UPGRADES.length);
});
