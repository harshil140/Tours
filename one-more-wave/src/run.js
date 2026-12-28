'use strict';
/* Run state and every between-wave rule: economy, placement, upgrades, fusion, rewards, persistence. */
(function () {
  const { MAP, TOWERS, FUSIONS, MUT, MUTATIONS, COMMANDERS, DIFFICULTIES, safe } = OMW;
  const RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };

  const Run = {
    create(commander, seed, map) {
      seed = seed === undefined ? Math.floor(Math.random() * 1e9) : seed >>> 0;
      const run = {
        v: OMW.VERSION, seed, commander, map: OMW.useMap(map).id, daily: null, wave: 1, hp: 20, maxHp: 20, gold: 150, towers: [], muts: {}, invested: 0,
        nextId: 1, phase: 'build', shop: null, rerolls: 0, endless: false, diff: 'normal', tokens: [], rng: OMW.hash('rw' + seed),
        totals: { dmg: 0, kills: 0, gold: 0, crits: 0, maxChain: 0, leaks: 0, syn: 0, time: 0 }, report: null
      };
      const c = COMMANDERS[commander];
      const spot = Run.bestSpot(run, c.starter);
      run.towers.push(Run.newTower(run, c.starter, spot.x, spot.y, 0));
      return run;
    },
    /* the same seed, commander and map for everyone on a given date */
    daily(date) {
      const rng = new OMW.Rng(OMW.hash('daily:' + date));
      const commander = rng.pick(Object.keys(COMMANDERS)), map = rng.pick(OMW.LANDS).id;
      const run = Run.create(commander, rng.int(1e9), map);
      run.daily = date;
      return run;
    },
    newTower(run, type, x, y, spent) {
      return { id: run.nextId++, type, x, y, a: 0, b: 0, emp: 0, perm: 0, spent: spent || TOWERS[type].cost, target: TOWERS[type].target, dealt: 0, kills: 0, fusion: 0 };
    },
    towerAt(run, x, y) { return run.towers.find(t => t.x === x && t.y === y) || null; },
    /* towers whose ground would overlap a new one at x, y */
    crowd(run, x, y, self) { return run.towers.filter(t => t !== self && Math.hypot(t.x - x, t.y - y) < OMW.SPACE - 1e-6); },
    canPlace(run, x, y, self) { OMW.useMap(run.map); return MAP.isOpen(x, y) && !Run.crowd(run, x, y, self).length; },
    /* the free spot nearest to a point, within `far` tiles */
    nearest(run, x, y, far = 99, self) { OMW.useMap(run.map); let best = null, bd = far; for (const [a, b] of MAP.sites) { const d = Math.hypot(a - x, b - y); if (d < bd && !Run.crowd(run, a, b, self).length) { bd = d; best = { x: a, y: b }; } } return best; },
    bestSpot(run, type) {
      const d = TOWERS[type];
      OMW.useMap(run.map);
      let best = null, bv = -1e9;
      for (const [x, y] of MAP.sites) {
        if (!Run.canPlace(run, x, y)) continue;
        const near = run.towers.filter(t => OMW.linked(t, { x, y })).length;
        const v = MAP.worth(x, y, d, run.towers, run.wave) + near * 0.6 - Math.abs(x - (MAP.cols - 1) / 2) * 0.01;
        if (v > bv) { bv = v; best = { x, y }; }
      }
      return best;
    },

    /* ---------- economy ---------- */
    price(run, type) {
      if (run.tokens.includes(type) || run.grants > 0) return 0;
      const owned = run.towers.filter(t => t.type === type).length;
      return Math.round(TOWERS[type].cost * (1 + 0.22 * owned) / 5) * 5;
    },
    buy(run, type, x, y) {
      if (!OMW.BASE_TOWERS.includes(type) || !Run.canPlace(run, x, y)) return null;
      const cost = Run.price(run, type);
      if (run.gold < cost) return null;
      run.gold -= cost;
      const i = run.tokens.indexOf(type);
      if (i >= 0) run.tokens.splice(i, 1); else if (run.grants > 0) run.grants--;
      const t = Run.newTower(run, type, x, y, cost || TOWERS[type].cost);
      run.towers.push(t);
      return t;
    },
    move(run, t, x, y) {
      if (run.phase === 'combat' || !Run.canPlace(run, x, y, t)) return false;
      t.x = x; t.y = y; delete t.post; return true;
    },
    /* Paths: either may reach tier 3, the other then stops at tier 1. */
    upgradeInfo(run, t, p) {
      const def = TOWERS[t.type];
      if (p === 'emp') {
        const ready = def.fused || t.a + t.b >= 4;
        if (!ready || t.emp >= 8) return null;
        return { name: 'Empower ' + (t.emp + 1), desc: '+35% damage (multiplies)', cost: Run.thrift(run, 160 * Math.pow(1.6, t.emp)) };
      }
      if (!def.paths[p]) return null;
      const tier = p ? t.b : t.a, other = p ? t.a : t.b;
      if (tier >= 3) return { max: true };
      if (tier >= 1 && other >= 2) return { locked: true, name: def.paths[p].tiers[tier].name };
      const u = def.paths[p].tiers[tier], cost = Run.thrift(run, u.cost); return cost === u.cost ? u : Object.assign({}, u, { cost });
    },
    thrift: (run, cost) => Math.round(cost * (1 - OMW.Perks.of(run, 'builder'))),
    haggle: (run, cost) => Math.round(cost * (1 - OMW.Perks.of(run, 'haggle')) / 5) * 5,
    upgrade(run, t, p) {
      const u = Run.upgradeInfo(run, t, p);
      if (!u || u.max || u.locked || run.gold < u.cost) return false;
      run.gold -= u.cost; t.spent += u.cost;
      if (p === 'emp') t.emp++; else if (p) t.b++; else t.a++;
      return true;
    },
    sellValue(run, t) { return Math.round(t.spent * (run.muts.recycling ? 0.9 : 0.7)); },
    sell(run, t) {
      const i = run.towers.indexOf(t);
      if (i < 0) return null;
      run.towers.splice(i, 1);
      run.gold = safe(run.gold + Run.sellValue(run, t));
      let heir = null;
      if (run.muts.recycling && run.towers.length) {
        const adj = Run.inReach(run, t);
        heir = (adj.length ? adj : run.towers).reduce((a, b) => (b.spent > a.spent ? b : a));
        heir.perm = Math.min(6, heir.perm + t.perm + 0.25 * (t.a + t.b + t.emp * 2 + t.fusion) * 0.5);
      }
      return { heir };
    },

    /* ---------- links ---------- */
    /* the range circle a tower is drawn with, from what it is, its upgrades, its ground and the few things that lengthen it */
    /* every upgrade widens the circle by 5%; a fused tower keeps what its two halves had */
    widen(t) { return 1 + OMW.GROW * ((t.a || 0) + (t.b || 0) + (t.emp || 0) + (TOWERS[t.type].fused ? 2 : 0)); },
    reach(run, t) {
      const d = TOWERS[t.type]; let r = d.range; [t.a || 0, t.b || 0].forEach((n, p) => { for (let i = 0; i < n; i++) r += d.paths[p].tiers[i].mod.range || 0; });
      r += OMW.COMMANDERS[run.commander].far || 0; if (run.muts.isolation && !run.towers.some(o => o.id !== t.id && OMW.linked(o, t))) r += .5;
      return r * Run.widen(t) * (1 + OMW.Perks.of(run, 'reach')) * (r && MAP.high(t.x, t.y) ? 1 + MAP.HIGH : 1);
    },
    inReach(run, t) { const r = Math.max(OMW.LINK, Run.reach(run, t)) + 1e-6; return run.towers.filter(o => o.id !== t.id && OMW.apart(o, t) <= r); },
    /* do two towers link? They stand side by side, or inside each other's range. The one rule for the links on the board (sim.pairs) and for those shown before a tower is placed (previewLinks) */
    linkedPair(run, a, b) { const d = OMW.apart(a, b) - 1e-6; return d <= OMW.LINK || (d <= Run.reach(run, a) && d <= Run.reach(run, b)); },
    /* a pair can fuse when either one's range holds the other */
    paired(run, a, b) { return OMW.apart(a, b) <= Math.max(OMW.LINK, Run.reach(run, a), Run.reach(run, b)) + 1e-6; },

    /* ---------- fusion ---------- */
    fusionOptions(run, t) {
      const out = [];
      for (const f of FUSIONS) {
        if (t.type !== f.a && t.type !== f.b) continue;
        const need = t.type === f.a ? f.b : f.a;
        const partners = run.towers.filter(o => o.type === need);
        const adjacent = partners.filter(o => Run.paired(run, o, t));
        const partner = adjacent.sort((a, b) => (b.a + b.b) - (a.a + a.b))[0] || null;
        const selfOk = t.a + t.b >= OMW.level(run).tiers;
        const partnerOk = !!partner && partner.a + partner.b >= OMW.level(run).tiers;
        out.push({
          recipe: f, need, partner, selfOk, partnerOk, adjacent: !!partner, owned: partners.length > 0,
          gold: run.gold >= OMW.FUSION_COST, ready: selfOk && partnerOk && run.gold >= OMW.FUSION_COST
        });
      }
      return out;
    },
    fuse(run, t, result) {
      const o = Run.fusionOptions(run, t).find(f => f.recipe.result === result);
      if (!o || !o.ready) return null;
      const p = o.partner;
      run.gold -= OMW.FUSION_COST;
      const n = Run.newTower(run, result, t.x, t.y, t.spent + p.spent + OMW.FUSION_COST);
      n.fusion = t.a + t.b + p.a + p.b;
      n.perm = Math.min(6, t.perm + p.perm);
      n.emp = t.emp + p.emp;
      n.dealt = t.dealt + p.dealt; n.kills = t.kills + p.kills;
      run.towers = run.towers.filter(q => q !== t && q !== p);
      run.towers.push(n);
      return n;
    },

    /* ---------- synergy preview ---------- */
    previewLinks(run, type, x, y, ignoreId) {
      const links = [];
      const self = { a: 0, b: 0, ...(run.towers.find(t => t.id === ignoreId) || {}), id: ignoreId === undefined ? -1 : ignoreId, type, x, y };
      const mine = Run.reach(run, self), ley = run.muts.ley_lines, me = TOWERS[type], close = run.towers.some(t => t.id !== self.id && OMW.linked(t, self));
      const say = (tower, text, kind) => links.push({ tower, text, kind }), then = { ...run, towers: run.towers.filter(o => o.id !== self.id).concat(self) };
      const share = n => +(OMW.INSPIRE * 100 / (1 << n)).toFixed(1); let lords = 0; /* each further fused tower gives half as much as the one before (Sim.inspired) */
      for (const o of run.towers) {
        if (o.id === self.id) continue;
        if (Run.linkedPair(then, self, o)) say(o, '', 'link'); /* no words, only the line */
        const far = OMW.apart(o, self), out = ley || far <= Math.max(OMW.LINK, mine) + 1e-6, into = ley || far <= Math.max(OMW.LINK, Run.reach(run, o)) + 1e-6; if (!out && !into) continue; /* out: I reach it; into: it reaches me */
        const od = TOWERS[o.type];
        const f = FUSIONS.find(f => (f.a === type && f.b === o.type) || (f.b === type && f.a === o.type));
        if (f && Run.paired(run, o, self)) say(o, 'Fusion: ' + TOWERS[f.result].name, 'fusion');
        if (into && od.fused && me.dmg && !me.fused) say(o, 'Inspired by ' + od.name + ': +' + share(lords++) + '% damage', 'buff');
        if (out && me.fused && od.dmg && !od.fused) say(o, 'Inspires ' + od.name + ': +' + share(run.towers.filter(q => q.id !== self.id && q.id !== o.id && TOWERS[q.type].fused && (ley || OMW.apart(q, o) <= Math.max(OMW.LINK, Run.reach(run, q)) + 1e-6)).length) + '% damage', 'buff');
        if (into && od.kind === 'pulse') say(o, od.name + ' hastes this tower', 'buff');
        if (out && me.kind === 'pulse' && od.kind !== 'pulse') say(o, 'Hastes a tower', 'buff');
        if (into && (o.type === 'reactor' || o.type === 'overload') && type !== 'reactor') say(o, 'Feeds energy to ' + od.name, 'energy');
        if (out && type === 'reactor' && o.type !== 'reactor') say(o, 'Powered by a tower', 'energy');
        if (out && run.muts.resonance && me.kind === 'mortar') say(o, 'Siege Choir charge', 'buff');
        if (into && run.muts.resonance && od.kind === 'mortar') say(o, 'Charges ' + od.name, 'buff');
        if (out && run.commander === 'engineer') say(o, 'Grid: +4% attack speed', 'buff');
        if (out && run.muts.kinship && o.type !== type) say(o, 'Elemental Kinship', 'buff');
      }
      if (run.muts.isolation) say(null, close ? 'Hermit\'s Oath is lost here' : 'Hermit\'s Oath: 2x damage', close ? 'warn' : 'buff');
      return links;
    },
    /* Strategic notes for a tower type, given what the player already owns. */
    comboNotes(run, type) {
      const def = TOWERS[type], notes = [];
      const has = tag => run.towers.some(t => TOWERS[t.type].tags.includes(tag));
      for (const id in run.muts) {
        const m = MUT[id];
        if (m && (m.tower === type || m.tags.some(g => def.tags.includes(g)))) notes.push('Works with ' + m.name);
      }
      for (const f of FUSIONS) if (f.a === type || f.b === type) {
        const other = f.a === type ? f.b : f.a;
        notes.push('Fuses with ' + TOWERS[other].name + ' into ' + TOWERS[f.result].name);
      }
      if (type === 'frost' && has('poison')) notes.push('Slowed enemies stay in your poison longer');
      if (type === 'venom' && has('frost')) notes.push('Your Frost holds enemies while poison works');
      if (type === 'reactor' && run.towers.length >= 3) notes.push('Place among fast attackers');
      return notes;
    },

    /* ---------- waves & rewards ---------- */
    /* is this run rich enough to wake them? Remembered in run.rich, for good. run.gift: purse gold not spent yet; whatever is spent is the player's own first */
    wealth(run) { if (!OMW.level(run).wealth) return false; const W = OMW.WEALTH; run.gift = Math.min(run.gift || 0, run.gold); if (!run.rich && (run.gold - run.gift >= W.held || Run.earned(run) >= W.earned)) run.rich = true; return !!run.rich; },
    earned(run) { return run.earned === undefined ? (run.earned = run.totals && run.totals.gold || 0) : run.earned; },
    rnd(run) { const r = new OMW.Rng(run.rng); const v = r.next(); run.rng = r.s; return v; },
    finishWave(run, sim) {
      const s = sim.stats, T = run.totals;
      const dmg = Object.values(s.dmgByType).reduce((a, b) => a + b, 0);
      const syn = Object.values(s.syn).reduce((a, b) => a + b, 0);
      T.dmg = safe(T.dmg + dmg); T.kills += s.kills; T.gold = safe(T.gold + s.gold); T.crits += s.crits; T.leaks += s.leaks; T.syn += syn; T.time += s.duration;
      T.maxChain = Math.max(T.maxChain, s.maxChain);
      const towers = Object.entries(s.dmgByTower).map(([id, r]) => ({ id: +id, type: r.type, dmg: r.dmg })).sort((a, b) => b.dmg - a.dmg);
      run.report = { wave: sim.wave, diff: sim.diffId, towers, types: s.dmgByType, total: dmg, crits: s.crits, gold: s.gold, syn: s.syn, synTotal: syn, maxChain: s.maxChain, kills: s.kills, leaks: s.leaks, hpLost: s.hpLost, hero: { dmg: s.heroDmg, kills: s.heroKills }, bonus: sim.bonus || 0, duration: s.duration, lost: sim.lost };
      if (!sim.lost) { OMW.Hero.learn(run, sim); if (sim.wave % 5 === 0) { OMW.Items.refill(run); run.hp = Math.min(run.maxHp, run.hp + OMW.Perks.of(run, 'mend')); } }
      for (const t of run.towers) delete t._pmax, delete t._bmax;
      /* some lands learn: whatever did more than half the damage works less well next wave. The crown also pays for a new tower now and then */
      const land = OMW.mapDef(run.map), worst = Object.entries(s.dmgByType).sort((a, b) => b[1] - a[1])[0];
      const known = run.learn; run.learn = land.learns && sim.wave > 2 && worst && worst[1] > dmg * OMW.modeOf(run).share ? worst[0] : null; run.learnN = run.learn ? (run.learn === known ? (run.learnN || 1) + 1 : 1) : 0;
      if (land.grants && land.grants.includes(sim.wave)) run.grants = (run.grants || 0) + 1;
      if (sim.lost) { run.phase = 'over'; return; }
      if (sim.wave === OMW.WIN_WAVE && !run.endless) { run.phase = 'won'; return; }
      run.diff = sim.diffId;
      Run.nextWave(run);
    },
    /* ---------- the shop ---------- cards for gold, a fresh random choice after every wave, never one that is in the hand. A hand holds OMW.level(run).hand cards; each can be sold for what it cost */
    nextWave(run) { run.wave++; run.phase = 'build'; run.rerolls = 0; run.taken = {}; Run.stock(run); },
    stock(run) {
      const boss = (run.wave - 1) % 5 === 0;
      run.shop = Run.rollCards(run, run.diff, run.diff === 'nightmare' ? 5 : 4);
      for (const c of run.shop) c.price = Run.cardPrice(run, c);
      if (boss && (run.diff === 'nightmare' || OMW.Perks.of(run, 'patron')) && !run.rerolls) run.shop[0].price = 0;
    },
    cardPrice(run, c) {
      const base = c.kind === 'mut' ? OMW.level(run).price[MUT[c.id].rarity] : c.kind === 'token' ? TOWERS[c.type].cost * 0.65 : c.kind === 'heal' ? 45 : 95;
      return Run.haggle(run, base * (c.kind === 'token' ? 1 : 1 + 0.045 * (run.wave - 2)));
    },
    canBuy(run, i) { const c = run.shop && run.shop[i]; return !!c && !c.sold && run.phase === 'build' && run.gold >= c.price && !(c.kind === 'temper' && !run.towers.length) && !(c.kind === 'mut' && Run.full(run)); }, /* a full hand buys no card until one is sold */
    hand(run) { return Object.keys(run.muts).filter(id => MUT[id]); },
    full(run) { return Run.hand(run).length >= OMW.level(run).hand; },
    /* what a card gives back: exactly what was paid for it (a free one gives nothing; saves from before the hand was limited did not note it) */
    cardWorth(run, id) { const p = run.paid && run.paid[id]; return p >= 0 ? p : OMW.level(run).price[MUT[id].rarity]; },
    sellCard(run, id) {
      if (run.phase !== 'build' || !run.muts[id] || !MUT[id]) return false;
      run.gold += Run.cardWorth(run, id); for (let n = run.muts[id]; n > 0; n--) if (MUT[id].drop) MUT[id].drop(run);
      delete run.muts[id]; if (run.paid) delete run.paid[id]; return true;
    },
    buyCard(run, i) {
      if (!Run.canBuy(run, i)) return false;
      const r = run.shop[i]; run.gold -= r.price; r.sold = true;
      if (r.kind === 'mut') { (run.paid = run.paid || {})[r.id] = r.price; run.muts[r.id] = (run.muts[r.id] || 0) + 1; if (MUT[r.id].take) MUT[r.id].take(run); }
      else if (r.kind === 'heal') run.hp = Math.min(run.maxHp, run.hp + r.amount);
      else if (r.kind === 'token') run.tokens.push(r.type);
      else { const t = run.towers.reduce((a, b) => (b.spent > a.spent ? b : a)); t.perm = Math.min(6, t.perm + 0.35); }
      return true;
    },
    /* one-time skills over the same counter: cheap, but only a few of each per visit, and the bag holds only so many */
    itemPrice(run, id) { return Run.haggle(run, OMW.ITEMS[id].price * (1 + 0.04 * (run.wave - 2))); },
    itemLeft(run, id) { return Math.max(0, OMW.ITEMS[id].shelf - ((run.taken || {})[id] || 0)); },
    itemFull(run, id) { return OMW.Items.stock(run)[id] >= OMW.Items.most(id, run); },
    canBuyItem(run, id) { return !!OMW.ITEMS[id] && OMW.ITEMS[id].price > 0 && run.phase === 'build' && !!run.shop && Run.itemLeft(run, id) > 0 && !Run.itemFull(run, id) && run.gold >= Run.itemPrice(run, id); },
    buyItem(run, id) {
      if (!Run.canBuyItem(run, id)) return false;
      run.gold -= Run.itemPrice(run, id); OMW.Items.stock(run)[id]++; run.taken = Object.assign({}, run.taken, { [id]: ((run.taken || {})[id] || 0) + 1 }); return true;
    },
    /* how often each rarity lies on the counter: epics and legendaries are a treat. They grow with the waves, with the risk taken and with Good Fortune */
    odds(run, diffId) {
      const d = DIFFICULTIES[diffId].rarity, w = Math.min(run.wave, 30), luck = 1 + OMW.Perks.of(run, 'fortune');
      return { common: Math.max(20, 64 - 1.3 * w) * Math.max(0.2, 1 - 0.22 * d), rare: 29 + 0.6 * w, epic: (2.5 + 0.4 * w) * (1 + 0.5 * d) * luck, legendary: (0.1 + 0.09 * w) * (1 + 0.5 * d) * luck };
    },
    rollCards(run, diffId, count) {
      const weights = Run.odds(run, diffId);
      const commander = COMMANDERS[run.commander];
      const owned = new Set(run.towers.map(t => t.type));
      const taken = new Set();
      const out = [];
      const pickMut = minRank => {
        /* the rarity is drawn first, then a card of that rarity that suits the towers and the commander */
        const left = MUTATIONS.filter(m => !run.muts[m.id] && !taken.has(m.id) && RANK[m.rarity] >= minRank), kinds = Object.keys(RANK).filter(k => left.some(m => m.rarity === k));
        if (!left.length) return null;
        let q = Run.rnd(run) * kinds.reduce((a, k) => a + weights[k], 0), kind = kinds[0]; for (const k of kinds) { kind = k; if ((q -= weights[k]) <= 0) break; }
        const pool = left.filter(m => m.rarity === kind);
        const ws = pool.map(m => {
          let v = 1;
          if (m.tower) v *= owned.has(m.tower) ? 2.2 : 0.08;
          if (m.tags.some(g => commander.tags.includes(g))) v *= 1.5;
          if (m.tags.some(g => run.towers.some(t => TOWERS[t.type].tags.includes(g)))) v *= 1.4;
          return v;
        });
        let r = Run.rnd(run) * ws.reduce((a, b) => a + b, 0);
        for (let i = 0; i < pool.length; i++) if ((r -= ws[i]) <= 0) return pool[i];
        return pool[pool.length - 1];
      };
      const floor = diffId === 'nightmare' ? 2 : 0;
      for (let i = 0; i < count; i++) {
        const min = i === 0 && diffId === 'elite' ? 2 : floor;
        /* the last slot is sometimes something practical instead of a mutation */
        if (i === count - 1 && diffId !== 'nightmare' && Run.rnd(run) < 0.4) {
          const opts = [{ kind: 'temper' }];
          const types = OMW.BASE_TOWERS.filter(t => !owned.has(t));
          if (types.length) opts.push({ kind: 'token', type: types[Math.floor(Run.rnd(run) * types.length)] });
          if (run.hp < run.maxHp - 3) opts.push({ kind: 'heal', amount: 6 }, { kind: 'heal', amount: 6 });
          out.push(opts[Math.floor(Run.rnd(run) * opts.length)]);
          continue;
        }
        const m = pickMut(min) || pickMut(0);
        if (m) { taken.add(m.id); out.push({ kind: 'mut', id: m.id }); }
        else if (!out.some(c => c.kind === 'temper')) out.push({ kind: 'temper' });
      }
      return out;
    },
    rerollCost(run) { return Math.round((15 + run.wave * 2 + run.rerolls * 25) * (1 - OMW.Perks.of(run, 'haggle'))); },
    reroll(run) {
      const c = Run.rerollCost(run);
      if (run.phase !== 'build' || !run.shop || run.gold < c) return false;
      run.gold -= c; run.rerolls++; Run.stock(run);
      return true;
    },
    goEndless(run) { if (run.phase !== 'won') return; run.endless = true; run.diff = run.report.diff; Run.nextWave(run); },

    /* ---------- persistence ---------- */
    /* the same day once more: `text` is the run as it stood when the day began. Only the gems stay as they are, for they are in the account already */
    retry(text, run) { const old = text && Run.deserialize(text); if (old && run && run.seed === old.seed) { old.gems = run.gems; if (run.gemWave) old.gemWave = run.gemWave; } return old; },
    serialize(run) { return JSON.stringify(run, (k, v) => (k[0] === '_' ? undefined : v)); },
    deserialize(text) {
      try {
        const run = JSON.parse(text);
        if (!run || !(run.v >= 1 && run.v <= OMW.VERSION) || !COMMANDERS[run.commander] || !Array.isArray(run.towers)) return null;
        if (run.map && !OMW.MAPS.some(m => m.id === run.map)) return null; /* its battlefield is gone */
        run.map = OMW.useMap(run.map).id;
        if (!run.towers.every(t => TOWERS[t.type])) return null;
        /* older versions played on other boards: each tower moves to the nearest free ground */
        if (run.v >= 3 && !MAP.big && run.towers.every(t => MAP.isOpen(t.x, t.y))) run.v = OMW.VERSION;
        if (run.v < OMW.VERSION) {
          const wide = MAP.big ? [12, 16, 22, 32, 32][run.v - 1] : [12, 16, 22, 22, 22][run.v - 1], tall = MAP.big ? [7, 9, 8, 16, 16][run.v - 1] : [7, 9, 8, 8, 8][run.v - 1];
          const taken = [], all = run.towers; run.towers = taken;
          for (const t of all) {
            const best = Run.nearest(run, t.x * (MAP.cols - 1) / (wide - 1), t.y * (MAP.rows - 1) / (tall - 1));
            if (!best) { run.gold += t.spent; continue; } /* no room left: its price comes back */
            t.x = best.x; t.y = best.y; delete t.post; taken.push(t);
          }
          delete run.hero; run.v = OMW.VERSION;
        }
        if (!run.towers.every(t => MAP.inBounds(t.x, t.y))) return null;
        if (!(run.wave >= 1) || !(run.hp >= 0) || !(run.gold >= 0)) return null;
        if (run.phase === 'combat') run.phase = 'build';
        if (run.phase === 'reward') { run.gold += 60 + 6 * run.wave; Run.nextWave(run); } /* saved while a free card was on offer, before there was a shop */
        delete run.rewards; delete run.picks; delete run.owed;
        return run;
      } catch (e) { return null; }
    }
  };
  OMW.Run = Run;
})();
