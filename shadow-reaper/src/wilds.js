// The Moonlit Wildwood: an outdoor region painted in code. Layered soil and turf,
// trails, ponds, trees, boulders, tall grass and hiding bushes.
import { TILE, T, walkable } from './gen.js';
import { TAU, makeRng } from './core.js';
import { SQUASH } from './ik.js';
import { dressGround } from './ground.js';

const TH = TILE * SQUASH;

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

// smooth value noise, 0..1
function noise(seed) {
  const at = (x, y) => {
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = s(x - xi), v = s(y - yi);
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
}

function disc(g, x, y, rx, ry, color, rot = 0) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fill();
}

function soft(g, x, y, rx, ry, rgb, a) {
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  g.fillStyle = gr;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

export function paintWildFloor(level, th, k) {
  const { w, h, tiles, seed } = level;
  const rng = makeRng(seed + 99);
  const n1 = noise(seed), n2 = noise(seed + 1);
  const W = w * TILE, H = h * TH + 2;
  const c = canvas(W * k, H * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? tiles[y * w + x] : T.WALL);
  const trail = new Set(level.trail);

  // soil, moss and turf blended by noise, painted small and smoothed up
  const STEP = 4;
  const base = canvas(W / STEP, H / STEP);
  const bg = base.getContext('2d');
  const img = bg.createImageData(base.width, base.height);
  const stops = [[62, 48, 34], [74, 66, 40], [58, 84, 42], [44, 92, 50], [66, 110, 54]];
  for (let y = 0; y < base.height; y++) {
    for (let x = 0; x < base.width; x++) {
      const wx = x * STEP, wy = (y * STEP) / SQUASH;
      const v = Math.min(0.999, Math.max(0, (n1(wx / 190, wy / 190) * 0.65 + n2(wx / 55, wy / 55) * 0.35 - 0.25) * 2)) * (stops.length - 1);
      const i = Math.floor(v), f = v - i, grain = 0.86 + n2(wx / 9, wy / 9) * 0.28;
      for (let j = 0; j < 3; j++) img.data[(y * base.width + x) * 4 + j] = (stops[i][j] * (1 - f) + stops[i + 1][j] * f) * grain;
      img.data[(y * base.width + x) * 4 + 3] = 255;
    }
  }
  bg.putImageData(img, 0, 0);
  g.drawImage(base, 0, 0, base.width * STEP, base.height * STEP);

  // trails: packed earth with a ragged edge and scattered stones
  for (const i of trail) {
    const x = i % w, y = Math.floor(i / w);
    for (let n = 0; n < 4; n++) soft(g, (x + rng.range(0.15, 0.85)) * TILE, (y + rng.range(0.15, 0.85)) * TH, rng.range(20, 38), rng.range(15, 28), '122,96,66', 0.5);
  }
  const stone = (x, y, s) => {
    disc(g, x + 1, y + s * 0.45, s * 1.15, s * 0.6, 'rgba(0,0,0,0.45)');
    const t = rng.int(88, 140);
    disc(g, x, y, s, s * 0.68, `rgb(${t},${t},${t - 8})`, rng.range(-0.5, 0.5));
    disc(g, x - s * 0.25, y - s * 0.22, s * 0.5, s * 0.3, 'rgba(215,225,235,0.35)');
  };
  for (const i of trail) {
    const x = i % w, y = Math.floor(i / w);
    for (let n = 0; n < 3; n++) stone((x + rng()) * TILE, (y + rng()) * TH, rng.range(1.2, 3.6));
  }

  // turf: thousands of blades, batched by colour
  const tones = ['#2c5a30', '#3b7038', '#4f8a42', '#6aa04c', '#8ab45a', '#a3a35a'];
  const paths = tones.map(() => new Path2D());
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = get(x, y);
      if (t === T.WALL || t === T.WATER) continue;
      const clumps = trail.has(y * w + x) ? 1 : t === T.GRASS || t === T.BUSH ? 9 : 2 + Math.floor(n1((x * TILE) / 150, (y * TILE) / 150) * 5);
      for (let n = 0; n < clumps; n++) {
        const bx = (x + rng()) * TILE, by = (y + rng()) * TH;
        const p = paths[Math.min(5, Math.floor(n2(bx / 80, by / 80) * 5) + rng.int(0, 1))];
        for (let b = 0; b < 5; b++) {
          const dx = rng.range(-5, 5), tall = rng.range(3, 9);
          p.moveTo(bx + dx * 0.4, by);
          p.quadraticCurveTo(bx + dx * 0.6, by - tall * 0.7, bx + dx, by - tall);
        }
      }
    }
  }
  g.lineWidth = 1.15;
  g.lineCap = 'round';
  tones.forEach((tone, i) => { g.strokeStyle = tone; g.stroke(paths[i]); });

  // wildflowers, fallen leaves, loose stones and roots
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = get(x, y);
      if (!walkable(t) || t === T.WATER) continue;
      const px = () => (x + rng()) * TILE, py = () => (y + rng()) * TH;
      if (!trail.has(y * w + x) && rng.chance(0.1)) {
        const petal = rng.pick(['#e9e3ff', '#b79cff', '#ffd978', '#8fd8ff', '#ff9fb8']);
        const cx = px(), cy = py();
        for (let n = 0; n < rng.int(3, 7); n++) {
          const fx = cx + rng.range(-11, 11), fy = cy + rng.range(-7, 7);
          for (let q = 0; q < 5; q++) disc(g, fx + Math.cos((q / 5) * TAU) * 1.7, fy + Math.sin((q / 5) * TAU) * 1.2, 1.3, 1, petal);
          disc(g, fx, fy, 1, 0.8, '#ffb030');
        }
      }
      if (rng.chance(0.3)) disc(g, px(), py(), rng.range(2, 4.2), rng.range(1, 2), rng.pick(['#8a6a2c', '#a4521f', '#6e7a2a', '#c08a32']), rng.range(0, 3));
      if (rng.chance(0.1)) stone(px(), py(), rng.range(2, 6));
      if (rng.chance(0.03)) {
        g.strokeStyle = 'rgba(52,34,20,0.8)';
        g.lineWidth = rng.range(2, 4);
        g.beginPath();
        const sx = px(), sy = py();
        g.moveTo(sx, sy);
        g.bezierCurveTo(sx + 14, sy - 10, sx + 24, sy + 10, sx + rng.range(30, 52), sy + rng.range(-8, 8));
        g.stroke();
      }
    }
  }

  // ponds: deep water inside a ring of wet stones, with lily pads
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (get(x, y) !== T.WATER) continue;
      const cx = (x + 0.5) * TILE, cy = (y + 0.5) * TH;
      disc(g, cx, cy, TILE * 0.72, TH * 0.72, '#123c46');
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (get(x, y) !== T.WATER) continue;
      const cx = (x + 0.5) * TILE, cy = (y + 0.5) * TH;
      soft(g, cx, cy, TILE * 0.7, TH * 0.6, '6,20,34', 0.75);
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        if (get(x + dx, y + dy) === T.WATER) continue;
        for (let s = -0.4; s <= 0.4; s += 0.27) stone(cx + dx * TILE * 0.54 + (dy ? s * TILE : 0), cy + dy * TH * 0.56 + (dx ? s * TH : 0), rng.range(4.5, 8));
      }
      g.strokeStyle = 'rgba(190,225,255,0.3)';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(cx + rng.range(-10, 10), cy + rng.range(-6, 6), rng.range(6, 14), rng.range(2, 4), 0, 0.3, 2.6);
      g.stroke();
      if (rng.chance(0.4)) {
        const lx = cx + rng.range(-14, 14), ly = cy + rng.range(-8, 8);
        g.fillStyle = '#3f7d46';
        g.beginPath();
        g.moveTo(lx, ly);
        g.ellipse(lx, ly, 8, 5, 0, 0.5, TAU);
        g.fill();
        if (rng.chance(0.4)) disc(g, lx, ly - 1, 2.6, 2, '#f2d8ff');
      }
    }
  }

  dressGround(g, level);

  // worn paving of a lost shrine at the heart of some clearings
  for (const room of level.rooms) {
    if (!rng.chance(0.55)) continue;
    for (let ring = 1; ring <= 3; ring++) {
      const count = ring * 7;
      for (let i = 0; i < count; i++) {
        if (rng.chance(0.18)) continue;
        const a = (i / count) * TAU, r = ring * 19;
        const sx = room.spot.x + Math.cos(a) * r, sy = (room.spot.y + Math.sin(a) * r) * SQUASH;
        const t = rng.int(96, 132);
        disc(g, sx, sy + 1.5, 8, 5.4, 'rgba(0,0,0,0.4)');
        disc(g, sx, sy, 7.6, 5, `rgb(${t},${t - 2},${t - 14})`, rng.range(-0.3, 0.3));
        if (rng.chance(0.3)) soft(g, sx, sy, 8, 5, '70,120,56', 0.8);
      }
    }
  }

  // under the trees: deep shade and undergrowth, so the forest edge reads as solid
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (get(x, y) !== T.WALL) continue;
      g.fillStyle = '#0c1a14';
      g.fillRect(x * TILE, y * TH, TILE + 1, TH + 1);
      for (let n = 0; n < 9; n++) disc(g, (x + rng()) * TILE, (y + rng()) * TH, rng.range(6, 13), rng.range(4, 8), rng.pick(['#10251a', '#17331f', '#1d3f26', '#0d1d16']), rng.range(0, 3));
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (get(x, y) === T.WALL) continue;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        if (get(x + dx, y + dy) !== T.WALL) continue;
        const cx = (x + 0.5 + dx * 0.6) * TILE, cy = (y + 0.5 + dy * 0.6) * TH;
        soft(g, cx, cy, TILE * 0.8, TH * 0.8, '3,12,9', 0.7);
        for (let n = 0; n < 7; n++) disc(g, cx + rng.range(-20, 20), cy + rng.range(-10, 10), rng.range(3, 6), rng.range(2, 3.5), rng.pick(['#1d4028', '#285232', '#356a3a']), rng.range(0, 3));
      }
    }
  }
  return c;
}

// a mass of small leaves, lit from the upper left
function foliage(g, rng, cx, cy, rx, ry, count, hue) {
  disc(g, cx, cy, rx * 0.82, ry * 0.82, `hsl(${hue},42%,9%)`);
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, TAU), d = Math.sqrt(rng());
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    const light = Math.max(0, -x * 0.45 - y * 0.75) * 30 + (i / count) * 12;
    disc(g, cx + x * rx, cy + y * ry, rng.range(2.6, 4.6), rng.range(1.4, 2.4), `hsl(${hue + rng.range(-14, 14)},${rng.range(34, 52)}%,${9 + light + rng.range(0, 7)}%)`, rng.range(0, TAU));
  }
}

// Painted at twice world size. Sizes are in world units.
function painted(w, h, draw) {
  const c = canvas(w * 2, h * 2);
  const g = c.getContext('2d');
  g.scale(2, 2);
  draw(g);
  return c;
}

export const paintTree = (v) => painted(108, 138, (g) => {
  const rng = makeRng(500 + v);
  soft(g, 54, 131, 34, 8, '0,0,0', 0.7);
  g.fillStyle = '#35241a';
  g.beginPath();
  g.moveTo(42, 134);
  g.quadraticCurveTo(51, 112, 49, 66);
  g.lineTo(60, 66);
  g.quadraticCurveTo(58, 112, 68, 134);
  g.quadraticCurveTo(54, 127, 42, 134);
  g.fill();
  g.strokeStyle = 'rgba(160,125,90,0.45)';
  g.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    const x = rng.range(49, 59);
    g.beginPath();
    g.moveTo(x, rng.range(70, 100));
    g.lineTo(x + rng.range(-3, 3), rng.range(102, 128));
    g.stroke();
  }
  const hue = [132, 150, 116, 166][v % 4];
  foliage(g, rng, 30, 70, 28, 24, 170, hue);
  foliage(g, rng, 78, 68, 28, 24, 170, hue);
  foliage(g, rng, 54, 54, 40, 34, 360, hue);
  foliage(g, rng, 52, 30, 30, 27, 230, hue + 6);
});

export const paintThicket = (v) => painted(72, 54, (g) => {
  const rng = makeRng(600 + v);
  soft(g, 36, 49, 34, 6, '0,0,0', 0.65);
  foliage(g, rng, 21, 34, 20, 17, 120, 138);
  foliage(g, rng, 50, 35, 21, 17, 120, 152);
  foliage(g, rng, 36, 24, 23, 19, 170, 128);
});

export const paintBush = (v) => painted(64, 50, (g) => {
  const rng = makeRng(700 + v);
  soft(g, 32, 45, 30, 6, '0,0,0', 0.55);
  foliage(g, rng, 19, 32, 17, 15, 100, 104);
  foliage(g, rng, 45, 32, 17, 15, 100, 112);
  foliage(g, rng, 32, 22, 21, 19, 180, 98);
  // pale berries mark it out as somewhere to hide
  for (let i = 0; i < 12; i++) disc(g, rng.range(14, 50), rng.range(12, 38), 1.5, 1.5, '#d6c2ff');
});

export const paintBoulder = (v) => painted(56, 52, (g) => {
  const rng = makeRng(800 + v);
  soft(g, 28, 45, 27, 8, '0,0,0', 0.65);
  const pts = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU, r = rng.range(0.82, 1.08);
    return [28 + Math.cos(a) * 23 * r, 28 + Math.sin(a) * 19 * r];
  });
  const gr = g.createLinearGradient(8, 8, 46, 48);
  gr.addColorStop(0, '#a9aeb4');
  gr.addColorStop(0.5, '#6a7074');
  gr.addColorStop(1, '#2c3236');
  g.fillStyle = gr;
  g.beginPath();
  pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
  g.closePath();
  g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < 90; i++) disc(g, rng.range(4, 52), rng.range(6, 48), rng.range(0.6, 2), rng.range(0.5, 1.4), rng.pick(['rgba(0,0,0,0.3)', 'rgba(230,235,240,0.22)']));
  for (let i = 0; i < 70; i++) disc(g, rng.range(8, 46), rng.range(7, 19), rng.range(1.5, 3.5), rng.range(1, 2), rng.pick(['#3f6e38', '#558a42', '#2f5630']));
  g.restore();
});

// waist-high grass, drawn in three staggered rows per tile
export const paintTallGrass = (v) => painted(60, 44, (g) => {
  const rng = makeRng(900 + v);
  g.lineCap = 'round';
  for (let i = 0; i < 74; i++) {
    const x = rng.range(5, 55), base = rng.range(37, 43);
    const tall = rng.range(15, 34) * (1 - (Math.abs(x - 30) / 60) * 0.7);
    const lean = rng.range(-9, 9), l = rng.range(20, 46), hue = rng.range(78, 128);
    const gr = g.createLinearGradient(0, base, 0, base - tall);
    gr.addColorStop(0, `hsl(${hue},44%,${l * 0.45}%)`);
    gr.addColorStop(1, `hsl(${hue - 14},48%,${l + 12}%)`);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - 1.5, base);
    g.quadraticCurveTo(x + lean * 0.15, base - tall * 0.75, x + lean, base - tall);
    g.quadraticCurveTo(x + lean * 0.35 + 1.3, base - tall * 0.5, x + 1.5, base);
    g.fill();
    if (i % 13 === 0) disc(g, x + lean, base - tall, 1.4, 3.2, '#d9c98a', lean * 0.05);
  }
});
