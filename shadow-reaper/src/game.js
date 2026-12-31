// Run and mission orchestration, combat resolution and world effects.
import { generate, TILE, THEMES, T } from './gen.js';
import { Nav } from './nav.js';
import { Bus, makeRng, hashStr, clamp, angDiff, writeSave, TAU } from './core.js';
import { SQUASH } from './rig.js';
import { Player, baseStats } from './player.js';
import { Enemy, TYPES } from './enemies.js';
import { Abilities } from './abilities.js';
import { Mission, MODIFIERS, BOSSES } from './missions.js';
import { BY_ID, rollCards } from './upgrades.js';
import { WEAPONS } from './weapons.js';
import { Rush, rankFor, nextRank } from './rush.js';
import { Siege, arena } from './siege.js';
import { ChainSlash, impact, goal, buzz, trailColor } from './juice.js';

export const MODES = {
  siege: { name: 'Sandstorm Siege', desc: 'Six minutes of slashing. Level up, fuse, survive.' },
  rush: { name: 'Reaper’s Rush', desc: '60 seconds. Chain kills for points and time.' },
  standard: { name: 'Descent', desc: 'Six missions, two guardians.' },
  wild: { name: 'Wild Hunt', desc: 'Every level shuffled: map, goal, enemies and where they wait.' },
  endless: { name: 'Endless', desc: 'No final mission. A guardian every third.' },
  daily: { name: 'Daily Seed', desc: 'The same fortress and weapon for everyone today.' },
  ghost: { name: 'Perfect Shadow', desc: 'Being detected ends the run.' },
  speed: { name: 'Swift Death', desc: 'Six missions against the clock.' },
  random: { name: 'Fate’s Blade', desc: 'A random weapon. +30% essence.' },
  risk: { name: 'Damned', desc: 'Two curses every mission. Double essence.' },
};

export const today = () => new Date().toISOString().slice(0, 10);

export class Game {
  constructor({ scene, audio, input, save, ui }) {
    Object.assign(this, { scene, audio, input, save, ui });
    this.state = 'menu';
    this.bus = new Bus();
    this.enemies = [];
    this.allies = [];
    this.debug = false;
    this.chainSlash = new ChainSlash(this);
  }

  get trailColor() {
    return trailColor(this.save);
  }

  get settings() {
    return this.save.settings;
  }

  // ---------- run lifecycle ----------
  startRun(mode = 'standard', opts = {}) {
    const seed = opts.seed ?? (opts.daily ? hashStr('rush-' + today()) : mode === 'daily' ? hashStr('reaper-' + today()) : (Math.random() * 2 ** 32) >>> 0);
    const rng = makeRng(seed);
    let weapon = opts.daily ? 'daggers' : this.save.weapon; // the daily is the same hunt for all
    if (mode === 'daily' || mode === 'random') weapon = (mode === 'daily' ? rng : makeRng((Math.random() * 1e9) | 0)).pick(Object.keys(WEAPONS));
    this.run = {
      mode, seed, daily: !!opts.daily, focus: 0, depth: 0, upgrades: {}, abilities: [mode === 'daily' ? rng.pick(['blossom', 'nova', 'clone', 'veil']) : this.save.ability],
      hpFrac: 1, weapon, kills: 0, assassinations: 0, essence: 0, time: 0, bossIndex: 0, rerolls: 1, usage: {}, detections: 0,
    };
    this.save.stats.runs++;
    this.startMission();
  }

  continueRun() {
    if (!this.save.run) return;
    this.run = structuredClone(this.save.run);
    this.startMission();
  }

  get isBossDepth() {
    return this.run.mode === 'wild' ? this.run.depth % 5 === 4 : this.run.depth % 3 === 2;
  }

  startMission() {
    const run = this.run;
    const scene = this.scene;
    if (run.mode === 'siege') return this.startSiege();
    this.save.run = run.mode === 'rush' ? null : structuredClone(run); // a minute's sprint is not resumed
    writeSave(this.save);
    this.teardown();
    const seed = (run.seed + run.depth * 104729) >>> 0;
    const rng = (this.rng = makeRng(seed ^ 0x5eed));
    // Wild Hunt never ends, so enemies stop growing stronger after level 9
    const wild = run.mode === 'wild';
    this.depth = wild ? Math.min(run.depth, 8) : run.depth;
    this.bossIndex = run.bossIndex + (run.seed % BOSSES.length);
    const themes = Object.keys(THEMES);
    const rush = run.mode === 'rush';
    const type = rush ? 'rush' : this.isBossDepth ? 'boss' : rng.pick(['commander', 'sorcerer', 'relic', 'spirit', 'anchors', 'ghost', 'rival', 'collapse', 'targets', 'ambush'].filter((t) => run.depth > 0 || ['commander', 'relic', 'spirit', 'anchors'].includes(t)));

    // modifiers
    const pool = Object.keys(MODIFIERS).filter((k) => k !== 'none');
    const modKeys = rush ? ['none'] : run.mode === 'risk' ? rng.shuffle(pool).slice(0, 2) : run.depth > 0 && rng.chance(0.6) ? [rng.pick(pool)] : ['none'];
    this.mods = { enemyDmg: 1 + this.depth * 0.07, detect: 1, vision: 1, dmg: 1, essence: run.mode === 'risk' ? 2 : run.mode === 'random' ? 1.3 : 1, hp: 1, extra: 0 };
    for (const k of modKeys) {
      const m = MODIFIERS[k];
      for (const key of ['enemyDmg', 'detect', 'vision', 'dmg', 'essence', 'hp']) if (m[key]) this.mods[key] *= m[key];
      this.mods.extra += m.extra ?? 0;
    }
    // slower eyes and softer blows, so the pace stays high
    if (rush) Object.assign(this.mods, { detect: 0.6, vision: 0.85, enemyDmg: 0.6 });
    this.modifierNames = modKeys.map((k) => MODIFIERS[k].name).filter(Boolean);

    const size = rush ? [3, 2] : wild ? rng.pick([[3, 2], [3, 3], [4, 2], [4, 3]]) : [run.depth >= 3 ? 4 : 3, this.isBossDepth ? 2 : 3];
    this.level = generate(seed, { theme: 'city', cols: size[0], rows: size[1] });
    if (modKeys.includes('blackout')) this.level.torches.forEach((t) => (t.lit = rng.chance(0.25)));
    this.nav = new Nav(this.level);
    scene.sound = (name, k) => this.audio.sfx(name, k);
    scene.load(this.level, this.nav);

    this.bus.clear();
    this.flags = {};
    this.over = false;
    this.deathTimer = 0;
    this.wary = false;
    this.controlled = null;
    this.context = null;
    this.inCombat = false;
    this.maxAttackers = run.depth > 3 ? 3 : 2;
    this.reachBonus = 1;
    this.timeScale = 1;
    this.worldSlow = 0;
    this.stop = 0;
    this.slow = { scale: 1, t: 0 };
    this.projectiles = [];
    this.hazards = [];
    this.tasks = [];
    this.orbs = [];
    this.chain = 0;
    this.chainAt = -99;
    this.chainSlash.reset();
    this.wisps = [];
    this.veils = [];
    this.wells = [];
    this.stats = { kills: 0, assassinations: 0, detections: 0, damageTaken: 0, time: 0 };

    const player = (this.player = new Player(this, run.weapon, this.save.skin));
    player.stats = baseStats();
    this.abilities = new Abilities(this, run.abilities);
    for (const [id, n] of Object.entries(run.upgrades)) this.applyUpgrade(BY_ID[id], n);
    player.stats.maxHp = Math.round(player.stats.maxHp * this.mods.hp);
    player.hp = Math.max(1, Math.round(player.stats.maxHp * clamp(run.hpFrac, 0, 1)));
    player.energy = player.stats.maxEnergy;
    player.reset(this.level.start.x, this.level.start.y);
    this.bus.on('attackStart', (d) => this.abilities.mimicAttack(d.move));
    scene.actors.addChild(player.rig.g);

    this.mission = rush ? new Rush(this) : new Mission(this, type, modKeys[0]);
    this.mission.populate();
    scene.snap(player.x, player.y);
    this.input.flush();
    this.state = 'play';
    this.audio.boss = type === 'boss';
    if (type === 'boss') this.audio.sfx('boss');
    this.ui.showHud(true);
    this.ui.banner(wild ? `Level ${run.depth + 1} · ${this.mission.def.name}` : this.mission.def.name, [this.mission.text, this.mission.band, ...this.modifierNames].filter(Boolean).join(' · '));
  }

  // the siege runs on rules of its own: no stealth, no missions
  startSiege() {
    const run = this.run;
    this.save.run = null;
    writeSave(this.save);
    this.teardown();
    this.rng = makeRng(run.seed);
    this.level = arena(run.seed);
    this.nav = new Nav(this.level);
    this.scene.sound = (name, k) => this.audio.sfx(name, k);
    this.scene.load(this.level, this.nav);
    Object.assign(this, { over: false, controlled: null, context: null, timeScale: 1, worldSlow: 0, stop: 0, slow: { scale: 1, t: 0 }, tasks: [], chain: 0, chainAt: -99, inCombat: true, modifierNames: [] });
    this.stats = { kills: 0, assassinations: 0, detections: 0, damageTaken: 0, time: 0 };
    this.chainSlash.reset();
    const p = (this.player = new Player(this, run.weapon, this.save.skin));
    p.stats = baseStats();
    p.reset(this.level.start.x, this.level.start.y);
    this.scene.actors.addChild(p.rig.g);
    this.mission = this.siege = new Siege(this);
    this.siege.populate();
    this.scene.snap(p.x, p.y);
    this.state = 'play';
    this.input.flush();
    this.ui.close();
    this.ui.showHud(true);
    this.ui.banner('Sandstorm Siege', 'Hold attack to slash. Survive six minutes.');
  }

  persist() {
    writeSave(this.save);
  }

  teardown() {
    this.siege = null;
    globalThis.document?.body.classList.remove('siege');
    for (const e of this.enemies) e.destroy();
    for (const a of this.allies) a.rig.g.destroy();
    this.player?.rig.g.destroy();
    this.player = null;
    this.enemies = [];
    this.allies = [];
  }

  quitToMenu() {
    this.teardown();
    this.scene.clear();
    this.scene.level = null;
    this.state = 'menu';
    this.audio.target = 0;
    this.audio.boss = false;
    this.ui.showHud(false);
    this.ui.menu();
  }

  applyUpgrade(card, times = 1) {
    const p = this.player;
    for (let i = 0; i < times; i++) {
      card.apply?.(p.stats);
      if (card.grant) this.abilities.grant(card.grant);
      if (card.flag) this.flags[card.flag] = (this.flags[card.flag] ?? 0) + 1;
      // handlers subscribe once per stack, so stacking strengthens them
      for (const [evt, fn] of Object.entries(card.on ?? {})) this.bus.on(evt, (d) => fn(this, d));
      if (card.id === 'keen') this.reachBonus += 0.08;
    }
    if (card.id === 'keen') p.weapon = { ...WEAPONS[p.weaponId], speed: WEAPONS[p.weaponId].speed * (1 + 0.12 * this.flags.keen) };
  }

  completeMission() {
    if (this.over) return;
    this.over = true;
    this.state = 'cards';
    const run = this.run;
    const st = this.stats;
    const s = this.save.stats;
    const ghost = st.detections === 0;
    const gain = Math.round((12 + run.depth * 4 + st.kills + (ghost ? 18 : 0) + (this.mission.type === 'boss' ? 30 : 0)) * this.mods.essence);
    const bank = () => {
      this.save.essence += gain;
      run.essence += gain;
    };
    run.kills += st.kills;
    run.assassinations += st.assassinations;
    run.time += st.time;
    run.hpFrac = Math.min(1, this.player.hp / this.player.stats.maxHp + 0.35);
    s.missions++;
    if (ghost) { s.ghosts++; goal(this, 'ghost'); }
    s.bestDepth = Math.max(s.bestDepth, run.depth + 1);
    if (run.mode === 'endless') s.bestEndless = Math.max(s.bestEndless, run.depth + 1);
    if (!s.fastestMission || st.time < s.fastestMission) s.fastestMission = Math.round(st.time);
    const wasBoss = this.mission.type === 'boss';
    if (wasBoss) run.bossIndex++;
    this.ui.showHud(false);
    this.input.flush();

    if (run.mode === 'wild') s.bestWild = Math.max(s.bestWild ?? 0, run.depth + 1);
    const finished = run.mode !== 'endless' && run.mode !== 'wild' && run.depth >= 5;
    if (finished) {
      bank();
      return this.endRun(true);
    }
    const summary = { gain, ghost, ...st, depth: run.depth + 1 };
    const rng = makeRng((run.seed + run.depth * 31 + 7) >>> 0);
    const offer = () => {
      let cards = rollCards(rng, run.upgrades, this.abilities.owned, run.depth, wasBoss ? 2 : 0);
      const w = WEAPONS[run.weapon];
      cards = cards.map((c) => (c.id === 'mastery' ? { ...c, name: w.upgrade.name, desc: w.upgrade.desc } : c));
      this.audio.sfx('card');
      this.ui.showCards(cards, summary, run, (card) => {
        bank();
        run.upgrades[card.id] = (run.upgrades[card.id] ?? 0) + 1;
        this.applyUpgrade(card);
        run.abilities = this.abilities.owned.slice();
        run.depth++;
        this.startMission();
      }, run.rerolls > 0 ? () => { run.rerolls--; offer(); } : null);
    };
    offer();
  }

  endRun(won) {
    const run = this.run;
    const s = this.save.stats;
    this.state = 'over';
    this.over = true;
    this.save.run = null;
    if (run.mode === 'rush') return this.endRush();
    if (won) s.wins++;
    else s.deaths++;
    if (won && run.mode === 'speed') {
      const best = this.save.records.speed;
      if (!best || run.time < best) this.save.records.speed = Math.round(run.time);
    }
    if (run.mode === 'daily') {
      const key = 'daily-' + today();
      this.save.records[key] = Math.max(this.save.records[key] ?? 0, won ? 6 : run.depth);
    }
    if (won && run.mode === 'ghost') this.save.records.ghost = (this.save.records.ghost ?? 0) + 1;
    writeSave(this.save);
    this.audio.sfx(won ? 'win' : 'lose');
    this.audio.streak = 0;
    this.audio.target = 0;
    this.audio.boss = false;
    this.ui.showHud(false);
    this.ui.showEnd(won, run, () => this.startRun(run.mode));
  }

  endRush() {
    const m = this.mission;
    const daily = this.run.daily;
    const key = daily ? 'rush-' + today() : 'rush';
    const best = this.save.records[key] ?? 0;
    // the first daily of the day pays extra
    const gain = Math.round(m.score / 150) + (daily && !(key in this.save.records) ? 30 : 0);
    this.save.records[key] = Math.max(best, m.score);
    goal(this, 'rush', m.score);
    if (daily) goal(this, 'daily');
    this.save.essence += gain;
    writeSave(this.save);
    this.audio.sfx(m.score > best ? 'win' : 'card');
    this.audio.target = 0;
    this.ui.showHud(false);
    this.ui.showRush({ score: m.score, best, kills: m.kills, streak: m.best, gain, rank: rankFor(m.score), next: nextRank(m.score) }, () => this.startRun('rush', { daily }));
  }

  playerDied() {
    if (this.over) return;
    this.over = true;
    this.slowmo(0.3, 1.4);
    this.run.kills += this.stats.kills;
    this.run.assassinations += this.stats.assassinations;
    this.run.time += this.stats.time;
    this.save.run = null;
    this.deathTimer = 1.6;
  }

  // ---------- queries ----------
  targets() {
    return this.enemies.filter((e) => e.alive && e.ally <= 0);
  }

  hittables() {
    const list = this.targets();
    for (const i of this.mission.items) if (i.kind === 'anchor' && i.alive) list.push(i);
    return list;
  }

  attackers() {
    return this.enemies.filter((e) => e.alive && e.ally <= 0 && e.action && !e.def.ranged && !e.def.spell).length;
  }

  mouseWorld() {
    const w = this.scene.world;
    const x = (this.input.mouse.x - w.position.x) / w.scale.x;
    const y = (this.input.mouse.y - w.position.y) / w.scale.y;
    return { x, y: (y + 24) / SQUASH };
  }

  // ---------- messaging ----------
  toast(t) { this.ui.toast(t); }
  banner(a, b) { this.ui.banner(a, b); }
  hitstop(t) { this.stop = Math.max(this.stop, t); }
  slowmo(scale, t) { this.slow = { scale, t }; }
  slowWorld(scale, t) {
    this.timeScale = scale;
    this.worldSlow = Math.max(this.worldSlow, t);
    this.scene.flash(0x4060ff, 0.18);
  }
  after(t, fn) { this.tasks.push({ t, fn }); }
  used(id) { this.run.usage[id] = (this.run.usage[id] ?? 0) + 1; }
  restoreEnergy(n) { const p = this.player; p.energy = Math.min(p.stats.maxEnergy, p.energy + n); }
  heal(n) { const p = this.player; if (p.dead < 0) p.hp = Math.min(p.stats.maxHp, p.hp + n); }

  noise(x, y, radius, kind) {
    for (const e of this.enemies) e.hear(x, y, radius, kind);
  }

  onSpotted(e) {
    this.stats.detections++;
    this.run.detections++;
    if (this.run.mode === 'ghost' && !this.over) {
      this.over = true;
      this.banner('DISCOVERED', 'A Perfect Shadow is never seen');
      this.save.run = null;
      this.deathTimer = 1.4;
    }
    this.mission?.onSpotted(e);
  }

  // adaptive opposition: a few foes resist the tool you lean on
  wardFor() {
    const u = this.run.usage;
    const total = Object.values(u).reduce((a, b) => a + b, 0);
    if (total < 14 || this.depth < 2 || !this.rng.chance(0.18)) return null;
    const top = Object.keys(u).sort((a, b) => u[b] - u[a])[0];
    return ['step', 'dagger', 'clone'].includes(top) ? top : null;
  }

  spawnEnemy(type, x, y, opts) {
    const e = new Enemy(this, type, x, y, opts);
    this.enemies.push(e);
    return e;
  }

  summon(src, type, n, opts = {}) {
    const alive = this.enemies.filter((e) => e.alive && e.summoned).length;
    for (let i = 0; i < n && alive + i < 6; i++) {
      const a = this.rng() * TAU;
      const spot = this.nav.snap(src.x + Math.cos(a) * 55, src.y + Math.sin(a) * 55, 11, false);
      if (!spot) continue;
      const e = this.spawnEnemy(type, spot.x, spot.y, { summoned: true, patrol: [spot], hpMul: opts.decoy ? 0.02 : 0.7, ...opts });
      e.lastSeen = src.lastSeen ? { ...src.lastSeen } : null;
      e.setState('alert');
      e.cool = 0.8;
      this.scene.burst(spot.x, spot.y, 0xa070ff, 16);
      this.scene.ring(spot.x, spot.y, 30, 0xa070ff);
    }
    this.audio.sfx('magic');
  }

  bossPhase(boss) {
    this.banner(boss.def.name, boss.phase === 2 ? 'Second phase' : 'Final phase');
    this.audio.sfx('boss');
    this.scene.shake(10);
    this.scene.punch(0.2);
    this.scene.ring(boss.x, boss.y, 200, boss.def.weapon.color, 0.7, 10);
    this.slowmo(0.4, 0.8);
    if (boss.type === 'king') {
      for (const t of this.level.torches) if (Math.hypot(t.x - boss.x, t.y - boss.y) < 520) t.lit = false;
      this.scene.bakeLight();
    } else if (boss.type === 'executioner') {
      for (const t of this.level.torches) t.lit = true;
      this.scene.bakeLight();
    } else if (boss.phase === 3) this.scene.darkness = 0.6;
  }

  // ---------- damage ----------
  damageMul() {
    const p = this.player;
    let k = p.stats.dmg * this.mods.dmg;
    if (this.flags.eternal && p.lightV < 0.35) k *= 1.35;
    if (this.abilities.eclipse > 0) k *= 1.4;
    return k;
  }

  playerStrike(e, act) {
    const p = this.player;
    const w = p.weapon;
    const m = act.move;
    if (e.kind === 'anchor') return this.damageEnemy(e, m.dmg * this.damageMul(), { from: p });
    const rng = this.rng;
    let dmg = m.dmg * this.damageMul();
    const stealth = e.state !== 'combat' && e.state !== 'alert';
    const heavy = m === w.heavy || m.finisher;
    let crit = rng.chance(p.stats.critChance);
    if (stealth) {
      dmg *= (e.state === 'search' ? 1.6 : w.stealth) * p.stats.stealth * (e.def.boss ? 0.6 : 1);
      crit = true;
    }
    const toPlayer = Math.atan2(p.y - e.y, p.x - e.x);
    const frontal = Math.abs(angDiff(e.facing, toPlayer)) < 1.15;
    if (e.def.shield && frontal && !stealth && e.stunned <= 0 && e.frozen <= 0) {
      if (w === WEAPONS.hammer || p.weaponId === 'hammer' || m === w.heavy) {
        e.stun(1.5);
        this.scene.number(e.x, e.y, 'GUARD BROKEN', 0xffd070, true);
      } else {
        this.audio.sfx('clang');
        this.scene.burst(e.x, e.y, 0xffe0a0, 8, { dir: toPlayer, spread: 1.4 });
        this.scene.number(e.x, e.y, 'blocked', 0xc0b090);
        this.nav.move(p, Math.cos(toPlayer) * 12, Math.sin(toPlayer) * 12, true);
        this.hitstop(0.04);
        return;
      }
    }
    if (e.def.evade && e.state === 'combat' && e.stunned <= 0 && e.frozen <= 0 && rng.chance(e.def.evade * (m.finisher ? 0.4 : 1))) {
      const a = toPlayer + (rng.chance(0.5) ? 1.6 : -1.6);
      this.scene.burst(e.x, e.y, 0xff4060, 8);
      this.nav.move(e, Math.cos(a) * 52, Math.sin(a) * 52, false);
      this.scene.number(e.x, e.y, 'evaded', 0xff90a0);
      e.cool = Math.min(e.cool, 0.25);
      return;
    }
    if (e.def.armor && !stealth && e.stunned <= 0 && w.armorPen < 1) {
      dmg *= 1 - e.def.armor * (1 - w.armorPen);
      this.audio.sfx('clang');
    }
    if (e.frozen > 0) {
      dmg *= 1.5;
      crit = true;
    }
    if (crit && !stealth) dmg *= p.stats.critMul;
    const wasAlive = e.alive;
    const at = { x: e.x, y: e.y };
    this.damageEnemy(e, dmg, { from: p, crit, heavy, knock: m.knock, source: 'weapon' });
    if (!wasAlive) return;

    // signature weapon effects
    p.strikes++;
    const master = this.flags.mastery;
    const id = p.weaponId;
    if (id === 'katana') {
      for (let i = 1; i <= (master ? 2 : 1); i++) {
        this.after(0.45 * i, () => {
          this.scene.fx && this.scene.bolt({ x: e.x - 34, y: e.y - 20 }, { x: e.x + 34, y: e.y + 20 }, 0x7c8bff);
          this.scene.burst(e.x, e.y, 0x9aa8ff, 8);
          this.damageEnemy(e, m.dmg * 0.55 * this.damageMul(), { source: 'rift', from: p });
        });
      }
    } else if (id === 'frost' && e.alive) {
      e.slow = 2;
      e.chill += 1;
      if (e.chill >= (master ? 2 : 3)) { e.chill = 0; this.freeze(e, 2.2); }
    } else if (id === 'spear' && (master || p.strikes % 3 === 0)) {
      this.lightning({ x: at.x, y: at.y, target: e }, m.dmg * 0.6 * this.damageMul(), 3);
    } else if (id === 'scythe' && master && p.strikes % 3 === 0) this.addWisp();
    else if (id === 'chain' && master && m === w.heavy) this.heal(6);
    else if (id === 'daggers' && master && m.finisher) e.bleed = 3;
    if (id === 'mirror' && (master || m.finisher) && !act.echoed) {
      act.echoed = true;
      this.after(0.16, () => this.spawnEcho(m));
    }
  }

  spawnEcho(move) {
    const p = this.player;
    if (!p || this.allies.length >= 8) return;
    const c = this.abilities.spawnClone(p.x + Math.cos(p.facing + 1.8) * 18, p.y + Math.sin(p.facing + 1.8) * 18, move.dur, 'echo');
    if (!c) return;
    c.life = move.dur + 0.05;
    c.facing = p.facing;
    c.rig.facing = p.facing;
    c.rig.startMove(move);
    c.action = { move, t: 0, done: false, dmg: 0.6 };
  }

  damageEnemy(e, dmg, o = {}) {
    if (!e.alive) return;
    const sc = this.scene;
    if (e.kind === 'anchor') {
      e.hp -= dmg;
      sc.burst(e.x, e.y, 0xff60a0, 10, { z: 36 });
      sc.number(e.x, e.y, Math.round(dmg), 0xffb0d0);
      this.audio.sfx('clang');
      if (e.hp <= 0) {
        e.alive = false;
        this.explode(e.x, e.y, 90, 20, 0xff3080);
      }
      return;
    }
    if (e.invuln > 0) return;
    dmg = Math.max(o.dot ? dmg : 1, dmg);
    e.hp -= dmg;
    if (o.source !== 'expire' && !o.silent) {
      e.flash = 1;
      if (o.source !== 'dash' && o.source !== 'chain') sc.number(e.x, e.y, Math.round(dmg), o.crit ? 0xffd860 : 0xffffff, o.crit); // a clean kill needs no sum
      const from = o.from ?? this.player;
      const a = Math.atan2(e.y - from.y, e.x - from.x);
      const material = e.def.construct ? 'spirit' : e.def.armor || e.def.shield ? 'metal' : 'flesh';
      const hard = !!(o.heavy || o.crit);
      sc.impacts.hit(e.x, e.y, a, o.crit ? 0xffe0a0 : this.player.weapon.color, material, hard, sc.settings.quality === 'low');
      sc.burst(e.x, e.y, material === 'spirit' ? 0x80d0ff : material === 'metal' ? 0xffc060 : 0xc8b8f0, hard ? 8 : 5, { dir: a, spread: 1, speed: 90, grav: 220 });
      e.rig.flinch(a, hard ? 1.2 : 0.75);
      sc.star(e.x, e.y, o.crit ? 0xffd860 : this.player.weapon.color, hard ? 36 : 24);
      if (material === 'metal' && o.source === 'weapon') this.audio.sfx('spark');
      sc.glow(e.x, e.y, 36, 0xffffff, 0.8, 30);
      this.audio.sfx(o.crit ? 'crit' : 'hit');
      if (o.source === 'weapon') {
        const heavyWeapon = this.player.weaponId === 'hammer';
        this.hitstop(o.heavy ? (heavyWeapon ? 0.13 : 0.085) : 0.045);
        sc.shake(o.heavy ? (heavyWeapon ? 9 : 5.5) : 2.4);
        if (o.crit) sc.flash(0xffffff, 0.07);
      }
      // poise: enough pressure staggers; big foes need much more
      e.poise += o.heavy ? 1.6 : o.source === 'weapon' ? 0.65 : 0.35;
      if (e.poise >= (e.def.poise ?? 0.6)) {
        e.poise = 0;
        if (e.def.boss) {
          e.stun(2.6);
          e.charging = null;
          sc.number(e.x, e.y, 'STAGGERED', 0xffe070, true);
        } else e.stun(o.heavy ? 0.55 : 0.28);
      }
      // speed/10 is roughly the distance slid, in pixels
      let shove = (o.knock ?? 0) * 0.8;
      if (o.source === 'weapon') shove += (o.heavy ? 230 : 90) * (this.player.weaponId === 'hammer' ? 1.5 : 1);
      if (e.def.boss) shove *= 0.12;
      else if (e.def.armor) shove *= 0.45;
      if (shove) e.push(a, shove);
      if (e.ally <= 0 && this.controlled !== e) {
        e.lastSeen = { x: from.x, y: from.y };
        if (e.hp > 0) e.setState('combat');
        this.noise(e.x, e.y, this.player.weapon.loud ? 240 : e.state === 'combat' ? 130 : 50, 'combat');
      }
      if (o.source === 'weapon' || o.source === 'dagger') {
        this.bus.emit('hit', { target: e, x: e.x, y: e.y });
        if (o.crit) this.bus.emit('crit', { target: e });
      }
    }
    if (e.hp <= 0 && e.alive) this.kill(e, o);
  }

  wallSlam(e, a) {
    const sc = this.scene;
    const x = e.x + Math.cos(a) * e.radius;
    const y = e.y + Math.sin(a) * e.radius;
    e.kx = e.ky = 0;
    sc.impacts.hit(x, y, a + Math.PI, 0xd8d0e8, 'metal', true);
    sc.dust(x, y, 8);
    sc.shake(5);
    this.hitstop(0.05);
    this.audio.sfx('slam');
    if (e.alive && !e.def.boss) e.stun(0.8);
  }

  bodyFall(e) {
    this.scene.dust(e.x, e.y, e.def.boss ? 16 : 6);
    this.audio.sfx('thud');
    if (e.def.boss) this.scene.shake(9);
  }

  vanish(e, o) {
    const sc = this.scene;
    const from = o.from ?? this.player;
    const away = Math.atan2(e.y - from.y, e.x - from.x);
    if (!e.def.boss) e.push(away, 90);
    const size = e.def.boss ? 2.4 : e.def.beast ? 0.8 : 1.15;
    sc.smoke(e.x, e.y, size, e.def.construct ? 0x6aa0c8 : 0x8a7da8);
    sc.burst(e.x, e.y, 0xd8c8ff, e.def.boss ? 40 : 8, { speed: 120, grav: -30 });
    this.audio.sfx('vanish');
    if (e.def.boss) this.after(0.35, () => sc.smoke(e.x, e.y, 2, 0xd8d0f0));
    this.witness(e);
    this.chainKill();
  }

  // there is no body to find, but seeing someone vanish is alarm enough
  witness(victim) {
    for (const other of this.enemies) {
      if (other === victim || !other.alive || !other.calm || other.def.beast || other.ally > 0) continue;
      if (!other.sees(victim.x, victim.y, other.viewRange() * 0.75, other.def.fov) || this.scene.lightAt(victim.x, victim.y) <= 0.16) continue;
      other.detect = Math.max(other.detect, 0.55);
      other.lastSeen = { x: victim.x, y: victim.y };
      this.scene.number(other.x, other.y, 'vanished?!', 0xffd070);
      this.wary = true;
      other.shout(false);
    }
  }

  // kills in quick succession feed the shadow
  chainKill() {
    const now = this.stats.time;
    this.chain = now - (this.chainAt ?? -99) < 4 ? this.chain + 1 : 1;
    this.chainAt = now;
    this.audio.sfx('streak', this.chain);
    goal(this, 'streak', this.chain);
    if (this.chain < 2) return;
    const p = this.player;
    const call = ['DOUBLE KILL', 'TRIPLE KILL', 'RAMPAGE', 'UNSTOPPABLE', 'SHADOW LEGEND'][Math.min(this.chain, 6) - 2];
    this.scene.number(p.x, p.y - 56, `${call}${this.chain > 6 ? ` ×${this.chain}` : ''}`, this.chain > 3 ? 0xff7a50 : 0x9fe8ff, true);
    this.scene.punch(0.05 + Math.min(this.chain, 6) * 0.02);
    this.scene.shake(1.5 + Math.min(this.chain, 6));
    this.restoreEnergy(4 * Math.min(this.chain, 5));
  }

  kill(e, o = {}) {
    e.alive = false;
    e.hp = 0;
    e.dead = 0;
    e.action = null;
    e.state = 'dead';
    e.charging = null;
    if (this.controlled === e) this.releasePossession();
    const sc = this.scene;
    // the fallen vanish in a cloud; nothing is left behind
    e.dissolve = true;
    if (e.decoy || e.summoned || o.source === 'expire') {
      sc.smoke(e.x, e.y, 0.8);
      sc.burst(e.x, e.y, 0xa080ff, 20);
      if (e.decoy) this.hazard(e.x, e.y, 46, 0.6, 10, 0xe0d8ff);
      return;
    }
    this.vanish(e, o);
    this.stats.kills++;
    this.save.stats.kills++;
    this.orbs.push({ x: e.x, y: e.y, t: 0 });
    if (this.player.weaponId === 'scythe' && this.rng.chance(0.45)) this.addWisp();
    impact(this, e, o);
    // strikes from stealth fill the Chain Slash and count toward goals
    if (o.source === 'dash' || o.source === 'assassinate') {
      this.chainSlash.charge(this.run.mode === 'rush' ? 0.25 : 0.2);
      goal(this, 'stealth');
      const at = o.from ?? this.player;
      const tile = this.nav.tile(at.x, at.y);
      if (tile === T.GRASS || tile === T.BUSH) goal(this, 'grass');
    }
    this.mission.killed?.(e);
    this.bus.emit('kill', { x: e.x, y: e.y, frozen: e.frozen > 0, target: e });
    if (e.def.boss) {
      this.save.stats.bosses++;
      goal(this, 'boss');
      buzz(this, [80, 60, 80, 60, 200]);
      this.slowmo(0.2, 1.5);
      sc.flash(0xffffff, 0.45);
      sc.shake(13);
      for (let i = 0; i < 4; i++) this.after(i * 0.18, () => { sc.burst(e.x, e.y, e.def.weapon.color, 40, { speed: 220 }); sc.ring(e.x, e.y, 120 + i * 50, e.def.weapon.color, 0.6, 8); });
      this.banner(e.def.name, 'has fallen');
      this.hazards.length = 0;
      for (const o2 of this.enemies) if (o2.alive && o2.summoned) this.kill(o2, { source: 'expire' });
    } else if (e.target) {
      this.slowmo(0.3, 0.7);
      sc.punch(0.24);
    }
  }

  daggerStrike(e, d) {
    const stealth = e.state !== 'combat' && e.state !== 'alert' && e.kind !== 'anchor';
    if (e.ward === 'dagger' && this.rng.chance(0.6)) {
      this.scene.number(e.x, e.y, 'deflected', 0x80e0ff);
      this.audio.sfx('clang');
      d.back = true;
      return;
    }
    const dmg = d.dmg * this.damageMul() * (stealth ? 2.4 : 1);
    this.damageEnemy(e, dmg, { from: { x: e.x - d.vx * 0.05, y: e.y - d.vy * 0.05 }, source: 'dagger', crit: stealth, knock: 60 });
  }

  resolveAssassination(e, execute) {
    if (!e?.alive) return;
    const p = this.player;
    const sc = this.scene;
    let dmg = e.hp + 1;
    if (e.def.boss) dmg = e.maxHp * (execute ? 0.14 : 0.2) * (this.flags.mastery ? 1.2 : 1);
    else if (e.def.elite || (e.target && e.maxHp > 140)) dmg = e.maxHp * 0.75;
    this.stats.assassinations++;
    this.save.stats.assassinations++;
    // a clean kill hands back a Shadow Step, so strikes can be strung together
    p.stepUsed = Math.max(0, p.stepUsed - 1);
    this.audio.sfx('crit');
    this.slowmo(0.28, 0.42);
    this.hitstop(0.09);
    sc.shake(5);
    sc.punch(0.18);
    sc.burst(e.x, e.y, p.weapon.color, 30, { speed: 190 });
    sc.ring(e.x, e.y, 55, p.weapon.color, 0.45, 5);
    sc.bolt({ x: p.x, y: p.y }, { x: e.x, y: e.y }, p.weapon.color);
    sc.number(e.x, e.y, execute ? 'EXECUTION' : 'ASSASSINATION', 0xd9a8ff, true);
    e.invuln = 0;
    const quiet = e.state !== 'combat';
    e.flash = 1;
    e.hp -= dmg;
    if (e.hp <= 0) this.kill(e, { source: 'assassinate' });
    else {
      e.lastSeen = { x: p.x, y: p.y };
      e.setState('combat');
      e.stun(0.6);
    }
    if (!quiet) this.noise(p.x, p.y, 130, 'combat');
    this.bus.emit('assassinate', { x: e.x, y: e.y, target: e });
  }

  // ---------- area effects ----------
  explode(x, y, r, dmg, color) {
    this.scene.ring(x, y, r, color, 0.4, 7);
    this.scene.burst(x, y, color, 26, { speed: 200 });
    this.scene.glow(x, y, r, color, 0.8);
    this.scene.shake(4);
    this.audio.sfx('slam');
    this.noise(x, y, 200, 'combat');
    for (const e of this.targets()) {
      if (Math.hypot(e.x - x, e.y - y) < r + e.radius) this.damageEnemy(e, dmg * this.damageMul(), { from: { x, y }, source: 'blast', knock: 160 });
    }
  }

  shockwave(x, y, r, dmg, pull) {
    if (pull || (this.flags.mastery && this.player.weaponId === 'hammer')) {
      for (const e of this.targets()) {
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < r * 1.7 && d > 20 && !e.def.boss) this.nav.move(e, ((x - e.x) / d) * Math.min(d - 18, 70), ((y - e.y) / d) * Math.min(d - 18, 70), false);
      }
      this.scene.ring(x, y, r * 0.5, 0xc080ff, 0.5, 10);
    }
    this.explode(x, y, r, dmg, this.player.weapon.color);
    this.scene.burst(x, y, 0x9a8870, 24, { z: 4, up: 160, grav: 320, speed: 150, size: 3.5 });
    this.scene.shake(9);
    this.hitstop(0.07);
  }

  lightning(src, dmg, jumps) {
    const sc = this.scene;
    const seen = new Set(src.target ? [src.target] : []);
    let from = src;
    let n = 0;
    for (let i = 0; i < jumps; i++) {
      let best = null;
      let bd = 170;
      for (const e of this.targets()) {
        const d = Math.hypot(e.x - from.x, e.y - from.y);
        if (!seen.has(e) && d < bd && this.nav.los(from.x, from.y, e.x, e.y)) { best = e; bd = d; }
      }
      if (!best && i === 0 && src.target?.alive) best = src.target;
      if (!best) break;
      seen.add(best);
      sc.bolt(from === best ? { x: best.x, y: best.y - 90 } : from, best, 0x60c0ff);
      this.damageEnemy(best, dmg, { source: 'lightning', from });
      from = { x: best.x, y: best.y };
      n++;
    }
    if (n) {
      this.audio.sfx('zap');
      this.bus.emit('lightning', { n });
    }
  }

  freeze(e, t) {
    if (!e.alive || e.kind) return;
    e.frozen = Math.max(e.frozen, e.def.boss ? t * 0.35 : t);
    e.action = null;
    this.audio.sfx('freeze');
    this.scene.burst(e.x, e.y, 0xcff4ff, 12);
    this.bus.emit('freeze', { target: e });
  }

  frostWave(x, y) {
    this.scene.ring(x, y, 100, 0x9fe8ff, 0.45, 8);
    for (const e of this.targets()) {
      if (Math.hypot(e.x - x, e.y - y) > 100) continue;
      this.freeze(e, 1.6);
      this.damageEnemy(e, 8 * this.damageMul(), { source: 'blast', from: { x, y } });
    }
  }

  deathEcho(x, y) {
    for (let i = 1; i <= 2; i++) this.after(0.4 * i, () => this.explode(x, y, 62 + i * 18, 20, 0xd0b0ff));
  }

  gravityWell(x, y) {
    this.wells.push({ x, y, t: 1.3, tick: 0 });
    this.audio.sfx('magic');
  }

  addVeil(x, y, r, dur) {
    this.veils.push({ zone: this.scene.addDarkZone(x, y, r), t: dur });
  }

  addWisp() {
    if (this.wisps.length >= 4) return;
    this.wisps.push({ x: this.player.x, y: this.player.y, t: 12, cool: 0.6, a: this.rng() * TAU });
  }

  possess(e, dur) {
    this.controlled = e;
    this.possessTimer = dur;
    e.action = null;
    e.state = 'patrol';
    e.detect = 0;
    this.scene.bolt(this.player, e, 0xc090ff);
    this.scene.burst(e.x, e.y, 0xc090ff, 20);
    this.toast('Possessed — move and attack as ' + e.def.name);
  }

  releasePossession() {
    const e = this.controlled;
    this.controlled = null;
    if (!e) return;
    if (e.alive) {
      e.stun(2.5);
      e.state = 'search';
      e.searches = 1;
      e.lastSeen = { x: e.x, y: e.y };
      this.scene.burst(e.x, e.y, 0xc090ff, 16);
    }
  }

  // ---------- projectiles ----------
  fireArrow(kind, owner = this.player) {
    const w = this.player.weapon;
    const charged = kind === 2;
    const fan = this.flags.mastery && this.player.weaponId === 'bow' && owner === this.player ? [-0.16, 0, 0.16] : [0];
    for (const off of fan) {
      const a = owner.facing + off;
      this.projectiles.push({
        x: owner.x + Math.cos(a) * 16, y: owner.y + Math.sin(a) * 16, vx: Math.cos(a) * (charged ? 760 : 620), vy: Math.sin(a) * (charged ? 760 : 620),
        t: 0, life: 0.75, friendly: true, charged, pierce: charged ? 4 : 1, hit: new Set(), dmg: (charged ? w.heavy.dmg : w.moves[0].dmg) * (owner === this.player ? 1 : 0.5), color: w.color,
      });
    }
    this.audio.sfx('bow');
  }

  enemyArrow(e, a, dmg) {
    this.projectiles.push({ x: e.x, y: e.y, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340, t: 0, life: 1.4, friendly: false, dmg: dmg * this.mods.enemyDmg, color: 0x50ffe0, owner: e, hit: new Set(), pierce: 1 });
    this.audio.sfx('bow');
  }

  // a possessed or raised archer shoots for you
  turnedArrow(e, a, dmg) {
    this.projectiles.push({ x: e.x + Math.cos(a) * 16, y: e.y + Math.sin(a) * 16, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, t: 0, life: 0.9, friendly: true, pierce: 1, hit: new Set([e]), dmg, color: 0xc090ff });
    this.audio.sfx('bow');
  }

  hazard(x, y, r, delay, dmg, color, owner, inner = 0) {
    this.hazards.push({ x, y, r, inner, delay, t: 0, dmg, color, owner });
  }

  updateProjectiles(dt, worldDt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const a = this.projectiles[i];
      const d = a.friendly ? dt : worldDt;
      a.t += d;
      if (a.homing) {
        if (!a.homing.alive) a.homing = null;
        else {
          const h = Math.atan2(a.homing.y - a.y, a.homing.x - a.x);
          a.vx = Math.cos(h) * 420;
          a.vy = Math.sin(h) * 420;
        }
      }
      let done = a.t > a.life;
      for (let s = 0; s < 3 && !done; s++) {
        a.x += (a.vx * d) / 3;
        a.y += (a.vy * d) / 3;
        const tile = this.nav.tile(a.x, a.y);
        if (tile === 0 || tile === 3 || tile === 5) done = true;
        else if (a.friendly) {
          for (const e of this.hittables()) {
            if (a.hit.has(e) || Math.hypot(e.x - a.x, e.y - a.y) > e.radius + 7) continue;
            a.hit.add(e);
            const stealth = e.state !== 'combat' && e.state !== 'alert' && !e.kind;
            this.damageEnemy(e, a.dmg * this.damageMul() * (stealth ? 2.2 : 1), { from: { x: a.x - a.vx * 0.05, y: a.y - a.vy * 0.05 }, source: a.soul ? 'blast' : 'dagger', crit: stealth || a.charged, heavy: a.charged, knock: a.charged ? 220 : 60 });
            if (--a.pierce <= 0) { done = true; break; }
          }
        } else {
          const targets = [this.player, ...this.allies.filter((c) => c.lure)];
          for (const t of targets) {
            if (Math.hypot(t.x - a.x, t.y - a.y) > t.radius + 6) continue;
            if (t === this.player) { if (t.hurt(a.dmg, a.owner)) done = true; }
            else { t.hp -= a.dmg; done = true; }
          }
        }
      }
      if (done) {
        this.scene.burst(a.x, a.y, a.color, a.charged ? 24 : 6);
        if (a.charged) this.explode(a.x, a.y, 55, 14, a.color);
        else if (a.friendly && !a.soul) this.noise(a.x, a.y, 70, 'impact');
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateWorld(dt, worldDt) {
    for (let i = this.tasks.length - 1; i >= 0; i--) {
      const t = this.tasks[i];
      t.t -= dt;
      if (t.t <= 0) {
        this.tasks.splice(i, 1);
        t.fn();
      }
    }
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.t += worldDt;
      if (h.t < h.delay) continue;
      const p = this.player;
      const d = Math.hypot(p.x - h.x, p.y - h.y);
      if (d < h.r && d >= h.inner) p.hurt(h.dmg, h);
      this.scene.ring(h.x, h.y, h.r, h.color, 0.35, 6);
      this.scene.burst(h.x, h.y, h.color, 16, { z: 8 });
      this.scene.shake(2.5);
      this.hazards.splice(i, 1);
    }
    for (let i = this.veils.length - 1; i >= 0; i--) {
      const v = this.veils[i];
      v.t -= dt;
      v.zone.sprite.alpha = Math.min(1, v.t);
      if (v.t <= 0) {
        this.scene.removeDarkZone(v.zone);
        this.veils.splice(i, 1);
      }
    }
    for (let i = this.wells.length - 1; i >= 0; i--) {
      const w = this.wells[i];
      w.t -= dt;
      w.tick -= dt;
      for (const e of this.targets()) {
        const d = Math.hypot(e.x - w.x, e.y - w.y);
        if (d < 120 && d > 6 && !e.def.boss) this.nav.move(e, ((w.x - e.x) / d) * 110 * dt, ((w.y - e.y) / d) * 110 * dt, false);
        if (w.tick <= 0 && d < 60) this.damageEnemy(e, 7 * this.damageMul(), { source: 'blast', from: w });
      }
      if (w.tick <= 0) w.tick = 0.35;
      if (w.t <= 0) this.wells.splice(i, 1);
    }
    const p = this.player;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.t += dt;
      if (o.t < 0.35) continue;
      const d = Math.hypot(p.x - o.x, p.y - o.y);
      const v = Math.min(d, (200 + o.t * 300) * dt);
      o.x += ((p.x - o.x) / (d || 1)) * v;
      o.y += ((p.y - o.y) / (d || 1)) * v;
      if (d < 14) {
        this.orbs.splice(i, 1);
        this.restoreEnergy(p.stats.killEnergy);
        this.audio.sfx('return');
        this.abilities.souls++;
        if (this.flags.soulstorm && this.abilities.souls % 5 === 0) this.soulStorm();
      }
    }
    for (let i = this.wisps.length - 1; i >= 0; i--) {
      const w = this.wisps[i];
      w.t -= dt;
      w.cool -= dt;
      w.a += dt * 1.6;
      w.x += (p.x + Math.cos(w.a) * 56 - w.x) * Math.min(1, dt * 6);
      w.y += (p.y + Math.sin(w.a) * 56 - w.y) * Math.min(1, dt * 6);
      if (w.cool <= 0 && !p.crouch) {
        const foe = this.targets().find((e) => e.state === 'combat' && Math.hypot(e.x - w.x, e.y - w.y) < 220 && this.nav.los(w.x, w.y, e.x, e.y));
        if (foe) {
          w.cool = 1.3;
          this.projectiles.push({ x: w.x, y: w.y, vx: 0, vy: 0, t: 0, life: 1, friendly: true, soul: true, homing: foe, pierce: 1, hit: new Set(), dmg: 10, color: 0x6dff9c });
        }
      }
      if (w.t <= 0) this.wisps.splice(i, 1);
    }
  }

  soulStorm() {
    const list = this.targets().filter((e) => Math.hypot(e.x - this.player.x, e.y - this.player.y) < 360);
    for (let i = 0; i < 8 && list.length; i++) {
      const a = (i / 8) * TAU;
      this.projectiles.push({ x: this.player.x + Math.cos(a) * 24, y: this.player.y + Math.sin(a) * 24, vx: 0, vy: 0, t: 0, life: 1.6, friendly: true, soul: true, homing: list[i % list.length], pierce: 1, hit: new Set(), dmg: 18, color: 0x80ffd0 });
    }
    this.audio.sfx('magic');
  }

  computeContext() {
    const p = this.player;
    if (this.controlled || p.dead >= 0 || (p.action && p.action.type !== 'charge')) return null;
    let best = null;
    let bd = 66;
    for (const e of this.enemies) {
      if (!e.alive || e.ally > 0 || e.invuln > 0) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d >= bd || !this.nav.los(p.x, p.y, e.x, e.y)) continue;
      const behind = Math.abs(angDiff(e.facing, Math.atan2(p.y - e.y, p.x - e.x))) > 1.7;
      const helpless = e.stunned > 0.4 || e.frozen > 0.3;
      const stealth = e.state !== 'combat' && (behind || e.seeing !== p);
      const execute = !e.def.boss && e.hp < e.maxHp * 0.24;
      if (stealth) best = { kind: 'assassinate', label: 'Assassinate', target: e };
      else if (helpless || execute) best = { kind: 'assassinate', label: 'Execute', target: e, execute: true };
      else continue;
      bd = d;
    }
    if (best) return best;
    const item = this.mission.interaction();
    if (item) return { kind: 'take', label: item.kind === 'spirit' ? 'Free' : 'Take', item };
    const chest = this.level.chests.find((c) => !c.opened && Math.hypot(c.x - p.x, c.y - p.y) < 44);
    if (chest) return { kind: 'chest', label: 'Open', chest };
    const torch = this.level.torches.find((t) => t.lit && Math.hypot(t.x - p.x, t.y - p.y) < 44);
    if (torch) return { kind: 'snuff', label: 'Snuff', torch };
    return null;
  }

  interact() {
    const c = this.context;
    const p = this.player;
    if (!c) return;
    if (c.kind === 'assassinate') p.assassinate(c.target, c.execute);
    else if (c.kind === 'take') this.mission.take(c.item);
    else if (c.kind === 'snuff') {
      c.torch.lit = false;
      this.scene.bakeLight();
      this.scene.burst(c.torch.x, c.torch.y, 0x808090, 14, { z: 34, grav: -60 });
      this.audio.sfx('dodge');
      // a guard who sees the light die comes to look
      for (const e of this.enemies) {
        if (e.alive && e.state !== 'combat' && Math.hypot(e.x - c.torch.x, e.y - c.torch.y) < 190 && this.nav.los(e.x, e.y, c.torch.x, c.torch.y)) {
          e.lastSeen = { x: c.torch.x, y: c.torch.y + 20 };
          e.detect = Math.max(e.detect, 0.3);
          e.setState('investigate');
          break;
        }
      }
    } else if (c.kind === 'chest') {
      c.chest.opened = true;
      const gain = this.rng.int(12, 28);
      this.save.essence += gain;
      this.run.essence += gain;
      this.heal(30);
      this.audio.sfx('pickup');
      this.scene.burst(c.chest.x, c.chest.y, 0xffd060, 30);
      this.scene.number(c.chest.x, c.chest.y, `+${gain} essence`, 0xffd060, true);
    }
  }

  // ---------- frame ----------
  update(realDt) {
    this.scene.begin();
    let dt = 0;
    if (this.state === 'play') {
      if (this.input.take('pause')) return this.pause();
      if (this.input.take('debug')) this.debug = !this.debug;
      if (!this.siege && this.input.take('chainslash')) this.chainSlash.start();
      if (this.chainSlash.aim) this.chainSlash.hold(realDt);
      else if (this.stop > 0) this.stop -= realDt;
      else {
        dt = realDt;
        if (this.slow.t > 0) {
          this.slow.t -= realDt;
          dt *= this.slow.scale;
        }
        const n = Math.max(1, Math.ceil(dt / (1 / 60) - 0.01));
        for (let i = 0; i < n && this.state === 'play'; i++) this.step(dt / n);
      }
    }
    if (this.state === 'play' || this.state === 'paused') this.draw(this.state === 'play' ? dt : 0, realDt);
    else this.scene.update(0, realDt);
  }

  step(dt) {
    if (this.siege) {
      this.stats.time += dt;
      this.save.stats.playTime += dt;
      return this.siege.step(dt);
    }
    this.bus.frame();
    this.stats.time += dt;
    this.save.stats.playTime += dt;
    if (this.worldSlow > 0) {
      this.worldSlow -= dt;
      if (this.worldSlow <= 0) this.timeScale = 1;
    }
    const worldDt = dt * this.timeScale;
    const p = this.player;
    if (this.flags.eternal && p.lightV < 0.35) p.energy = Math.min(p.stats.maxEnergy, p.energy + p.stats.energyRegen * dt);

    this.context = this.computeContext();
    if (this.input.take('interact')) this.interact();
    if (!this.chainSlash.run) p.update(dt);
    this.chainSlash.update(dt);
    if (this.state !== 'play') return;
    // the drums answer the streak
    this.audio.streak = this.stats.time - this.chainAt < 4 ? this.chain : 0;
    this.abilities.update(dt);
    for (const e of this.enemies) e.update(worldDt);
    this.separate();
    this.updateProjectiles(dt, worldDt);
    this.updateWorld(dt, worldDt);
    if (this.controlled) {
      this.possessTimer -= dt;
      if (this.possessTimer <= 0) this.releasePossession();
    }
    if (!this.over) this.mission.update(dt);
    if (this.state !== 'play') return;

    // level hazards
    for (const h of this.level.hazards) {
      h.cool = Math.max(0, (h.cool ?? 0) - dt);
      if (h.used || h.cool > 0) continue;
      const near = (o) => Math.hypot(o.x - h.x, o.y - h.y) < 20;
      if (h.kind === 'urn') {
        const hit = (p.action?.type === 'attack' && Math.hypot(p.x - h.x, p.y - h.y) < 60) || (p.action?.type === 'dodge' && near(p)) || this.abilities.daggers.some(near);
        if (hit) {
          h.used = true;
          this.audio.sfx('crunch');
          this.scene.burst(h.x, h.y, 0xc0a080, 24, { z: 8 });
          this.noise(h.x, h.y, 260, 'break');
          this.scene.ring(h.x, h.y, 150, 0xc0a080, 0.5, 2);
        }
      } else {
        const victim = near(p) && p.action?.type !== 'dodge' ? p : this.enemies.find((e) => e.alive && near(e));
        if (victim) {
          h.cool = 1.6;
          this.audio.sfx('clang');
          this.scene.burst(h.x, h.y, 0xc0c8d8, 10, { z: 6 });
          if (victim === p) p.hurt(12);
          else this.damageEnemy(victim, 26, { from: h, source: 'blast' });
        }
      }
    }

    // bodies and decoys that dissolve are removed
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive && e.dissolve && e.dead >= 1) {
        e.destroy();
        this.enemies.splice(i, 1);
      }
    }

    this.inCombat = this.enemies.some((e) => e.alive && e.state === 'combat' && e.ally <= 0);
    let heat = 0;
    for (const e of this.enemies) {
      if (!e.alive || e.ally > 0) continue;
      heat = Math.max(heat, e.state === 'combat' ? 1 : e.state === 'search' || e.state === 'alert' ? 0.5 : e.detect * 0.55);
    }
    this.audio.target = heat;
    if (this.deathTimer > 0) {
      this.deathTimer -= dt / (this.slow.t > 0 ? this.slow.scale : 1);
      if (this.deathTimer <= 0) this.endRun(false);
    }
  }

  separate() {
    const list = this.targets();
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (dx > 24 || dx < -24 || dy > 24 || dy < -24) continue;
        const d = Math.hypot(dx, dy) || 1;
        const push = (a.radius + b.radius - d) / 2;
        if (push <= 0) continue;
        this.nav.move(a, (-dx / d) * push, (-dy / d) * push, false);
        this.nav.move(b, (dx / d) * push, (dy / d) * push, false);
      }
    }
  }

  pause() {
    if (this.state !== 'play') return;
    this.state = 'paused';
    this.audio.target = 0;
    this.ui.showPause();
  }

  resume() {
    this.input.flush();
    this.state = 'play';
  }

  draw(dt, realDt) {
    const sc = this.scene;
    const p = this.player;
    if (!p) return;
    if (this.siege) {
      sc.follow(realDt, p.x, p.y, p.vx * 0.14, p.vy * 0.1);
      this.siege.drawAll(dt);
      sc.update(dt, realDt, p);
      return this.ui.siegeHud(this.siege, p);
    }
    const focus = this.controlled ?? p;
    const boss = this.mission.boss?.alive && this.mission.boss.state === 'combat' ? this.mission.boss : null;
    let ax = Math.cos(focus.facing) * 26 + (focus.vx || 0) * 0.14;
    let ay = Math.sin(focus.facing) * 16 + (focus.vy || 0) * 0.1;
    if (boss) {
      ax = clamp((boss.x - p.x) * 0.35, -150, 150);
      ay = clamp((boss.y - p.y) * 0.25, -90, 90);
    }
    const aim = this.abilities.stepAim?.target;
    if (aim) {
      ax = (aim.x - p.x) * 0.3;
      ay = (aim.y - p.y) * 0.22;
    }
    sc.follow(realDt, focus.x, focus.y, ax, ay);
    p.draw(dt);
    for (const e of this.enemies) e.draw(dt * this.timeScale, sc.cam.x, sc.cam.y);
    this.abilities.drawAllies(dt);
    this.abilities.draw();
    this.chainSlash.draw();
    this.mission.draw();
    this.drawWorld();
    sc.update(dt, realDt, focus);
    if (this.debug) this.drawDebug();
    this.ui.hud(this);
  }

  drawWorld() {
    const sc = this.scene;
    for (const h of this.hazards) {
      const k = h.t / h.delay;
      const y = h.y * SQUASH;
      sc.decals.ellipse(h.x, y, h.r, h.r * SQUASH).stroke({ width: 2, color: h.color, alpha: 0.85 });
      if (h.inner) sc.decals.ellipse(h.x, y, h.inner, h.inner * SQUASH).stroke({ width: 1, color: h.color, alpha: 0.5 });
      sc.decals.ellipse(h.x, y, h.r * k, h.r * k * SQUASH).fill({ color: h.color, alpha: h.inner ? 0.08 : 0.25 });
    }
    for (const a of this.projectiles) {
      const y = a.y * SQUASH - 26;
      const l = Math.hypot(a.vx, a.vy) || 1;
      sc.fx.moveTo(a.x - (a.vx / l) * 20, y - (a.vy / l) * 20 * SQUASH).lineTo(a.x, y).stroke({ width: a.charged ? 5 : 3, color: a.color, alpha: 0.9 });
      sc.fx.circle(a.x, y, a.charged ? 4 : 2.6).fill(0xffffff);
      sc.glow(a.x, a.y, a.charged ? 28 : 16, a.color, 0.7, 26);
    }
    for (const o of [...this.orbs, ...this.wisps]) {
      const c = o.cool !== undefined ? 0x6dff9c : 0x9ff0ff;
      sc.fx.circle(o.x, o.y * SQUASH - 28, 3).fill(0xffffff);
      sc.glow(o.x, o.y, 14, c, 0.8, 28);
    }
    for (const w of this.wells) {
      for (let i = 0; i < 3; i++) {
        const r = ((w.t * 1.4 + i / 3) % 1) * 90;
        sc.fx.ellipse(w.x, w.y * SQUASH, r, r * SQUASH).stroke({ width: 2, color: 0xa060ff, alpha: 0.7 });
      }
      sc.glow(w.x, w.y, 40, 0x7030d0, 0.8);
    }
    for (const c of this.level.chests) {
      const y = c.y * SQUASH;
      const tex = sc.chests[c.opened ? 1 : 0];
      const cw = 36, ch = (cw * tex.height) / tex.width;
      sc.over.ellipse(c.x + 5, y + 1, 19, 6).fill({ color: 0x000000, alpha: 0.32 });
      sc.over.texture(tex, 0xffffff, c.x - cw / 2, y + 3 - ch, cw, ch);
      if (!c.opened) sc.glow(c.x, c.y, 26, 0xffc050, 0.3, 12);
    }
    for (const h of this.level.hazards) {
      if (h.used) continue;
      const y = h.y * SQUASH;
      if (h.kind === 'urn') {
        const o = sc.over, x = h.x;
        o.ellipse(x + 5, y + 1, 12, 4.5).fill({ color: 0x000000, alpha: 0.32 });
        for (const side of [-1, 1]) o.moveTo(x + side * 4, y - 22).quadraticCurveTo(x + side * 13, y - 22, x + side * 8, y - 13).stroke({ width: 2.4, color: 0x8a4426 });
        o.moveTo(x - 4, y - 24).quadraticCurveTo(x - 3, y - 19, x - 9, y - 14).quadraticCurveTo(x - 12, y - 5, x - 4, y + 1)
          .lineTo(x + 4, y + 1).quadraticCurveTo(x + 12, y - 5, x + 9, y - 14).quadraticCurveTo(x + 3, y - 19, x + 4, y - 24).closePath().fill(0xb4633a).stroke({ width: 1.2, color: 0x3a1a0c });
        o.ellipse(x - 4, y - 10, 2.4, 6).fill({ color: 0xf0b084, alpha: 0.55 });
        o.moveTo(x - 9, y - 9).quadraticCurveTo(x, y - 6, x + 9, y - 9).stroke({ width: 2, color: 0x2a5a78 });
        o.ellipse(x, y - 24, 5, 2.2).fill(0x2a120a).stroke({ width: 1.4, color: 0xc87848 });
      } else {
        sc.decals.roundRect(h.x - 19, y - 14, 38, 28, 3).fill(0x8a6c46).stroke({ width: 1.2, color: 0x4a3218 });
        sc.decals.rect(h.x - 16, y - 11, 32, 22).fill({ color: 0x1a1008, alpha: 0.8 });
        const up = h.cool > 1 ? 12 : 4;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j += 2) sc.decals.poly([h.x + i * 10 - 3, y + j * 5, h.x + i * 10, y + j * 5 - up, h.x + i * 10 + 3, y + j * 5]).fill(0xc9b48a).stroke({ width: 0.8, color: 0x4a3a22 });
      }
    }
  }

  drawDebug() {
    const sc = this.scene;
    const o = sc.over;
    const p = this.player;
    const box = (e, c) => o.rect(e.x - e.radius, (e.y - e.radius) * SQUASH, e.radius * 2, e.radius * 2 * SQUASH).stroke({ width: 1, color: c });
    box(p, 0x00ff00);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      box(e, 0xff0000);
      if (e.path) {
        o.moveTo(e.x, e.y * SQUASH);
        for (const n of e.path) o.lineTo(n.x, n.y * SQUASH);
        o.stroke({ width: 1, color: 0x00ffff });
      }
      if (e.lastSeen) o.circle(e.lastSeen.x, e.lastSeen.y * SQUASH, 4).stroke({ width: 1, color: 0xff00ff });
    }
    // weapon sockets and the live hit sector
    for (const s of [p.rig.sockets.r, p.rig.sockets.l]) o.circle(p.x + s.x, p.y * SQUASH + s.y, 2.5).fill(0x00ff00);
    for (const s of [p.rig.sockets.tipR, p.rig.sockets.tipL]) o.circle(p.x + s.x, p.y * SQUASH + s.y, 2.5).fill(0xffff00);
    const act = p.action;
    if (act?.type === 'attack' && act.t >= act.move.hit[0] && act.t <= act.move.hit[1]) {
      o.ellipse(p.x, p.y * SQUASH, p.weapon.reach, p.weapon.reach * SQUASH).stroke({ width: 1, color: 0xffff00 });
      const a = p.rig.blade.r;
      o.moveTo(p.x, p.y * SQUASH).lineTo(p.x + Math.cos(a) * p.weapon.reach, (p.y + Math.sin(a) * p.weapon.reach) * SQUASH).stroke({ width: 1, color: 0xffff00 });
    }
    const near = this.targets().filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 400).slice(0, 6);
    this.ui.debug([
      `seed ${this.level.seed}  theme ${this.level.theme}  gen attempts ${this.level.attempts}`,
      `light ${p.lightV.toFixed(2)}  visibility ${p.vis.toFixed(2)}  anim ${act?.type ?? (Math.hypot(p.vx, p.vy) > 8 ? 'move' : 'idle')} ${act ? act.t.toFixed(2) : ''}`,
      `events [${this.bus.log.join(', ')}] dropped ${this.bus.dropped}`,
      ...near.map((e) => `${e.type} ${e.trait} ${e.state} det ${e.detect.toFixed(2)} hp ${Math.ceil(e.hp)}`),
    ]);
  }
}
