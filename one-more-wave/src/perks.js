'use strict';
/* === the long war === battle modes, gems and the perk tree. DOM-free like the rest of the rules.
   A mode toughens a whole battle and is chosen with the map; the risk of a single wave (OMW.DIFFICULTIES) comes on top of it.
   Gems are paid for bosses and victories and buy perks that stay. A run carries a copy of them in run.perks, taken when it begins. */
(function () {
  /* hp, speed and count climb with the battle as the risk of a wave does, but earn the player no extra bite against held, chilled or poisoned foes (diff.risk): they are real. echo: a risky wave called in this mode is that much tougher still (a power of its own health); mercy: how much of that bonus a risky wave itself still brings; bite: how much harder foes hit soldiers and the hero; boss, win: gems */
  /* learnt: once one kind of damage does more than `share` of the work, the next wave shrugs off this much of it. coins, frost: how many Royal Purses and Frost Bombs a battle begins with */
  OMW.MODES = {
    normal: { name: 'Normal', color: '#b9c2d0', echo: 1, mercy: 1, bite: 1.1, hp: 2, speed: 1, count: 1, late: 1.045, learnt: 0.3, share: 0.5, coins: 15, frost: 5, boss: 2, win: 12, text: 'A fair fight. Mix your towers and place them well.' },
    reinforced: { name: 'Reinforced', color: '#4aa8ff', echo: 1.04, mercy: 0.85, bite: 1.25, hp: 3.3, speed: 1.02, count: 1, late: 1.05, learnt: 0.35, share: 0.47, coins: 15, frost: 4, boss: 3, win: 20, text: 'Tougher enemies from start to end. Bring some perks and a plan.' },
    elite: { name: 'Elite', color: '#c46bff', echo: 1.08, mercy: 0.7, bite: 1.5, hp: 6.2, speed: 1.05, count: 1.05, late: 1.06, learnt: 0.42, share: 0.44, coins: 15, frost: 3, boss: 4, win: 32, text: 'Much tougher and faster. Needs a grown perk tree and the right towers.' },
    nightmare: { name: 'Nightmare', color: '#ff4a5a', echo: 1.15, mercy: 0.5, bite: 1.8, hp: 7.2, speed: 1.08, count: 1.1, late: 1.09, learnt: 0.5, share: 0.4, coins: 15, frost: 2, boss: 5, win: 50, text: 'Only a full perk tree and the right towers in the right places will do.' }
  };
  OMW.modeOf = run => OMW.MODES[run && run.mode] || OMW.MODES.normal;
  /* how much of the learned damage is lost this wave: more with every wave in a row that the same kind did most of the work */
  OMW.learnt = run => Math.min(0.75, OMW.modeOf(run).learnt * (1 + 0.3 * Math.min(5, (run.learnN || 1) - 1)));
  const plain = OMW.diffAt;
  OMW.diffAt = function (id, wave, mode) {
    const d = plain(id, wave), m = OMW.MODES[mode] || OMW.MODES.normal; d.risk = Math.pow(d.hp, m.mercy); d.hp = Math.pow(d.hp, m.echo); d.bite = m.bite;
    const r = OMW.riskRamp(wave), q = Math.min(1, r);
    d.hp *= (1 + (m.hp - 1) * r) * Math.pow(m.late, Math.max(0, wave - 9)); d.speed *= 1 + (m.speed - 1) * q; d.count *= 1 + (m.count - 1) * q; return d;
  };

  /* each branch is a small tree: a root, two arms of two, and a crown above both. A perk opens once `need` has a level; the crown wants both arms' ends full.
     v: worth of one level; cost: gems for the first level, more: added for each further one */
  const P = (branch, name, art, max, cost, more, v, need, text) => ({ branch, name, art, max, cost, more, v, need, text });
  const pct = v => Math.round(v * 1000) / 10 + '%';
  OMW.BRANCHES = { arms: { name: 'Towers', art: 'p_edge', color: '#ff9a4a' }, hero: { name: 'Hero', art: 'p_valor', color: '#ff6a7a' }, gold: { name: 'Fortune', art: 'p_purse', color: '#ffd24a' }, wall: { name: 'Citadel', art: 'p_walls', color: '#6ac8ff' } };
  OMW.PERKS = {
    edge: P('arms', 'Sharpened Arms', 'r_anvil', 5, 3, 1, 0.05, [], v => `Towers deal ${pct(v)} more damage`),
    keen: P('arms', 'Keen Eye', 'r_lens', 4, 5, 2, 0.025, ['edge'], v => `Towers have ${pct(v)} more critical chance`),
    swift: P('arms', 'Swift Hands', 'r_golden_ammo', 4, 5, 2, 0.04, ['edge'], v => `Towers attack ${pct(v)} faster`),
    cruel: P('arms', 'Cruel Blows', 'r_crit_evolution', 3, 8, 3, 0.2, ['keen'], v => `Critical hits deal ${pct(v)} more damage`),
    reach: P('arms', 'Long Reach', 'r_ambush', 3, 8, 3, 0.03, ['swift'], v => `Tower circles are ${pct(v)} wider`),
    master: P('arms', 'Masterwork', 'r_apex', 1, 30, 0, 0.25, ['cruel', 'reach'], v => `Fused towers deal ${pct(v)} more damage`),

    valor: P('hero', 'Valour', 'u_swords', 5, 3, 1, 0.12, [], v => `Your hero hits ${pct(v)} harder, powers included`),
    vigour: P('hero', 'Iron Will', 'u_shield', 4, 5, 2, 0.2, ['valor'], v => `Your hero has ${pct(v)} more health`),
    focus: P('hero', 'Focus', 'u_clock', 4, 5, 2, 0.06, ['valor'], v => `Hero powers are ready ${pct(v)} sooner`),
    return: P('hero', 'Quick Return', 'o_flag', 3, 8, 3, 2, ['vigour'], v => `A fallen hero is back ${v} seconds sooner`),
    veteran: P('hero', 'Veteran', 'u_up', 3, 8, 3, 1, ['focus'], v => `Your hero starts a battle with ${v} skill point${v > 1 ? 's' : ''}`),
    legend: P('hero', 'Living Legend', 'u_crown', 1, 30, 0, 1, ['return', 'veteran'], () => 'Once every wave your hero rises at once instead of falling'),

    purse: P('gold', 'Full Purse', 'u_coins', 5, 3, 1, 15, [], v => `Start every battle with ${v} more gold`),
    bounty: P('gold', 'Bounty', 'r_interest', 4, 5, 2, 0.03, ['purse'], v => `Enemies and cleared waves pay ${pct(v)} more gold`),
    haggle: P('gold', 'Haggle', 'r_portfolio', 4, 5, 2, 0.05, ['purse'], v => `Everything in the shop costs ${pct(v)} less`),
    fortune: P('gold', 'Good Fortune', 'r_salvage', 3, 8, 3, 0.2, ['bounty'], v => `Epic and Legendary cards turn up ${pct(v)} more often`),
    builder: P('gold', 'Master Builder', 'r_blueprint', 3, 8, 3, 0.03, ['haggle'], v => `Tower upgrades cost ${pct(v)} less`),
    patron: P('gold', 'Royal Patron', 'r_war_chest', 1, 30, 0, 1, ['fortune', 'builder'], () => 'After every boss the first card in the shop is free'),

    walls: P('wall', 'Thick Walls', 'r_rampart', 5, 3, 1, 2, [], v => `The citadel has ${v} more health`),
    drill: P('wall', 'Drill Yard', 'r_drill', 4, 5, 2, 0.12, ['walls'], v => `Soldiers are ${pct(v)} tougher and hit ${pct(v)} harder`),
    mire: P('wall', 'Muddy Roads', 'i_cold_front', 4, 5, 2, 0.015, ['walls'], v => `Enemies walk ${pct(v)} slower`),
    arsenal: P('wall', 'Arsenal', 'i_catapult_strike', 3, 8, 3, 0.25, ['drill'], v => `Battle items hit ${pct(v)} harder`),
    mend: P('wall', 'Masons', 'u_heart', 3, 8, 3, 1, ['mire'], v => `The citadel recovers ${v} health after every boss`),
    stand: P('wall', 'Last Stand', 'o_halo', 1, 30, 0, 5, ['arsenal', 'mend'], v => `Once a battle a lost citadel holds on with ${v} health, and every enemy freezes`)
  };
  const PERKS = OMW.PERKS, DARE = { normal: 0, reinforced: 1, elite: 2, nightmare: 3 };

  const Perks = {
    /* what all levels of one perk are worth in this battle */
    of(run, id) { const n = run && run.perks && run.perks[id] || 0; return n ? Math.min(n, PERKS[id].max) * PERKS[id].v : 0; },
    /* the lasting account: { gems, lv: { perk: level }, won: { 'map:mode': times } }. Whatever is read is made sound first */
    sound(a, wins) {
      const n = v => (v >= 0 && v < 1e6 ? Math.floor(v) : 0), old = a && typeof a === 'object' && a.lv, out = { gems: old ? n(a.gems) : 0, lv: {}, won: {} };
      if (old) { for (const id in PERKS) { const l = Math.min(PERKS[id].max, n(a.lv[id])); if (l) out.lv[id] = l; } for (const k in a.won || {}) if (n(a.won[k])) out.won[k] = n(a.won[k]); }
      else out.gems = 5 * Math.min(8, n(wins)); /* victories from before there were gems count a little */
      return out;
    },
    price(id, lv) { const p = PERKS[id]; return p.cost + p.more * lv; },
    spent(a) { let s = 0; for (const id in a.lv) for (let i = 0; i < a.lv[id]; i++) s += Perks.price(id, i); return s; },
    /* what still bars the way to a perk: names of the perks it waits for */
    waits(a, id) { const p = PERKS[id]; return p.need.filter(k => (a.lv[k] || 0) < (p.max === 1 ? PERKS[k].max : 1)); },
    can(a, id) { const l = a.lv[id] || 0; return l < PERKS[id].max && !Perks.waits(a, id).length && a.gems >= Perks.price(id, l); },
    learn(a, id) { if (!Perks.can(a, id)) return false; a.gems -= Perks.price(id, a.lv[id] || 0); a.lv[id] = (a.lv[id] || 0) + 1; return true; },
    reset(a) { a.gems += Perks.spent(a); a.lv = {}; },
    half() { const o = {}; for (const id in PERKS) o[id] = [0, 0, 0, 1, 2, 3][PERKS[id].max]; return o; },
    full() { const o = {}; for (const id in PERKS) o[id] = PERKS[id].max; return o; },

    /* a run is fitted out once, when it begins */
    equip(run, mode, lv) {
      run.mode = OMW.MODES[mode] ? mode : 'normal'; run.perks = Object.assign({}, lv); run.dare = 0; run.gems = 0;
      run.gold += Perks.of(run, 'purse'); run.hp = run.maxHp += Perks.of(run, 'walls'); run.heroXp = Perks.of(run, 'veteran'); return run;
    },
    /* gems for the wave that has just ended, put into the account: bosses pay a little, a victory pays well, more when its waves were called at a risk, and double the first time on this map in this mode */
    earn(a, run) {
      const rep = run.report, m = OMW.MODES[run.mode] || OMW.MODES.normal; if (!rep || rep.lost) return 0;
      if (rep.wave <= OMW.WIN_WAVE) run.dare = (run.dare || 0) + (DARE[rep.diff] || 0);
      let g = 0; if (run.phase === 'won') {
        const key = run.map + ':' + (run.mode || 'normal'), risk = Math.round(m.win * Math.min(1, run.dare / (3 * OMW.WIN_WAVE))), first = a.won[key] ? 0 : m.win;
        a.won[key] = (a.won[key] || 0) + 1; g = m.win + risk + first; run.prize = { win: m.win, risk, first, bosses: run.gems || 0 };
      } else if (rep.wave % 5 === 0 && rep.wave > (run.gemWave || 0)) { g = m.boss; run.gemWave = rep.wave; } /* once per wave, however often it is retried */
      run.gems = (run.gems || 0) + g; a.gems += g; return g;
    }
  };
  OMW.Perks = Perks;
})();
