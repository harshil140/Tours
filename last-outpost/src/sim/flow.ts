import { HUT, OBSTACLES, WORLD } from '../data/map';

const CELL = 28, X0 = -84, Y0 = -84, COLS = Math.ceil((WORLD.w + 168) / CELL), ROWS = Math.ceil((WORLD.h + 168) / CELL);

export function blocked(x: number, y: number, pad = 0): boolean {
  for (const o of OBSTACLES) {
    const dx = (x - o.x) / (o.rx + pad), dy = (y - o.y) / (o.ry + pad);
    if (dx * dx + dy * dy < 1) return true;
  }
  return false;
}

/** Dijkstra flow field toward the outpost, shared by every enemy. */
function buildField(): Float32Array {
  const dist = new Float32Array(COLS * ROWS).fill(Infinity);
  const solid = new Uint8Array(COLS * ROWS);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++)
    solid[j * COLS + i] = blocked(X0 + (i + 0.5) * CELL, Y0 + (j + 0.5) * CELL, 14) ? 1 : 0;
  const start = Math.floor((HUT.y - Y0) / CELL) * COLS + Math.floor((HUT.x - X0) / CELL);
  dist[start] = 0;
  const open = [start];
  while (open.length) {
    let best = 0;
    for (let k = 1; k < open.length; k++) if (dist[open[k]] < dist[open[best]]) best = k;
    const cur = open[best];
    open[best] = open[open.length - 1]; open.pop();
    const ci = cur % COLS, cj = (cur / COLS) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = ci + di, j = cj + dj;
      if ((!di && !dj) || i < 0 || j < 0 || i >= COLS || j >= ROWS) continue;
      const n = j * COLS + i;
      if (solid[n]) continue;
      const d = dist[cur] + (di && dj ? 1.414 : 1);
      if (d < dist[n]) { if (dist[n] === Infinity) open.push(n); dist[n] = d; }
    }
  }
  return dist;
}

let field: Float32Array | null = null;

export function flowDir(x: number, y: number, out: { x: number; y: number }) {
  field ??= buildField();
  const i = Math.floor((x - X0) / CELL), j = Math.floor((y - Y0) / CELL);
  let bi = 0, bj = 0, best = Infinity;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const ni = i + di, nj = j + dj;
    if (ni < 0 || nj < 0 || ni >= COLS || nj >= ROWS) continue;
    const d = field[nj * COLS + ni];
    if (d < best) { best = d; bi = ni; bj = nj; }
  }
  let tx = HUT.x, ty = HUT.y;
  if (best > 2 && best < Infinity) { tx = X0 + (bi + 0.5) * CELL; ty = Y0 + (bj + 0.5) * CELL; }
  const dx = tx - x, dy = ty - y, len = Math.hypot(dx, dy) || 1;
  out.x = dx / len; out.y = dy / len;
}
