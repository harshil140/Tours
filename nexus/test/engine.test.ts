import assert from 'node:assert/strict';
import { Battle } from '../src/engine/combat';
import * as R from '../src/engine/run';
import { analyzeWires } from '../src/engine/wiring';
import { ITEMS, ITEM, itemText } from '../src/data/items';
import { ENEMIES, ENEMY } from '../src/data/enemies';
import { HEROES } from '../src/data/heroes';
import { RELICS } from '../src/data/relics';
import { ICON_NAMES } from '../src/ui/icons';
import { Rng } from '../src/engine/rng';
import type { BattleSetup, Placed, Wire } from '../src/engine/types';

let passed = 0;
function test(name: string, fn: () => void) {
  try { fn(); passed++; } catch (e) { console.log('FAIL', name); throw e; }
}

const dummy = { ...ENEMY.goblin, hpMul: 1000, atkMul: 0 };
function board(ids: string[], wires: [number, number][] = [], extra: Partial<BattleSetup> = {}, lvl = 1): BattleSetup {
  const r = R.newRun('chrono', 1);
  r.items = []; r.rows = 8; r.nextUid = 1;
  for (const id of ids) assert.ok(R.addItem(r, id, lvl), `no room for ${id}`);
  return {
    seed: 7, items: r.items, wires: wires.map(([a, b]) => ({ from: a + 1, to: b + 1 })), maxHp: 500, gold: 20,
    mods: { ...R.BASE_MODS }, enemy: dummy, fight: 6, elite: false, ...extra,
  };
}

test('content minimums', () => {
  assert.ok(ITEMS.length >= 40);
  assert.ok(ENEMIES.filter((e) => !e.boss).length >= 12);
  assert.equal(ENEMIES.filter((e) => e.boss).length, 3);
  assert.equal(HEROES.length, 4);
});

test('every item has an icon, unique id and level text', () => {
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
  for (const i of ITEMS) {
    assert.ok(ICON_NAMES.includes(i.icon), `icon ${i.icon}`);
    for (const l of [1, 2, 3]) assert.ok(!/[{}|]/.test(itemText(i, l)), i.id);
  }
  for (const r of RELICS) assert.ok(ICON_NAMES.includes(r.icon), r.id);
});

test('same seed, same battle', () => {
  const s = board(['rapid_blade', 'blood_crystal', 'time_engine', 'needle_swarm'], [[0, 1], [1, 2], [2, 0]]);
  const a = new Battle(s).run(), b = new Battle(s).run();
  assert.equal(a.totals.damage, b.totals.damage);
  assert.deepEqual(a.log, b.log);
});

test('the signature feedback loop beats the same items unwired', () => {
  const ids = ['rapid_blade', 'blood_crystal', 'time_engine'];
  const plain = new Battle(board(ids)).run();
  const loop = new Battle(board(ids, [[0, 1], [1, 2], [2, 0]])).run();
  assert.ok(loop.totals.damage > plain.totals.damage * 1.8, `${loop.totals.damage} vs ${plain.totals.damage}`);
  assert.ok(loop.totals.activations > plain.totals.activations);
  assert.ok([...loop.links.values()].some((l) => l.charge > 0));
});

test('every ability of every item fires in play', () => {
  const rng = new Rng(3);
  const seen = new Set<string>();
  const need = () => ITEMS.flatMap((i) => i.abilities.map((_, k) => `${i.id}:${k}`)).filter((k) => !seen.has(k));
  const sources = ['rapid_blade', 'needle_swarm', 'venom_dagger', 'mending_salve', 'guardian_shield', 'necro_staff', 'storm_rod', 'frost_bow', 'flame_brand', 'lucky_coin', 'sacrifice_altar', 'berserker_axe', 'blood_crystal', 'soul_harvester', 'reaper_scythe'];
  for (let n = 0; n < 3000 && need().length; n++) {
    const missing = need();
    const want = missing[n % missing.length].split(':')[0];
    const ids = [want, ...rng.shuffle([...sources]).slice(0, 7)];
    const wires: [number, number][] = [];
    for (let k = 1; k < ids.length; k++) wires.push([k, 0]);
    wires.push([0, 1]);
    const s = board(ids, wires, { enemy: { ...ENEMY.goblin, hpMul: 6, atkMul: 0.8 }, fight: 7, maxHp: 400, seed: n }, 3);
    // Also route one source through a crystal so buff growth can be observed.
    if (n % 2) s.wires = [...s.wires, { from: 2, to: 3 }, { from: 3, to: 1 }];
    const b = new Battle(s, true).run();
    b.used.forEach((u) => seen.add(u));
  }
  assert.deepEqual(need(), []);
});

test('random dense boards terminate and stay finite', () => {
  const rng = new Rng(11);
  let worst = 0;
  for (let n = 0; n < 150; n++) {
    const ids = Array.from({ length: 12 }, () => rng.pick(ITEMS).id);
    const wires: Wire[] = [];
    for (let k = 0; k < 24; k++) wires.push({ from: 1 + rng.int(12), to: 1 + rng.int(12) });
    const s = board(ids, [], { seed: n, mods: { ...R.BASE_MODS, echoFirst: 1, hops: 2, minInterval: -0.15, reraise: 35 } }, 3);
    s.wires = wires.filter((w) => w.from !== w.to);
    s.enemy = rng.pick(ENEMIES);
    const t0 = performance.now();
    const b = new Battle(s, true).run();
    worst = Math.max(worst, performance.now() - t0);
    assert.ok(b.done && b.t <= 75.1);
    for (const v of [b.totals.damage, b.player.hp, b.enemy.hp, b.player.shield]) assert.ok(Number.isFinite(v), `non-finite ${ids}`);
  }
  console.log(`  worst dense battle: ${worst.toFixed(0)}ms for the whole fight`);
  assert.ok(worst < 1500);
});

test('wires: limits, toggling and explanations', () => {
  const r = R.newRun('chrono', 5);
  assert.equal(R.connect(r, 1, 2), null);
  assert.equal(R.connect(r, 1, 3), null); // one output: replaces
  assert.equal(r.wires.length, 1);
  assert.equal(R.connect(r, 1, 3), null); // toggles off
  assert.equal(r.wires.length, 0);
  r.maxWires = 1;
  R.connect(r, 1, 2);
  assert.match(R.connect(r, 3, 2)!, /in use/);
  const info = analyzeWires(r.items, r.wires);
  assert.ok(info.get('1>2')!.active);
});

test('buy, merge, forge, sell', () => {
  const r = R.newRun('chrono', 2);
  r.gold = 100;
  r.shop = [{ id: 'rapid_blade', lvl: 1 }, { id: 'mirror', lvl: 1 }];
  assert.ok(!R.buy(r, 0, true).error);
  assert.equal(r.items.length, 3);
  assert.equal(r.items[0].lvl, 2);
  assert.equal(r.gold, 96);
  assert.match(R.buy(r, 0, false).error!, /Sold/);
  assert.equal(R.forge(r, 1), null);
  assert.equal(r.items[0].lvl, 3);
  assert.ok(R.forge(r, 1));
  const before = r.gold;
  R.sell(r, 1);
  assert.ok(r.gold > before);
  r.gold = 0;
  assert.match(R.buy(r, 1, false).error!, /gold/);
});

test('inventory: swap, bounds, storage drops wires', () => {
  const r = R.newRun('chrono', 2);
  R.connect(r, 1, 2);
  assert.ok(R.moveItem(r, 1, 1, 0)); // swap blade and crystal
  assert.deepEqual([r.items[0].x, r.items[1].x], [1, 0]);
  assert.ok(R.toStorage(r, 1));
  assert.equal(r.wires.length, 0);
  const p = R.addItem(r, 'world_tree')!;
  assert.ok(R.moveItem(r, p.uid, 99, 99));
  assert.deepEqual([p.x, p.y], [3, 1]);
});

test('run flow: loss costs a life, boss win grants wire and row, save round-trip', () => {
  const r = R.newRun('jugg', 9);
  const b = new Battle(R.setupBattle(r), true).run();
  b.win = false;
  R.finishBattle(r, b);
  assert.equal(r.hearts, 2);
  assert.equal(r.phase, 'shop');
  r.fight = 4; R.pickEnemy(r); assert.equal(r.enemyId, 'tyrant');
  b.win = true;
  R.finishBattle(r, b);
  assert.equal(r.phase, 'reward');
  assert.equal(r.rows, 4);
  assert.equal(r.maxWires, 4);
  assert.equal(new Set(r.rewards).size, 3);
  R.takeReward(r, r.rewards[0]);
  assert.equal(r.phase, 'shop');
  assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
  r.fight = 12; b.win = true; R.finishBattle(r, b); assert.equal(r.phase, 'victory');
});

test('a held shop keeps unsold offers', () => {
  const r = R.newRun('alch', 4);
  r.locked = true;
  const held = r.shop.map((o) => o.id);
  const b = new Battle(R.setupBattle(r), true).run(); b.win = true;
  R.finishBattle(r, b);
  R.takeReward(r, r.rewards[0]);
  assert.deepEqual(r.shop.map((o) => o.id), held);
});

test('freeze cannot lock the enemy forever', () => {
  const s = board(['needle_swarm', 'needle_swarm', 'needle_swarm', 'frost_crystal', 'frost_crystal', 'frost_bow'], [], { enemy: { ...ENEMY.goblin, hpMul: 1000 } }, 3);
  const b = new Battle(s, true);
  let frozen = 0, n = 0;
  while (!b.done) { b.step(); n++; if (b.enemy.freezeT > 0) frozen++; }
  assert.ok(frozen / n < 0.75, `frozen ${((frozen / n) * 100).toFixed(0)}%`);
});

test('text mentions match item data for wire items', () => {
  for (const d of ITEMS) if (d.abilities.some((a) => a.on.startsWith('link:') && !d.relay && !d.outputs && d.id !== 'lucky_coin')) assert.match(d.text, /WIRE|Stores|Signals/, d.id);
  assert.ok(ITEM.time_engine);
});

console.log(`${passed} engine tests passed`);
