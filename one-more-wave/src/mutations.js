'use strict';
/* Mutations (tower specific) and relics (global). Pure data + hooks.
   mod(s, ctx, n)      adjust a tower's stat block (s.add additive, s.mul multiplicative, s.rate, s.range, s.crit, s.ex)
   on: {event(sim, ev, n)}  subscribe to engine events (see sim.js for payloads)
   taken(sim, enemy, info, n) -> damage multiplier applied to a hit
   take(run, n)        one-off effect when chosen
   drop(run)           takes that back when the card is sold
   n is the number of stacks owned. */
(function () {
  const M = [];
  const add = (id, rarity, name, tags, desc, extra) => M.push(Object.assign({ id, rarity, name, tags, desc, max: 1 }, extra));
  const isType = (t, ...types) => t && types.includes(t.type);
  const hasTag = (t, tag) => t && OMW.TOWERS[t.type].tags.includes(tag);
  const slowed = e => e.frozen > 0 || e.chillT > 0;

  /* ----- common ----- */
  add('honed', 'common', 'Honed Bolts', ['physical'], 'Ballista ramp can stack 8 more times.', { tower: 'ballista', max: 3, mod(s, c) { if (isType(c.tower, 'ballista')) s.ex.rampMax += 8 * c.n; } });
  add('kindling', 'common', 'Kindling', ['fire'], 'Fire towers apply +1 burn stack and hold 10 more.', { tower: 'inferno', max: 2, mod(s, c) { if (hasTag(c.tower, 'fire')) { s.ex.burn += c.n; s.ex.burnMax += 10 * c.n; } } });
  add('permashard', 'common', 'Hoarfrost', ['frost'], 'Frost towers freeze after one fewer chill and gain +15% speed.', { tower: 'frost', mod(s, c) { if (hasTag(c.tower, 'frost') && s.ex.freezeNeed) { s.ex.freezeNeed -= 1; s.rate += 0.15; } } });
  add('septic', 'common', 'Septic Fangs', ['poison'], 'Poison towers apply +1 stack and poison lasts 2s longer.', { tower: 'venom', max: 3, mod(s, c) { if (hasTag(c.tower, 'poison')) { s.ex.poison += c.n; s.ex.poisonDur += 2 * c.n; } } });
  add('conductor', 'common', 'Conductive Veins', ['lightning'], 'Lightning chains to 2 more enemies.', { tower: 'tesla', max: 2, mod(s, c) { if (s.ex.chains) s.ex.chains += 2 * c.n; if (s.ex.strikes) s.ex.strikes += c.n; } });
  add('shrapnel', 'common', 'Hot Shrapnel', ['explosive', 'fire'], 'Every explosion sets its victims burning.', { max: 2, on: { onExplosion(sim, ev, n) { if (ev.hit.length) sim.synergy('Hot Shrapnel', ev.x, ev.y); for (const e of ev.hit) sim.applyBurn(e, 2 * n, 2 + sim.wave * 0.5, ev.tower); } } });
  add('gilded_mark', 'common', 'Gilded Targets', ['gold'], 'Marked enemies take +25% damage from everything.', { tower: 'midas', max: 2, taken(sim, e, info, n) { return e.mark > 0 ? 1 + 0.25 * n : 1; } });
  add('static_harvest', 'common', 'Static Harvest', ['energy', 'crit'], 'Critical hits send 1 energy to the nearest Reactor or Overload Engine.', { on: { onCriticalHit(sim, ev, n) { sim.feedNearest(ev.tower, n); } } });
  add('kinship', 'common', 'Elemental Kinship', ['adjacency'], '+5% damage for each different tower type in range.', { max: 2, mod(s, c) { const k = new Set(c.sim.neighbors(c.tower).map(t => t.type)); k.delete(c.tower.type); s.add += 0.05 * c.n * k.size; } });
  add('ambush', 'common', 'Opening Salvo', ['tempo'], 'For the first 10s of each wave, towers attack 50% faster.', { max: 2, mod(s, c) { if (c.sim.active && c.sim.time < 10) s.rate += 0.5 * c.n; } });
  add('salvage', 'common', 'Salvage Crews', ['economy'], 'Every 8th kill pays 2 gold.', { max: 3, on: { onKill(sim, ev, n) { if (sim.stats.kills % 8 === 0) sim.gold(2 * n, ev.tower); } } });
  add('recycling', 'common', 'Recycling', ['economy'], 'Selling refunds 90%. A strong tower nearby inherits its grown power and 25% of its upgrades.', {});
  add('frostbite', 'common', 'Frostbite', ['frost'], 'Chilled or frozen enemies take +20% damage from non-frost sources.', { max: 2, taken(sim, e, info, n) { return slowed(e) && info.type !== 'frost' ? 1 + 0.2 * n : 1; } });
  add('rampart', 'common', 'Old Ramparts', ['health'], '+6 maximum health and heal 6.', { max: 3, take(run) { run.maxHp += 6; run.hp = Math.min(run.maxHp, run.hp + 6); }, drop(run) { run.maxHp = Math.max(1, run.maxHp - 6); run.hp = Math.max(1, Math.min(run.maxHp, run.hp - 6)); } });
  add('lens', 'common', 'Seer\'s Lens', ['crit'], 'All towers gain +8% critical chance.', { max: 3, mod(s, c) { s.crit += 0.08 * c.n; } });

  add('drill', 'common', 'Drill Sergeant', ['physical', 'control'], 'Barracks field one more soldier and deal +20% damage.', { tower: 'barracks', max: 2, mod(s, c) { if (s.ex.guards) { s.ex.guards += c.n; s.add += 0.2 * c.n; } } });
  add('polished', 'common', 'Polished Bronze', ['light'], 'Sunbeams can heat 8 steps higher.', { tower: 'mirror', max: 2, mod(s, c) { if (s.ex.focusMax) s.ex.focusMax += 8 * c.n; } });
  add('jetstream', 'common', 'Jet Stream', ['wind'], 'Gusts push farther and deal +40% damage.', { tower: 'gale', max: 2, mod(s, c) { if (s.ex.push) { s.ex.push += 0.15 * c.n; s.add += 0.4 * c.n; } } });
  add('ossuary', 'common', 'Deep Ossuary', ['death'], 'Shrines need 1 fewer soul.', { tower: 'bone', max: 2, mod(s, c) { if (s.ex.souls) s.ex.souls -= c.n; } });

  /* ----- rare ----- */
  add('anvil', 'rare', 'Hammer and Anvil', ['control', 'physical'], 'Held or frozen enemies take +40% damage from explosions and lightning.', { max: 2, taken(sim, e, info, n) { return (e.holdT > 0 || e.frozen > 0) && (info.type === 'explosion' || info.type === 'lightning') ? 1 + 0.4 * n : 1; } });
  add('contagion', 'rare', 'Contagion', ['poison'], 'Poisoned enemies pass their poison stacks to nearby enemies on death.', { max: 2, on: { onKill(sim, ev, n) {
    const e = ev.enemy; if (e.poisonN <= 0) return;
    const near = sim.enemiesNear(e.x, e.y, 1.4, e).slice(0, 4);
    if (!near.length) return;
    sim.synergy('Contagion', e.x, e.y);
    const share = Math.ceil(e.poisonN * (n > 1 ? 1 : 0.7));
    for (const o of near) { sim.applyPoison(o, share, e.poisonDps, e.poisonSrc, 6, true); sim.fx('arc', { x: e.x, y: e.y, x2: o.x, y2: o.y, c: '#8ee04a' }); }
  } } });
  add('cold_rot', 'rare', 'Cold Rot', ['poison', 'frost'], 'Poison ticks 75% faster on chilled or frozen enemies.', { max: 2 });
  add('brittle', 'rare', 'Brittle Ice', ['frost'], 'Frozen enemies take +75% damage.', { max: 2, taken(sim, e, info, n) { return e.frozen > 0 ? 1 + 0.75 * n : 1; } });
  add('interest', 'rare', 'Compound Interest', ['economy', 'gold'], 'After each wave gain 10% interest on unspent gold (max 60 per copy).', { max: 2, on: { onWaveEnd(sim, ev, n) { const g = Math.min(60 * n, Math.floor(sim.run.gold * 0.1 * n)); if (g > 0) { sim.gold(g, null); sim.synergy('Compound Interest'); } } } });
  add('isolation', 'rare', 'Hermit\'s Oath', ['adjacency'], 'Towers with no other tower close by deal 2x damage and gain range.', { mod(s, c) { if (!c.sim.run.towers.some(o => o.id !== c.tower.id && OMW.linked(o, c.tower))) { s.mul *= 2; s.range += 0.5; } } });
  add('golden_ammo', 'rare', 'Golden Ammunition', ['gold', 'economy'], 'While you hold 60+ gold, attacks spend 1 gold to deal +70% damage.', { on: { onAttack(sim, ev) { if (ev.shot.dmg > 0 && sim.run.gold >= 60) { sim.spend(1); ev.shot.dmg *= 1.7; ev.shot.golden = true; sim.synergy('Golden Ammunition'); } } } });
  add('overkill', 'rare', 'Overkill', ['physical'], 'Excess damage from a killing blow strikes the next enemy.', { max: 2, on: { onKill(sim, ev, n) {
    if (ev.excess < 1 || ev.dot || ev.overflow > 5) return;
    const o = sim.enemiesNear(ev.enemy.x, ev.enemy.y, 2, ev.enemy)[0]; if (!o) return;
    sim.synergy('Overkill', ev.enemy.x, ev.enemy.y); sim.fx('arc', { x: ev.enemy.x, y: ev.enemy.y, x2: o.x, y2: o.y, c: '#ff5a5a' });
    sim.damage(o, ev.excess * (n > 1 ? 1.5 : 1), { tower: ev.tower, type: 'physical', overflow: (ev.overflow || 0) + 1, chain: ev.chain });
  } } });
  add('chain_reactor', 'rare', 'Chain Reactor', ['explosive', 'energy'], 'Each explosion feeds 2 energy to the nearest Reactor, and Reactors deal +50% damage.', { max: 2, mod(s, c) { if (c.tower.type === 'reactor') s.mul *= 1 + 0.5 * c.n; }, on: { onExplosion(sim, ev, n) { if (sim.feedNearest({ x: ev.x, y: ev.y }, 2 * n)) sim.synergy('Chain Reactor', ev.x, ev.y); } } });
  add('wildfire', 'rare', 'Wildfire', ['fire'], 'Burning enemies spread all their burn on death, and burn damage is +40%.', { max: 2, mod(s, c) { if (s.ex.burnDps) s.ex.burnDps *= 1 + 0.4 * c.n; }, on: { onKill(sim, ev) {
    const e = ev.enemy; if (e.burnN <= 0) return;
    const near = sim.enemiesNear(e.x, e.y, 1.4, e).slice(0, 5); if (!near.length) return;
    sim.synergy('Wildfire', e.x, e.y);
    for (const o of near) sim.applyBurn(o, e.burnN, e.burnDps, e.burnSrc, true);
  } } });
  add('glacial_clock', 'rare', 'Glacial Clock', ['frost', 'time'], 'Each freeze shaves 0.25s off the cooldown of every tower in the freezer\'s range.', { max: 2, on: { onFreeze(sim, ev, n) { if (!ev.tower) return; const l = sim.neighbors(ev.tower).concat(ev.tower); let any = 0; for (const t of l) any += sim.reduceCooldown(t, 0.25 * n); if (any) sim.synergy('Glacial Clock', ev.tower.x, ev.tower.y); } } });
  add('resonance', 'rare', 'Siege Choir', ['explosive', 'adjacency', 'support'], 'Every attack by a tower in its range charges a Mortar or Cannon: +5% damage and wider blast per charge, spent on firing.', { tower: 'mortar', max: 2, on: { onTowerActivation(sim, ev, n) {
    for (const t of sim.run.towers) if ((t.type === 'mortar' || t.type === 'goldcannon') && t !== ev.tower && sim.isAdjacent(t, ev.tower)) { const rt = sim.rt(t); rt.charge = Math.min(60, rt.charge + n); }
  } } });
  add('war_chest', 'rare', 'War Chest', ['gold', 'economy'], '+1% damage (multiplicative) per 10 unspent gold, up to 2.5x.', { max: 2, mod(s, c) { s.mul *= 1 + Math.min(1.5 * c.n, c.sim.run.gold / 1000 * c.n); } });
  add('pathogen', 'rare', 'Pathogen Clock', ['poison', 'infect', 'time'], 'Poisoned or infected kills reduce every tower\'s cooldown by 0.05s.', { max: 3, on: { onKill(sim, ev, n) { if (ev.enemy.poisonN <= 0 && ev.enemy.infectT <= 0) return; let any = 0; for (const t of sim.run.towers) any += sim.reduceCooldown(t, 0.05 * n); if (any) sim.synergy('Pathogen Clock', ev.enemy.x, ev.enemy.y); } } });
  add('blood_contract', 'rare', 'Blood Contract', ['blood'], 'Lose 5 maximum health. All towers deal 1.35x damage.', { max: 3, take(run) { run.maxHp = Math.max(1, run.maxHp - 5); run.hp = Math.min(run.hp, run.maxHp); }, drop(run) { run.maxHp += 5; }, mod(s, c) { s.mul *= Math.pow(1.35, c.n); } });

  /* ----- epic ----- */
  add('necrotic_bloom', 'epic', 'Necrotic Bloom', ['poison', 'explosive'], 'Poisoned enemies explode on death, harming and poisoning those nearby.', { max: 2, on: { onKill(sim, ev, n) {
    const e = ev.enemy; if (e.poisonN <= 0) return;
    sim.synergy('Necrotic Bloom', e.x, e.y);
    sim.explode({ x: e.x, y: e.y, radius: 1.15, dmg: (e.baseHp * 0.1 + e.poisonN * e.poisonDps) * n, tower: e.poisonSrc, chain: ev.chain, poison: Math.min(20, Math.ceil(e.poisonN * 0.35)), poisonDps: e.poisonDps, color: '#8ee04a' });
  } } });
  add('shatter', 'epic', 'Shatter', ['frost', 'explosive'], 'Frozen enemies explode when killed, chilling everything caught.', { max: 2, on: { onKill(sim, ev, n) {
    const e = ev.enemy; if (e.frozen <= 0) return;
    sim.synergy('Shatter', e.x, e.y);
    sim.explode({ x: e.x, y: e.y, radius: 1.25, dmg: (e.baseHp * 0.2 + 12) * n, tower: e.freezeSrc, chain: ev.chain, chill: 2, color: '#9fe6ff' });
  } } });
  add('echo', 'epic', 'Echo', ['duplicate'], 'Every 7th attack of each tower happens twice.', { max: 2 });
  add('collapse', 'epic', 'Temporal Collapse', ['time'], 'Every 5th tower activation rewinds all other towers\' cooldowns by 0.25s.', { max: 2, on: { onTowerActivation(sim, ev, n) { if (++sim.counters.collapse % 5) return; let any = 0; for (const t of sim.run.towers) if (t !== ev.tower) any += sim.reduceCooldown(t, 0.25 * n); if (any) sim.synergy('Temporal Collapse', ev.tower.x, ev.tower.y); } } });
  add('crit_evolution', 'epic', 'Critical Evolution', ['crit'], 'Each critical hit gives that tower +2% damage until the wave ends (max +300%).', { max: 2, mod(s, c) { if (c.sim.active) s.add += c.sim.rt(c.tower).evo; }, on: { onCriticalHit(sim, ev, n) { const rt = sim.rt(ev.tower); if (rt.evo < 3 * n) { rt.evo += 0.02 * n; if (Math.round(rt.evo * 50) % 10 === 0) sim.synergy('Critical Evolution', ev.tower.x, ev.tower.y); } } } });
  add('aftershock', 'epic', 'Aftershock', ['explosive'], 'Explosions from towers erupt a second time for 50% damage.', { max: 1, on: { onExplosion(sim, ev) { if (ev.echoed || !ev.fromTower) return; sim.synergy('Aftershock', ev.x, ev.y); sim.explode({ x: ev.x, y: ev.y, radius: ev.radius * 1.15, dmg: ev.dmg * 0.5, tower: ev.tower, chain: ev.chain, echoed: true, fromTower: true, delay: 0.25, color: ev.color }); } } });
  add('toxic_flame', 'epic', 'Caustic Pyre', ['fire', 'poison'], 'Burn applications also poison, and burning enemies take 1.3x poison damage.', { on: { onBurn(sim, ev) { if (ev.spread) return; if (ev.enemy.pyreT > 0) return; ev.enemy.pyreT = 0.5; sim.synergy('Caustic Pyre', ev.enemy.x, ev.enemy.y); sim.applyPoison(ev.enemy, 1, 1.5 + sim.wave * 0.2, ev.tower, 5, true); } }, taken(sim, e, info) { return info.type === 'poison' && e.burnN > 0 ? 1.3 : 1; } });
  add('superconductor', 'epic', 'Superconductor', ['lightning', 'frost'], 'Lightning always crits chilled or frozen enemies.', {});
  add('portfolio', 'epic', 'Investment Portfolio', ['economy', 'gold'], 'Permanently +1% damage for every 30 gold earned from now on.', { mod(s, c) { s.mul *= 1 + (c.sim.run.invested || 0) / 3000; }, on: { onGoldEarned(sim, ev) { sim.run.invested = Math.min(1e7, (sim.run.invested || 0) + ev.amount); } } });
  add('overcharge_reset', 'epic', 'Zero-Point Loop', ['energy', 'time'], 'Reactor discharges instantly rewind every tower in range by 1s.', { on: { onEnergyGenerated(sim, ev) { if (!ev.discharge) return; let any = 0; for (const t of sim.neighbors(ev.tower)) any += sim.reduceCooldown(t, 1); if (any) sim.synergy('Zero-Point Loop', ev.tower.x, ev.tower.y); } } });

  add('sunflare', 'epic', 'Sunflare', ['light', 'fire'], 'Enemies killed by sunbeams burst into flame, burning and damaging those nearby.', { tower: 'mirror', on: { onKill(sim, ev) { if (ev.type !== 'light') return; const e = ev.enemy; sim.synergy('Sunflare', e.x, e.y); sim.explode({ x: e.x, y: e.y, radius: 1.1, dmg: e.baseHp * 0.15, tower: ev.tower, chain: ev.chain, burn: 3, burnDps: 2 + sim.wave * 0.4, color: '#ffe27a' }); } } });

  /* ----- legendary ----- */
  add('philosopher', 'legendary', 'Philosopher\'s Stone', ['status'], 'Burn and poison applications have a 25% chance to also inflict the other one and a chill.', { on: {
    onBurn(sim, ev) { if (!ev.spread && sim.rng.chance(0.25)) { sim.synergy('Philosopher\'s Stone', ev.enemy.x, ev.enemy.y); sim.applyPoison(ev.enemy, 3, 2 + sim.wave * 0.3, ev.tower, 6, true); sim.applyChill(ev.enemy, 0.3, ev.tower, 5, 1); } },
    onPoison(sim, ev) { if (!ev.spread && sim.rng.chance(0.25)) { sim.synergy('Philosopher\'s Stone', ev.enemy.x, ev.enemy.y); sim.applyBurn(ev.enemy, 3, 3 + sim.wave * 0.4, ev.tower, true); sim.applyChill(ev.enemy, 0.3, ev.tower, 5, 1); } } } });
  add('ley_lines', 'legendary', 'Ley Lines', ['adjacency', 'support'], 'For auras, energy and charges, every tower counts as in range of every other.', {});
  add('critical_mass', 'legendary', 'Critical Mass', ['crit'], '+20% critical chance, criticals deal +150%.', { mod(s) { s.crit += 0.2; s.critMul += 1.5; } });
  add('doomsday', 'legendary', 'Doomsday Clock', ['explosive'], 'Every explosion in a wave makes later ones 5% stronger (up to 2.5x).', {});
  add('hydra', 'legendary', 'Hydra Protocol', ['duplicate'], 'Every 3rd attack of each tower happens twice.', {});
  add('apex', 'legendary', 'Crown of the Apex', ['single'], 'Your most expensive tower deals 3x damage and attacks 30% faster.', { mod(s, c) { if (c.sim.apex() === c.tower) { s.mul *= 3; s.rate += 0.3; } } });
  add('midas_touch', 'legendary', 'Touch of Midas', ['gold', 'explosive'], '2% of kills turn into a gold bomb: an explosion and 8 gold.', { on: { onKill(sim, ev) { if (!sim.rng.chance(0.02)) return; const e = ev.enemy; sim.synergy('Touch of Midas', e.x, e.y); sim.gold(8, ev.tower); sim.explode({ x: e.x, y: e.y, radius: 1.3, dmg: e.baseHp * 0.6, tower: ev.tower, chain: ev.chain, color: '#ffd24a' }); } } });

  OMW.MUTATIONS = M;
  OMW.MUT = Object.fromEntries(M.map(m => [m.id, m]));
  OMW.RARITY = {
    common: { name: 'Common', color: '#b9c2d0' }, rare: { name: 'Rare', color: '#4aa8ff' },
    epic: { name: 'Epic', color: '#c46bff' }, legendary: { name: 'Legendary', color: '#ffb02e' }
  };
})();
