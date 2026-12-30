// Painting toolkit for characters. Everything draws in two passes: pass 0 lays
// down one continuous silhouette rim, pass 1 paints shaded surfaces over it.
import { clamp } from './core.js';

export const EDGE = 0x0a0712;

export function shade(c, k) {
  const r = clamp(((c >> 16) & 255) * k, 0, 255) | 0;
  const g = clamp(((c >> 8) & 255) * k, 0, 255) | 0;
  const b = clamp((c & 255) * k, 0, 255) | 0;
  return (r << 16) | (g << 8) | b;
}

export function mix(a, b, t) {
  const ch = (s) => ((((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) | 0) << s;
  return ch(16) | ch(8) | ch(0);
}

export const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

// convex outline of projected 3D points: correct from every viewing angle
export function hull(points) {
  if (points.length < 4) return points;
  const p = points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list) => {
    const out = [];
    for (const q of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return half(p).concat(half(p.reverse()));
}

const flat = (pts) => pts.flatMap((p) => [p.x, p.y]);

export class Pen {
  constructor(g, S, rimColor, rimWidth) {
    this.g = g;
    this.S = S;
    this.rimColor = rimColor;
    this.rim = rimWidth * S;
    this.pass = 0;
  }

  // solid surface; returns false during the silhouette pass
  solid(pts, color, edge = EDGE, width = 0.7) {
    const f = flat(pts);
    if (!this.pass) {
      this.g.poly(f).fill(this.rimColor).stroke({ width: this.rim, color: this.rimColor, join: 'round' });
      return false;
    }
    this.g.poly(f).fill(color);
    if (width) this.g.poly(f).stroke({ width, color: edge, join: 'round' });
    return true;
  }

  // painted detail, never part of the silhouette
  flat(pts, color, alpha = 1) {
    if (this.pass) this.g.poly(flat(pts)).fill({ color, alpha });
  }

  line(pts, width, color, alpha = 1) {
    if (!this.pass) return;
    this.g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) this.g.lineTo(pts[i].x, pts[i].y);
    this.g.stroke({ width: width * this.S, color, alpha, cap: 'round', join: 'round' });
  }

  dot(p, r, color, alpha = 1) {
    if (this.pass) this.g.circle(p.x, p.y, r * this.S).fill({ color, alpha });
  }

  glow(p, r, color) {
    if (!this.pass) return;
    this.g.circle(p.x, p.y, r * 2.4 * this.S).fill({ color, alpha: 0.14 });
    this.g.circle(p.x, p.y, r * 1.5 * this.S).fill({ color, alpha: 0.28 });
    this.g.circle(p.x, p.y, r * this.S).fill(color);
  }

  // hull surface with a soft highlight toward the upper left and shade below
  volume(points, color, edge = EDGE) {
    const h = hull(points);
    if (!this.solid(h, color, edge)) return h;
    let cx = 0;
    let cy = 0;
    let top = Infinity;
    let left = Infinity;
    let bottom = -Infinity;
    let right = -Infinity;
    for (const p of h) {
      cx += p.x / h.length;
      cy += p.y / h.length;
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y);
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
    }
    const toward = (x, y, k) => h.map((p) => ({ x: p.x + (x - p.x) * k, y: p.y + (y - p.y) * k }));
    this.flat(toward(cx + (right - cx) * 0.9, cy + (bottom - cy) * 0.8, 0.4), shade(color, 0.62), 0.7);
    this.flat(toward(cx + (left - cx) * 0.55, cy + (top - cy) * 0.6, 0.55), shade(color, 1.34), 0.6);
    return h;
  }

  // tapered, muscled limb segment: widths at root, belly and end
  limb(a, b, w0, w1, w2, color, belly = 0.34) {
    const S = this.S;
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    let nx = -dy;
    let ny = dx;
    if (nx * -0.7 + ny * -0.7 < 0) { nx = -nx; ny = -ny; } // n faces the light
    const at = (t, w, side) => ({ x: a.x + dx * len * t + nx * (w * S / 2) * side, y: a.y + dy * len * t + ny * (w * S / 2) * side });
    const cap = (t, w, dir) => ({ x: a.x + dx * (len * t + dir * w * S * 0.32), y: a.y + dy * (len * t + dir * w * S * 0.32) });
    const lit = [at(0, w0, 1), at(belly, w1, 1), at(1, w2, 1)];
    const dark = [at(0, w0, -1), at(belly, w1, -1), at(1, w2, -1)];
    const outline = [cap(0, w0, -1), ...lit, cap(1, w2, 1), dark[2], dark[1], dark[0]];
    if (!this.solid(outline, color)) return;
    this.flat([at(0, w0, -0.1), at(belly, w1, -0.1), at(1, w2, -0.1), dark[2], dark[1], dark[0]], shade(color, 0.62), 0.85);
    this.line([at(0.08, w0, 0.6), at(belly, w1, 0.64), at(0.9, w2, 0.55)], 0.8, shade(color, 1.75), 0.75);
  }
}
