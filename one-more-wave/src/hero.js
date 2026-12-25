'use strict';
/* === the commander on the field === DOM-free and deterministic like the rest of the simulation.
   The hero keeps to a spot on the road, blocks and strikes whoever comes near, and has two powers.
   Damage is measured in `u`, which grows with the health of the wave, so the hero never falls behind. */
(function () {
  const { safe } = OMW, MAP = OMW.MAP;
  const push = (sim, e, n) => { if (e.boss) n *= 0.25; e.d = Math.max(0.6, e.d - n); e.reelT = 2; MAP.pos(e.d, e); };
  const towers = (sim, h, r) => sim.run.towers.filter(t => (t.x - h.x) ** 2 + (t.y - h.y) ** 2 <= r * r);
  const boost = (sim, h, r, dur, rate, dmg) => { for (const t of towers(sim, h, r)) { const q = sim.rt(t); q.boost = Math.max(q.boost, dur); q.boostRate = Math.max(q.boostRate, rate); q.boostDmg = Math.max(q.boostDmg, dmg); sim.fx('arc', { x: h.x, y: h.y, x2: t.x, y2: t.y, c: sim.commander.color }); } };
  /* aim: the player taps a spot; otherwise it happens around the hero. art: picture for the button and the flash */
  OMW.HEROES = {
    alchemist: { range: 2.4, powers: [
      { name: 'Volatile Flask', art: 'o_vat', cd: 20, aim: true, r: 1.4, desc: 'Throw a flask that bursts and poisons everything it splashes.', cast(sim, h, x, y, u) { sim.explode({ x, y, radius: this.r, dmg: u * 1.8, delay: 0, hero: true, poison: 5, poisonDps: u * 0.03, color: '#8ee04a' }); } },
      { name: 'Catalyst', art: 'f_gas', cd: 34, r: 2.6, desc: 'Burn and poison grow by half on every enemy near you.', cast(sim, h, x, y, u) { for (const e of sim.enemiesNear(h.x, h.y, this.r)) { sim.applyPoison(e, Math.max(3, Math.min(10, Math.ceil(e.poisonN / 2))), u * 0.03, null, 6, true); if (e.burnN) sim.applyBurn(e, Math.ceil(e.burnN / 2), e.burnDps, null, true); } } }] },
    engineer: { powers: [
      { name: 'Arc Charge', art: 'f_bolt', cd: 20, aim: true, r: 1.4, desc: 'A lightning charge that shocks a group and stops it for 1.5 seconds.', cast(sim, h, x, y, u) { for (const e of sim.enemiesNear(x, y, this.r)) { sim.fx('bolt', { x, y: y - 1.2, x2: e.x, y2: e.y, c: '#7fd8ff' }); if (!e.boss) e.holdT = Math.max(e.holdT, 1.5); sim.damage(e, u * 2.4, { type: 'lightning', hero: true }); } } },
      { name: 'Overclock', art: 'o_gear', cd: 34, r: 2.6, desc: 'Towers near you attack twice as fast for 7 seconds.', cast(sim, h) { boost(sim, h, this.r, 7, 1, 0); } }] },
    merchant: { powers: [
      { name: 'Treasure Drop', art: 'u_coins', cd: 20, aim: true, r: 1.4, desc: 'Drop a chest on them. Survivors are marked and pay extra when they fall.', cast(sim, h, x, y, u) { for (const e of sim.enemiesNear(x, y, this.r)) { e.mark = Math.max(e.mark, 8); e.markGold = Math.max(e.markGold, 3); } sim.explode({ x, y, radius: this.r, dmg: u * 2.6, delay: 0, hero: true, color: '#ffd24a' }); } },
      { name: 'Paid in Full', art: 'u_crown', cd: 34, r: 2.6, desc: 'Towers near you deal 60% more damage for 6 seconds.', cast(sim, h) { boost(sim, h, this.r, 6, 0, 0.6); } }] },
    marshal: { might: 1.7, powers: [
      { name: 'Catapult Strike', art: 'f_boom', cd: 20, aim: true, r: 1.2, desc: 'Three boulders crash down where you point.', cast(sim, h, x, y, u) { for (let i = 0; i < 3; i++) sim.explode({ x: x + [0, 0.45, -0.45][i], y: y + [0, 0.3, -0.25][i], radius: this.r, dmg: u * 1.6, delay: i * 0.16, hero: true, color: '#ff9a3a' }); } },
      { name: 'Hold the Line', art: 'u_shield', cd: 34, r: 2.2, desc: 'Stop every enemy near you for 3 seconds and recover your health.', cast(sim, h) { h.hp = 1; for (const e of sim.enemiesNear(h.x, h.y, this.r)) if (!e.boss) e.holdT = Math.max(e.holdT, 3); } }] },
    sunpriest: { powers: [
      { name: 'Sunstrike', art: 'f_sun', cd: 20, aim: true, r: 1.3, desc: 'A pillar of noon light that sears and sets alight.', cast(sim, h, x, y, u) { for (const e of sim.enemiesNear(x, y, this.r)) { sim.applyBurn(e, 6, u * 0.12, null, true); sim.damage(e, u * 2.6, { type: 'light', hero: true }); } } },
      { name: 'Blessing', art: 'o_halo', cd: 34, r: 2.6, desc: 'Recover your health; towers near you gain 30% speed and damage for 6 seconds.', cast(sim, h) { h.hp = 1; boost(sim, h, this.r, 6, 0.3, 0.3); } }] },
    tempest: { might: 1.3, range: 2.4, powers: [
      { name: 'Twister', art: 'f_wind', cd: 20, aim: true, r: 1.5, desc: 'A whirlwind that throws a group back down the road.', cast(sim, h, x, y, u) { for (const e of sim.enemiesNear(x, y, this.r)) { push(sim, e, 2); sim.damage(e, u * 2.4, { type: 'wind', hero: true }); } } },
      { name: 'Cold Front', art: 'f_ice', cd: 34, r: 99, desc: 'Every enemy on the road is chilled and slowed.', cast(sim) { for (const e of sim.enemies.slice()) if (!e.dead) sim.applyChill(e, 0.5, null, 3, 1); } }] },
    necromancer: { might: 1.2, range: 2.4, powers: [
      { name: 'Grave Burst', art: 'o_skull', cd: 20, aim: true, r: 1.4, desc: 'The ground erupts with bone.', cast(sim, h, x, y, u) { sim.explode({ x, y, radius: this.r, dmg: u * 3, delay: 0, hero: true, color: '#b8a8ff' }); } },
      { name: 'Raise the Fallen', art: 'o_candle', cd: 34, r: 1, desc: 'Six skeletons rise beside you and march on the portal.', cast(sim, h, x, y, u) { const d = OMW.Hero.nearest(h.x, h.y).d; for (let i = 0; i < 6 && sim.minions.length < 40; i++) { const m = { d: Math.max(0.5, d - i * 0.3), x: 0, y: 0, hero: true, tower: { type: 'bone' }, dmg: u * 1.1, ex: { radius: 0.8 } }; MAP.pos(m.d, m); sim.minions.push(m); } } }] }
  };
  const BEAT = 0.8, SPEED = 3, REACH = 1.1, RESPAWN = 14, TOUGH = 5;

  const Hero = {
    RESPAWN,
    unit: sim => 8 * OMW.hpScale(sim.wave) * MAP.def.hp,
    /* the closest standing place on the road */
    nearest(x, y) {
      let d = 1, bd = 1e9; const p = {};
      for (let q = 1; q <= MAP.length - 1; q += 0.1) { MAP.pos(q, p); const v = (p.x - x) ** 2 + (p.y - y) ** 2; if (v < bd - 1e-9) { bd = v; d = q; } }
      return { d, gap: Math.sqrt(bd) };
    },
    make(run) {
      if (!(run.hero >= 1 && run.hero <= MAP.length - 1)) { const t = run.towers[0]; run.hero = t ? Hero.nearest(t.x, t.y).d : MAP.length / 2; }
      const h = { hero: true, id: run.commander, x: 0, y: 0, hp: 1, dead: false, respawn: 0, target: null, engaged: false, moving: false, swing: 0, beat: 0, face: 1, ready: [0, 0], kills: 0, dmg: 0 };
      MAP.pos(run.hero, h); return h;
    },
    /* a new wave: rested, both powers ready */
    muster(sim) { const h = sim.hero; Object.assign(h, { hp: 1, dead: false, respawn: 0, target: null, engaged: false, beat: 0.3, swing: 0, ready: [0, 0], kills: 0, dmg: 0 }); },
    order(sim, x, y) { sim.run.hero = Hero.nearest(x, y).d; sim.hero.target = null; sim.hero.march = true; },
    power(sim, i, x, y) {
      const h = sim.hero, p = OMW.HEROES[h.id].powers[i];
      if (!sim.active || h.dead || h.ready[i] > 0) return false;
      if (!p.aim) { x = h.x; y = h.y; }
      h.ready[i] = p.cd;
      sim.fx('hero', { x, y, art: p.art, r: Math.min(3, p.r), c: sim.commander.color, name: p.name, x0: h.x, y0: h.y, aim: !!p.aim });
      p.cast(sim, h, x, y, Hero.unit(sim));
      return true;
    },
    walk(h, x, y, dt) {
      const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy), step = SPEED * dt;
      h.moving = d > 0.04; if (!h.moving) return true;
      if (Math.abs(dx) > 0.02) h.face = dx < 0 ? -1 : 1;
      if (d <= step) { h.x = x; h.y = y; return true; }
      h.x += dx / d * step; h.y += dy / d * step; return false;
    },
    /* between waves the hero only walks */
    idle(sim, dt) { const p = MAP.pos(sim.run.hero, {}); sim.hero.target = null; sim.hero.engaged = false; if (Hero.walk(sim.hero, p.x, p.y, dt)) sim.hero.march = false; },
    step(sim, dt) {
      const h = sim.hero, def = OMW.HEROES[h.id];
      for (let i = 0; i < 2; i++) if (h.ready[i] > 0) h.ready[i] = Math.max(0, h.ready[i] - dt);
      if (h.swing > 0) h.swing -= dt;
      h.engaged = h.moving = false;
      const home = MAP.pos(sim.run.hero, {});
      if (h.dead) { if ((h.respawn -= dt) > 0) return; Object.assign(h, { dead: false, hp: 1, x: home.x, y: home.y }); sim.fx('ring', { x: h.x, y: h.y, r: 1, c: sim.commander.color }); }
      /* an order to move is carried out before anything else */
      if (h.march) { if (!Hero.walk(h, home.x, home.y, dt)) return; h.march = false; }
      const near = e => !e.dead && e.d >= 0.8 && (e.x - home.x) ** 2 + (e.y - home.y) ** 2 <= REACH * REACH;
      if (h.target && !near(h.target)) h.target = null;
      if (!h.target) for (const e of sim.enemies) if (near(e) && (!h.target || e.d > h.target.d)) h.target = e;
      let e = h.target;
      if (e) {
        const p = MAP.pos(Math.min(MAP.length, e.d + 0.3), {});
        Hero.walk(h, p.x, p.y, dt);
        if ((e.x - h.x) ** 2 + (e.y - h.y) ** 2 <= 0.3) {
          h.engaged = true; if (Math.abs(e.x - h.x) > 0.02) h.face = e.x < h.x ? -1 : 1;
          if (!e.boss) e.holdT = Math.max(e.holdT, 0.1);
          if (!(e.frozen > 0)) h.hp -= (e.boss ? 0.6 : 0.3 + 0.15 * e.def.leak) * dt / TOUGH;
          if (h.hp <= 0) { h.dead = true; h.respawn = RESPAWN; h.target = null; h.engaged = false; sim.fx('clash', { x: h.x, y: h.y, x2: h.x, y2: h.y - 1, c: '#ff5a5a' }); sim.fx('label', { x: h.x, y: h.y, text: 'Commander down' }); return; }
        }
      } else { Hero.walk(h, home.x, home.y, dt); h.hp = Math.min(1, h.hp + 0.12 * dt); }
      if ((h.beat -= dt) > 0) return;
      const far = !h.engaged && def.range;
      if (far) { e = null; for (const o of sim.enemiesNear(h.x, h.y, def.range)) if (o.d >= 0.8 && (!e || o.d > e.d)) e = o; }
      if (!e || !(h.engaged || far)) { h.beat = 0; return; }
      h.beat = BEAT; h.swing = 0.22; h.shot = !!far;
      if (Math.abs(e.x - h.x) > 0.02) h.face = e.x < h.x ? -1 : 1;
      if (far) sim.fx('heroshot', { x: h.x, y: h.y, x2: e.x, y2: e.y, id: h.id, c: sim.commander.color });
      sim.damage(e, Hero.unit(sim) * (def.range ? 0.8 : 1) * (def.might || 1), { type: 'physical', hero: true, pierce: 5 + sim.wave });
    },
    /* a plain player's use of the powers, for the balance bots */
    auto(sim) {
      const h = sim.hero, [a, b] = OMW.HEROES[h.id].powers; if (h.dead) return;
      if (!(h.ready[0] > 0)) { let best = null, bv = 0; for (const e of sim.enemies) { if (e.d < 1.5) continue; const v = sim.enemiesNear(e.x, e.y, a.r).length + (e.boss ? 4 : 0); if (v > bv) { bv = v; best = e; } } if (bv >= 4) Hero.power(sim, 0, best.x, best.y); }
      if (!(h.ready[1] > 0) && sim.enemiesNear(h.x, h.y, 2.4).length >= 3) Hero.power(sim, 1);
    }
  };
  OMW.Hero = Hero;
})();
