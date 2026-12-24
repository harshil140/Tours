import type Phaser from 'phaser';
import type { EnemyKind, TowerKind, TroopKind } from '../core/types';

/** All art is generated at 2x and displayed at half size. */
export const ART_SCALE = 0.5;
type Ctx = CanvasRenderingContext2D;

export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
export function poly(g: Ctx, color: string, pts: number[]) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fill();
}
const dot = (g: Ctx, color: string, x: number, y: number, r: number, ry = r) => {
  g.fillStyle = color; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); g.fill();
};
function glow(g: Ctx, x: number, y: number, r: number, color: string, mid = 0.35) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color); gr.addColorStop(mid, color.replace(/[\d.]+\)$/, '0.35)')); gr.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Ctx) => void) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h)!;
  const g = tex.getContext();
  g.lineJoin = 'round';
  draw(g);
  tex.refresh();
}

interface Look { cloth: string; skin: string; metal: string; eye?: string }

/** A faceted figure facing right, feet at the bottom centre of a 64x88 box. */
function figure(g: Ctx, l: Look, opts: { wide?: number; hunch?: number; helm?: 'cap' | 'great' | 'hood' | 'hat' | 'bare' | 'horns' } = {}) {
  const w = 14 * (opts.wide ?? 1), hunch = opts.hunch ?? 0, cx = 32;
  // legs
  poly(g, shade(l.cloth, -0.55), [cx - w * 0.6, 62, cx - 2, 62, cx - 4, 84, cx - w * 0.7, 84]);
  poly(g, shade(l.cloth, -0.4), [cx + 2, 62, cx + w * 0.6, 62, cx + w * 0.7, 84, cx + 4, 84]);
  // torso, lit from the left
  poly(g, shade(l.cloth, 0.14), [cx - w + hunch, 36, cx + hunch, 33, cx, 68, cx - w * 0.85, 66]);
  poly(g, shade(l.cloth, -0.18), [cx + hunch, 33, cx + w + hunch, 36, cx + w * 0.85, 66, cx, 68]);
  poly(g, shade(l.metal, -0.1), [cx - w * 0.85, 55, cx + w * 0.85, 55, cx + w * 0.82, 60, cx - w * 0.82, 60]);
  // head
  const hx = cx + hunch * 1.8, hy = 23 + Math.abs(hunch) * 1.2;
  poly(g, shade(l.skin, 0.1), [hx - 9, hy - 6, hx, hy - 11, hx, hy + 11, hx - 8, hy + 6]);
  poly(g, shade(l.skin, -0.18), [hx, hy - 11, hx + 9, hy - 6, hx + 8, hy + 6, hx, hy + 11]);
  if (l.eye) { dot(g, l.eye, hx + 1, hy - 1, 2.2); dot(g, l.eye, hx + 7, hy - 1, 2); }
  else { dot(g, '#2a201a', hx + 2, hy - 1, 1.5); dot(g, '#2a201a', hx + 6.5, hy - 1, 1.4); }
  const helm = opts.helm ?? 'bare';
  if (helm === 'cap') { poly(g, shade(l.metal, 0.2), [hx - 11, hy - 4, hx - 6, hy - 13, hx, hy - 15, hx, hy - 4]); poly(g, shade(l.metal, -0.2), [hx, hy - 15, hx + 7, hy - 12, hx + 11, hy - 4, hx, hy - 4]); }
  if (helm === 'great') { poly(g, shade(l.metal, 0.18), [hx - 11, hy - 10, hx, hy - 15, hx, hy + 11, hx - 10, hy + 8]); poly(g, shade(l.metal, -0.25), [hx, hy - 15, hx + 11, hy - 10, hx + 10, hy + 8, hx, hy + 11]); g.fillStyle = '#151210'; g.fillRect(hx - 5, hy - 2, 15, 3); poly(g, '#c9a14a', [hx - 1.5, hy - 15, hx + 1.5, hy - 15, hx + 1.5, hy + 11, hx - 1.5, hy + 11]); }
  if (helm === 'hood') { poly(g, shade(l.cloth, 0.05), [hx - 13, hy + 9, hx - 9, hy - 11, hx + 2, hy - 15, hx + 1, hy - 7, hx - 5, hy - 3, hx - 4, hy + 10]); poly(g, shade(l.cloth, -0.25), [hx + 2, hy - 15, hx + 11, hy - 8, hx + 12, hy + 3, hx + 7, hy - 6, hx + 1, hy - 7]); }
  if (helm === 'hat') { poly(g, shade(l.cloth, -0.1), [hx - 15, hy - 5, hx + 15, hy - 5, hx + 9, hy - 9, hx - 9, hy - 9]); poly(g, shade(l.cloth, 0.12), [hx - 9, hy - 8, hx - 3, hy - 27, hx + 9, hy - 8]); }
  if (helm === 'horns') { poly(g, l.metal, [hx - 8, hy - 6, hx - 17, hy - 18, hx - 3, hy - 11]); poly(g, shade(l.metal, -0.25), [hx + 8, hy - 6, hx + 17, hy - 18, hx + 3, hy - 11]); }
}

const TROOP_ART: Record<TroopKind, (g: Ctx, champion: boolean) => void> = {
  infantry: (g, champ) => {
    const cloth = champ ? '#8c2f2a' : '#4f6f96';
    if (champ) poly(g, '#6a1f1c', [20, 36, 8, 74, 26, 70]);
    figure(g, { cloth, skin: '#d9ab84', metal: champ ? '#e3b84f' : '#b9c0c6' }, { helm: champ ? 'great' : 'cap', wide: champ ? 1.2 : 1 });
    poly(g, '#dfe5ea', [46, 50, 58, 18, 61, 17, 61, 21, 50, 52]); // sword
    poly(g, '#6b4a2a', [42, 49, 54, 53, 53, 56, 41, 52]);
    poly(g, shade(champ ? '#e3b84f' : '#7c92ae', 0.1), [8, 44, 20, 41, 20, 66, 9, 58]);
    poly(g, shade(champ ? '#e3b84f' : '#7c92ae', -0.3), [20, 41, 31, 44, 30, 58, 20, 66]);
    dot(g, champ ? '#8c2f2a' : '#e8d9a8', 20, 52, 3.5);
  },
  archer: (g) => {
    poly(g, '#5b3d22', [14, 34, 22, 32, 26, 58, 18, 60]); // quiver
    for (let i = 0; i < 3; i++) poly(g, '#e8d9a8', [13 + i * 4, 34, 15 + i * 4, 24, 17 + i * 4, 33]);
    figure(g, { cloth: '#a97f3f', skin: '#d9ab84', metal: '#6b4a2a' }, { helm: 'hood', wide: 0.9 });
    g.strokeStyle = '#7a5230'; g.lineWidth = 4; g.beginPath(); g.moveTo(47, 27); g.quadraticCurveTo(65, 49, 47, 71); g.stroke();
    g.strokeStyle = '#e8e2d0'; g.lineWidth = 1; g.beginPath(); g.moveTo(47, 27); g.lineTo(47, 71); g.stroke();
    dot(g, '#d9ab84', 48, 50, 4);
  },
  guardian: (g) => {
    figure(g, { cloth: '#77838f', skin: '#d9ab84', metal: '#b9a06a' }, { helm: 'great', wide: 1.35 });
    poly(g, '#c3ccd4', [50, 16, 55, 16, 55, 74, 50, 74]); poly(g, '#eef2f5', [46, 14, 52.5, 4, 59, 14]); // halberd
    poly(g, '#5d7696', [28, 40, 45, 37, 45, 80, 29, 70]);
    poly(g, '#3f5674', [45, 37, 60, 40, 59, 70, 45, 80]);
    poly(g, '#d9b45a', [42.5, 44, 47.5, 44, 47.5, 72, 42.5, 72]); poly(g, '#d9b45a', [33, 52, 57, 52, 57, 57, 33, 57]);
  },
  mage: (g) => {
    figure(g, { cloth: '#7553a8', skin: '#d9ab84', metal: '#d9b45a' }, { helm: 'hat', wide: 0.95 });
    poly(g, shade('#7553a8', -0.1), [19, 60, 45, 60, 50, 84, 14, 84]);
    poly(g, '#d9b45a', [15, 80, 49, 80, 50, 84, 14, 84]);
    poly(g, '#6b4a2a', [50, 22, 54, 22, 51, 82, 47, 82]);
    glow(g, 52, 18, 13, 'rgba(255,170,80,1)');
    poly(g, '#ffe2a0', [52, 10, 58, 18, 52, 26, 46, 18]);
  },
};

const ENEMY_ART: Record<EnemyKind, { w: number; h: number; draw: (g: Ctx) => void }> = {
  undead: { w: 64, h: 88, draw: (g) => {
    figure(g, { cloth: '#56584a', skin: '#a9b39a', metal: '#6d5a48', eye: '#ff4a3a' }, { hunch: 3 });
    poly(g, '#a9b39a', [40, 42, 60, 50, 58, 55, 38, 50]); poly(g, '#8a7e70', [56, 50, 58, 28, 63, 30, 61, 52]);
  } },
  runner: { w: 64, h: 88, draw: (g) => {
    figure(g, { cloth: '#4a3b46', skin: '#b7a3b0', metal: '#2e242c', eye: '#ffb02e' }, { hunch: 8, wide: 0.7, helm: 'hood' });
    poly(g, '#b7a3b0', [40, 48, 62, 62, 60, 65, 38, 55]); poly(g, '#b7a3b0', [26, 46, 6, 58, 8, 62, 28, 54]);
    for (const x of [6, 60]) poly(g, '#e7dccb', [x, 60, x + 4, 70, x - 2, 66]);
  } },
  swarm: { w: 48, h: 40, draw: (g) => {
    for (const [dx, k] of [[-1, 1], [1, 0.8]]) for (let i = 0; i < 3; i++) poly(g, '#4b3f33', [24, 24, 24 + dx * (10 + i * 5), 20 + i * 4, 24 + dx * (16 + i * 3) * k, 38]);
    poly(g, '#a89a7c', [8, 26, 18, 12, 32, 12, 24, 32]); poly(g, '#74664f', [32, 12, 42, 24, 36, 32, 24, 32]);
    dot(g, '#ff4a3a', 31, 21, 2.4); dot(g, '#ff4a3a', 38, 23, 2);
  } },
  brute: { w: 96, h: 112, draw: (g) => {
    g.save(); g.translate(-4, 0); g.scale(1.56, 1.3);
    figure(g, { cloth: '#5d4a3a', skin: '#8fa083', metal: '#8a7e70', eye: '#ff5a2a' }, { wide: 1.6, hunch: 4, helm: 'horns' });
    g.restore();
    poly(g, '#8fa083', [70, 54, 86, 76, 76, 82, 62, 64]);
    poly(g, '#5b4a38', [74, 82, 88, 30, 94, 32, 82, 84]); poly(g, '#8d8d88', [80, 18, 96, 22, 95, 44, 80, 40]); poly(g, '#66665f', [88, 20, 96, 22, 95, 44, 86, 42]);
  } },
  spitter: { w: 64, h: 88, draw: (g) => {
    figure(g, { cloth: '#2f4a4a', skin: '#9fbcb0', metal: '#6fe0c8', eye: '#6fffd8' }, { hunch: 2, helm: 'hood' });
    poly(g, shade('#2f4a4a', -0.15), [18, 60, 46, 60, 50, 84, 14, 84]);
    poly(g, '#4d4034', [50, 24, 54, 24, 52, 80, 48, 80]); glow(g, 52, 20, 14, 'rgba(90,255,200,1)'); dot(g, '#c8fff0', 52, 20, 5);
  } },
  armoured: { w: 72, h: 92, draw: (g) => {
    g.save(); g.translate(2, 4); g.scale(1.06, 1.04);
    figure(g, { cloth: '#3d4248', skin: '#8f9a86', metal: '#7d6a55', eye: '#ff3a3a' }, { wide: 1.35, helm: 'great' });
    g.restore();
    poly(g, '#5a626b', [9, 44, 24, 38, 28, 52, 12, 56]); poly(g, '#434a52', [46, 38, 62, 44, 59, 56, 42, 52]);
    poly(g, '#6f7a85', [8, 52, 26, 54, 24, 78, 10, 72]); poly(g, '#8a3b30', [15, 58, 20, 58, 20, 72, 15, 70]);
    poly(g, '#9aa2a8', [56, 58, 68, 20, 71, 22, 62, 60]);
  } },
  gravewarden: { w: 160, h: 180, draw: (g) => {
    glow(g, 80, 100, 78, 'rgba(120,255,170,0.35)', 0.5);
    g.save(); g.translate(12, 8); g.scale(2.1, 2);
    figure(g, { cloth: '#35443a', skin: '#97a78c', metal: '#8d7b52', eye: '#7dffb0' }, { wide: 1.6, hunch: 2, helm: 'great' });
    g.restore();
    poly(g, '#4a3b2a', [124, 164, 138, 40, 146, 42, 134, 164]); poly(g, '#8a918c', [118, 30, 156, 22, 158, 62, 128, 56]); poly(g, '#5d645f', [138, 26, 156, 22, 158, 62, 140, 58]);
    poly(g, '#c9b06a', [22, 66, 50, 56, 56, 84, 30, 90]);
  } },
  matriarch: { w: 160, h: 180, draw: (g) => {
    glow(g, 80, 90, 80, 'rgba(190,110,255,0.4)', 0.5);
    for (let i = 0; i < 5; i++) { poly(g, '#d8cfb8', [70, 90, 22 - i * 4, 30 + i * 22, 30, 40 + i * 24]); poly(g, '#b5ab92', [90, 90, 138 + i * 4, 30 + i * 22, 130, 40 + i * 24]); }
    poly(g, '#3b2a4f', [80, 62, 56, 80, 30, 170, 80, 160]); poly(g, '#2a1d3a', [80, 62, 104, 80, 130, 170, 80, 160]);
    poly(g, '#e4dcc6', [64, 34, 80, 26, 80, 66, 68, 56]); poly(g, '#bdb39a', [80, 26, 96, 34, 92, 56, 80, 66]);
    dot(g, '#c77dff', 74, 44, 4); dot(g, '#c77dff', 87, 44, 4);
    for (const x of [62, 72, 80, 88, 98]) poly(g, '#d9b45a', [x - 5, 32, x, x === 80 ? 2 : 14, x + 5, 32]);
  } },
  hollowking: { w: 192, h: 212, draw: (g) => {
    glow(g, 96, 110, 96, 'rgba(255,70,60,0.4)', 0.5);
    poly(g, '#4a1016', [60, 72, 18, 200, 96, 186]); poly(g, '#32090f', [132, 72, 174, 200, 96, 186]);
    g.save(); g.translate(14, 16); g.scale(2.56, 2.3);
    figure(g, { cloth: '#25222a', skin: '#b9b3a2', metal: '#b08a3a', eye: '#ff3b2a' }, { wide: 1.55, helm: 'horns' });
    g.restore();
    for (const x of [74, 86, 96, 106, 118]) poly(g, '#e3b84f', [x - 6, 48, x, x === 96 ? 12 : 26, x + 6, 48]);
    poly(g, '#ff5a3a', [156, 16, 170, 30, 148, 176, 138, 172]); poly(g, '#ffd0a0', [160, 24, 165, 30, 146, 160, 143, 156]);
    poly(g, '#6b5030', [128, 142, 164, 152, 162, 160, 126, 150]);
  } },
};

export const towerKey = (k: TowerKind) => `tower_${k}`;

function towerBody(g: Ctx, stone: string, roof: string | null) {
  poly(g, shade(stone, 0.12), [24, 76, 60, 86, 60, 156, 20, 142]);
  poly(g, shade(stone, -0.28), [60, 86, 96, 76, 100, 142, 60, 156]);
  g.strokeStyle = 'rgba(20,16,12,0.35)'; g.lineWidth = 2;
  for (let y = 98; y < 140; y += 16) { g.beginPath(); g.moveTo(23, y); g.lineTo(60, y + 11); g.lineTo(98, y); g.stroke(); }
  // platform
  poly(g, shade('#6e5238', 0.1), [14, 70, 60, 84, 60, 94, 14, 80]);
  poly(g, shade('#6e5238', -0.25), [60, 84, 106, 70, 106, 80, 60, 94]);
  poly(g, '#8a6a48', [14, 70, 60, 56, 106, 70, 60, 84]);
  glow(g, 40, 120, 12, 'rgba(255,190,90,0.9)'); g.fillStyle = '#ffd27a'; g.fillRect(36, 114, 7, 12);
  if (roof) {
    for (const x of [20, 98]) poly(g, '#5a432e', [x, 38, x + 5, 38, x + 5, 72, x, 72]);
    poly(g, shade(roof, 0.12), [8, 44, 60, 4, 60, 58]);
    poly(g, shade(roof, -0.25), [60, 4, 112, 44, 60, 58]);
  }
}

const TOWER_ART: Record<TowerKind, (g: Ctx) => void> = {
  arrow: (g) => {
    towerBody(g, '#8b8577', '#8a4a35');
  },
  cannon: (g) => {
    towerBody(g, '#77726a', null);
    for (const [x, y] of [[18, 62], [42, 74], [68, 74], [94, 62], [44, 50], [70, 50]]) poly(g, '#8b867c', [x, y, x + 10, y - 3, x + 10, y + 10, x, y + 12]);
    dot(g, '#33322f', 60, 62, 19, 14); dot(g, '#56554f', 56, 57, 9, 6);
  },
  frost: (g) => {
    towerBody(g, '#7d93a0', null);
    glow(g, 60, 40, 40, 'rgba(130,215,255,1)');
    poly(g, '#d6f4ff', [60, 6, 74, 40, 60, 68, 46, 40]); poly(g, '#7cc4ea', [60, 6, 74, 40, 60, 68]);
    poly(g, '#a8e0f8', [30, 46, 40, 34, 44, 66, 34, 66]); poly(g, '#8ad0f0', [90, 46, 80, 34, 76, 66, 86, 66]);
  },
  lightning: (g) => {
    towerBody(g, '#6d6478', null);
    poly(g, '#b98a3a', [56, 30, 64, 30, 68, 70, 52, 70]);
    for (const y of [40, 52, 64]) dot(g, '#e0b85a', 60, y, 14 - (64 - y) * 0.25, 4);
    glow(g, 60, 20, 30, 'rgba(180,160,255,1)'); dot(g, '#f1ecff', 60, 22, 10);
  },
};

function hut(g: Ctx) {
  // stone base
  poly(g, '#8a8273', [36, 150, 120, 184, 120, 214, 36, 180]); poly(g, '#635d52', [120, 184, 204, 150, 204, 180, 120, 214]);
  // timber walls
  poly(g, '#8b6238', [44, 96, 120, 126, 120, 184, 44, 154]); poly(g, '#62431f', [120, 126, 196, 96, 196, 154, 120, 184]);
  g.strokeStyle = '#3c2914'; g.lineWidth = 5;
  for (const [x1, y1, x2, y2] of [[44, 96, 44, 154], [82, 111, 82, 169], [120, 126, 120, 184], [158, 111, 158, 169], [196, 96, 196, 154], [44, 125, 120, 155], [120, 155, 196, 125]]) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  // windows & door
  for (const [x, y] of [[56, 118], [96, 134], [134, 140], [172, 125]]) {
    glow(g, x + 7, y + 10, 30, 'rgba(255,175,70,0.85)');
    g.fillStyle = '#ffd47e'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y + (x < 120 ? 6 : -6)); g.lineTo(x + 14, y + (x < 120 ? 24 : 12)); g.lineTo(x, y + 18); g.fill();
  }
  // roof
  poly(g, '#7a3f30', [26, 98, 82, 34, 140, 66, 120, 134]);
  poly(g, '#552a22', [140, 66, 214, 98, 120, 134]);
  poly(g, '#8f4d38', [82, 34, 158, 16, 214, 98, 140, 66]);
  g.strokeStyle = 'rgba(30,12,8,0.35)'; g.lineWidth = 3;
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(26 + i * 14, 98 - i * 16); g.lineTo(120 + i * 5, 134 - i * 17); g.stroke(); }
  // chimney and banner
  poly(g, '#6c675e', [160, 30, 176, 34, 176, 62, 160, 54]);
  poly(g, '#4a331b', [80, 4, 85, 4, 85, 40, 80, 40]);
  poly(g, '#4f6f96', [85, 6, 122, 14, 112, 22, 122, 30, 85, 28]); dot(g, '#e3b84f', 98, 18, 4);
}

function torch(g: Ctx) {
  poly(g, '#4a331b', [9, 18, 15, 18, 13, 46, 11, 46]); poly(g, '#8a6a48', [7, 16, 17, 16, 15, 22, 9, 22]);
}

function banner(g: Ctx, color: string, emblem: (g: Ctx) => void) {
  poly(g, '#5a432e', [10, 4, 15, 4, 15, 92, 10, 92]); dot(g, '#e3b84f', 12.5, 5, 5);
  poly(g, color, [15, 10, 58, 14, 58, 46, 37, 40, 15, 46]);
  g.strokeStyle = '#f4e2b0'; g.lineWidth = 2.5; g.stroke();
  g.save(); g.translate(36, 27); g.fillStyle = g.strokeStyle = '#f4e2b0'; emblem(g); g.restore();
}
const EMBLEMS: Record<TroopKind, [string, (g: Ctx) => void]> = {
  infantry: ['#3f5f8a', (g) => { poly(g, '#f4e2b0', [-2, -12, 2, -12, 2, 8, -2, 8]); poly(g, '#f4e2b0', [-8, 4, 8, 4, 8, 7, -8, 7]); }],
  archer: ['#8a6630', (g) => { g.lineWidth = 3; g.beginPath(); g.arc(-3, 0, 11, -1.2, 1.2); g.stroke(); poly(g, '#f4e2b0', [-10, -1.5, 8, -1.5, 8, -5, 13, 0, 8, 5, 8, 1.5, -10, 1.5]); }],
  guardian: ['#5a6774', (g) => { poly(g, '#f4e2b0', [-9, -10, 9, -10, 8, 3, 0, 11, -8, 3]); }],
  mage: ['#5f3f8f', (g) => { poly(g, '#f4e2b0', [0, -12, 3, -3, 12, 0, 3, 3, 0, 12, -3, 3, -12, 0, -3, -3]); }],
};

export function makeTextures(scene: Phaser.Scene) {
  for (const k of Object.keys(TROOP_ART) as TroopKind[]) make(scene, `troop_${k}`, 64, 88, (g) => TROOP_ART[k](g, false));
  make(scene, 'troop_champion', 64, 88, (g) => TROOP_ART.infantry(g, true));
  for (const [k, a] of Object.entries(ENEMY_ART)) make(scene, `enemy_${k}`, a.w, a.h, a.draw);
  for (const k of Object.keys(TOWER_ART) as TowerKind[]) make(scene, towerKey(k), 120, 160, TOWER_ART[k]);
  make(scene, 'turret_arrow', 64, 40, (g) => { poly(g, '#6b4a2a', [6, 17, 44, 17, 44, 23, 6, 23]); g.strokeStyle = '#3f2c18'; g.lineWidth = 5; g.beginPath(); g.moveTo(34, 3); g.quadraticCurveTo(56, 20, 34, 37); g.stroke(); poly(g, '#dfe5ea', [44, 15, 60, 20, 44, 25]); });
  make(scene, 'turret_cannon', 64, 40, (g) => { poly(g, '#2e2d2a', [8, 10, 56, 13, 56, 27, 8, 30]); poly(g, '#55544e', [8, 10, 56, 13, 56, 18, 8, 18]); poly(g, '#b98a3a', [50, 11, 60, 11, 60, 29, 50, 29]); dot(g, '#2e2d2a', 12, 20, 11); });
  make(scene, 'hut', 240, 224, hut);
  make(scene, 'torch', 24, 48, torch);
  for (const [k, [c, e]] of Object.entries(EMBLEMS)) make(scene, `banner_${k}`, 64, 96, (g) => banner(g, c, e));

  // projectiles & particles
  make(scene, 'p_arrow', 44, 10, (g) => { poly(g, '#e8d9a8', [6, 4, 34, 4, 34, 6, 6, 6]); poly(g, '#ffffff', [32, 1, 44, 5, 32, 9]); poly(g, '#c9704a', [0, 0, 10, 4, 10, 6, 0, 10]); });
  make(scene, 'p_orb', 40, 40, (g) => { glow(g, 20, 20, 20, 'rgba(255,150,60,1)'); dot(g, '#fff0c0', 20, 20, 6); });
  make(scene, 'p_ball', 24, 24, (g) => { dot(g, '#25231f', 12, 12, 10); dot(g, '#77736a', 9, 9, 3.5); });
  make(scene, 'p_shard', 40, 20, (g) => { glow(g, 20, 10, 14, 'rgba(130,215,255,1)'); poly(g, '#e8faff', [6, 10, 22, 5, 36, 10, 22, 15]); });
  make(scene, 'p_hex', 40, 40, (g) => { glow(g, 20, 20, 20, 'rgba(90,255,180,1)'); dot(g, '#173f30', 20, 20, 6); });
  make(scene, 'p_spark', 24, 24, (g) => glow(g, 12, 12, 12, 'rgba(255,255,255,1)'));
  make(scene, 'glow', 128, 128, (g) => glow(g, 64, 64, 64, 'rgba(255,255,255,0.9)', 0.3));
  make(scene, 'soft', 128, 128, (g) => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  make(scene, 'shard', 12, 12, (g) => poly(g, '#ffffff', [6, 0, 12, 10, 0, 8]));
  make(scene, 'shadow', 64, 32, (g) => { g.translate(32, 16); g.scale(1, 0.5); const r = g.createRadialGradient(0, 0, 4, 0, 0, 30); r.addColorStop(0, 'rgba(0,0,0,0.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(-32, -32, 64, 64); });
  make(scene, 'ring', 128, 128, (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.stroke(); });
  make(scene, 'slash', 72, 72, (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(36, 36, 34, -1.3, 1.3); g.arc(20, 36, 34, 0.9, -0.9, true); g.closePath(); g.fill(); });
  make(scene, 'slot', 112, 64, (g) => {
    dot(g, 'rgba(20,18,12,0.35)', 56, 32, 50, 27);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const x = 56 + Math.cos(a) * 46, y = 32 + Math.sin(a) * 24; poly(g, i % 2 ? '#77705f' : '#8a8371', [x - 8, y, x - 2, y - 6, x + 8, y - 2, x + 3, y + 5, x - 5, y + 5]); }
  });
}
