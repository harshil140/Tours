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
  /* what the eye saw may hold one or two misread digits: if the grid cannot be solved, try the second guesses of the least sure cells. Returns { grid, doubt: cells to look at, ok } */
  function mend(p) {
    const g = p.map(q => q ? q.indexOf(Math.max(...q)) + 1 : 0), doubt = new Set(), odds = []; p.forEach((q, k) => { if (!q) return; const l = q.map((v, i) => [v, i + 1]).sort((a, b) => b[0] - a[0]); if (l[0][0] < .8) doubt.add(k); for (const [v, d] of l.slice(1, 4)) odds.push([v / l[0][0], k, d]); odds.push([1.02 - l[0][0], k, 0]); /* or nothing is there */ }); odds.sort((a, b) => b[0] - a[0]); const good = x => solve(x, 2).length === 1; if (solve(g, 1).length) return { grid: g, doubt, ok: true };      /* it works: hands off */
    const top = odds.slice(0, 40); for (const [, k, d] of top) { const h = g.slice(); h[k] = d; if (good(h)) return { grid: h, doubt: doubt.add(k), ok: true }; } const few = top.slice(0, 14); for (let i = 0; i < few.length; i++) for (let j = i + 1; j < few.length; j++) { if (few[i][1] === few[j][1]) continue; const h = g.slice(); h[few[i][1]] = few[i][2]; h[few[j][1]] = few[j][2]; if (good(h)) return { grid: h, doubt: doubt.add(few[i][1]).add(few[j][1]), ok: true }; }
    for (const k of clashes(g)) doubt.add(k); return { grid: g, doubt, ok: false };
  }
  Object.assign(SU, { PEERS, clashes, solve, mend });
})(globalThis.SU = globalThis.SU || {});
