import Phaser from 'phaser';
import type { Settings } from '../save/save';

interface Particle { img: Phaser.GameObjects.Image; vx: number; vy: number; g: number; life: number; max: number; s0: number; s1: number; a0: number; spin: number }
interface Label { t: Phaser.GameObjects.Text; life: number; vy: number }
interface Arc { pts: number[]; life: number; color: number }

/** Pooled particles, numbers and arcs with hard budgets for phones. */
export class Effects {
  private live: Particle[] = [];
  private free: Phaser.GameObjects.Image[] = [];
  private labels: Label[] = [];
  private freeLabels: Phaser.GameObjects.Text[] = [];
  private arcs: Arc[] = [];
  private arcGfx: Phaser.GameObjects.Graphics;
  constructor(private scene: Phaser.Scene, private settings: () => Settings) {
    this.arcGfx = scene.add.graphics().setDepth(5200).setBlendMode(Phaser.BlendModes.ADD);
  }

  private get budget() { return Math.round(420 * this.settings().particles); }

  spawn(key: string, x: number, y: number, o: { vx?: number; vy?: number; g?: number; life?: number; s0?: number; s1?: number; a0?: number; tint?: number; add?: boolean; depth?: number; angle?: number; spin?: number } = {}) {
    if (this.live.length >= this.budget) return;
    const img = this.free.pop() ?? this.scene.add.image(0, 0, key);
    const life = o.life ?? 0.4, s0 = o.s0 ?? 1;
    img.setTexture(key).setPosition(x, y).setScale(s0).setAlpha(o.a0 ?? 1).setTint(o.tint ?? 0xffffff)
      .setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setDepth(o.depth ?? 5000).setAngle(o.angle ?? 0).setVisible(true);
    this.live.push({ img, vx: o.vx ?? 0, vy: o.vy ?? 0, g: o.g ?? 0, life, max: life, s0, s1: o.s1 ?? s0, a0: o.a0 ?? 1, spin: o.spin ?? 0 });
  }

  burst(x: number, y: number, n: number, tint: number, speed = 90, add = false, size = 1) {
    const count = Math.round(n * this.settings().particles);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283, v = speed * (0.35 + Math.random());
      this.spawn('shard', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - speed * 0.5, g: add ? 80 : 260, life: 0.3 + Math.random() * 0.35, s0: size * (0.5 + Math.random() * 0.8), s1: 0.1, tint, add, spin: (Math.random() - 0.5) * 600 });
    }
  }
  flash(x: number, y: number, size: number, tint: number, life = 0.18, alpha = 0.85) {
    const a = this.settings().flashes ? alpha : alpha * 0.25;
    this.spawn('glow', x, y, { s0: size / 128, s1: (size / 128) * 1.3, life, tint, add: true, a0: a });
  }
  ring(x: number, y: number, r: number, tint: number, life = 0.35) {
    const img = r / 58;
    this.spawn('ring', x, y, { s0: img * 0.25, s1: img, life, tint, add: true, depth: 40 });
  }
  scorch(x: number, y: number, r: number) {
    this.spawn('soft', x, y, { s0: r / 64, life: 2.6, tint: 0x000000, a0: 0.55, depth: 20 });
  }

  number(x: number, y: number, text: string, color: string, size: number) {
    if (!this.settings().numbers || this.labels.length >= 28) return;
    const t = this.freeLabels.pop() ?? this.scene.add.text(0, 0, '', { fontFamily: 'Georgia, serif', fontStyle: 'bold', stroke: '#120c08', strokeThickness: 5 }).setOrigin(0.5).setDepth(6000);
    t.setText(text).setColor(color).setFontSize(size).setPosition(x + (Math.random() - 0.5) * 18, y).setAlpha(1).setVisible(true);
    this.labels.push({ t, life: 0.7, vy: -46 });
  }

  arc(pts: number[], color = 0xbfd0ff) { if (this.arcs.length < 40) this.arcs.push({ pts, life: 0.18, color }); }

  update(dt: number) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.img.setVisible(false); this.free.push(p.img);
        this.live[i] = this.live[this.live.length - 1]; this.live.pop();
        continue;
      }
      const k = 1 - p.life / p.max;
      p.vy += p.g * dt;
      p.img.x += p.vx * dt; p.img.y += p.vy * dt; p.img.angle += p.spin * dt;
      p.img.setScale(p.s0 + (p.s1 - p.s0) * k).setAlpha(p.a0 * (k < 0.6 ? 1 : (1 - k) / 0.4));
    }
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const l = this.labels[i];
      l.life -= dt;
      if (l.life <= 0) { l.t.setVisible(false); this.freeLabels.push(l.t); this.labels.splice(i, 1); continue; }
      l.t.y += l.vy * dt; l.vy *= 0.93;
      l.t.setAlpha(Math.min(1, l.life * 3));
    }
    const g = this.arcGfx.clear();
    this.arcs = this.arcs.filter((a) => (a.life -= dt) > 0);
    for (const a of this.arcs) {
      const alpha = Math.min(1, a.life / 0.12);
      const path: [number, number][] = [[a.pts[0], a.pts[1]]];
      for (let i = 2; i < a.pts.length; i += 2) {
        const x0 = a.pts[i - 2], y0 = a.pts[i - 1], x1 = a.pts[i], y1 = a.pts[i + 1];
        for (let s = 1; s <= 5; s++) {
          const jitter = s === 5 ? 0 : 16;
          path.push([x0 + ((x1 - x0) * s) / 5 + (Math.random() - 0.5) * jitter, y0 + ((y1 - y0) * s) / 5 + (Math.random() - 0.5) * jitter]);
        }
      }
      for (const [width, color, al] of [[10, a.color, 0.22], [4, a.color, 0.7], [1.6, 0xffffff, 1]] as const) {
        g.lineStyle(width, color, al * alpha).beginPath();
        g.moveTo(path[0][0], path[0][1]);
        for (const [x, y] of path.slice(1)) g.lineTo(x, y);
        g.strokePath();
      }
    }
  }

  clear() {
    for (const p of this.live) { p.img.setVisible(false); this.free.push(p.img); }
    for (const l of this.labels) { l.t.setVisible(false); this.freeLabels.push(l.t); }
    this.live = []; this.labels = []; this.arcs = []; this.arcGfx.clear();
  }
}
