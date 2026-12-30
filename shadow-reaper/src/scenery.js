// The world's art: flagstones, walls, columns, grass (painted once per level)
// and torches (redrawn every frame).
import { TILE, T, walkable } from './gen.js';
import { TAU, makeRng } from './core.js';
import { SQUASH } from './ik.js';
import { shade, mix } from './art.js';
import { dressFloor, dressWall } from './tomb.js';
import { ART } from './assets.js';
import { dressGround } from './ground.js';

const TH = TILE * SQUASH;
export const WALL_H = 34;
const css = (c, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

function shard(g, x, y, s, rng) {
  const a = rng.range(0, TAU);
  const pt = (d, r) => [x + Math.cos(a + d) * r, y + Math.sin(a + d) * r * SQUASH];
  g.beginPath();
  g.moveTo(...pt(0, s));
  g.lineTo(...pt(2.2, s * 0.8));
  g.lineTo(...pt(4.1, s * 0.6));
  g.closePath();
  g.fillStyle = css(rng.pick([0xb8673c, 0x9a5230, 0xc98a52]));
  g.fill();
  g.strokeStyle = 'rgba(30,12,4,0.65)';
  g.lineWidth = 1;
  g.stroke();
}

function blob(g, x, y, rx, ry, color, alpha) {
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, css(color, alpha));
  gr.addColorStop(1, css(color, 0));
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  g.fillStyle = gr;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

// The floor is baked as sharply as the largest safe texture size allows.
export function floorScale(level, quality) {
  return quality === 'low' ? 1 : Math.min(1.6, 4096 / (level.w * TILE));
}

export function paintFloor(level, th, k = 1) {
  const { w, h, tiles, seed } = level;
  const rng = makeRng(seed + 99);
  const c = canvas(w * TILE * k, (h * TH + 2) * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  g.fillStyle = '#07060d';
  g.fillRect(0, 0, w * TILE, h * TH + 2);
  const open = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (walkable(tiles[y * w + x]) || tiles[y * w + x] === T.PILLAR);

  // painted flagstones across every run of floor, tinted for the region
  const stones = g.createPattern(ART.floor, 'repeat');
  const span = TILE * 6;
  stones.setTransform(new DOMMatrix().scale(span / ART.floor.width, (span * SQUASH) / ART.floor.height));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!open(x, y)) continue;
      let end = x;
      while (open(end, y)) end++;
      const rect = [x * TILE, y * TH, (end - x) * TILE, TH + 0.6];
      g.fillStyle = stones;
      g.fillRect(...rect);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = css(th.tint);
      g.fillRect(...rect);
      g.globalCompositeOperation = 'source-over';
      x = end - 1;
    }
  }

  // large patches of damp, dust and moss break up the grid
  g.save();
  g.beginPath();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (open(x, y)) g.rect(x * TILE, y * TH, TILE + 1, TH + 1);
  g.clip();
  const spots = Math.floor((w * h) / 11);
  for (let i = 0; i < spots; i++) {
    const x = rng() * w * TILE;
    const y = rng() * h * TH;
    const r = rng.range(40, 130);
    const kind = rng();
    blob(g, x, y, r, r * SQUASH, kind < 0.45 ? 0x000000 : kind < 0.72 ? shade(th.floor, 1.9) : th.grass, kind < 0.45 ? rng.range(0.14, 0.3) : rng.range(0.06, 0.18));
  }
  g.restore();

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = tiles[y * w + x];
      if (!walkable(t) && t !== T.PILLAR) continue;
      const px = x * TILE;
      const py = y * TH;
      if (rng.chance(0.08)) {
        g.strokeStyle = 'rgba(0,0,0,0.5)';
        g.lineWidth = 1;
        g.beginPath();
        let cx = px + rng.range(8, 40);
        let cy = py + rng.range(6, 28);
        g.moveTo(cx, cy);
        for (let i = 0; i < 5; i++) g.lineTo((cx += rng.range(-9, 9)), (cy += rng.range(-5, 8)));
        g.stroke();
      }
      const byWall = !open(x - 1, y) || !open(x + 1, y) || !open(x, y - 1) || !open(x, y + 1);
      if (rng.chance(byWall ? 0.3 : 0.04)) {
        // rubble
        for (let i = 0; i < rng.range(2, 6); i++) {
          const rx = px + rng.range(4, TILE - 8);
          const ry = py + rng.range(4, TH - 6);
          const s = rng.range(1.6, 4.4);
          g.fillStyle = 'rgba(0,0,0,0.45)';
          g.beginPath();
          g.ellipse(rx + 1, ry + s * 0.6, s * 1.1, s * 0.55, 0, 0, TAU);
          g.fill();
          g.fillStyle = css(shade(th.wallFace, rng.range(0.9, 1.45)));
          g.beginPath();
          g.moveTo(rx - s, ry + s * 0.5);
          g.lineTo(rx - s * 0.3, ry - s * 0.6);
          g.lineTo(rx + s, ry);
          g.lineTo(rx + s * 0.5, ry + s * 0.6);
          g.fill();
        }
      }
      if (rng.chance(byWall ? 0.34 : 0.09)) {
        // tufts in the seams
        const bx = px + rng.range(6, TILE - 10);
        const by = py + rng.range(8, TH - 4);
        g.lineWidth = 1.2;
        for (let i = 0; i < 9; i++) {
          g.strokeStyle = css(shade(th.grass, rng.range(1.1, 2)), 0.8);
          g.beginPath();
          g.moveTo(bx + rng.range(-5, 5), by);
          g.lineTo(bx + rng.range(-8, 8), by - rng.range(3, 8));
          g.stroke();
        }
      }
      if (t === T.WATER) {
        const gr = g.createLinearGradient(0, py, 0, py + TH);
        gr.addColorStop(0, css(shade(th.water, 1.25), 0.95));
        gr.addColorStop(1, css(shade(th.water, 0.75), 0.95));
        g.fillStyle = gr;
        g.fillRect(px, py, TILE + 1, TH + 1);
        g.strokeStyle = 'rgba(180,210,255,0.2)';
        g.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
          g.beginPath();
          g.ellipse(px + rng.range(8, 40), py + rng.range(6, TH - 6), rng.range(5, 13), rng.range(1.5, 3.5), 0, rng.range(0, 3), rng.range(3.5, 6));
          g.stroke();
        }
        // each shore: darker water under the edge, then a worn stone lip
        const shore = (dx, dy) => tiles[(y + dy) * w + x + dx] !== T.WATER;
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          if (!shore(dx, dy)) continue;
          const flat = dy !== 0;
          const deep = flat ? 14 : 16;
          const ex = dx > 0 ? px + TILE : px;
          const ey = dy > 0 ? py + TH : py;
          const fade = g.createLinearGradient(ex, ey, ex - dx * deep, ey - dy * deep);
          fade.addColorStop(0, 'rgba(0,0,0,0.55)');
          fade.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = fade;
          g.fillRect(dx > 0 ? ex - deep : px, dy > 0 ? ey - deep : py, flat ? TILE : deep, flat ? deep : TH);
          for (let n = 0; n < 4; n++) {
            const u = (n + 0.5) / 4;
            const sx = flat ? px + u * TILE : ex;
            const sy = flat ? ey : py + u * TH;
            const rx = flat ? rng.range(6, 8.5) : rng.range(3.5, 5);
            const ry = flat ? rng.range(3, 4.2) : rng.range(4.5, 6);
            g.fillStyle = css(shade(th.wallFace, rng.range(0.85, 1.25)));
            g.beginPath();
            g.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = 'rgba(0,0,0,0.5)';
            g.lineWidth = 1;
            g.stroke();
          }
        }
      }
      // brittle pottery shards: noisy underfoot
      if (t === T.BONES) {
        for (let i = 0; i < 9; i++) shard(g, px + rng.range(8, TILE - 8), py + rng.range(6, TH - 6), rng.range(3, 7), rng);
      }
      if (t === T.GRASS) blob(g, px + TILE / 2, py + TH / 2, TILE * 0.8, TH * 0.8, th.grass, 0.75);
      // contact shadows where floor meets wall
      if (y > 0 && tiles[(y - 1) * w + x] === T.WALL) {
        const gr = g.createLinearGradient(0, py, 0, py + 18);
        gr.addColorStop(0, 'rgba(0,0,0,0.65)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(px, py, TILE, 18);
      }
      for (const [side, edge] of [[-1, px], [1, px + TILE]]) {
        if (tiles[y * w + x + side] !== T.WALL) continue;
        const gr = g.createLinearGradient(edge, 0, edge - side * 12, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0.5)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(side < 0 ? px : px + TILE - 12, py, 12, TH);
      }
    }
  }

  dressFloor(g, level, th, rng);
  dressGround(g, level);

  // ritual circles
  for (const room of level.rooms) {
    if (!rng.chance(0.45)) continue;
    g.save();
    g.translate(room.spot.x, room.spot.y * SQUASH);
    g.scale(1, SQUASH);
    blob(g, 0, 0, 70, 70, th.mote, 0.09);
    for (const [width, alpha] of [[5, 0.05], [1.6, 0.24]]) {
      g.strokeStyle = css(th.mote, alpha);
      g.lineWidth = width;
      for (const r of [34, 52, 58]) {
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
        g.stroke();
      }
      g.beginPath();
      for (let i = 0; i <= 5; i++) {
        const a = (i * 2 * TAU) / 5;
        g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 52, Math.sin(a) * 52);
      }
      g.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      g.beginPath();
      g.moveTo(Math.cos(a) * 52, Math.sin(a) * 52);
      g.lineTo(Math.cos(a) * 58, Math.sin(a) * 58);
      g.stroke();
    }
    g.restore();
  }
  return c;
}

// Walls are painted at twice their world size so the stonework stays crisp.
export const WALL_SCALE = 0.5;

export function paintWall(kind, v, th) {
  const rng = makeRng(31 * v + kind.length);
  const c = canvas(TILE * 2, (TH + WALL_H) * 2);
  const g = c.getContext('2d');
  g.scale(2, 2);
  const art = kind === 'glyphs' ? ART.wallCarved : ART.wallPlain;
  const piece = (art.height * TILE) / WALL_H;
  g.drawImage(art, (v % 3) * piece, 0, piece, art.height, 0, TH, TILE, WALL_H);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = css(shade(th.tint, 0.92));
  g.fillRect(0, TH, TILE, WALL_H);
  g.globalCompositeOperation = 'source-over';
  const gr = g.createLinearGradient(0, TH, 0, TH + WALL_H);
  gr.addColorStop(0, 'rgba(255,255,255,0.05)');
  gr.addColorStop(0.55, 'rgba(0,0,0,0.05)');
  gr.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = gr;
  g.fillRect(0, TH, TILE, WALL_H);

  // cap stones, cut from the floor painting and shaded down
  const f = ART.floor;
  g.drawImage(f, rng.range(0, f.width * 0.8), rng.range(0, f.height * 0.8), f.width / 6, f.height / 6, 0, 0, TILE, TH);
  g.fillStyle = css(th.wallTop, 0.76);
  g.fillRect(0, 0, TILE, TH);
  g.fillStyle = css(shade(th.wallFace, 1.35), 0.85);
  g.fillRect(0, TH - 3, TILE, 2.4);
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, TH - 0.6, TILE, 2.2);
  if (rng.chance(0.3)) {
    g.fillStyle = css(shade(th.grass, 1.35), 0.9);
    for (let i = 0; i < 28; i++) g.fillRect(rng.range(0, 46), TH - 3 + Math.pow(rng(), 2) * 24, 2, rng.range(2, 4));
  }
  if (kind !== 'glyphs') dressWall(g, kind, th, rng, WALL_H);
  if (kind === 'banner') {
    const cloth = mix(th.mote, th.wallTop, 0.68);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(15, TH + 1, 22, WALL_H - 6);
    g.fillStyle = css(cloth);
    g.beginPath();
    g.moveTo(13, TH - 1);
    g.lineTo(34, TH - 1);
    g.lineTo(34, TH + WALL_H - 5);
    g.lineTo(23.5, TH + WALL_H - 11);
    g.lineTo(13, TH + WALL_H - 5);
    g.fill();
    g.strokeStyle = css(shade(th.mote, 0.8), 0.9);
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(23.5, TH + 6);
    g.lineTo(28, TH + 13);
    g.lineTo(23.5, TH + 20);
    g.lineTo(19, TH + 13);
    g.closePath();
    g.stroke();
    g.fillStyle = css(0xb89a5c);
    g.fillRect(10, TH - 2, 27, 2.4);
  }
  if (kind === 'secret') {
    g.strokeStyle = 'rgba(190,150,255,0.7)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(18, TH + 2);
    g.lineTo(26, TH + 12);
    g.lineTo(20, TH + 22);
    g.lineTo(28, TH + 33);
    g.stroke();
  }
  return c;
}

export function paintGrass(v, th) {
  const rng = makeRng(77 + v);
  const c = canvas(TILE, 30);
  const g = c.getContext('2d');
  g.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const x = rng.range(4, TILE - 4);
    const base = rng.range(22, 30);
    const tall = rng.range(8, 19) * (1 - (Math.abs(x - TILE / 2) / TILE) * 0.6);
    const lean = rng.range(-8, 8);
    const tone = shade(th.grass, rng.range(0.9, 2));
    const gr = g.createLinearGradient(0, base, 0, base - tall);
    gr.addColorStop(0, css(shade(tone, 0.6), 0.95));
    gr.addColorStop(1, css(shade(tone, 1.25), 0.95));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - 1.6, base);
    g.quadraticCurveTo(x + lean * 0.2, base - tall * 0.7, x + lean, base - tall);
    g.quadraticCurveTo(x + lean * 0.4 + 1.5, base - tall * 0.5, x + 1.6, base);
    g.fill();
  }
  return c;
}

// iron post or brazier, with a layered flame that never repeats exactly
export function drawTorch(solid, flame, t, time, color) {
  const x = t.x;
  const y = t.y * SQUASH;
  const top = y - (t.brazier ? 15 : 31);
  solid.ellipse(x, y, t.brazier ? 13 : 7, t.brazier ? 7 : 4).fill({ color: 0x000000, alpha: 0.5 });
  if (t.brazier) {
    for (const dx of [-9, 0, 9]) solid.moveTo(x + dx, y + (dx ? -1 : 3)).lineTo(x + dx * 0.5, top + 3).stroke({ width: 2.4, color: 0x2a2026, cap: 'round' });
    solid.poly([x - 12, top - 1, x + 12, top - 1, x + 7, top + 7, x - 7, top + 7]).fill(0x3b2d34).stroke({ width: 1, color: 0x0c080c });
  } else {
    solid.moveTo(x, y).lineTo(x, top + 2).stroke({ width: 3.6, color: 0x20181e, cap: 'round' });
    solid.moveTo(x - 1, y - 2).lineTo(x - 1, top + 4).stroke({ width: 1, color: 0x6a545c });
    solid.poly([x - 6, top - 1, x + 6, top - 1, x + 3, top + 6, x - 3, top + 6]).fill(0x3b2d34).stroke({ width: 1, color: 0x0c080c });
  }
  solid.ellipse(x, top - 1, t.brazier ? 12 : 6, t.brazier ? 4 : 2.2).fill(0x6a5058);
  if (!t.lit) return top;
  const size = t.brazier ? 1.45 : 1;
  const tongue = (dx, w, h, phase, col, alpha) => {
    const f = 1 + Math.sin(time * 11 + phase + x) * 0.16 + Math.sin(time * 17 + phase * 2 + y) * 0.08;
    const sway = Math.sin(time * 7 + phase + y) * 2.4 * size;
    const bx = x + dx * size;
    const by = top - 2;
    flame.moveTo(bx - w * size, by)
      .bezierCurveTo(bx - w * size * 1.15, by - h * f * size * 0.45, bx + sway * 0.4 - 1, by - h * f * size * 0.6, bx + sway, by - h * f * size)
      .bezierCurveTo(bx + sway * 0.4 + 2, by - h * f * size * 0.55, bx + w * size * 1.15, by - h * f * size * 0.4, bx + w * size, by)
      .bezierCurveTo(bx + w * size * 0.5, by + 3 * size, bx - w * size * 0.5, by + 3 * size, bx - w * size, by)
      .fill({ color: col, alpha });
  };
  tongue(-2.4, 3.4, 13, 1.7, shade(color, 0.75), 0.75);
  tongue(2.6, 3.2, 11, 4.1, shade(color, 0.75), 0.75);
  tongue(0, 5.2, 20, 0, color, 0.92);
  tongue(0, 3.2, 13, 2.4, mix(color, 0xffe27a, 0.65), 0.95);
  tongue(0, 1.8, 7, 5.3, 0xfff6d8, 1);
  return top;
}
