'use strict';
/* Canvas battlefield. World units are tiles; in portrait the board is transposed so it stays large. */
(function () {
  const { MAP, TOWERS, Art } = OMW;
  const TAU = Math.PI * 2;

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.c = canvas.getContext('2d');
      this.parts = []; this.nums = []; this.arcs = []; this.labels = []; this.booms = []; this.clouds = [];
      this.shake = 0; this.time = 0; this.portrait = false; this.scale = 40; this.ox = 0; this.oy = 0; this.dpr = 1;
      this.glows = {};
      this.opts = { numbers: true, shake: true };
    }
    resize() {
      const box = this.cv.parentElement.getBoundingClientRect();
      const W = Math.max(50, box.width), H = Math.max(50, box.height);
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.cv.width = Math.round(W * this.dpr); this.cv.height = Math.round(H * this.dpr);
      this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
      this.W = W; this.H = H;
      const land = Math.min(W / MAP.cols, H / MAP.rows), port = Math.min(W / MAP.rows, H / MAP.cols);
      this.portrait = port > land * 1.05;
      this.scale = this.portrait ? port : land;
      const bw = (this.portrait ? MAP.rows : MAP.cols) * this.scale, bh = (this.portrait ? MAP.cols : MAP.rows) * this.scale;
      this.ox = (W - bw) / 2; this.oy = (H - bh) / 2;
      this.paintBackground();
    }
    /* world (tile centre coords) -> css pixels */
    sx(x, y) { return this.ox + ((this.portrait ? y : x) + 0.5) * this.scale; }
    sy(x, y) { return this.oy + ((this.portrait ? x : y) + 0.5) * this.scale; }
    tileAt(px, py) {
      const u = Math.floor((px - this.ox) / this.scale), v = Math.floor((py - this.oy) / this.scale);
      const x = this.portrait ? v : u, y = this.portrait ? u : v;
      return MAP.inBounds(x, y) ? { x, y } : null;
    }
    ang(a) { return this.portrait ? Math.PI / 2 - a : a; }

    paintBackground() {
      const bg = this.bg || (this.bg = document.createElement('canvas'));
      bg.width = this.cv.width; bg.height = this.cv.height;
      const c = bg.getContext('2d'), s = this.scale, rng = new OMW.Rng(77);
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.fillStyle = '#090a10'; c.fillRect(0, 0, this.W, this.H);
      for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) {
        const px = this.sx(x, y) - s / 2, py = this.sy(x, y) - s / 2;
        if (MAP.isPath(x, y)) {
          c.fillStyle = '#2b2119'; c.fillRect(px, py, s + 0.5, s + 0.5);
          for (let i = 0; i < 7; i++) { c.fillStyle = rng.chance(0.5) ? '#372a1e' : '#211912'; c.beginPath(); c.arc(px + rng.next() * s, py + rng.next() * s, s * (0.03 + rng.next() * 0.07), 0, TAU); c.fill(); }
        } else {
          const l = 15 + rng.int(6);
          c.fillStyle = `hsl(228 14% ${l}%)`; c.fillRect(px + 1.5, py + 1.5, s - 3, s - 3);
          c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(px + 1.5, py + 1.5, s - 3, 2);
          c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(px + 1.5, py + s - 3.5, s - 3, 2);
          if (rng.chance(0.25)) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1; c.beginPath(); let qx = px + rng.next() * s, qy = py + 4; c.moveTo(qx, qy); for (let i = 0; i < 3; i++) { qx += (rng.next() - 0.5) * s * 0.4; qy += s * 0.18; c.lineTo(qx, qy); } c.stroke(); }
        }
      }
      /* glowing rune line along the road */
      c.strokeStyle = 'rgba(120,190,255,.20)'; c.lineWidth = Math.max(1, s * 0.05); c.setLineDash([s * 0.12, s * 0.22]);
      c.beginPath();
      MAP.way.forEach(([x, y], i) => (i ? c.lineTo(this.sx(x, y), this.sy(x, y)) : c.moveTo(this.sx(x, y), this.sy(x, y))));
      c.stroke(); c.setLineDash([]);
      const g = c.createRadialGradient(this.W / 2, this.H / 2, s * 2, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.7);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)');
      c.fillStyle = g; c.fillRect(0, 0, this.W, this.H);
    }

    glow(color) {
      let g = this.glows[color];
      if (!g) {
        g = this.glows[color] = document.createElement('canvas'); g.width = g.height = 64;
        const c = g.getContext('2d'), r = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, color); r.addColorStop(0.35, color + '99'); r.addColorStop(1, color + '00');
        c.fillStyle = r; c.fillRect(0, 0, 64, 64);
      }
      return g;
    }
    blob(color, x, y, r, a) { const c = this.c; c.globalAlpha = a === undefined ? 1 : a; c.drawImage(this.glow(color), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }

    burst(x, y, color, n, spd, size, grav) {
      for (let i = 0; i < n && this.parts.length < 260; i++) {
        const a = Math.random() * TAU, v = spd * (0.35 + Math.random());
        this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: grav || 0, life: 0.3 + Math.random() * 0.4, t: 0, c: color, s: size * (0.6 + Math.random()) });
      }
    }
    consume(sim) {
      const A = OMW.Audio;
      for (const f of sim.fxq) {
        switch (f.k) {
          case 'num': if (this.opts.numbers && this.nums.length < 60) this.nums.push({ x: f.x + (Math.random() - 0.5) * 0.4, y: f.y, v: f.v, c: f.c, crit: f.crit, small: f.small, t: 0 }); if (f.crit) this.burst(f.x, f.y, '#ffe36b', 6, 2.4, 0.05); break;
          case 'boom': if (this.booms.length < 30) this.booms.push({ x: f.x, y: f.y, r: f.r, c: f.c, t: 0 }); this.burst(f.x, f.y, f.c, 12, f.r * 3, 0.09); this.burst(f.x, f.y, '#fff3c0', 4, f.r * 2, 0.05); A.play('boom'); break;
          case 'bolt': if (this.arcs.length < 90) this.arcs.push({ f, t: 0, life: 0.14, jag: true }); A.play('bolt'); break;
          case 'arc': if (this.arcs.length < 90) this.arcs.push({ f, t: 0, life: 0.3 }); break;
          case 'drain': if (this.arcs.length < 90) this.arcs.push({ f, t: 0, life: 0.18, drain: true }); break;
          case 'ring': if (this.booms.length < 40) this.booms.push({ x: f.x, y: f.y, r: f.r, c: f.c, t: 0, ring: true }); break;
          case 'cloud': if (this.clouds.length < 20) this.clouds.push({ x: f.x, y: f.y, r: f.r, t: 0 }); break;
          case 'label': if (this.labels.length < 6) this.labels.push({ x: f.x, y: f.y, text: f.text, t: 0 }); break;
          case 'die': this.burst(f.x, f.y, f.c, f.boss ? 50 : 6, f.boss ? 4 : 1.8, f.boss ? 0.14 : 0.07, 2); A.play('die'); break;
          case 'coin': this.burst(f.x, f.y, '#ffd24a', 4, 1.6, 0.06, 4); A.play('coin'); break;
          case 'freeze': this.burst(f.x, f.y, '#cdf4ff', 8, 1.6, 0.06); A.play('freeze'); break;
          case 'shake': if (this.opts.shake) this.shake = Math.max(this.shake, f.a); break;
          case 'leak': this.burst(MAP.cols - 0.6, 5, '#ff4a5a', 24, 3, 0.1); if (this.opts.shake) this.shake = 7; A.play('leak'); break;
        }
      }
      sim.fxq.length = 0;
    }
    clearFx() { this.parts = []; this.nums = []; this.arcs = []; this.labels = []; this.booms = []; this.clouds = []; this.shake = 0; }

    /* view: {run, sim, selected, ghost:{type,x,y,ok,links}, moving, showGrid} ; dt is visual time */
    draw(view, dt, simDt) {
      const c = this.c, s = this.scale, { sim, run } = view;
      this.time += dt;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.drawImage(this.bg, 0, 0, this.W, this.H);
      if (this.shake > 0.2) { c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake); this.shake *= Math.pow(0.02, dt); }
      const X = (x, y) => this.sx(x, y), Y = (x, y) => this.sy(x, y);
      const T = this.time;

      /* portals */
      const [ex, ey] = MAP.way[0], last = MAP.way[MAP.way.length - 1];
      for (const [px, py, col] of [[ex + 0.35, ey, '#b05cff'], [last[0] - 0.35, last[1], '#ff5a5a']]) {
        this.blob(col, X(px, py), Y(px, py), s * (0.75 + Math.sin(T * 3) * 0.06), 0.75);
        c.strokeStyle = col; c.lineWidth = 2;
        for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(X(px, py), Y(px, py), s * (0.24 + i * 0.12), T * (i ? -2 : 2), T * (i ? -2 : 2) + 4); c.stroke(); }
      }

      /* adjacency links */
      const seen = new Set();
      for (const t of run.towers) for (const o of sim.trueNeighbors(t)) {
        const key = t.id < o.id ? t.id + ':' + o.id : o.id + ':' + t.id;
        if (seen.has(key)) continue; seen.add(key);
        const fusion = OMW.FUSIONS.some(f => (f.a === t.type && f.b === o.type) || (f.b === t.type && f.a === o.type));
        const sel = view.selected && (view.selected.id === t.id || view.selected.id === o.id);
        const col = fusion ? '#ffd86b' : (t.type === 'chronos' || o.type === 'chronos') ? '#6ef2d0' : (t.type === 'reactor' || o.type === 'reactor') ? '#4ac8ff' : '#8b93b8';
        c.strokeStyle = col; c.globalAlpha = sel ? 0.95 : 0.34; c.lineWidth = s * (sel ? 0.09 : 0.055);
        c.beginPath(); c.moveTo(X(t.x, t.y), Y(t.x, t.y) + s * 0.28); c.lineTo(X(o.x, o.y), Y(o.x, o.y) + s * 0.28); c.stroke();
        c.globalAlpha = 1;
        const k = (T * 0.7 + (t.id % 5) / 5) % 1;
        this.blob(col, X(t.x, t.y) + (X(o.x, o.y) - X(t.x, t.y)) * k, Y(t.x, t.y) + s * 0.28 + (Y(o.x, o.y) - Y(t.x, t.y)) * k, s * 0.12, sel ? 1 : 0.6);
      }

      /* buildable highlight while placing */
      if (view.showGrid) {
        for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) {
          if (!OMW.Run.canPlace(run, x, y)) continue;
          c.strokeStyle = 'rgba(150,220,255,.35)'; c.lineWidth = 1;
          c.strokeRect(X(x, y) - s * 0.42, Y(x, y) - s * 0.42, s * 0.84, s * 0.84);
        }
      }
      const rangeRing = (x, y, st, color) => {
        c.beginPath(); c.arc(X(x, y), Y(x, y), st.range * s, 0, TAU);
        c.fillStyle = color + '18'; c.fill(); c.strokeStyle = color + 'cc'; c.lineWidth = 1.5; c.setLineDash([6, 5]); c.stroke(); c.setLineDash([]);
        if (st.minRange) { c.beginPath(); c.arc(X(x, y), Y(x, y), st.minRange * s, 0, TAU); c.fillStyle = 'rgba(255,70,70,.12)'; c.fill(); }
      };
      if (view.selected) rangeRing(view.selected.x, view.selected.y, sim.stats4(view.selected), TOWERS[view.selected.type].color);

      for (const cl of this.clouds) { cl.t += simDt; this.blob('#6fbf3a', X(cl.x, cl.y), Y(cl.x, cl.y), cl.r * s * 1.2, Math.max(0, 0.5 - cl.t)); }
      this.clouds = this.clouds.filter(q => q.t < 0.5);

      /* towers */
      const sorted = run.towers.slice().sort((a, b) => Y(a.x, a.y) - Y(b.x, b.y));
      for (const t of sorted) {
        const r = sim.rt(t), px = X(t.x, t.y), py = Y(t.x, t.y);
        if (r.boost > 0) this.blob('#4ac8ff', px, py, s * 0.75, 0.55);
        if (view.selected === t) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(px - s * 0.47, py - s * 0.47, s * 0.94, s * 0.94); }
        c.save(); c.translate(px, py); c.scale(s / 100, s / 100);
        Art.drawTower(c, t.type, this.ang(r.angle), r.anim, T + t.id * 0.7);
        c.restore();
        const pips = t.a + t.b;
        for (let i = 0; i < pips; i++) { c.fillStyle = i < t.a ? '#ffd86b' : '#7fd8ff'; c.fillRect(px - pips * s * 0.055 + i * s * 0.11, py + s * 0.4, s * 0.075, s * 0.075); }
        if (t.emp) this.text('+' + t.emp, px + s * 0.34, py - s * 0.34, s * 0.22, '#ffd86b');
        if (t.type === 'reactor' || t.type === 'overload') {
          const cap = sim.baseStats(t).ex.capacity;
          c.strokeStyle = '#bdeeff'; c.lineWidth = s * 0.06; c.beginPath(); c.arc(px, py - s * 0.12, s * 0.4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, r.energy / cap)); c.stroke();
        }
        if (r.charge > 0) this.text('x' + Math.round(r.charge), px - s * 0.34, py - s * 0.34, s * 0.22, '#ff9a8a');
        if (r.stun > 0) { this.blob('#ff4a5a', px, py, s * 0.6, 0.7); this.text('STUN', px, py - s * 0.4, s * 0.2, '#fff'); }
      }

      /* enemies */
      for (const e of sim.enemies) {
        if (e.dead) continue;
        const px = X(e.x, e.y), py = Y(e.x, e.y), r = e.def.size * s;
        if (e.def.aura) { c.strokeStyle = 'rgba(232,210,122,.35)'; c.lineWidth = 1.5; c.beginPath(); c.arc(px, py, e.def.aura * s, 0, TAU); c.stroke(); }
        if (e.burnN > 0) this.blob('#ff6a1f', px, py, r * 1.9, 0.55 + Math.sin(T * 20 + e.id) * 0.15);
        if (e.poisonN > 0) this.blob('#7ee03a', px, py, r * (1.4 + Math.min(1, e.poisonN / 40)), 0.55);
        if (e.infectT > 0) this.blob('#e0489c', px, py, r * 1.5, 0.4);
        c.save(); c.translate(px, py); c.scale(s / 100, s / 100); Art.drawEnemy(c, e, T); c.restore();
        if (e.flash > 0) this.blob('#ffffff', px, py, r * 1.2, 0.6);
        if (e.frozen > 0) { c.fillStyle = 'rgba(170,230,255,.55)'; c.strokeStyle = '#e8fbff'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; const rr = r * (i % 2 ? 1.15 : 1.45); c[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * rr, py + Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); }
        else if (e.chillT > 0) this.blob('#7fd8ff', px, py + r * 0.6, r, 0.6);
        if (e.shield > 0) { c.strokeStyle = 'rgba(140,180,255,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(px, py, r * 1.35, 0, TAU * Math.min(1, e.shield / e.maxShield)); c.stroke(); }
        if (e.guard) { c.fillStyle = '#e8d27a'; c.fillRect(px + r, py - r, s * 0.07, s * 0.07); }
        if (e.mark > 0) { c.fillStyle = '#ffd24a'; c.beginPath(); c.moveTo(px, py - r * 1.9); c.lineTo(px + s * 0.07, py - r * 1.9 + s * 0.08); c.lineTo(px, py - r * 1.9 + s * 0.16); c.lineTo(px - s * 0.07, py - r * 1.9 + s * 0.08); c.fill(); }
        if (e.hp < e.maxHp || e.boss) {
          const w = e.boss ? s * 1.3 : r * 2.2, by = py - r * 1.5 - 4;
          c.fillStyle = '#000b'; c.fillRect(px - w / 2 - 1, by - 1, w + 2, e.boss ? 7 : 5);
          c.fillStyle = e.boss ? '#ff4a6a' : '#e8e2d4'; c.fillRect(px - w / 2, by, w * Math.max(0, e.hp / e.maxHp), e.boss ? 5 : 3);
          if (e.boss) this.text(e.def.name + (e.adapt ? ' · resists ' + e.adapt : ''), px, by - 8, Math.max(10, s * 0.22), '#ffd0d8');
        }
      }

      /* projectiles */
      c.globalCompositeOperation = 'lighter';
      for (const p of sim.shots) {
        const px = X(p.x, p.y), py = Y(p.x, p.y) - (p.h || 0) * s;
        if (p.kind === 'bolt') { const a = Math.atan2(Y(p.tx, p.ty) - py, X(p.tx, p.ty) - px); c.strokeStyle = p.c; c.lineWidth = s * 0.06; c.beginPath(); c.moveTo(px - Math.cos(a) * s * 0.3, py - Math.sin(a) * s * 0.3); c.lineTo(px, py); c.stroke(); this.blob('#fff2c8', px, py, s * 0.1); }
        else { const big = p.kind === 'mortar'; this.blob(p.c, px, py, s * (big ? 0.28 : 0.18)); this.blob('#ffffff', px, py, s * (big ? 0.1 : 0.06)); if (Math.random() < 0.3 && this.parts.length < 200) this.parts.push({ x: p.x, y: p.y - (p.h || 0), vx: 0, vy: 0, g: 0, life: 0.25, t: 0, c: p.c, s: 0.07 }); }
      }
      /* arcs */
      for (const a of this.arcs) {
        a.t += Math.max(simDt, dt * 0.5);
        const f = a.f, x1 = X(f.x, f.y), y1 = Y(f.x, f.y) - s * 0.3, x2 = X(f.x2, f.y2), y2 = Y(f.x2, f.y2);
        const k = 1 - a.t / a.life;
        if (k <= 0) continue;
        c.globalAlpha = k; c.strokeStyle = f.c;
        for (let pass = 0; pass < 2; pass++) {
          c.lineWidth = pass ? 1.5 : s * (a.drain ? 0.07 : 0.1); if (pass) c.strokeStyle = '#fff';
          c.beginPath(); c.moveTo(x1, y1);
          if (a.jag) for (let i = 1; i < 5; i++) c.lineTo(x1 + (x2 - x1) * i / 5 + (Math.random() - 0.5) * s * 0.3, y1 + (y2 - y1) * i / 5 + (Math.random() - 0.5) * s * 0.3);
          else c.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 - s * 0.5, x2, y2);
          c.lineTo(x2, y2); c.stroke();
        }
        c.globalAlpha = 1;
      }
      this.arcs = this.arcs.filter(a => a.t < a.life);
      for (const b of this.booms) {
        b.t += Math.max(simDt, dt * 0.5);
        const k = Math.min(1, b.t / 0.35), px = X(b.x, b.y), py = Y(b.x, b.y);
        if (!b.ring) this.blob(b.c, px, py, b.r * s * (0.5 + k * 0.7), (1 - k) * 0.9);
        c.globalAlpha = 1 - k; c.strokeStyle = b.c; c.lineWidth = 2 + (1 - k) * 4; c.beginPath(); c.arc(px, py, b.r * s * (0.25 + 0.75 * k), 0, TAU); c.stroke(); c.globalAlpha = 1;
      }
      this.booms = this.booms.filter(b => b.t < 0.35);
      for (const p of this.parts) {
        p.t += Math.max(simDt, dt * 0.4); p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt;
        this.blob(p.c, X(p.x, p.y), Y(p.x, p.y), p.s * s * 1.6, Math.max(0, 1 - p.t / p.life));
      }
      this.parts = this.parts.filter(p => p.t < p.life);
      c.globalCompositeOperation = 'source-over';

      for (const n of this.nums) {
        n.t += dt;
        const size = Math.max(9, s * (n.crit ? 0.36 : n.small ? 0.19 : 0.23)) * (n.crit ? 1 + Math.max(0, 0.15 - n.t) * 3 : 1);
        c.globalAlpha = Math.max(0, 1 - n.t / 0.8);
        this.text(OMW.fmt(Math.max(1, n.v)) + (n.crit ? '!' : ''), X(n.x, n.y), Y(n.x, n.y) - s * 0.35 - n.t * s * 0.6, size, n.c);
        c.globalAlpha = 1;
      }
      this.nums = this.nums.filter(n => n.t < 0.8);
      for (const l of this.labels) {
        l.t += dt;
        c.globalAlpha = Math.min(1, (1.3 - l.t) * 3);
        const size = Math.max(10, s * 0.24);
        c.font = `700 ${size}px system-ui, sans-serif`;
        const w = c.measureText(l.text).width + 12;
        const px = Math.max(w / 2, Math.min(this.W - w / 2, X(l.x, l.y))), py = Math.max(size, Y(l.x, l.y) - s * 0.75 - l.t * 8);
        c.fillStyle = 'rgba(12,10,24,.85)'; c.fillRect(px - w / 2, py - size * 0.75, w, size * 1.5);
        c.fillStyle = '#c9a8ff'; c.fillRect(px - w / 2, py + size * 0.75 - 2, w, 2);
        this.text(l.text, px, py, size, '#fff');
        c.globalAlpha = 1;
      }
      this.labels = this.labels.filter(l => l.t < 1.3);

      /* placement ghost */
      const g = view.ghost;
      if (g) {
        const st = sim.stats4({ id: -1, type: g.type, x: g.x, y: g.y, a: 0, b: 0, emp: 0, perm: 0, spent: 0, fusion: 0 });
        sim._true.delete(-1); sim._adj.delete(-1);
        const px = X(g.x, g.y), py = Y(g.x, g.y);
        rangeRing(g.x, g.y, st, g.ok ? TOWERS[g.type].color : '#ff4a4a');
        for (const l of g.links) if (l.tower) { c.strokeStyle = l.kind === 'fusion' ? '#ffd86b' : '#aef0ff'; c.lineWidth = 3; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(px, py); c.lineTo(X(l.tower.x, l.tower.y), Y(l.tower.x, l.tower.y)); c.stroke(); c.setLineDash([]); }
        c.globalAlpha = 0.75; c.save(); c.translate(px, py); c.scale(s / 100, s / 100); Art.drawTower(c, g.type, this.ang(-Math.PI / 2), 0, T); c.restore(); c.globalAlpha = 1;
        c.strokeStyle = g.ok ? '#8effa0' : '#ff5a5a'; c.lineWidth = 2; c.strokeRect(px - s * 0.47, py - s * 0.47, s * 0.94, s * 0.94);
      }
    }
    text(str, x, y, size, color) {
      const c = this.c;
      c.font = `800 ${size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = Math.max(2, size * 0.22); c.strokeStyle = 'rgba(5,6,12,.9)'; c.strokeText(str, x, y);
      c.fillStyle = color; c.fillText(str, x, y);
    }
  }
  OMW.Renderer = Renderer;
})();
