// The Sun City: an ancient Egyptian quarter under a high sun. Sandstone paving,
// flat-roofed houses, palms and market awnings. Shade is the only cover.
import { TILE, T, walkable } from './gen.js';
import { TAU, makeRng } from './core.js';
import { SQUASH } from './ik.js';

const TH = TILE * SQUASH;
export const CITY_H = 46;

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}
// painted at twice world size so edges stay crisp
function painted(w, h, draw) {
  const c = canvas(w * 2, h * 2);
  const g = c.getContext('2d');
  g.scale(2, 2);
  draw(g);
  return c;
}
function disc(g, x, y, rx, ry, color, rot = 0) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fill();
}
const sand = (l, h = 34, s = 46) => `hsl(${h},${s}%,${l}%)`;

function speckle(g, rng, x, y, w, h, n) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rng.chance(0.5) ? 'rgba(90,55,20,0.22)' : 'rgba(255,244,214,0.28)';
    g.fillRect(x + rng() * w, y + rng() * h, rng.range(0.5, 1.6), rng.range(0.5, 1.2));
  }
}

// a cut stone with a lit upper edge and a shaded lower one
function block(g, rng, x, y, w, h, l, hue = 34) {
  g.fillStyle = sand(l, hue + rng.range(-3, 3));
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,240,205,0.5)';
  g.fillRect(x, y, w, 0.9);
  g.fillRect(x, y, 0.9, h);
  g.fillStyle = 'rgba(80,45,15,0.45)';
  g.fillRect(x, y + h - 0.9, w, 0.9);
  g.fillRect(x + w - 0.9, y, 0.9, h);
}

export function paintCityFloor(level, th, k) {
  const { w, h, tiles, seed } = level;
  const rng = makeRng(seed + 99);
  const c = canvas(w * TILE * k, (h * TH + 2) * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? tiles[y * w + x] : T.WALL);
  g.fillStyle = '#8a6a40';
  g.fillRect(0, 0, w * TILE, h * TH + 2);
  // flagstones laid in courses of uneven length
  for (let y = 0; y < h * 2; y++) {
    for (let x = -rng.range(0, 30); x < w * TILE;) {
      const len = rng.range(26, 56);
      const py = (y * TH) / 2;
      block(g, rng, x + 0.7, py + 0.7, len - 1.4, TH / 2 - 1.4, rng.range(58, 68));
      speckle(g, rng, x, py, len, TH / 2, 18);
      if (rng.chance(0.07)) {
        g.strokeStyle = 'rgba(80,45,18,0.6)';
        g.lineWidth = 0.8;
        g.beginPath();
        let cx = x + rng.range(4, len), cy = py + 1;
        g.moveTo(cx, cy);
        for (let i = 0; i < 4; i++) g.lineTo((cx += rng.range(-5, 5)), (cy += rng.range(2, 5)));
        g.stroke();
      }
      x += len;
    }
  }
  // wind-blown sand, pebbles and sherds
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = get(x, y);
      if (!walkable(t) && t !== T.PILLAR) continue;
      const px = x * TILE, py = y * TH;
      const byWall = !walkable(get(x - 1, y)) || !walkable(get(x + 1, y)) || !walkable(get(x, y - 1));
      if (rng.chance(byWall ? 0.5 : 0.08)) {
        const cx = px + rng.range(0, TILE), cy = py + rng.range(0, TH);
        for (let i = 0; i < 4; i++) disc(g, cx + rng.range(-16, 16), cy + rng.range(-7, 7), rng.range(10, 24), rng.range(4, 10), 'rgba(232,196,128,0.3)');
        speckle(g, rng, cx - 24, cy - 10, 48, 20, 60);
      }
      for (let i = rng.int(0, byWall ? 4 : 1); i > 0; i--) {
        const sx = px + rng() * TILE, sy = py + rng() * TH, r = rng.range(1, 2.8);
        disc(g, sx + 1, sy + 1, r, r * 0.6, 'rgba(70,40,15,0.5)');
        disc(g, sx, sy, r, r * 0.7, rng.pick(['#c9a46c', '#b08048', '#e2c692', '#a85c34']));
      }
      if (t === T.GRASS) disc(g, px + TILE / 2, py + TH / 2, TILE * 0.6, TH * 0.55, 'rgba(92,104,40,0.55)');
      if (t === T.WATER) {
        g.fillStyle = '#1f9aa4';
        g.fillRect(px, py, TILE + 0.5, TH + 0.5);
        g.strokeStyle = 'rgba(220,255,255,0.6)';
        g.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
          g.beginPath();
          g.ellipse(px + rng.range(10, 38), py + rng.range(8, TH - 8), rng.range(5, 11), rng.range(1.5, 3), 0, 0.3, 2.8);
          g.stroke();
        }
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          if (get(x + dx, y + dy) === T.WATER) continue;
          if (dy) for (let i = 0; i < 3; i++) block(g, rng, px + i * 16, py + (dy > 0 ? TH - 6 : 0), 16, 6, 74);
          else for (let i = 0; i < 3; i++) block(g, rng, px + (dx > 0 ? TILE - 7 : 0), py + (i * TH) / 3, 7, TH / 3, 74);
        }
      }
    }
  }
  // painted mosaics in the squares: lapis, turquoise and gold
  for (const room of level.rooms) {
    if (!rng.chance(0.65)) continue;
    g.save();
    g.translate(room.spot.x, room.spot.y * SQUASH);
    g.scale(1, SQUASH);
    for (const [r, col] of [[66, '#caa24a'], [61, '#1f4f8a'], [50, '#e8cf94'], [46, '#1c8f8c'], [30, '#e8cf94'], [26, '#a8432c'], [10, '#e9bd4e']]) disc(g, 0, 0, r, r, col);
    g.strokeStyle = 'rgba(90,50,20,0.55)';
    g.lineWidth = 1;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * TAU;
      g.beginPath();
      g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
      g.lineTo(Math.cos(a) * 66, Math.sin(a) * 66);
      g.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.fillStyle = '#e9bd4e';
      g.beginPath();
      g.moveTo(Math.cos(a - 0.14) * 30, Math.sin(a - 0.14) * 30);
      g.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
      g.lineTo(Math.cos(a + 0.14) * 30, Math.sin(a + 0.14) * 30);
      g.fill();
    }
    // age: flakes of paint gone
    for (let i = 0; i < 260; i++) disc(g, rng.range(-62, 62), rng.range(-62, 62), rng.range(0.6, 2.6), rng.range(0.5, 2), 'rgba(214,180,120,0.6)');
    g.restore();
  }
  return c;
}

// One tile of a house: parapeted roof on top and, below, the wall that faces south.
// open = which sides have no house beside them (1 north, 2 east, 4 south, 8 west).
export const paintHouse = (open, v) => painted(TILE, TH + CITY_H, (g) => {
  const rng = makeRng(40 + open * 13 + v);
  g.fillStyle = sand(66 + (v % 3) * 3, 32 + (v % 3) * 2, 44);
  g.fillRect(0, 0, TILE, TH);
  speckle(g, rng, 0, 0, TILE, TH, 90);
  if (v === 4) for (let i = 0; i < 6; i++) block(g, rng, 6, 5 + i * 4.6, 36, 3.6, 40, 26); // reed matting
  if (v === 5) { disc(g, 24, TH / 2 + 2, 11, 7, 'rgba(70,40,15,0.45)'); disc(g, 22, TH / 2 - 2, 10, 8, '#a8602f'); disc(g, 22, TH / 2 - 6, 5, 2.6, '#4a2410'); }
  const rim = (x, y, w, h) => { g.fillStyle = 'rgba(80,45,15,0.45)'; g.fillRect(x + 1.5, y + 2, w, h); block(g, rng, x, y, w, h, 77); };
  if (open & 1) rim(0, 0, TILE, 5);
  if (open & 8) rim(0, 0, 5, TH);
  if (open & 2) rim(TILE - 5, 0, 5, TH);
  if (open & 4) rim(0, TH - 6, TILE, 6);
  // the wall
  for (let row = 0; row < 5; row++) {
    const y = TH + row * (CITY_H / 5);
    for (let x = row % 2 ? -12 : 0; x < TILE; x += 24) block(g, rng, x, y, 24, CITY_H / 5, 54 + rng.range(-4, 5), 30);
  }
  speckle(g, rng, 0, TH, TILE, CITY_H, 120);
  if (v === 1) { // shuttered window under a carved lintel
    g.fillStyle = '#2a1608'; g.fillRect(14, TH + 10, 20, 23);
    for (let i = 0; i < 4; i++) block(g, rng, 15 + i * 4.6, TH + 12, 4, 20, 30, 24);
    block(g, rng, 10, TH + 5, 28, 6, 70); block(g, rng, 11, TH + 33, 26, 4, 72);
  } else if (v === 2) { // doorway
    g.fillStyle = '#231205'; g.fillRect(13, TH + 12, 22, CITY_H - 12);
    for (let i = 0; i < 4; i++) block(g, rng, 14 + i * 5, TH + 15, 4.6, CITY_H - 15, 26, 22);
    block(g, rng, 9, TH + 6, 30, 7, 72);
    disc(g, 24, TH + 9.5, 3.4, 3.4, '#e9bd4e'); disc(g, 24, TH + 9.5, 1.4, 1.4, '#a8432c');
  } else if (v === 3) { // painted frieze with glyphs
    g.fillStyle = '#1f4f8a'; g.fillRect(0, TH + 7, TILE, 15);
    g.fillStyle = '#e9bd4e'; g.fillRect(0, TH + 5.5, TILE, 2); g.fillRect(0, TH + 22, TILE, 2);
    g.strokeStyle = '#f4dfa4'; g.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      const x = 6 + i * 12, y = TH + 14.5;
      g.beginPath();
      if (rng.chance(0.3)) g.arc(x, y, 3.6, 0, TAU);
      else if (rng.chance(0.4)) { g.moveTo(x - 4, y + 4); g.lineTo(x, y - 5); g.lineTo(x + 4, y + 4); g.closePath(); }
      else if (rng.chance(0.5)) for (let n = -3; n <= 3; n += 3) { g.moveTo(x - 4, y + n); g.lineTo(x, y + n - 2); g.lineTo(x + 4, y + n); }
      else { g.moveTo(x, y - 5); g.lineTo(x, y + 5); g.moveTo(x - 4, y - 2); g.lineTo(x + 4, y - 2); }
      g.stroke();
    }
  }
  block(g, rng, 0, TH - 0.5, TILE, 4.5, 80);
  const gr = g.createLinearGradient(0, TH + 4, 0, TH + CITY_H);
  gr.addColorStop(0, 'rgba(60,30,10,0.35)');
  gr.addColorStop(0.2, 'rgba(60,30,10,0)');
  gr.addColorStop(1, 'rgba(60,30,10,0.4)');
  g.fillStyle = gr;
  g.fillRect(0, TH + 4, TILE, CITY_H - 4);
});

export const paintPalm = (v) => painted(116, 140, (g) => {
  const rng = makeRng(1100 + v);
  const bend = rng.range(-9, 9), topX = 58 + bend, topY = 44;
  for (let i = 0; i < 17; i++) {
    const t = i / 16, x = 58 + bend * t * t, y = 132 - 88 * t, r = 8.5 - t * 3.5;
    disc(g, x, y, r, 4.6, '#5c3a1c');
    disc(g, x - 1.5, y - 1.2, r * 0.8, 3, '#a87c46');
    disc(g, x - 2.5, y - 2, r * 0.45, 1.4, '#d2a86a');
  }
  for (let f = 0; f < 11; f++) {
    const a = (f / 11) * TAU + rng.range(-0.2, 0.2), len = rng.range(40, 55);
    const ex = topX + Math.cos(a) * len, ey = topY + Math.sin(a) * len * 0.55 + 14;
    const mx = topX + Math.cos(a) * len * 0.55, my = topY + Math.sin(a) * len * 0.35 - 20;
    const lit = 24 + Math.max(0, -Math.sin(a) - Math.cos(a) * 0.5) * 16 + rng.range(0, 7);
    for (let i = 2; i < 30; i++) {
      const t = i / 30, u = 1 - t;
      const x = u * u * topX + 2 * u * t * mx + t * t * ex, y = u * u * topY + 2 * u * t * my + t * t * ey;
      const size = 13 * (1 - t * 0.6);
      for (const side of [-1, 1]) {
        g.strokeStyle = `hsl(${88 + rng.range(-8, 14)},52%,${lit + (side < 0 ? 7 : 0)}%)`;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a + side * 1.15) * size, y + Math.sin(a + side * 1.15) * size * 0.6 + size * 0.35);
        g.stroke();
      }
    }
    g.strokeStyle = '#8a9a3c';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(topX, topY);
    g.quadraticCurveTo(mx, my, ex, ey);
    g.stroke();
  }
  for (const [dx, dy] of [[-5, 4], [4, 5], [0, 8]]) disc(g, topX + dx, topY + dy, 4, 4.4, '#8a4a18');
});

// clay storage jars
export const paintJars = (v) => painted(52, 52, (g) => {
  const rng = makeRng(1200 + v);
  for (const [x, y, s] of [[17, 36, 12], [36, 38, 10], [27, 44, 7.5]]) {
    disc(g, x + 3, y + s * 0.9, s, s * 0.35, 'rgba(70,40,15,0.45)');
    const gr = g.createRadialGradient(x - s * 0.4, y - s * 0.5, 1, x, y, s * 1.3);
    gr.addColorStop(0, '#f0a868');
    gr.addColorStop(0.6, '#b05e2c');
    gr.addColorStop(1, '#5c2a0e');
    disc(g, x, y, s * 0.85, s, gr);
    disc(g, x, y - s, s * 0.45, s * 0.2, '#8a4420');
    disc(g, x, y - s - 0.6, s * 0.3, s * 0.12, '#2a1006');
    g.fillStyle = rng.chance(0.5) ? '#1f4f8a' : '#e8cf94';
    g.fillRect(x - s * 0.82, y - 1.5, s * 1.64, 3);
  }
});

// a striped market cloth on four poles, seen from above
export const paintAwning = (w, h, v) => painted(w, h * SQUASH + 40, (g) => {
  const rng = makeRng(1300 + v);
  const d = h * SQUASH;
  for (const [x, y] of [[4, 4], [w - 4, 4], [4, d - 3], [w - 4, d - 3]]) { g.fillStyle = '#5a3a1e'; g.fillRect(x - 1.8, y, 3.6, 38); g.fillStyle = '#a87c46'; g.fillRect(x - 1.8, y, 1.2, 38); }
  const [a, b] = [['#b8432e', '#f0ddb0'], ['#1f5f94', '#f0ddb0'], ['#c8922c', '#7a2c20']][v % 3];
  for (let x = 0; x < w; x += 12) {
    g.fillStyle = (x / 12) % 2 ? a : b;
    const sw = Math.min(12, w - x);
    g.fillRect(x, 0, sw, d);
    disc(g, x + sw / 2, d, sw / 2, 5, g.fillStyle); // scalloped hem
  }
  const gr = g.createLinearGradient(0, 0, 0, d);
  gr.addColorStop(0, 'rgba(255,240,200,0.35)');
  gr.addColorStop(0.5, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(60,20,0,0.3)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, d);
  speckle(g, rng, 0, 0, w, d, w * 3);
});


