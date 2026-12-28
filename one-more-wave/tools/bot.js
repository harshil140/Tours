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
  archer: { commander: 'marshal', build: ['ballista', 'inferno', 'ballista', 'frost', 'ballista', 'tesla', 'ballista', 'venom', 'chronos', 'ballista'], fuse: ['dragonbow', 'winterbow', 'stormlance', 'serpentbow'],
    likes: ['honed', 'apex', 'lens', 'critical_mass', 'aftershock', 'brittle'] },
  ballistaspam: { commander: 'merchant', build: ['ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista', 'ballista'], fuse: [], likes: [] },
  nomut: { commander: 'engineer', build: ['tesla', 'ballista', 'inferno', 'tesla', 'venom', 'mortar', 'frost', 'ballista'], fuse: [], likes: [], skip: true }
};

/* once ravens are about, a player wants a few towers under their way */
function wings(run, d, x, y) {
  if (!d.dmg || d.kind === 'mortar' || d.kind === 'guard') return 0;
  const under = (x, y, r) => { let n = 0; for (let q = MAP.length * 0.15; q < MAP.length; q += MAP.length / 30) { const p = MAP.sky(q, {}); if (Math.hypot(p.x - x, p.y - y) < r) n++; } return n; };
  const have = run.towers.filter(t => { const o = TOWERS[t.type]; return o.dmg && o.kind !== 'mortar' && o.kind !== 'guard' && under(t.x, t.y, o.range) > 2; }).length;
  return have < 2 + run.wave / 4 ? Math.min(5, under(x, y, d.range)) * 0.9 : 0;
}

function spot(run, type, strat) {
  const d = TOWERS[type];
  if (play.careless) { const l = MAP.sites.filter(([x, y]) => Run.canPlace(run, x, y)); const [x, y] = l[(run.towers.length * 7919 + run.wave * 131 + run.seed) % l.length]; return { x, y }; } /* anywhere at all: what is a good place worth? */
  let best = null, bv = -1e9;
  for (const [x, y] of MAP.sites) {
    if (!Run.canPlace(run, x, y)) continue;
    const links = Run.previewLinks(run, type, x, y).filter(l => l.text && l.kind !== 'warn').length;
    /* a player planning a fusion puts the partners side by side */
    const pairs = !strat ? 0 : OMW.FUSIONS.filter(f => strat.fuse.includes(f.result) && (f.a === type || f.b === type))
      .filter(f => run.towers.some(t => t.type === (f.a === type ? f.b : f.a) && Run.paired(run, t, { a: 0, b: 0, id: -1, type, x, y }))).length;
    const v = pairs * 4 + MAP.worth(x, y, d, run.towers, run.wave) * (d.dmg ? 1 : 0.1) + links * 1.3 + (d.kind === 'reactor' || d.kind === 'pulse' ? links * 3 : 0) + (run.wave > 4 ? wings(run, d, x, y) : 0);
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

/* cards: one that suits the plan is bought whenever the purse allows, others only when they are cheap for it */
function choose(run, strat) {
  if (strat.skip || !run.shop) return;
  const value = id => { const m = MUT[id]; return 2 + ['common', 'rare', 'epic', 'legendary'].indexOf(m.rarity) + (strat.likes.includes(id) ? 10 : 0) + (m.tower && !run.towers.some(t => t.type === m.tower) ? -3 : 0); }, worst = () => Run.hand(run).reduce((a, b) => (value(b) < value(a) ? b : a));
  for (let n = 0; n < 6; n++) {
    let best = -1, bv = 0;
    run.shop.forEach((r, i) => {
      if (r.sold || (!Run.canBuy(run, i) && !(r.kind === 'mut' && Run.full(run) && run.gold + Run.cardWorth(run, worst()) >= r.price))) return;
      let v = 1;
      if (r.kind === 'mut') { v = value(r.id); if (Run.full(run)) v = v > value(worst()) + 1 ? v : 0; }
      else if (r.kind === 'temper') v = 3; else if (r.kind === 'heal') v = run.hp < 10 ? 9 : 0; else v = 2;
      if (v < 9 && r.price > run.gold * (n ? 0.2 : 0.45)) return;
      if (v > bv) { bv = v; best = i; }
    });
    if (best < 0) return;
    if (run.shop[best].kind === 'mut' && Run.full(run)) Run.sellCard(run, worst());
    Run.buyCard(run, best);
  }
}

/* the one-time skills as a player uses them: frost and the meteor when the gate is in danger, the draught when it has been hurt */
function rescue(sim) {
  OMW.Hero.auto(sim); const s = OMW.Items.stock(sim.run), I = OMW.Items, near = sim.enemies.filter(e => !e.dead && e.d > MAP.length - 3.5); if (!near.length) return;
  const heavy = near.reduce((n, e) => n + (e.boss ? 9 : e.def.leak), 0);
  if (s.meteor > 0 && heavy >= 3) I.use(sim, 'meteor', near[0].x, near[0].y); else if (s.reinforce > 0 && heavy >= 3) I.use(sim, 'reinforce', near[0].x, near[0].y);
  if (s.freeze > 0 && heavy >= 4 && !near.some(e => e.frozen > 0)) I.use(sim, 'freeze');
  if (sim.run.hp <= sim.run.maxHp - 5) I.use(sim, 'heal');
}

function play(name, seed, opts = {}) {
  const strat = STRATEGIES[name];
  const run = Run.create(strat.commander, seed, opts.map || 'lagoon');
  run.level = opts.level || 'pro';
  if (opts.mode || opts.perks) OMW.Perks.equip(run, opts.mode, OMW.Perks[opts.perks] ? OMW.Perks[opts.perks]() : opts.perks);
  if (opts.gifts !== false) { const s = OMW.Items.stock(run); run.gold += s.coins * OMW.ITEMS.coins.gold; s.coins = 0; }
  const log = [];
  let stats = { maxChain: 0, time: 0, maxBudgetDrop: 0 };
  while (run.wave <= (opts.maxWave || 20)) {
    choose(run, strat);
    shop(run, strat);
    const diff = typeof opts.diff === 'function' ? opts.diff(run) : opts.diff || 'normal';
    const sim = new Sim(run);
    OMW.Hero.autoTrain(run);
    run.phase = 'combat';
    sim.startWave(diff);
    sim.resolve(opts.gifts === false ? OMW.Hero.auto : rescue);
    if (sim.active) throw new Error('wave did not terminate: ' + name + ' ' + seed + ' w' + run.wave);
    stats.maxBudgetDrop = Math.max(stats.maxBudgetDrop, sim.bus.dropped);
    log.push({ wave: run.wave, t: Math.round(sim.time), leaks: sim.stats.leaks, hp: run.hp, gold: Math.round(run.gold), towers: run.towers.length, chain: sim.stats.maxChain });
    Run.finishWave(run, sim);
    if (run.phase === 'over') return { win: false, wave: log.length, run, log, stats };
    if (run.phase === 'won') { if (!opts.endless) return { win: true, wave: 20, run, log, stats }; Run.goEndless(run); }
  }
  return { win: true, wave: run.wave - 1, run, log, stats };
}
module.exports = { OMW, STRATEGIES, play, spot, shop, choose };
