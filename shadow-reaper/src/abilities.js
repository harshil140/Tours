// Supernatural abilities, projectiles, allies and lingering effects.
import { Rig, SQUASH } from './rig.js';
import { playerStyle } from './player.js';
import { clamp, angDiff, TAU } from './core.js';

export const ABILITIES = {
  blossom: { name: 'Death Blossom', icon: '✺', cost: 35, cd: 8, desc: 'Spin your blades: everything around you is cut and hurled back.' },
  nova: { name: 'Soul Freeze', icon: '❄', cost: 40, cd: 13, desc: 'A ring of grave-cold freezes nearby foes. Frozen foes can be finished.' },
  clone: { name: 'Shadow Clone', icon: '♊', cost: 30, cd: 9, desc: 'An illusion that draws eyes and blades.' },
  veil: { name: 'Dark Veil', icon: '▓', cost: 28, cd: 12, desc: 'Pool of magical darkness that blinds.' },
  time: { name: 'Time Fracture', icon: '⧗', cost: 45, cd: 16, desc: 'The world crawls while you move freely.' },
  possess: { name: 'Possession', icon: '☽', cost: 45, cd: 18, desc: 'Control a lesser foe for 6 seconds.' },
  chain: { name: 'Shadow Chain', icon: '⛓', cost: 50, cd: 12, desc: 'Dash-strike up to five marked foes.' },
  eclipse: { name: 'Eclipse', icon: '◉', cost: 60, cd: 28, desc: 'Smother every light for 9 seconds.', mythic: true },
  phantom: { name: 'Phantom Army', icon: '♜', cost: 60, cd: 26, desc: 'Raise three spectral warriors.', mythic: true },
};

export class Abilities {
  constructor(game, owned) {
    this.game = game;
    this.owned = owned.slice();
    this.index = 0;
    this.cooldowns = {};
    this.stepAim = null;
    this.daggerAim = null;
    this.daggers = [];
    this.chainQueue = [];
    this.chainTimer = 0;
    this.eclipse = 0;
    this.souls = 0;
    this.orbitTimer = 0;
  }

  get current() {
    return this.owned[this.index % this.owned.length];
  }

  // one skill at a time: a new one takes the old one's place
  grant(id) {
    this.owned = [id];
    this.index = 0;
  }

  reduceCooldowns(s) {
    for (const k of Object.keys(this.cooldowns)) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - s);
  }

  cost(base) {
    return this.eclipse > 0 ? 0 : base;
  }

  // ---------- Shadow Step ----------
  stepTarget(vec) {
    const g = this.game;
    const p = g.player;
    const flags = g.flags;
    const range = p.stats.stepRange;
    if (flags.marker && this.daggers.length) {
      const d = this.daggers.find((x) => x.owner === p);
      if (d) {
        const spot = g.nav.snap(d.x, d.y, p.radius);
        if (spot) return { ...spot, valid: true, marker: true };
      }
    }
    let x;
    let y;
    if (vec) {
      const l = Math.hypot(vec.x, vec.y);
      const k = l > 1 ? 1 / l : 1;
      x = p.x + vec.x * k * range;
      y = p.y + vec.y * k * range;
    } else {
      const mv = g.input.moveVector();
      const a = mv.x || mv.y ? Math.atan2(mv.y, mv.x) : p.facing;
      // quick tap: slip behind the nearest unaware foe ahead
      let foe = null;
      let best = range;
      for (const e of g.enemies) {
        if (!e.alive || e.state === 'combat' || e.ally > 0) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < best && d > 50 && Math.abs(angDiff(a, Math.atan2(e.y - p.y, e.x - p.x))) < 0.8) { best = d; foe = e; }
      }
      if (foe) {
        x = foe.x - Math.cos(foe.facing) * 30;
        y = foe.y - Math.sin(foe.facing) * 30;
      } else {
        x = p.x + Math.cos(a) * range * 0.82;
        y = p.y + Math.sin(a) * range * 0.82;
      }
    }
    // only shadowed ground accepts you: slide toward the caster until valid
    let fallback = null;
    for (let k = 1; k >= 0.2; k -= 0.08) {
      const tx = p.x + (x - p.x) * k;
      const ty = p.y + (y - p.y) * k;
      if (!g.nav.fits(tx, ty, p.radius, true)) continue;
      if (!flags.passage && !g.nav.los(p.x, p.y, tx, ty)) continue;
      fallback ??= { x: tx, y: ty, valid: false };
      if (this.eclipse > 0 || g.scene.lightAt(tx, ty) < 0.62) return { x: tx, y: ty, valid: true };
    }
    return fallback ?? { x, y, valid: false };
  }

  step(target) {
    const g = this.game;
    const p = g.player;
    const cost = this.cost(p.stats.stepCost);
    if (!target.valid || p.charges <= 0 || p.energy < cost) {
      g.audio.sfx('deny');
      g.toast(!target.valid ? 'Too bright — Shadow Step needs darkness' : p.charges <= 0 ? 'No Step charges' : 'Not enough shadow energy');
      return;
    }
    const from = { x: p.x, y: p.y };
    p.energy -= cost;
    if (p.stepUsed === 0) p.stepTimer = 3.5;
    p.stepUsed++;
    g.scene.burst(p.x, p.y, 0x6a3fb0, 26, { speed: 90, life: 0.5, grav: -20, size: 4 });
    g.scene.ring(p.x, p.y, 34, 0x8a50e0, 0.3);
    p.x = target.x;
    p.y = target.y;
    p.vx = p.vy = 0;
    p.action = null;
    p.invuln = Math.max(p.invuln, 0.25);
    p.hidden = 0.45;
    g.scene.burst(p.x, p.y, 0xc99bff, 22, { speed: 130, size: 3.4 });
    g.scene.ring(p.x, p.y, 46, 0xc99bff, 0.35);
    g.scene.bolt(from, p, 0x8a50e0);
    g.audio.sfx('tele');
    g.used('step');
    g.noise(p.x, p.y, 40 * p.stats.noise, 'magic');
    g.bus.emit('step', { from, to: { x: p.x, y: p.y } });
  }

  // ---------- Spectral Dagger ----------
  throwDagger(angle, owner = this.game.player, dmgMul = 1) {
    const g = this.game;
    const s = g.player.stats;
    const n = owner === g.player ? s.daggers : 1;
    for (let i = 0; i < n; i++) {
      const a = angle + (n > 1 ? (i - (n - 1) / 2) * 0.28 : 0);
      this.daggers.push({ x: owner.x, y: owner.y, vx: Math.cos(a) * 540, vy: Math.sin(a) * 540, t: 0, back: false, hit: new Set(), bounce: s.daggerBounce, owner, dmg: s.daggerDmg * dmgMul });
    }
    g.audio.sfx('daggers');
    g.used('dagger');
    g.bus.emit('daggerThrow', { owner });
  }

  updateDaggers(dt) {
    const g = this.game;
    const p = g.player;
    for (let i = this.daggers.length - 1; i >= 0; i--) {
      const d = this.daggers[i];
      d.t += dt;
      if (d.back) {
        const a = Math.atan2(p.y - d.y, p.x - d.x);
        d.vx = Math.cos(a) * 620;
        d.vy = Math.sin(a) * 620;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (!d.back && (d.t > 0.55 || g.nav.tile(d.x, d.y) === 0 || g.nav.tile(d.x, d.y) === 3)) {
        // linger briefly where it stops so it can serve as a marker
        if (g.flags.marker && d.t < 1.4) { d.vx = d.vy = 0; }
        else { d.back = true; d.hit.clear(); }
      }
      for (const e of g.hittables()) {
        if (d.hit.has(e) || Math.hypot(e.x - d.x, e.y - d.y) > e.radius + 11) continue;
        d.hit.add(e);
        g.daggerStrike(e, d);
        if (!d.back) {
          let next = null;
          let bd = 190;
          if (d.bounce > 0) {
            for (const o of g.enemies) {
              const dd = Math.hypot(o.x - d.x, o.y - d.y);
              if (o.alive && o.ally <= 0 && !d.hit.has(o) && dd < bd && g.nav.los(d.x, d.y, o.x, o.y)) { next = o; bd = dd; }
            }
          }
          if (next) {
            d.bounce--;
            d.t = 0.2;
            const a = Math.atan2(next.y - d.y, next.x - d.x);
            d.vx = Math.cos(a) * 540;
            d.vy = Math.sin(a) * 540;
          } else {
            d.back = true;
          }
        }
        break;
      }
      if (d.back && (Math.hypot(p.x - d.x, p.y - d.y) < 20 || d.t > 4)) {
        this.daggers.splice(i, 1);
        if (d.owner === p) p.daggerCd = Math.max(p.daggerCd, p.stats.daggerCd * 0.4);
        g.audio.sfx('return');
        g.bus.emit('daggerReturn', { x: d.x, y: d.y });
        continue;
      }
    }
  }

  // ---------- allies ----------
  spawnClone(x, y, life = 6, kind = 'clone') {
    const g = this.game;
    if (g.allies.length >= 8) return null;
    const style = { ...playerStyle(g.save.skin), body: 0x4a2a8a, cloak: 0x35207a, hood: 0x6a40c0, legs: 0x2c1c60, arms: 0x3a2478, eye: 0xffffff };
    if (kind === 'phantom') Object.assign(style, { body: 0x1f5a66, cloak: 0x184650, hood: 0x2e8290, legs: 0x123840, arms: 0x1c505c, trim: 0x6fffe8, scale: 1.15 });
    const rig = new Rig(style, g.player.weapon);
    rig.g.isRig = true;
    rig.g.alpha = 0.7;
    g.scene.actors.addChild(rig.g);
    if (g.flags.linger) life *= 1.5;
    const clone = { x, y, vx: 0, vy: 0, radius: 9, facing: g.player.facing, rig, life, kind, lure: kind === 'clone', hp: kind === 'phantom' ? 120 : 40, action: null, cool: 0.3 };
    g.allies.push(clone);
    g.scene.burst(x, y, 0x9a70ff, 14);
    g.noise(x, y, 150, 'magic');
    g.bus.emit('cloneSpawn', { clone });
    return clone;
  }

  cloneVolley(c) {
    if (!c) return;
    const g = this.game;
    let best = null;
    let bd = 280;
    for (const e of g.enemies) {
      const d = Math.hypot(e.x - c.x, e.y - c.y);
      if (e.alive && e.ally <= 0 && d < bd && g.nav.los(c.x, c.y, e.x, e.y)) { best = e; bd = d; }
    }
    if (best) this.throwDagger(Math.atan2(best.y - c.y, best.x - c.x), c, 0.7);
  }

  mimicAttack(move) {
    const g = this.game;
    if (!(g.flags.mimic || g.flags.thousand) || move.dur === undefined) return;
    for (const c of g.allies) {
      if (c.kind !== 'clone') continue;
      c.facing = g.player.facing;
      c.rig.facing = c.facing;
      c.rig.startMove(move);
      c.action = { move, t: 0, done: false, dmg: 0.5 };
    }
  }

  updateAllies(dt) {
    const g = this.game;
    for (let i = g.allies.length - 1; i >= 0; i--) {
      const c = g.allies[i];
      c.life -= dt;
      c.cool -= dt;
      c.vx = c.vy = 0;
      const hunts = c.kind === 'phantom' || g.flags.living;
      if (hunts) {
        let best = null;
        let bd = 320;
        for (const e of g.enemies) {
          const d = Math.hypot(e.x - c.x, e.y - c.y);
          if (e.alive && e.ally <= 0 && d < bd && g.nav.los(c.x, c.y, e.x, e.y)) { best = e; bd = d; }
        }
        if (best) {
          const a = Math.atan2(best.y - c.y, best.x - c.x);
          if (!c.action) c.facing = a;
          if (bd > 42) {
            const bx = c.x;
            const by = c.y;
            g.nav.move(c, Math.cos(a) * 130 * dt, Math.sin(a) * 130 * dt, false);
            c.vx = (c.x - bx) / dt;
            c.vy = (c.y - by) / dt;
          } else if (c.cool <= 0 && !c.action) {
            c.cool = 1.1;
            const move = g.player.weapon.moves[0];
            c.rig.startMove(move);
            c.action = { move, t: 0, done: false, dmg: c.kind === 'phantom' ? 1 : 0.6 };
          }
        }
      }
      if (c.action) {
        const ac = c.action;
        ac.t += dt / ac.move.dur;
        if (!ac.done && ac.t >= ac.move.hit[0]) {
          ac.done = true;
          const w = g.player.weapon;
          if (w.ranged) g.fireArrow(1, c);
          else {
            for (const e of g.hittables()) {
              const d = Math.hypot(e.x - c.x, e.y - c.y);
              if (d < Math.min(w.reach, 100) + e.radius && Math.abs(angDiff(c.facing, Math.atan2(e.y - c.y, e.x - c.x))) < 1.4) {
                g.damageEnemy(e, ac.move.dmg * ac.dmg * g.damageMul(), { source: 'clone', from: c });
              }
            }
          }
        }
        if (ac.t >= 1) c.action = null;
      }
      if (c.life <= 0 || c.hp <= 0) {
        if (g.flags.living) g.explode(c.x, c.y, 80, 24, 0x9a70ff);
        g.scene.burst(c.x, c.y, 0x9a70ff, 16);
        c.rig.destroy();
        g.allies.splice(i, 1);
      }
    }
  }

  drawAllies(dt) {
    const g = this.game;
    for (const c of g.allies) {
      c.rig.update(dt, { facing: c.facing, vx: c.vx, vy: c.vy, move: c.action?.move, t: c.action?.t ?? 0, alert: true, turnRate: 30 });
      c.rig.g.position.set(c.x, c.y * SQUASH);
      c.rig.g.zIndex = c.y * SQUASH;
      c.rig.g.alpha = 0.55 + Math.sin(g.scene.time * 9 + c.x) * 0.1;
      g.scene.glow(c.x, c.y, 30, c.kind === 'phantom' ? 0x50ffe0 : 0x8a50ff, 0.3, 22);
    }
  }

  // ---------- active ability ----------
  use() {
    const g = this.game;
    const p = g.player;
    const id = this.current;
    const def = ABILITIES[id];
    if (!def) return;
    if ((this.cooldowns[id] ?? 0) > 0 || p.energy < this.cost(def.cost)) {
      g.audio.sfx('deny');
      g.toast(this.cooldowns[id] > 0 ? def.name + ' is recovering' : 'Not enough shadow energy');
      return;
    }
    const linger = g.flags.linger ? 1.5 : 1;
    if (id === 'blossom') {
      p.invuln = Math.max(p.invuln, 0.6);
      for (const [r, delay] of [[60, 0], [95, 0.08], [130, 0.16]]) g.after(delay, () => g.scene.ring(p.x, p.y, r, p.weapon.color, 0.35, 7));
      for (const e of g.hittables()) {
        if (Math.hypot(e.x - p.x, e.y - p.y) > 125 + (e.radius ?? 0) || !g.nav.los(p.x, p.y, e.x, e.y)) continue;
        g.damageEnemy(e, 42 * g.damageMul(), { source: 'blossom', from: p });
        if (e.push) e.push(Math.atan2(e.y - p.y, e.x - p.x), 260);
      }
      g.scene.burst(p.x, p.y, p.weapon.color, 40, { speed: 260 });
      g.scene.slash(p.x, p.y, p.facing, 115, p.weapon.color, { sweep: 6.2, life: 0.4 });
      g.scene.slash(p.x, p.y, p.facing + Math.PI, 80, p.weapon.color, { sweep: 6.2, flip: -1, life: 0.34 });
      g.scene.shake(8);
      g.hitstop(0.06);
    } else if (id === 'nova') {
      g.scene.ring(p.x, p.y, 180, 0x9fe8ff, 0.5, 10);
      for (const e of g.targets()) if (Math.hypot(e.x - p.x, e.y - p.y) < 180 && g.nav.los(p.x, p.y, e.x, e.y)) g.freeze(e, 3 * linger);
      g.scene.burst(p.x, p.y, 0xcff4ff, 30, { speed: 200 });
    } else if (id === 'clone') {
      const n = g.flags.thousand ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const a = p.facing + (i - (n - 1) / 2) * 1.5;
        const spot = g.nav.snap(p.x + Math.cos(a) * 44, p.y + Math.sin(a) * 44, 9) ?? p;
        this.spawnClone(spot.x, spot.y, 7);
      }
      p.hidden = 1.2;
    } else if (id === 'veil') {
      g.addVeil(p.x, p.y, 110, 7 * linger);
    } else if (id === 'time') {
      g.slowWorld(0.28, 4 * linger);
    } else if (id === 'possess') {
      let best = null;
      let bd = 250;
      for (const e of g.enemies) {
        if (!e.alive || e.def.boss || e.def.elite || e.def.construct || e.ally > 0 || e.target) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bd && g.nav.los(p.x, p.y, e.x, e.y)) { best = e; bd = d; }
      }
      if (!best) return g.toast('No one weak enough to possess nearby');
      g.possess(best, 6 * linger);
    } else if (id === 'chain') {
      const list = g.enemies
        .filter((e) => e.alive && e.ally <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < 290 && g.nav.los(p.x, p.y, e.x, e.y))
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
        .slice(0, 5);
      if (!list.length) return g.toast('No foes to chain');
      this.chainQueue = list;
      this.chainN = 0;
      this.chainTimer = 0;
    } else if (id === 'eclipse') {
      this.eclipse = 9 * linger;
      g.scene.darkness = 1;
      g.scene.flash(0x6020a0, 0.5);
      g.scene.ring(p.x, p.y, 420, 0x9a50ff, 0.8, 10);
    } else if (id === 'phantom') {
      for (let i = 0; i < 3; i++) {
        const spot = g.nav.snap(p.x + Math.cos(i * 2.1) * 50, p.y + Math.sin(i * 2.1) * 50, 9) ?? p;
        this.spawnClone(spot.x, spot.y, 12, 'phantom');
      }
      g.scene.flash(0x30c0a0, 0.3);
    }
    p.energy -= this.cost(def.cost);
    this.cooldowns[id] = def.cd;
    p.cast();
    g.audio.sfx('magic');
    g.scene.burst(p.x, p.y, 0xb080ff, 18);
    g.used(id);
    g.bus.emit('ability', { id });
  }

  update(dt) {
    const g = this.game;
    const p = g.player;
    const inp = g.input;
    for (const k of Object.keys(this.cooldowns)) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);

    if (this.eclipse > 0) {
      this.eclipse -= dt;
      if (this.eclipse <= 0) g.scene.darkness = 0;
    }

    if (p.dead < 0 && !g.controlled) {
      // hold to aim, release to commit
      for (const name of ['step', 'dagger']) {
        const key = name + 'Aim';
        const pressed = inp.take(name, 120);
        if (pressed) this[key] = { t: 0 };
        const aim = this[key];
        if (!aim) continue;
        aim.t += dt;
        const rel = inp.takeRelease(name);
        let vec = null;
        if (inp.touchAim?.button === name) vec = aim.vec = { x: inp.touchAim.x, y: inp.touchAim.y };
        else if (!inp.touch && inp.mouse.moved) {
          const m = g.mouseWorld();
          const r = name === 'step' ? p.stats.stepRange : 200;
          vec = { x: (m.x - p.x) / r, y: (m.y - p.y) / r };
        } else if (aim.vec) vec = aim.vec;
        if (name === 'step') {
          aim.target = this.stepTarget(vec);
          if (rel || !inp.down.step) {
            this.step(aim.target);
            this[key] = null;
          }
        } else if (rel || !inp.down.dagger) {
          this[key] = null;
          if (p.daggerCd <= 0 && !this.daggers.some((d) => d.owner === p)) {
            const a = vec ? Math.atan2(vec.y, vec.x) : p.aim(320);
            p.facing = p.rig.facing = a;
            p.cast();
            this.throwDagger(a);
            p.daggerCd = p.stats.daggerCd;
          } else g.audio.sfx('deny');
        }
      }
      if (inp.take('ability') && p.action?.type !== 'dodge') this.use();
      if (inp.take('cycle') && this.owned.length > 1) {
        this.index = (this.index + 1) % this.owned.length;
        g.audio.sfx('ui');
        g.toast(ABILITIES[this.current].name);
      }
    }

    if (this.chainQueue.length) {
      this.chainTimer -= dt;
      p.invuln = Math.max(p.invuln, 0.3);
      if (this.chainTimer <= 0) {
        const e = this.chainQueue.shift();
        if (e.alive) {
          const from = { x: p.x, y: p.y };
          const a = Math.atan2(e.y - p.y, e.x - p.x);
          const spot = g.nav.snap(e.x + Math.cos(a) * 24, e.y + Math.sin(a) * 24, p.radius) ?? from;
          p.x = spot.x;
          p.y = spot.y;
          p.facing = p.rig.facing = a + Math.PI;
          const move = p.weapon.moves[this.chainN % p.weapon.moves.length];
          p.startMove('cast', move);
          this.chainN++;
          g.scene.bolt(from, p, 0xc080ff);
          g.scene.burst(e.x, e.y, 0xc080ff, 10 + this.chainN * 5);
          g.scene.punch(0.05 * this.chainN);
          g.damageEnemy(e, (20 + this.chainN * 8) * g.damageMul(), { source: 'chain', from: p });
          g.audio.sfx('tele');
          g.hitstop(0.05);
          this.chainTimer = 0.14;
        }
      }
    }

    if (g.flags.orbit) {
      this.orbitTimer -= dt;
      const n = 2 * g.flags.orbit;
      for (let i = 0; i < n; i++) {
        const a = g.scene.time * 3.2 + (i / n) * TAU;
        const x = p.x + Math.cos(a) * 46;
        const y = p.y + Math.sin(a) * 46;
        if (this.orbitTimer <= 0 && !p.crouch) {
          for (const e of g.enemies) {
            if (e.alive && e.ally <= 0 && Math.hypot(e.x - x, e.y - y) < e.radius + 14) g.damageEnemy(e, 7 * g.damageMul(), { source: 'orbit', from: p });
          }
        }
      }
      if (this.orbitTimer <= 0) this.orbitTimer = 0.35;
    }

    this.updateDaggers(dt);
    this.updateAllies(dt);
  }

  draw() {
    const g = this.game;
    const p = g.player;
    const sc = g.scene;
    for (const d of this.daggers) {
      const a = d.t * 30;
      const y = d.y * SQUASH - 24;
      sc.fx.moveTo(d.x - d.vx * 0.04, y - d.vy * 0.04 * SQUASH).lineTo(d.x, y).stroke({ width: 4, color: 0xa050ff, alpha: 0.6 });
      sc.fx.moveTo(d.x - Math.cos(a) * 9, y - Math.sin(a) * 9).lineTo(d.x + Math.cos(a) * 9, y + Math.sin(a) * 9).stroke({ width: 3, color: 0xf0e0ff });
      sc.glow(d.x, d.y, 18, 0xa050ff, 0.7, 24);
    }
    if (g.flags.orbit) {
      const n = 2 * g.flags.orbit;
      for (let i = 0; i < n; i++) {
        const a = sc.time * 3.2 + (i / n) * TAU;
        const x = p.x + Math.cos(a) * 46;
        const y = p.y + Math.sin(a) * 46;
        const sy = y * SQUASH - 26;
        sc.fx.moveTo(x + Math.sin(a) * 9, sy - Math.cos(a) * 9).lineTo(x - Math.sin(a) * 9, sy + Math.cos(a) * 9).stroke({ width: 3, color: 0xd0a0ff });
        sc.glow(x, y, 14, 0x9a50ff, 0.5, 26);
      }
    }
    if (this.stepAim?.target && this.stepAim.t > 0.1) {
      const t = this.stepAim.target;
      const col = t.valid ? 0xc090ff : 0xff5060;
      sc.decals.ellipse(p.x, p.y * SQUASH, p.stats.stepRange, p.stats.stepRange * SQUASH).stroke({ width: 1.5, color: 0x8a60d0, alpha: 0.35 });
      sc.over.moveTo(p.x, p.y * SQUASH).lineTo(t.x, t.y * SQUASH).stroke({ width: 1.5, color: col, alpha: 0.5 });
      sc.over.ellipse(t.x, t.y * SQUASH, 15, 15 * SQUASH).stroke({ width: 2.5, color: col });
      sc.over.ellipse(t.x, t.y * SQUASH - 26, 7, 15).fill({ color: col, alpha: 0.35 });
      sc.glow(t.x, t.y, 30, col, 0.5);
    }
    if (this.daggerAim && this.daggerAim.t > 0.1) {
      const v = this.daggerAim.vec;
      const a = v ? Math.atan2(v.y, v.x) : p.aim(320);
      const d = g.nav.ray(p.x, p.y, a, 300);
      sc.over.moveTo(p.x, p.y * SQUASH - 24).lineTo(p.x + Math.cos(a) * d, (p.y + Math.sin(a) * d) * SQUASH - 24).stroke({ width: 2, color: 0xc090ff, alpha: 0.55 });
    }
  }
}
