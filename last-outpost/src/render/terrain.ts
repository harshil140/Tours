import type Phaser from 'phaser';
import { Rng } from '../core/rng';
import { HUT, OBSTACLES, SPAWNS, WORLD } from '../data/map';
import { ART, drawSvg, PALETTE as P } from './art';

export const TERRAIN = { x: -800, y: -350, w: 2320, h: 1900 };
export const TERRAIN_RES = 1.5;
type Ctx = CanvasRenderingContext2D;

/** A faceted blob: straight edges, slightly irregular. */
function patch(g: Ctx, rng: Rng, x: number, y: number, rx: number, ry: number, color: string, n = 9) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = rng.range(0.86, 1.14);
    g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k);
  }
  g.closePath();
  g.fill();
}
function prop(g: Ctx, key: 'tree' | 'rock', x: number, y: number, scale: number) {
  g.save(); g.translate(x, y); g.scale(scale, scale); drawSvg(g, ART[key].svg); g.restore();
}

/** A straight-sided road from the outpost out through a spawn segment. */
function road(g: Ctx, rng: Rng, s: (typeof SPAWNS)['north']) {
  const ax = (s.x1 + s.x2) / 2, ay = (s.y1 + s.y2) / 2;
  const dx = ax - HUT.x, dy = ay - HUT.y, len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len;
  const left: number[][] = [], right: number[][] = [];
  for (let i = 0; i <= 8; i++) {
    const t = (i / 8) * 2;
    const half = 62 + rng.range(-14, 14);
    const bend = Math.sin(t * 2.6) * 26;
    const cx = HUT.x + dx * t + nx * bend, cy = HUT.y + dy * t + ny * bend;
    left.push([cx + nx * half, cy + ny * half]);
    right.push([cx - nx * half, cy - ny * half]);
  }
  g.fillStyle = P.path;
  g.beginPath();
  [...left, ...right.reverse()].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
  g.closePath();
  g.fill();
}

const nearRoad = (x: number, y: number, pad: number) => Object.values(SPAWNS).some((s) => {
  const dx = (s.x1 + s.x2) / 2 - HUT.x, dy = (s.y1 + s.y2) / 2 - HUT.y;
  const t = Math.max(0, Math.min(2, ((x - HUT.x) * dx + (y - HUT.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - HUT.x - dx * t, y - HUT.y - dy * t) < pad;
});

export function drawTerrain(scene: Phaser.Scene) {
  if (scene.textures.exists('terrain')) return;
  const tex = scene.textures.createCanvas('terrain', TERRAIN.w * TERRAIN_RES, TERRAIN.h * TERRAIN_RES)!;
  const g = tex.getContext();
  const rng = new Rng(4242);
  g.scale(TERRAIN_RES, TERRAIN_RES);
  g.translate(-TERRAIN.x, -TERRAIN.y);
  g.fillStyle = P.grass;
  g.fillRect(TERRAIN.x, TERRAIN.y, TERRAIN.w, TERRAIN.h);

  // a few large calm areas of darker ground
  for (const [x, y, rx, ry] of [[120, 40, 260, 120], [-40, 1140, 220, 150], [730, 1180, 200, 130], [760, 40, 190, 120], [-420, 500, 260, 300], [1150, 700, 280, 320]])
    patch(g, rng, x, y, rx, ry, P.grassDark);

  for (const s of Object.values(SPAWNS)) road(g, rng, s);
  patch(g, rng, HUT.x, HUT.y + 10, 190, 165, P.path, 11);

  const trees: [number, number, number][] = [];
  const rocks: [number, number, number][] = [];
  for (const o of OBSTACLES) {
    if (o.kind === 'rocks') {
      for (let i = 0; i < 4; i++) rocks.push([o.x + rng.range(-0.55, 0.55) * o.rx, o.y + rng.range(-0.5, 0.5) * o.ry, rng.range(1.2, 2.3)]);
      continue;
    }
    patch(g, rng, o.x, o.y, o.rx, o.ry, P.grassDark, 8);
    const count = o.kind === 'grove' ? 9 : 4;
    for (let i = 0; i < count; i++) trees.push([o.x + rng.range(-0.7, 0.7) * o.rx, o.y + rng.range(-0.55, 0.75) * o.ry, rng.range(1.3, 2)]);
    if (o.kind === 'hill') rocks.push([o.x + rng.range(-0.4, 0.4) * o.rx, o.y + o.ry * 0.5, rng.range(1.5, 2.2)]);
  }

  // forest beyond the field, planted in groups rather than sprinkled evenly
  for (let i = 0; i < 190; i++) {
    const x = rng.range(TERRAIN.x, TERRAIN.x + TERRAIN.w), y = rng.range(TERRAIN.y, TERRAIN.y + TERRAIN.h);
    if (x > -40 && x < WORLD.w + 40 && y > -20 && y < WORLD.h + 20) continue;
    for (let k = 0; k < 4; k++) {
      const tx = x + rng.range(-60, 60), ty = y + rng.range(-45, 45);
      if (!nearRoad(tx, ty, 110)) trees.push([tx, ty, rng.range(1.2, 2.1)]);
    }
  }

  // a broken fence, as in the style frame
  g.save(); g.translate(58, 720); g.scale(1.8, 1.8);
  drawSvg(g, `<g stroke="${P.ink}" stroke-width=".8" fill="${P.wood}"><path d="M0 0 h4 v14 h-4z M14 3 h4 v14 h-4z M28 6 h4 v14 h-4z M-2 4 L34 11 L34 15 L-2 8z"/></g>`);
  g.restore();

  for (const [x, y, s] of rocks) prop(g, 'rock', x, y, s);
  for (const [x, y, s] of trees.sort((a, b) => a[1] - b[1])) prop(g, 'tree', x, y, s);
  tex.refresh();
}
