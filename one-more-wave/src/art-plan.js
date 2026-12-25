'use strict';
/* === placing a tower === the building grid, the circle of ground every tower keeps to itself, and the tower in hand with its reach.
   Drawing and picking only: the rules are in Run.canPlace and MAP.sites. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW, FREE = '#8ea2ff', BAD = '#ff4a4a';
  const own = () => OMW.SPACE / 2;

  /* the grid as one path in tiles, so a dragged map costs a single stroke; lines follow the hills */
  R.gridPath = function () {
    const key = MAP.id + (this.portrait ? 'p' : ''); if (this._grid && this._grid.key === key) return this._grid;
    const g = 1 / OMW.GRID, cells = new Set(), line = new Path2D(), fill = new Path2D(), high = new Path2D(), at = (x, y) => (this.portrait ? [y + .5, x + .5] : [x + .5, y + .5 - (MAP.relief ? MAP.lift(x, y) : 0)]);
    /* a tower covers more than its middle, so the grid reaches one cell past the outermost spots */
    for (const [x, y] of MAP.sites) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!i || !j) cells.add(Math.round((y / g + j)) * 4096 + Math.round(x / g + i));
    const seen = new Set(), seg = (x0, y0, x1, y1) => { const k = [x0, y0, x1, y1].join(); if (seen.has(k)) return; seen.add(k); line.moveTo(...at(x0, y0)); line.lineTo(...at(x1, y1)); };
    for (const n of cells) { const x = (n % 4096) * g - g / 2, y = Math.floor(n / 4096) * g - g / 2, p = MAP.high(x + g / 2, y + g / 2) ? high : fill; p.moveTo(...at(x, y)); p.lineTo(...at(x + g, y)); p.lineTo(...at(x + g, y + g)); p.lineTo(...at(x, y + g)); p.closePath(); seg(x, y, x + g, y); seg(x, y + g, x + g, y + g); seg(x, y, x, y + g); seg(x + g, y, x + g, y + g); }
    return (this._grid = { key, line, fill, high });
  };

  R.plan = function (view, dt, X, Y) {
    this._plan = view.showGrid ? Math.min(1, (this._plan || 0) + dt * 6) : Math.max(0, (this._plan || 0) - dt * 8); const a = this._plan; if (!a) return;
    const c = this.c, s = this.scale, G = this.gridPath(), g = view.ghost;
    c.save(); c.globalAlpha = a; c.translate(this.ox, this.oy); c.scale(s, s);
    c.fillStyle = 'rgba(255,255,255,.07)'; c.fill(G.fill); c.fillStyle = 'rgba(90,190,255,.22)'; c.fill(G.high);
    c.strokeStyle = 'rgba(10,14,24,.35)'; c.lineWidth = 2.6 / s; c.stroke(G.line); c.strokeStyle = 'rgba(255,255,255,.72)'; c.lineWidth = 1 / s; c.stroke(G.line); c.restore();
    /* every tower shows the ground it holds; those in the way turn red */
    const r = own() * s * (.6 + .4 * a);
    for (const t of view.run.towers) {
      if (t === view.moving) continue; const hit = g && OMW.apart(t, g) < OMW.SPACE - 1e-6, px = X(t.x, t.y), py = Y(t.x, t.y), col = hit ? BAD : FREE;
      c.save(); c.globalAlpha = a; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fillStyle = col + (hit ? '70' : '48'); c.fill(); c.strokeStyle = 'rgba(8,10,24,.6)'; c.lineWidth = 4; c.stroke(); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); c.restore();
    }
  };

  /* the tower in hand: a wide veil for its reach, its own ground, and a line to every neighbour it would link with */
  R.ghost = function (view, sim, X, Y, T) {
    const c = this.c, s = this.scale, g = view.ghost, id = view.moving ? view.moving.id : -1, forget = () => { sim._true.delete(id); sim._adj.delete(id); };
    forget(); const st = sim.stats4({ a: 0, b: 0, emp: 0, perm: 0, spent: 0, fusion: 0, ...(view.moving || {}), id, type: g.type, x: g.x, y: g.y }); forget();
    const px = X(g.x, g.y), py = Y(g.x, g.y), col = g.ok ? FREE : BAD, beat = .5 + .5 * Math.sin(T * 5);
    this._reach = this._reach === undefined ? 0 : this._reach; this._reach += ((st.range || 0) - this._reach) * .25;
    const disc = (r, fill, line) => { c.beginPath(); c.arc(px, py, r, 0, TAU); c.fillStyle = fill; c.fill(); if (line) { c.strokeStyle = 'rgba(8,10,24,.55)'; c.lineWidth = 4; c.stroke(); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); } };
    if (st.range) { disc(this._reach * s, col + (g.ok ? '40' : '50'), true); if (st.minRange) disc(st.minRange * s, 'rgba(255,70,70,.16)'); }
    else disc(OMW.LINK * s, col + '30', false);
    if (g.ok) for (const o of new Set(g.links.map(l => l.tower).filter(Boolean))) {
      const l = g.links.filter(q => q.tower === o), tint = l.some(q => q.kind === 'fusion') ? '#ffd86b' : l.some(q => q.kind === 'energy') ? '#4ac8ff' : '#6ef2d0', x = X(o.x, o.y), y = Y(o.x, o.y);
      c.lineCap = 'round'; c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.strokeStyle = 'rgba(8,10,24,.6)'; c.lineWidth = 7; c.stroke(); c.strokeStyle = tint; c.lineWidth = 3 + beat * 1.5; c.stroke(); const q = T * 1.2 % 1; this.blob(tint, px + (x - px) * q, py + (y - py) * q, s * .2);
    }
    disc(own() * s, col + '5a', true);
    c.globalAlpha = g.ok ? .92 : .6; this.drawTowerAt({ x: g.x, y: g.y }, g.type, this.ang(-Math.PI / 2), 0, T, 0); c.globalAlpha = 1;
    /* four small arrows: it can be dragged */
    c.strokeStyle = g.ok ? '#ffffff' : '#ffd0d0'; c.lineWidth = 2.4; c.lineCap = c.lineJoin = 'round'; for (let i = 0; i < 4; i++) { c.save(); c.translate(px, py); c.rotate(i * TAU / 4); const d = (own() + .16 + beat * .05) * s; c.beginPath(); c.moveTo(d, -s * .08); c.lineTo(d + s * .08, 0); c.lineTo(d, s * .08); c.stroke(); c.restore(); }
  };

  /* one sign in the middle of every clearing without a tower */
  R.signs = function (run) {
    const Z = MAP.def.zones; if (!Z) return [];
    if (this._signsOf !== MAP.id) { this._signsOf = MAP.id; this._signs = Z.map(z => { let b = null, m = 1e9; for (const q of MAP.sites) { const d = Math.hypot(q[0] - z[0], q[1] - z[1]); if (d < m) { m = d; b = q; } } return b; }); }
    const used = new Set(run.towers.map(t => MAP.zone(t.x, t.y))); return this._signs.filter((q, i) => q && !used.has(i));
  };

  /* the tower under a finger: its building as well as its foot */
  R.towerAtPx = function (run, px, py) {
    let best = null, bd = 1e9; const s = this.scale, u = px - this.pan.x, v = py - this.pan.y;
    for (const t of run.towers) { const dx = u - this.sx(t.x, t.y), dy = v - this.sy(t.x, t.y); if (Math.abs(dx) > Math.max(20, s * .48) || dy > Math.max(20, s * .5) || dy < -s * 1.05) continue; const d = Math.hypot(dx, dy < 0 ? dy * .55 : dy); if (d < bd) { bd = d; best = t; } }
    return best;
  };
})();
