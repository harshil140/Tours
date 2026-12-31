// Sandstorm Siege: six minutes, an endless crowd, and a hero who grows with every
// crystal picked up. No stealth here — only the blade.
import { Sprite } from 'pixi.js';
import { Mission } from './missions.js';
import { TILE, T, generate } from './gen.js';
import { SQUASH } from './ik.js';
import { TAU, clamp } from './core.js';
import { frames } from './flipbook.js';
import { TYPES } from './enemies.js';
import { icon } from './icons.js';
import { buzz, trailColor } from './juice.js';

export const SIEGE_TIME = 360;
const CAP = 150;
const MAX_GEMS = 260;
// quick at first, slower as the hero grows, so cards keep coming without crowding the fight
export const needFor = (level) => Math.floor(3 + level * 1.5 + level * level * 0.18);

// name: art, life, speed, damage, crystal worth, radius, height, first second, weight
const FOES = {
  guard: { sheet: 'guard', hp: 18, speed: 62, dmg: 6, xp: 1, r: 11, h: 52, from: 0, w: 10 },
  hound: { sheet: 'hound', hp: 12, speed: 112, dmg: 5, xp: 1, r: 10, h: 33, from: 30, w: 4 },
  mage: { sheet: 'mage', hp: 34, speed: 70, dmg: 9, xp: 3, r: 11, h: 55, from: 90, w: 2.4 },
  sentinel: { sheet: 'golem', hp: 130, speed: 40, dmg: 16, xp: 6, r: 17, h: 66, from: 110, w: 0.8 },
};
const BOSS = [
  { at: 180, name: 'The Crimson Executioner', sheet: 'colossus', hp: 1500, speed: 62, dmg: 24, xp: 60, r: 24, h: 104, boss: true },
  { at: 300, name: 'The Hollow King', sheet: 'king', hp: 3600, speed: 68, dmg: 30, xp: 120, r: 24, h: 112, boss: true },
];

// every card: how far it can be raised, and what each level means
export const SKILLS = {
  sharp: { name: 'Keen Edge', icon: 'blade', max: 5, desc: '+25% damage' },
  haste: { name: 'Quick Hands', icon: 'time', max: 5, desc: 'Slash 14% faster' },
  reach: { name: 'Long Reach', icon: 'crouch', max: 5, desc: 'Wider, longer slash' },
  boots: { name: 'Desert Boots', icon: 'boot', max: 4, desc: '+10% movement' },
  magnet: { name: 'Crystal Call', icon: 'drop', max: 4, desc: 'Draw crystals from farther' },
  vigor: { name: 'Iron Heart', icon: 'heart', max: 5, desc: '+25 health, and heal 40' },
  leech: { name: 'Lifesteal', icon: 'bloodpact', max: 5, desc: 'Your blows give back health' },
  blades: { name: 'Orbiting Daggers', icon: 'storm', max: 5, desc: 'Daggers circle you; one more each level' },
  flame: { name: 'Sunfire Edge', icon: 'eclipse', max: 5, desc: 'Slashed foes burn' },
  bolt: { name: 'Sky Lightning', icon: 'bolt', max: 5, desc: 'Lightning strikes the crowd' },
  wave: { name: 'Crescent Wave', icon: 'chain', max: 5, desc: 'Your slash flies forward' },
  twin: { name: 'Shadow Twin', icon: 'clone', max: 3, desc: 'A spirit slashes beside you' },
  sand: { name: 'Sand Nova', icon: 'nova', max: 5, desc: 'A ring of sand blasts outward' },
};
// two skills at level 3 or more become one far greater
export const FUSIONS = {
  halo: { name: 'Death Halo', icon: 'blossom', of: ['blades', 'haste'], desc: 'A double ring of great blades' },
  phoenix: { name: 'Phoenix Crescent', icon: 'eclipse', of: ['flame', 'wave'], desc: 'Every slash hurls a blazing wave' },
  ra: { name: 'Wrath of Ra', icon: 'bolt', of: ['bolt', 'sharp'], desc: 'Lightning leaps through whole crowds' },
  legion: { name: 'Mirror Legion', icon: 'phantom', of: ['twin', 'reach'], desc: 'Three spirits fight with you' },
  haboob: { name: 'Haboob', icon: 'veil', of: ['sand', 'magnet'], desc: 'A storm that drags foes in and sweeps up crystals' },
  pharaoh: { name: 'Blood Pharaoh', icon: 'heart', of: ['leech', 'vigor'], desc: 'A red aura that drains all who come near' },
  embers: { name: 'Trail of Embers', icon: 'boot', of: ['boots', 'flame'], desc: 'You leave fire wherever you run' },
  thunder: { name: 'Thunder Blades', icon: 'bolt', of: ['blades', 'bolt'], desc: 'Your daggers throw lightning' },
  quake: { name: 'Earthshaker', icon: 'star', of: ['sharp', 'reach'], desc: 'Every fourth slash splits the ground' },
  flare: { name: 'Solar Flare', icon: 'eclipse', of: ['sand', 'flame'], desc: 'Your nova erupts in fire, twice as wide' },
};
export const ULTIMATES = {
  dance: { name: 'Reaper’s Dance', icon: 'phantom', desc: 'Flash between 25 foes, untouchable' },
  sun: { name: 'Wrath of the Sun', icon: 'eclipse', desc: 'Burn everything on the screen' },
  army: { name: 'Army of Shadows', icon: 'clone', desc: 'Eight spirits charge out in all directions' },
  khamsin: { name: 'Khamsin', icon: 'veil', desc: 'A whirlwind drags the crowd in and grinds it' },
  freeze: { name: 'Hourglass of Ages', icon: 'time', desc: 'Every enemy stands frozen for five seconds' },
  judgment: { name: 'Pharaoh’s Judgment', icon: 'blade', desc: 'Giant blades rain from the sky' },
  anubis: { name: 'Anubis Awakened', icon: 'skull', desc: 'Grow huge: triple damage for eight seconds' },
};
export const ULT_LEVELS = [5, 12, 20];

// the arena: one great square, walled in by the city
export function arena(seed) {
  const level = generate(seed, { theme: 'city', cols: 3, rows: 2 });
  const { w, h, tiles } = level;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const edge = x < 3 || y < 3 || x >= w - 3 || y >= h - 3;
      const tuft = !edge && (x < 6 || x >= w - 6) && (y < 6 || y >= h - 6) && (x * 7 + y * 3) % 5 < 3;
      tiles[y * w + x] = edge ? T.WALL : tuft ? T.GRASS : T.FLOOR;
    }
  }
  for (const key of ['torches', 'spawns', 'chests', 'hazards', 'secrets', 'trail', 'awnings', 'marks']) level[key] = [];
  level.start = { x: (w / 2) * TILE, y: (h / 2) * TILE };
  level.exit = { x: -999, y: -999 };
  return level;
}

const hurtTint = 0xffb0a0;

export class Siege extends Mission {
  constructor(game) {
    super(game, 'rush');
    Object.assign(this, {
      time: 0, level: 1, xp: 0, kills: 0, foes: [], gems: [], hearts: [], drain: 0, waves: [], clones: [], skills: {}, fused: new Set(),
      spawnIn: 0, pending: 0, ults: [], frozen: 0, vortex: 0, rain: null, giant: 0, fires: [], swing: 0, swings: 0, move: null, moveT: 0, dash: null,
      spin: 0, timers: {}, bossNext: 0, pool: [], grid: new Map(),
    });
    this.text = 'Survive six minutes';
  }

  populate() {
    const p = this.game.player;
    p.hp = p.stats.maxHp = 160;
    p.invuln = 1.5;
    for (let i = 0; i < 8; i++) this.spawn('guard', 260);
  }

  lv(id) {
    return this.skills[id] ?? 0;
  }

  get damage() {
    return 15 * (1 + 0.25 * this.lv('sharp')) * (this.giant > 0 ? 3 : 1);
  }

  get reach() {
    return 80 * (1 + 0.15 * this.lv('reach')) * (this.giant > 0 ? 1.7 : 1);
  }

  // ---------- foes ----------
  spawn(type, near) {
    const def = typeof type === 'object' ? type : FOES[type];
    const g = this.game, p = g.player, lvl = g.level;
    let x, y;
    for (let i = 0; i < 12; i++) {
      const a = g.rng() * TAU, d = near ?? 430 + g.rng() * 120;
      x = clamp(p.x + Math.cos(a) * d, 3.4 * TILE, (lvl.w - 3.4) * TILE);
      y = clamp(p.y + Math.sin(a) * d, 3.4 * TILE, (lvl.h - 3.4) * TILE);
      if (Math.hypot(x - p.x, y - p.y) > 170) break;
    }
    const tough = def.boss ? 1 : 1 + this.time / 100 + (this.time / 220) ** 3;
    const hp = def.hp * tough;
    const f = { def, x, y, hp, max: hp, kx: 0, ky: 0, flash: 0, burn: 0, cool: 1 + g.rng(), step: g.rng(), hitBy: 0, born: 0 };
    this.foes.push(f);
    return f;
  }

  director(dt) {
    const g = this.game;
    const boss = BOSS[this.bossNext];
    if (boss && this.time >= boss.at) {
      this.bossNext++;
      this.boss_ = this.spawn(boss, 330);
      g.banner(boss.name, 'has entered the square');
      g.audio.sfx('boss');
      g.scene.shake(12);
      g.scene.flash(0xff3020, 0.3);
    }
    this.spawnIn -= dt;
    if (this.spawnIn > 0) return;
    // the crowd thickens every minute
    this.spawnIn = 0.5;
    const room = Math.min(CAP, 28 + this.time * 0.42) - this.foes.length;
    const n = Math.min(room, Math.round(1.5 + this.time / 45));
    const open = Object.entries(FOES).filter(([, f]) => this.time >= f.from);
    const total = open.reduce((s, [, f]) => s + f.w, 0);
    for (let i = 0; i < n; i++) {
      let roll = g.rng() * total;
      this.spawn(open.find(([, f]) => (roll -= f.w) <= 0)?.[0] ?? 'guard');
    }
  }

  near(x, y, r, out = []) {
    out.length = 0;
    for (const f of this.foes) if (f.hp > 0 && Math.hypot(f.x - x, f.y - y) < r + f.def.r) out.push(f);
    return out;
  }

  hit(f, dmg, ax, ay, knock = 0) {
    if (f.hp <= 0) return;
    // lifesteal counts only the life actually taken, and is capped each second below
    this.drain += Math.min(dmg, f.hp) * 0.008 * this.lv('leech');
    f.hp -= dmg;
    f.flash = 0.12;
    if (knock && !f.def.boss) {
      const d = Math.hypot(f.x - ax, f.y - ay) || 1;
      f.kx += ((f.x - ax) / d) * knock;
      f.ky += ((f.y - ay) / d) * knock;
    }
    if (f.hp <= 0) this.slain(f);
  }

  slain(f) {
    const g = this.game, sc = g.scene;
    this.kills++;
    g.save.stats.kills++;
    for (const u of this.ults) u.charge = Math.min(u.need, u.charge + (f.def.boss ? 20 : 1));
    if (sc.particles.length < sc.maxParticles * 0.7) {
      sc.burst(f.x, f.y, 0xd8c8ff, 6, { speed: 130, grav: -20, z: 20 });
      if (this.kills % 3 === 0) sc.smoke(f.x, f.y, 0.55);
    }
    this.drop(f.x, f.y, f.def.xp);
    // health drops now and then; the heavy foes carry it more often
    const hearts = f.def.boss ? 3 : g.rng() < (f.def.sheet === 'golem' ? 0.12 : 0.015) ? 1 : 0;
    for (let i = 0; i < hearts && this.hearts.length < 12; i++) this.hearts.push({ x: f.x + i * 26, y: f.y + 14, pulled: false, t: 0 });
    g.audio.sfx('hit');
    if (f.def.boss) {
      g.save.stats.bosses++;
      g.banner(f.def.name, 'has fallen');
      g.slowmo(0.2, 1.4);
      sc.flash(0xffffff, 0.45);
      buzz(g, [80, 60, 80, 60, 200]);
      for (let i = 0; i < 12; i++) this.drop(f.x + Math.cos(i) * 60, f.y + Math.sin(i) * 45, 8);
    }
  }

  drop(x, y, v) {
    // when the ground is littered, new worth goes into a crystal already lying there
    if (this.gems.length >= MAX_GEMS) this.gems[(Math.random() * this.gems.length) | 0].v += v;
    else this.gems.push({ x, y, v, t: 0, pulled: false });
  }

  updateFoes(dt) {
    const g = this.game, p = g.player, lvl = g.level;
    // a coarse grid keeps the crowd from stacking without comparing everyone
    const grid = this.grid;
    grid.clear();
    for (const f of this.foes) {
      const cx = (f.x / 40) | 0, cy = (f.y / 40) | 0;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          for (const o of grid.get((cx + ox) * 1000 + cy + oy) ?? []) {
            const dx = f.x - o.x || 0.5, dy = f.y - o.y || 0.3, d = Math.hypot(dx, dy);
            const over = (f.def.r + o.def.r) * 1.15 - d;
            if (over <= 0) continue;
            const push = (over / d) * 0.3;
            if (!f.def.boss) { f.x += dx * push; f.y += dy * push; }
            if (!o.def.boss) { o.x -= dx * push; o.y -= dy * push; }
          }
        }
      }
      const key = cx * 1000 + cy;
      if (grid.has(key)) grid.get(key).push(f);
      else grid.set(key, [f]);
    }
    for (const f of this.foes) {
      f.born += dt;
      f.flash = Math.max(0, f.flash - dt);
      if (f.burn > 0) {
        f.burn -= dt;
        this.hit(f, this.damage * 0.22 * this.lv('flame') * dt, f.x, f.y);
        if (Math.random() < dt * 6) g.scene.burst(f.x, f.y, 0xff8030, 1, { z: 24, speed: 20, grav: -60 });
      }
      if (f.hp <= 0) continue;
      if (this.frozen > 0) { f.moving = false; continue; }
      const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy) || 1;
      f.a = Math.atan2(dy, dx);
      const v = d < f.def.r + 8 ? 0 : f.def.speed;
      f.x = clamp(f.x + ((dx / d) * v + f.kx) * dt, 3.3 * TILE, (lvl.w - 3.3) * TILE);
      f.y = clamp(f.y + ((dy / d) * v + f.ky) * dt, 3.3 * TILE, (lvl.h - 3.3) * TILE);
      f.kx *= Math.exp(-9 * dt);
      f.ky *= Math.exp(-9 * dt);
      f.moving = v > 0;
      f.step = (f.step + (v * dt) / (f.def.boss ? 70 : 44)) % 1;
      f.cool -= dt;
      f.strike = Math.max(0, (f.strike ?? 0) - dt * 3);
      if (d < f.def.r + 16 && f.cool <= 0) {
        f.cool = 0.9;
        f.strike = 1;
        // with nothing thrown, the blows themselves have to grow teeth
        this.wound(f.def.dmg * (1 + this.time / 150));
      }
    }
    this.foes = this.foes.filter((f) => f.hp > 0);
  }

  wound(dmg) {
    const g = this.game, p = g.player;
    if (p.invuln > 0 || g.over) return;
    if (this.giant > 0) dmg *= 0.3;
    p.invuln = 0.65;
    p.hp -= dmg;
    p.hurtFlash = 1;
    g.scene.flash(0xff2440, 0.16);
    g.scene.shake(4);
    g.audio.sfx('hurt');
    if (p.hp <= 0) {
      p.hp = 0;
      this.finish(false);
    }
  }

  // ---------- the hero ----------
  updateHero(dt) {
    const g = this.game, p = g.player, inp = g.input;
    p.invuln = Math.max(0, p.invuln - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt * 4);
    const mv = inp.moveVector();
    const speed = 178 * (1 + 0.1 * this.lv('boots')) * (this.giant > 0 ? 1.2 : 1);
    if (inp.take('dodge') && !this.dash) {
      const a = mv.x || mv.y ? Math.atan2(mv.y, mv.x) : p.facing;
      this.dash = { t: 0, a, cool: 0 };
      p.invuln = Math.max(p.invuln, 0.35);
      g.audio.sfx('tele');
    }
    if (this.dash) {
      this.dash.t += dt;
      const k = this.dash.t < 0.25 ? 520 : 0;
      p.vx = Math.cos(this.dash.a) * k;
      p.vy = Math.sin(this.dash.a) * k;
      if (this.dash.t > 0.45) this.dash = null;
    } else {
      p.vx = mv.x * speed;
      p.vy = mv.y * speed;
    }
    g.nav.move(p, p.vx * dt, p.vy * dt, true);
    if (mv.x || mv.y) p.facing = Math.atan2(mv.y, mv.x);
    this.swing -= dt;
    // hold to keep cutting
    const tapped = inp.take('attack');
    if ((tapped || inp.held('attack') > 0) && this.swing <= 0) this.slash();
    if (this.move) {
      this.moveT += dt / 0.24;
      if (this.moveT >= 1) this.move = null;
    }
  }

  slash() {
    const g = this.game, p = g.player, sc = g.scene;
    this.swing = 0.34 * Math.pow(0.86, this.lv('haste'));
    const reach = this.reach;
    // turns to the nearest foe on its own
    let best = null, bd = reach + 70;
    for (const f of this.foes) {
      const d = Math.hypot(f.x - p.x, f.y - p.y) - f.def.r;
      if (d < bd) { bd = d; best = f; }
    }
    if (best) p.facing = Math.atan2(best.y - p.y, best.x - p.x);
    const a = p.facing;
    const arc = Math.min(Math.PI, 1.35 + 0.16 * this.lv('reach'));
    this.swings++;
    const moves = p.weapon.moves;
    this.move = moves[this.swings % Math.min(2, moves.length)];
    this.moveT = 0;
    p.rig.startMove(this.move);
    const color = trailColor(g.save);
    sc.slash(p.x, p.y, a, reach, this.lv('flame') ? 0xff8a30 : color, { sweep: arc * 2, life: 0.14, flip: this.swings % 2 ? 1 : -1 });
    g.audio.sfx('daggers');
    let cut = 0;
    for (const f of this.near(p.x, p.y, reach)) {
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(f.y - p.y, f.x - p.x) - a), Math.cos(Math.atan2(f.y - p.y, f.x - p.x) - a)));
      if (off > arc) continue;
      if (this.lv('flame')) f.burn = 2.5;
      if (cut < 6) sc.star(f.x, f.y, color, 20);
      this.hit(f, this.damage, p.x, p.y, 240);
      cut++;
    }
    if (cut) {
      sc.shake(Math.min(5, 1 + cut * 0.4));
      if (cut >= 5) { g.hitstop(0.045); sc.punch(0.05); buzz(g, 18); }
    }
    if (this.fused.has('quake') && this.swings % 4 === 0) {
      for (let i = 0; i < 3; i++) sc.ring(p.x, p.y, 220 - i * 55, 0xd8a060, 0.35 + i * 0.1, 12 - i * 3);
      sc.shake(7);
      g.audio.sfx('slam');
      for (const f of this.near(p.x, p.y, 220)) this.hit(f, this.damage * 2.5, p.x, p.y, 420);
    }
    if (this.fused.has('phoenix')) this.fire(a, 1.6, this.damage * 1.5, 0xff7a20);
    else if (this.lv('wave') && this.swings % Math.max(1, 4 - Math.ceil(this.lv('wave') / 2)) === 0) this.fire(a, 1, this.damage * (0.5 + 0.2 * this.lv('wave')), color);
  }

  fire(a, size, dmg, color) {
    const p = this.game.player;
    this.waves.push({ x: p.x, y: p.y, a, size, dmg, color, t: 0.7, hit: new Set() });
  }

  // ---------- automatic skills ----------
  every(id, seconds, dt) {
    this.timers[id] = (this.timers[id] ?? seconds) - dt;
    if (this.timers[id] > 0) return false;
    this.timers[id] = seconds;
    return true;
  }

  updateSkills(dt) {
    const g = this.game, p = g.player, sc = g.scene;
    this.spin += dt * (this.fused.has('halo') ? 5 : 3);
    this.orbit = [];
    if (this.lv('blades')) {
      const halo = this.fused.has('halo');
      const n = halo ? 12 : 1 + this.lv('blades');
      for (let i = 0; i < n; i++) {
        const ring = halo && i % 2 ? 130 : 78;
        const a = this.spin * (halo && i % 2 ? -1 : 1) + (i / n) * TAU;
        const x = p.x + Math.cos(a) * ring, y = p.y + Math.sin(a) * ring;
        this.orbit.push({ x, y, a });
        for (const f of this.near(x, y, halo ? 18 : 10)) {
          if (f.hitBy > this.time) continue;
          f.hitBy = this.time + 0.35;
          this.hit(f, this.damage * (halo ? 1.1 : 0.6), p.x, p.y, 120);
        }
      }
    }
    const ra = this.fused.has('ra');
    if (this.lv('bolt') && this.every('bolt', ra ? 0.9 : 2.2 - this.lv('bolt') * 0.2, dt)) {
      const pool = this.near(p.x, p.y, 330);
      for (let i = 0; i < (ra ? 5 : Math.ceil(this.lv('bolt') / 2)) && pool.length; i++) {
        const f = pool.splice((g.rng() * pool.length) | 0, 1)[0];
        sc.bolt({ x: f.x - 20, y: f.y - 150 }, { x: f.x, y: f.y }, 0x9fd8ff);
        sc.ring(f.x, f.y, 40, 0x9fd8ff, 0.3, 4);
        for (const o of this.near(f.x, f.y, ra ? 80 : 34)) {
          if (ra && o !== f) sc.bolt({ x: f.x, y: f.y }, { x: o.x, y: o.y }, 0xffe070);
          this.hit(o, this.damage * (ra ? 2.4 : 1.6), f.x, f.y, 80);
        }
      }
      if (pool.length >= 0) g.audio.sfx('zap');
    }
    if (this.fused.has('thunder') && this.orbit.length && this.every('thunder', 0.3, dt)) {
      const o = this.orbit[(g.rng() * this.orbit.length) | 0];
      const f = this.near(o.x, o.y, 150)[0];
      if (f) {
        sc.bolt({ x: o.x, y: o.y }, { x: f.x, y: f.y }, 0x9fd8ff);
        this.hit(f, this.damage * 1.4, o.x, o.y, 60);
      }
    }
    if (this.fused.has('pharaoh') && this.every('pharaoh', 0.5, dt)) {
      sc.ring(p.x, p.y, 115, 0xd02038, 0.4, 5);
      for (const f of this.near(p.x, p.y, 115)) this.hit(f, this.damage * 0.55, p.x, p.y);
    }
    if (this.fused.has('embers') && Math.hypot(p.vx, p.vy) > 20 && this.every('embers', 0.12, dt)) this.fires.push({ x: p.x, y: p.y, t: 2.6 });
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.t -= dt;
      for (const e of this.near(f.x, f.y, 24)) e.burn = Math.max(e.burn, 1.2);
      if (f.t <= 0) this.fires.splice(i, 1);
    }
    const haboob = this.fused.has('haboob');
    if (this.lv('sand') && this.every('sand', haboob ? 4 : 4.6 - this.lv('sand') * 0.4, dt)) {
      const flare = this.fused.has('flare');
      const r = (haboob ? 300 : 100 + this.lv('sand') * 22) * (flare ? 1.6 : 1);
      for (let i = 0; i < 3; i++) sc.ring(p.x, p.y, r * (1 - i * 0.22), 0xe8c070, 0.45 + i * 0.1, 10 - i * 2);
      sc.burst(p.x, p.y, 0xe8c888, 50, { speed: r * 2, z: 8, grav: 0 });
      sc.shake(haboob ? 9 : 4);
      g.audio.sfx('slam');
      for (const f of this.near(p.x, p.y, r)) {
        if (flare) f.burn = 3.5;
        this.hit(f, this.damage * (haboob || flare ? 2.2 : 1.2), p.x, p.y, haboob ? -420 : 380);
      }
      if (flare) for (let i = 0; i < 3; i++) sc.ring(p.x, p.y, r * (0.9 - i * 0.2), 0xff7a20, 0.4 + i * 0.1, 9);
      if (haboob) for (const gem of this.gems) gem.pulled = true;
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.t -= dt;
      w.x += Math.cos(w.a) * 430 * dt;
      w.y += Math.sin(w.a) * 430 * dt;
      for (const f of this.near(w.x, w.y, 34 * w.size)) {
        if (w.hit.has(f)) continue;
        w.hit.add(f);
        if (this.lv('flame')) f.burn = 2.5;
        this.hit(f, w.dmg, w.x - Math.cos(w.a) * 30, w.y - Math.sin(w.a) * 30, 200);
      }
      if (w.t <= 0) this.waves.splice(i, 1);
    }
    // spirits that fight alongside
    const want = this.fused.has('legion') ? 3 : this.lv('twin') ? 1 : 0;
    while (this.clones.filter((c) => !c.rush).length < want) this.clones.push({ x: p.x, y: p.y, cool: 0, a: 0 });
    for (let i = this.clones.length - 1; i >= 0; i--) {
      const c = this.clones[i];
      if (c.rush) {
        c.x += Math.cos(c.a) * 300 * dt;
        c.y += Math.sin(c.a) * 300 * dt;
        c.t -= dt;
        if (c.t <= 0) { this.clones.splice(i, 1); continue; }
      } else {
        const a = this.spin * 0.6 + (i / Math.max(1, want)) * TAU;
        c.x += (p.x + Math.cos(a) * 70 - c.x) * Math.min(1, dt * 5);
        c.y += (p.y + Math.sin(a) * 70 - c.y) * Math.min(1, dt * 5);
      }
      c.cool -= dt;
      if (c.cool > 0) continue;
      const foe = this.near(c.x, c.y, 75)[0];
      if (!foe) continue;
      c.cool = c.rush ? 0.18 : 0.75 - this.lv('twin') * 0.12;
      c.a = c.rush ? c.a : Math.atan2(foe.y - c.y, foe.x - c.x);
      if (!c.rush) sc.slash(c.x, c.y, Math.atan2(foe.y - c.y, foe.x - c.x), 52, 0x9a80ff, { sweep: 2.2, life: 0.12 });
      for (const f of this.near(c.x, c.y, 62)) this.hit(f, this.damage * (c.rush ? 2 : 0.8), c.x, c.y, 160);
    }
  }

  updateGems(dt) {
    const g = this.game, p = g.player;
    const pull = 100 * (1 + 0.4 * this.lv('magnet'));
    const healed = Math.min(this.drain, 2.5 * this.lv('leech') * dt);
    p.hp = Math.min(p.stats.maxHp, p.hp + healed);
    this.drain = Math.min(this.drain - healed, 10);
    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const o = this.hearts[i];
      const d = Math.hypot(p.x - o.x, p.y - o.y);
      // left lying until it is needed
      if (p.hp >= p.stats.maxHp) { o.pulled = false; continue; }
      if (d < pull) o.pulled = true;
      if (!o.pulled) continue;
      const v = Math.min(d, 360 * dt);
      o.x += ((p.x - o.x) / (d || 1)) * v;
      o.y += ((p.y - o.y) / (d || 1)) * v;
      if (d < 16) {
        this.hearts.splice(i, 1);
        g.heal(25);
        g.audio.sfx('card');
      }
    }
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const o = this.gems[i];
      o.t += dt;
      const d = Math.hypot(p.x - o.x, p.y - o.y);
      if (d < pull) o.pulled = true;
      if (!o.pulled) continue;
      const v = Math.min(d, (320 + o.t * 60) * dt);
      o.x += ((p.x - o.x) / (d || 1)) * v;
      o.y += ((p.y - o.y) / (d || 1)) * v;
      if (d < 16) {
        this.gems.splice(i, 1);
        this.gain(o.v);
        g.audio.sfx('return');
      }
    }
  }

  gain(v) {
    this.xp += v;
    while (this.xp >= needFor(this.level)) {
      this.xp -= needFor(this.level);
      this.level++;
      this.pending++;
    }
  }

  // ---------- levelling ----------
  choices() {
    const g = this.game;
    // levels 5, 12 and 20 each fill one of the three ultimate buttons
    if (this.level - this.pending + 1 >= ULT_LEVELS[this.ults.length]) {
      const left = Object.entries(ULTIMATES).filter(([id]) => !this.ults.some((u) => u.id === id));
      for (let i = left.length - 1; i > 0; i--) {
        const j = (g.rng() * (i + 1)) | 0;
        [left[i], left[j]] = [left[j], left[i]];
      }
      return left.slice(0, 3).map(([id, u]) => ({ id, kind: 'ult', ...u, tag: `Ultimate ${this.ults.length + 1}`, color: '#ffb040' }));
    }
    const fusions = Object.entries(FUSIONS).filter(([id, f]) => !this.fused.has(id) && f.of.every((s) => this.lv(s) >= 3))
      .map(([id, f]) => ({ id, kind: 'fusion', ...f, tag: 'Fusion', color: '#ff6a8a' }));
    const open = Object.entries(SKILLS).filter(([id, s]) => this.lv(id) < s.max);
    for (let i = open.length - 1; i > 0; i--) {
      const j = (g.rng() * (i + 1)) | 0;
      [open[i], open[j]] = [open[j], open[i]];
    }
    // half-raised skills come up more, so fusions are within reach
    open.sort((a, b) => (this.lv(b[0]) && g.rng() < 0.6 ? 1 : 0) - (this.lv(a[0]) && g.rng() < 0.6 ? 1 : 0));
    const cards = open.map(([id, s]) => {
      const pair = Object.values(FUSIONS).filter((f) => f.of.includes(id)).map((f) => f.name);
      return { id, kind: 'skill', ...s, tag: this.lv(id) ? `Level ${this.lv(id) + 1}` : 'New', color: '#e9c77e', hint: pair.length ? `Fuses into ${pair.join(' or ')}` : '' };
    });
    const out = [...fusions, ...cards].slice(0, 3);
    while (out.length < 3) out.push({ id: 'feast', kind: 'heal', name: 'Feast', icon: 'heart', desc: 'Heal 60', tag: 'Rest', color: '#7ad08a' });
    return out;
  }

  offer() {
    const g = this.game;
    g.state = 'paused';
    g.audio.sfx('card');
    buzz(g, 30);
    g.ui.showLevel(this.level - this.pending + 1, this.choices().map((c) => ({ ...c, art: icon(c.icon) })), (card) => {
      this.take(card);
      this.pending--;
      g.resume();
    });
  }

  take(card) {
    const g = this.game, p = g.player, sc = g.scene;
    if (card.kind === 'ult') this.ults.push({ id: card.id, charge: 0, need: 45 });
    else if (card.kind === 'fusion') {
      this.fused.add(card.id);
      g.banner(card.name, 'Fusion');
      g.slowmo(0.3, 0.9);
      sc.flash(0xff6a8a, 0.4);
      g.audio.sfx('boss');
    } else if (card.kind === 'heal') g.heal(60);
    else {
      this.skills[card.id] = this.lv(card.id) + 1;
      if (card.id === 'vigor') { p.stats.maxHp += 25; g.heal(40); }
    }
    for (let i = 0; i < 3; i++) sc.ring(p.x, p.y, 50 + i * 34, 0xffd070, 0.4 + i * 0.12, 6);
    sc.burst(p.x, p.y, 0xffe0a0, 30, { speed: 160, grav: -60, z: 10 });
    p.invuln = Math.max(p.invuln, 0.8);
    // a little room to breathe after choosing
    for (const f of this.near(p.x, p.y, 120)) this.hit(f, 0, p.x, p.y, 420);
  }

  // ---------- ultimates ----------
  unleash(slot = 0) {
    const g = this.game, p = g.player, sc = g.scene, u = this.ults[slot];
    if (!u || u.charge < u.need || this.flurry) return;
    u.charge = 0;
    u.need = Math.min(160, u.need + 25);
    g.banner(ULTIMATES[u.id].name, 'Ultimate');
    g.audio.sfx('boss');
    g.slowmo(0.35, 0.8);
    sc.flash(0xffd070, 0.25);
    sc.punch(0.25);
    buzz(g, [60, 40, 120]);
    if (u.id === 'dance') this.flurry = { n: 25, t: 0.25 };
    else if (u.id === 'sun') {
      for (let i = 0; i < 10; i++) sc.streak({ x: p.x, y: p.y - 30 }, { x: p.x + Math.cos((i / 10) * TAU) * 520, y: p.y + Math.sin((i / 10) * TAU) * 520 }, i % 2 ? 0xffe070 : 0xff8030);
      for (let i = 0; i < 5; i++) sc.ring(p.x, p.y, 110 * (i + 1), 0xffb040, 0.5 + i * 0.12, 14);
      for (const f of this.near(p.x, p.y, 620)) { f.burn = 3; this.hit(f, this.damage * 9, p.x, p.y, 300); }
      sc.shake(14);
    } else if (u.id === 'khamsin') this.vortex = 5;
    else if (u.id === 'freeze') {
      this.frozen = 5;
      for (let i = 0; i < 4; i++) sc.ring(p.x, p.y, 140 * (i + 1), 0x9fe8ff, 0.5 + i * 0.1, 10);
    } else if (u.id === 'judgment') this.rain = { n: 24, t: 0, marks: [] };
    else if (u.id === 'anubis') {
      this.giant = 8;
      p.invuln = Math.max(p.invuln, 1);
    } else {
      for (let i = 0; i < 8; i++) this.clones.push({ x: p.x, y: p.y, a: (i / 8) * TAU, cool: 0, rush: true, t: 2.6 });
    }
  }

  updateUlts(dt) {
    const g = this.game, p = g.player, sc = g.scene;
    this.frozen = Math.max(0, this.frozen - dt);
    this.giant = Math.max(0, this.giant - dt);
    if (this.vortex > 0) {
      this.vortex -= dt;
      for (const f of this.near(p.x, p.y, 420)) {
        const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy) || 1;
        // drawn inward on a spiral, but never onto the hero
        const inward = f.def.boss || d < 90 ? 0 : 230;
        f.x += ((dx / d) * inward - (dy / d) * 260) * dt;
        f.y += ((dy / d) * inward + (dx / d) * 260) * dt;
        if (d < 190) this.hit(f, this.damage * 2.6 * dt, p.x, p.y);
      }
      if (this.every('vortex', 0.14, dt)) {
        sc.ring(p.x, p.y, 90 + g.rng() * 110, 0xe8c070, 0.35, 5);
        sc.burst(p.x, p.y, 0xe8c888, 10, { speed: 320, z: 20, grav: 0 });
        sc.shake(3);
      }
    }
    const rain = this.rain;
    if (!rain) return;
    rain.t -= dt;
    if (rain.t <= 0 && rain.n > 0) {
      rain.t = 0.13;
      rain.n--;
      const pool = this.near(p.x, p.y, 380);
      const f = pool[(g.rng() * pool.length) | 0];
      rain.marks.push({ x: f?.x ?? p.x + (g.rng() - 0.5) * 500, y: f?.y ?? p.y + (g.rng() - 0.5) * 360, t: 0.4 });
    }
    for (let i = rain.marks.length - 1; i >= 0; i--) {
      const m = rain.marks[i];
      m.t -= dt;
      if (m.t > 0) continue;
      sc.ring(m.x, m.y, 95, 0xffd060, 0.35, 8);
      sc.star(m.x, m.y, 0xffffff, 50);
      sc.shake(5);
      g.audio.sfx('slam');
      for (const f of this.near(m.x, m.y, 85)) this.hit(f, this.damage * 7, m.x, m.y, 300);
      rain.marks.splice(i, 1);
    }
    if (!rain.n && !rain.marks.length) this.rain = null;
  }

  updateFlurry(dt) {
    const f = this.flurry;
    if (!f) return;
    const g = this.game, p = g.player, sc = g.scene;
    p.invuln = Math.max(p.invuln, 0.6);
    f.t -= dt;
    if (f.t > 0) return;
    f.t = 0.055;
    const list = this.near(p.x, p.y, 460);
    if (!list.length || f.n-- <= 0) return void (this.flurry = null);
    const e = list[(g.rng() * list.length) | 0];
    const from = { x: p.x, y: p.y };
    sc.ghost(p.rig, trailColor(g.save), 0.4, 0.6);
    p.x = e.x;
    p.y = e.y;
    sc.streak(from, p, trailColor(g.save));
    sc.slash(e.x, e.y, g.rng() * TAU, 60, 0xffffff, { sweep: 3.6, life: 0.12 });
    for (const o of this.near(e.x, e.y, 60)) this.hit(o, this.damage * 5, from.x, from.y, 120);
    g.audio.sfx('cleave', 3);
  }

  // ---------- frame ----------
  step(dt) {
    const g = this.game;
    this.time += dt;
    ['chainslash', 'ult2', 'ult3'].forEach((key, i) => g.input.take(key) && this.unleash(i));
    this.updateHero(dt);
    this.updateFlurry(dt);
    this.updateUlts(dt);
    this.director(dt);
    this.updateSkills(dt);
    this.updateFoes(dt);
    this.updateGems(dt);
    g.audio.streak = 2 + Math.min(4, Math.floor(this.time / 60));
    if (this.time >= SIEGE_TIME) this.finish(true);
    else if (this.pending && !g.over && g.state === 'play') this.offer();
  }

  finish(won) {
    const g = this.game;
    if (g.over) return;
    g.over = true;
    g.state = 'over';
    const best = g.save.records.siege ?? 0;
    const score = this.kills + (won ? 1000 : 0);
    g.save.records.siege = Math.max(best, score);
    const gain = Math.round(this.kills / 25) + (won ? 50 : 0);
    g.save.essence += gain;
    g.persist();
    g.audio.sfx(won ? 'win' : 'lose');
    g.audio.target = 0;
    g.audio.streak = 0;
    g.ui.showSiege({ won, score, best, kills: this.kills, level: this.level, time: Math.min(this.time, SIEGE_TIME), gain }, () => g.startRun('siege'));
  }

  // ---------- drawing ----------
  sprite(i) {
    let s = this.pool[i];
    if (!s) {
      s = this.pool[i] = new Sprite();
      this.game.scene.actors.addChild(s);
    }
    return s;
  }

  frame(f) {
    const { info, body } = frames(f.def.sheet);
    const pick = (kind, t) => info[kind][0] + Math.min(info[kind][1] - 1, Math.floor(clamp(t, 0, 0.999) * info[kind][1]));
    const anim = f.strike > 0 && info.attack ? pick('attack', 1 - f.strike) : f.moving ? pick('walk', f.step) : pick(info.idle ? 'idle' : 'walk', 0);
    if (!info.views) return { tex: body[anim], flip: Math.cos(f.a ?? 0) < 0, info };
    const dir = ((Math.round((f.a ?? 0) / (Math.PI / 4)) % 8) + 8) % 8;
    const mirrored = !info.views.includes(dir);
    const view = info.views.indexOf(mirrored ? (12 - dir) % 8 : dir);
    return { tex: body[view * info.per + anim], flip: mirrored, info };
  }

  drawAll(dt) {
    const g = this.game, p = g.player, sc = g.scene;
    const moving = Math.hypot(p.vx, p.vy) > 8;
    p.rig.update(dt, { facing: p.facing, vx: p.vx, vy: p.vy, crouch: false, alert: true, move: this.move, t: this.moveT, roll: this.dash && this.dash.t < 0.27 ? this.dash.t / 0.27 : -1, hurt: 0, dead: -1, turnRate: moving || this.move ? 40 : 15 });
    p.rig.g.position.set(p.x, p.y * SQUASH);
    p.rig.g.zIndex = p.y * SQUASH;
    p.rig.g.scale.set(this.giant > 0 ? 1.6 : 1);
    if (this.giant > 0) sc.glow(p.x, p.y, 80, 0xffb030, 0.7, 40);
    p.rig.g.tint = p.hurtFlash > 0 ? 0xff8090 : 0xffffff;
    sc.decals.ellipse(p.x, p.y * SQUASH, 13, 7).fill({ color: 0, alpha: 0.45 });
    sc.decals.ellipse(p.x, p.y * SQUASH, 18, 18 * SQUASH).stroke({ width: 2, color: trailColor(g.save), alpha: 0.9 });
    let n = 0;
    const c = sc.cam;
    for (const f of this.foes) {
      if (Math.abs(f.x - c.x) > 640 || Math.abs(f.y * SQUASH - c.y) > 420) continue;
      const { tex, flip, info } = this.frame(f);
      const s = this.sprite(n++);
      const k = (f.def.h / info.tall) * Math.min(1, 0.4 + f.born * 2.4);
      s.texture = tex;
      s.anchor.set(info.ax / info.w, info.ay / info.h);
      s.position.set(f.x, f.y * SQUASH);
      s.scale.set(flip ? -k : k, k);
      s.tint = f.flash > 0 ? hurtTint : this.frozen > 0 ? 0x80c8ff : f.burn > 0 ? 0xffc890 : 0xffffff;
      s.zIndex = f.y * SQUASH;
      s.alpha = 1;
      s.visible = true;
      sc.decals.ellipse(f.x, f.y * SQUASH, f.def.r, f.def.r * 0.55).fill({ color: 0, alpha: 0.32 });
      if (f.def.boss) {
        const y = f.y * SQUASH - f.def.h - 10;
        sc.over.rect(f.x - 40, y, 80, 6).fill(0x200a08).rect(f.x - 40, y, 80 * Math.max(0, f.hp / f.max), 6).fill(0xff4a40);
      }
    }
    for (const gem of this.gems) {
      const y = gem.y * SQUASH - 8 - Math.sin(this.time * 5 + gem.x) * 2;
      const r = gem.v >= 8 ? 8 : gem.v >= 3 ? 6 : 4.4;
      const col = gem.v >= 8 ? 0xff70c0 : gem.v >= 3 ? 0x70ff9a : 0x60d8ff;
      sc.fx.poly([gem.x, y - r * 1.4, gem.x + r, y, gem.x, y + r * 1.4, gem.x - r, y]).fill(col);
      sc.over.circle(gem.x - r * 0.25, y - r * 0.3, r * 0.3).fill(0xffffff);
    }
    for (const f of this.fires) {
      sc.decals.ellipse(f.x, f.y * SQUASH, 17, 10).fill({ color: 0xff6a10, alpha: 0.4 * Math.min(1, f.t) });
      sc.fx.circle(f.x + Math.sin(this.time * 17 + f.x) * 6, f.y * SQUASH - 6 - ((this.time * 30 + f.y) % 14), 2.6).fill({ color: 0xffc050, alpha: Math.min(1, f.t) });
    }
    for (const m of this.rain?.marks ?? []) {
      const y = m.y * SQUASH, h = m.t * 900;
      sc.decals.ellipse(m.x, y, 60, 34).stroke({ width: 2, color: 0xffd060, alpha: 0.8 });
      sc.fx.poly([m.x - 11, y - h - 90, m.x + 11, y - h - 90, m.x + 8, y - h - 18, m.x, y - h, m.x - 8, y - h - 18]).fill(0xfff0c8);
      sc.fx.rect(m.x - 20, y - h - 98, 40, 8).fill(0xd8a840);
    }
    for (const o of this.hearts) {
      const x = o.x, y = o.y * SQUASH - 12 - Math.sin(this.time * 4 + o.x) * 2.5;
      sc.fx.circle(x - 3.4, y - 2, 4.4).circle(x + 3.4, y - 2, 4.4).poly([x - 7.4, y - 0.2, x + 7.4, y - 0.2, x, y + 8]).fill(0xff3050);
      sc.over.circle(x - 3.8, y - 3.2, 1.5).fill(0xffd0d8);
      sc.glow(o.x, o.y, 18, 0xff4060, 0.7, 12);
    }
    for (const o of this.orbit ?? []) {
      const big = this.fused.has('halo') ? 2 : 1;
      const x = o.x, y = o.y * SQUASH - 26, a = o.a + Math.PI / 2;
      const ux = Math.cos(a), uy = Math.sin(a) * SQUASH, px = -Math.sin(a), py = Math.cos(a) * SQUASH;
      const at = (along, side) => [x + (ux * along + px * side) * big, y + (uy * along + py * side) * big];
      sc.fx.poly([...at(14, 0), ...at(3, 2.8), ...at(-4, 2), ...at(-4, -2), ...at(3, -2.8)]).fill(0xe8eef8);
      sc.fx.poly([...at(-4, 4.5), ...at(-6, 4.5), ...at(-6, -4.5), ...at(-4, -4.5)]).fill(0xd8a840);
      sc.fx.poly([...at(-6, 1.4), ...at(-12, 1.4), ...at(-12, -1.4), ...at(-6, -1.4)]).fill(0x6a2a20);
      sc.glow(o.x, o.y, 16 * big, trailColor(g.save), 0.6, 26);
    }
    for (const w of this.waves) {
      const r = 40 * w.size, x = w.x, y = w.y * SQUASH - 24, pts = [];
      for (let i = 0; i <= 10; i++) { const a = w.a - 1.2 + i * 0.24; pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r * SQUASH); }
      for (let i = 10; i >= 0; i--) { const a = w.a - 1.2 + i * 0.24, k = r * (1 - 0.45 * Math.sin((i / 10) * Math.PI)); pts.push(x + Math.cos(a) * k, y + Math.sin(a) * k * SQUASH); }
      sc.fx.poly(pts).fill({ color: w.color, alpha: 0.85 * Math.min(1, w.t * 3) });
    }
    const hero = frames(p.rig.style.sheet ?? p.rig.style.frames);
    for (const cl of this.clones) {
      const { info, body } = hero;
      const dir = ((Math.round(cl.a / (Math.PI / 4)) % 8) + 8) % 8;
      const mirrored = !info.views.includes(dir);
      const view = info.views.indexOf(mirrored ? (12 - dir) % 8 : dir);
      const [from, len] = cl.cool > 0.05 && info.slashA ? info.slashA : info.walk;
      const s = this.sprite(n++);
      const k = 56 / info.tall;
      s.texture = body[view * info.per + from + (Math.floor(this.time * 14) % len)];
      s.anchor.set(info.ax / info.w, info.ay / info.h);
      s.position.set(cl.x, cl.y * SQUASH);
      s.scale.set(mirrored ? -k : k, k);
      s.tint = 0x8a6cff;
      s.alpha = 0.72;
      s.zIndex = cl.y * SQUASH;
      s.visible = true;
      sc.decals.ellipse(cl.x, cl.y * SQUASH, 11, 6).fill({ color: 0x6a50c0, alpha: 0.5 });
      sc.glow(cl.x, cl.y, 30, 0x9a70ff, 0.4, 26);
    }
    for (; n < this.pool.length; n++) this.pool[n].visible = false;
  }
}
