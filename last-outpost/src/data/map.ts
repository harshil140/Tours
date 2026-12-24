import type { Lane } from '../core/types';

export const WORLD = { w: 1400, h: 780 };
export const HUT = { x: 700, y: 405 };

export interface Ellipse { x: number; y: number; rx: number; ry: number }
/** Impassable terrain. The gaps between these form the four approaches. */
export const OBSTACLES: (Ellipse & { kind: 'hill' | 'grove' | 'rocks' })[] = [
  { x: 320, y: 140, rx: 165, ry: 92, kind: 'hill' },
  { x: 1070, y: 125, rx: 160, ry: 85, kind: 'grove' },
  { x: 305, y: 660, rx: 165, ry: 88, kind: 'grove' },
  { x: 1095, y: 655, rx: 150, ry: 92, kind: 'hill' },
  { x: 120, y: 190, rx: 80, ry: 48, kind: 'rocks' },
  { x: 1290, y: 605, rx: 85, ry: 50, kind: 'rocks' },
];

/** Spawn segments just beyond the visible edge. */
export const SPAWNS: Record<Lane, { x1: number; y1: number; x2: number; y2: number }> = {
  north: { x1: 590, y1: -20, x2: 830, y2: -20 },
  east: { x1: 1425, y1: 300, x2: 1425, y2: 500 },
  south: { x1: 580, y1: 805, x2: 820, y2: 805 },
  west: { x1: -25, y1: 310, x2: -25, y2: 510 },
};

export const SLOTS: { x: number; y: number }[] = [
  { x: 592, y: 283 }, { x: 815, y: 290 }, { x: 912, y: 388 }, { x: 858, y: 512 },
  { x: 732, y: 560 }, { x: 570, y: 525 }, { x: 488, y: 425 }, { x: 706, y: 248 },
];

export const DEFAULT_RALLY = {
  infantry: { x: 700, y: 180 }, archer: { x: 622, y: 345 },
  guardian: { x: 990, y: 415 }, mage: { x: 795, y: 385 },
};
