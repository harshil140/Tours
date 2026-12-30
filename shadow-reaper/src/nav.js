// Collision, line of sight and A* pathfinding over the tile grid.
import { TILE, T, walkable, opaque } from './gen.js';

export class Nav {
  constructor(level) {
    this.level = level;
    this.w = level.w;
    this.h = level.h;
    const n = level.w * level.h;
    this.g = new Float32Array(n);
    this.from = new Int32Array(n);
    this.mark = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.run = 0;
  }

  tile(x, y) {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return T.WALL;
    return this.level.tiles[ty * this.w + tx];
  }

  passable(x, y, isPlayer) {
    const t = this.tile(x, y);
    return walkable(t) && (isPlayer || t !== T.SECRET);
  }

  fits(x, y, r, isPlayer) {
    return (
      this.passable(x - r, y - r, isPlayer) && this.passable(x + r, y - r, isPlayer) &&
      this.passable(x - r, y + r, isPlayer) && this.passable(x + r, y + r, isPlayer)
    );
  }

  // axis-separated sweep with substeps so fast moves cannot tunnel
  move(ent, dx, dy, isPlayer = false) {
    const r = ent.radius;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8));
    let hit = false;
    for (let i = 0; i < steps; i++) {
      if (dx) {
        if (this.fits(ent.x + dx / steps, ent.y, r, isPlayer)) ent.x += dx / steps;
        else {
          hit = true;
          // corner assist: slide around edges instead of snagging
          for (const s of [-1, 1]) {
            if (!dy && this.fits(ent.x + dx / steps, ent.y + s * 9, r, isPlayer)) {
              if (this.fits(ent.x, ent.y + s * 1.5, r, isPlayer)) ent.y += s * 1.5;
              break;
            }
          }
        }
      }
      if (dy) {
        if (this.fits(ent.x, ent.y + dy / steps, r, isPlayer)) ent.y += dy / steps;
        else {
          hit = true;
          for (const s of [-1, 1]) {
            if (!dx && this.fits(ent.x + s * 9, ent.y + dy / steps, r, isPlayer)) {
              if (this.fits(ent.x + s * 1.5, ent.y, r, isPlayer)) ent.x += s * 1.5;
              break;
            }
          }
        }
      }
    }
    return hit;
  }

  los(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.ceil(d / 12);
    for (let i = 1; i < n; i++) {
      const k = i / n;
      if (opaque(this.tile(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k))) return false;
    }
    return true;
  }

  // distance along a ray until an opaque tile
  ray(x, y, a, max) {
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    for (let d = 6; d < max; d += 6) {
      if (opaque(this.tile(x + cx * d, y + cy * d))) return d;
    }
    return max;
  }

  walkLine(x0, y0, x1, y1, r) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.ceil(d / 10);
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      if (!this.fits(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, r, false)) return false;
    }
    return true;
  }

  // nearest standable point to a target (used for teleport destinations)
  snap(x, y, r, isPlayer = true) {
    if (this.fits(x, y, r, isPlayer)) return { x, y };
    for (let d = 8; d <= 56; d += 8) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const px = x + Math.cos(a) * d;
        const py = y + Math.sin(a) * d;
        if (this.fits(px, py, r, isPlayer)) return { x: px, y: py };
      }
    }
    return null;
  }

  path(sx, sy, tx, ty, maxNodes = 1400) {
    const w = this.w;
    const tiles = this.level.tiles;
    const s = Math.floor(sy / TILE) * w + Math.floor(sx / TILE);
    const goal = Math.floor(ty / TILE) * w + Math.floor(tx / TILE);
    const ok = (i) => walkable(tiles[i]) && tiles[i] !== T.SECRET;
    if (goal < 0 || goal >= tiles.length || !ok(goal)) return null;
    if (s === goal) return [{ x: tx, y: ty }];
    const run = ++this.run;
    const gx = goal % w;
    const gy = (goal / w) | 0;
    const heur = (i) => {
      const dx = Math.abs((i % w) - gx);
      const dy = Math.abs(((i / w) | 0) - gy);
      return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
    };
    const heap = [];
    const push = (i, f) => {
      let c = heap.length;
      heap.push([f, i]);
      while (c > 0) {
        const p = (c - 1) >> 1;
        if (heap[p][0] <= f) break;
        heap[c] = heap[p];
        c = p;
      }
      heap[c] = [f, i];
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        let c = 0;
        for (;;) {
          let k = c * 2 + 1;
          if (k >= heap.length) break;
          if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
          if (heap[k][0] >= last[0]) break;
          heap[c] = heap[k];
          c = k;
        }
        heap[c] = last;
      }
      return top[1];
    };
    this.g[s] = 0;
    this.mark[s] = run;
    this.from[s] = -1;
    push(s, heur(s));
    let n = 0;
    while (heap.length && n++ < maxNodes) {
      const i = pop();
      if (this.closed[i] === run) continue;
      this.closed[i] = run;
      if (i === goal) {
        const pts = [];
        for (let k = i; k !== s; k = this.from[k]) pts.push({ x: ((k % w) + 0.5) * TILE, y: (((k / w) | 0) + 0.5) * TILE });
        pts.reverse();
        if (pts.length) pts[pts.length - 1] = { x: tx, y: ty };
        return pts;
      }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const j = i + dy * w + dx;
          if (j < 0 || j >= tiles.length || !ok(j)) continue;
          if (dx && dy && (!ok(i + dx) || !ok(i + dy * w))) continue;
          const g = this.g[i] + (dx && dy ? 1.414 : 1);
          if (this.mark[j] !== run || g < this.g[j]) {
            this.mark[j] = run;
            this.g[j] = g;
            this.from[j] = i;
            push(j, g + heur(j));
          }
        }
      }
    }
    return null;
  }
}
