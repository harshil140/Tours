// Mission types, modifiers, level population and objective logic.
import { TILE, nearestFloor, randomFloor, reachable } from './gen.js';
import { SQUASH } from './rig.js';
import { TAU } from './core.js';

export const MISSIONS = {
  commander: { name: 'The Corrupted Commander', text: 'Eliminate the corrupted commander' },
  sorcerer: { name: 'The Dark Sorcerer', text: 'Defeat the dark sorcerer' },
  relic: { name: 'The Cursed Relic', text: 'Retrieve the cursed relic' },
  spirit: { name: 'The Imprisoned Spirit', text: 'Free the imprisoned spirit' },
  anchors: { name: 'The Anchors', text: 'Destroy the magical anchors' },
  ghost: { name: 'No Witnesses', text: 'Steal the black seal without being detected' },
  rival: { name: 'The Rival Reaper', text: 'Hunt the rival supernatural assassin' },
  collapse: { name: 'The Falling Temple', text: 'Take the heart-stone, then escape' },
  targets: { name: 'The Triumvirate', text: 'Slay the three marked lieutenants' },
  ambush: { name: 'The Ambush', text: 'Hold the circle and survive the ambush' },
  boss: { name: 'Reckoning', text: 'Destroy the guardian' },
  rush: { name: 'Reaper’s Rush', text: 'Kill fast. Stay unseen.' },
};

export const MODIFIERS = {
  none: { name: '', desc: '' },
  bloodmoon: { name: 'Blood Moon', desc: 'Enemies hit 30% harder. +50% essence.', enemyDmg: 1.3, essence: 1.5 },
  fog: { name: 'Grave Fog', desc: 'Enemy sight reduced by 25%.', vision: 0.75 },
  garrison: { name: 'Full Garrison', desc: 'More sentries. +40% essence.', extra: 6, essence: 1.4 },
  frail: { name: 'Frail Flesh', desc: '30% less health. +60% essence.', hp: 0.7, essence: 1.6 },
  blackout: { name: 'Guttering Torches', desc: 'Most torches are cold.', blackout: true },
  vigilant: { name: 'Vigilant', desc: 'Enemies detect 35% faster. +40% essence.', detect: 1.35, essence: 1.4 },
  glass: { name: 'Glass Blades', desc: 'Everyone deals 50% more damage.', enemyDmg: 1.5, dmg: 1.5, essence: 1.3 },
};

export const BOSSES = ['king', 'executioner', 'mirror'];

const POOL = [
  ['guard', 6, 0], ['beast', 2, 0], ['archer', 2.5, 0], ['shield', 2, 1], ['knight', 2, 1], ['hunter', 2, 1],
  ['mage', 2, 1], ['sentinel', 1.4, 2], ['assassin', 1.2, 2], ['summoner', 1, 3],
];

export function pickType(rng, depth) {
  const list = POOL.filter((p) => p[2] <= depth);
  let roll = rng() * list.reduce((a, p) => a + p[1], 0);
  for (const [t, w] of list) if ((roll -= w) <= 0) return t;
  return 'guard';
}

// Wild Hunt: each level is held by one of these, [type, weight]
export const WARBANDS = [
  { name: 'Mixed Garrison', from: 0 },
  { name: 'Hound Pack', from: 0, troops: [['beast', 5], ['guard', 2]] },
  { name: 'Bowmen’s Roost', from: 0, troops: [['archer', 4], ['guard', 3]] },
  { name: 'Iron Legion', from: 1, troops: [['knight', 3], ['shield', 3], ['guard', 3]] },
  { name: 'Night Stalkers', from: 2, troops: [['hunter', 4], ['beast', 2], ['assassin', 1]] },
  { name: 'Grave Coven', from: 3, troops: [['mage', 3], ['guard', 3], ['sentinel', 1], ['summoner', 0.6]] },
];

function pickFrom(rng, troops) {
  let roll = rng() * troops.reduce((a, t) => a + t[1], 0);
  for (const [type, w] of troops) if ((roll -= w) <= 0) return type;
  return troops[0][0];
}

export class Mission {
  constructor(game, type, modifier) {
    this.game = game;
    this.type = type;
    this.def = MISSIONS[type];
    this.modifier = modifier;
    this.done = false;
    this.items = [];
    this.text = this.def.text;
    this.detections = 0;
    this.timer = 0;
    this.wave = 0;
    this.portalHold = 0;
  }

  populate() {
    const g = this.game;
    const { level, rng, depth } = g;
    const mod = MODIFIERS[this.modifier];
    const wild = g.run.mode === 'wild';
    const rooms = level.rooms.filter((_, i) => i !== level.startRoom);
    // in Wild Hunt the objective can be in any room, not just the farthest
    if (wild) rng.shuffle(rooms);
    const far = wild ? rooms[0] : level.rooms[level.farRoom];

    if (this.type === 'boss') {
      // bosses keep a small honour guard so there is room to plan an approach
      const boss = g.spawnEnemy(BOSSES[g.bossIndex % BOSSES.length], far.spot.x, far.spot.y, { patrol: [{ ...far.spot }], target: true, trait: 'disciplined' });
      this.boss = boss;
      this.text = 'Destroy ' + boss.def.name;
    }
    let count = this.type === 'boss' ? (wild ? 7 : 10) : Math.min(42, 20 + depth * 3 + (mod.extra ?? 0));
    if (wild && this.type !== 'boss') count = 16 + Math.min(depth, 6) * 3 + rng.int(0, 6) + (mod.extra ?? 0);
    const band = wild ? rng.pick(WARBANDS.filter((w) => w.from <= depth)) : null;
    this.band = band?.name;
    const troop = () => (band?.troops ? pickFrom(rng, band.troops) : pickType(rng, depth));
    const open = wild ? reachable(level, level.start) : null;
    if (this.type === 'ambush') count = 0;
    const spawns = rng.shuffle([...level.spawns]);
    const safe = (p) => Math.hypot(p.x - level.start.x, p.y - level.start.y) > 420;
    let placed = 0;
    for (let i = 0; placed < count && i < spawns.length * 3; i++) {
      let p = spawns[i % spawns.length];
      if (wild || i >= spawns.length) p = randomFloor(level, rng, rng.pick(rooms));
      if (wild && !open[Math.floor(p.y / TILE) * level.w + Math.floor(p.x / TILE)]) continue;
      if (!safe(p) || g.enemies.some((e) => Math.hypot(e.x - p.x, e.y - p.y) < 56)) continue;
      g.spawnEnemy(troop(), p.x, p.y, { ward: g.wardFor() });
      placed++;
    }

    const at = (room) => ({ x: room.spot.x, y: room.spot.y });
    const distinct = (n) => {
      const sorted = wild ? rooms : [...rooms].sort((a, b) => b.depth - a.depth);
      return sorted.slice(0, n);
    };
    const target = (type, p, hpMul) => g.spawnEnemy(type, p.x, p.y, { target: true, hpMul, ward: g.wardFor() });
    switch (this.type) {
      case 'commander': target('knight', at(far), 1.7); break;
      case 'sorcerer': target('mage', at(far), 2.6); break;
      case 'rival': target('assassin', at(far), 2); break;
      case 'targets': distinct(3).forEach((r) => target(rng.pick(['guard', 'hunter', 'knight']), at(r), 1.3)); break;
      case 'relic':
      case 'ghost':
      case 'collapse':
        this.items.push({ kind: 'relic', ...at(far), hold: 0 });
        break;
      case 'spirit':
        this.items.push({ kind: 'spirit', ...at(far), hold: 0 });
        break;
      case 'anchors':
        distinct(3).forEach((r) => this.items.push({ kind: 'anchor', x: r.spot.x, y: r.spot.y, hp: 60, radius: 14, alive: true }));
        break;
      case 'ambush': {
        const mid = level.rooms[Math.floor(level.rooms.length / 2)];
        const room = mid === level.rooms[level.startRoom] ? far : mid;
        this.items.push({ kind: 'circle', ...at(room), room });
        this.text = 'Enter the ritual circle';
        break;
      }
    }
    this.total = this.type === 'targets' ? 3 : this.type === 'anchors' ? 3 : 1;
  }

  remaining() {
    if (this.type === 'anchors') return this.items.filter((i) => i.alive).length;
    return this.game.enemies.filter((e) => e.target && e.alive).length;
  }

  complete(text) {
    if (this.done) return;
    this.done = true;
    this.text = text ?? 'Reach the extraction rift';
    this.game.audio.sfx('win');
    this.game.banner('OBJECTIVE COMPLETE', this.text);
  }

  onSpotted() {
    if (this.type !== 'ghost' || this.done) return;
    this.detections++;
    if (this.detections === 1) {
      this.game.banner('YOU WERE SEEN', 'The seal’s bonus is lost. Reinforcements stir.');
      const p = this.game.level.rooms[this.game.level.farRoom].spot;
      for (let i = 0; i < 3; i++) {
        const s = nearestFloor(this.game.level, Math.floor(p.x / TILE) + i - 1, Math.floor(p.y / TILE) + 1);
        this.game.spawnEnemy('hunter', s.x, s.y);
      }
    }
  }

  // contextual interaction offered to the player
  interaction() {
    const p = this.game.player;
    return this.items.find((i) => (i.kind === 'relic' || i.kind === 'spirit') && !i.taken && Math.hypot(i.x - p.x, i.y - p.y) < 46);
  }

  take(item) {
    const g = this.game;
    item.taken = true;
    g.audio.sfx('pickup');
    g.scene.burst(item.x, item.y, item.kind === 'spirit' ? 0x80ffe0 : 0xffc050, 30);
    if (item.kind === 'spirit') {
      item.follow = true;
      this.complete('Lead the spirit to the extraction rift');
    } else if (this.type === 'collapse') {
      this.timer = 75;
      this.complete('The temple is falling. Run!');
      g.scene.shake(12);
    } else this.complete();
  }

  update(dt) {
    const g = this.game;
    const p = g.player;
    if (!this.done) {
      if ((this.type === 'commander' || this.type === 'sorcerer' || this.type === 'rival' || this.type === 'targets' || this.type === 'boss') && !this.remaining()) this.complete();
      if (this.type === 'anchors' && !this.remaining()) this.complete();
      if (this.type === 'targets') this.text = `Slay the marked lieutenants (${3 - this.remaining()}/3)`;
      if (this.type === 'anchors') this.text = `Destroy the magical anchors (${3 - this.remaining()}/3)`;
      if (this.type === 'ambush') this.updateAmbush(dt);
    }
    if (this.timer > 0 && !g.over) {
      this.timer -= dt;
      this.text = `Escape! ${Math.ceil(this.timer)}s`;
      g.scene.shake(1.2);
      this.debris = (this.debris ?? 1) - dt;
      if (this.debris <= 0) {
        this.debris = 0.55;
        g.hazard(p.x + g.rng.range(-130, 130), p.y + g.rng.range(-100, 100), 38, 1.1, 14, 0xd0a060);
      }
      if (this.timer <= 0) {
        p.invuln = 0;
        p.stats.resist = 0;
        p.hurt(9999);
      }
    }
    for (const i of this.items) {
      if (i.follow) {
        const d = Math.hypot(p.x - i.x, p.y - i.y);
        if (d > 38) {
          i.x += ((p.x - i.x) / d) * Math.min(d - 38, 220 * dt);
          i.y += ((p.y - i.y) / d) * Math.min(d - 38, 220 * dt);
        }
      }
    }
    if (this.done && p.dead < 0) {
      const d = Math.hypot(p.x - g.level.exit.x, p.y - g.level.exit.y);
      this.portalHold = d < 34 ? this.portalHold + dt : 0;
      if (this.portalHold > 0.7) g.completeMission();
    }
  }

  updateAmbush(dt) {
    const g = this.game;
    const c = this.items[0];
    const p = g.player;
    if (!this.wave) {
      if (Math.hypot(p.x - c.x, p.y - c.y) > 60) return;
      this.wave = 1;
      this.spawnWave();
      g.banner('AMBUSH', 'Survive three waves');
      return;
    }
    const left = g.enemies.filter((e) => e.alive && e.ambusher && e.ally <= 0).length;
    this.text = `Survive: wave ${this.wave}/3 (${left} left)`;
    if (!left) {
      if (this.wave >= 3) return this.complete();
      this.wave++;
      this.spawnWave();
    }
  }

  spawnWave() {
    const g = this.game;
    const c = this.items[0];
    const n = 3 + this.wave + Math.floor(g.depth / 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      let spot = null;
      for (let r = 190; r > 50 && !spot; r -= 20) {
        const x = c.x + Math.cos(a) * r;
        const y = c.y + Math.sin(a) * r;
        if (g.nav.fits(x, y, 10, false) && g.nav.los(c.x, c.y, x, y)) spot = { x, y };
      }
      if (!spot) continue;
      const e = g.spawnEnemy(pickType(g.rng, g.depth), spot.x, spot.y);
      e.ambusher = true;
      e.lastSeen = { x: g.player.x, y: g.player.y };
      e.setState('alert');
      e.cool = 1.2;
      g.scene.burst(spot.x, spot.y, 0xff4060, 18);
    }
    g.audio.sfx('boss');
  }

  draw() {
    const g = this.game;
    const sc = g.scene;
    const t = sc.time;
    for (const i of this.items) {
      const y = i.y * SQUASH;
      if (i.kind === 'anchor' && i.alive) {
        const b = Math.sin(t * 2 + i.x) * 4;
        sc.decals.ellipse(i.x, y, 16, 9).fill({ color: 0, alpha: 0.5 });
        sc.over.poly([i.x, y - 62 + b, i.x + 13, y - 36 + b, i.x, y - 12 + b, i.x - 13, y - 36 + b]).fill(0x8a2a5a).stroke({ width: 2, color: 0xff70b0 });
        sc.glow(i.x, i.y, 40, 0xff3080, 0.55, 36);
        if (i.hp < 60) sc.over.rect(i.x - 16, y - 72, 32 * (i.hp / 60), 3).fill(0xff70b0);
      } else if (i.kind === 'relic' && !i.taken) {
        const b = Math.sin(t * 2.4) * 4;
        sc.over.rect(i.x - 11, y - 16, 22, 16).fill(0x3a3040).stroke({ width: 1.5, color: 0x0a0810 });
        sc.over.poly([i.x, y - 44 + b, i.x + 9, y - 32 + b, i.x, y - 20 + b, i.x - 9, y - 32 + b]).fill(this.type === 'ghost' ? 0x302040 : 0xffb040).stroke({ width: 2, color: 0xffe0a0 });
        sc.glow(i.x, i.y, 34, 0xffa030, 0.55, 32);
      } else if (i.kind === 'spirit') {
        const b = Math.sin(t * 3) * 5;
        sc.over.ellipse(i.x, y - 30 + b, 8, 13).fill({ color: 0xbffff0, alpha: 0.75 });
        sc.over.circle(i.x, y - 46 + b, 6).fill({ color: 0xeafffb, alpha: 0.9 });
        sc.glow(i.x, i.y, 40, 0x50ffd0, 0.55, 34);
        if (!i.follow) for (let k = -2; k <= 2; k++) sc.over.moveTo(i.x + k * 8, y - 56).lineTo(i.x + k * 8, y + 2).stroke({ width: 2, color: 0x6a6478 });
      } else if (i.kind === 'circle' && !this.done) {
        sc.decals.ellipse(i.x, y, 60, 60 * SQUASH).stroke({ width: 3, color: 0xff4060, alpha: 0.5 + Math.sin(t * 4) * 0.2 });
        sc.glow(i.x, i.y, 70, 0xff3050, 0.2);
      }
    }
    // extraction rift
    const e = g.level.exit;
    const y = e.y * SQUASH;
    const on = this.done;
    const col = on ? 0x60ffd0 : 0x55506a;
    sc.decals.ellipse(e.x, y, 28, 28 * SQUASH).stroke({ width: 2, color: col, alpha: on ? 0.9 : 0.4 });
    for (let k = 0; k < 6; k++) {
      const a = t * (on ? 2 : 0.3) + (k / 6) * TAU;
      sc.decals.circle(e.x + Math.cos(a) * 21, y + Math.sin(a) * 21 * SQUASH, 2.2).fill({ color: col, alpha: on ? 1 : 0.4 });
    }
    if (on) {
      sc.glow(e.x, e.y, 52, 0x40ffc0, 0.5);
      sc.fx.poly([e.x - 18, y, e.x - 7, y - 90, e.x + 7, y - 90, e.x + 18, y]).fill({ color: 0x40ffc0, alpha: 0.14 + Math.sin(t * 5) * 0.04 });
      if (this.portalHold > 0) sc.over.moveTo(e.x, y - 50).arc(e.x, y - 50, 10, -Math.PI / 2, -Math.PI / 2 + TAU * (this.portalHold / 0.7)).stroke({ width: 3, color: 0xffffff });
    }
  }
}
