'use strict';
/* Scripted players for balance simulation. Each strategy buys, upgrades, fuses and picks rewards by preference. */
const load = require('../test/load');
const OMW = load();
const { Run, Sim, TOWERS, MAP, MUT } = OMW;

const STRATEGIES = {
  infection: { commander: 'alchemist', build: ['venom', 'frost', 'venom', 'inferno', 'venom', 'chronos', 'venom', 'frost', 'venom', 'venom'], fuse: ['plaguefire'],
    likes: ['contagion', 'necrotic_bloom', 'cold_rot', 'pathogen', 'septic', 'toxic_flame', 'philosopher'] },
  machinegun: { commander: 'engineer', build: ['tesla', 'tesla', 'ballista', 'reactor', 'tesla', 'chronos', 'tesla', 'ballista', 'tesla'], fuse: ['overload'],
    likes: ['static_harvest', 'crit_evolution', 'critical_mass', 'lens', 'conductor', 'overcharge_reset', 'echo', 'hydra'] },
  economy: { commander: 'merchant', build: ['midas', 'ballista', 'midas', 'mortar', 'tesla', 'ballista', 'mortar', 'inferno', 'ballista'], fuse: ['goldcannon'],
    likes: ['interest', 'war_chest', 'portfolio', 'gilded_mark', 'golden_ammo', 'apex', 'midas_touch'], hoard: 60 },
  onepunch: { commander: 'engineer', build: ['tesla', 'mortar', 'chronos', 'ballista', 'reactor', 'mortar', 'frost', 'chronos', 'mortar', 'tesla'], fuse: [],
    likes: ['resonance', 'aftershock', 'doomsday', 'ley_lines', 'apex', 'blood_contract'] },
  permafrost: { commander: 'alchemist', build: ['venom', 'frost', 'ballista', 'tesla', 'frost', 'chronos', 'ballista', 'frost', 'tesla'], fuse: ['thunderstorm'],
    likes: ['brittle', 'shatter', 'permashard', 'glacial_clock', 'frostbite', 'superconductor'] },
  parasite: { commander: 'alchemist', build: ['venom', 'parasite', 'frost', 'parasite', 'ballista', 'chronos', 'parasite', 'frost', 'parasite'], fuse: ['frozeninfection'],
    likes: ['frostbite', 'blood_contract', 'kinship', 'overkill', 'pathogen'] },
  marshal: { commander: 'marshal', build: ['barracks', 'ballista', 'midas', 'barracks', 'ballista', 'mortar', 'barracks', 'ballista', 'mortar'], fuse: ['royalguard'],
    likes: ['drill', 'anvil', 'aftershock', 'honed', 'apex', 'midas_touch'] },
  sunpriest: { commander: 'sunpriest', build: ['mirror', 'inferno', 'mirror', 'frost', 'inferno', 'mirror', 'venom', 'mirror', 'chronos'], fuse: ['prism'],
    likes: ['polished', 'sunflare', 'wildfire', 'kindling', 'critical_mass', 'lens', 'brittle'] },
  tempest: { commander: 'tempest', build: ['gale', 'inferno', 'venom', 'ballista', 'gale', 'inferno', 'venom', 'ballista', 'chronos', 'inferno'], fuse: ['cyclone'],
    likes: ['jetstream', 'wildfire', 'kindling', 'contagion', 'honed', 'toxic_flame'] },
  necro: { commander: 'necromancer', build: ['bone', 'venom', 'bone', 'frost', 'venom', 'chronos', 'bone', 'tesla', 'venom'], fuse: ['plaguecrypt'],
    likes: ['ossuary', 'aftershock', 'necrotic_bloom', 'contagion', 'doomsday', 'shrapnel'] },
  ballistaspam: { commander: 'merchant', build: ['ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista'], fuse: [], likes: [] },
  nomut: { commander: 'engineer', build: ['tesla', 'ballista', 'inferno', 'tesla', 'venom', 'mortar', 'frost', 'ballista'], fuse: [], likes: [], skip: true }
};

function spot(run, type, strat) {
  const d = TOWERS[type];
  let best = null, bv = -1e9;
  for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) {
    if (!Run.canPlace(run, x, y)) continue;
    const links = Run.previewLinks(run, type, x, y).filter(l => l.kind !== 'warn').length;
    /* a player planning a fusion puts the partners side by side */
    const pairs = !strat ? 0 : OMW.FUSIONS.filter(f => strat.fuse.includes(f.result) && (f.a === type || f.b === type))
      .filter(f => run.towers.some(t => t.type === (f.a === type ? f.b : f.a) && Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) <= 1)).length;
    const v = pairs * 4 + MAP.worth(x, y, d, run.towers, run.wave) * (d.dmg ? 1 : 0.1) + links * 1.3 + (d.kind === 'reactor' || d.kind === 'pulse' ? links * 3 : 0);
    if (v > bv) { bv = v; best = { x, y }; }
  }
  return best;
}

function shop(run, strat) {
  const reserve = strat.hoard && run.wave > 4 ? Math.min(strat.hoard + run.wave * 10, 250) : 0;
  for (let guard = 0; guard < 80; guard++) {
    for (const t of run.towers.slice()) {
      if (!run.towers.includes(t)) continue;
      for (const f of Run.fusionOptions(run, t)) if (f.ready && strat.fuse.includes(f.recipe.result)) { Run.fuse(run, t, f.recipe.result); break; }
    }
    const next = strat.build[run.towers.length % strat.build.length];
    const wantTower = next && (run.grants > 0 || run.towers.length < 2 + run.wave * 0.7);
    if (wantTower) {
      if (run.gold - reserve >= Run.price(run, next)) { const s = spot(run, next, strat); if (s && Run.buy(run, next, s.x, s.y)) continue; }
      else if (run.towers.length < 4) return;
    }
    const ups = [];
    for (const t of run.towers) for (const p of [0, 1, 'emp']) {
      const u = Run.upgradeInfo(run, t, p);
      if (u && !u.max && !u.locked && u.cost <= run.gold - reserve) ups.push({ t, p, cost: u.cost });
    }
    if (!ups.length) return;
    ups.sort((a, b) => a.cost - b.cost);
    Run.upgrade(run, ups[0].t, ups[0].p);
  }
}

function choose(run, strat) {
  while (run.phase === 'reward') {
    if (strat.skip) { Run.takeReward(run, -1); continue; }
    let best = 0, bv = -1;
    run.rewards.forEach((r, i) => {
      let v = 1;
      if (r.kind === 'mut') { const m = MUT[r.id]; v = 2 + ['common', 'rare', 'epic', 'legendary'].indexOf(m.rarity) + (strat.likes.includes(r.id) ? 10 : 0) + (m.tower && !run.towers.some(t => t.type === m.tower) ? -2 : 0); }
      else if (r.kind === 'temper') v = 3; else if (r.kind === 'heal') v = run.hp < 10 ? 6 : 1;
      if (v > bv) { bv = v; best = i; }
    });
    Run.takeReward(run, best);
  }
}

function play(name, seed, opts = {}) {
  const strat = STRATEGIES[name];
  const run = Run.create(strat.commander, seed, opts.map);
  const log = [];
  let stats = { maxChain: 0, time: 0, maxBudgetDrop: 0 };
  while (run.wave <= (opts.maxWave || 20)) {
    shop(run, strat);
    const diff = typeof opts.diff === 'function' ? opts.diff(run) : opts.diff || 'normal';
    const sim = new Sim(run);
    OMW.Hero.autoTrain(run);
    run.phase = 'combat';
    sim.startWave(diff);
    sim.resolve(OMW.Hero.auto);
    if (sim.active) throw new Error('wave did not terminate: ' + name + ' ' + seed + ' w' + run.wave);
    stats.maxBudgetDrop = Math.max(stats.maxBudgetDrop, sim.bus.dropped);
    log.push({ wave: run.wave, t: Math.round(sim.time), leaks: sim.stats.leaks, hp: run.hp, gold: Math.round(run.gold), towers: run.towers.length, chain: sim.stats.maxChain });
    Run.finishWave(run, sim);
    if (run.phase === 'over') return { win: false, wave: log.length, run, log, stats };
    if (run.phase === 'won') { if (!opts.endless) return { win: true, wave: 20, run, log, stats }; Run.goEndless(run); }
    choose(run, strat);
  }
  return { win: true, wave: run.wave - 1, run, log, stats };
}
module.exports = { OMW, STRATEGIES, play, spot, shop, choose };
