// The Sun City: an ancient Egyptian quarter under a high sun. Sandstone paving,
// flat-roofed houses, palms and market awnings. Shade is the only cover.
import { TILE, T, walkable } from './gen.js';
import { TAU, makeRng } from './core.js';
import { SQUASH } from './ik.js';
import { ART } from './assets.js';
import PIECES from './art/city.json';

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
  // the painted paving, a few stones to every tile
  const stones = g.createPattern(ART.paving, 'repeat');
  const span = TILE * 8;
  stones.setTransform(new DOMMatrix().scale(span / ART.paving.width, (span * SQUASH) / ART.paving.height));
  g.fillStyle = stones;
  g.fillRect(0, 0, w * TILE, h * TH + 2);
  // a veil of sand quiets the joints, so whoever stands on it reads clearly
  g.fillStyle = 'rgba(240,210,158,0.42)';
  g.fillRect(0, 0, w * TILE, h * TH + 2);
  // warmer and darker patches so the pattern never reads as a grid
  for (let i = (w * h) / 14; i > 0; i--) {
    const x = rng() * w * TILE, y = rng() * h * TH, r = rng.range(50, 140);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rng.chance(0.4) ? 'rgba(120,60,20,0.11)' : 'rgba(255,240,200,0.2)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // buildings sit on the street: a soft dark seam where wall meets paving
  const seam = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(70,36,12,0.45)');
    gr.addColorStop(1, 'rgba(70,36,12,0)');
    g.fillStyle = gr;
    g.fillRect(rx, ry, rw, rh);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!walkable(get(x, y))) continue;
      const px = x * TILE, py = y * TH;
      if (get(x, y - 1) === T.WALL) seam(px, py, px, py + 13, px, py, TILE + 0.5, 13);
      if (get(x - 1, y) === T.WALL) seam(px, py, px + 10, py, px, py, 10, TH + 0.5);
      if (get(x + 1, y) === T.WALL) seam(px + TILE, py, px + TILE - 10, py, px + TILE - 10, py, 10, TH + 0.5);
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
    }
  }
  paintPools(g, rng, w, h, get);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = get(x, y);
      if (t === T.WATER && rng.chance(0.3)) piece(g, 'lotus', (x + 0.5) * TILE, (y + 0.8) * TH, rng.range(26, 36));
      else if (t === T.FLOOR && get(x + 1, y) === T.FLOOR && get(x, y - 1) === T.WALL && rng.chance(0.06)) piece(g, 'rugs', (x + 1) * TILE, (y + 0.9) * TH, 52);
    }
  }
  // painted mosaics in the squares: lapis, turquoise and gold
  // hairline cracks, each with a lit lower lip
  g.lineWidth = 0.9;
  for (let i = (w * h) / 5; i > 0; i--) {
    let x = rng() * w * TILE, y = rng() * h * TH, a = rng() * TAU;
    const path = [[x, y]];
    for (let n = rng.int(3, 7); n > 0; n--) {
      a += rng.range(-0.9, 0.9);
      x += Math.cos(a) * rng.range(4, 10);
      y += Math.sin(a) * rng.range(3, 7);
      path.push([x, y]);
    }
    for (const [dy, color] of [[1, 'rgba(255,238,200,0.35)'], [0, 'rgba(84,48,20,0.45)']]) {
      g.strokeStyle = color;
      g.beginPath();
      path.forEach(([px, py], n) => g[n ? 'lineTo' : 'moveTo'](px, py + dy));
      g.stroke();
    }
  }
  // the grain of sand and weathered stone, laid over everything in one pass
  const grain = canvas(256, 256);
  const gg = grain.getContext('2d');
  const noise = gg.createImageData(256, 256);
  for (let i = 0; i < noise.data.length; i += 4) {
    const v = 128 + (rng() - 0.5) * (rng() < 0.04 ? 200 : 90);
    noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = v;
    noise.data[i + 3] = 255;
  }
  gg.putImageData(noise, 0, 0);
  g.save();
  g.globalCompositeOperation = 'overlay';
  g.globalAlpha = 0.34;
  const fine = g.createPattern(grain, 'repeat');
  fine.setTransform(new DOMMatrix().scale(0.6, 0.6 * SQUASH));
  g.fillStyle = fine;
  g.fillRect(0, 0, w * TILE, h * TH + 2);
  g.restore();
  let mosaics = 0;
  for (const room of level.rooms) {
    // a rare find, sun-faded, never two alike
    if (!rng.chance(0.3)) continue;
    // drawn small and tinted in one pass: a filter on every stroke of the floor is ruinously slow
    const art = painted(140, 140, (g) => {
      g.translate(70, 70);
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
    });
    const size = rng.range(0.7, 1.05) * 140;
    g.save();
    g.globalAlpha = 0.6;
    g.filter = `hue-rotate(${[0, 150, -35, 70][mosaics++ % 4]}deg) saturate(0.8)`;
    g.drawImage(art, room.spot.x - size / 2, (room.spot.y - size / 2) * SQUASH, size, size * SQUASH);
    g.restore();
  }
  return c;
}

// each pool is one basin: a stone kerb, depth toward the middle and moving light
function paintPools(g, rng, w, h, get) {
  const seen = new Set();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (get(x, y) !== T.WATER || seen.has(y * w + x)) continue;
      let x1 = x;
      while (get(x1 + 1, y) === T.WATER) x1++;
      let y1 = y;
      while (get(x, y1 + 1) === T.WATER) y1++;
      for (let j = y; j <= y1; j++) for (let i = x; i <= x1; i++) seen.add(j * w + i);
      const px = x * TILE, py = y * TH, pw = (x1 - x + 1) * TILE, ph = (y1 - y + 1) * TH;
      // kerb stones outside the water
      const stone = (sx, sy, sw, sh) => block(g, rng, sx, sy, sw, sh, rng.range(70, 78));
      for (let sx = px - 8; sx < px + pw + 8; sx += 22) {
        const sw = Math.min(22, px + pw + 8 - sx);
        stone(sx, py - 9, sw, 9);
        stone(sx, py + ph, sw, 10);
      }
      for (let sy = py; sy < py + ph; sy += 18) {
        const sh = Math.min(18, py + ph - sy);
        stone(px - 8, sy, 8, sh);
        stone(px + pw, sy, 8, sh);
      }
      g.save();
      g.beginPath();
      g.rect(px, py, pw, ph);
      g.clip();
      const deep = g.createRadialGradient(px + pw / 2, py + ph / 2, 4, px + pw / 2, py + ph / 2, Math.max(pw, ph) * 0.65);
      deep.addColorStop(0, '#0f5f73');
      deep.addColorStop(1, '#3fa9a0');
      g.fillStyle = deep;
      g.fillRect(px, py, pw, ph);
      // the near wall of the basin and its shadow
      g.fillStyle = '#8a7048';
      g.fillRect(px, py, pw, 7);
      const lip = g.createLinearGradient(0, py + 7, 0, py + 22);
      lip.addColorStop(0, 'rgba(5,35,45,0.6)');
      lip.addColorStop(1, 'rgba(5,35,45,0)');
      g.fillStyle = lip;
      g.fillRect(px, py + 7, pw, 15);
      // a net of light on the water
      g.lineCap = 'round';
      for (let i = (pw * ph) / 340; i > 0; i--) {
        const cx = px + rng() * pw, cy = py + 10 + rng() * (ph - 10), r = rng.range(4, 14);
        g.strokeStyle = `rgba(200,255,240,${rng.range(0.1, 0.38)})`;
        g.lineWidth = rng.range(0.6, 1.6);
        g.beginPath();
        g.moveTo(cx - r, cy);
        g.quadraticCurveTo(cx - r * 0.3, cy - r * 0.35, cx, cy);
        g.quadraticCurveTo(cx + r * 0.4, cy + r * 0.3, cx + r, cy - 1);
        g.stroke();
      }
      g.restore();
    }
  }
}

// a piece of the art sheet, `width` wide with its foot at (cx, base)
function piece(g, name, cx, base, width) {
  const [sx, sy, sw, sh] = PIECES[name];
  const dh = (width * sh) / sw;
  g.drawImage(ART.city, sx, sy, sw, sh, cx - width / 2, base - dh, width, dh);
}

export const paintPiece = (name, width) => {
  const [, , sw, sh] = PIECES[name];
  const h = (width * sh) / sw;
  return painted(width, h, (g) => piece(g, name, width / 2, h, width));
};

// A house `w` by `h` tiles: its flat roof on top and, below, the walls that face
// south. fronts[i] names the two-tile frontage used for columns 2i and 2i+1.
export const paintBlock = (w, h, roof, fronts) => painted(w * TILE, h * TH + CITY_H, (g) => {
  const W = w * TILE, D = h * TH;
  for (let x = 0; x < w; x += 2) {
    const [sx, sy, sw, sh] = PIECES[fronts[x / 2]];
    const part = Math.min(2, w - x) / 2;
    g.drawImage(ART.city, sx + 2, sy + 2, (sw - 4) * part, sh - 4, x * TILE, D - 1, part * 2 * TILE + 0.5, CITY_H + 1);
  }
  const shade = g.createLinearGradient(0, D, 0, D + CITY_H);
  shade.addColorStop(0, 'rgba(70,35,10,0.42)');
  shade.addColorStop(0.3, 'rgba(70,35,10,0)');
  shade.addColorStop(1, 'rgba(70,35,10,0.28)');
  g.fillStyle = shade;
  g.fillRect(0, D, W, CITY_H);
  // the roof keeps its parapet a constant width however big the house is
  const [sx, sy, sw, sh] = PIECES[roof];
  const s = sw * 0.11, e = Math.min(9, W / 4);
  const xs = [[sx, s, 0, e], [sx + s, sw - 2 * s, e, W - 2 * e], [sx + sw - s, s, W - e, e]];
  const ys = [[sy, s, 0, e * SQUASH], [sy + s, sh - 2 * s, e * SQUASH, D - 2 * e * SQUASH], [sy + sh - s, s, D - e * SQUASH, e * SQUASH]];
  for (const [ax, aw, dx, dw] of xs) for (const [ay, ah, dy, dh] of ys) g.drawImage(ART.city, ax, ay, aw, ah, dx, dy, dw + 0.3, dh + 0.3);
});

// the striped market cloth, stretched over the patch it shades
export const paintAwning = (w, h) => painted(w, h * SQUASH + 40, (g) => {
  const [sx, sy, sw, sh] = PIECES.awning;
  g.drawImage(ART.city, sx, sy, sw, sh, -6, 0, w + 12, h * SQUASH + 40);
});
