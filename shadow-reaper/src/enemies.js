// Enemy archetypes, perception, memory, communication and boss phases.
// Enemies only ever act on what they have legitimately seen or heard.
import { Rig, SQUASH } from './rig.js';
import { ENEMY_MOVES as M } from './weapons.js';
import { TILE, T, walkable } from './gen.js';
import { clamp, angDiff, angApproach, TAU, lerp } from './core.js';

const weapon = (blade, len, color, hands = 'one', stance = {}) => ({
  blade, len, color, hands, grip: 9,
  stance: { r: [7, 10, 24], ry: 15, rp: -20, l: [3, -9, 24], ly: 0, lp: -30, tw: 0, spin: 0, lean: 0.05, drop: 0, ext: 1, ...stance },
});

const look = (o) => ({ outline: 0x9a3c50, legs: 0x23242e, boots: 0x14141c, arms: 0x2b2c38, hands: 0x8a7a72, face: 0x120a0e, eye: 0xffb060, trim: 0x8c8062, pauldron: 0x4a4d5e, hood: 0x3c3f4e, cloak: null, ...o });

export const TYPES = {
  guard: { name: 'Fortress Guard', hp: 46, speed: 92, range: 300, fov: 1.05, hear: 1, reach: 50, moves: [M.slash, M.thrust], weapon: weapon('sword', 22, 0xffa060), style: look({ sheet: 'guard', height: 56, gait: { walk: 40, run: 40, creep: 29 }, outline: 0x8a3446}) },
  knight: { name: 'Armoured Knight', hp: 110, speed: 66, range: 270, fov: 0.95, hear: 0.8, reach: 58, armor: 0.55, poise: 2, moves: [M.overhead, M.slash], weapon: weapon('katana', 32, 0xffd070, 'two', { r: [8, 4, 25], rp: 40 }), style: look({ body: 0x6b7186, pauldron: 0x8a90a8, hood: 0x777e96, arms: 0x5c6278, legs: 0x4a5064, head_style: 'helm', trim: 0xc8a860, bulk: 1.3, scale: 1.12, sheet: 'guard', height: 64, tint: 0xb4bcd8, gait: { walk: 44, run: 44, creep: 29 }, outline: 0x8a7430}) },
  hunter: { name: 'Shadow Hunter', hp: 52, speed: 118, range: 320, fov: 0.95, hear: 1.3, nightEyes: 0.55, reach: 52, moves: [M.flurry, M.thrust], weapon: weapon('dagger', 17, 0x60ff90, 'dual', { l: [6, -10, 25] }), style: look({ body: 0x20352c, hood: 0x2c4a3a, cloak: 0x1a2c24, eye: 0x70ff90, trim: 0x60c080, scale: 0.98, paint: 'hero', frames: 'reaper', frameHeight: 60, gait: { walk: 62, run: 86, creep: 56 }, lift: 6, stride: 1.12, tint: 0x9ce8b0, outline: 0x2f7a50}) },
  archer: { name: 'Spectral Archer', hp: 34, speed: 88, range: 370, fov: 0.85, hear: 0.9, reach: 330, keep: 215, ranged: true, moves: [M.shoot], weapon: weapon('bow', 22, 0x6ff0e0, 'bow', { l: [10, -9, 28], r: [4, 8, 26] }), style: look({ body: 0x2a4650, hood: 0x356070, cloak: 0x24404a, eye: 0x9ffff0, face: 0x061418, scale: 0.98, sheet: 'archer', height: 55, gait: { walk: 38, run: 38, creep: 29 }, outline: 0x2a7a78}) },
  mage: { name: 'Dark Mage', hp: 42, speed: 70, range: 300, fov: 1.1, hear: 1, reach: 280, keep: 190, spell: true, moves: [M.spell], weapon: weapon('staff', 26, 0xd070ff, 'one', { r: [9, 10, 26], rp: 78 }), style: look({ body: 0x3a2250, legs: 0x2a183c, hood: 0x4c2a68, cloak: 0x2e1a44, head_style: 'hat', eye: 0xf090ff, trim: 0xc080ff, scale: 1.02, sheet: 'mage', height: 57, gait: { walk: 40, run: 40, creep: 29 }, outline: 0x6a2a8a}) },
  sentinel: { name: 'Magical Sentinel', hp: 70, speed: 48, range: 330, fov: 0.62, hear: 0, reach: 250, keep: 170, spell: true, construct: true, nightEyes: 0.45, moves: [M.spell], weapon: weapon('staff', 20, 0x60c8ff, 'one', { r: [10, 8, 28], rp: 90 }), style: look({ body: 0x2c4868, legs: 0x1c3048, arms: 0x3a5a80, pauldron: 0x5a86b0, hood: 0x6a9cc8, face: 0x081420, eye: 0xc0f0ff, trim: 0x80e0ff, head_style: 'crown', bulk: 1.15, scale: 1.1, sheet: 'golem', height: 62, gait: { walk: 40, run: 40, creep: 29 }, outline: 0x205a8a}) },
  assassin: { name: 'Elite Assassin', hp: 90, speed: 140, range: 320, fov: 1.15, hear: 1.3, nightEyes: 0.45, reach: 52, elite: true, evade: 0.4, moves: [M.flurry, M.thrust], weapon: weapon('dagger', 19, 0xff4060, 'dual', { l: [6, -10, 25] }), style: look({ body: 0x2c1018, hood: 0x501622, cloak: 0x2a0a12, eye: 0xff5068, trim: 0xff4060, scale: 1.04, paint: 'hero', frames: 'reaper', frameHeight: 66, gait: { walk: 62, run: 86, creep: 56 }, lift: 6, stride: 1.12, tint: 0xff9c94, outline: 0x9a2c3c}) },
  summoner: { name: 'Summoner', hp: 80, speed: 62, range: 300, fov: 1.1, hear: 1, reach: 260, keep: 220, spell: true, summon: true, elite: true, moves: [M.spell], weapon: weapon('staff', 28, 0x80ff70, 'two', { r: [9, 6, 24], rp: 75 }), style: look({ body: 0x233822, legs: 0x182818, hood: 0x2f5230, cloak: 0x1e3420, head_style: 'horns', eye: 0xa0ff80, trim: 0xd8d0a8, scale: 1.08, sheet: 'mage', height: 61, tint: 0xc8b0e8, gait: { walk: 43, run: 43, creep: 29 }, outline: 0x2f7a40}) },
  shield: { name: 'Shield Guardian', hp: 84, speed: 62, range: 270, fov: 1.0, hear: 0.9, reach: 48, shield: true, turn: 2.6, poise: 1.5, moves: [M.bash, M.thrust], weapon: weapon('sword', 20, 0xffd070), style: look({ body: 0x55483a, pauldron: 0x7a6848, hood: 0x6a5a40, head_style: 'helm', trim: 0xe0c070, shield: true, bulk: 1.2, scale: 1.08, sheet: 'guard', height: 58, tint: 0xd8c8b8, gait: { walk: 42, run: 42, creep: 29 }, outline: 0x8a3446}) },
  beast: { name: 'Guard Hound', hp: 38, speed: 150, range: 230, fov: 1.2, hear: 1.6, scent: 74, reach: 40, beast: true, moves: [M.bite], weapon: null, style: look({ beast: true, body: 0x2a2030, legs: 0x1c1422, hood: 0x32243a, trim: 0x8a50c0, eye: 0xff4050, scale: 0.95, sheet: 'hound', height: 33, stride: 1.4, gait: { walk: 34, run: 52, creep: 29 }, outline: 0x6a3a20}) },

  king: { name: 'The Hollow King', title: 'Sovereign of the empty throne', hp: 760, speed: 72, range: 340, fov: 1.4, hear: 1, reach: 74, boss: true, poise: 7, moves: [M.overhead, M.slash, M.thrust], weapon: weapon('scythe', 34, 0x9a70ff, 'two', { r: [8, 7, 25], rp: 55 }), style: look({ body: 0x2e2a48, legs: 0x201c34, arms: 0x3a3458, hood: 0x8a84a8, face: 0x06040c, pauldron: 0x5a5280, cloak: 0x1a1430, eye: 0xb890ff, trim: 0xd8b45a, head_style: 'crown', bulk: 1.12, scale: 1.55, sheet: 'king', height: 96, gait: { walk: 52, run: 52, creep: 29 }, outline: 0x6a44b0 }) },
  executioner: { name: 'The Crimson Executioner', title: 'He relights what you extinguish', hp: 780, speed: 80, range: 340, fov: 1.3, hear: 1, reach: 76, boss: true, poise: 8, charger: true, moves: [M.overhead, M.slash], weapon: weapon('hammer', 30, 0xff4a38, 'two', { r: [8, 8, 23], rp: 45 }), style: look({ body: 0x5a1c1c, legs: 0x2c1010, arms: 0x74382c, hood: 0x40100e, cloak: null, eye: 0xffd040, trim: 0xff7040, spikes: true, head_style: 'horns', bulk: 1.55, scale: 1.6, sheet: 'colossus', height: 86, gait: { walk: 56, run: 56, creep: 29 }, outline: 0xa03020}) },
  mirror: { name: 'The Mirror Assassin', title: 'Your reflection, unchained', hp: 620, speed: 142, range: 360, fov: 2.2, hear: 1.3, nightEyes: 0.7, reach: 58, boss: true, poise: 6, evade: 0.3, moves: [M.flurry, M.thrust, M.slash], weapon: weapon('mirror', 24, 0xe8e0ff, 'dual', { l: [6, -10, 25] }), style: look({ body: 0xb8b4d0, legs: 0x6c6888, arms: 0x8884a0, hood: 0xd8d4f0, cloak: 0x807aa8, face: 0x14101c, eye: 0xff3060, trim: 0xffffff, scale: 1.2, paint: 'hero', frames: 'reaper', frameHeight: 70, gait: { walk: 62, run: 86, creep: 56 }, lift: 6, stride: 1.12, tint: 0xd8d0ff, outline: 0xc02850}) },
};

export const TRAITS = ['cautious', 'aggressive', 'curious', 'disciplined', 'distractible', 'protective', 'fearful'];

const SHOUT_RANGE = 260;

export class Enemy {
  constructor(game, type, x, y, opts = {}) {
    const def = TYPES[type];
    this.game = game;
    this.type = type;
    this.def = def;
    const rng = game.rng;
    this.trait = opts.trait ?? rng.pick(TRAITS);
    this.x = x;
    this.y = y;
    this.vx = this.vy = 0;
    this.radius = def.boss ? 15 : def.beast ? 11 : 10;
    const tough = 1 + game.depth * (def.boss ? 0.03 : 0.12);
    this.maxHp = Math.round(def.hp * tough * (opts.hpMul ?? 1));
    this.hp = this.maxHp;
    this.facing = rng.range(-Math.PI, Math.PI);
    this.state = 'patrol';
    this.detect = 0;
    this.lastSeen = null;
    this.timer = 0;
    this.lost = 0;
    this.cool = rng.range(0.4, 1.2);
    this.path = null;
    this.pathTimer = 0;
    this.action = null;
    this.stunned = 0;
    this.slow = 0;
    this.frozen = 0;
    this.chill = 0;
    this.bleed = 0;
    this.flash = 0;
    this.poise = 0;
    this.kx = this.ky = 0;
    this.deathDir = 1;
    this.knees = false;
    this.deathSpin = 0;
    this.dead = -1;
    this.alive = true;
    this.phase = 1;
    this.skill = 4;
    this.ward = opts.ward ?? null;
    this.target = opts.target ?? false;
    this.decoy = opts.decoy ?? false;
    this.summoned = opts.summoned ?? false;
    this.ally = 0;
    this.patrol = opts.patrol ?? this.makePatrol();
    this.patrolAt = 0;
    this.rig = new Rig(def.style, def.weapon);
    this.rig.g.isRig = true;
    this.rig.facing = this.facing;
    game.scene.actors.addChild(this.rig.g);
  }

  makePatrol() {
    const { game } = this;
    const pts = [{ x: this.x, y: this.y }];
    const rng = game.rng;
    for (let i = 0; i < 14 && pts.length < 4; i++) {
      const px = this.x + rng.range(-240, 240);
      const py = this.y + rng.range(-200, 200);
      if (game.nav.fits(px, py, this.radius, false) && game.nav.path(this.x, this.y, px, py, 260)) pts.push({ x: px, y: py });
    }
    if (rng.chance(0.18)) return [pts[0]];
    return pts;
  }

  get calm() {
    return this.state === 'patrol' || this.state === 'return' || this.state === 'curious';
  }

  get unaware() {
    return this.state !== 'combat';
  }

  stun(t) {
    this.stunned = Math.max(this.stunned, t);
    this.action = null;
  }

  // knocked back: a velocity that bleeds off, so bodies slide instead of jumping
  push(a, speed) {
    this.kx += Math.cos(a) * speed;
    this.ky += Math.sin(a) * speed;
  }

  slide(dt) {
    const speed = Math.hypot(this.kx, this.ky);
    if (speed < 6) {
      this.kx = this.ky = 0;
      return;
    }
    const g = this.game;
    const x = this.x;
    const y = this.y;
    g.nav.move(this, this.kx * dt, this.ky * dt, false);
    if (speed > 170 && Math.hypot(this.x - x, this.y - y) < speed * dt * 0.4) g.wallSlam(this, Math.atan2(this.ky, this.kx));
    const keep = Math.exp(-10 * dt);
    this.kx *= keep;
    this.ky *= keep;
  }

  destroy() {
    this.rig.destroy();
  }

  // ---------- perception ----------
  sees(px, py, range, cone) {
    const d = Math.hypot(px - this.x, py - this.y);
    if (d > range) return null;
    const off = Math.abs(angDiff(this.facing, Math.atan2(py - this.y, px - this.x)));
    if (off > cone) return null;
    if (!this.game.nav.los(this.x, this.y, px, py)) return null;
    return { d, off };
  }

  viewRange() {
    let r = this.def.range * this.game.mods.vision;
    if (this.trait === 'cautious') r *= 1.12;
    return r;
  }

  perceive(dt) {
    const g = this.game;
    const p = g.player;
    const range = this.viewRange();
    const cone = this.state === 'combat' ? Math.max(this.def.fov, 1.9) : this.def.fov;
    let best = null;
    let rate = 0;

    // illusions draw the eye unless this foe is warded against them
    if (this.ward !== 'clone') {
      for (const a of g.allies) {
        if (!a.lure) continue;
        const s = this.sees(a.x, a.y, range, cone);
        if (s) {
          best = a;
          rate = 2.2;
          break;
        }
      }
    }
    if (!best && p.dead < 0 && !g.controlled) {
      let vis = p.vis;
      if (this.def.nightEyes) vis = Math.max(vis, p.hidden > 0 ? 0.03 : this.def.nightEyes * (p.crouch ? 0.5 : 1));
      const s = this.sees(p.x, p.y, range, cone);
      if (s) {
        const near = 1 - s.d / range;
        rate = vis * (0.35 + near * near * 3.4) * (s.off > cone * 0.65 ? 0.6 : 1);
        if (vis < 0.14 && s.d > 70) rate = 0;
        if (rate > 0.02) best = p;
      }
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      const moving = Math.hypot(p.vx, p.vy);
      const sense = this.def.scent ?? (moving > 125 ? 58 : this.state === 'combat' ? 70 : 0);
      if (d < sense && g.nav.los(this.x, this.y, p.x, p.y)) {
        best = p;
        rate = Math.max(rate, this.def.scent && p.hidden <= 0 ? 0.9 : 1.2);
      }
    }
    rate *= g.mods.detect;

    if (best) {
      this.detect = Math.min(1, this.detect + rate * dt);
      if (this.detect > 0.18 || this.state === 'combat') {
        this.lastSeen = { x: best.x, y: best.y };
        this.lost = 0;
      }
      this.seeing = best;
    } else {
      this.seeing = null;
      const decay = this.state === 'combat' ? 0.08 : this.trait === 'distractible' ? 0.4 : 0.22;
      this.detect = Math.max(0, this.detect - decay * dt);
    }

  }

  hear(x, y, radius, kind) {
    if (!this.alive || this.ally > 0 || this.state === 'combat' || this.def.hear === 0) return;
    let r = radius * this.def.hear;
    if (this.trait === 'distractible') r *= 1.3;
    if (Math.hypot(x - this.x, y - this.y) > r) return;
    this.lastSeen = { x, y };
    this.detect = Math.max(this.detect, kind === 'combat' ? 0.6 : 0.3);
    if (this.state !== 'investigate') this.setState(this.detect >= 0.45 || this.trait === 'curious' ? 'investigate' : 'curious');
    this.path = null;
  }

  // tell nearby allies where to look (not where the player is now)
  shout(combat) {
    const g = this.game;
    const range = SHOUT_RANGE * (this.trait === 'disciplined' ? 1.25 : 1);
    g.scene.ring(this.x, this.y, range * 0.6, combat ? 0xff5050 : 0xffd060, 0.5, 2);
    for (const e of g.enemies) {
      if (e === this || !e.alive || e.state === 'combat' || e.ally > 0 || !this.lastSeen) continue;
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      if (d > range * (e.trait === 'protective' ? 1.5 : 1)) continue;
      e.lastSeen = { ...this.lastSeen };
      if (combat) {
        e.detect = Math.max(e.detect, 0.75);
        e.setState('alert');
      } else {
        e.detect = Math.max(e.detect, 0.46);
        e.setState('investigate');
      }
    }
  }

  setState(s) {
    if (this.state === s) return;
    const prev = this.state;
    this.state = s;
    this.timer = 0;
    this.path = null;
    const g = this.game;
    if (s === 'combat') {
      this.detect = 1;
      this.shoutIn = this.trait === 'disciplined' ? 0.45 : 0.9;
      this.cool = Math.max(this.cool, this.trait === 'aggressive' ? 0.3 : 0.6);
      if (prev !== 'search') {
        g.onSpotted(this);
        g.audio.sfx('spot');
      }
    } else if (s === 'curious' && prev === 'patrol') g.audio.sfx('curious');
    else if (s === 'search') this.searches = 3;
  }

  alertness(dt) {
    if (this.state === 'combat') {
      if (this.seeing) this.lost = 0;
      else this.lost += dt;
      if (this.lost > (this.def.boss ? 30 : 2.4)) {
        this.detect = 0.6;
        this.setState('search');
      }
      return;
    }
    if (this.detect >= 1) this.setState('combat');
    else if (this.seeing) {
      if (this.detect >= 0.45 && this.state !== 'alert') this.setState('investigate');
      else if (this.detect >= 0.2 && (this.state === 'patrol' || this.state === 'return')) this.setState('curious');
    }
  }

  // ---------- movement ----------
  goTo(tx, ty, speed, dt) {
    const nav = this.game.nav;
    const d = Math.hypot(tx - this.x, ty - this.y);
    if (d < 10) return true;
    let gx = tx;
    let gy = ty;
    this.pathTimer -= dt;
    if (!nav.walkLine(this.x, this.y, tx, ty, this.radius)) {
      if (!this.path || this.pathTimer <= 0) {
        this.path = nav.path(this.x, this.y, tx, ty);
        this.pathTimer = 0.7 + Math.random() * 0.3;
        if (!this.path) return true;
      }
      while (this.path.length > 1 && Math.hypot(this.path[0].x - this.x, this.path[0].y - this.y) < 16) this.path.shift();
      if (!this.path.length) return true;
      gx = this.path[0].x;
      gy = this.path[0].y;
    } else this.path = null;
    const a = Math.atan2(gy - this.y, gx - this.x);
    this.vx = Math.cos(a) * speed;
    this.vy = Math.sin(a) * speed;
    this.turn(a, dt);
    return false;
  }

  turn(a, dt, rate) {
    this.facing = angApproach(this.facing, a, (rate ?? this.def.turn ?? (this.state === 'combat' ? 8 : 4.5)) * dt);
  }

  // ---------- update ----------
  update(dt) {
    const g = this.game;
    if (this.frozen <= 0 && (this.kx || this.ky)) this.slide(dt);
    if (!this.alive) {
      this.flash = Math.max(0, this.flash - dt * 6);
      const before = this.dead;
      this.dead = Math.min(1, this.dead + dt * (this.def.boss ? 1.1 : 3));
      if (this.deathSpin) {
        this.facing += this.deathSpin * dt;
        this.deathSpin *= Math.exp(-5 * dt);
      }
      // the body meets the floor
      if (before < 0.82 && this.dead >= 0.82 && !this.dissolve) g.bodyFall(this);
      return;
    }
    this.flash = Math.max(0, this.flash - dt * 6);
    this.vx = this.vy = 0;
    if (this.bleed > 0) {
      this.bleed -= dt;
      g.damageEnemy(this, 6 * dt, { silent: true, dot: true });
      if (!this.alive) return;
    }
    this.poise = Math.max(0, this.poise - dt * 0.25);
    if (this.frozen > 0) {
      this.frozen -= dt;
      return;
    }
    this.slow = Math.max(0, this.slow - dt);
    if (this.slow > 0) dt *= 0.55;
    else this.chill = Math.max(0, this.chill - dt * 0.3);
    if (this.stunned > 0) {
      this.stunned -= dt;
      return;
    }
    if (g.controlled === this) return this.controlled(dt);
    if (this.ally > 0) return this.fightFor(dt);

    this.perceive(dt);
    this.alertness(dt);
    this.timer += dt;
    this.cool -= dt;
    if (this.def.boss) this.bossLogic(dt);
    if (this.shoutIn > 0 && this.state === 'combat') {
      this.shoutIn -= dt;
      if (this.shoutIn <= 0) this.shout(true);
    }
    if (this.action) this.runAction(dt);
    else this.think(dt);
    this.applyMotion(dt);
  }

  applyMotion(dt) {
    const g = this.game;
    if (!this.vx && !this.vy) return;
    const bx = this.x;
    const by = this.y;
    g.nav.move(this, this.vx * dt, this.vy * dt, false);
    this.vx = (this.x - bx) / dt;
    this.vy = (this.y - by) / dt;
  }

  think(dt) {
    const g = this.game;
    const def = this.def;
    let speed = def.speed * (g.wary && this.state !== 'combat' ? 1.12 : 1);
    switch (this.state) {
      case 'patrol': {
        if (this.patrol.length === 1) {
          this.turn(this.facing + Math.sin(this.timer * 0.5 + this.x) * 1.2, dt, 0.8);
          if (Math.hypot(this.patrol[0].x - this.x, this.patrol[0].y - this.y) > 14) this.goTo(this.patrol[0].x, this.patrol[0].y, speed * 0.45, dt);
          break;
        }
        if (this.wait > 0) {
          this.wait -= dt;
          this.turn(this.facing + Math.sin(this.wait * 2.4), dt, 1.6);
          break;
        }
        const p = this.patrol[this.patrolAt % this.patrol.length];
        if (this.goTo(p.x, p.y, speed * 0.45, dt)) {
          this.patrolAt++;
          this.wait = g.rng.range(0.8, 2.6);
        }
        break;
      }
      case 'curious':
        if (this.lastSeen) this.turn(Math.atan2(this.lastSeen.y - this.y, this.lastSeen.x - this.x), dt, 3);
        if (this.timer > 1.6 && !this.seeing) this.setState(this.trait === 'curious' && this.lastSeen ? 'investigate' : 'return');
        break;
      case 'investigate':
      case 'alert':
        if (!this.lastSeen) { this.setState('return'); break; }
        if (this.state === 'investigate' && this.timer < (this.trait === 'cautious' ? 0.9 : 0.4)) {
          this.turn(Math.atan2(this.lastSeen.y - this.y, this.lastSeen.x - this.x), dt, 5);
          break;
        }
        if (this.goTo(this.lastSeen.x, this.lastSeen.y, speed * (this.state === 'alert' ? 0.95 : 0.6), dt) || this.timer > 9) this.setState('search');
        break;
      case 'search': {
        if (!this.spot) {
          const c = this.lastSeen ?? this;
          for (let i = 0; i < 8 && !this.spot; i++) {
            const x = c.x + g.rng.range(-130, 130);
            const y = c.y + g.rng.range(-110, 110);
            if (g.nav.fits(x, y, this.radius, false)) this.spot = { x, y };
          }
          this.spot ??= { x: this.x, y: this.y };
          this.look = 0;
        }
        if (this.goTo(this.spot.x, this.spot.y, speed * 0.65, dt)) {
          this.look += dt;
          this.turn(this.facing + 2, dt, 2.6);
          if (this.look > 1.3) {
            this.spot = null;
            if (--this.searches <= 0) this.setState('return');
          }
        }
        if (this.timer > 16) this.setState('return');
        break;
      }
      case 'return': {
        this.spot = null;
        const p = this.patrol[this.patrolAt % this.patrol.length];
        if (this.goTo(p.x, p.y, speed * 0.5, dt)) this.setState('patrol');
        break;
      }
      case 'combat':
        this.combat(dt, speed);
        break;
    }
  }

  combat(dt, speed) {
    const g = this.game;
    const def = this.def;
    const t = this.lastSeen;
    if (!t) return;
    const d = Math.hypot(t.x - this.x, t.y - this.y);
    const a = Math.atan2(t.y - this.y, t.x - this.x);
    const clear = g.nav.los(this.x, this.y, t.x, t.y);

    if (this.trait === 'fearful' && !def.boss && this.hp < this.maxHp * 0.35 && !this.fled) {
      this.fleeing = (this.fleeing ?? 2.2) - dt;
      if (this.fleeing <= 0) this.fled = true;
      this.goTo(this.x - Math.cos(a) * 80, this.y - Math.sin(a) * 80, speed, dt);
      if (this.shoutIn <= 0) this.shoutIn = 0.5;
      return;
    }
    if (def.ranged || def.spell) {
      if (!clear || d > def.reach * 0.9) this.goTo(t.x, t.y, speed, dt);
      else {
        this.turn(a, dt);
        if (d < def.keep * 0.7) {
          this.vx = -Math.cos(a) * speed * 0.7;
          this.vy = -Math.sin(a) * speed * 0.7;
        }
        if (this.cool <= 0 && Math.abs(angDiff(this.facing, a)) < 0.3) this.startAction(def.moves[0]);
      }
      if (def.summon) {
        this.skill -= dt;
        if (this.skill <= 0) {
          this.skill = 9;
          g.summon(this, 'beast', 2);
        }
      }
      return;
    }
    const reach = def.reach;
    if (d > reach * 0.82 || !clear) {
      // surround instead of queueing when others already hold the attack slots
      const busy = g.attackers() >= g.maxAttackers && !def.boss && d < 120;
      if (busy) {
        const side = this.x % 2 > 1 ? 1 : -1;
        this.turn(a, dt);
        this.vx = -Math.sin(a) * side * speed * 0.35;
        this.vy = Math.cos(a) * side * speed * 0.35;
      } else this.goTo(t.x, t.y, speed * (this.trait === 'aggressive' ? 1.12 : 1), dt);
    } else this.turn(a, dt);
    if (this.cool <= 0 && clear && d < reach * 1.15 + (def.boss ? 30 : 8) && Math.abs(angDiff(this.facing, a)) < 0.6 && (def.boss || g.attackers() < g.maxAttackers)) {
      this.startAction(g.rng.pick(def.moves));
    }
  }

  startAction(move) {
    this.rig.startMove(move);
    const speed = (this.trait === 'aggressive' ? 1.12 : 1) * (this.def.boss ? 1 + (this.phase - 1) * 0.1 : 1);
    this.action = { move, t: 0, speed, done: false };
  }

  runAction(dt) {
    const g = this.game;
    const ac = this.action;
    const m = ac.move;
    const prev = ac.t;
    ac.t += (dt / m.dur) * ac.speed;
    const t = this.lastSeen;
    if (t && ac.t < m.hit[0] - 0.14) this.turn(Math.atan2(t.y - this.y, t.x - this.x), dt, this.def.turn ?? 7);
    if (ac.t > m.hit[0] - 0.08 && ac.t < m.hit[1] && m.lunge) {
      const v = (m.lunge / ((m.hit[1] - m.hit[0] + 0.08) * m.dur)) * ac.speed;
      const p = g.player;
      if (Math.hypot(p.x - this.x, p.y - this.y) > 26) {
        this.vx = Math.cos(this.facing) * v;
        this.vy = Math.sin(this.facing) * v;
      }
    }
    const def = this.def;
    const turned = this.ally > 0 || g.controlled === this;
    if (def.ranged) {
      if (!ac.done && ac.t >= m.hit[0]) {
        ac.done = true;
        if (turned) g.turnedArrow(this, this.facing, m.dmg * 2);
        else g.enemyArrow(this, this.facing, m.dmg);
      }
    } else if (def.spell) {
      if (turned) {
        if (!ac.done && ac.t >= m.hit[0]) {
          ac.done = true;
          const x = t?.x ?? this.x + Math.cos(this.facing) * 140;
          const y = t?.y ?? this.y + Math.sin(this.facing) * 140;
          g.explode(x, y, 56, m.dmg * (def.boss ? 1.4 : 2), def.weapon.color);
        }
      } else if (!ac.marked && ac.t >= 0.3 && t) {
        ac.marked = true;
        const dur = ((m.hit[0] - 0.3) * m.dur) / ac.speed + 0.25;
        g.hazard(t.x, t.y, def.construct ? 46 : 54, dur, m.dmg * g.mods.enemyDmg, def.weapon.color, this);
      }
    } else if (ac.t >= m.hit[0] && prev < m.hit[1] && !ac.done) {
      if (prev < m.hit[0]) g.scene.slash(this.x, this.y, this.facing, def.reach * (def.boss ? 1.3 : 1), def.boss ? 0xff5030 : 0xff6a50, { sweep: m === M.thrust ? 1 : 2.4 });
      const reach = def.reach + (def.boss ? 22 : 8);
      const arc = m === M.thrust ? 0.45 : def.boss && m === M.slash ? 1.9 : 1.15;
      const victims = this.ally > 0 || g.controlled === this ? g.enemies.filter((e) => e !== this && e.alive && e.ally <= 0) : [g.player, ...g.allies.filter((a) => a.hp !== undefined)];
      for (const v of victims) {
        const d = Math.hypot(v.x - this.x, v.y - this.y);
        if (d > reach + v.radius) continue;
        if (d > 18 && Math.abs(angDiff(this.facing, Math.atan2(v.y - this.y, v.x - this.x))) > arc) continue;
        const dmg = m.dmg * this.power;
        if (v === g.player) {
          if (v.hurt(dmg, this)) ac.done = true;
        } else {
          if (v.alive !== undefined) g.damageEnemy(v, dmg * 2, { source: 'ally' });
          else v.hp -= dmg;
          ac.done = true;
        }
      }
      if (def.boss && m === M.overhead && !ac.quake) {
        ac.quake = true;
        const x = this.x + Math.cos(this.facing) * 50;
        const y = this.y + Math.sin(this.facing) * 50;
        g.scene.shake(8);
        g.audio.sfx('slam');
        g.scene.ring(x, y, 90, def.weapon.color, 0.4, 6);
        if (this.phase >= 2) g.hazard(x, y, 80, 0.35, 12, def.weapon.color, this);
      }
    }
    if (ac.t >= 1) {
      this.action = null;
      const base = def.boss ? 1.2 - this.phase * 0.14 : def.ranged ? 1.1 : def.spell ? 1.8 : 0.9;
      this.cool = base * (this.trait === 'aggressive' ? 0.7 : 1) + g.rng.range(0, 0.5);
    }
  }

  // damage multiplier: guardians barely grow with depth, they are big enough
  get power() {
    const d = this.game.mods.enemyDmg;
    return this.def.boss ? 1.05 * (1 + (d - 1) * 0.25) : d;
  }

  // ---------- possession ----------
  controlled(dt) {
    const g = this.game;
    const mv = g.input.moveVector();
    const mag = Math.min(1, Math.hypot(mv.x, mv.y));
    if (this.action) this.runAction(dt);
    else {
      if (mag > 0.05) {
        this.facing = Math.atan2(mv.y, mv.x);
        this.vx = mv.x * this.def.speed * 1.2;
        this.vy = mv.y * this.def.speed * 1.2;
      }
      if (g.input.take('attack')) {
        let best = null;
        let bd = 110;
        for (const e of g.enemies) {
          const d = Math.hypot(e.x - this.x, e.y - this.y);
          if (e !== this && e.alive && d < bd) { best = e; bd = d; }
        }
        if (best) this.facing = Math.atan2(best.y - this.y, best.x - this.x);
        this.lastSeen = best;
        this.startAction(g.rng.pick(this.def.moves));
      }
    }
    this.applyMotion(dt);
  }

  fightFor(dt) {
    const g = this.game;
    this.ally -= dt;
    if (this.ally <= 0) {
      g.damageEnemy(this, 1e9, { silent: true, source: 'expire' });
      return;
    }
    this.cool -= dt;
    let best = null;
    let bd = 320;
    for (const e of g.enemies) {
      const d = Math.hypot(e.x - this.x, e.y - this.y);
      if (e !== this && e.alive && e.ally <= 0 && d < bd && g.nav.los(this.x, this.y, e.x, e.y)) { best = e; bd = d; }
    }
    this.lastSeen = best;
    if (this.action) this.runAction(dt);
    else if (best) {
      if (bd > this.def.reach * 0.8) this.goTo(best.x, best.y, this.def.speed, dt);
      else {
        this.turn(Math.atan2(best.y - this.y, best.x - this.x), dt, 10);
        if (this.cool <= 0) this.startAction(g.rng.pick(this.def.moves));
      }
    } else {
      const p = g.player;
      if (Math.hypot(p.x - this.x, p.y - this.y) > 80) this.goTo(p.x, p.y, this.def.speed, dt);
    }
    this.applyMotion(dt);
  }

  // ---------- bosses ----------
  bossLogic(dt) {
    const g = this.game;
    const k = this.hp / this.maxHp;
    const phase = k > 0.66 ? 1 : k > 0.33 ? 2 : 3;
    if (phase > this.phase) {
      this.phase = phase;
      this.action = null;
      this.invuln = 1.2;
      this.skill = 1.5;
      g.bossPhase(this);
    }
    this.invuln = Math.max(0, (this.invuln ?? 0) - dt);
    if (this.state !== 'combat' || !this.lastSeen) return;
    this.skill -= dt;

    if (this.charging) {
      const c = this.charging;
      c.t += dt;
      if (c.t > 0.8) {
        const hit = g.nav.move(this, Math.cos(c.a) * 430 * dt, Math.sin(c.a) * 430 * dt, false);
        this.vx = Math.cos(c.a) * 430;
        this.vy = Math.sin(c.a) * 430;
        g.scene.burst(this.x, this.y, 0xff5030, 2, { z: 6 });
        const p = g.player;
        if (!c.done && Math.hypot(p.x - this.x, p.y - this.y) < 34) c.done = p.hurt(18 * this.power, this);
        if (hit) {
          this.charging = null;
          this.stun(3.2);
          g.scene.shake(12);
          g.audio.sfx('slam');
          g.scene.number(this.x, this.y, 'STUNNED', 0xffe070, true);
        } else if (c.t > 2.2) this.charging = null;
      }
      this.cool = 0.5;
      return;
    }
    if (this.skill > 0 || this.action) return;
    this.skill = 9 - this.phase;
    const t = this.lastSeen;
    if (this.type === 'executioner') {
      this.charging = { a: Math.atan2(t.y - this.y, t.x - this.x), t: 0 };
      this.facing = this.charging.a;
      g.audio.sfx('boss');
    } else if (this.type === 'king') {
      if (this.phase >= 3 || g.rng.chance(0.4)) {
        for (let i = 1; i <= 2 + this.phase; i++) g.hazard(this.x, this.y, 52 * i, 0.55 + i * 0.4, 14, 0x9a70ff, this, 52 * (i - 1) + 14);
      } else if (this.phase >= 2 && g.enemies.filter((e) => e.alive && e.summoned).length < 3) g.summon(this, 'guard', 2);
      else for (let i = 0; i < 3; i++) g.hazard(t.x + g.rng.range(-70, 70), t.y + g.rng.range(-60, 60), 46, 0.9 + i * 0.25, 15, 0x9a70ff, this);
    } else if (this.type === 'mirror') {
      // blink behind the last known position, then decoys
      const a = g.rng.range(0, TAU);
      const spot = g.nav.snap(t.x + Math.cos(a) * 70, t.y + Math.sin(a) * 70, this.radius, false);
      if (spot) {
        g.scene.burst(this.x, this.y, 0xe8e0ff, 16);
        this.x = spot.x;
        this.y = spot.y;
        g.audio.sfx('tele');
        this.cool = 0.35;
      }
      if (this.phase >= 2 && g.enemies.filter((e) => e.alive && e.decoy).length === 0) g.summon(this, 'mirror', this.phase, { decoy: true });
      if (this.phase >= 3) for (let i = -2; i <= 2; i++) g.enemyArrow(this, Math.atan2(t.y - this.y, t.x - this.x) + i * 0.24, 10);
    }
  }

  // ---------- drawing ----------
  draw(dt, viewX, viewY) {
    const g = this.game;
    const sc = g.scene;
    // only characters that can be on screen are redrawn (margin covers tall weapons and bosses)
    const { width, height } = sc.app.screen;
    const zoom = sc.world.scale.x || 1;
    const on = Math.abs(this.x - viewX) < width / 2 / zoom + 90 && Math.abs(this.y * SQUASH - viewY) < height / 2 / zoom + 110;
    this.rig.g.visible = on;
    if (!on) return;
    // settled corpses keep their last drawing
    if (!this.alive && this.dead >= 1 && !this.dissolve && !this.kx && !this.ky && this.flash <= 0) {
      if (this.settled) return;
      this.settled = true;
    }
    const moving = this.frozen > 0 ? 0 : dt;
    this.rig.update(moving, {
      facing: this.facing,
      vx: this.alive ? this.vx : 0,
      vy: this.alive ? this.vy : 0,
      crouch: false,
      alert: this.state === 'combat' || this.state === 'alert',
      move: this.action?.move,
      t: this.action?.t ?? 0,
      hurt: this.stunned > 0 ? 0.55 + Math.sin(this.stunned * 20) * 0.1 : this.flash,
      dead: this.alive ? -1 : this.dead,
      fall: this.deathDir,
      knees: this.knees,
      turnRate: this.alive ? 16 : 40,
    });
    const gx = this.rig.g;
    gx.position.set(this.x, this.y * SQUASH);
    gx.zIndex = this.y * SQUASH;
    gx.alpha = !this.alive ? (this.dissolve ? 1 - this.dead : 0.75) : this.decoy ? 0.72 : 1;
    gx.tint = this.flash > 0.4 ? 0xd8c4ff : this.frozen > 0 ? 0x90d8ff : this.ally > 0 || g.controlled === this ? 0xc89cff : !this.alive ? 0x6a6478 : 0xffffff;
    if (!this.alive) return;
    const s = this.def.style.scale ?? 1;
    sc.decals.ellipse(this.x, this.y * SQUASH, 13 * s, 7 * s).fill({ color: 0x000000, alpha: 0.45 });
    // a faint backlight so silhouettes read against dark floor
    sc.glow(this.x, this.y, 38 * s, 0x8296d0, 0.2, 28 * s, true);
    if (this.target) {
      sc.decals.ellipse(this.x, this.y * SQUASH, 20 * s, 14 * s).stroke({ width: 2, color: 0xffcc40, alpha: 0.9 });
      sc.over.poly([this.x - 5, this.y * SQUASH - 82 * s, this.x + 5, this.y * SQUASH - 82 * s, this.x, this.y * SQUASH - 74 * s]).fill(0xffcc40);
    }
    if (this.ward) sc.decals.ellipse(this.x, this.y * SQUASH, 17 * s, 12 * s).stroke({ width: 1.5, color: 0x50e0ff, alpha: 0.8 });
    if (g.scene.lightAt(this.x, this.y) < 0.3) sc.glow(this.x, this.y, 16 * s, this.def.style.eye, 0.35, 48 * s);

    // vision cone for calm foes near the player: readable stealth
    const p = g.player;
    if (this.state !== 'combat' && this.ally <= 0 && Math.hypot(p.x - this.x, p.y - this.y) < 430) {
      const range = Math.min(this.viewRange(), 210);
      const col = this.detect > 0.45 ? 0xff9a30 : this.detect > 0.18 ? 0xffe070 : 0x9aa8ff;
      const pts = [this.x, this.y * SQUASH];
      for (let i = 0; i <= 14; i++) {
        const a = this.facing - this.def.fov + (this.def.fov * 2 * i) / 14;
        const d = g.nav.ray(this.x, this.y, a, range);
        pts.push(this.x + Math.cos(a) * d, (this.y + Math.sin(a) * d) * SQUASH);
      }
      sc.decals.poly(pts).fill({ color: col, alpha: 0.055 + this.detect * 0.1 });
    }

    // attack telegraph grows until the strike lands
    const ac = this.action;
    if (ac && !this.def.spell && ac.t < ac.move.hit[1]) {
      const k = clamp(ac.t / ac.move.hit[0], 0, 1);
      const col = ac.t >= ac.move.hit[0] - 0.12 ? 0xffffff : 0xff3040;
      if (this.def.ranged) {
        const d = g.nav.ray(this.x, this.y, this.facing, 380);
        sc.decals.moveTo(this.x, this.y * SQUASH).lineTo(this.x + Math.cos(this.facing) * d, (this.y + Math.sin(this.facing) * d) * SQUASH).stroke({ width: 1 + k, color: col, alpha: 0.2 + k * 0.45 });
      } else {
        const reach = this.def.reach + (this.def.boss ? 22 : 8) + (ac.move.lunge ?? 0);
        const arc = ac.move === M.thrust ? 0.3 : this.def.boss && ac.move === M.slash ? 1.9 : 0.95;
        for (const [r, al] of [[reach, 0.12], [reach * k, 0.24]]) {
          const pts = [this.x, this.y * SQUASH];
          for (let i = 0; i <= 10; i++) {
            const a = this.facing - arc + (arc * 2 * i) / 10;
            pts.push(this.x + Math.cos(a) * r, (this.y + Math.sin(a) * r) * SQUASH);
          }
          sc.decals.poly(pts).fill({ color: col, alpha: al });
        }
        if (ac.t >= ac.move.hit[0] - 0.02 && this.def.weapon) {
          const tip = this.rig.sockets.tipR;
          sc.glow(this.x + tip.x, this.y, 18, this.def.weapon.color, 0.8, -tip.y);
        }
      }
    }
    if (this.charging && this.charging.t < 0.8) {
      const d = g.nav.ray(this.x, this.y, this.charging.a, 600);
      sc.decals.moveTo(this.x, this.y * SQUASH).lineTo(this.x + Math.cos(this.charging.a) * d, (this.y + Math.sin(this.charging.a) * d) * SQUASH).stroke({ width: 28, color: 0xff3020, alpha: 0.18 + this.charging.t * 0.25 });
    }

    // awareness and health
    const y = this.y * SQUASH - 66 * s;
    const o = sc.over;
    if (this.stunned > 0.3) for (let i = 0; i < 3; i++) o.circle(this.x + Math.cos(sc.time * 6 + i * 2.1) * 10, y + Math.sin(sc.time * 6 + i * 2.1) * 3, 2).fill(0xffe070);
    if (this.frozen > 0) o.poly([this.x, y - 9, this.x + 6, y, this.x, y + 9, this.x - 6, y]).fill({ color: 0x9fe8ff, alpha: 0.9 });
    else if (this.state === 'combat' && this.ally <= 0) {
      o.rect(this.x - 1.8, y - 11, 3.6, 9).fill(0xff4050).circle(this.x, y + 1.5, 2.2).fill(0xff4050);
    } else if (this.detect > 0.04 && this.ally <= 0) {
      const col = this.detect > 0.45 || this.state === 'search' ? 0xff9a30 : 0xffe070;
      o.circle(this.x, y - 4, 7).fill({ color: 0x0a0612, alpha: 0.75 });
      o.moveTo(this.x, y - 4).arc(this.x, y - 4, 6.2, -Math.PI / 2, -Math.PI / 2 + TAU * this.detect).lineTo(this.x, y - 4).fill(col);
    } else if (this.state === 'search') o.circle(this.x, y - 4, 3).fill(0xff9a30);
    if (this.hp < this.maxHp && !this.def.boss) {
      o.rect(this.x - 14, y + 8, 28, 3).fill({ color: 0x0a0612, alpha: 0.8 });
      o.rect(this.x - 14, y + 8, 28 * clamp(this.hp / this.maxHp, 0, 1), 3).fill(this.ally > 0 ? 0xb080ff : 0xe0405a);
    }
  }
}
