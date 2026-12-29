'use strict';
/* Plays the missions like a sensible beginner, to see whether they can be won and how long they take: node tools/bot.js */
const VR = require('../test/load')();
const PLAN = { loaves: ['well', 'farm', 'mill', 'bakery', 'woodcutter', 'farm', 'well'], wool: ['well', 'pen', 'weaver', 'woodcutter', 'farm', 'mill', 'bakery', 'pen', 'well', 'weaver'], banquet: ['well', 'farm', 'mill', 'bakery', 'woodcutter', 'quarry', 'pen', 'weaver', 'well', 'farm', 'pen', 'bakery', 'weaver'],
  crafts: ['well', 'farm', 'woodcutter', 'mill', 'bakery', 'flax', 'loom', 'claypit', 'potter', 'carpenter', 'woodcutter', 'claypit'],
  harbour: ['well', 'fishery', 'farm', 'mill', 'bakery', 'woodcutter', 'fishery', 'well', 'fishery'], vines: ['well', 'vineyard', 'woodcutter', 'winery', 'farm', 'mill', 'bakery', 'piggery', 'smoke', 'farm', 'well', 'vineyard'], feast: ['well', 'farm', 'woodcutter', 'mill', 'bakery', 'fishery', 'piggery', 'smoke', 'quarry', 'farm', 'vineyard', 'winery', 'well', 'fishery', 'vineyard'] };
const NEAR = { well: [9, 11], farm: [7.5, 4], mill: [9, 6.5], bakery: [9.5, 10.6], pen: [17.5, 11.2], weaver: [17.4, 6], woodcutter: [12, 2.4], quarry: [20, 10.8], fishery: [5, 6], piggery: [17.5, 11.2], smoke: [17.4, 6], vineyard: [19.5, 5], winery: [16.2, 11.2], flax: [6, 11.4], loom: [10, 11.4], claypit: [18, 5.5], potter: [17.6, 11], carpenter: [15.5, 2.8] };
module.exports = function play(id, { delay = 6, limit = 3000 } = {}) {
  const t = new VR.Town(id), plan = PLAN[id].slice(); let think = 2, log = {};
  while (!t.done && t.t < limit) {
    t.step(1 / 20); t.events.length = 0; if ((think -= 1 / 20) > 0) continue; think = delay;
    const cost = t.cost(t.level + 1) || {}, lv = t.goal('level');
    if (t.event) t.answer(true);
    if (lv && t.level < lv.level && t.grow()) { log['level' + (t.level + 1)] = Math.round(t.t); continue; }
    for (const g of ['wine', 'furniture', 'pottery', 'sausage', 'cloth', 'bread', 'fish', 'wood', 'stone', 'flour', 'wheat', 'wool', 'pork', 'grapes']) { const need = (lv && t.level < lv.level ? cost[g] || 0 : 0) + (t.goal('caesar') ? (t.goal('caesar').caesar[g] || 0) - (t.given[g] || 0) : 0) + (g === 'wood' ? 60 : 0) + (g === 'flour' || g === 'wheat' || g === 'wool' || g === 'pork' || g === 'grapes' || g === 'flax' || g === 'clay' ? 99 : 0); t.sell[g] = t.store[g] > need + 4; }
    if (t.level >= (lv ? lv.level : 0)) t.give();
    const sites = t.buildings.length; if (t.buildings.filter(b => !(b.left > 0 && !b.up)).length > t.people.worker || t.people.worker < Math.min(sites, t.room - t.people.builder - 1)) { if (t.train('worker')) continue; }
    if (!t.people.trader && t.store.gold > 200 && t.goal('earned')) { t.train('trader'); continue; }
    if (plan.length && t.buildings.length < t.room - t.people.builder - t.people.trader) { const k = plan[0]; if (t.can(VR.BUILDINGS[k].cost)) { const s = t.spot(k, ...NEAR[k]); if (s && t.build(k, ...s)) { plan.shift(); continue; } } }
    else if (!plan.length || t.buildings.length >= t.room - t.people.builder - t.people.trader) { const b = t.buildings.filter(b => b.lv < 2 && !(b.left > 0)).sort((a, b) => 'winery potter carpenter loom smoke bakery weaver fishery piggery vineyard flax claypit pen farm mill well quarry woodcutter'.indexOf(a.type) - 'winery potter carpenter loom smoke bakery weaver fishery piggery vineyard flax claypit pen farm mill well quarry woodcutter'.indexOf(b.type))[0]; if (b && t.store.wood > (cost.wood || 0) + 20) t.upgrade(b); }
  }
  return { id, won: t.done, time: Math.round(t.t), stars: t.done ? t.stars : 0, made: t.made, gold: Math.round(t.store.gold), earned: t.earned, level: t.level, given: t.given, log, buildings: t.buildings.map(b => b.type + b.lv).join(' '), town: t };
};
if (require.main === module) for (const m of VR.MISSIONS) for (const delay of [3, 8]) { const { town, ...r } = module.exports(m.id, { delay }); console.log(delay, JSON.stringify(r)); }
