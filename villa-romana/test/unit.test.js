'use strict';
const test = require('node:test'), assert = require('node:assert'), VR = require('./load')(), play = require('../tools/bot'), { Town, BUILDINGS } = VR;
const run = (t, s) => { for (let i = 0; i < s * 20; i++) { t.step(1 / 20); t.events.length = 0; } };
const put = (t, type, x, y) => { const p = t.spot(type, x, y), b = t.build(type, ...p); assert.ok(b, type); return b; };
test('every mission can be won by a simple player, with at least two stars', () => { for (const m of VR.MISSIONS) { const r = play(m.id, { delay: 5 }); assert.ok(r.won, m.id); assert.ok(r.stars >= 2, m.id + ' ' + r.time); } });
test('the bread chain: water, wheat, flour, bread, from hand to hand', () => { const t = new Town('loaves'); t.store.gold = 2000; t.store.wood = 500; put(t, 'well', 9, 11); put(t, 'farm', 7, 4); put(t, 'mill', 9, 6); put(t, 'bakery', 9, 11); run(t, 150); assert.ok(t.made.water > 5 && t.made.wheat > 5 && t.made.flour > 5 && t.made.bread >= 6, JSON.stringify(t.made)); });
test('short ways make more: the same workshops close together bake more than far apart', () => {
  const at = (...p) => { const t = new Town('loaves'); t.store.gold = 5000; t.store.wood = 900; ['well', 'farm', 'mill', 'bakery'].forEach((k, i) => put(t, k, ...p[i])); run(t, 260); return t.made.bread || 0; };
  const near = at([8, 11], [5, 11], [9.5, 6], [10.5, 11]), far = at([1, 13], [24, 4], [1.5, 4], [18, 11.5]); assert.ok(near > far * 1.15, near + ' ' + far);
});
test('nothing is lost or made of nothing: goods made are in the store, in a workshop, on somebody’s back, or used up', () => {
  const t = new Town('loaves'); t.store.gold = 5000; t.store.wood = 900; put(t, 'well', 9, 11); put(t, 'farm', 7, 4); put(t, 'mill', 9, 6); put(t, 'bakery', 9, 11); run(t, 200);
  const held = g => t.store[g] + t.buildings.reduce((n, b) => n + (b.in[g] || 0) + (b.out[g] || 0) + (b.w && b.w.load && b.w.load.g === g ? b.w.load.n : 0), 0), used = { wheat: t.made.flour, flour: t.made.bread / 2 }, busy = { wheat: 'mill', flour: 'bakery' };
  for (const g of ['wheat', 'flour']) { const now = t.buildings.find(b => b.type === busy[g]), open = now.w.do === 'work' ? BUILDINGS[busy[g]].needs[g] : 0; assert.equal(held(g) + used[g] + open, t.made[g], g); }
  assert.equal(held('bread'), t.made.bread);
});
test('where one may build: not on the road, the village, the rocks or another house; cutters by the forest, masons by the rocks', () => {
  const t = new Town('banquet'); assert.equal(t.blocked('well', 6, 8.9), 'road'); assert.equal(t.blocked('well', 13, 6), 'village'); assert.equal(t.blocked('well', 22.6, 12.4), 'rocks'); assert.equal(t.blocked('woodcutter', 6, 11.5), 'forest'); assert.equal(t.blocked('quarry', 5, 5), 'farrocks');
  const b = put(t, 'well', 5, 5); run(t, 1); assert.equal(t.blocked('mill', b.x, b.y), 'building'); assert.equal(t.blocked('well', b.x, b.y, b.id), ''); for (const k in BUILDINGS) if (BUILDINGS[k].near !== 'shore') assert.ok(t.spot(k, 12, 7), k); assert.equal(t.blocked('fishery', 5, 5), 'shore');
});
test('traders bring gold, people need room, half the price comes back', () => {
  const t = new Town('wool'); t.store.bread = 20; t.sell.bread = true; const g = t.store.gold; run(t, 60); assert.ok(t.earned >= 80 && t.store.gold >= g + 80); t.store.gold = 9999; while (t.train('worker')); assert.equal(t.head, t.room); const b = put(t, 'well', 6, 5), w = t.store.gold; t.remove(b); assert.equal(t.store.gold, w + 30);
});
test('a town can be put away and taken out again, and goes on just the same', () => {
  const a = new Town('banquet'); put(a, 'well', 9, 11); put(a, 'farm', 7, 4); put(a, 'woodcutter', 12, 2.4); run(a, 47); const b = Town.load(a.save()); run(a, 60); run(b, 60); assert.equal(a.save(), b.save()); assert.equal(Town.load('{"id":"x"}'), null);
});
test('the guest at the gate: help costs bread and pays later, no is always free', () => { const t = new Town('wool'); t.store.bread = 30; t.t = 149.9; run(t, 1); assert.ok(t.event); const g = t.store.gold; assert.ok(t.answer(true)); assert.equal(t.store.bread, 22); run(t, 46); assert.ok(t.store.gold >= g + 180); assert.equal(t.event, null); });
test('by the sea: nothing stands in the water, boats need the shore, and the fish comes in', () => { const t = new Town('harbour'); assert.equal(t.blocked('well', 1.5, 6), 'water'); assert.equal(t.blocked('fishery', 12, 11.5), 'shore'); put(t, 'fishery', 5, 6); run(t, 90); assert.ok(t.made.fish >= 8, JSON.stringify(t.made)); });
test('ham is smoked into sausages and grapes are pressed into wine', () => { const t = new Town('vines'); t.store.gold = 9000; t.store.wood = 900; while (t.head < t.room - 1) t.train('worker'); put(t, 'well', 9, 11); put(t, 'farm', 7, 4); put(t, 'piggery', 17, 11); put(t, 'smoke', 17, 6); put(t, 'vineyard', 19, 5); put(t, 'winery', 15, 11); run(t, 300); assert.ok(t.made.sausage >= 2 && t.made.wine >= 2, JSON.stringify(t.made)); });
test('a town saved before the new goods existed opens with none of them', () => { const s = JSON.parse(new Town('loaves').save()), k = s.t && s.t.store ? s.t.store : s.store; delete k.wine; const t = Town.load(JSON.stringify(s)); assert.equal(t.store.wine, 0); });
