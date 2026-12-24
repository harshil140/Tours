import type Phaser from 'phaser';
import type { TowerKind } from '../core/types';
import { ART, drawSvg, INK, PALETTE as P } from './art';

/** Texture pixels per design unit; sprites are scaled back down by this. */
export const RES = 5;
export const towerKey = (k: TowerKind) => `tower_${k}`;
/** Sprite origin that puts the art's anchor point on the sprite position. */
export function originOf(key: string): [number, number] {
  const { box: [x, y, w, h], anchor: [ax, ay] } = ART[key];
  return [(ax - x) / w, (ay - y) / h];
}

type Ctx = CanvasRenderingContext2D;
function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Ctx) => void) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h)!;
  const g = tex.getContext();
  g.lineJoin = 'round';
  draw(g);
  tex.refresh();
}
const dot = (g: Ctx, color: string, x: number, y: number, r: number, ry = r) => {
  g.fillStyle = color; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); g.fill();
};
const shape = (g: Ctx, fill: string, pts: number[], line = 0) => {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath(); g.fillStyle = fill; g.fill();
  if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); }
};

export function makeTextures(scene: Phaser.Scene) {
  for (const [key, a] of Object.entries(ART)) {
    const [x, y, w, h] = a.box;
    make(scene, key, Math.ceil(w * RES), Math.ceil(h * RES), (g) => { g.scale(RES, RES); g.translate(-x, -y); drawSvg(g, a.svg); });
  }

  // Projectiles and particles: flat shapes with an ink edge so they read on light ground.
  make(scene, 'p_arrow', 44, 14, (g) => shape(g, P.cream, [2, 5, 30, 5, 28, 1, 43, 7, 28, 13, 30, 9, 2, 9], 2));
  make(scene, 'p_orb', 36, 36, (g) => { dot(g, INK, 18, 18, 15); dot(g, P.roof, 18, 18, 12); dot(g, P.glow, 15, 15, 7); });
  make(scene, 'p_ball', 28, 28, (g) => { dot(g, P.cream, 14, 14, 13); dot(g, INK, 14, 14, 10); });
  make(scene, 'p_shard', 40, 20, (g) => shape(g, P.cream, [3, 10, 22, 3, 37, 10, 22, 17], 3));
  make(scene, 'p_hex', 36, 36, (g) => { dot(g, INK, 18, 18, 13); dot(g, P.eye, 18, 18, 10); });
  make(scene, 'p_spark', 16, 16, (g) => shape(g, '#ffffff', [8, 0, 16, 8, 8, 16, 0, 8]));
  make(scene, 'glow', 128, 128, (g) => { dot(g, 'rgba(255,255,255,0.55)', 64, 64, 62); dot(g, 'rgba(255,255,255,0.6)', 64, 64, 40); });
  make(scene, 'soft', 128, 128, (g) => dot(g, 'rgba(255,255,255,0.8)', 64, 64, 60));
  make(scene, 'shard', 12, 12, (g) => shape(g, '#ffffff', [6, 0, 12, 10, 0, 8]));
  make(scene, 'ring', 128, 128, (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.stroke(); });
  make(scene, 'slash', 72, 72, (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(36, 36, 34, -1.3, 1.3); g.arc(20, 36, 34, 0.9, -0.9, true); g.closePath(); g.fill(); });
}
