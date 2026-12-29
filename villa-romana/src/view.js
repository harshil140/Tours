'use strict';
/* Paints the town: the land, footpaths that appear where people walk, houses, people with their loads, carts, sheep, turning sails, smoke and cloud shadows. Reads the town, never changes it. */
(function () {
  const VR = globalThis.VR, { BUILDINGS, LAND, GOODS } = VR, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };
  const V = LAND.view, PATH = 26; /* pixels per tile of the footpath layer */
  class View {
    constructor(canvas) { this.cv = canvas; this.c = canvas.getContext('2d', { alpha: false }); this.cam = { x: 13, y: 6.6, s: 30 }; this.time = 0; this.fx = []; this.puffs = []; this.ghost = null; this.sel = null; this.paths = null; this.resize(); }
    resize() { const d = Math.min(3, globalThis.devicePixelRatio || 1), r = this.cv.getBoundingClientRect(); this.W = r.width || innerWidth; this.H = r.height || innerHeight; this.d = d; this.cv.width = Math.round(this.W * d); this.cv.height = Math.round(this.H * d); this.hold(); }
    get least() { return Math.max(this.W / (V[2] - V[0]), this.H / (V[3] - V[1])); }
    hold() { const q = this.cam; q.s = clamp(q.s, this.least, Math.max(this.least * 2.4, 64)); const w = this.W / q.s / 2, h = this.H / q.s / 2; q.x = clamp(q.x, V[0] + w, V[2] - w); q.y = clamp(q.y, V[1] + h, V[3] - h); }
    home() { this.cam = { x: 13, y: 6.7, s: Math.max(this.least, Math.min(this.W / 21, this.H / 10.2)) }; this.hold(); }
    sx(x) { return (x - this.cam.x) * this.cam.s + this.W / 2; } sy(y) { return (y - this.cam.y) * this.cam.s + this.H / 2; }
    at(px, py) { return [(px - this.W / 2) / this.cam.s + this.cam.x, (py - this.H / 2) / this.cam.s + this.cam.y]; }
    zoom(k, px, py) { const [x, y] = this.at(px, py); this.cam.s = clamp(this.cam.s * k, this.least, Math.max(this.least * 2.4, 64)); this.cam.x = x - (px - this.W / 2) / this.cam.s; this.cam.y = y - (py - this.H / 2) / this.cam.s; this.hold(); }
    drag(dx, dy) { this.cam.x -= dx / this.cam.s; this.cam.y -= dy / this.cam.s; this.hold(); }
    /* one picture with its foot at (x, y) on the ground */
    pic(name, x, y, o) { const im = VR.IMG[name], a = VR.ART[name]; if (!im || !a) return; const k = this.cam.s / a[4] * (o && o.k || 1), c = this.c, px = this.sx(x), py = this.sy(y); if (px + a[0] * k < -20 || px - a[0] * k > this.W + 20 || py - a[1] * k > this.H + 60 || py + a[1] * k < -20) return; const m = o && o.flip ? -1 : 1; if (m < 0 || o && (o.rot || o.sy)) { c.save(); c.translate(px, py); if (o.rot) c.rotate(o.rot); c.scale(m, o.sy || 1); c.drawImage(im, -a[2] * k, -a[3] * k, a[0] * k, a[1] * k); c.restore(); } else c.drawImage(im, px - a[2] * k, py - a[3] * k, a[0] * k, a[1] * k); }
    /* ---------- footpaths ---------- */
    fresh() { this.paths = document.createElement('canvas'); this.paths.width = LAND.w * PATH; this.paths.height = LAND.h * PATH; this.worn = 0; this.fx = []; this.puffs = []; this.flock = new Map(); }
    tread(p) { const g = this.paths.getContext('2d'), x = p.x * PATH, y = (p.y + 0.02) * PATH, r = PATH * (0.13 + 0.1 * Math.random()), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(206,176,122,.1)'); q.addColorStop(1, 'rgba(206,176,122,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r, r * 0.72, 0, 0, TAU); g.fill(); }
    /* ---------- what just happened ---------- */
    take(events) { for (const e of events) { if (e.k === 'good') this.fx.push({ ...e, t: 0, life: 1.3 }); else if (e.k === 'coin') this.fx.push({ ...e, t: 0, life: 1.7 }); else if (e.k === 'site' || e.k === 'dust' || e.k === 'built') for (let i = 0; i < 12; i++) this.puffs.push({ x: e.x + (Math.random() - .5) * 1.8, y: e.y + (Math.random() - .3) * 0.8, vx: (Math.random() - .5) * .5, vy: -.2 - Math.random() * .3, t: 0, life: .9 + Math.random() * .6, r: .22 + Math.random() * .2, c: '#d8c39a' }); if (e.k === 'built' || e.k === 'grown') for (let i = 0; i < (e.k === 'grown' ? 46 : 16); i++) this.puffs.push({ spark: 1, x: e.x + (Math.random() - .5) * (e.k === 'grown' ? 4.5 : 1.8), y: e.y - Math.random() * 1.6, vx: (Math.random() - .5) * .3, vy: -.35 - Math.random() * .5, t: 0, life: 1 + Math.random() * 1.1, r: .04 + Math.random() * .05, c: ['#ffe9a0', '#ffd25a', '#ffffff'][i % 3] }); } }
    /* ---------- one picture of the whole town ---------- */
    draw(town, dt, run) {
      const c = this.c, s = this.cam.s, T = this.time += dt; c.setTransform(this.d, 0, 0, this.d, 0, 0); c.imageSmoothingQuality = 'high';
      const land = VR.IMG.land; if (land) c.drawImage(land, this.sx(V[0]), this.sy(V[1]), (V[2] - V[0]) * s, (V[3] - V[1]) * s); else { c.fillStyle = '#8c9c4c'; c.fillRect(0, 0, this.W, this.H); }
      if (!town) return; if (!this.paths) this.fresh(); if (this.paths) c.drawImage(this.paths, this.sx(0), this.sy(0), LAND.w * s, LAND.h * s);
      if (this.ghost) this.grid(town);
      const list = [], put = (y, f) => list.push([y, f]), walkers = [];
      put(LAND.village[1] + 0.9, () => { this.pic('village' + town.level, LAND.village[0], LAND.village[1] + 0.3); if (town.growing > 0) this.scaffold(town); });
      for (const b of town.buildings) { if (this.ghost && this.ghost.id === b.id) continue; const box = BUILDINGS[b.type].box; put(b.y + box[1] * .8, () => this.house(town, b, T)); if (b.w) walkers.push(['worker', b.w, b]); if (b.type === 'pen' && !(b.left > 0 && !b.up)) this.sheep(b, put, T, dt * run); }
      for (const m of town.builders) walkers.push(['builder', m, null]);
      for (const [who, m, b] of walkers) { if (b && !m.go && (m.do === 'work' || m.do === 'think')) continue; /* indoors */ if (m.go && run && Math.random() < dt * run * 9) this.tread(m); put(m.y, () => this.person(who, m, T)); }
      for (const q of town.carts) if (q.do !== 'rome') put(q.y + .15, () => { this.pic('cart', q.x, q.y + .1 + (q.go ? Math.sin(q.way * 9) * .012 : 0), { flip: q.face < 0 }); if (q.load && q.go) this.icon(q.load.g, q.x - .1 * q.face, q.y - .92, .5); });
      list.sort((a, b) => a[0] - b[0]); for (const [, f] of list) f();
      this.air(T, dt, run); if (this.ghost) this.holding(town); if (this.sel) this.ring(town);
      for (const b of town.buildings) this.sign(town, b, T); this.floats(dt);
    }
    icon(g, x, y, size, a) { const im = VR.IMG['g_' + g], q = VR.ART['g_' + g]; if (!im) return; const s = this.cam.s * size, h = s * Math.min(1.15, q[1] / q[0]), w = h * q[0] / q[1]; const c = this.c; if (a !== undefined) c.globalAlpha = a; c.drawImage(im, this.sx(x) - w / 2, this.sy(y) - h / 2, w, h); c.globalAlpha = 1; }
    house(town, b, T) {
      if (b.left > 0 && !b.up) { const q = 1 - b.left / b.all; this.pic('site', b.x, b.y); if (q > .55) { this.c.globalAlpha = (q - .55) / .45 * .85; this.body(town, b, T); this.c.globalAlpha = 1; } return; }
      this.body(town, b, T); if (b.up) { this.c.globalAlpha = .55; this.pic('site', b.x, b.y + .05); this.c.globalAlpha = 1; }
      const c = this.c, s = this.cam.s; for (let i = 1; i < b.lv; i++) this.icon('star', b.x - .16 * (b.lv - 2) + (i - 1) * .32, b.y + BUILDINGS[b.type].box[1] + .12, .28); /* a star for every improvement */
    }
    body(town, b, T) {
      if (b.type === 'farm') { const q = b.w && b.w.do === 'work' && b.full ? 1 - b.round / b.full : (b.out.wheat || 0) > 0 ? 1 : (b.in.water || 0) > 0 ? .3 : 0; this.pic(q > .62 ? 'farm2' : q > .12 ? 'farm1' : 'farm0', b.x, b.y); return; }
      this.pic(b.type, b.x, b.y); if (b.type === 'mill') { b._turn = (b._turn || 0) + (b.w && b.w.do === 'work' ? .32 : .03) * this.run; this.pic('sails' + Math.floor(b._turn % 6), b.x, b.y); }
      if (b.type === 'bakery' && b.w && b.w.do === 'work' && Math.random() < .09 * this.run) this.puffs.push({ x: b.x + .24, y: b.y - 1.52, vx: .12 + Math.random() * .1, vy: -.28, t: 0, life: 2.6, r: .13 + Math.random() * .1, c: '#e8e4dc', soft: 1 });
    }
    scaffold(town) { this.c.globalAlpha = .9; for (const [x, y] of [[-1.3, 0], [1.3, 0], [0, .75]]) this.pic('site', LAND.village[0] + x, LAND.village[1] + y + .2, { k: .85 }); this.c.globalAlpha = 1; }
    sheep(b, put, T, dt) { let f = this.flock.get(b.id); if (!f) this.flock.set(b.id, f = [0, 1, 2, 3].map(i => ({ x: -.85 + i * .28, y: -.25 + (i % 2) * .4, tx: 0, ty: 0, wait: i, face: 1 }))); for (const q of f) { if (q.wait > 0) { q.wait -= dt; q.go = false; if (q.wait <= 0) { q.tx = -.95 + Math.random() * 1.1; q.ty = -.3 + Math.random() * .62; } } else { const d = Math.hypot(q.tx - q.x, q.ty - q.y); if (d < .03) q.wait = 2 + Math.random() * 5; else { q.face = q.tx < q.x ? -1 : 1; q.x += (q.tx - q.x) / d * dt * .22; q.y += (q.ty - q.y) / d * dt * .22; q.go = true; } } put(b.y + q.y + .02 + 1e-3, () => this.pic(q.go ? 'sheep' : 'sheepg', b.x + q.x, b.y + q.y - (q.go ? Math.abs(Math.sin(T * 7 + q.x * 9)) * .02 : 0), { flip: q.face < 0 })); } }
    person(who, m, T) {
      const load = m.load && m.load.n > 0, f = m.face < 0; if (m.hit) { this.pic('hammering' + (Math.sin(T * 9) > 0 ? 0 : 1), m.x, m.y, { flip: f }); return; }
      const k = m.go ? Math.floor((m.way || 0) * 2.1 * 8 / 1.55) % 8 : 0; this.pic(who + (load ? 'c' : '') + k, m.x, m.y, { flip: f }); if (load) this.icon(m.load.g, m.x, m.y - .62, .33);
    }
    /* why nobody works here: no worker, or a good is missing */
    sign(town, b, T) { if (this.ghost) return; const c = this.c, s = this.cam.s, box = BUILDINGS[b.type].box, x = this.sx(b.x), y = this.sy(b.y - 1.35) + Math.sin(T * 2.4 + b.id) * 2; if (b.left > 0) { const w = s * .9, q = 1 - b.left / b.all; c.fillStyle = 'rgba(50,28,16,.75)'; this.pill(x - w / 2 - 2, y - 5, w + 4, 9); c.fillStyle = '#f2c14e'; this.pill(x - w / 2, y - 3, Math.max(5, w * q), 5); return; } const why = !b.staff ? 'people' : b.idle > 0 ? b.miss : ''; if (!why) { b._since = 0; return; } b._since = (b._since || 0) + 1; if (b._since < 50) return; const r = s * .3; c.fillStyle = 'rgba(255,248,232,.94)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = !b.staff ? '#b23a2a' : '#c8862a'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.moveTo(x - 4, y + r - 1); c.lineTo(x, y + r + 6); c.lineTo(x + 4, y + r - 1); c.fillStyle = c.strokeStyle; c.fill(); const [gx, gy] = this.at(x, y); this.icon(why, gx, gy, .38); }
    pill(x, y, w, h) { const c = this.c; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill(); }
    air(T, dt, run) {
      const c = this.c, s = this.cam.s, k = dt * Math.max(1, run); this.puffs = this.puffs.filter(p => (p.t += k) < p.life); for (const p of this.puffs) { p.x += p.vx * k; p.y += p.vy * k; const q = p.t / p.life, x = this.sx(p.x), y = this.sy(p.y), r = p.r * s * (p.spark ? 1 : 1 + q * 1.4); c.globalAlpha = p.spark ? (1 - q) * (.6 + .4 * Math.sin(T * 14 + p.x * 9)) : (p.soft ? .3 : .42) * (1 - q) * Math.min(1, q * 6); if (p.spark) { c.fillStyle = p.c; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } else { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, p.c); g.addColorStop(1, 'rgba(216,195,154,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } } c.globalAlpha = 1;
      if (!this.cloud) { this.cloud = document.createElement('canvas'); this.cloud.width = 256; this.cloud.height = 128; const g = this.cloud.getContext('2d'); for (let i = 0; i < 26; i++) { const x = 50 + hash(i) * 156, y = 42 + hash(i + 40) * 44, r = 20 + hash(i + 80) * 24, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(34,44,60,.16)'); q.addColorStop(1, 'rgba(34,44,60,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 128); } }
      for (let i = 0; i < 3; i++) { const w = (9 + i * 3) * s, x = this.sx(((hash(i + 3) * 46 + T * (.22 + .05 * i)) % 48) - 12), y = this.sy(1 + i * 4.4); c.globalAlpha = .55; c.drawImage(this.cloud, x - w / 2, y - w / 4, w, w / 2); } c.globalAlpha = 1;
    }
    floats(dt) { const c = this.c, s = this.cam.s; this.fx = this.fx.filter(f => (f.t += dt) < f.life); for (const f of this.fx) { const q = f.t / f.life, y = f.y - .35 - q * .75, a = Math.min(1, (1 - q) * 2.4); this.icon(f.k === 'coin' ? 'gold' : f.g, f.x - .16, y, f.big ? .5 : .36, a); c.globalAlpha = a; c.font = `800 ${Math.round(s * (f.big ? .42 : .32))}px 'VR Body',sans-serif`; c.textBaseline = 'middle'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(58,32,16,.85)'; c.fillStyle = f.k === 'coin' ? '#ffd95e' : '#fff6e0'; const x = this.sx(f.x + .1), t = '+' + f.n; c.strokeText(t, x, this.sy(y)); c.fillText(t, x, this.sy(y)); c.globalAlpha = 1; } }
    /* ---------- placing ---------- */
    grid(town) { const c = this.c, s = this.cam.s, g = this.ghost, N = BUILDINGS[g.type].near; if (N) { c.fillStyle = 'rgba(255,226,130,.24)'; if (N === 'forest') c.fillRect(this.sx(0), this.sy(LAND.forest), LAND.w * s, (LAND.reach - 1) * s); else { c.beginPath(); c.ellipse(this.sx(LAND.rocks[0]), this.sy(LAND.rocks[1]), (LAND.reach + 1.6) * s, (LAND.reach + 1.6) / 1.3 * s, 0, 0, TAU); c.fill(); } } for (const b of town.buildings) if (b.id !== g.id) { const o = BUILDINGS[b.type].box; c.fillStyle = 'rgba(120,60,30,.16)'; c.beginPath(); c.ellipse(this.sx(b.x), this.sy(b.y), o[0] * s, o[1] * s, 0, 0, TAU); c.fill(); } }
    holding(town) {
      const g = this.ghost, c = this.c, s = this.cam.s, B = BUILDINGS[g.type], ok = !g.why, me = [g.x + B.at[0], g.y + B.at[1]];
      /* lines to those it will work with: green when near, amber when far */
      for (const [x, y, icon] of g.links || []) { const d = Math.hypot(x - me[0], y - me[1]), col = d < 5 ? '#5fae3c' : d < 9 ? '#e0a02e' : '#d2562e'; c.strokeStyle = col; c.lineWidth = 3; c.setLineDash([8, 7]); c.lineDashOffset = -this.time * 22; c.globalAlpha = .9; c.beginPath(); c.moveTo(this.sx(me[0]), this.sy(me[1])); c.lineTo(this.sx(x), this.sy(y)); c.stroke(); c.setLineDash([]); const mx = (x + me[0]) / 2, my = (y + me[1]) / 2; c.fillStyle = '#fff8e8'; c.beginPath(); c.arc(this.sx(mx), this.sy(my), s * .26, 0, TAU); c.fill(); c.lineWidth = 2; c.stroke(); this.icon(icon, mx, my, .34); c.globalAlpha = 1; }
      c.fillStyle = ok ? 'rgba(120,200,80,.36)' : 'rgba(214,64,44,.38)'; c.strokeStyle = ok ? '#e9ffc8' : '#ffd0c4'; c.lineWidth = 2; c.beginPath(); c.ellipse(this.sx(g.x), this.sy(g.y), B.box[0] * s, B.box[1] * s, 0, 0, TAU); c.fill(); c.stroke();
      c.globalAlpha = ok ? .94 : .62; this.pic(g.type === 'farm' ? 'farm2' : g.type, g.x, g.y); if (g.type === 'mill') this.pic('sails0', g.x, g.y); c.globalAlpha = 1;
    }
    ring(town) { const b = this.sel, c = this.c, s = this.cam.s, v = b === 'village', x = v ? LAND.village[0] : b.x, y = v ? LAND.village[1] + .15 : b.y, r = v ? [2.6, 1.9] : BUILDINGS[b.type].box; c.strokeStyle = '#ffe08a'; c.lineWidth = 2.5; c.globalAlpha = .75 + .25 * Math.sin(this.time * 4); c.beginPath(); c.ellipse(this.sx(x), this.sy(y), (r[0] + .12) * s, (r[1] + .1) * s, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    /* what lies under a finger */
    pick(town, px, py) { const [x, y] = this.at(px, py); let best = null, bd = 1e9; for (const b of town.buildings) { const o = BUILDINGS[b.type].box, u = Math.abs(x - b.x) / (o[0] + .15), v = y > b.y ? (y - b.y) / (o[1] + .2) : (b.y - y) / 1.5; if (u < 1 && v < 1 && u + v < bd) { bd = u + v; best = b; } } if (best) return best; return Math.abs(x - LAND.village[0]) < 2.5 && y > LAND.village[1] - 2.6 && y < LAND.village[1] + 1.7 ? 'village' : null; }
  }
  VR.View = View;
})();
