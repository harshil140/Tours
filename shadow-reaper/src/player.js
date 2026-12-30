// Player movement, combat state machine and action buffering.
import { Rig, sampleMove, SQUASH } from './rig.js';
import { WEAPONS, ASSASSINATE, CAST } from './weapons.js';
import { T } from './gen.js';
import { mix } from './art.js';
import { clamp, approach, angDiff, TAU } from './core.js';

export const SKINS = {
  umbral: { name: 'Umbral', cost: 0, body: 0x312a44, legs: 0x262236, hood: 0x3a3154, cloak: 0x292240, trim: 0xb46bff, eye: 0xd9a8ff },
  crimson: { name: 'Crimson Oath', cost: 70, body: 0x3a1620, legs: 0x22121a, hood: 0x6a1f2e, cloak: 0x46121f, trim: 0xff5466, eye: 0xffb0b8 },
  verdant: { name: 'Verdant Shade', cost: 70, body: 0x172f28, legs: 0x12211d, hood: 0x1f4b3a, cloak: 0x12352a, trim: 0x5dffb0, eye: 0xc8ffe0 },
  pale: { name: 'Pale Monarch', cost: 150, body: 0x8f8aa6, legs: 0x3a3650, hood: 0xd8d4ea, cloak: 0xb4aecb, trim: 0xffd76a, eye: 0xfff0b0 },
};

export const playerStyle = (skin) => ({
  ...SKINS[skin], arms: 0x2a2244, boots: 0x1a1428, hands: 0x4a3c66, face: 0x0a0712, pauldron: SKINS[skin].hood, paint: 'hero', frames: 'reaper', frameHeight: 50, gait: { walk: 40, run: 68, creep: 29 }, frameOutline: mix(SKINS[skin].trim, 0xffffff, 0.45), frameTint: skin === 'umbral' ? 0xffffff : mix(0xffffff, SKINS[skin].trim, 0.4), lift: 6, stride: 1.12, cloak: mix(SKINS[skin].cloak, 0x14121c, 0.45), metal: mix(SKINS[skin].hood, 0xb8b4d8, 0.3), leather: 0x3a2634, scale: 1.14, outline: 0x0b0812, edge: mix(SKINS[skin].trim, 0xffffff, 0.12),
});

export const baseStats = () => ({
  maxHp: 100, maxEnergy: 100, energyRegen: 7, dmg: 1, speed: 1, stealth: 1, noise: 1, resist: 0,
  stepCharges: 1, stepCost: 28, stepRange: 210, critChance: 0.08, critMul: 1.8,
  daggers: 1, daggerCd: 1.1, daggerBounce: 0, daggerDmg: 14, killEnergy: 6,
});

export const STRIKE_RADIUS = 140;
export const DASH_COOLDOWN = 3;
export const DASH_CHAIN = 0.45; // after a kill, ready for the next

export class Player {
  constructor(game, weaponId, skin) {
    this.game = game;
    this.weaponId = weaponId;
    this.weapon = WEAPONS[weaponId];
    this.rig = new Rig(playerStyle(skin), this.weapon);
    this.rig.g.isRig = true;
    this.radius = 9;
    this.stats = baseStats();
    this.hp = 100;
    this.energy = 100;
    this.reset(0, 0);
  }

  reset(x, y) {
    Object.assign(this, {
      x, y, vx: 0, vy: 0, facing: Math.PI / 2, action: null, crouch: false, combo: 0, comboTimer: 0, invuln: 1,
      hurtFlash: 0, vis: 0, lightV: 0, dead: -1, hidden: 0, daggerCd: 0, dashCd: 0, stepUsed: 0, stepTimer: 0, stepDist: 0, strikes: 0,
    });
    this.rig.facing = this.facing;
    this.rig.g.alpha = 1;
    this.rig.g.visible = true;
  }

  get charges() {
    return this.stats.stepCharges - this.stepUsed;
  }

  speed() {
    return 178 * this.stats.speed;
  }

  // aim: mouse on desktop, otherwise assisted toward a nearby foe
  aim(range) {
    const g = this.game;
    const move = g.input.moveVector();
    if (!g.input.touch && g.input.mouse.moved) {
      const m = g.mouseWorld();
      return Math.atan2(m.y - this.y, m.x - this.x);
    }
    const base = move.x || move.y ? Math.atan2(move.y, move.x) : this.facing;
    if (!g.settings.assist) return base;
    let best = null;
    let score = Infinity;
    for (const e of g.targets()) {
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      if (d > range) continue;
      const off = Math.abs(angDiff(base, Math.atan2(e.y - this.y, e.x - this.x)));
      const s = d + off * 90;
      if (off < 2.2 && s < score && g.nav.los(this.x, this.y, e.x, e.y)) {
        best = e;
        score = s;
      }
    }
    return best ? Math.atan2(best.y - this.y, best.x - this.x) : base;
  }

  startMove(type, move, extra = {}) {
    this.rig.startMove(move);
    this.action = { type, move, t: 0, hit: new Set(), ...extra };
  }

  // the nearest foe inside the strike circle, with a clear line to it
  inCircle() {
    const g = this.game;
    let best = null;
    let bd = STRIKE_RADIUS;
    for (const e of g.targets()) {
      const d = Math.hypot(e.x - this.x, e.y - this.y) - (e.radius ?? 0);
      if (d < bd && g.nav.los(this.x, this.y, e.x, e.y)) { best = e; bd = d; }
    }
    return best;
  }

  // Dash kill: blink through the foe in the circle and cut them down on the way.
  // Guards and soldiers die outright; elites and guardians are badly hurt.
  // A kill brings the next dash round much sooner.
  // seen: someone is fighting you, and no kill comes free until you shake them
  spotted() {
    return this.game.enemies.some((e) => e.alive && e.ally <= 0 && e.state === 'combat');
  }

  // finishing a helpless foe is always allowed; a clean assassination only unseen
  canAssassinate() {
    return !this.spotted() || this.game.context?.execute;
  }

  dashKill() {
    const g = this.game;
    if (this.dashCd > 0 || this.spotted()) return false;
    const e = this.inCircle();
    if (!e) return false;
    const from = { x: this.x, y: this.y };
    const a = Math.atan2(e.y - this.y, e.x - this.x);
    // land just past them, or just short if a wall is behind
    const clear = (k) => g.nav.fits(e.x + Math.cos(a) * k, e.y + Math.sin(a) * k, this.radius, true) && g.nav.los(e.x, e.y, e.x + Math.cos(a) * k, e.y + Math.sin(a) * k);
    const k = clear(30) ? 30 : clear(-24) ? -24 : 0;
    for (let i = 0; i < 5; i++) {
      this.rig.g.position.set(from.x + (e.x - from.x) * (i / 5), (from.y + (e.y - from.y) * (i / 5)) * SQUASH);
      g.scene.ghost(this.rig, this.weapon.color, 0.22 + i * 0.05, 0.3 + i * 0.1);
    }
    this.x = e.x + Math.cos(a) * k;
    this.y = e.y + Math.sin(a) * k;
    this.vx = this.vy = 0;
    this.facing = this.rig.facing = a;
    this.crouch = false;
    this.invuln = Math.max(this.invuln, 0.45);
    this.startMove('cast', this.weapon.moves[0]);
    const soldier = !e.def?.boss && !e.def?.elite && e.kind !== 'anchor';
    g.scene.streak(from, this, this.weapon.color);
    g.scene.slash(e.x, e.y, a, 62, this.weapon.color, { sweep: 4.2, life: 0.3 });
    g.scene.star(e.x, e.y, this.weapon.color, 52);
    g.scene.ring(e.x, e.y, 46, 0xffffff, 0.25, 6);
    g.scene.burst(e.x, e.y, this.weapon.color, 22, { speed: 230, dir: a, spread: 1.6 });
    g.scene.flash(this.weapon.color, 0.18);
    g.scene.punch(0.12);
    g.scene.shake(7);
    g.hitstop(0.11);
    g.audio.sfx('tele');
    g.audio.sfx('crit');
    g.damageEnemy(e, soldier ? e.maxHp * 20 : 60 * g.damageMul(), { source: 'dash', from, crit: true });
    this.dashCd = e.alive ? DASH_COOLDOWN : DASH_CHAIN;
    return true;
  }

  // the attack button throws the spectral dagger when the foe ahead is out of reach
  throwIfFar() {
    const g = this.game;
    const w = this.weapon;
    if (w.ranged || this.crouch || this.daggerCd > 0 || g.abilities.daggers.some((d) => d.owner === this)) return false;
    const a = this.aim(320);
    let far = false;
    for (const e of g.targets()) {
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      if (d < w.reach * 1.7) return false;
      if (d < 320 && Math.abs(angDiff(a, Math.atan2(e.y - this.y, e.x - this.x))) < 0.3 && g.nav.los(this.x, this.y, e.x, e.y)) far = true;
    }
    if (!far) return false;
    this.facing = this.rig.facing = a;
    this.cast();
    g.abilities.throwDagger(a);
    this.daggerCd = this.stats.daggerCd;
    g.used('dagger');
    return true;
  }

  attack() {
    const w = this.weapon;
    const step = this.comboTimer > 0 ? this.combo % w.moves.length : 0;
    const move = w.moves[step];
    this.facing = this.aim(w.ranged ? 380 : w.reach * 2.2);
    this.rig.facing = this.facing;
    this.combo = step + 1;
    this.startMove('attack', move, { step });
    this.crouch = false;
    this.game.audio.sfx(this.weaponId);
    this.game.bus.emit('attackStart', { move, facing: this.facing });
  }

  heavy(fromCharge) {
    const move = this.weapon.heavy;
    this.facing = this.aim(this.weapon.ranged ? 400 : this.weapon.reach * 2.4);
    this.rig.facing = this.facing;
    if (!fromCharge) this.startMove('attack', move);
    else this.action = { type: 'attack', move, t: fromCharge, hit: new Set(), heavy: true };
    this.combo = 0;
    this.game.audio.sfx(this.weaponId);
    this.game.bus.emit('attackStart', { move, facing: this.facing, heavy: true });
  }

  dodge() {
    const v = this.game.input.moveVector();
    const a = v.x || v.y ? Math.atan2(v.y, v.x) : this.facing;
    this.facing = a;
    this.rig.facing = a;
    this.action = { type: 'dodge', t: 0, dur: 0.27, a, perfect: false };
    this.invuln = Math.max(this.invuln, 0.24);
    this.game.audio.sfx('dodge');
    this.game.scene.dust(this.x, this.y, 9, a + Math.PI);
    this.game.noise(this.x, this.y, 90 * this.stats.noise, 'dodge');
    this.game.bus.emit('dodge');
  }

  cast() {
    this.startMove('cast', CAST);
  }

  assassinate(target, execute) {
    const g = this.game;
    const back = target.facing + Math.PI;
    const from = { x: this.x, y: this.y };
    const spot = g.nav.snap(target.x + Math.cos(back) * 24, target.y + Math.sin(back) * 24, this.radius) ?? from;
    g.scene.burst(this.x, this.y, this.weapon.color, 12, { speed: 60 });
    this.x = spot.x;
    this.y = spot.y;
    this.vx = this.vy = 0;
    this.facing = Math.atan2(target.y - this.y, target.x - this.x);
    this.rig.facing = this.facing;
    this.invuln = 0.6;
    this.crouch = false;
    target.stun(0.8);
    this.startMove('assassinate', ASSASSINATE, { target, execute });
    g.scene.punch(0.22);
  }

  hurt(dmg, from) {
    const g = this.game;
    if (this.dead >= 0 || g.over) return false;
    if (this.invuln > 0) {
      if (this.action?.type === 'dodge' && this.action.t < 0.55 && !this.action.perfect) {
        this.action.perfect = true;
        g.scene.number(this.x, this.y, 'PERFECT', 0x9fe8ff, true);
        g.bus.emit('perfectDodge', { from });
      }
      return false;
    }
    const amount = Math.max(1, Math.round(dmg * (1 - this.stats.resist)));
    this.hp -= amount;
    this.invuln = 0.55;
    this.hurtFlash = 1;
    g.stats.damageTaken += amount;
    g.audio.sfx('hurt');
    g.scene.shake(6);
    g.scene.flash(0xff2440, 0.22);
    g.scene.number(this.x, this.y, amount, 0xff6070);
    const blow = from ? Math.atan2(this.y - from.y, this.x - from.x) : this.facing + Math.PI;
    g.scene.impacts.hit(this.x, this.y, blow, 0xff5068, 'flesh', amount >= 20);
    this.rig.flinch(blow, 1.1);
    g.hitstop(0.05);
    if (this.action?.type !== 'assassinate' && this.action?.move !== this.weapon.heavy) this.action = { type: 'hurt', t: 0, dur: 0.22 };
    if (from) {
      const a = Math.atan2(this.y - from.y, this.x - from.x);
      g.nav.move(this, Math.cos(a) * 10, Math.sin(a) * 10, true);
    }
    g.bus.emit('damaged', { amount, from });
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = 0;
      this.action = null;
      g.playerDied();
    }
    return true;
  }

  update(dt) {
    const g = this.game;
    const inp = g.input;
    const s = this.stats;
    if (this.dead >= 0) {
      this.dead = Math.min(1, this.dead + dt * 1.8);
      this.vx = this.vy = 0;
      return;
    }
    this.invuln = Math.max(0, this.invuln - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 4);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    this.daggerCd = Math.max(0, this.daggerCd - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.hidden = Math.max(0, this.hidden - dt);
    this.energy = Math.min(s.maxEnergy, this.energy + s.energyRegen * dt);
    if (this.stepUsed > 0) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepUsed--;
        this.stepTimer = 3.5;
      }
    }

    if (g.controlled) {
      // body waits in shadow while possessing
      this.vx = this.vy = 0;
      this.crouch = true;
      this.updateVisibility();
      return;
    }

    const mv = inp.moveVector();
    const mag = Math.min(1, Math.hypot(mv.x, mv.y));
    let act = this.action;

    if (inp.take('crouch')) this.crouch = !this.crouch;
    if (inp.take('dodge') && act?.type !== 'dodge' && act?.type !== 'assassinate' && act?.type !== 'hurt') {
      this.dodge();
      act = this.action;
    }
    const busy = act && act.type !== 'charge';
    const canChain = act?.type === 'attack' && act.t >= (act.move.queue ?? 0.7);
    if (!busy || canChain) {
      if (inp.take('attack', 220)) {
        if (g.context?.kind === 'assassinate' && !act && this.canAssassinate()) this.assassinate(g.context.target);
        else if (act || !(this.dashKill() || this.throwIfFar())) this.attack();
        act = this.action;
      } else if (canChain && inp.held('attack') > 0.34 && act.move !== this.weapon.heavy) {
        this.rig.startMove(this.weapon.heavy);
        this.action = act = { type: 'charge', move: this.weapon.heavy, t: 0, charge: 0 };
      }
    }
    if (!act && inp.held('attack') > 0.34) {
      this.rig.startMove(this.weapon.heavy);
      this.action = act = { type: 'charge', move: this.weapon.heavy, t: 0, charge: 0 };
    }

    let speed = 0;
    let dir = Math.atan2(mv.y, mv.x);
    if (mag > 0.05) {
      speed = this.crouch ? 74 * s.speed : mag < 0.72 ? 96 * s.speed : this.speed();
    }
    let turn = true;

    if (act) {
      turn = false;
      if (act.type === 'dodge') {
        act.t += dt / act.dur;
        const k = 1 - act.t * act.t * 0.7;
        this.vx = Math.cos(act.a) * 520 * k;
        this.vy = Math.sin(act.a) * 520 * k;
        act.echo = (act.echo ?? 0) - dt;
        if (act.echo <= 0 && act.t < 0.8) {
          act.echo = 0.04;
          g.scene.ghost(this.rig, this.weapon.color);
        }
        if (act.t >= 1) this.action = null;
      } else if (act.type === 'hurt') {
        act.t += dt / act.dur;
        this.vx *= 0.8;
        this.vy *= 0.8;
        if (act.t >= 1) this.action = null;
      } else if (act.type === 'charge') {
        const hold = act.move.hit[0] * 0.62;
        act.t = Math.min(hold, act.t + dt / act.move.dur);
        act.charge += dt;
        speed *= 0.4;
        this.facing = this.aim(this.weapon.ranged ? 400 : this.weapon.reach * 2.4);
        g.scene.glow(this.x, this.y, 26 + Math.min(1, act.charge) * 26, this.weapon.color, 0.35, 28);
        if (Math.random() < dt * 26) g.scene.burst(this.x, this.y, this.weapon.color, 1, { speed: 30, up: 120, grav: -40 });
        this.accelerate(dt, dir, speed);
        if (!inp.down.attack) this.heavy(act.t);
      } else {
        const m = act.move;
        const prev = act.t;
        act.t = Math.min(1, act.t + (dt / m.dur) * (act.type === 'attack' ? this.weapon.speed : 1));
        // lunge carries the body through the anticipation and strike
        const a0 = m.hit[0] * 0.6;
        const a1 = Math.min(1, m.hit[1]);
        const span = Math.max(0, Math.min(act.t, a1) - Math.max(prev, a0));
        const lunge = m.lunge && a1 > a0 ? (m.lunge * span) / (a1 - a0) : 0;
        this.vx = this.vy = 0;
        if (lunge > 0 && !g.enemies.some((e) => e.alive && Math.hypot(e.x - this.x, e.y - this.y) < 24 && Math.abs(angDiff(this.facing, Math.atan2(e.y - this.y, e.x - this.x))) < 1)) {
          g.nav.move(this, Math.cos(this.facing) * lunge, Math.sin(this.facing) * lunge, true);
        }
        // gentle steering keeps attacks mobile
        if (mag > 0.05 && act.type !== 'assassinate') g.nav.move(this, mv.x * 34 * dt, mv.y * 34 * dt, true);
        if (act.type === 'attack') {
          if (!this.weapon.ranged && prev < m.hit[0] && act.t >= m.hit[0]) {
            const big = act.heavy || m === this.weapon.heavy;
            this.swingSide = -(this.swingSide ?? -1);
            g.scene.slash(this.x, this.y, this.facing, Math.min(100, this.weapon.reach * (big ? 1.5 : 1.15)), this.weapon.color, { flip: this.swingSide, sweep: big ? 4.6 : 2.7, life: big ? 0.34 : 0.22 });
          }
          this.strike(act, prev);
        }
        if (act.type === 'assassinate' && prev < 0.42 && act.t >= 0.42) g.resolveAssassination(act.target, act.execute);
        if (act.t >= 1) {
          this.action = null;
          this.comboTimer = 0.42;
        } else if (act.type === 'attack' && act.t >= (m.queue ?? 0.7)) {
          this.comboTimer = 0.42;
          // movement cancels late recovery
          if (mag > 0.6 && act.t > 0.86 && !inp.down.attack) this.action = null;
        }
      }
      if (this.action?.type === 'dodge' || this.action?.type === 'hurt') g.nav.move(this, this.vx * dt, this.vy * dt, true);
      if (this.action?.type === 'charge') g.nav.move(this, this.vx * dt, this.vy * dt, true);
    } else {
      this.accelerate(dt, dir, speed);
      const before = { x: this.x, y: this.y };
      g.nav.move(this, this.vx * dt, this.vy * dt, true);
      const moved = Math.hypot(this.x - before.x, this.y - before.y);
      // feet and animation follow real displacement, even against walls
      this.vx = (this.x - before.x) / dt;
      this.vy = (this.y - before.y) / dt;
      this.footsteps(moved);
    }
    if (turn && mag > 0.05) this.facing = dir;
    this.updateVisibility();
  }

  accelerate(dt, dir, speed) {
    const tx = Math.cos(dir) * speed || 0;
    const ty = Math.sin(dir) * speed || 0;
    // a short wind-up and settle gives the body weight; reversing bites harder
    const reverse = tx * this.vx + ty * this.vy < 0;
    const rate = (speed ? (reverse ? 2100 : 1050) : 1350) * dt;
    if (!speed && this.ran) {
      this.game.scene.dust(this.x, this.y, 5, Math.atan2(this.vy, this.vx));
      this.ran = false;
    } else if (Math.hypot(this.vx, this.vy) > 150) this.ran = true;
    this.vx = approach(this.vx, tx, rate);
    this.vy = approach(this.vy, ty, rate);
  }

  footsteps(moved) {
    const g = this.game;
    this.stepDist += moved;
    if (this.stepDist < 34) return;
    this.stepDist = 0;
    if (Math.hypot(this.vx, this.vy) > 125) g.scene.dust(this.x, this.y, 2, Math.atan2(-this.vy, -this.vx));
    const tile = g.nav.tile(this.x, this.y);
    const spd = Math.hypot(this.vx, this.vy);
    g.scene.life.tread(this.x, this.y, tile, spd > 125);
    let loud = spd > 125 ? 120 : this.crouch ? 0 : 45;
    if (tile === T.WATER) {
      loud += 50;
      g.audio.sfx('splash', this.crouch ? 0.4 : 1);
      g.scene.ring(this.x, this.y, 18, 0x6a9cff, 0.5, 1.5);
    } else if (tile === T.BONES) {
      loud += this.crouch ? 40 : 110;
      g.audio.sfx('crunch');
    } else g.audio.sfx('step', spd > 125 ? 1 : 0.45);
    if (loud) {
      g.noise(this.x, this.y, loud * this.stats.noise, 'step');
      if (loud > 80) g.scene.ring(this.x, this.y, loud * this.stats.noise * 0.55, 0x8890b0, 0.45, 1);
    }
  }

  // sweep the drawn blade through the angle it covered this step
  strike(act, prevT) {
    const g = this.game;
    const m = act.move;
    const w = this.weapon;
    if (act.t < m.hit[0] || prevT > m.hit[1]) return;
    if (w.ranged) {
      if (!act.shot) {
        act.shot = true;
        g.fireArrow(m.shoot);
      }
      return;
    }
    if (m.shock && !act.shocked && act.t >= m.hit[1] - 0.04) {
      act.shocked = true;
      g.shockwave(this.x + Math.cos(this.facing) * 38, this.y + Math.sin(this.facing) * 38, m.shock, m.dmg * 0.55, m.pull || act.pull);
    }
    const stance = w.stance;
    const lo = Math.max(prevT, m.hit[0]);
    const hi = Math.min(act.t, m.hit[1]);
    const hands = m.hand === 'both' ? ['r', 'l'] : [m.hand];
    let ext = 1;
    const spans = [];
    for (const h of hands) {
      let min = Infinity;
      let max = -Infinity;
      for (let i = 0; i <= 4; i++) {
        const p = sampleMove(m, lo + ((hi - lo) * i) / 4, this.rig.from, stance);
        const a = p.spin + p.tw + (h === 'r' ? p.ry : p.ly);
        min = Math.min(min, a);
        max = Math.max(max, a);
        ext = Math.max(ext, p.ext);
      }
      spans.push([min, max]);
    }
    const reach = w.blade === 'chain' ? Math.max(52, (w.reach * ext) / 4.2) : w.reach * (m.ext ?? 1) * g.reachBonus;
    const arc = m.arc ?? w.arc;
    for (const e of g.hittables()) {
      if (act.hit.has(e)) continue;
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      if (d > reach + e.radius) continue;
      if (d > 22) {
        const rel = (angDiff(this.facing, Math.atan2(e.y - this.y, e.x - this.x)) * 180) / Math.PI;
        const wide = arc + (Math.atan2(e.radius, d) * 180) / Math.PI;
        if (!spans.some(([a, b]) => [-360, 0, 360].some((k) => rel + k >= a - wide && rel + k <= b + wide))) continue;
        if (!g.nav.los(this.x, this.y, e.x, e.y)) continue;
      }
      act.hit.add(e);
      g.playerStrike(e, act);
    }
  }

  updateVisibility() {
    const g = this.game;
    this.lightV = g.scene.lightAt(this.x, this.y);
    const spd = Math.hypot(this.vx, this.vy);
    let v = 0.12 + this.lightV * 1.05;
    v *= spd > 125 ? 1.25 : spd > 8 ? (this.crouch ? 0.65 : 0.95) : this.crouch ? 0.5 : 0.75;
    if (this.action?.type === 'attack') v *= 1.3;
    if (g.nav.tile(this.x, this.y) === T.GRASS) v *= this.crouch ? 0.12 : 0.6;
    if (g.nav.tile(this.x, this.y) === T.BUSH) v *= this.crouch ? 0.04 : 0.15;
    if (g.scene.darkZones.some((z) => Math.hypot(z.x - this.x, z.y - this.y) < z.r)) v *= 0.12;
    if (this.hidden > 0 || g.controlled) v *= 0.05;
    this.vis = clamp(v, 0.02, 1);
  }

  draw(dt) {
    const g = this.game;
    const act = this.action;
    const speed = Math.hypot(this.vx, this.vy);
    this.rig.update(dt, {
      facing: this.facing,
      vx: this.vx,
      vy: this.vy,
      crouch: this.crouch,
      alert: g.inCombat,
      move: act?.move,
      t: act?.t ?? 0,
      roll: act?.type === 'dodge' ? clamp(act.t * 1.15, 0, 1) : -1,
      hurt: act?.type === 'hurt' ? 1 - act.t : 0,
      dead: this.dead,
      turnRate: act ? 40 : 15,
    });
    this.rig.g.position.set(this.x, this.y * SQUASH);
    this.rig.g.zIndex = this.y * SQUASH;
    const concealed = this.vis < 0.22;
    this.rig.g.alpha = this.dead >= 0 ? 1 - this.dead * 0.6 : this.hidden > 0 || g.controlled ? 0.3 : 1;
    // in shadow he darkens; turning see-through made him look like a flat decal
    this.rig.g.tint = this.hurtFlash > 0 ? 0xff8090 : concealed ? 0xdcd8ee : 0xffffff;

    const sc = g.scene;
    sc.decals.ellipse(this.x, this.y * SQUASH, 13, 7).fill({ color: 0x000000, alpha: 0.45 });
    sc.decals.ellipse(this.x, this.y * SQUASH, 16, 16 * SQUASH).stroke({ width: 1.6, color: this.rig.style.trim, alpha: concealed ? 0.25 : 0.65 });
    if (this.dead < 0) {
      // the dash circle: lit when ready, red with a foe inside, refilling when spent
      const ready = this.dashCd <= 0 && !this.spotted();
      const hot = ready && !!this.inCircle();
      const color = hot ? 0xff4a5e : 0xc9a0ff;
      const ry = STRIKE_RADIUS * SQUASH, cy = this.y * SQUASH;
      sc.decals.ellipse(this.x, cy, STRIKE_RADIUS, ry)
        .fill({ color, alpha: hot ? 0.1 : ready ? 0.04 : 0 })
        .stroke({ width: hot ? 2.8 : 2, color, alpha: hot ? 0.95 : ready ? 0.7 : 0.18 });
      if (!ready) {
        const end = (1 - this.dashCd / DASH_COOLDOWN) * Math.PI * 2;
        for (let i = 0; i <= 40; i++) {
          const q = -Math.PI / 2 + (end * i) / 40;
          sc.decals[i ? 'lineTo' : 'moveTo'](this.x + Math.cos(q) * STRIKE_RADIUS, cy + Math.sin(q) * ry);
        }
        sc.decals.stroke({ width: 2, color, alpha: 0.6 });
      }
    }
    sc.glow(this.x, this.y, 52, this.rig.style.trim, 0.26, 28, true);
    sc.glow(this.x, this.y, 80, 0x8a94c8, 0.1, 0, true);

    // trails sampled from the same keyframes that move the blade
    if (act?.type === 'attack' && !this.weapon.ranged && this.rig.from && this.weapon.blade !== 'dagger') { // the dagger frames paint their own
      const m = act.move;
      const end = Math.min(act.t, m.hit[1] + 0.08);
      const start = Math.max(m.hit[0] - 0.04, act.t - 0.2);
      if (end > start) {
        const hands = m.hand === 'both' ? ['r', 'l'] : [m.hand];
        for (const h of hands) {
          let prev = null;
          for (let i = 0; i <= 12; i++) {
            const pose = sampleMove(m, start + ((end - start) * i) / 12, this.rig.from, this.weapon.stance);
            const p = this.rig.bladePoints(pose, h);
            if (prev) {
              const ox = this.x;
              const oy = this.y * SQUASH;
              sc.fx.poly([ox + prev.a.x, oy + prev.a.y, ox + prev.b.x, oy + prev.b.y, ox + p.b.x, oy + p.b.y, ox + p.a.x, oy + p.a.y])
                .fill({ color: this.weapon.color, alpha: 0.04 + (i / 12) * 0.5 });
              sc.fx.moveTo(ox + prev.b.x, oy + prev.b.y).lineTo(ox + p.b.x, oy + p.b.y).stroke({ width: 1.6, color: 0xffffff, alpha: (i / 12) * 0.7 });
            }
            prev = p;
          }
        }
      }
    }
    // weapon glints follow the hand sockets
    if (!this.weapon.ranged) {
      const t = this.rig.sockets.tipR;
      sc.glow(this.x + t.x, this.y, 9, this.weapon.color, 0.55, -t.y);
      if (this.weapon.hands === 'dual') sc.glow(this.x + this.rig.sockets.tipL.x, this.y, 9, this.weapon.color, 0.55, -this.rig.sockets.tipL.y);
    }
  }
}
