// Small things that make a map feel lived in: gusts that carry leaves and sand,
// birds crossing the sun, butterflies and the sounds that go with them.
import { TILE, T } from './gen.js';
import { TAU } from './core.js';
import { SQUASH } from './ik.js';

const BITS = {
  city: [0xe8c98a, 0xd9b06a, 0xf2deb0, 0x8a9a3c],
  wilds: [0x8fb04a, 0xc9a23a, 0xb5622a, 0x6f9a44],
  indoor: [0x8d8494, 0x6f6678],
};

export class Life {
  constructor(sound) {
    this.sound = sound;
  }

  load(level, theme) {
    this.level = level;
    this.kind = theme.sunny ? 'city' : theme.outdoor ? 'wilds' : 'indoor';
    this.bits = [];
    this.birds = [];
    this.wind = 0; // 0 calm .. 1 full gust
    this.gustT = 99;
    this.nextGust = 2;
    this.nextBird = 4;
    this.nextCall = 3;
    this.time = 0;
  }

  puff(x, y, n, colors = BITS[this.kind], lift = 30) {
    for (let i = 0; i < n && this.bits.length < 220; i++) {
      this.bits.push({
        x: x + (Math.random() - 0.5) * 18, y: y + (Math.random() - 0.5) * 10, z: 4 + Math.random() * 14,
        vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 30, vz: Math.random() * lift,
        t: 0, life: 0.7 + Math.random() * 0.8, spin: Math.random() * TAU, color: colors[(Math.random() * colors.length) | 0], size: 1.8 + Math.random() * 2,
      });
    }
  }

  // walking through growth or over sand
  tread(x, y, tile, fast) {
    if (tile === T.GRASS || tile === T.BUSH) {
      this.puff(x, y, fast ? 7 : 3, [0x7fae46, 0xa4bc58, 0x5c8a38], 60);
      this.sound('rustle', fast ? 1 : 0.5);
    } else if (this.kind === 'city' && tile !== T.WATER) this.puff(x, y, fast ? 4 : 1, [0xe6c890, 0xd2ae74], 18);
  }

  update(dt, g, fx, cam) {
    if (!this.level) return;
    this.time += dt;
    const outdoor = this.kind !== 'indoor';
    this.nextGust -= dt;
    if (this.nextGust <= 0) {
      this.gustT = 0;
      this.nextGust = 14 + Math.random() * 16;
      this.sound('gust', outdoor ? 0.3 : 0.15);
    }
    this.gustT += dt;
    this.wind = this.gustT < 3.4 ? Math.sin((this.gustT / 3.4) * Math.PI) ** 1.5 * 0.2 : 0;

    // leaves and grit riding the wind across the view
    if (outdoor && this.bits.length < 200 && Math.random() < dt * (2 + this.wind * 55)) {
      this.bits.push({
        x: cam.x - 430 + Math.random() * 500, y: (cam.y + (Math.random() - 0.5) * 460) / SQUASH, z: 8 + Math.random() * 60,
        vx: 50 + this.wind * 190 + Math.random() * 40, vy: 10 + Math.random() * 30, vz: -4 + Math.random() * 10,
        t: 0, life: 2.5 + Math.random() * 2, spin: Math.random() * TAU, color: BITS[this.kind][(Math.random() * BITS[this.kind].length) | 0], size: 1.6 + Math.random() * 2.4,
      });
    }
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const p = this.bits[i];
      p.t += dt;
      if (p.t >= p.life) { this.bits.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz -= 26 * dt;
      p.spin += dt * 7;
      const px = p.x, py = p.y * SQUASH - p.z;
      const a = Math.min(1, (p.life - p.t) * 2);
      const dx = Math.cos(p.spin) * p.size * 1.4, dy = Math.sin(p.spin) * p.size * 0.8;
      g.poly([px - dx, py - dy, px + dy * 0.6, py - dx * 0.4, px + dx, py + dy, px - dy * 0.6, py + dx * 0.4]).fill({ color: p.color, alpha: 0.9 * a });
    }
    if (!outdoor) return;

    // calls from somewhere off screen
    this.nextCall -= dt;
    if (this.nextCall <= 0) {
      this.nextCall = 2.5 + Math.random() * 6;
      this.sound(this.kind === 'city' ? 'bird' : 'cricket');
    }
    if (this.kind === 'city') {
      // kites wheel overhead; only their shadows cross the streets
      this.nextBird -= dt;
      if (this.nextBird <= 0) {
        this.nextBird = 9 + Math.random() * 12;
        const y = cam.y + (Math.random() - 0.5) * 240;
        for (let i = 1 + ((Math.random() * 3) | 0); i > 0; i--) this.birds.push({ x: cam.x - 520 - i * 46, y: y + i * 26 * (i % 2 ? 1 : -1), phase: Math.random() * TAU });
      }
      for (let i = this.birds.length - 1; i >= 0; i--) {
        const b = this.birds[i];
        b.x += 150 * dt;
        b.y += 18 * dt;
        if (b.x > cam.x + 700) { this.birds.splice(i, 1); continue; }
        const flap = Math.sin(this.time * 8 + b.phase) * 7;
        g.poly([b.x + 8, b.y, b.x - 3, b.y - 4, b.x - 8, b.y - 17 - flap * 0.3, b.x - 1, b.y - 3, b.x - 10, b.y, b.x - 1, b.y + 3, b.x - 8, b.y + 17 + flap * 0.3, b.x - 3, b.y + 4]).fill({ color: 0x1c1030, alpha: 0.28 });
      }
    } else {
      // fireflies
      for (let i = 0; i < 16; i++) {
        const x = cam.x + Math.sin(this.time * 0.23 + i * 2.1) * 320 + Math.sin(this.time + i) * 14;
        const y = cam.y + Math.cos(this.time * 0.31 + i * 1.3) * 170 + Math.cos(this.time * 1.3 + i) * 9;
        const a = Math.max(0, Math.sin(this.time * 2 + i * 1.7));
        fx.circle(x, y, 1.6).fill({ color: 0xe8ff80, alpha: a });
        fx.circle(x, y, 5).fill({ color: 0xb8ff60, alpha: a * 0.18 });
      }
    }
  }
}
