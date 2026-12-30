// Tomb dressing: sarcophagi, guardian statues, carved wall panels,
// floor inlays and remains. All original designs, painted to canvases.
import { TILE, T, walkable } from './gen.js';
import { TAU } from './core.js';
import { SQUASH } from './ik.js';
import { shade, mix } from './art.js';

const TH = TILE * SQUASH;
const GOLD = 0xe2b44c;
const css = (c, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

function path(g, pts) {
  g.beginPath();
  pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
  g.closePath();
}

// a filled, shaded block face with a dark edge
function face(g, pts, color, light = 1.25, dark = 0.7) {
  const xs = pts.map((p) => p[0]);
  const gr = g.createLinearGradient(Math.min(...xs), 0, Math.max(...xs), 0);
  gr.addColorStop(0, css(shade(color, light)));
  gr.addColorStop(1, css(shade(color, dark)));
  g.fillStyle = gr;
  path(g, pts);
  g.fill();
  g.strokeStyle = 'rgba(10,6,4,0.7)';
  g.lineWidth = 1;
  g.stroke();
}

function shadow(g, x, y, rx, ry, a = 0.6) {
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, `rgba(0,0,0,${a})`);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  g.fillStyle = gr;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

// an invented script: eyes, suns, waves, birds-feet and bars
function glyph(g, x, y, s, rng) {
  g.beginPath();
  switch (rng.int(0, 5)) {
    case 0: g.arc(x, y, s * 0.45, 0, TAU); g.moveTo(x - s * 0.1, y); g.arc(x, y, s * 0.1, Math.PI, Math.PI * 3); break;
    case 1: for (let i = 0; i < 3; i++) { g.moveTo(x - s * 0.5, y - s * 0.3 + i * s * 0.3); g.lineTo(x - s * 0.2, y - s * 0.45 + i * s * 0.3); g.lineTo(x + s * 0.2, y - s * 0.2 + i * s * 0.3); g.lineTo(x + s * 0.5, y - s * 0.35 + i * s * 0.3); } break;
    case 2: g.moveTo(x - s * 0.5, y); g.quadraticCurveTo(x, y - s * 0.6, x + s * 0.5, y); g.quadraticCurveTo(x, y + s * 0.4, x - s * 0.5, y); g.moveTo(x, y + s * 0.2); g.lineTo(x - s * 0.2, y + s * 0.5); break;
    case 3: g.moveTo(x, y - s * 0.5); g.lineTo(x, y + s * 0.5); g.moveTo(x - s * 0.35, y - s * 0.2); g.lineTo(x + s * 0.35, y - s * 0.2); g.moveTo(x - s * 0.3, y + s * 0.5); g.lineTo(x + s * 0.3, y + s * 0.5); break;
    case 4: g.moveTo(x - s * 0.4, y + s * 0.4); g.lineTo(x, y - s * 0.45); g.lineTo(x + s * 0.4, y + s * 0.4); g.closePath(); break;
    default: g.rect(x - s * 0.35, y - s * 0.3, s * 0.7, s * 0.6); g.moveTo(x - s * 0.35, y); g.lineTo(x + s * 0.35, y);
  }
  g.stroke();
}

function carve(g, x, y, s, rng, stone) {
  const seed = rng.int(0, 1e6);
  for (const [dx, col] of [[1, css(shade(stone, 1.6), 0.8)], [0, 'rgba(20,10,4,0.75)']]) {
    let n = seed;
    const fixed = { int: (a, b) => a + (n % (b - a + 1)) };
    g.strokeStyle = col;
    g.lineWidth = 1.2;
    glyph(g, x + dx, y + dx, s, fixed);
    n = 0;
  }
}

// carvings laid over a finished wall face (y from TH to TH + wallH)
export function dressWall(g, kind, th, rng, wallH) {
  const top = TH + 2;
  const stone = shade(th.wallFace, 1.1);
  if (kind === 'niche') {
    g.fillStyle = 'rgba(8,4,2,0.85)';
    g.beginPath();
    g.moveTo(12, top + wallH - 4);
    g.lineTo(12, top + 11);
    g.arc(24, top + 11, 12, Math.PI, 0);
    g.lineTo(36, top + wallH - 4);
    g.fill();
    g.strokeStyle = css(shade(stone, 1.5));
    g.lineWidth = 2;
    g.stroke();
    // a golden funerary urn
    face(g, [[21, top + 12], [27, top + 12], [31, top + 20], [28, top + 29], [20, top + 29], [17, top + 20]], GOLD, 1.4, 0.55);
    face(g, [[20, top + 9], [28, top + 9], [27, top + 12], [21, top + 12]], shade(GOLD, 1.2));
  } else if (kind === 'relief') {
    // winged sun disc
    g.lineWidth = 1.4;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        g.strokeStyle = css(shade(GOLD, 1.1 - i * 0.14), 0.95);
        g.beginPath();
        g.moveTo(24 + side * 7, top + 10 + i * 3);
        g.quadraticCurveTo(24 + side * 15, top + 7 + i * 4, 24 + side * (23 - i * 2), top + 6 + i * 5);
        g.stroke();
      }
    }
    g.fillStyle = css(GOLD);
    g.beginPath();
    g.arc(24, top + 13, 7, 0, TAU);
    g.fill();
    g.fillStyle = css(0xb0342c);
    g.beginPath();
    g.arc(24, top + 13, 3.4, 0, TAU);
    g.fill();
    for (let col = 0; col < 3; col++) carve(g, 14 + col * 10, top + 27, 6, rng, stone);
  }
}

// a toppled clay jar with its pieces spilled around it
function amphora(g, x, y, rng) {
  shadow(g, x + 2, y + 3, 18, 8, 0.5);
  g.save();
  g.translate(x, y);
  g.rotate(rng.range(-0.5, 0.5));
  g.scale(rng.chance(0.5) ? -1 : 1, 1);
  const body = g.createLinearGradient(0, -7, 0, 7);
  body.addColorStop(0, '#d8945c');
  body.addColorStop(1, '#6e3418');
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(0, 0, 11, 6.5, 0, 0, TAU);
  g.fill();
  g.fillRect(9, -3, 6, 6);
  g.fillRect(14, -4.5, 2.5, 9);
  g.strokeStyle = css(GOLD, 0.8);
  g.lineWidth = 1.2;
  g.beginPath();
  g.ellipse(-1, 0, 3, 6.3, 0, -1.5, 1.5);
  g.stroke();
  g.fillStyle = '#2a1208';
  g.beginPath();
  g.moveTo(-11, -3);
  g.lineTo(-5, -1);
  g.lineTo(-8, 2);
  g.lineTo(-10, 3);
  g.fill();
  for (let i = 0; i < 4; i++) {
    g.fillStyle = css(rng.pick([0xb8673c, 0x8a4624]));
    g.fillRect(-18 + rng.range(-3, 3), rng.range(-6, 6), rng.range(2, 4.5), rng.range(1.5, 3));
  }
  g.restore();
}

// a golden festival mask, dropped long ago
function fallenMask(g, x, y, rng) {
  shadow(g, x + 1, y + 3, 12, 6, 0.5);
  g.save();
  g.translate(x, y);
  g.rotate(rng.range(-0.8, 0.8));
  face(g, [[-7, -7], [7, -7], [8, -1], [4, 5], [0, 7], [-4, 5], [-8, -1]], GOLD, 1.3, 0.6);
  g.fillStyle = '#1a0e06';
  g.fillRect(-5, -3, 3.4, 1.8);
  g.fillRect(1.6, -3, 3.4, 1.8);
  g.fillRect(-2, 2, 4, 1.2);
  g.fillStyle = css(0x2fd0c0);
  g.fillRect(-1.2, -6.4, 2.4, 2.4);
  g.restore();
}

// flat things painted onto the floor, which can all be walked over
export function dressFloor(g, level, th, rng) {
  const { w, h, tiles } = level;
  const open = (x, y) => x >= 0 && y >= 0 && x < w && y < h && walkable(tiles[y * w + x]);
  const sand = mix(th.floor, 0xd8b070, 0.55);

  for (const room of level.rooms) {
    const x = room.x * TILE + 8;
    const y = room.y * TH + 6;
    const rw = room.w * TILE - 16;
    const rh = room.h * TH - 12;
    // inlaid bronze border with a step-fret pattern
    g.strokeStyle = 'rgba(0,0,0,0.4)';
    g.lineWidth = 7;
    g.strokeRect(x, y, rw, rh);
    g.strokeStyle = css(GOLD, 0.34);
    g.lineWidth = 1.4;
    g.strokeRect(x - 3, y - 3, rw + 6, rh + 6);
    g.strokeRect(x + 3, y + 3, rw - 6, rh - 6);
    g.beginPath();
    for (let px = x + 6; px < x + rw - 18; px += 18) {
      for (const py of [y, y + rh]) {
        g.moveTo(px, py + 2);
        g.lineTo(px, py - 2);
        g.lineTo(px + 8, py - 2);
        g.lineTo(px + 8, py + 2);
        g.lineTo(px + 15, py + 2);
      }
    }
    g.stroke();

    // great sun medallion in the middle of some chambers
    if (rng.chance(0.55)) {
      g.save();
      g.translate((room.cx + 0.5) * TILE, (room.cy + 0.5) * TH);
      g.scale(1, SQUASH);
      for (const [r, col, a] of [[78, 0x000000, 0.28], [70, GOLD, 0.16], [56, 0x000000, 0.25], [34, 0x1f6a70, 0.3], [16, GOLD, 0.3]]) {
        g.fillStyle = css(col, a);
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
        g.fill();
      }
      g.strokeStyle = css(GOLD, 0.45);
      g.lineWidth = 1.6;
      for (const r of [78, 70, 56, 34]) {
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
        g.stroke();
      }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        const long = i % 2 ? 50 : 68;
        g.fillStyle = css(GOLD, 0.24);
        path(g, [[Math.cos(a - 0.11) * 34, Math.sin(a - 0.11) * 34], [Math.cos(a) * long, Math.sin(a) * long], [Math.cos(a + 0.11) * 34, Math.sin(a + 0.11) * 34]]);
        g.fill();
        carve(g, Math.cos(a + TAU / 32) * 63, Math.sin(a + TAU / 32) * 63, 8, rng, th.floor);
      }
      g.restore();
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!open(x, y) || tiles[y * w + x] === T.WATER) continue;
      const px = x * TILE;
      const py = y * TH;
      const up = !open(x, y - 1);
      const left = !open(x - 1, y);
      const right = !open(x + 1, y);
      // wind-blown sand banked against the walls
      if ((up || left || right) && rng.chance(0.45)) {
        const sx = left ? px + 4 : right ? px + TILE - 4 : px + rng.range(8, 40);
        const sy = up ? py + 6 : py + rng.range(8, 28);
        for (let i = 0; i < 4; i++) {
          const tone = shade(sand, rng.range(0.9, 1.15));
          const soft = g.createRadialGradient(0, 0, 0, 0, 0, 1);
          soft.addColorStop(0, css(tone, 0.34));
          soft.addColorStop(1, css(tone, 0));
          g.save();
          g.translate(sx + rng.range(-12, 12), sy + rng.range(-4, 4));
          g.scale(rng.range(16, 34), rng.range(6, 13));
          g.fillStyle = soft;
          g.fillRect(-1, -1, 2, 2);
          g.restore();
        }
        for (let i = 0; i < 24; i++) {
          g.fillStyle = css(shade(sand, rng.range(1.1, 1.6)), 0.5);
          g.fillRect(sx + rng.range(-20, 20), sy + rng.range(-9, 9), 1.3, 1);
        }
      }
      // cobwebs in the upper corners
      if (up && (left || right) && rng.chance(0.7)) {
        const ox = left ? px : px + TILE;
        const dir = left ? 1 : -1;
        g.strokeStyle = 'rgba(225,225,235,0.3)';
        g.lineWidth = 0.8;
        for (let i = 0; i <= 4; i++) {
          const a = (i / 4) * (Math.PI / 2);
          g.beginPath();
          g.moveTo(ox, py);
          g.lineTo(ox + Math.cos(a) * 36 * dir, py + Math.sin(a) * 27);
          g.stroke();
        }
        for (const r of [11, 20, 29]) {
          g.beginPath();
          g.ellipse(ox, py, r, r * SQUASH, 0, dir > 0 ? 0 : Math.PI / 2, dir > 0 ? Math.PI / 2 : Math.PI);
          g.stroke();
        }
      }
      const byWall = up || left || right;
      // spilled grave goods
      if (rng.chance(byWall ? 0.07 : 0.008)) {
        const sx = px + rng.range(12, 36);
        const sy = py + rng.range(10, 26);
        shadow(g, sx, sy + 3, 15, 7, 0.5);
        for (let i = 0; i < 26; i++) {
          const cx = sx + (rng() - rng()) * 16;
          const cy = sy + (rng() - rng()) * 8;
          g.fillStyle = css(shade(GOLD, 0.6));
          g.beginPath();
          g.ellipse(cx, cy + 1, 2.8, 1.8, 0, 0, TAU);
          g.fill();
          g.fillStyle = css(shade(GOLD, rng.range(0.9, 1.45)));
          g.beginPath();
          g.ellipse(cx, cy, 2.6, 1.6, 0, 0, TAU);
          g.fill();
        }
        g.fillStyle = css(rng.pick([0x30d0c0, 0xd04050, 0x5a80ff]));
        path(g, [[sx, sy - 7], [sx + 3, sy - 3], [sx, sy + 1], [sx - 3, sy - 3]]);
        g.fill();
      } else if (rng.chance(byWall ? 0.04 : 0.005)) {
        const sx = px + rng.range(14, 32);
        const sy = py + rng.range(10, 24);
        if (rng.chance(0.6)) amphora(g, sx, sy, rng);
        else fallenMask(g, sx, sy, rng);
      }
    }
  }
}
