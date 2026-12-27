'use strict';
/* === the commander on the field === DOM-free and deterministic like the rest of the simulation.
   The hero stands wherever the player sends them, walks there across country (MAP.route), blocks and strikes
   whoever comes near, and has two powers. run.hero is the spot: { x, y }.
   Damage is measured in `u`, which grows with the health of the wave, so the hero never falls behind. */
(function () {
  const { safe } = OMW, MAP = OMW.MAP;
  const push = (sim, e, n) => { if (e.boss) n *= 0.25; sim.shove(e, n, 0.6); e.reelT = 2; };
  const towers = (sim, h, r) => sim.run.towers.filter(t => (t.x - h.x) ** 2 + (t.y - h.y) ** 2 <= r * r);
  const boost = (sim, h, r, dur, rate, dmg) => { for (const t of towers(sim, h, r)) { const q = sim.rt(t); q.boost = Math.max(q.boost, dur); q.boostRate = Math.max(q.boostRate, rate); q.boostDmg = Math.max(q.boostDmg, dmg); sim.fx('arc', { x: h.x, y: h.y, x2: t.x, y2: t.y, c: sim.commander.color }); } };
  const raise = (sim, d, dmg) => { if (sim.minions.length >= 40) return; const at = MAP.progress(d), m = { d: Math.max(MAP.start(at.lane) + 0.5, at.d), lane: at.lane, x: 0, y: 0, hero: true, tower: { type: 'bone' }, dmg, ex: { radius: 0.8 }, moth: true }; MAP.pos(m.d, m, m.lane); sim.minions.push(m); };
  const ROCKETS = OMW.ROCKETS = [[0, 0], [0.62, 0.26], [-0.58, -0.24], [0.4, -0.5], [-0.42, 0.52], [0.05, 0.1]]; /* where each one comes down */
  /* aim: the player taps a spot; otherwise it happens around the hero. art: picture for the button and the flash */
  OMW.HEROES = {
    /* the dragon: her breath turns from fire to poison to frost (`touch`: what an ordinary blow leaves behind, n counts the blows) */
    alchemist: { might: 1.05, range: 2.4, touch(sim, h, e, u, n) { if (n % 3 === 0) sim.applyBurn(e, 1, u * 0.05, null, true); else if (n % 3 === 1) sim.applyPoison(e, 1, u * 0.02, null, 4, true); else sim.applyChill(e, 0.3, null, 9, 0.5); }, powers: [
      { name: 'Dragonfire Pass', art: 'i_dragonfire', cd: 20, aim: true, r: 1.6, fly: 0.8, desc: 'She sweeps over the road and leaves it burning for 4 seconds.', cast(sim, h, x, y, u) { h.pools.push({ x, y, r: this.r, t: 4, next: 0.5, u: u * 0.14 }); for (const e of sim.enemiesNear(x, y, this.r)) { sim.applyBurn(e, 3, u * 0.05, null, true); sim.damage(e, u * 1.7, { type: 'fire', hero: true }); } } },
      { name: 'Three Breaths', art: 'i_threebreaths', cd: 34, r: 2.6, desc: 'Fire, poison and frost whirl around her: every enemy near you burns, sickens and slows.', cast(sim, h, x, y, u, k) { for (const e of sim.enemiesNear(h.x, h.y, this.r)) { sim.applyPoison(e, Math.max(2, Math.min(5, Math.ceil(e.poisonN / 4))), u * 0.03, null, 6, true); sim.applyBurn(e, Math.max(2, Math.min(5, Math.ceil(e.burnN / 4))), Math.max(e.burnDps, u * 0.04), null, true); sim.applyChill(e, 0.4 + 0.05 * k, null, 4, 0.8); } } }] },
    /* the storm golem: slow stone fists, and lightning in the rock */
    engineer: { powers: [
      { name: 'Crystal Storm', art: 'i_crystalstorm', cd: 20, aim: true, r: 1.4, fly: 0.6, desc: 'Storm crystals burst out of the road. Their lightning stops everyone there for 1.5 seconds.', cast(sim, h, x, y, u) { for (const e of sim.enemiesNear(x, y, this.r)) { sim.fx('bolt', { x, y, x2: e.x, y2: e.y, c: '#7fd8ff' }); if (!e.boss) e.holdT = Math.max(e.holdT, 1.5); sim.damage(e, u * 2.4, { type: 'lightning', hero: true }); } } },
      { name: 'Overcharge', art: 'i_overcharge', cd: 34, r: 2.6, desc: 'Its heart blazes: towers near it attack twice as fast for 7 seconds.', cast(sim, h, x, y, u, k) { boost(sim, h, this.r, 7 + k, 1 + 0.15 * k, 0); } }] },
    merchant: { powers: [
      { name: 'Golden Dive', art: 'i_goldendive', cd: 20, aim: true, r: 1.4, fly: 0.8, desc: 'She dives on them with both talons. Survivors are marked and pay extra when they fall.', cast(sim, h, x, y, u) { for (const e of sim.enemiesNear(x, y, this.r)) { e.mark = Math.max(e.mark, 8); e.markGold = Math.max(e.markGold, 3); } sim.explode({ x, y, radius: this.r, dmg: u * 2.6, delay: 0, hero: true, bare: true }); } },
      { name: 'Wings of Gold', art: 'i_goldwings', cd: 34, r: 2.6, desc: 'Her golden feathers bless the towers near her: 60% more damage for 6 seconds.', cast(sim, h, x, y, u, k) { boost(sim, h, this.r, 6 + k, 0, 0.6 + 0.15 * k); } }] },
    marshal: { might: 1.7, powers: [
      { name: 'Rocket Rain', art: 'i_rockets', cd: 20, aim: true, r: 1.3, fly: 0.5, desc: 'Six small rockets rise from the shoulders and come down where you point.', cast(sim, h, x, y, u) { for (let i = 0; i < 6; i++) { const [a, b] = ROCKETS[i]; sim.explode({ x: x + a, y: y + b, radius: 1, dmg: u * 0.95, delay: i * 0.11, hero: true, soft: true, color: '#ff9a3a' }); } } },
      { name: 'Fortress Mode', art: 'i_fortress', cd: 34, r: 2.2, desc: 'Locks down: every enemy near you is stopped for 3 seconds while the Titan repairs itself.', cast(sim, h, x, y, u, k) { h.hp = 1; for (const e of sim.enemiesNear(h.x, h.y, this.r)) if (!e.boss) e.holdT = Math.max(e.holdT, 3 + 0.6 * k); } }] },
    /* the phoenix: `rise` is what happens when she returns from her ashes */
    sunpriest: { range: 2.2, rise(sim, h, u) { for (const e of sim.enemiesNear(h.x, h.y, 1.6)) { sim.applyBurn(e, 4, u * 0.1, null, true); sim.damage(e, u * 1.8, { type: 'fire', hero: true }); } }, powers: [
      { name: 'Unbroken Flame', art: 'i_unbrokenflame', cd: 20, aim: true, r: 1.4, fly: 0.25, desc: 'She breathes one unbroken flame for 5 seconds. When the foe it holds falls, it leaps to the next.', cast(sim, h, x, y, u, k) { h.flame = { t: 5 + 0.5 * k, u: u * 2.2, x, y, e: null, next: 0 }; h.beat = h.flame.t; h.blow = null; } },
      { name: 'Rebirth', art: 'i_rebirth', cd: 34, r: 2.6, desc: 'Heals her. Towers near you gain 30% speed and damage for 6 seconds. If she falls, she returns in a burst of fire.', cast(sim, h, x, y, u, k) { h.hp = 1; boost(sim, h, this.r, 6 + k, 0.3 + 0.08 * k, 0.3 + 0.08 * k); } }] },
    /* shot: the painter shows what flies from them even when the foe stands close */
    tempest: { might: 1.3, range: 2.4, shot: true, powers: [
      { name: 'Whirlwind', art: 'i_whirlwind', cd: 20, aim: true, r: 1.5, desc: 'A whirlwind that throws a group back down the road.', cast(sim, h, x, y, u) { for (const e of sim.enemiesNear(x, y, this.r)) { push(sim, e, 2); sim.damage(e, u * 2.4, { type: 'wind', hero: true }); } } },
      { name: 'The Wind Herd', art: 'i_windherd', cd: 34, r: 99, desc: 'A herd made of wind gallops over the land. Every enemy is chilled and slowed.', cast(sim, h, x, y, u, k) { for (const e of sim.enemies.slice()) if (!e.dead) sim.applyChill(e, 0.5, null, 3 + k, 1); } }] },
    necromancer: { might: 1.2, range: 2.4, shot: true, powers: [
      { name: 'Moonfall', art: 'i_moonfall', cd: 20, aim: true, r: 1.4, fly: 0.8, desc: 'A small moon grows full above them and bursts into silver.', cast(sim, h, x, y, u) { sim.explode({ x, y, radius: this.r, dmg: u * 3, delay: 0, hero: true, bare: true }); } },
      { name: 'Moonlight Swarm', art: 'i_moonlings', cd: 34, r: 1, desc: 'Six moths of moonlight fly down the road and burst on the first enemy they meet.', cast(sim, h, x, y, u, k) { const d = OMW.Hero.nearest(h.x, h.y).d; for (let i = 0; i < 6 + k; i++) raise(sim, d - i * 0.3, u * 1.1); } }] }
  };
  /* every fourth blow is the hero's own: special(sim, hero, enemy, u) on top of the normal hit */
  const near = (sim, e, r) => sim.enemiesNear(e.x, e.y, r).filter(o => o !== e && !o.dead);
  const SPECIAL = {
    alchemist: { name: 'Wide Breath', desc: 'Every 4th breath engulfs everyone around the target.', hit(sim, h, e, u) { for (const o of near(sim, e, 0.9)) sim.damage(o, u * 0.7, { type: 'fire', hero: true }); } },
    engineer: { name: 'Thunder Fist', desc: 'Every 4th punch sends lightning into three more enemies.', hit(sim, h, e, u) { for (const o of near(sim, e, 1.8).slice(0, 3)) { sim.fx('bolt', { x: e.x, y: e.y, x2: o.x, y2: o.y, c: '#7fd8ff' }); sim.damage(o, u * 0.8, { type: 'lightning', hero: true }); } } },
    merchant: { name: 'Royal Claim', desc: 'Every 4th strike marks the target: it takes more damage and pays extra gold.', hit(sim, h, e) { e.mark = Math.max(e.mark, 5); e.markGold = Math.max(e.markGold, 2); } },
    marshal: { name: 'Shockwave', desc: 'Every 4th punch sends a shockwave through everyone around the target.', hit(sim, h, e, u) { for (const o of near(sim, e, 1.1)) sim.damage(o, u * 1.1, { type: 'physical', hero: true, pierce: 5 + sim.wave }); } },
    sunpriest: { name: 'Ember Feathers', desc: 'Every 4th throw sets the target and its neighbours alight.', hit(sim, h, e, u) { for (const o of [e, ...near(sim, e, 0.9)]) sim.applyBurn(o, 3, u * 0.08, null, true); } },
    tempest: { name: 'Antler Gust', desc: 'Every 4th strike throws the target back.', hit(sim, h, e) { push(sim, e, 0.7); } },
    necromancer: { name: 'Moonling', desc: 'Every 4th strike calls up a moth of moonlight.', hit(sim, h, e, u) { raise(sim, OMW.Hero.nearest(h.x, h.y).d, u * 0.8); } }
  };
  for (const id in SPECIAL) OMW.HEROES[id].special = SPECIAL[id];

  /* the Phoenix's flame: it holds one foe until that one falls (or is gone), then takes the one nearest to where it burned. A boss takes 0.6 of it */
  const FLAME = { near: 3.5, far: 5.5, tick: 0.2 };
  function burn(sim, h, dt) {
    const f = h.flame; if ((f.t -= dt) <= 0) { h.flame = null; return; }
    if (!f.e || f.e.dead || !sim.enemies.includes(f.e)) {
      const pick = (x, y, r) => { let best = null, bd = r * r; for (const e of sim.enemies) if (!e.dead && e.out >= 0.8) { const q = (e.x - x) ** 2 + (e.y - y) ** 2; if (q < bd) { bd = q; best = e; } } return best; };
      f.e = pick(f.x, f.y, FLAME.near) || pick(h.x, h.y, FLAME.far); f.next = 0; if (!f.e) return;
    }
    const e = f.e; f.x = e.x; f.y = e.y; if (Math.abs(e.x - h.x) > 0.05) h.face = e.x < h.x ? -1 : 1;
    if ((f.next -= dt) <= 0) { f.next += FLAME.tick; sim.applyBurn(e, 1, f.u * 0.05, null, true); sim.damage(e, f.u * FLAME.tick * (e.boss ? 0.6 : 1), { type: 'fire', hero: true }); }
  }
  const BEAT = 0.8, WIND = 0.2, FLY = 0.32, SPEED = 2.5, REACH = 1.1, RESPAWN = 14, TOUGH = 5, MAXR = 3;
  const rank = (sim, i) => sim.run.heroSk[i];

  const Hero = {
    RESPAWN, MAXR,
    unit: sim => 5.4 * OMW.hpScale(sim.wave) * MAP.tough(sim.wave),
    /* the closest standing place on the road */
    nearest(x, y) {
      let d = 1, bd = 1e9;
      for (const [q, a, b] of MAP.spots) { const v = (a - x) ** 2 + (b - y) ** 2; if (v < bd - 1e-9) { bd = v; d = q; } }
      return { d, gap: Math.sqrt(bd) };
    },
    /* ---------- growth ---------- a level brings one skill point: [first power, second power, weapon, vigour], three ranks each */
    level: xp => 1 + Math.min(4 * MAXR, Math.floor(xp + 1e-6)),
    points: run => Math.max(0, Hero.level(run.heroXp) - 1 - run.heroSk.reduce((a, b) => a + b, 0)),
    train(run, i) { if (run.phase === 'combat' || !(run.heroSk[i] < MAXR) || Hero.points(run) < 1) return false; run.heroSk[i]++; return true; },
    cooldown: (run, i) => (OMW.HEROES[run.commander].powers[i].cd - 3 * run.heroSk[i]) * (1 - OMW.Perks.of(run, 'focus')),
    skills(run) {
      const def = OMW.HEROES[run.commander], sk = run.heroSk;
      return [
        { name: def.powers[0].name, art: def.powers[0].art, desc: def.powers[0].desc, next: '+30% power, 3s sooner' },
        { name: def.powers[1].name, art: def.powers[1].art, desc: def.powers[1].desc, next: 'Stronger, 3s sooner' },
        { name: def.special.name, art: 'u_swords', desc: def.special.desc, next: '+30% damage per blow' },
        { name: 'Vigour', art: 'u_heart', desc: 'Health and recovery.', next: '+35% health, back sooner' }
      ].map((s, i) => ({ ...s, rank: sk[i], max: sk[i] >= MAXR }));
    },
    /* enemies that fall near the commander teach; the whole wave at your feet is worth one level */
    fell(sim, e, info) {
      const h = sim.hero; if (h.dead || !(info.hero || (e.x - h.x) ** 2 + (e.y - h.y) ** 2 <= 9)) return;
      const was = Hero.level(sim.run.heroXp + h.xp);
      h.xp = Math.min(1, h.xp + (e.boss ? 0.3 : 1 / Math.max(8, sim.queue.length)));
      if (Hero.level(sim.run.heroXp + h.xp) > was) { h.hp = 1; sim.fx('herolevel', { x: h.x, y: h.y, c: sim.commander.color, level: was + 1 }); }
    },
    learn(run, sim) { run.heroXp = Math.min(4 * MAXR, OMW.safe(run.heroXp + sim.hero.xp + 0.35)); },

    make(run) {
      const at = run.hero; if (!at || !(at.x >= -1 && at.x <= MAP.cols && at.y >= -1 && at.y <= MAP.rows)) { const t = run.towers[0]; run.hero = MAP.pos(at >= 1 && at <= MAP.length - 1 ? at : t ? Hero.nearest(t.x, t.y).d : MAP.length / 2, {}); }
      if (!(run.heroXp >= 0)) run.heroXp = 0;
      if (!Array.isArray(run.heroSk) || run.heroSk.length !== 4 || !run.heroSk.every(v => v >= 0 && v <= MAXR)) run.heroSk = [0, 0, 0, 0];
      const h = { hero: true, id: run.commander, x: run.hero.x, y: run.hero.y, hp: 1, dead: false, respawn: 0, target: null, engaged: false, moving: false, swing: 0, beat: 0, face: 1, ready: [0, 0], casts: [], pools: [], flame: null, blow: null, blows: 0, xp: 0, pose: '', poseN: 0 };
      return h;
    },
    /* a new wave: rested, both powers ready */
    muster(sim) { Object.assign(sim.hero, { hp: 1, saved: false, dead: false, respawn: 0, target: null, engaged: false, beat: 0.3, swing: 0, ready: [0, 0], casts: [], pools: [], flame: null, blow: null, blows: 0, xp: 0 }); },
    order(sim, x, y) { sim.run.hero = MAP.stand(x, y, sim.run.towers); sim.hero.target = null; sim.hero.march = true; sim.hero.blow = null; sim.fx('heroflag', { ...sim.run.hero, c: OMW.COMMANDERS[sim.run.commander].color }); },
    act(h, pose) { h.pose = pose; h.poseN++; }, /* tells the painter to start an animation */
    /* the power is thrown now and lands FLY seconds later, when its picture arrives */
    power(sim, i, x, y) {
      const h = sim.hero, p = OMW.HEROES[h.id].powers[i];
      if (!sim.active || h.dead || h.ready[i] > 0) return false;
      if (!p.aim) { x = h.x; y = h.y; } else if (Math.abs(x - h.x) > 0.05) h.face = x < h.x ? -1 : 1;
      h.ready[i] = Hero.cooldown(sim.run, i); h.blow = null; h.beat = p.aim ? 0.5 : 0.95; /* the great pose is seen to its end */
      Hero.act(h, 'cast'); const fly = p.fly || FLY;
      sim.fx('hero', { x, y, art: p.art, r: Math.min(3, p.r), c: sim.commander.color, name: p.name, x0: h.x, y0: h.y, aim: !!p.aim, id: h.id, i, fly, own: true });
      h.casts.push({ t: fly, i, x, y });
      return true;
    },
    walk: (sim, h, goal, dt, haste) => MAP.stride(h, goal, SPEED * (haste || 1) * dt, sim.run.towers),
    /* between waves the hero only walks */
    idle(sim, dt) { const h = sim.hero; h.target = null; h.engaged = h.dead = false; if (sim.run.towers.some(t => Math.hypot(t.x - sim.run.hero.x, t.y - sim.run.hero.y) < 0.5)) sim.run.hero = MAP.stand(sim.run.hero.x, sim.run.hero.y, sim.run.towers); /* a tower was built here */ if (Hero.walk(sim, h, sim.run.hero, dt, 1.7)) h.march = false; },
    step(sim, dt) {
      const h = sim.hero, def = OMW.HEROES[h.id];
      for (let i = 0; i < 2; i++) if (h.ready[i] > 0) h.ready[i] = Math.max(0, h.ready[i] - dt);
      for (let i = h.casts.length - 1; i >= 0; i--) { const q = h.casts[i]; if ((q.t -= dt) > 0) continue; h.casts.splice(i, 1); const k = rank(sim, q.i); def.powers[q.i].cast(sim, h, q.x, q.y, Hero.unit(sim) * (1 + 0.3 * k) * (1 + sim.pk.valor), k); }
      /* ground she has set on fire keeps burning, whether she stands or not */
      for (let i = h.pools.length - 1; i >= 0; i--) { const q = h.pools[i]; if ((q.next -= dt) <= 0) { q.next += 0.5; for (const e of sim.enemiesNear(q.x, q.y, q.r)) sim.damage(e, q.u, { type: 'fire', hero: true }); } if ((q.t -= dt) <= 0) h.pools.splice(i, 1); }
      if (h.flame) { if (h.dead) h.flame = null; else burn(sim, h, dt); }
      if (h.swing > 0) h.swing -= dt;
      h.engaged = h.moving = false;
      const home = sim.run.hero;
      if (h.dead) { if ((h.respawn -= dt) > 0) return; Object.assign(h, { dead: false, hp: 1, x: home.x, y: home.y, _way: null, beat: 0.4 }); Hero.act(h, 'rise'); sim.fx('herorise', { x: h.x, y: h.y, c: sim.commander.color, id: h.id }); if (def.rise) def.rise(sim, h, Hero.unit(sim) * (1 + sim.pk.valor)); }
      /* an order to move is carried out before anything else */
      if (h.march) { if (!Hero.walk(sim, h, home, dt, 1.35)) return; h.march = false; }
      const close = e => !e.dead && !e.def.fly && !e.def.free && e.out >= 0.8 && (e.x - home.x) ** 2 + (e.y - home.y) ** 2 <= REACH * REACH;
      if (h.target && !close(h.target)) h.target = null;
      /* one each (see stepSquads): first whoever nobody fights, a boss before the rest; a boss once taken is never left to the soldiers */
      if (!h.target || (!h.target.boss && h.target.claim > 1)) {
        const first = (e, o) => !o || (e.boss ? !o.boss : !o.boss && e.d > o.d); let free = null, any = null;
        for (const e of sim.enemies) if (close(e)) { if (first(e, any)) any = e; if (!e.claim && first(e, free)) free = e; }
        const next = free || h.target || any; if (next !== h.target) { if (h.target) h.target.claim--; if (next) next.claim++; h.target = next; }
      }
      let e = h.target;
      if (e) {
        Hero.walk(sim, h, MAP.pos(Math.min(MAP.length - 0.5, e.d + 0.42), {}, e.lane), dt, 1.35);
        if ((e.x - h.x) ** 2 + (e.y - h.y) ** 2 <= 0.36) {
          h.engaged = true; if (Math.abs(e.x - h.x) > 0.02) h.face = e.x < h.x ? -1 : 1;
          e.holdT = Math.max(e.holdT, 0.1); /* a boss stops too, and only goes on over a beaten commander */
          if (!(e.frozen > 0)) h.hp -= (e.boss ? OMW.BOSS_SMITE : 0.3 + 0.15 * e.def.leak) * sim.diff.bite * dt / OMW.BREATH / (TOUGH * (1 + 0.35 * rank(sim, 3)) * (1 + sim.pk.vigour));
          if (h.hp <= 0 && sim.pk.legend && !h.saved) { h.saved = true; h.hp = 1; Hero.act(h, 'rise'); sim.fx('herorise', { x: h.x, y: h.y, c: sim.commander.color }); }
          if (h.hp <= 0) { Object.assign(h, { dead: true, respawn: RESPAWN - 2 * rank(sim, 3) - sim.pk.return, target: null, engaged: false, blow: null, casts: [], flame: null }); sim.fx('herofall', { x: h.x, y: h.y, id: h.id, face: h.face, c: sim.commander.color }); sim.fx('label', { x: h.x, y: h.y, text: 'Commander down' }); return; }
        }
      } else { Hero.walk(sim, h, home, dt); h.hp = Math.min(1, h.hp + 0.12 * dt); }
      /* the weapon lands a moment after the swing begins */
      if (h.blow && (h.blow.t -= dt) <= 0) {
        const b = h.blow, o = b.e; h.blow = null;
        if (!o.dead && (b.far || (o.x - h.x) ** 2 + (o.y - h.y) ** 2 <= 1)) {
          const u = Hero.unit(sim) * (def.range ? 0.8 : 1) * (def.might || 1) * (1 + 0.3 * rank(sim, 2)) * (1 + sim.pk.valor), big = ++h.blows % 4 === 0;
          sim.fx('herohit', { x: o.x, y: o.y, face: h.face, id: h.id, c: sim.commander.color, big, far: b.far });
          if (big) def.special.hit(sim, h, o, u);
          if (def.touch) def.touch(sim, h, o, u, h.blows);
          sim.damage(o, u * (big ? 1.5 : 1), { type: 'physical', hero: true, pierce: 5 + sim.wave });
        }
      }
      if ((h.beat -= dt) > 0) return;
      const far = !h.engaged && !!def.range;
      if (far) { e = null; for (const o of sim.enemiesNear(h.x, h.y, def.range)) if (o.d >= 0.8 && (!e || o.d > e.d)) e = o; }
      if (!e || !(h.engaged || far)) { h.beat = 0; return; }
      h.beat = BEAT; h.swing = 0.22; h.shot = far; h.blow = { t: far ? WIND + 0.12 : WIND, e, far };
      Hero.act(h, 'strike');
      if (Math.abs(e.x - h.x) > 0.02) h.face = e.x < h.x ? -1 : 1;
      if (far || def.touch || def.rise || def.shot) sim.fx('heroshot', { x: h.x, y: h.y, x2: e.x, y2: e.y, id: h.id, n: h.blows + 1, face: h.face, c: sim.commander.color, wind: WIND - 0.04, fly: 0.16 });
    },
    /* the bots spread their points: weapon, first power, second power, vigour */
    autoTrain(run) { for (let n = 0; Hero.points(run) && n < 20; n++) Hero.train(run, [2, 0, 1, 3].reduce((a, b) => (run.heroSk[b] < run.heroSk[a] ? b : a))); },
    /* a plain player's use of the powers, for the balance bots */
    auto(sim) {
      const h = sim.hero, [a, b] = OMW.HEROES[h.id].powers; if (h.dead) return;
      if (!(h.ready[0] > 0)) { let best = null, bv = 0; for (const e of sim.enemies) { if (e.d < 1.5) continue; const v = sim.enemiesNear(e.x, e.y, a.r).length + (e.boss ? 4 : 0); if (v > bv) { bv = v; best = e; } } if (bv >= 4) Hero.power(sim, 0, best.x, best.y); }
      if (!(h.ready[1] > 0) && sim.enemiesNear(h.x, h.y, 2.4).length >= 3) Hero.power(sim, 1);
    }
  };
  OMW.Hero = Hero;
})();
