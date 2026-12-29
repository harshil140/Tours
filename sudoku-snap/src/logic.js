'use strict';
/* The rules of Sudoku: a grid is 81 numbers, 0 is empty */
(function (SU) {
  const PEERS = Array.from({ length: 81 }, (_, k) => { const r = k / 9 | 0, c = k % 9, s = new Set(); for (let i = 0; i < 9; i++) { s.add(r * 9 + i); s.add(i * 9 + c); s.add((((r / 3 | 0) * 3 + (i / 3 | 0)) * 9) + (c / 3 | 0) * 3 + i % 3); } s.delete(k); return [...s]; });
  /* cells that break a rule */
  const clashes = g => { const o = new Set(); for (let k = 0; k < 81; k++) if (g[k]) for (const p of PEERS[k]) if (g[p] === g[k]) { o.add(k); break; } return o; };
  /* up to `most` solutions; always the cell with the fewest choices first */
  function solve(grid, most = 2) {
    if (clashes(grid).size) return []; const g = grid.slice(), R = new Int32Array(9), C = new Int32Array(9), B = new Int32Array(9), out = [], box = k => (k / 27 | 0) * 3 + (k % 9 / 3 | 0); for (let k = 0; k < 81; k++) if (g[k]) { const b = 1 << g[k]; R[k / 9 | 0] |= b; C[k % 9] |= b; B[box(k)] |= b; } let steps = 0;
    const go = () => { if (++steps > 200000) return; let best = -1, few = 10, free = 0; for (let k = 0; k < 81; k++) if (!g[k]) { const m = ~(R[k / 9 | 0] | C[k % 9] | B[box(k)]) & 1022; let n = 0; for (let q = m; q; q &= q - 1) n++; if (n < few) { few = n; best = k; free = m; if (n < 2) break; } } if (best < 0) { out.push(g.slice()); return; }
      for (let d = 1; d < 10 && out.length < most; d++) if (free >> d & 1) { const b = 1 << d; g[best] = d; R[best / 9 | 0] |= b; C[best % 9] |= b; B[box(best)] |= b; go(); g[best] = 0; R[best / 9 | 0] ^= b; C[best % 9] ^= b; B[box(best)] ^= b; } }; go(); return out;
  }
  const UNITS = [...Array(27)].map((_, i) => Array.from({ length: 9 }, (_, j) => i < 9 ? i * 9 + j : i < 18 ? j * 9 + i - 9 : ((i - 18) / 3 | 0) * 27 + (i - 18) % 3 * 3 + (j / 3 | 0) * 9 + j % 3));
  const NAMES = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'], bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; }, one = m => 31 - Math.clz32(m);
  const cands = g => g.map((v, k) => { if (v) return 0; let m = 1022; for (const p of PEERS[k]) if (g[p]) m &= ~(1 << g[p]); return m; });
  /* the next step a person could find: { k, d, why: 'cell' | 'unit', unit } */
  function step(g, C = cands(g)) { for (let i = 0; i < 27; i++) { const u = UNITS[(i + 18) % 27]; for (let d = 1; d < 10; d++) { let at = -1, n = 0; for (const k of u) if (C[k] >> d & 1) { at = k; n++; } if (n === 1) return { k: at, d, why: 'unit', unit: (i + 18) % 27 }; } } for (let k = 0; k < 81; k++) if (C[k] && bits(C[k]) === 1) return { k, d: one(C[k]), why: 'cell' }; return null; }
  /* two harder ways to look: a digit bound to one line of a box, and pairs. Takes candidates away; true if it found something */
  function narrow(C) {
    let hit = false; const cut = (k, m) => { if (C[k] & m) { C[k] &= ~m; hit = true; } };
    for (let a = 0; a < 27; a++) for (let d = 1; d < 10; d++) { const l = UNITS[a].filter(k => C[k] >> d & 1); if (l.length < 2 || l.length > 3) continue; for (let b = 0; b < 27; b++) if (b !== a && l.every(k => UNITS[b].includes(k))) for (const k of UNITS[b]) if (!l.includes(k)) cut(k, 1 << d); } if (hit) return true;
    for (const u of UNITS) { for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) { const m = C[u[i]]; if (m && m === C[u[j]] && bits(m) === 2) for (const k of u) if (k !== u[i] && k !== u[j]) cut(k, m); } for (let d = 1; d < 10; d++) for (let e = d + 1; e < 10; e++) { const m = 1 << d | 1 << e, l = u.filter(k => C[k] & m); if (l.length === 2 && l.every(k => (C[k] & m) === m)) for (const k of l) cut(k, C[k] & ~m); } } return hit;
  }
  /* 0 to 4: how a person would have to think, and how much there is to go by */
  function grade(grid) { const g = grid.slice(), n = g.filter(Boolean).length; let C = cands(g), hard = 0; for (;;) { const q = step(g, C); if (q) { g[q.k] = q.d; C[q.k] = 0; for (const p of PEERS[q.k]) C[p] &= ~(1 << q.d); } else if (g.includes(0) && narrow(C)) hard++; else break; } return g.includes(0) ? 4 : hard ? 3 : n > 35 ? 0 : n > 29 ? 1 : 2; }
  const level = g => NAMES[grade(g)];
  /* a new sudoku of a level: fill, then take digits away in pairs as long as there is one solution */
  function make(lv, rnd = Math.random) {
    const mix = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, start = Array(81).fill(0); mix([1, 2, 3, 4, 5, 6, 7, 8, 9]).forEach((d, i) => { start[UNITS[18][i]] = d; }); mix([1, 2, 3, 4, 5, 6, 7, 8, 9]).forEach((d, i) => { const k = UNITS[22][i]; start[k] = d; }); let full = solve(start, 1)[0]; const map = [0, ...mix([1, 2, 3, 4, 5, 6, 7, 8, 9])]; full = full.map(d => map[d]);
    const g = full.slice(), want = [38, 32, 26, 0, 0][lv] + Math.floor(rnd() * 3); let n = 81; for (const k of mix([...Array(41).keys()])) { if (n <= want) break; const m = 80 - k, a = g[k], b = g[m]; g[k] = g[m] = 0; if (solve(g, 2).length !== 1) { g[k] = a; g[m] = b; } else n -= k === m ? 1 : 2; } return g;
  }
  function fresh(lv, ms = 2500, rnd = Math.random) { const t = Date.now(); let best = null, off = 9; do { const g = make(lv, rnd), d = Math.abs(grade(g) - lv); if (d < off) { off = d; best = g; } } while (off && Date.now() - t < ms); return best; }
  /* what the eye saw may hold one or two misread digits: if the grid cannot be solved, try the second guesses of the least sure cells. Returns { grid, doubt: cells to look at, ok } */
  function mend(p) {
    const g = p.map(q => q ? q.indexOf(Math.max(...q)) + 1 : 0), doubt = new Set(), odds = []; p.forEach((q, k) => { if (!q) return; const l = q.map((v, i) => [v, i + 1]).sort((a, b) => b[0] - a[0]); if (l[0][0] < .8) doubt.add(k); for (const [v, d] of l.slice(1, 4)) odds.push([v / l[0][0], k, d]); odds.push([1.02 - l[0][0], k, 0]); /* or nothing is there */ }); odds.sort((a, b) => b[0] - a[0]); const good = x => solve(x, 2).length === 1; if (solve(g, 1).length) return { grid: g, doubt, ok: true };      /* it works: hands off */
    const top = odds.slice(0, 40); for (const [, k, d] of top) { const h = g.slice(); h[k] = d; if (good(h)) return { grid: h, doubt: doubt.add(k), ok: true }; } const few = top.slice(0, 14); for (let i = 0; i < few.length; i++) for (let j = i + 1; j < few.length; j++) { if (few[i][1] === few[j][1]) continue; const h = g.slice(); h[few[i][1]] = few[i][2]; h[few[j][1]] = few[j][2]; if (good(h)) return { grid: h, doubt: doubt.add(few[i][1]).add(few[j][1]), ok: true }; }
    for (const k of clashes(g)) doubt.add(k); return { grid: g, doubt, ok: false };
  }
  Object.assign(SU, { PEERS, UNITS, NAMES, cands, step, grade, level, fresh, clashes, solve, mend });
})(globalThis.SU = globalThis.SU || {});
