// Seeded procedural fortress generation from handcrafted room templates,
// with validation. Pure logic (no rendering) so it can be tested in node.
import { makeRng } from './core.js';

export const TILE = 48;
export const T = { WALL: 0, FLOOR: 1, GRASS: 2, PILLAR: 3, WATER: 4, SECRET: 5, BONES: 6, BUSH: 7 };

export const walkable = (t) => t === T.FLOOR || t === T.GRASS || t === T.WATER || t === T.SECRET || t === T.BONES || t === T.BUSH;
export const opaque = (t) => t === T.WALL || t === T.PILLAR || t === T.SECRET;

// Legend: . floor  , grass  ~ water  # pillar/obstacle  T torch  e enemy  o objective spot
//         c chest  h hazard  b brazier (torch on floor)  x bones (noisy)
export const TEMPLATES = [
  { id: 'courtyard', rows: [
    'T.....,,....T', '.,,........,.', '.,,..#..#..,.', '.....e.......', '....~~~~~....',
    '...e~~o~~e...', '....~~~~~....', '.,...#..#....', ',,.....e..,,.', 'T...,,,.....T'] },
  { id: 'hall', rows: [
    'T...T...T...T', '.............', '..#..#..#..#.', '.e.........e.', '......o......',
    '.............', '.e.........e.', '..#..#..#..#.', '.............', 'T...T...T...T'] },
  { id: 'crypt', rows: [
    '.....T.......', '.##.##.##.##.', '.##.##.##.##.', '..x....x.....', 'T..e.....e..T',
    '.....xox.....', '.##.##.##.##.', '.##.##.##.##.', '...e.........', '.......T.....'] },
  { id: 'garden', rows: [
    ',,,,.....,,,,', ',,,,..e..,,,,', ',,...###...,,', '.....#.......', '..e..#..o....',
    '.........e...', ',,...###...,,', ',,,.......,,,', ',,,,,.T.,,,,,', ',,,,.....,,,,'] },
  { id: 'temple', rows: [
    '#...T...T...#', '.............', '..##.....##..', '..#...b...#..', '....e.o.e....',
    '.............', '..#.......#..', '..##..e..##..', '.............', '#....T.T....#'] },
  { id: 'barracks', rows: [
    'T...........T', '.##..##..##..', '.......e.....', '.##..##..##..', '..e..........',
    '......o...e..', '.##..##..##..', '.......e.....', '.##..##..##..', 'T...........T'] },
  { id: 'ruins', rows: [
    ',,....#......', ',..##....,,..', '....#.e..,#..', '.T.......##..', '...xx........',
    '.#....o...e..', '.##.....,,...', '....e..##,,,.', '.,,....#...T.', ',,,..........'] },
  { id: 'pools', rows: [
    'T.....T.....T', '.~~~.....~~~.', '.~~~..e..~~~.', '.~~~.....~~~.', '.....###.....',
    '..e..#o#..e..', '.~~~.....~~~.', '.~~~..e..~~~.', '.~~~.....~~~.', 'T.....T.....T'] },
  { id: 'gallery', rows: [
    '.............', '.###########.', '.,,,,,,,,,,,.', 'T.....e.....T', '..#...o...#..',
    '......e......', 'T...........T', '.,,,,,,,,,,,.', '.##.#####.##.', '.............'] },
  { id: 'sanctum', rows: [
    '.............', '..T.......T..', '....##.##....', '...#.....#...', '..e...b...e..',
    '......o......', '...#.....#...', '....##.##....', '..T...e...T..', '.............'] },
];

// the sun stands up and to the left: shade falls this way, this far
export const SUN = { x: 0.6, y: 0.8, wall: 92, pillar: 66 };

// is this point out of the sun? The same shapes are painted by the renderer.
export function inShade(level, x, y) {
  for (const a of level.awnings) if (x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h) return true;
  for (let s = 0; s <= SUN.wall; s += 6) {
    const t = level.tiles[Math.floor((y - s * SUN.y) / TILE) * level.w + Math.floor((x - s * SUN.x) / TILE)];
    if (t === T.WALL || t === T.SECRET || (t === T.PILLAR && s <= SUN.pillar)) return true;
  }
  return false;
}

export const THEMES = {
  city: { name: 'Sun City of the Pharaohs', outdoor: true, sunny: true, tint: 0xffffff, floor: 0xc49a62, alt: 0xd0a870, wallTop: 0x8a6436, wallFace: 0xc89c62, grass: 0x6a7a30, water: 0x1f9aa4, moon: [255, 244, 220], torch: [255, 190, 110], fog: 0xffe0a8, mote: 0xfff0c0 },
  wilds: { name: 'Moonlit Wildwood', outdoor: true, tint: 0xc4d4c0, floor: 0x3c4c30, alt: 0x465636, wallTop: 0x0e1c14, wallFace: 0x55604c, grass: 0x2c5a34, water: 0x123c46, moon: [122, 150, 178], torch: [255, 168, 84], fog: 0x6fa89a, mote: 0xd8ff8a },
  castle: { name: 'Citadel of Kings', tint: 0xd8cfc2, floor: 0x55483a, alt: 0x625340, wallTop: 0x2c2218, wallFace: 0x7a6244, grass: 0x1f3d2c, water: 0x17304a, moon: [94, 112, 170], torch: [255, 150, 64], fog: 0x6a76a8, mote: 0xb9a8ff },
  temple: { name: 'Jungle Temple', tint: 0xa8c4a0, floor: 0x475041, alt: 0x525a45, wallTop: 0x202a1c, wallFace: 0x66704e, grass: 0x25492e, water: 0x143a3c, moon: [86, 132, 142], torch: [255, 170, 80], fog: 0x6f9c8c, mote: 0x9fffd0 },
  crypt: { name: 'Buried Tomb', tint: 0xc4a49c, floor: 0x4c3a34, alt: 0x574238, wallTop: 0x241814, wallFace: 0x6e4c3c, grass: 0x2c3326, water: 0x22203c, moon: [106, 92, 156], torch: [150, 120, 255], fog: 0x7b68a8, mote: 0xd0a8ff },
  forest: { name: 'Overgrown Ruins', tint: 0xb4bc98, floor: 0x414a38, alt: 0x4b5440, wallTop: 0x1a2616, wallFace: 0x586446, grass: 0x1d472a, water: 0x122b36, moon: [96, 136, 164], torch: [255, 140, 60], fog: 0x7ea39a, mote: 0xd8ff9a },
  village: { name: 'Desert Necropolis', tint: 0xf0ddb8, floor: 0x66563c, alt: 0x736042, wallTop: 0x342816, wallFace: 0x8e7048, grass: 0x34422a, water: 0x1c2b3c, moon: [110, 116, 160], torch: [255, 128, 50], fog: 0x9a8a80, mote: 0xffc890 },
};

const CW = 17; // cell size in tiles
const CH = 14;
const RW = 13;
const RH = 10;

export function generate(seed, opts = {}) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const level = build((seed + attempt * 7919) >>> 0, opts);
    const problems = validate(level);
    if (!problems.length) {
      level.attempts = attempt + 1;
      level.seed = seed >>> 0;
      return level;
    }
  }
  throw new Error('level generation failed for seed ' + seed);
}

function build(seed, opts) {
  const rng = makeRng(seed);
  const cols = opts.cols ?? 3;
  const rows = opts.rows ?? 3;
  const w = cols * CW + 2;
  const h = rows * CH + 2;
  const tiles = new Uint8Array(w * h);
  const set = (x, y, t) => { if (x > 0 && y > 0 && x < w - 1 && y < h - 1) tiles[y * w + x] = t; };
  const get = (x, y) => tiles[y * w + x];
  const level = {
    w, h, tiles, cols, rows, rooms: [], torches: [], spawns: [], spots: [], chests: [],
    hazards: [], secrets: [], trail: [], awnings: [], marks: [], theme: opts.theme ?? rng.pick(Object.keys(THEMES)),
  };
  const outdoor = THEMES[level.theme].outdoor;

  const pool = rng.shuffle([...TEMPLATES]);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tpl = pool[(r * cols + c) % pool.length];
      const flipX = rng.chance(0.5);
      const flipY = rng.chance(0.5);
      const ox = 1 + c * CW + rng.int(1, CW - RW - 1);
      const oy = 1 + r * CH + rng.int(1, CH - RH - 1);
      const room = { c, r, x: ox, y: oy, w: RW, h: RH, id: tpl.id, cx: ox + 6, cy: oy + 5, spawns: [], spot: null };
      for (let y = 0; y < RH; y++) {
        for (let x = 0; x < RW; x++) {
          const ch = tpl.rows[flipY ? RH - 1 - y : y][flipX ? RW - 1 - x : x];
          const tx = ox + x;
          const ty = oy + y;
          let t = T.FLOOR;
          if (ch === ',') t = T.GRASS;
          else if (ch === '~') t = T.WATER;
          else if (ch === '#') t = T.PILLAR;
          else if (ch === 'x') t = T.BONES;
          set(tx, ty, t);
          const p = { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
          if (ch === 'T' || ch === 'b') level.torches.push({ ...p, brazier: ch === 'b', lit: rng.chance(0.82) });
          if (ch === 'e') room.spawns.push(p);
          if (ch === 'o') room.spot = p;
        }
      }
      level.rooms.push(room);
      if (outdoor) (THEMES[level.theme].sunny ? district : clearing)(level, rng, room, set, get);
    }
  }

  // room graph: random spanning tree plus loops for alternate routes
  const edges = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (c + 1 < cols) edges.push([i, i + 1]);
      if (r + 1 < rows) edges.push([i, i + cols]);
    }
  }
  rng.shuffle(edges);
  const parent = level.rooms.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const links = [];
  const spare = [];
  for (const [a, b] of edges) {
    if (find(a) !== find(b)) {
      parent[find(a)] = find(b);
      links.push([a, b]);
    } else spare.push([a, b]);
  }
  const loops = rng.int(2, 3);
  links.push(...spare.splice(0, loops));

  const carve = (a, b, width, type) => {
    let x = a.cx;
    let y = a.cy;
    const horizontalFirst = Math.abs(a.c - b.c) > 0;
    const mid = horizontalFirst ? Math.round((a.cx + b.cx) / 2) : Math.round((a.cy + b.cy) / 2);
    const paint = () => {
      for (let i = 0; i < width; i++) {
        for (let j = 0; j < width; j++) {
          const cur = get(x + i, y + j);
          if (outdoor && cur !== T.WATER && x + i > 0 && y + j > 0 && x + i < w - 1 && y + j < h - 1) level.trail.push((y + j) * w + x + i);
          if (cur === T.WALL) set(x + i, y + j, type);
          else if (cur === T.PILLAR) set(x + i, y + j, T.FLOOR);
        }
      }
    };
    const go = (tx, ty) => {
      while (x !== tx || y !== ty) {
        paint();
        if (x !== tx) x += Math.sign(tx - x);
        else y += Math.sign(ty - y);
      }
      paint();
    };
    if (horizontalFirst) { go(mid, a.cy); go(mid, b.cy); go(b.cx, b.cy); }
    else { go(a.cx, mid); go(b.cx, mid); go(b.cx, b.cy); }
  };
  level.links = links;
  for (const [a, b] of links) carve(level.rooms[a], level.rooms[b], rng.int(2, 3), T.FLOOR);

  // a hidden passage: a one-tile cracked route only the player can use
  if (spare.length) {
    const [a, b] = spare[0];
    carve(level.rooms[a], level.rooms[b], 1, T.SECRET);
    level.secrets.push([a, b]);
  }

  // start and exit in far apart corner rooms
  const corners = [0, cols - 1, (rows - 1) * cols, rows * cols - 1];
  const startIdx = rng.pick(corners);
  const depth = bfsRooms(level.rooms.length, links, startIdx);
  let far = 0;
  depth.forEach((d, i) => { if (i !== startIdx && d >= depth[far]) far = i; });
  level.startRoom = startIdx;
  level.farRoom = far;
  level.depth = depth;
  const startRoom = level.rooms[startIdx];
  level.start = nearestFloor(level, startRoom.cx, startRoom.cy);
  const exitCandidates = corners.filter((i) => i !== startIdx && i !== far);
  const exitIdx = rng.pick(exitCandidates);
  level.exitRoom = exitIdx;
  level.exit = nearestFloor(level, level.rooms[exitIdx].cx, level.rooms[exitIdx].cy);

  level.rooms.forEach((room, i) => {
    const spot = room.spot ? nearestFloor(level, Math.floor(room.spot.x / TILE), Math.floor(room.spot.y / TILE)) : nearestFloor(level, room.cx, room.cy);
    room.spot = spot;
    room.depth = depth[i];
    if (i !== startIdx) {
      for (const p of room.spawns) {
        if (walkable(get(Math.floor(p.x / TILE), Math.floor(p.y / TILE)))) level.spawns.push({ ...p, room: i });
      }
    }
  });

  const otherRooms = rng.shuffle(level.rooms.map((_, i) => i).filter((i) => i !== startIdx && i !== exitIdx && i !== far));
  level.treasure = otherRooms[0];
  level.chests.push({ ...randomFloor(level, rng, level.rooms[otherRooms[0]]), opened: false });
  if (rng.chance(0.5)) level.chests.push({ ...randomFloor(level, rng, level.rooms[otherRooms[1]]), opened: false });
  const hazardCount = rng.int(2, 5);
  for (let i = 0; i < hazardCount; i++) {
    const room = level.rooms[rng.pick(otherRooms)];
    level.hazards.push({ ...randomFloor(level, rng, room), kind: rng.pick(['spikes', 'spikes', 'urn']) });
  }
  // the city's own monuments stand in for the tomb statues
  level.props = outdoor && THEMES[level.theme].sunny ? {} : placeProps(level, makeRng((seed + 5000) >>> 0));
  return level;
}

// An outdoor room: an irregular glade with groves, a pond, stands of tall grass
// and bushes to hide in. It replaces the stamped template.
function clearing(level, rng, room, set, get) {
  const { x: ox, y: oy, cx, cy } = room;
  const p = (x, y) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
  const wob = [rng() * 6, rng() * 6];
  for (let y = oy - 1; y <= oy + RH; y++) {
    for (let x = ox - 1; x <= ox + RW; x++) {
      const dx = (x - cx) / 6.9, dy = (y - cy) / 5.4, a = Math.atan2(dy, dx);
      const edge = 1 + Math.sin(a * 3 + wob[0]) * 0.12 + Math.sin(a * 5 + wob[1]) * 0.1;
      set(x, y, Math.abs(dx) ** 2.6 + Math.abs(dy) ** 2.6 < edge ** 2.6 ? T.FLOOR : T.WALL);
    }
  }
  level.torches = level.torches.filter((t) => t.x < (ox - 1) * TILE || t.x > (ox + RW + 1) * TILE || t.y < (oy - 1) * TILE || t.y > (oy + RH + 1) * TILE);
  const patch = (tile, size) => {
    let x = ox + rng.int(1, RW - 2), y = oy + rng.int(1, RH - 2);
    for (let n = 0; n < size; n++) {
      if (get(x, y) === T.FLOOR) set(x, y, tile);
      if (rng.chance(0.55)) x += rng.chance(0.5) ? 1 : -1;
      else y += rng.chance(0.5) ? 1 : -1;
    }
  };
  if (rng.chance(0.45)) patch(T.WATER, rng.int(6, 14));
  for (let i = rng.int(4, 6); i > 0; i--) patch(T.GRASS, rng.int(8, 18));
  for (let i = rng.int(3, 5); i > 0; i--) patch(T.BUSH, rng.int(1, 3));
  for (let i = rng.int(5, 8); i > 0; i--) {
    const x = ox + rng.int(1, RW - 2), y = oy + rng.int(1, RH - 2);
    if (Math.abs(x - cx) + Math.abs(y - cy) > 2 && get(x, y) !== T.WATER) set(x, y, T.PILLAR);
  }
  const open = () => {
    for (let n = 0; n < 60; n++) {
      const x = ox + rng.int(1, RW - 2), y = oy + rng.int(1, RH - 2);
      if (get(x, y) === T.FLOOR || get(x, y) === T.GRASS) return p(x, y);
    }
    return p(cx, cy);
  };
  room.spot = open();
  room.spawns = Array.from({ length: rng.int(2, 4) }, open);
  for (let i = rng.int(2, 3); i > 0; i--) level.torches.push({ ...open(), brazier: rng.chance(0.3), lit: rng.chance(0.85) });
}

// A city square: houses with alleys between them, market awnings, palms, jars,
// reed beds and now and then a pool.
function district(level, rng, room, set, get) {
  const { x: ox, y: oy, cx, cy } = room;
  const p = (x, y) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
  level.torches = level.torches.filter((t) => t.x < (ox - 1) * TILE || t.x > (ox + RW + 1) * TILE || t.y < (oy - 1) * TILE || t.y > (oy + RH + 1) * TILE);
  for (let y = oy - 1; y <= oy + RH; y++) for (let x = ox - 1; x <= ox + RW; x++) set(x, y, T.FLOOR);
  const free = (x, y, bw, bh, gap) => {
    for (let j = y - gap; j < y + bh + gap; j++) for (let i = x - gap; i < x + bw + gap; i++) if (get(i, j) !== T.FLOOR) return false;
    return !(x - 1 <= cx && x + bw >= cx && y - 1 <= cy && y + bh >= cy);
  };
  const fill = (x, y, bw, bh, t) => { for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) set(i, j, t); };
  const place = (count, size, t, gap) => {
    for (let n = 0, tries = 0; n < count && tries < 80; tries++) {
      const [bw, bh] = size();
      const x = ox + rng.int(0, RW - bw), y = oy + rng.int(0, RH - bh);
      if (free(x, y, bw, bh, gap)) { fill(x, y, bw, bh, t); n++; }
    }
  };
  // one great monument in some squares
  if (rng.chance(0.55)) {
    const [kind, mw, mh] = rng.pick([['pylon', 4, 2], ['sphinx', 3, 2], ['colossus', 2, 2], ['fountain', 3, 2]]);
    const before = level.marks.length;
    for (let tries = 0; tries < 40 && level.marks.length === before; tries++) {
      const x = ox + rng.int(0, RW - mw), y = oy + rng.int(0, RH - mh);
      if (free(x, y, mw, mh, 1)) { fill(x, y, mw, mh, T.PILLAR); level.marks.push({ kind, x, y, w: mw, h: mh }); }
    }
  }
  place(rng.int(3, 4), () => [rng.pick([2, 2, 4]), rng.int(2, 3)], T.WALL, 1);
  if (rng.chance(0.4)) place(1, () => [rng.int(3, 4), 2], T.WATER, 1);
  place(rng.int(3, 5), () => [1, 1], T.PILLAR, 1);
  place(rng.int(2, 4), () => [rng.int(2, 3), rng.int(1, 2)], T.GRASS, 0);
  place(rng.int(2, 4), () => [1, 1], T.BUSH, 0);
  for (let i = rng.int(1, 2); i > 0; i--) {
    const aw = rng.int(2, 3), ah = 2;
    const x = ox + rng.int(0, RW - aw), y = oy + rng.int(0, RH - ah);
    if (free(x, y, aw, ah, 0) && !level.awnings.some((a) => Math.hypot(a.x / TILE - x, a.y / TILE - y) < 4)) level.awnings.push({ x: x * TILE, y: y * TILE, w: aw * TILE, h: ah * TILE });
  }
  const open = () => {
    for (let n = 0; n < 60; n++) {
      const x = ox + rng.int(0, RW - 1), y = oy + rng.int(0, RH - 1);
      if (get(x, y) === T.FLOOR || get(x, y) === T.GRASS) return p(x, y);
    }
    return p(cx, cy);
  };
  room.spot = open();
  room.spawns = Array.from({ length: rng.int(2, 4) }, open);
}

// where the big pieces stand: only on open floor with free space all round, so
// they can never close a route
function placeProps(level, rng) {
  const { w, tiles } = level;
  const props = {};
  const near = (p, x, y, d) => Math.hypot(p.x / TILE - x - 0.5, p.y / TILE - y - 0.5) < d;
  for (const room of level.rooms) {
    const keep = [room.spot, level.start, level.exit, ...level.spawns, ...level.chests, ...level.hazards, ...level.torches];
    for (const kind of [(room.c + room.r) % 2 ? 'sarcophagus' : 'statue', 'statue']) {
      const size = kind === 'sarcophagus' ? 2 : 1;
      for (let tries = 0; tries < 60; tries++) {
        const x = rng.int(room.x + 1, room.x + room.w - 1 - size);
        const y = rng.int(room.y + 1 + size, room.y + room.h - 2);
        let clear = true;
        for (let dy = -size; dy <= 1; dy++) for (let dx = -1; dx <= size; dx++) if (tiles[(y + dy) * w + x + dx] !== T.FLOOR) clear = false;
        if (!clear || keep.some((p) => near(p, x + (size - 1) / 2, y - (size - 1) / 2, 1.6 + size * 0.6))) continue;
        for (let dy = 0; dy < size; dy++) {
          for (let dx = 0; dx < size; dx++) {
            const i = (y - dy) * w + x + dx;
            tiles[i] = T.PILLAR;
            props[i] = dx || dy ? 'part' : kind;
          }
        }
        break;
      }
    }
  }
  return props;
}

function bfsRooms(n, links, from) {
  const d = new Array(n).fill(-1);
  d[from] = 0;
  const q = [from];
  while (q.length) {
    const i = q.shift();
    for (const [a, b] of links) {
      const j = a === i ? b : b === i ? a : -1;
      if (j >= 0 && d[j] < 0) {
        d[j] = d[i] + 1;
        q.push(j);
      }
    }
  }
  return d;
}

export function randomFloor(level, rng, room) {
  for (let i = 0; i < 80; i++) {
    const x = rng.int(room.x, room.x + room.w - 1);
    const y = rng.int(room.y, room.y + room.h - 1);
    const t = level.tiles[y * level.w + x];
    if (t === T.FLOOR || t === T.GRASS) return { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE };
  }
  return { ...room.spot };
}

export function nearestFloor(level, tx, ty) {
  for (let r = 0; r < 12; r++) {
    for (let y = ty - r; y <= ty + r; y++) {
      for (let x = tx - r; x <= tx + r; x++) {
        if (x < 1 || y < 1 || x >= level.w - 1 || y >= level.h - 1) continue;
        const t = level.tiles[y * level.w + x];
        if (t === T.FLOOR || t === T.GRASS) return { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE };
      }
    }
  }
  return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
}

// Flood fill without secret passages, so mandatory goals never depend on them.
export function reachable(level, from) {
  const { w, h, tiles } = level;
  const seen = new Uint8Array(w * h);
  const s = Math.floor(from.y / TILE) * w + Math.floor(from.x / TILE);
  const q = [s];
  seen[s] = 1;
  for (let head = 0; head < q.length; head++) {
    const i = q[head];
    for (const j of [i + 1, i - 1, i + w, i - w]) {
      if (j >= 0 && j < w * h && !seen[j] && walkable(tiles[j]) && tiles[j] !== T.SECRET) {
        seen[j] = 1;
        q.push(j);
      }
    }
  }
  return seen;
}

export function validate(level) {
  const problems = [];
  const seen = reachable(level, level.start);
  const ok = (p) => seen[Math.floor(p.y / TILE) * level.w + Math.floor(p.x / TILE)] === 1;
  if (!ok(level.start)) problems.push('start blocked');
  if (!ok(level.exit)) problems.push('exit unreachable');
  level.rooms.forEach((r, i) => { if (!ok(r.spot)) problems.push('room ' + i + ' objective unreachable'); });
  level.spawns = level.spawns.filter(ok);
  level.chests = level.chests.filter(ok);
  if (level.spawns.length < 8) problems.push('too few spawns');
  for (let x = 0; x < level.w; x++) {
    if (level.tiles[x] !== T.WALL || level.tiles[(level.h - 1) * level.w + x] !== T.WALL) problems.push('open border');
  }
  return problems;
}
