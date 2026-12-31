// Reaper's Rush: a minute on the clock, guards everywhere, and every quick kill
// is worth more than the last. Being seen costs the streak.
import { Mission } from './missions.js';
import { TILE, randomFloor, reachable } from './gen.js';

export const RUSH = { time: 60, cap: 75, bonus: 1.5, window: 4.5, crowd: 18, maxMult: 10 };
const RANKS = [[0, 'Initiate'], [2500, 'Prowler'], [6000, 'Night Blade'], [12000, 'Phantom'], [20000, 'Shadow Legend']];
export const rankFor = (score) => RANKS.reduce((r, [min, name]) => (score >= min ? name : r), RANKS[0][1]);
export const nextRank = (score) => RANKS.find(([min]) => min > score);
const TROOPS = ['guard', 'guard', 'guard', 'guard', 'archer', 'beast'];

export class Rush extends Mission {
  constructor(game) {
    super(game, 'rush');
    Object.assign(this, { left: RUSH.time, score: 0, combo: 0, comboLeft: 0, best: 0, kills: 0, seen: 0, refill: 0 });
  }

  get mult() {
    return Math.min(RUSH.maxMult, Math.max(1, this.combo));
  }

  populate() {
    const g = this.game;
    this.open = reachable(g.level, g.level.start);
    // the first few stand close: the first kill is seconds away
    for (let i = 0; i < RUSH.crowd; i++) this.spawn(i < 4 ? 150 : 230, i < 4 ? 330 : 900);
    this.total = 0;
    this.describe();
  }

  spawn(near, far) {
    const g = this.game;
    const p = g.player;
    for (let tries = 0; tries < 60; tries++) {
      const s = randomFloor(g.level, g.rng, g.rng.pick(g.level.rooms));
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < near || d > (tries < 40 ? far : 1e9) || !this.open[Math.floor(s.y / TILE) * g.level.w + Math.floor(s.x / TILE)]) continue;
      if (g.enemies.some((e) => e.alive && Math.hypot(e.x - s.x, e.y - s.y) < 60)) continue;
      // one blow each: this hunt is about the chain
      return g.spawnEnemy(g.rng.pick(TROOPS), s.x, s.y, { hpMul: 0.6 });
    }
    return null;
  }

  killed(e) {
    const g = this.game;
    this.combo = this.comboLeft > 0 ? this.combo + 1 : 1;
    this.comboLeft = RUSH.window;
    this.best = Math.max(this.best, this.combo);
    this.kills++;
    const points = 100 * this.mult;
    this.score += points;
    this.left = Math.min(RUSH.cap, this.left + RUSH.bonus);
    g.scene.number(e.x, e.y - 26, `+${points}`, this.mult >= 5 ? 0xff7a50 : 0xffd060, true);
  }

  onSpotted() {
    if (this.combo > 1) {
      this.game.scene.number(this.game.player.x, this.game.player.y - 30, 'STREAK LOST', 0xff6070, true);
      this.combo = 0;
      this.comboLeft = 0;
    }
  }

  describe() {
    this.text = `${Math.ceil(this.left)}s  ·  ${this.score.toLocaleString('en-US')}${this.comboLeft > 0 && this.combo > 1 ? `  ·  ×${this.mult}` : ''}`;
  }

  update(dt) {
    const g = this.game;
    this.left -= dt;
    this.comboLeft = Math.max(0, this.comboLeft - dt);
    if (!this.comboLeft) this.combo = 0;
    this.refill -= dt;
    if (this.refill <= 0 && g.targets().length < RUSH.crowd) {
      this.refill = 0.35;
      const e = this.spawn(260, 620);
      if (e) g.scene.smoke(e.x, e.y, 0.6);
    }
    const s = Math.ceil(this.left);
    if (s <= 10 && s !== this.ticked && s > 0) g.audio.sfx('spark');
    this.ticked = s;
    this.describe();
    if (this.left <= 0 && !g.over) {
      g.over = true;
      g.endRun(false);
    }
  }

  draw() {
    // the streak, draining under the hero's feet
    const g = this.game;
    if (this.comboLeft <= 0 || this.combo < 2) return;
    const p = g.player;
    const k = this.comboLeft / RUSH.window;
    const y = p.y * 0.74 + 12;
    g.scene.over.rect(p.x - 22, y, 44, 4).fill({ color: 0x140a04, alpha: 0.7 }).rect(p.x - 22, y, 44 * k, 4).fill(k > 0.35 ? 0xffc040 : 0xff5040);
  }
}
