'use strict';
/* Commanders, enemies, bosses, difficulties and wave composition. */
(function () {
  /* ids are those of the first, human commanders, so that saved games go on: alchemist = the Dragon, engineer = the Storm Golem, merchant = the Golden Griffin, marshal = the Titan, sunpriest = the Phoenix, tempest = the Sky Stag, necromancer = the Moon Moth */
  OMW.COMMANDERS = {
    alchemist: {
      name: 'The Dragon', title: 'Last of the Emerald Flight', color: '#6fd98a', starter: 'venom',
      passive: 'Catalyst: burn and poison deal +20% damage. Enemies under two or more ailments take +20% damage.',
      style: 'Spread ailments and let them multiply.', tags: ['poison', 'fire', 'frost', 'status'],
      mod(s) { if (s.ex.burnDps) s.ex.burnDps *= 1.2; if (s.ex.poisonDps) s.ex.poisonDps *= 1.2; },
      taken(sim, e) { return (e.burnN > 0) + (e.poisonN > 0) + (e.chillT > 0 || e.frozen > 0) >= 2 ? 1.2 : 1; }
    },
    engineer: {
      name: 'The Storm Golem', title: 'Heart of the Thunder Mountain', color: '#4ac8ff', starter: 'tesla',
      passive: 'Grid: each tower in range grants +4% attack speed (max 40%). Reactors and Engines gain +50% energy.',
      style: 'Pack towers together into one machine.', tags: ['energy', 'lightning', 'time', 'adjacency', 'crit'],
      energy: 1.5,
      mod(s, c) { s.rate += Math.min(0.4, 0.04 * c.sim.neighbors(c.tower).length); }
    },
    merchant: {
      name: 'The Golden Griffin', title: 'Keeper of the Sun Hoard', color: '#ffd24a', starter: 'midas',
      passive: 'Ledger: +1% damage per 25 unspent gold (max +60%). Wave bounties pay 20% more.',
      style: 'Hoard, invest, and weaponise your wealth.', tags: ['gold', 'economy'],
      bonus: 1.2,
      mod(s, c) { s.add += Math.min(0.6, c.sim.run.gold / 2500); }
    },
    marshal: {
      name: 'The Titan', title: 'Engine of the Last Watch', color: '#7fd6e6', starter: 'barracks',
      passive: 'Discipline: physical hits deal +20% damage. Held enemies take +25% damage from everything, and bosses +25%.',
      style: 'Stop them on the road and finish them there.', tags: ['physical', 'control'],
      taken(sim, e, info) { return (info.type === 'physical' ? 1.2 : 1) * (e.holdT > 0 ? 1.25 : 1) * (e.boss ? 1.25 : 1); }
    },
    sunpriest: {
      name: 'The Phoenix', title: 'Ember of the First Dawn', color: '#ffb256', starter: 'mirror',
      passive: 'Radiance: all towers gain +0.4 range. Sun Mirrors and Prisms cast one extra beam that heats up 20% faster.',
      style: 'Reach far and burn one thing at a time.', tags: ['light', 'fire'],
      far: 0.4,
      mod(s) { s.range += 0.4; if (s.ex.focus) { s.ex.focus *= 1.2; s.ex.rays += 1; } }
    },
    tempest: {
      name: 'The Sky Stag', title: 'Voice of the High Winds', color: '#8fe8d8', starter: 'gale',
      passive: 'Slipstream: wind slows 30% more. Enemies slowed by wind take +40% damage.',
      style: 'Never let them arrive.', tags: ['wind', 'control'],
      mod(s) { if (s.ex.gust) s.ex.gust = Math.min(0.75, s.ex.gust * 1.3); },
      taken(sim, e) { return e.gustT > 0 ? 1.4 : 1; }
    },
    necromancer: {
      name: 'The Moon Moth', title: 'Lantern of the Long Night', color: '#b8a8ff', starter: 'bone',
      passive: 'Dominion: shrines need 1 fewer soul and spirits hit 20% harder. All towers gain +1% damage per 40 kills (max +50%).',
      style: 'Every fallen foe makes you stronger.', tags: ['death', 'explosive'],
      mod(s, c) { if (s.ex.souls) { s.ex.souls -= 1; s.ex.skull *= 1.2; } s.add += Math.min(0.5, (c.sim.run.totals.kills + c.sim.stats.kills) / 4000); }
    }
  };

  const E = (name, hp, speed, bounty, extra) => Object.assign({ name, hp, speed, bounty, armor: 0, leak: 1, size: 0.26 }, extra);
  OMW.ENEMIES = {
    grunt: E('Puffcap', 36, 1.0, 4, { color: '#3fa39a', note: 'A round mushroom that shuffles along on its roots' }),
    runner: E('Ember Ball', 24, 1.9, 4, { color: '#ff7a2a', size: 0.22, note: 'Hot rock that rolls very fast' }),
    tank: E('Bulwark', 130, 0.65, 10, { color: '#7c8798', armor: 4, leak: 2, size: 0.34, note: 'Armoured: reduces each hit' }),
    swarm: E('Mite', 11, 1.3, 1.4, { color: '#9a5f8f', size: 0.16, note: 'Comes in hordes' }),
    regen: E('Troll', 80, 0.9, 7, { color: '#4f9a62', regen: 0.045, size: 0.3, note: 'Regenerates (poison halves it)' }),
    shield: E('Warden', 48, 0.95, 7, { color: '#5b79c9', shield: 1.0, size: 0.28, note: 'Shielded (lightning deals 2x to shields)' }),
    splitter: E('Mitosis', 85, 0.85, 6, { color: '#c05050', split: 2, size: 0.32, note: 'Splits in two on death' }),
    shard: E('Splitling', 30, 1.15, 2, { color: '#d87070', size: 0.19, note: 'Fragment' }),
    support: E('Hierophant', 95, 0.8, 10, { color: '#e8d27a', aura: 1.6, size: 0.3, leak: 2, note: 'Nearby allies take 25% less damage and move faster' }),
    /* fly: straight from the rift to the citadel, over every bend. bolt: seconds of a wild dash after its first wound. wall: seconds its shield stands under fire, for itself and all within `cover` */
    raven: E('Storm Raven', 28, 0.8, 5, { color: '#5a6a8c', fly: true, size: 0.26, note: 'Flies straight to the citadel. Mortars and soldiers cannot reach it' }),
    hound: E('Crystal Urchin', 46, 1.25, 6, { color: '#4a68e0', bolt: 3, size: 0.25, note: 'Rolls off at speed when wounded, right past your first towers. Chill slows it' }),
    pavise: E('Pavise Bearer', 100, 0.92, 11, { color: '#d8a84a', armor: 2, leak: 2, wall: 8, cover: 1.5, size: 0.34, note: 'Its shield stops most damage to all beside it, then breaks. Explosions crack it sooner' }),
    /* drift: floats over the road. free: nobody on foot can stop it. lend: tiles around it in which everyone wears a shield, as long as it lives */
    jelly: E('Lantern Jelly', 46, 0.85, 6, { color: '#ff9d3a', drift: true, free: true, size: 0.27, note: 'Drifts over the road. Soldiers and your commander cannot stop it' }),
    watcher: E('Watcher', 95, 0.85, 11, { color: '#8f6be0', drift: true, lend: 1.7, leak: 2, size: 0.3, note: 'Gives everyone around it a shield that grows back. Defeat it and all of them vanish' }),
    colossus: E('Iron Colossus', 1080, 0.5, 90, { boss: 'colossus', color: '#9aa4b8', armor: 5, leak: 7, size: 0.55, note: 'Heavy plating that explosions crack. Wounded, it calls guards and charges.' }),
    brood: E('The Broodmother', 1600, 0.48, 120, { boss: 'brood', color: '#a4447e', leak: 7, size: 0.6, note: 'Births Mites without end, faster once wounded. Area damage matters.' }),
    shade: E('Hollow Shade', 1000, 0.52, 150, { boss: 'shade', color: '#6b5bd6', shield: 0.4, leak: 10, size: 0.52, note: 'Stops to gather power, then sheds ailments, mends its shield and surges. Freeze it in that moment and the spell breaks.' }),
    devourer: E('Aeon Devourer', 2100, 0.42, 300, { boss: 'devourer', color: '#d8364f', armor: 4, leak: 20, size: 0.68, note: 'Adapts: resists your most used damage type by 40%. Stuns towers.' })
  };

  OMW.DIFFICULTIES = {
    normal: { name: 'Normal', color: '#b9c2d0', hp: 1, speed: 1, count: 1, gold: 1, shield: 0, rarity: 0, text: 'Standard enemies. Standard gold.' },
    reinforced: { name: 'Reinforced', color: '#4aa8ff', late: 1.0, hp: 1.35, speed: 1.05, count: 1, gold: 1.35, shield: 0, rarity: 1, text: '+35% gold, better cards in the shop. Toughens every wave.' },
    elite: { name: 'Elite', color: '#c46bff', late: 1.13, hp: 2.2, speed: 1.1, count: 1.2, gold: 1.45, shield: 0, rarity: 2, text: '+45% gold, one shop card Epic or better. Toughens every wave.' },
    nightmare: { name: 'Nightmare', color: '#ff4a5a', late: 1.22, hp: 2.6, speed: 1.18, count: 1.3, gold: 1.8, shield: 0.25, rarity: 3, text: '+80% gold, all shop cards Epic or better, one free after a boss. But one more boss comes, always.' }
  };

  /* Risk levels climb with the run: gentle while the first towers go up, savage once engines are running. */
  OMW.riskRamp = w => (w < 10 ? 0.15 + 0.85 * (w - 1) / 9 : 1 + Math.min(w - 10, 12) / 10 * 0.4);
  OMW.RISK_DOT = 0.9; OMW.RISK_COLD = 0.5; OMW.RISK_LIGHT = 0.2; OMW.RISK_BLOOD = 0; OMW.RISK_HELD = 0.6;
  OMW.BOSS_HIT = 0.45; OMW.BOSS_SMITE = 1.3; OMW.BOSS_HP = 0.014; /* health a second a boss takes from every soldier around it, and from the commander (whose toughness is 5); BOSS_HP: more health per wave after the fifth, for the time these fights cost it */
  OMW.DOOM = 2.5; OMW.SURGE = 0.6; OMW.RESTRIKE = 0.45; OMW.GOLD_START = 0.2; /* share of the risk gold paid on wave 1; the rest arrives as the danger does */
  OMW.diffAt = function (id, wave) {
    const d = OMW.DIFFICULTIES[id || 'normal'], r = OMW.riskRamp(wave);
    return Object.assign({}, d, {
      hp: (1 + (d.hp - 1) * r) * Math.pow(d.late || 1, Math.max(0, wave - 9)), speed: 1 + (d.speed - 1) * Math.min(1, r),
      gold: 1 + (d.gold - 1) * Math.min(1, OMW.GOLD_START + (1 - OMW.GOLD_START) * r),
      count: 1 + (d.count - 1) * Math.min(1, r), shield: d.shield * Math.min(1.4, r)
    });
  };
  /* what a risk adds to this wave, compared with the same wave called plainly in the same mode */
  OMW.diffText = function (id, wave, mode) {
    if (id === 'normal') return OMW.DIFFICULTIES.normal.text;
    const d = OMW.diffAt(id, wave, mode), o = OMW.diffAt('normal', wave, mode), pct = v => Math.round((v - 1) * 100);
    const parts = ['+' + pct(d.hp / o.hp) + '% health', '+' + pct(d.speed / o.speed) + '% speed'];
    if (d.count / o.count > 1.005) parts.push('+' + pct(d.count / o.count) + '% numbers');
    if (d.shield > 0) parts.push(Math.round(d.shield * 100) + '% shields');
    return 'Now ' + parts.join(', ') + '. ' + OMW.DIFFICULTIES[id].text.replace(/\+\d+% gold/, '+' + pct(d.gold) + '% gold');
  };

  /* twenty waves per land. A wave with more than one line-up picks one by the run's seed, so runs differ.
     Ravens, hounds, pavises, jellies and watchers are there to carry the fight beyond the first bend */
  const v = (...plans) => plans.map(p => p.split(' ').map(g => { const m = g.match(/^([a-z]+)(\d+)$/); return [m[1], +m[2]]; }));
  OMW.WAVES = {
    citadel: [
      v('grunt8'), v('grunt8 runner5'), v('swarm22', 'grunt7 runner8'), v('grunt8 hound4'), v('grunt8 colossus1'),
      v('raven6 grunt10'), v('shield9 grunt7 jelly3', 'tank4 runner11 jelly5'), v('pavise2 grunt11 hound5'), v('raven6 support3 tank5 grunt6'), v('swarm14 brood1'),
      v('hound11 shield6 watcher2'), v('pavise3 raven7 tank7'), v('swarm38 splitter6 jelly6', 'regen10 hound8 jelly7'), v('raven13 shield9 grunt8'), v('runner12 shade1 shield6'),
      v('watcher3 regen9 hound10'), v('raven8 jelly6 tank11 support4'), v('pavise3 hound18 shield11', 'raven14 splitter12 regen7'), v('pavise3 watcher2 raven8 jelly6 swarm26'), v('tank6 support3 devourer1 hound8')
    ],
    gorge: [
      v('grunt8'), v('swarm16', 'runner8'), v('regen3 grunt6'), v('runner10 grunt6'), v('swarm12 brood1'),
      v('regen6 grunt6 jelly3'), v('hound7 swarm18', 'hound6 tank3 grunt6'), v('splitter8 regen5'), v('raven9 shield8'), v('regen6 grunt8 colossus1'),
      v('watcher3 swarm24 grunt12'), v('raven5 jelly7 regen9'), v('hound13 splitter7', 'runner18 shield11'), v('pavise3 jelly8 regen9'), v('raven7 tank4 shade1'),
      v('pavise3 raven10 swarm34'), v('splitter11 hound9 watcher3', 'tank12 support4 swarm20'), v('raven12 regen13 support4'), v('watcher4 shield12 splitter10 swarm20'), v('raven7 regen6 support3 devourer1')
    ],
    /* the jungle: packs of hounds, swarms and things that grow back */
    temple: [
      v('grunt7'), v('swarm14 grunt4', 'runner6 grunt4'), v('hound4 grunt6'), v('regen4 grunt7'), v('grunt7 colossus1'),
      v('splitter4 swarm14'), v('raven7 regen5', 'raven6 hound6'), v('jelly4 shield6 runner8'), v('regen7 support3 swarm12'), v('hound8 brood1'),
      v('splitter8 grunt10 watcher2'), v('pavise3 hound12'), v('regen10 raven4 jelly7', 'tank8 swarm20 jelly5'), v('swarm40 support3 grunt8'), v('tank5 regen6 shade1'),
      v('raven9 jelly8 hound9 splitter6'), v('watcher3 regen11 runner14'), v('tank11 splitter10 support4', 'shield14 hound16'), v('pavise2 watcher2 raven10 swarm28 regen6'), v('hound12 splitter5 support3 devourer1')
    ],
    /* the lagoon: things from the sea, birds, spiders */
    lagoon: [
      v('grunt6'), v('jelly2 grunt4', 'swarm12'), v('swarm10 grunt4'), v('jelly4 grunt4', 'runner6 grunt4'), v('grunt5 colossus1'),
      v('raven6 jelly3'), v('hound5 grunt6', 'regen4 jelly4'), v('swarm18 jelly3'), v('raven6 shield5'), v('jelly6 brood1'),
      v('splitter6 grunt6'), v('watcher2 swarm18'), v('raven8 pavise2 grunt6'), v('jelly9 hound6', 'regen8 runner8'), v('grunt9 shade1'),
      v('tank6 jelly6'), v('watcher3 raven9'), v('swarm28 splitter6', 'hound12 jelly7'), v('pavise2 regen7 raven8 jelly4'), v('jelly6 swarm14 devourer1')
    ],
    /* the storm coast: jelly and spiders washed ashore, birds blown in, things that heal in the rain */
    monsoon: [
      v('grunt6'), v('swarm12', 'jelly2 grunt4'), v('jelly3 grunt4'), v('swarm12 grunt4', 'regen3 grunt5'), v('grunt5 colossus1'),
      v('hound5 jelly3'), v('raven6 grunt5', 'swarm18 regen3'), v('jelly6 runner5'), v('regen6 swarm12'), v('swarm12 brood1'),
      v('splitter5 jelly5'), v('pavise2 hound7'), v('watcher2 swarm20 jelly3'), v('raven8 regen7', 'tank5 jelly6'), v('swarm14 shade1'),
      v('tank5 splitter6'), v('watcher3 jelly9'), v('hound12 raven7', 'swarm28 regen7'), v('pavise2 splitter6 jelly7'), v('swarm18 regen4 devourer1')
    ],
    /* the desert: scorpion packs of runners and hounds, spiders out of the sand, birds over the dunes, old guards with shields */
    desert: [
      v('grunt6'), v('runner6 grunt3', 'swarm12'), v('hound3 grunt4'), v('swarm12 grunt4', 'shield3 grunt4'), v('grunt5 colossus1'),
      v('raven5 runner5'), v('hound5 shield4', 'swarm16 grunt4'), v('splitter4 grunt6'), v('shield6 runner8', 'regen5 hound4'), v('swarm12 brood1'),
      v('pavise2 hound6'), v('raven7 splitter4'), v('tank4 swarm18'), v('watcher2 runner14', 'shield8 raven6'), v('hound7 shade1'),
      v('pavise2 tank5 grunt8'), v('splitter8 raven8'), v('swarm30 shield7', 'hound13 regen6'), v('pavise2 watcher2 tank5 runner9'), v('hound8 shield5 devourer1')
    ],
    /* the autumn wood: packs of hounds, ravens out of the trees, spiders in the leaves, things that split and heal */
    autumn: [
      v('grunt6'), v('swarm12', 'runner5 grunt3'), v('hound3 grunt4'), v('raven4 grunt4', 'swarm12 regen2'), v('grunt5 colossus1'),
      v('hound5 raven4'), v('splitter4 grunt5', 'jelly4 runner6'), v('swarm18 raven4'), v('regen6 hound5'), v('swarm12 brood1'),
      v('shield6 splitter4'), v('raven8 regen5', 'hound9 jelly4'), v('watcher2 swarm20'), v('tank5 raven7'), v('hound7 shade1'),
      v('pavise2 splitter6 grunt6'), v('watcher3 raven9', 'tank5 regen7'), v('hound14 swarm24'), v('pavise2 splitter7 raven7'), v('raven6 regen4 devourer1')
    ],
    /* the fallen city: stone guards with shields, things that hide in the ruins, birds from the broken towers; from wave 4 on through two rifts */
    ruins: [
      v('grunt6'), v('runner5 grunt3', 'swarm12'), v('shield3 grunt4'), v('swarm12 grunt5', 'hound4 grunt5'), v('grunt6 colossus1'),
      v('shield5 jelly4'), v('raven5 grunt6', 'swarm18 grunt4'), v('splitter5 hound4'), v('shield6 raven5'), v('swarm14 brood1'),
      v('pavise2 runner10 regen3'), v('tank4 jelly6', 'splitter6 raven5'), v('watcher2 hound8 grunt6'), v('shield8 swarm20'), v('grunt8 shade1'),
      v('pavise2 tank5 raven6'), v('splitter7 regen7', 'hound11 jelly6'), v('swarm28 raven8'), v('watcher3 shield8 tank4'), v('hound8 jelly5 devourer1')
    ],
    /* the palace garden: every group comes from two sides at once and later from three, so groups are even and mixed; birds and jellies over the hedges, guards in step */
    garden: [
      v('grunt8'), v('swarm12 grunt4'), v('runner6 grunt4', 'raven4 grunt4'), v('shield4 grunt6'), v('grunt6 colossus1'),
      v('hound6 grunt4'), v('jelly4 raven4', 'swarm16 grunt4'), v('splitter4 runner6'), v('shield5 regen4'), v('swarm14 brood1'),
      v('pavise2 hound6 grunt5'), v('raven6 jelly5', 'tank4 runner8'), v('watcher2 swarm18'), v('shield6 splitter4'), v('jelly6 shade1'),
      v('tank4 raven5 grunt6'), v('pavise2 hound9', 'watcher2 jelly7'), v('swarm26 splitter4'), v('shield7 tank4 raven4'), v('hound7 regen4 devourer1')
    ],
    /* the harbour: rats in swarms off the ships, jellies out of the water, ravens for gulls, and guards who came by sea */
    harbour: [
      v('grunt6'), v('swarm12', 'jelly3 grunt3'), v('runner4 grunt4'), v('jelly4 swarm8', 'raven4 grunt4'), v('grunt6 brood1'),
      v('shield4 runner5'), v('swarm18 grunt4', 'jelly5 raven3'), v('splitter5 jelly3'), v('pavise2 grunt8'), v('runner10 colossus1'),
      v('raven7 jelly4'), v('tank4 swarm12', 'pavise2 runner9'), v('watcher2 jelly7'), v('shield8 splitter4', 'swarm24 raven5'), v('jelly7 shade1'),
      v('pavise3 regen6'), v('tank5 raven8', 'watcher3 runner11'), v('swarm30 jelly6'), v('shield8 pavise2 raven6'), v('jelly8 tank4 devourer1')
    ],
    /* the floating islands: ravens and jellies out of the clouds, watchers, and long files on the long road */
    sky: [
      v('grunt6'), v('raven4 grunt3', 'swarm12'), v('jelly3 grunt4'), v('raven5 runner5', 'swarm12 grunt3'), v('grunt6 colossus1'),
      v('jelly5 shield3'), v('raven6 hound4', 'splitter4 grunt5'), v('swarm20 jelly3'), v('shield6 raven4'), v('runner10 brood1'),
      v('splitter5 jelly5'), v('raven8 pavise2 grunt5', 'tank4 raven6'), v('watcher2 swarm22'), v('regen7 jelly6', 'hound9 raven6'), v('raven7 shade1'),
      v('tank5 shield7'), v('watcher3 jelly8', 'splitter7 raven8'), v('swarm28 raven9'), v('pavise2 tank4 jelly7'), v('raven8 hound8 devourer1')
    ],
    /* the winter village: wolves in packs, ravens, old guards and big ones that break the snow; at the fork every group parts in two */
    winter: [
      v('grunt6'), v('hound4 grunt2', 'swarm12'), v('grunt5 shield2'), v('raven4 grunt4', 'hound4 swarm8'), v('grunt6 colossus1'),
      v('hound6 shield3'), v('tank3 grunt6', 'raven5 hound4'), v('swarm20 grunt4'), v('splitter5 shield4'), v('hound7 brood1'),
      v('regen6 raven5'), v('pavise2 hound7', 'tank4 runner8'), v('watcher2 swarm22'), v('shield7 splitter5', 'tank5 raven6'), v('hound8 shade1'),
      v('pavise2 regen6 grunt8'), v('raven9 tank5', 'splitter7 hound10'), v('hound14 swarm22'), v('watcher3 shield8 raven6'), v('tank4 hound8 devourer1')
    ],
    /* the spring valley: a short road, so fewer of everything, and spiders early */
    blossom: [
      v('grunt6'), v('swarm12', 'grunt4 swarm7'), v('grunt5 jelly2'), v('swarm14 grunt4', 'hound4 grunt4'), v('grunt5 colossus1'),
      v('raven5 grunt6'), v('jelly4 swarm14', 'regen4 swarm12'), v('shield6 grunt6'), v('hound7 jelly3', 'runner8 regen4'), v('swarm12 brood1'),
      v('splitter5 grunt7'), v('pavise2 raven6 jelly4'), v('swarm26 watcher2'), v('tank5 support3 grunt6', 'regen7 support3 hound5'), v('jelly5 shade1'),
      v('watcher2 hound9 grunt8'), v('raven9 splitter5', 'raven8 tank6'), v('swarm30 jelly6 support2'), v('pavise2 regen7 shield7'), v('swarm14 jelly4 devourer1')
    ]
  };
  const BOSSES = ['colossus', 'brood', 'shade', 'devourer'];
  const POOL = ['grunt', 'runner', 'tank', 'swarm', 'regen', 'shield', 'splitter', 'support', 'raven', 'hound', 'pavise', 'jelly', 'watcher'];

  /* great waves, the player's wish: `n` times the enemies written above, `gap` of the old distance between them, so a wave lasts longer and is fuller.
     Their health is NOT lowered to make up for the numbers, nor that of the second boss (the player's wish). `pay`: the share of its old gold one kill is worth, `blow`: how hard it hits soldiers and the commander. Boss waves from `two` on bring a second, different boss */
  /* wealth wakes them (the player's wish): once this much gold is held, or has been earned since the start, every enemy has `hp` times the health from the next wave on, for the rest of the run. Once only.
     Gold out of a Royal Purse does not count: it is a gift */
  OMW.WEALTH = { held: 600, earned: 800, hp: 3 };
  OMW.HORDE = { n: 3, gap: 0.6, pay: 1 / 3, two: 8, blow: 0.6 };
  /* how a wave marches (Sim.line). STEP: tiles between one rank and the next, at least. PAIRS: who walks two abreast, ROW: how far each of the two stands from the middle of the road */
  OMW.STEP = { swarm: 0.45, runner: 0.55, hound: 0.6, grunt: 0.55, regen: 0.65, jelly: 0.65, shield: 0.7, splitter: 0.75, tank: 0.85, support: 0.7, raven: 0.6 };
  OMW.PAIRS = { swarm: true, runner: true, hound: true, grunt: true }; OMW.ROW = 0.17;
  /* no pain, no gain: a wave called on Nightmare always brings one more boss. The more bosses, the more evenly they are spread: one comes last, two in the middle and at the end.
     Every boss has its whole health; only before wave 5 an extra one is still growing */
  OMW.bossShare = wave => (wave < 5 ? 0.35 + 0.13 * wave : 1);
  const SECOND = { colossus: 'brood', brood: 'colossus', shade: 'brood', devourer: 'shade' };
  OMW.twins = wave => wave >= OMW.HORDE.two;
  OMW.WIN_WAVE = 20;
  /* who is playing (the player's idea): chosen on the front page and kept with the battle as run.level. hand: cards held at once. price: what a card costs. tiers: upgrades both towers need before they fuse (4 is all a tower can have). wealth: does OMW.WEALTH wake the enemies?
     Everything else, what the cards do included, is the same for both */
  OMW.LEVELS = {
    beginner: { name: 'Beginner', color: '#8fd06a', crest: 'normal', text: 'The relaxed game, best for learning', hand: 7, tiers: 2, wealth: false, price: { common: 45, rare: 75, epic: 120, legendary: 190 } },
    pro: { name: 'Professional', color: '#ff8a4a', crest: 'nightmare', text: 'Strict rules: every choice counts', hand: 5, tiers: 4, wealth: true, price: { common: 80, rare: 140, epic: 230, legendary: 360 } }
  };
  OMW.level = run => OMW.LEVELS[run && run.level] || OMW.LEVELS.beginner;
  OMW.clearBonus = (wave, d, commander) => Math.round((46 + 9 * wave) * d.gold * (OMW.COMMANDERS[commander].bonus || 1));
  /* what a boss costs when it reaches the citadel: the more it has been worn down, the less. The last one always means the end */
  OMW.toll = e => (e.boss && e.boss !== 'devourer' ? Math.max(3, Math.ceil(e.def.leak * Math.max(0, e.hp) / e.maxHp)) : e.def.leak);
  /* every plain tower in the circle of a fused one fights harder; a second and third fused tower add half as much again each */
  OMW.INSPIRE = 0.2 /* the player's wish, down from 0.8: four links made a tower overpowered */;
  OMW.BOUNTY = 1.25;
  OMW.LENT = { most: 0.3, grow: 0.07 }; /* a watcher's shield: share of the wearer's health, and how much of that health grows back a second */
  OMW.COVERED = 0.25; /* what still gets through a pavise */
  OMW.STAND = 1.7; /* more health for a calmer march: change it together with OMW.PACE */
  OMW.hpScale = function (w) {
    /* gentle while engines are being assembled, steep once they should be running */
    let m = OMW.STAND * Math.pow(1.115, w - 1) * (1 + 0.16 * (w - 1)) * Math.pow(1.11, Math.max(0, w - 10));
    if (w > 20) m *= Math.pow(1.12, w - 20);
    return Math.min(m, 1e10);
  };

  /* Deterministic composition for (seed, wave), so the preview always matches combat. */
  /* once the second rift is open a share of every group comes out of it: a trickle at first, close to half later on */
  OMW.rift = wave => { const s = OMW.MAP.side; return s && s.fork ? 0.5 : s && s.exit ? (wave < s.from ? 0 : Math.min(0.5, 0.3 + 0.05 * (wave - s.from))) : s && wave >= s.from ? Math.min(0.36, 0.14 + 0.025 * (wave - s.from)) : 0; };
  /* several roads: how much of a wave comes down each, lane 0 first. A gate that has just opened sends half of its share for two waves */
  OMW.shares = wave => { const w = [1, ...OMW.MAP.sides.map(s => (wave < s.from ? 0 : s.share * (s.from > 1 && wave < s.from + 2 ? 0.5 : 1)))], n = w.reduce((a, b) => a + b, 0); return w.map(v => v / n); };
  /* the crown pays for a second line: a sum just before the second rift opens, and a little after every wave */
  OMW.levy = wave => { const s = OMW.MAP.sides.length > 1 ? OMW.MAP.sides.find(s => s.from > 1) : OMW.MAP.side; return !s || s.fork || wave < s.from - 1 ? 0 : wave < s.from ? 90 : 45; };
  /* where both roads run their whole way apart, the bosses of a wave take turns: one by the first road, the next by the second */
  OMW.lanes = function (plan, wave) {
    if (OMW.MAP.sides.length > 1) { /* every group parts among the open gates; the bosses of a wave take turns */
      const w = OMW.shares(wave), open = w.map((v, i) => i).filter(i => w[i]), out = []; let b = Math.floor(wave / 5), turn = wave;
      for (const g of plan) { if (g.boss) { out.push({ ...g, lane: open[b++ % open.length] }); continue; } const n = w.map(v => Math.floor(g.count * v)); let left = g.count - n.reduce((a, c) => a + c, 0); while (left-- > 0) n[open[turn++ % open.length]]++; n.forEach((c, lane) => { if (c) out.push({ ...g, count: c, lane }); }); }
      return out;
    }
    const share = OMW.rift(wave), out = [], own = share && OMW.MAP.side.exit; let b = Math.floor(wave / 5);
    for (const g of plan) { const n = g.boss ? (own && b++ % 2 ? g.count : 0) : own && OMW.MAP.side.fork ? g.count >> 1 : Math.round(g.count * share); if (g.count - n) out.push({ ...g, count: g.count - n, lane: 0 }); if (n) out.push({ ...g, count: n, lane: 1 }); }
    return out;
  };
  OMW.wavePlan = function (seed, wave, diffId, mode) {
    const rng = new OMW.Rng(OMW.hash(seed + ':w' + wave));
    const d = OMW.diffAt(diffId, wave, mode);
    const land = OMW.WAVES[OMW.MAP.def.land || OMW.MAP.id] || OMW.WAVES.citadel;
    let base;
    if (wave <= land.length) { const l = land[wave - 1]; base = l[l.length > 1 ? new OMW.Rng(OMW.hash(seed + ':v' + wave)).int(l.length) : 0].map(g => g.slice()); }
    else {
      base = [];
      const n = 3 + rng.int(2), grow = 1 + (wave - 20) * 0.07;
      for (let i = 0; i < n; i++) {
        const t = rng.pick(POOL);
        base.push([t, Math.round((t === 'swarm' ? 30 : t === 'support' || t === 'pavise' || t === 'watcher' ? 3 : 10) * Math.min(3, grow))]);
      }
      if (wave % 5 === 0) base.push([BOSSES[(wave / 5 - 1) % 4], 1]);
    }
    if (OMW.twins(wave)) { const i = base.findIndex(g => OMW.ENEMIES[g[0]].boss); if (i >= 0) base.splice(i, 0, [SECOND[base[i][0]], 1]); }
    if (diffId === 'nightmare') { const here = base.map(g => g[0]), free = ['colossus', 'brood', 'shade'].filter(b => !here.includes(b) && (b !== 'shade' || wave > 7)), i = base.findIndex(g => OMW.ENEMIES[g[0]].boss); base.splice(i < 0 ? base.length : i, 0, [free[new OMW.Rng(OMW.hash(seed + ':n' + wave)).int(free.length)], 1]); }
    return base.map(([type, count]) => {
      const boss = !!OMW.ENEMIES[type].boss;
      if (!boss) count = Math.max(1, Math.round(count * OMW.HORDE.n * d.count * (wave > 2 ? 0.9 + rng.next() * 0.2 : 1)));
      return { type, count, boss };
    });
  };
})();
