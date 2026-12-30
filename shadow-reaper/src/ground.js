// Painted growth and debris baked into the floor, a different mix for each
// region. All of it is flat and can be walked over; hiding grass stays distinct.
import { TILE, T, walkable } from './gen.js';
import { makeRng } from './core.js';
import { SQUASH } from './ik.js';
import { ART } from './assets.js';
import pieces from './art/ground.json';

const TH = TILE * SQUASH;

// wall: gathers along walls and in corners. open: scattered across the floor.
// Each entry is [piece, width in world units].
const MIX = {
  wilds: {
    wall: [['fern', 46], ['broadleaf', 44], ['roots', 68], ['mushrooms', 44], ['clover', 46], ['flowers', 44], ['moss', 48]],
    open: [['leaves', 56], ['mossstone', 70], ['moss', 44], ['clover', 40]],
  },
  castle: {
    wall: [['rubble', 52], ['stones', 46], ['soot', 56], ['flagstones', 54], ['moss', 40]],
    open: [['crackedstone', 80], ['gravel', 56], ['slabs', 76], ['soot', 60]],
  },
  temple: {
    wall: [['fern', 44], ['broadleaf', 42], ['roots', 66], ['bog', 56], ['mushrooms', 44], ['moss', 50], ['clover', 44]],
    open: [['pool', 72], ['leaves', 60], ['mossstone', 78], ['moss', 46]],
  },
  crypt: {
    wall: [['rubble', 52], ['mushrooms', 46], ['deadbush', 46], ['roots', 66], ['cinders', 44], ['branches', 48]],
    open: [['crackedearth', 80], ['dirt', 68], ['pebbles', 52], ['crackedstone', 76]],
  },
  forest: {
    wall: [['clover', 46], ['fern', 44], ['roots', 70], ['flowers', 46], ['moss', 50], ['branches', 50]],
    open: [['mossstone', 80], ['leaves', 62], ['moss', 48], ['flagstones', 56]],
  },
  village: {
    wall: [['drygrass', 40], ['deadbush', 44], ['rubble', 50], ['stones', 46], ['branches', 46]],
    open: [['crackedearth', 82], ['gravel', 60], ['dirt', 72], ['pebbles', 48]],
  },
};

export function dressGround(g, level) {
  const mix = MIX[level.theme] ?? MIX.castle;
  const rng = makeRng(level.seed + 4242);
  const { w, h, tiles } = level;
  const open = (x, y) => x >= 0 && y >= 0 && x < w && y < h && walkable(tiles[y * w + x]);

  const put = ([name, width], cx, cy, alpha) => {
    const [sx, sy, sw, sh] = pieces[name];
    const dw = width * rng.range(0.82, 1.18);
    const dh = (dw * sh) / sw;
    g.save();
    g.translate(cx, cy);
    g.scale(rng.chance(0.5) ? -1 : 1, 1);
    g.globalAlpha = alpha;
    g.drawImage(ART.ground, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
    g.restore();
  };

  // broad patches first, so growth along the walls lies on top of them
  for (const room of level.rooms) {
    const count = Math.round((room.w * room.h) / 16);
    for (let i = 0; i < count; i++) {
      const x = room.x + rng.int(1, Math.max(1, room.w - 2));
      const y = room.y + rng.int(1, Math.max(1, room.h - 2));
      if (!open(x, y) || tiles[y * w + x] === T.WATER) continue;
      put(rng.pick(mix.open), (x + rng()) * TILE, (y + rng()) * TH, rng.range(0.7, 0.9));
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!open(x, y) || tiles[y * w + x] === T.WATER) continue;
      const up = !open(x, y - 1);
      const down = !open(x, y + 1);
      const left = !open(x - 1, y);
      const right = !open(x + 1, y);
      const walls = up + down + left + right;
      if (!walls || !rng.chance(walls > 1 ? 0.6 : 0.2)) continue;
      const px = x * TILE + (left ? 16 : right ? TILE - 16 : rng.range(10, TILE - 10));
      const py = y * TH + (up ? 11 : down ? TH - 11 : rng.range(8, TH - 8));
      put(rng.pick(mix.wall), px, py, 0.95);
    }
  }
}
