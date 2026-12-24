import type Phaser from 'phaser';
import { Rng } from '../core/rng';
import { HUT, OBSTACLES, SLOTS, SPAWNS, WORLD } from '../data/map';
import { poly, shade } from './textures';

export const TERRAIN = { x: -500, y: -320, w: 2400, h: 1420 };
type Ctx = CanvasRenderingContext2D;

function blob(g: Ctx, rng: Rng, x: number, y: number, rx: number, ry: number, color: string, n = 11) {
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = rng.range(0.78, 1.18);
    pts.push(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k);
  }
  poly(g, color, pts);
}
function pine(g: Ctx, rng: Rng, x: number, y: number, s: number) {
  g.fillStyle = 'rgba(5,10,6,0.4)'; g.beginPath(); g.ellipse(x + s * 0.35, y, s * 0.6, s * 0.24, 0, 0, 7); g.fill();
  poly(g, '#3a2a1c', [x - s * 0.08, y, x + s * 0.08, y, x + s * 0.06, y - s * 0.4, x - s * 0.06, y - s * 0.4]);
  const c = rng.pick(['#27422b', '#2d4a2e', '#223a2a', '#31492a']);
  for (let i = 0; i < 3; i++) {
    const by = y - s * 0.25 - i * s * 0.36, w = s * (0.55 - i * 0.12), top = by - s * 0.62;
    poly(g, shade(c, 0.1), [x - w, by, x, top, x, by + s * 0.08]);
    poly(g, shade(c, -0.3), [x, top, x + w, by, x, by + s * 0.08]);
  }
}
function rock(g: Ctx, rng: Rng, x: number, y: number, s: number) {
  g.fillStyle = 'rgba(5,10,6,0.35)'; g.beginPath(); g.ellipse(x + s * 0.3, y + s * 0.15, s, s * 0.35, 0, 0, 7); g.fill();
  const c = rng.pick(['#6d7066', '#787a6c', '#62665e']);
  const top = y - s * rng.range(0.6, 1);
  poly(g, shade(c, 0.12), [x - s, y, x - s * 0.55, top + s * 0.15, x + s * 0.05, top, x, y + s * 0.25]);
  poly(g, shade(c, -0.28), [x + s * 0.05, top, x + s * 0.75, top + s * 0.35, x + s, y, x, y + s * 0.25]);
}

const nearPath = (x: number, y: number) => {
  if (Math.hypot((x - HUT.x) / 1.35, y - HUT.y) < 185) return true;
  for (const s of Object.values(SPAWNS)) {
    const ax = (s.x1 + s.x2) / 2, ay = (s.y1 + s.y2) / 2;
    const dx = ax - HUT.x, dy = ay - HUT.y, t = Math.max(0, Math.min(1.5, ((x - HUT.x) * dx + (y - HUT.y) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(x - HUT.x - dx * t, y - HUT.y - dy * t) < 95) return true;
  }
  return false;
};

export function drawTerrain(scene: Phaser.Scene) {
  if (scene.textures.exists('terrain')) return;
  const tex = scene.textures.createCanvas('terrain', TERRAIN.w, TERRAIN.h)!;
  const g = tex.getContext();
  const rng = new Rng(4242);
  g.translate(-TERRAIN.x, -TERRAIN.y);
  g.fillStyle = '#1b2a1d'; g.fillRect(TERRAIN.x, TERRAIN.y, TERRAIN.w, TERRAIN.h);

  // irregular lit clearing
  blob(g, rng, HUT.x, HUT.y, 800, 440, '#2a3f28', 26);
  blob(g, rng, HUT.x - 20, HUT.y + 10, 640, 345, '#31482b', 22);
  for (let i = 0; i < 260; i++) {
    g.globalAlpha = rng.range(0.12, 0.35);
    blob(g, rng, rng.range(-300, 1700), rng.range(-150, 930), rng.range(20, 90), rng.range(10, 45), rng.pick(['#3d5530', '#243a24', '#46592f', '#2b4630']), 8);
  }
  g.globalAlpha = 1;

  // worn dirt paths toward the outpost
  for (const s of Object.values(SPAWNS)) {
    const ax = (s.x1 + s.x2) / 2, ay = (s.y1 + s.y2) / 2;
    for (let i = 0; i <= 46; i++) {
      const t = i / 46;
      const x = HUT.x + (ax - HUT.x) * t * 1.35 + Math.sin(t * 6 + ax) * 26 * t;
      const y = HUT.y + (ay - HUT.y) * t * 1.35 + Math.cos(t * 5 + ay) * 18 * t;
      g.globalAlpha = 0.17;
      blob(g, rng, x + rng.range(-10, 10), y + rng.range(-8, 8), 48 - t * 8, 30 - t * 4, '#77603e', 9);
    }
  }
  g.globalAlpha = 0.5;
  blob(g, rng, HUT.x, HUT.y + 34, 130, 74, '#6c5738', 18);
  g.globalAlpha = 1;
  for (let i = 0; i < 90; i++) {
    const a = rng.range(0, 7), r = rng.range(0.2, 1);
    blob(g, rng, HUT.x + Math.cos(a) * r * 135, HUT.y + 34 + Math.sin(a) * r * 76, rng.range(2, 6), rng.range(1.5, 4), rng.pick(['#8a7a5a', '#57503f', '#9a8a66']), 6);
  }
  // slot foundations blend into the ground
  g.globalAlpha = 0.35;
  for (const s of SLOTS) blob(g, rng, s.x, s.y + 4, 52, 28, '#5a4a30', 12);
  g.globalAlpha = 1;

  // grass tufts and flowers
  for (let i = 0; i < 2600; i++) {
    const x = rng.range(TERRAIN.x, TERRAIN.x + TERRAIN.w), y = rng.range(TERRAIN.y, TERRAIN.y + TERRAIN.h);
    const c = rng.pick(['#4c6a36', '#3a5630', '#5a7440', '#2f4a2a']);
    const h = rng.range(4, 10);
    poly(g, c, [x - 4, y, x - 2, y - h * 0.7, x, y - 1, x + 1, y - h, x + 3, y - 1, x + 5, y - h * 0.6, x + 6, y]);
    if (i % 41 === 0) { g.fillStyle = rng.pick(['#c9c3a0', '#b59ad0', '#d8a860']); g.fillRect(x, y - h - 2, 3, 3); }
  }

  // hills, groves and rock clusters marking impassable ground
  for (const o of OBSTACLES) {
    g.fillStyle = 'rgba(8,14,9,0.45)'; g.beginPath(); g.ellipse(o.x + 14, o.y + 18, o.rx * 1.05, o.ry * 0.95, 0, 0, 7); g.fill();
    if (o.kind === 'hill') {
      blob(g, rng, o.x, o.y + 8, o.rx, o.ry, '#3b4a2c', 15);
      blob(g, rng, o.x - 10, o.y - 12, o.rx * 0.78, o.ry * 0.7, '#4a5a33', 13);
      blob(g, rng, o.x - 22, o.y - 30, o.rx * 0.48, o.ry * 0.42, '#5a6a3b', 10);
      for (let i = 0; i < 9; i++) rock(g, rng, o.x + rng.range(-o.rx, o.rx) * 0.8, o.y + rng.range(-o.ry, o.ry) * 0.7, rng.range(9, 24));
      for (let i = 0; i < 5; i++) pine(g, rng, o.x + rng.range(-o.rx, o.rx) * 0.6, o.y + rng.range(-o.ry, 0) * 0.6, rng.range(26, 40));
    } else if (o.kind === 'grove') {
      blob(g, rng, o.x, o.y, o.rx, o.ry, '#213420', 15);
      const trees = Array.from({ length: 26 }, () => [o.x + rng.range(-o.rx, o.rx) * 0.82, o.y + rng.range(-o.ry, o.ry) * 0.78]);
      trees.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => pine(g, rng, x, y, rng.range(30, 48)));
    } else {
      for (let i = 0; i < 12; i++) rock(g, rng, o.x + rng.range(-o.rx, o.rx) * 0.75, o.y + rng.range(-o.ry, o.ry) * 0.7, rng.range(12, 30));
    }
  }

  // scattered details away from the approaches
  for (let i = 0; i < 120; i++) {
    const x = rng.range(0, WORLD.w), y = rng.range(0, WORLD.h);
    if (nearPath(x, y)) continue;
    if (rng.chance(0.65)) rock(g, rng, x, y, rng.range(4, 10)); else pine(g, rng, x, y, rng.range(16, 28));
  }

  // forest edge
  const edge: [number, number, number][] = [];
  for (let i = 0; i < 1500; i++) {
    const x = rng.range(TERRAIN.x, TERRAIN.x + TERRAIN.w), y = rng.range(TERRAIN.y, TERRAIN.y + TERRAIN.h);
    const d = Math.hypot((x - HUT.x) / 760, (y - HUT.y) / 430) + rng.range(-0.1, 0.1);
    if (d < 1 || nearPath(x, y)) continue;
    edge.push([x, y, rng.range(34, 62)]);
  }
  edge.sort((a, b) => a[1] - b[1]).forEach(([x, y, s]) => pine(g, rng, x, y, s));

  // vignette
  const v = g.createRadialGradient(HUT.x, HUT.y, 240, HUT.x, HUT.y, 1100);
  v.addColorStop(0, 'rgba(255,190,110,0.07)'); v.addColorStop(0.35, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,6,8,0.7)');
  g.fillStyle = v; g.fillRect(TERRAIN.x, TERRAIN.y, TERRAIN.w, TERRAIN.h);
  tex.refresh();
}
