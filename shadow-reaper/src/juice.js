// What makes a kill feel good: the blow itself, the buzz in the hand, and the
// Chain Slash earned by killing from stealth.
import { SQUASH } from './ik.js';
import { TAU } from './core.js';
import { progress } from './goals.js';

export const TRAILS = {
  gold: { name: 'Desert Gold', cost: 0, color: 0xffc766 },
  crimson: { name: 'Crimson Edge', cost: 60, color: 0xff4a55 },
  azure: { name: 'Nile Azure', cost: 60, color: 0x58c8ff },
  jade: { name: 'Jade Wind', cost: 90, color: 0x5dffa8 },
  moon: { name: 'Moonfire', cost: 160, color: 0xf4f0ff },
};
export const CHAIN_MAX = 5;
const REACH = 380;
const AIM_TIME = 4;

export const trailColor = (save) => (TRAILS[save.trail] ?? TRAILS.gold).color;

export function buzz(game, pattern) {
  if (game.settings.vibrate !== false) globalThis.navigator?.vibrate?.(pattern);
}

export function goal(game, event, n) {
  for (const def of progress(game.save, event, n)) {
    game.toast(`Goal done: ${def.text}  +${def.reward} essence`);
    game.audio.sfx('card');
  }
}

// every kill lands with a freeze, a zoom and a cut of light through the foe
export function impact(game, e, o) {
  const sc = game.scene;
  const n = Math.min(game.chain, 6);
  const color = trailColor(game.save);
  const from = o.from ?? game.player;
  const a = Math.atan2(e.y - from.y, e.x - from.x) + (game.chain % 2 ? 0.9 : -0.9);
  const len = 58 + n * 9;
  sc.streak({ x: e.x - Math.cos(a) * len, y: e.y - Math.sin(a) * len - 22 }, { x: e.x + Math.cos(a) * len, y: e.y + Math.sin(a) * len - 22 }, 0xffffff);
  sc.star(e.x, e.y, color, 44 + n * 6);
  sc.ring(e.x, e.y, 40 + n * 8, color, 0.3, 5);
  game.hitstop(o.source === 'chain' ? 0.05 : 0.07 + n * 0.012);
  sc.punch(0.1 + n * 0.025);
  game.audio.sfx('cleave', game.chain);
  buzz(game, n >= 3 ? [30, 30, 50 + n * 8] : 28);
}

export class ChainSlash {
  constructor(game) {
    this.game = game;
    this.aim = null;
    this.run = null;
    const win = globalThis.window;
    win?.addEventListener('pointerdown', (e) => { if (this.aim) { this.aim.id = e.pointerId; this.point(e); } }, true);
    win?.addEventListener('pointermove', (e) => { if (this.aim && (e.pointerId === this.aim.id || e.pointerType === 'mouse')) this.point(e); }, true);
    win?.addEventListener('pointerup', (e) => { if (this.aim && e.pointerId === this.aim.id && this.aim.marks.length) this.release(); }, true);
  }

  reset() {
    this.aim = this.run = null;
  }

  get ready() {
    return (this.game.run?.focus ?? 0) >= 1;
  }

  charge(n) {
    const run = this.game.run;
    const was = run.focus ?? 0;
    run.focus = Math.min(1, was + n);
    if (was < 1 && run.focus >= 1) {
      this.game.audio.sfx('card');
      this.game.toast('Chain Slash ready');
    }
  }

  foes() {
    const p = this.game.player;
    return this.game.targets().filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < REACH)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  }

  start() {
    const g = this.game;
    if (this.aim) return this.release();
    if (this.run || !this.ready || g.player.dead >= 0 || g.over || !this.foes().length) return;
    this.aim = { marks: [], t: AIM_TIME, id: null };
    g.audio.sfx('tele');
    buzz(g, 20);
    g.toast('Drag across your targets, then lift');
  }

  // a screen point, in the ground's own coordinates
  point(ev) {
    const w = this.game.scene.world;
    const x = (ev.clientX - w.position.x) / w.scale.x;
    const y = ((ev.clientY - w.position.y) / w.scale.y + 22) / SQUASH;
    for (const e of this.foes()) {
      if (this.aim.marks.length >= CHAIN_MAX || this.aim.marks.includes(e) || Math.hypot(e.x - x, e.y - y) > 44) continue;
      this.aim.marks.push(e);
      this.game.audio.sfx('streak', this.aim.marks.length);
      buzz(this.game, 14);
    }
  }

  // nothing marked means the nearest few are taken
  release() {
    const g = this.game;
    let list = this.aim.marks;
    if (!list.length) list = this.foes().slice(0, CHAIN_MAX);
    this.aim = null;
    if (!list.length) return;
    g.run.focus = 0;
    this.run = { list: list.slice(), t: 0 };
    g.input.flush();
    goal(g, 'chainslash');
  }

  // while aiming the world holds its breath
  hold(realDt) {
    this.aim.t -= realDt;
    if (this.aim.t <= 0) this.release();
  }

  update(dt) {
    const r = this.run;
    if (!r) return;
    const g = this.game, p = g.player, sc = g.scene;
    p.invuln = Math.max(p.invuln, 0.6);
    r.t -= dt;
    if (r.t > 0) return;
    const e = r.list.shift();
    if (!e) return void (this.run = null);
    if (!e.alive) return;
    r.t = 0.09;
    const color = trailColor(g.save);
    const from = { x: p.x, y: p.y };
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    const x = e.x + Math.cos(a) * 28, y = e.y + Math.sin(a) * 28;
    sc.ghost(p.rig, color, 0.45, 0.6);
    if (g.nav.fits(x, y, p.radius, true)) { p.x = x; p.y = y; } else { p.x = e.x; p.y = e.y; }
    p.facing = p.rig.facing = a;
    p.vx = p.vy = 0;
    sc.streak(from, p, color);
    sc.slash(e.x, e.y, a, 70, color, { sweep: 4.4, life: 0.34, flip: r.list.length % 2 ? 1 : -1 });
    sc.shake(6);
    e.invuln = 0;
    g.damageEnemy(e, e.def.boss ? e.maxHp * 0.15 : e.hp + 1, { source: 'chain', from, crit: true });
    if (!r.list.length) {
      sc.flash(color, 0.3);
      g.slowmo(0.25, 0.5);
      buzz(g, [40, 40, 120]);
    }
  }

  draw() {
    if (!this.aim) return;
    const g = this.game, sc = g.scene, p = g.player;
    const color = trailColor(g.save);
    sc.over.circle(p.x, p.y * SQUASH - 16, REACH).stroke({ width: 2, color, alpha: 0.25 });
    let px = p.x, py = p.y * SQUASH - 20;
    this.aim.marks.forEach((e, i) => {
      const y = e.y * SQUASH - 20;
      sc.over.moveTo(px, py).lineTo(e.x, y).stroke({ width: 3, color, alpha: 0.9 });
      sc.over.circle(e.x, y, 20).stroke({ width: 3, color: 0xffffff }).circle(e.x, y, 5 + i).fill(color);
      px = e.x; py = y;
    });
    for (const e of this.foes()) if (!this.aim.marks.includes(e)) sc.over.circle(e.x, e.y * SQUASH - 20, 16).stroke({ width: 2, color, alpha: 0.55 + Math.sin(sc.time * 8) * 0.3 });
    // time left to choose
    sc.over.moveTo(p.x, p.y * SQUASH - 74).arc(p.x, p.y * SQUASH - 74, 9, -Math.PI / 2, -Math.PI / 2 + TAU * (this.aim.t / AIM_TIME)).stroke({ width: 3, color: 0xffffff });
  }
}
