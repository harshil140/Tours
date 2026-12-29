'use strict';
/* === battle items === single-use help the player may throw into a wave. DOM-free and deterministic like the rest of the simulation.
   run.items holds how many of each are left: one of everything at the start (`gift`: as many as the mode grants), one more of each after every boss. */
(function () {
  const MAP = OMW.MAP, MAX = 3;
  const near = (x, y) => { let d = 1, bd = 1e9; for (const [q, a, b] of MAP.spots) { const v = (a - x) ** 2 + (b - y) ** 2; if (v < bd - 1e-9) { bd = v; d = q; } } return d; };
  /* price: gold at the merchant's; shelf: how many he has each visit; art: picture on the button; aim: the player taps a spot; r: what it covers; road: it always lands on the road */
  OMW.ITEMS = {
    reinforce: { price: 20, shelf: 2, name: 'Reinforcements', art: 'i_guard', aim: true, road: true, r: 0.9, desc: 'Three soldiers hold the road where you tap for 20 seconds.',
      use(sim, x, y, u) { OMW.Items.camp(sim, x, y, u, 20); } },
    freeze: { price: 25, shelf: 2, name: 'Frost Bomb', art: 'o_ice', r: 0, gift: true, desc: 'Every enemy on the map is locked in ice for 5 seconds. Bosses for 2.',
      use(sim) {
        let n = 0; sim.fx('frostbomb', { left: 5 });
        for (const e of [...sim.enemies]) { if (e.dead) continue; sim.applyChill(e, 0.6, null, 1, 1); if (e.dead) continue; e.frozen = Math.max(e.frozen, e.boss ? 2 : 5); if (n++ < 12) sim.fx('freeze', { x: e.x, y: e.y }); }
      } },
    mine: { price: 15, shelf: 2, name: 'Landmine', art: 'item_mine', aim: true, road: true, r: 1.3, desc: 'Lies in wait on the road and blows up under the first enemy to step on it.',
      use(sim, x, y, u) { const p = MAP.pos(near(x, y), {}); sim.mines.push({ x: p.x, y: p.y, arm: 0.5, dmg: u * 9, r: this.r }); } },
    meteor: { price: 25, shelf: 1, name: 'Meteor', art: 'i_catapult_strike', aim: true, r: 1.7, show: ['marshal', 0], desc: 'A burning rock falls from the sky.',
      use(sim, x, y, u) { sim.explode({ x, y, radius: this.r, dmg: u * 7, delay: 0, hero: true, color: '#ff8a3a' }); for (const e of sim.enemiesNear(x, y, this.r)) sim.applyBurn(e, 5, u * 0.12, null, true); sim.fx('shake', { a: 9 }); } },
    heal: { price: 35, shelf: 1, name: 'Healing Draught', art: 'u_heart', r: 0, desc: 'The citadel recovers 5 health at once.',
      ready: run => run.hp < run.maxHp, use(sim) { sim.run.hp = Math.min(sim.run.maxHp, sim.run.hp + 5); for (const [x, y] of MAP.ends()) sim.fx('ring', { x: x - .5, y, r: 1.6, c: '#8effa0' }); } },
    /* a gift, not for sale; `calm`: may also be used between waves, when gold is spent */
    coins: { name: 'Royal Purse', art: 'u_coins', r: 0, gift: true, calm: true, gold: 2500, desc: '2500 gold at once, in a fight or between waves.', use(sim) { const run = sim.run; OMW.Run.wealth(run); run.gold += this.gold; run.gift = (run.gift || 0) + this.gold; } }
  };
  const FALL = 0.45;
  OMW.Items = {
    /* three soldiers for a while (`gold`: the Griffin's knights). Every camp has a number of its own, so that a second one never takes over the first one's men */
    camp(sim, x, y, u, left, gold) {
      const post = near(x, y), t = { id: -100 - (sim.campN = (sim.campN || 0) + 1), type: 'barracks', x, y, a: 0, b: 0, emp: 0, perm: 0, spent: 0, fusion: 0, dealt: 0, kills: 0, target: 'first', post, camp: true, gold: !!gold, left, u };
      sim.camps.push(t); const r = sim.rt(t); r.rally = post;
      for (let i = 0; i < 3; i++) { const m = { x, y, hp: 1, dead: false, respawn: 0, target: null, engaged: false, swing: 0, face: 1, wait: 0, tough: 1, beat: 0.2 * i }; sim.post(post, i, m); r.squad.push(m); sim.fx('impact', { x: m.x, y: m.y, kind: 'bolt' }); }
      sim.fx('ring', { x, y, r: 1, c: '#ffd86b' });
    },
    MAX, most: (id, run) => { const m = OMW.modeOf(run); return id === 'freeze' ? m.frost : id === 'coins' ? m.coins : MAX; }, /* the gifts shrink with the mode */
    stock(run) { if (!run.items || typeof run.items !== 'object') run.items = {}; for (const k in OMW.ITEMS) { const most = OMW.Items.most(k, run); if (!(run.items[k] >= 0)) run.items[k] = OMW.ITEMS[k].gift ? most : 1; else run.items[k] = Math.min(run.items[k], most); } return run.items; },
    /* after a boss: one more of each; the purses are not filled again */
    refill(run) { const s = OMW.Items.stock(run); for (const k in s) if (OMW.ITEMS[k] && k !== 'coins') s[k] = Math.max(s[k], Math.min(OMW.Items.most(k, run), s[k] + 1)); },
    can(sim, id) { const d = OMW.ITEMS[id]; return !!d && (sim.active || !!d.calm && sim.run.phase === 'build') && OMW.Items.stock(sim.run)[id] > 0 && (!d.ready || d.ready(sim.run)); },
    use(sim, id, x, y) {
      if (!OMW.Items.can(sim, id)) return false; const d = OMW.ITEMS[id];
      if (d.road) { const p = MAP.pos(near(x, y), {}); x = p.x; y = p.y; }
      sim.run.items[id]--; const u = OMW.Hero.unit(sim) * (1 + OMW.Perks.of(sim.run, 'arsenal'));
      if (d.show) { sim.drops.push({ t: FALL, d, x, y, u }); sim.fx('hero', { x, y, art: d.art, r: d.r, c: '#ffd86b', name: d.name, x0: x, y0: y - 3, aim: true, id: d.show[0], i: d.show[1], fly: FALL }); } else d.use(sim, x, y, u);
      return true;
    },
    step(sim, dt) {
      for (let i = sim.drops.length - 1; i >= 0; i--) { const q = sim.drops[i]; if ((q.t -= dt) <= 0) { sim.drops.splice(i, 1); q.d.use(sim, q.x, q.y, q.u); } }
      for (let i = sim.mines.length - 1; i >= 0; i--) {
        const m = sim.mines[i]; if ((m.arm -= dt) > 0 || !sim.enemiesNear(m.x, m.y, 0.38).length) continue;
        sim.mines.splice(i, 1); sim.explode({ x: m.x, y: m.y, radius: m.r, dmg: m.dmg, delay: 0, hero: true, color: '#ff8a3a' }); sim.fx('shake', { a: 6 });
      }
      for (let i = sim.camps.length - 1; i >= 0; i--) {
        const t = sim.camps[i], squad = sim.rt(t).squad;
        for (const m of squad) { if (m.dead) { m.respawn = 99; continue; } if (!m.engaged || !m.target || m.target.dead) continue; if ((m.beat -= dt) > 0) continue; m.beat = 0.8; m.swing = 0.22; const e = m.target; sim.fx('clash', { x: e.x, y: e.y, x2: m.x, y2: m.y, c: '#ffd86b' }); sim.damage(e, t.u * 0.55, { type: 'physical', hero: true, pierce: 5 + sim.wave }); }
        if ((t.left -= dt) <= 0 || squad.every(m => m.dead)) { for (const m of squad) if (!m.dead) sim.fx('impact', { x: m.x, y: m.y, kind: 'bolt' }); sim.rts.delete(t.id); sim.camps.splice(i, 1); }
      }
    }
  };
})();
