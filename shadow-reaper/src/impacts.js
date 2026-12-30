// What a blow leaves behind: the contact flash and sparks, stains on the floor,
// and weapons knocked out of dead hands.
import { TAU, clamp } from './core.js';
import { SQUASH } from './ik.js';

const BLOOD = 0x5a0f1e;
const SHARD = 0x5ab8e8;

export class Impacts {
  constructor() {
    this.clear();
  }

  clear() {
    this.sparks = [];
    this.flashes = [];
    this.stains = [];
    this.debris = [];
  }

  // material: 'flesh' | 'metal' | 'spirit'; a is the direction the blow travels
  hit(x, y, a, color, material = 'flesh', heavy = false, low = false) {
    const metal = material === 'metal';
    const count = Math.round((heavy ? 16 : 9) * (low ? 0.5 : 1));
    this.flashes.push({ x, y, z: 28, t: 0, life: heavy ? 0.14 : 0.1, r: heavy ? 26 : 17, a: a + Math.PI / 2 + (Math.random() - 0.5) * 0.7, color });
    for (let i = 0; i < count && this.sparks.length < 160; i++) {
      // most fly on with the blow, a few splash back
      const dir = a + (Math.random() < 0.8 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.5;
      const speed = (heavy ? 330 : 240) * (0.35 + Math.random() * 0.8);
      const hot = metal ? (i % 2 ? 0xffd27a : 0xffffff) : i % 3 === 0 ? 0xffffff : color;
      this.sparks.push({ x, y, z: 24 + Math.random() * 12, vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed, vz: Math.random() * 150 - 20, t: 0, life: 0.14 + Math.random() * 0.22, color: hot, w: heavy ? 2.4 : 1.7, grav: metal ? 420 : 160 });
    }
    if (material !== 'metal') this.stain(x, y, a, material === 'spirit' ? SHARD : BLOOD, heavy ? 1.5 : 1);
  }

  stain(x, y, a, color, size = 1) {
    const drops = [];
    for (let i = 0; i < 7; i++) {
      const d = (6 + Math.random() * 30) * size * (i ? 1 : 0.2);
      const da = a + (Math.random() - 0.5) * 0.9;
      drops.push({ x: x + Math.cos(da) * d, y: y + Math.sin(da) * d, r: (i ? 1 + Math.random() * 2.6 : 5) * size });
    }
    this.stains.push({ drops, color, t: 0, life: 14 });
    if (this.stains.length > 36) this.stains.shift();
  }

  drop(x, y, a, len, color) {
    const speed = 90 + Math.random() * 90;
    const dir = a + (Math.random() - 0.5) * 1.6;
    this.debris.push({ x, y, z: 26, vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed, vz: 90 + Math.random() * 70, angle: Math.random() * TAU, spin: (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 8), len, color, t: 0, life: 12 });
    if (this.debris.length > 14) this.debris.shift();
  }

  // ground goes under the characters, air over them
  update(dt, ground, air, onLand) {
    for (let i = this.stains.length - 1; i >= 0; i--) {
      const s = this.stains[i];
      s.t += dt;
      if (s.t >= s.life) { this.stains.splice(i, 1); continue; }
      const alpha = 0.6 * clamp((s.life - s.t) / 4, 0, 1);
      for (const d of s.drops) ground.ellipse(d.x, d.y * SQUASH, d.r, d.r * SQUASH).fill({ color: s.color, alpha });
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.t += dt;
      if (d.t >= d.life) { this.debris.splice(i, 1); continue; }
      if (d.z > 0 || d.vz > 0) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        d.vz -= 520 * dt;
        d.angle += d.spin * dt;
        if (d.z <= 0) {
          d.z = 0;
          if (d.vz < -90) {
            d.vz *= -0.35;
            d.vx *= 0.5;
            d.vy *= 0.5;
            d.spin *= 0.45;
            onLand?.(d);
          } else d.vz = d.vx = d.vy = d.spin = 0;
        }
      }
      const alpha = clamp((d.life - d.t) / 3, 0, 1);
      const cx = d.x;
      const cy = d.y * SQUASH - d.z;
      const ax = Math.cos(d.angle) * d.len * 0.5;
      const ay = Math.sin(d.angle) * d.len * 0.5 * SQUASH;
      ground.ellipse(cx, d.y * SQUASH + 2, d.len * 0.4, 3).fill({ color: 0x000000, alpha: 0.35 * alpha });
      const g = d.z > 1 ? air : ground;
      g.moveTo(cx - ax, cy - ay).lineTo(cx + ax, cy + ay).stroke({ width: 4, color: 0x0a0712, alpha, cap: 'round' });
      g.moveTo(cx - ax * 0.45, cy - ay * 0.45).lineTo(cx + ax, cy + ay).stroke({ width: 2, color: 0xc4cee4, alpha, cap: 'round' });
      g.moveTo(cx - ax, cy - ay).lineTo(cx - ax * 0.5, cy - ay * 0.5).stroke({ width: 2.6, color: d.color, alpha, cap: 'round' });
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.t += dt;
      if (p.t >= p.life) { this.sparks.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vz -= p.grav * dt;
      p.vx *= 1 - 5 * dt;
      p.vy *= 1 - 5 * dt;
      const k = 1 - p.t / p.life;
      const y = p.y * SQUASH - p.z;
      air.moveTo(p.x, y).lineTo(p.x - p.vx * 0.035 * k, y - (p.vy * SQUASH - p.vz) * 0.035 * k).stroke({ width: p.w * k + 0.3, color: p.color, alpha: 0.4 + 0.6 * k, cap: 'round' });
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += dt;
      if (f.t >= f.life) { this.flashes.splice(i, 1); continue; }
      const k = f.t / f.life;
      const x = f.x;
      const y = f.y * SQUASH - f.z;
      // a slash-shaped glint across the line of the blow, with a short cross ray
      for (const [ang, len, wd] of [[f.a, f.r * (1 + k), 4.5], [f.a + Math.PI / 2, f.r * 0.42, 2.5]]) {
        const dx = Math.cos(ang) * len;
        const dy = Math.sin(ang) * len * SQUASH;
        const nx = -Math.sin(ang) * wd * (1 - k);
        const ny = Math.cos(ang) * wd * (1 - k);
        air.poly([x - dx, y - dy, x + nx, y + ny, x + dx, y + dy, x - nx, y - ny]).fill({ color: f.color, alpha: 0.75 * (1 - k) });
        air.poly([x - dx * 0.7, y - dy * 0.7, x + nx * 0.45, y + ny * 0.45, x + dx * 0.7, y + dy * 0.7, x - nx * 0.45, y - ny * 0.45]).fill({ color: 0xffffff, alpha: 1 - k });
      }
    }
  }
}
