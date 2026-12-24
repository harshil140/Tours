import type { Lane } from '../core/types';

/** Portrait battlefield: fills a phone held upright. */
export const WORLD = { w: 720, h: 1200 };
export const HUT = { x: 360, y: 610 };

export interface Ellipse { x: number; y: number; rx: number; ry: number }
/** Impassable terrain. The gaps between these form the four approaches. */
export const OBSTACLES: (Ellipse & { kind: 'hill' | 'grove' | 'rocks' })[] = [
  { x: 70, y: 150, rx: 140, ry: 110, kind: 'hill' },
  { x: 645, y: 230, rx: 130, ry: 175, kind: 'grove' },
  { x: 75, y: 960, rx: 140, ry: 180, kind: 'grove' },
  { x: 655, y: 1090, rx: 130, ry: 105, kind: 'hill' },
  { x: 35, y: 640, rx: 80, ry: 70, kind: 'rocks' },
  { x: 690, y: 540, rx: 80, ry: 70, kind: 'rocks' },
];

/**
 * Spawn segments just beyond the visible edge. The side approaches enter high on the left
 * and low on the right, so their march is long enough on a narrow screen.
 */
export const SPAWNS: Record<Lane, { x1: number; y1: number; x2: number; y2: number }> = {
  north: { x1: 260, y1: -20, x2: 460, y2: -20 },
  east: { x1: 745, y1: 760, x2: 745, y2: 900 },
  south: { x1: 260, y1: 1220, x2: 460, y2: 1220 },
  west: { x1: -25, y1: 310, x2: -25, y2: 450 },
};

export const SLOTS: { x: number; y: number }[] = [
  { x: 248, y: 492 }, { x: 475, y: 494 }, { x: 560, y: 620 }, { x: 492, y: 746 },
  { x: 360, y: 804 }, { x: 228, y: 746 }, { x: 160, y: 620 }, { x: 362, y: 420 },
];

export const DEFAULT_RALLY = {
  infantry: { x: 360, y: 295 }, archer: { x: 268, y: 575 },
  guardian: { x: 540, y: 790 }, mage: { x: 458, y: 590 },
};
