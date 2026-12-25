'use strict';
/* Canvas battlefield. World units are tiles; in portrait the board is transposed so it stays large. */
(function () {
  const { MAP, TOWERS, Art } = OMW;
  const TAU = Math.PI * 2;

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.c = canvas.getContext('2d');
      this.parts = []; this.nums = []; this.arcs = []; this.notes = []; this.booms = []; this.clouds = []; this.decals = [];
      this.shake = 0; this.punch = 0; this.events = []; this.time = 0; this.pan = { x: 0, y: 0 }; this.portrait = false; this.scale = 40; this.ox = 0; this.oy = 0; this.dpr = 1;
      this.glows = {}; this.sprites = new Map();
      this.opts = { numbers: true, shake: true };
    }
    resize() {
      const box = this.cv.parentElement.getBoundingClientRect();
      const W = Math.max(50, box.width), H = Math.max(50, box.height);
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.cv.width = Math.round(W * this.dpr); this.cv.height = Math.round(H * this.dpr);
      this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
      this.W = W; this.H = H;
      this.portrait = window.innerHeight > window.innerWidth;
      /* the landscape fills the screen; the board lies between the header and the footer plates, with a little headroom for
         tall towers. It never changes size during play, whatever panel is open. */
      const cols = this.portrait ? MAP.rows : MAP.cols, rows = this.portrait ? MAP.cols : MAP.rows, el = id => document.getElementById(id), head = el('hud'), foot = el('foot'), feed = el('feed');
      const top = (head ? Math.max(0, head.getBoundingClientRect().bottom - box.top) : 0) + (this.portrait && feed ? feed.offsetHeight : 0), low = foot && foot.offsetHeight ? Math.max(0, box.bottom - foot.getBoundingClientRect().top) : 0;
      this.scale = Math.min(W / cols, (H - top - low) / (rows + 0.35));
      this.ox = (W - cols * this.scale) / 2;
      this.oy = top + this.scale * 0.35 + Math.max(0, H - top - low - (rows + 0.35) * this.scale) / 2;
      this.sprites.clear();
      this.paintBackground();
    }
    /* world (tile centre coords) -> css pixels */
    sx(x, y) { return this.ox + ((this.portrait ? y : x) + 0.5) * this.scale; }
    sy(x, y) { return this.oy + ((this.portrait ? x : y) + 0.5) * this.scale; }
    tileAt(px, py) {
      const u = Math.floor((px - this.pan.x - this.ox) / this.scale), v = Math.floor((py - this.pan.y - this.oy) / this.scale);
      const x = this.portrait ? v : u, y = this.portrait ? u : v;
      return MAP.inBounds(x, y) ? { x, y } : null;
    }
    ang(a) { return this.portrait ? Math.PI / 2 - a : a; }

    /* world point on the board, also outside the grid (walls, portals) */
    paintBackground() {
      const bg = this.bg || (this.bg = document.createElement('canvas'));
      bg.width = this.cv.width; bg.height = this.cv.height;
      const c = bg.getContext('2d'), s = this.scale, k = s / Art.TILE, rng = new OMW.Rng(11);
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const K = Art.kit(c), { rect, rr, F, S } = K;
      c.lineJoin = 'round';
      /* rampart masonry everywhere behind the board */
      rect(0, 0, this.W, this.H, '#13121a');
      const bw = 34 * k, bh = 13.5 * k;
      for (let row = 0, y = 0; y < this.H; row++, y += bh) for (let x = -(row % 2) * bw / 2; x < this.W; x += bw) {
        rect(x + 1, y + 1, bw - 2, bh - 2, `hsl(245 10% ${13 + rng.next() * 6}%)`);
        rect(x + 1, y + 1, bw - 2, 1.2, '#ffffff10');
      }
      const BW = (this.portrait ? MAP.rows : MAP.cols) * s, BH = (this.portrait ? MAP.cols : MAP.rows) * s;
      rect(this.ox - 3, this.oy - 3, BW + 6, BH + 6, '#0e0d14');
      c.strokeStyle = '#a9844c55'; c.lineWidth = 1.5; c.strokeRect(this.ox - 3, this.oy - 3, BW + 6, BH + 6);

      /* sandstone road */
      const way = MAP.way.map(([x, y]) => [this.sx(x, y), this.sy(x, y)]);
      const road = (w, col) => { K.path(way, false); c.lineCap = 'square'; c.lineJoin = 'miter'; S(col, w); };
      c.save(); c.beginPath(); c.rect(this.ox - 3, this.oy - 3, BW + 6, BH + 6); c.clip();
      road(s + 2 * k, '#08070a'); road(s - 3 * k, '#6d5a47'); road(s - 9 * k, '#a68d6c');
      c.lineJoin = 'round';
      for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) {
        if (!MAP.isPath(x, y)) continue;
        const px = this.sx(x, y), py = this.sy(x, y);
        for (const [dx, dy] of [[-9, -8], [8, -9], [-7, 8], [9, 7], [0, 0]]) {
          const w = (11 + rng.next() * 5) * k, h = (9 + rng.next() * 4) * k;
          const qx = px + (dx + rng.next() * 3 - 1.5) * k - w / 2, qy = py + (dy + rng.next() * 3 - 1.5) * k - h / 2;
          rr(qx, qy + k, w, h, 3 * k); F('#5c4b3a'); rr(qx, qy, w, h, 3 * k); F(`hsl(34 ${22 + rng.next() * 8}% ${50 + rng.next() * 11}%)`); rect(qx + 2 * k, qy + k, w - 4 * k, k, '#fff2d244');
        }
      }
      c.restore();

      /* raised stone platforms where towers stand */
      const w = s - 4 * k;
      for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) {
        if (MAP.isPath(x, y)) continue;
        const px = this.sx(x, y) - s / 2 + 2 * k, py = this.sy(x, y) - s / 2 + 1.5 * k, L = 21 + rng.next() * 6;
        rr(px, py + 3 * k, w, w, 5 * k); F('#0b0a11');
        rr(px, py, w, w - k, 5 * k); F('#23212d');
        rr(px, py, w, w - 6 * k, 5 * k); F(K.lg(px, py, px + w, py + w, [[0, `hsl(238 13% ${L + 8}%)`], [1, `hsl(245 14% ${L - 3}%)`]])); S('#ffffff14', 1);
        for (let i = 0; i < 8; i++) rect(px + 3 * k + rng.next() * (w - 7 * k), py + 3 * k + rng.next() * (w - 13 * k), (1 + rng.next() * 2) * k, k, rng.chance(.5) ? '#ffffff18' : '#00000038');
        if (rng.chance(.2)) { K.path([[px + (6 + rng.next() * 20) * k, py + 2 * k], [px + (10 + rng.next() * 18) * k, py + 12 * k], [px + (8 + rng.next() * 20) * k, py + 22 * k]], false); S('#0007', 1); }
        if (rng.chance(.12)) for (let i = 0; i < 7; i++) { K.circ(px + (4 + rng.next() * 10) * k, py + w - (10 + rng.next() * 6) * k, (1 + rng.next() * 1.6) * k); F('#3f5a3c99'); }
      }

      this.paintGate(c);
      const g = c.createRadialGradient(this.W / 2, this.H / 2, s * 2.5, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.68);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.62)');
      c.fillStyle = g; c.fillRect(0, 0, this.W, this.H);
    }
    /* the citadel gate the road ends at */
    paintGate(c) {
      const K = Art.kit(c), { rect, rr, F, S, path, glow } = K, s = this.scale, k = s / Art.TILE;
      const last = MAP.way[MAP.way.length - 1], x = MAP.cols - 0.62;
      c.save(); c.translate(this.sx(x, last[1]), this.sy(x, last[1])); if (this.portrait) c.rotate(Math.PI / 2); c.scale(k, k);
      glow(-6, 0, 40, '#ff3b3b', .5);
      rr(-9, -27, 21, 54, 3); F('#2d2a38'); S('#6f6880', 1.5);
      for (let i = -19; i <= 19; i += 6.3) rect(-6, i - 1, 15, 2.6, '#8a6a3a');
      rect(-9, -32, 8, 7, '#4a4658'); rect(4, -32, 8, 7, '#4a4658');
      path([[-8, -12], [1, -12], [1, 12], [-3.5, 6], [-8, 12]]); F('#b3202e'); S('#ffcf7a', 1);
      c.restore();
    }
    /* the rift enemies pour from */
    drawPortal(T) {
      const c = this.c, K = Art.kit(c), { ell, F, S, glow, circ } = K, k = this.scale / Art.TILE, y = MAP.way[0][1];
      c.save(); c.translate(this.sx(-0.33, y), this.sy(-0.33, y)); if (this.portrait) c.rotate(Math.PI / 2); c.scale(k, k);
      this.blob('#8a3cff', 4, 0, 40, .7);
      ell(3, -1, 13, 21); F('#160a2e');
      ['#8d4cff', '#b57dff', '#d9b8ff', '#ffffff'].forEach((col, i) => { c.beginPath(); c.ellipse(3, -1, 11 - i * 2.6, 18 - i * 4, T * (i % 2 ? -1.6 : 1.2) + i, 0, 4.4); S(col, 1.8); });
      for (const [col, w] of [['#0b0a10', 9], ['#57536a', 6]]) { c.beginPath(); c.ellipse(3, -1, 17, 26, 0, -2.2, 2.2); S(col, w); }
      [-1.8, -.9, 0, .9, 1.8].forEach(a => { circ(3 + Math.cos(a) * 17, -1 + Math.sin(a) * 26, 2); F('#c79bff'); });
      c.restore();
    }
    drawGround() { this.c.drawImage(this.bg, 0, 0, this.W, this.H); }
    /* campfires burn where the landscape painter left room for them */
    drawBraziers(T) {
      const k = this.scale / Art.TILE, spots = this.fires || [];
      const frame = Math.floor(T * 11) % 12;
      const img = this.sprite('brazier' + frame, 120, 120, 60, 72, g => Art.brazier(g, 0, 0, Math.sin(frame / 12 * TAU), frame / 12));
      for (const [x, y, z] of spots) this.c.drawImage(img, x - 60 * k * z, y - 72 * k * z, 120 * k * z, 120 * k * z);
    }
    /* pre-rendered art, keyed by look; units are mock units (tile = Art.TILE) */
    sprite(key, w, h, ax, ay, paint) {
      let img = this.sprites.get(key);
      if (!img) {
        if (this.sprites.size > 420) this.sprites.clear();
        const k = this.scale / Art.TILE * this.dpr;
        img = document.createElement('canvas'); img.width = Math.ceil(w * k); img.height = Math.ceil(h * k);
        const g = img.getContext('2d'); g.scale(k, k); g.translate(ax, ay); paint(g);
        this.sprites.set(key, img);
      }
      return img;
    }
    drawTowerAt(t, type, angle, anim, time, tier) {
      const c = this.c, k = this.scale / Art.TILE, d = TOWERS[type];
      const aims = type === 'mirror' || type === 'ballista' || type === 'mortar' || type === 'goldcannon' || type === 'parasite' || type === 'frozeninfection';
      const bucket = aims ? ((Math.round(angle / TAU * 16) % 16) + 16) % 16 : 0;
      const frame = type === 'ballista' || type === 'mortar' || type === 'goldcannon' ? 0 : Math.floor((time * 0.8 % 1) * 8);
      const img = this.sprite(type + ':' + Math.min(4, tier) + ':' + bucket + ':' + frame, 84, 92, 42, 54, g => Art.drawTower(g, type, bucket / 16 * TAU, frame / 8, tier));
      /* firing: a quick squash and stretch from the base */
      const kick = anim > 0 ? anim / 0.18 : 0, sx = 1 + kick * 0.09, sy = 1 - kick * 0.07;
      const px = this.sx(t.x, t.y), py = this.sy(t.x, t.y) + (d.fused ? 0 : k);
      c.drawImage(img, px - 42 * k * sx, py + 16 * k - 70 * k * sy, 84 * k * sx, 92 * k * sy);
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
          case 'num': if (this.opts.numbers) this.number(f); if (f.crit) this.burst(f.x, f.y, '#ffe36b', 4, 2.4, 0.05); break;
          case 'boom': if (this.booms.length < 30) this.booms.push({ x: f.x, y: f.y, r: f.r, c: f.c, t: 0 }); this.burst(f.x, f.y, f.c, 12, f.r * 3, 0.09); this.burst(f.x, f.y, '#fff3c0', 4, f.r * 2, 0.05); A.play('boom'); break;
          case 'bolt': if (this.arcs.length < 90) this.arcs.push({ f, t: 0, life: 0.14, jag: true }); A.play('bolt'); break;
          case 'impact': case 'pulse': case 'storm': case 'hex': this.strikeFx(f); break;
          case 'zap': A.play('bolt'); break;
          case 'ray': { const t = sim.run.towers.find(o => o.x === f.x && o.y === f.y); if (t) f.mz = Art.muzzle(t.type); this.strikeFx(f); break; }
          case 'gust': case 'clash': this.strikeFx(f); break;
          case 'arc': if (this.arcs.length < 90) this.arcs.push({ f, t: 0, life: 0.3 }); break;
          case 'drain': if (this.arcs.length < 90) this.arcs.push({ f, t: 0, life: 0.18, drain: true }); break;
          case 'ring': if (this.booms.length < 40) this.booms.push({ x: f.x, y: f.y, r: f.r, c: f.c, t: 0, ring: true }); break;
          case 'cloud': if (this.clouds.length < 20) this.clouds.push({ x: f.x, y: f.y, r: f.r, t: 0 }); break;
          case 'label': if (this.notes.length < 12) this.notes.push(f.text); break; /* shown in the side feed, never over the road */
          case 'boss': this.events.push({ k: 'boss', type: f.type }); if (this.opts.shake) this.shake = 8; break;
          case 'die': if (f.boss) { this.events.push({ k: 'slain', type: f.type }); this.addDecal({ kind: 'shock', x: f.x, y: f.y, r: 3, c: '#ffe9a0', life: 0.7 }); if (this.opts.shake) this.shake = 10; }
            this.burst(f.x, f.y, f.c, f.boss ? 50 : 6, f.boss ? 4 : 1.8, f.boss ? 0.14 : 0.07, 2); A.play('die'); break;
          case 'coin': this.burst(f.x, f.y, '#ffd24a', 4, 1.6, 0.06, 4); A.play('coin'); break;
          case 'freeze': this.burst(f.x, f.y, '#cdf4ff', 8, 1.6, 0.06); A.play('freeze'); break;
          case 'bridge': this.burst(f.x, f.y, '#b98048', 30, 3.2, 0.13); this.burst(f.x, f.y, '#dff8ff', 26, 2.6, 0.09); if (this.opts.shake) this.shake = 9; A.play('boom'); break;
          case 'shake': if (this.opts.shake) this.shake = Math.max(this.shake, f.a); break;
          case 'leak': this.burst(MAP.cols - 0.6, f.y, '#ff4a5a', 24, 3, 0.1); if (this.opts.shake) this.shake = 7; A.play('leak'); break;
        }
      }
      sim.fxq.length = 0;
    }
    /* continuous lightning beams: tower orb to first target, then link to link */
    drawBeams(sim, run, X, Y, T) {
      const c = this.c, s = this.scale, k = s / Art.TILE, latest = new Map();
      for (const b of sim.beams) if (run.towers.includes(b.tower)) latest.set(b.tower, b);
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (const b of latest.values()) {
        const t = b.tower;
        let x = X(t.x, t.y), y = Y(t.x, t.y) + Art.muzzle(t.type) * k;
        const pts = [[x, y]], hit = [];
        for (const n of b.nodes) { if (n.e.dead) continue; const px = X(n.e.x, n.e.y), py = Y(n.e.x, n.e.y); pts.push([px, py]); hit.push([px, py, n]); }
        if (!hit.length) continue;
        /* a gently writhing ribbon of light */
        const path = () => {
          c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) {
            const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay) || 1;
            const w = Math.sin(T * 23 + i * 2.1 + t.id) * Math.min(5 * k, len * 0.12);
            c.quadraticCurveTo((ax + bx) / 2 - (by - ay) / len * w, (ay + by) / 2 + (bx - ax) / len * w, bx, by);
          }
        };
        const pulse = 1 + Math.sin(T * 31 + t.id) * 0.12;
        path(); c.strokeStyle = 'rgba(22,8,40,.6)'; c.lineWidth = 7 * k; c.stroke();
        c.globalCompositeOperation = 'lighter';
        path(); c.strokeStyle = b.c + '55'; c.lineWidth = 11 * k * pulse; c.stroke();
        c.globalCompositeOperation = 'source-over';
        path(); c.strokeStyle = b.c; c.lineWidth = 3.8 * k * pulse; c.stroke();
        path(); c.strokeStyle = '#ffffff'; c.lineWidth = 1.1 * k; c.stroke();
        this.blob(b.c, pts[0][0], pts[0][1], 9 * k * pulse);
        for (const [px, py, n] of hit) {
          this.blob(b.c, px, py, (n.crit ? 14 : 10) * k * pulse, 0.4);
          this.blob('#ffffff', px, py, 3 * k, 0.6);
          c.strokeStyle = n.crit ? '#ffe36b' : '#f0e4ff'; c.lineWidth = 1.2 * k; c.beginPath();
          for (let i = 0; i < 4; i++) { const a = T * 9 + i * TAU / 4 + n.e.id, r0 = 7 * k, r1 = (11 + Math.sin(T * 40 + i * 3) * 3) * k; c.moveTo(px + Math.cos(a) * r0, py + Math.sin(a) * r0); c.lineTo(px + Math.cos(a) * r1, py + Math.sin(a) * r1); }
          c.stroke();
        }
      }
    }

    /* one summed number per cluster, so crowds stay readable */
    number(f) {
      for (const n of this.nums) if (n.t < 0.35 && Math.abs(n.x - f.x) < 1.1 && Math.abs(n.y - f.y) < 0.9) {
        n.v += f.v; if (f.crit) { n.crit = true; n.c = f.c; } n.small = n.small && f.small;
        return;
      }
      if (this.nums.length < 24) this.nums.push({ x: f.x, y: f.y, v: f.v, c: f.c, crit: f.crit, small: f.small, t: 0 });
    }
    clearFx() { this.parts = []; this.nums = []; this.arcs = []; this.notes = []; this.booms = []; this.clouds = []; this.decals = []; this.events = []; this.shake = 0; this.punch = 0; }

    /* view: {run, sim, selected, ghost:{type,x,y,ok,links}, moving, showGrid} ; dt is visual time */
    draw(view, dt, simDt) {
      const c = this.c, s = this.scale, { sim, run } = view;
      this.time += dt;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      /* slide the board just enough to keep the inspected tower clear of the panel over it */
      let tx = 0, ty = 0;
      const cover = view.cover, sel = view.selected;
      if (cover && sel) {
        if (this.portrait) ty = Math.min(0, this.H - cover.h - s * 0.8 - this.sy(sel.x, sel.y));
        else tx = Math.min(0, this.W - cover.w - s * 0.8 - this.sx(sel.x, sel.y));
      }
      const ease = Math.min(1, dt * 14);
      this.pan.x += (tx - this.pan.x) * ease; this.pan.y += (ty - this.pan.y) * ease;
      c.fillStyle = '#090a10'; c.fillRect(0, 0, this.W, this.H);
      c.translate(this.pan.x, this.pan.y);
      /* camera punch for big moments */
      if (this.punch > 0.02) { const z = 1 + this.punch * 0.045; c.translate(this.W / 2, this.H / 2); c.scale(z, z); c.translate(-this.W / 2, -this.H / 2); this.punch *= Math.pow(0.008, dt); }
      this.drawGround();
      /* the map slid aside for a panel: mirror the landscape past its edge */
      for (const [on, x, y] of [[this.pan.x < -0.5, 1, 0], [this.pan.x > 0.5, -1, 0], [this.pan.y < -0.5, 0, 1], [this.pan.y > 0.5, 0, -1]]) if (on) { c.save(); c.translate(x > 0 ? 2 * this.W : 0, y > 0 ? 2 * this.H : 0); c.scale(x ? -1 : 1, y ? -1 : 1); c.drawImage(this.bg, 0, 0, this.W, this.H); c.restore(); }
      if (this.shake > 0.2) { c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake); this.shake *= Math.pow(0.02, dt); }
      const X = (x, y) => this.sx(x, y), Y = (x, y) => this.sy(x, y);
      const T = this.time;

      this.drawBraziers(T);
      this.hpFrac = run.hp / run.maxHp;
      this.drawPortal(T);
      this.drawDecals(X, Y, Math.max(simDt, dt * 0.5));
      if (this.drawFallen) this.drawFallen(X, Y, Math.max(simDt, dt));
      const k = s / Art.TILE;

      /* energy links: glowing bridges between neighbouring towers, with a travelling pulse */
      const seen = new Set();
      for (const t of run.towers) for (const o of sim.trueNeighbors(t)) {
        const key = t.id < o.id ? t.id + ':' + o.id : o.id + ':' + t.id;
        if (seen.has(key)) continue; seen.add(key);
        const A = t.id < o.id ? t : o, B = A === t ? o : t;
        const fusion = OMW.FUSIONS.some(f => (f.a === t.type && f.b === o.type) || (f.b === t.type && f.a === o.type));
        const has = type => t.type === type || o.type === type;
        const col = fusion ? '#ffd86b' : has('chronos') ? '#6ef2d0' : has('reactor') || has('overload') ? '#4ac8ff' : t.type === o.type ? TOWERS[t.type].color : '#c99c58';
        const sel = view.selected && (view.selected.id === t.id || view.selected.id === o.id);
        const strong = sel || col !== '#c99c58';
        const ax = X(A.x, A.y), ay = Y(A.x, A.y) + 7 * k, bx = X(B.x, B.y), by = Y(B.x, B.y) + 7 * k;
        const mx = (ax + bx) / 2, my = (ay + by) / 2 - 13 * k;
        const curve = () => { c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(mx, my, bx, by); };
        c.lineCap = 'round';
        curve(); c.strokeStyle = 'rgba(7,6,10,.7)'; c.lineWidth = 4.5 * k; c.stroke();
        curve(); c.strokeStyle = col + (strong ? '66' : '33'); c.lineWidth = (sel ? 10 : 7) * k; c.stroke();
        curve(); c.strokeStyle = col; c.lineWidth = (sel ? 2.4 : 1.5) * k; c.stroke();
        const p = (T * 0.7 + (t.id % 5) / 5) % 1, q = 1 - p;
        this.blob(col, q * q * ax + 2 * q * p * mx + p * p * bx, q * q * ay + 2 * q * p * my + p * p * by, (strong ? 7 : 4.5) * k);
        this.blob('#ffffff', q * q * ax + 2 * q * p * mx + p * p * bx, q * q * ay + 2 * q * p * my + p * p * by, 2.4 * k);
      }

      /* buildable highlight while placing */
      if (view.showGrid) {
        for (let y = 0; y < MAP.rows; y++) for (let x = 0; x < MAP.cols; x++) {
          if (!OMW.Run.canPlace(run, x, y)) continue;
          if (MAP.def.plots) { const q = 0.5 + 0.5 * Math.sin(T * 4 + x); c.save(); c.globalCompositeOperation = 'lighter'; this.blob(MAP.high(x, y) ? '#7fd0ff' : '#ffd86b', X(x, y), Y(x, y) + s * 0.06, s * 0.75, 0.35 + 0.3 * q); c.restore(); c.beginPath(); c.ellipse(X(x, y), Y(x, y) + s * 0.06, s * 0.5, s * 0.38, 0, 0, TAU); c.strokeStyle = MAP.high(x, y) ? '#c8ecff' : '#fff0b0'; c.lineWidth = 1.5 + q; c.stroke(); continue; }
          const pulse = 0.5 + 0.5 * Math.sin(T * 4 - (x + y) * 0.5);
          c.beginPath(); c.ellipse(X(x, y), Y(x, y) + s * 0.08, s * 0.39, s * 0.29, 0, 0, TAU);
          const high = MAP.high(x, y), tint = high ? '140,226,255' : '255,226,130';
          c.fillStyle = `rgba(${tint},${0.14 + pulse * 0.12})`; c.fill(); c.strokeStyle = 'rgba(40,24,6,.5)'; c.lineWidth = 3.2; c.stroke(); c.strokeStyle = high ? `rgba(180,238,255,${0.7 + pulse * 0.3})` : `rgba(255,232,150,${0.7 + pulse * 0.3})`; c.lineWidth = 1.6; c.stroke();
          if (high) { c.lineWidth = Math.max(1.6, s * 0.06); c.strokeStyle = '#e6faff'; c.beginPath(); for (const q of [0.1, -0.03]) { c.moveTo(X(x, y) - s * 0.13, Y(x, y) + s * (q + 0.08)); c.lineTo(X(x, y), Y(x, y) + s * (q - 0.03)); c.lineTo(X(x, y) + s * 0.13, Y(x, y) + s * (q + 0.08)); } c.stroke(); } /* longer reach up here */
        }
      }
      const rangeRing = (x, y, st, color) => {
        c.beginPath(); c.arc(X(x, y), Y(x, y), st.range * s, 0, TAU);
        c.fillStyle = color + '1c'; c.fill(); c.strokeStyle = 'rgba(10,8,14,.55)'; c.lineWidth = 4; c.stroke(); c.strokeStyle = color + 'cc'; c.lineWidth = 1.5; c.setLineDash([6, 5]); c.stroke(); c.setLineDash([]);
        if (st.minRange) { c.beginPath(); c.arc(X(x, y), Y(x, y), st.minRange * s, 0, TAU); c.fillStyle = 'rgba(255,70,70,.12)'; c.fill(); }
      };
      if (view.selected) rangeRing(view.selected.x, view.selected.y, sim.stats4(view.selected), TOWERS[view.selected.type].color);

      for (const cl of this.clouds) { cl.t += simDt; this.blob('#6fbf3a', X(cl.x, cl.y), Y(cl.x, cl.y), cl.r * s * 1.2, Math.max(0, 0.5 - cl.t)); }
      this.clouds = this.clouds.filter(q => q.t < 0.5);

      /* mines lie on the road until someone treads on them */
      if (sim.active) for (const m of sim.mines) { const im = Art.img('item_mine'), z = s * 0.62, px = X(m.x, m.y), py = Y(m.x, m.y) + s * 0.1; if (im) c.drawImage(im, px - z / 2, py - z * 0.6, z, z * im.naturalHeight / im.naturalWidth); if (Math.sin(T * 9) > 0) { c.save(); c.globalCompositeOperation = 'lighter'; this.blob('#ff4a2a', px, py - z * 0.22, s * 0.22, 0.9); c.restore(); } }
      /* towers, and a sign on every mound still free */
      if (MAP.def.plots) for (const [x, y] of MAP.def.plots) {
        const im = Art.img(MAP.high(x, y) ? 'sign_high' : 'sign_plain'); if (!im || !OMW.Run.canPlace(run, x, y) || (view.ghost && view.ghost.x === x && view.ghost.y === y)) continue;
        c.drawImage(im, X(x, y) - s * 0.46, Y(x, y) - s * 0.86, s * 1.02, s * 1.02);
      }
      const sorted = run.towers.slice().sort((a, b) => Y(a.x, a.y) - Y(b.x, b.y));
      for (const t of sorted) {
        const r = sim.rt(t), px = X(t.x, t.y), py = Y(t.x, t.y);
        if (r.boost > 0) this.blob('#4ac8ff', px, py, s * 0.75, 0.55);
        if (view.selected === t) { c.strokeStyle = '#ffd86b'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(px, py + s * 0.2, s * 0.52, s * 0.32, 0, 0, TAU); c.stroke(); }
        this.drawTowerAt(t, t.type, this.ang(r.angle), r.anim, T + t.id * 0.7, t.a + t.b);
        if (t.emp) this.text('+' + t.emp, px + s * 0.34, py - s * 0.34, s * 0.22, '#ffd86b');
        if (t.type === 'reactor' || t.type === 'overload') this.crystal(t, px, py, Math.min(1, r.energy / sim.baseStats(t).ex.capacity), dt, T);
        if (r.charge > 0) this.text('x' + Math.round(r.charge), px - s * 0.34, py - s * 0.34, s * 0.22, '#ff9a8a');
        if (r.stun > 0) { this.blob('#ff4a5a', px, py, s * 0.6, 0.7); this.text('STUN', px, py - s * 0.4, s * 0.2, '#fff'); }
      }

      /* freed souls drift back to the portal as little flames */
      for (const m of sim.minions) {
        const px = X(m.x, m.y), py = Y(m.x, m.y) - s * 0.08 + Math.sin(T * 7 + m.d * 9) * s * 0.05, col = m.tower.type === 'plaguecrypt' ? '#8ee04a' : '#a884ff', w = Math.sin(T * 13 + m.d * 7) * s * 0.05;
        this.blob(col, px, py, s * 0.42, 0.75);
        const drop = (r, h, dx) => { c.beginPath(); c.moveTo(px + dx + w, py - h); c.bezierCurveTo(px + r * 1.1, py - r * 0.9, px + r * 1.25, py + r, px, py + r); c.bezierCurveTo(px - r * 1.25, py + r, px - r * 1.1, py - r * 0.9, px + dx + w, py - h); c.closePath(); };
        drop(s * 0.15, s * 0.38, 0); c.fillStyle = col; c.strokeStyle = '#1b0f22'; c.lineWidth = s * 0.05; c.stroke(); c.fill(); drop(s * 0.08, s * 0.18, 0); c.fillStyle = '#ffffff'; c.fill();
      }

      /* enemies */
      const soldiers = this.squads(sim, run);
      let si = 0;
      const march = limit => { while (si < soldiers.length && Y(soldiers[si].x, soldiers[si].y) <= limit) this.drawSoldier(soldiers[si++], X, Y, T); };
      for (const e of sim.enemies.slice().sort((a, b) => Y(a.x, a.y) - Y(b.x, b.y))) {
        march(Y(e.x, e.y));
        /* nothing shows until it steps out of the rift */
        if (e.dead || e.out < 0.6) continue;
        const px = X(e.x, e.y), py = Y(e.x, e.y), r = e.def.size * s;
        if (e.def.aura) { const q = e.def.aura * s, g = c.createRadialGradient(0, 0, q * .5, 0, 0, q); g.addColorStop(0, '#ffd86b00'); g.addColorStop(.9, '#ffd86b2c'); g.addColorStop(1, '#ffd86b00'); c.save(); c.translate(px, py); c.scale(1, .8); c.fillStyle = g; c.beginPath(); c.arc(0, 0, q, 0, TAU); c.fill(); c.restore(); }
        if (e.burnN > 0) this.blob('#ff6a1f', px, py, r * 1.9, 0.65 + Math.sin(T * 20 + e.id) * 0.15);
        if (e.poisonN > 0) this.blob('#5cc41e', px, py, r * (1.5 + Math.min(1, e.poisonN / 40)), 0.7);
        if (e.infectT > 0) this.blob('#e0489c', px, py, r * 1.5, 0.55);
        const bob = e.frozen > 0 ? 0 : Math.sin(T * 9 + e.id) * 1.3 * k;
        this.drawUnit(e, px, py, T);
        if (e.flash > 0) this.blob('#ffffff', px, py, r * 1.2, Art.img && Art.img(e.type) ? 0.2 : 0.6);
        if (e.frozen > 0 && Art.img && Art.img(e.type)) { /* the painted unit wears its own ice */ }
        else if (e.frozen > 0) { c.fillStyle = 'rgba(170,230,255,.55)'; c.strokeStyle = '#e8fbff'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; const rr = r * (i % 2 ? 1.15 : 1.45); c[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * rr, py + Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); }
        else if (e.chillT > 0) this.blob('#7fd8ff', px, py + r * 0.6, r, 0.6);
        if (e.shield > 0) { const h = Art.unitHeight(e.type) * k; Art.ward(c, px, py + 11 * k - h * .46, Math.max(r * 1.1, h * .58), Math.min(1, e.shield / e.maxShield), T + e.id); }
        if (e.guard) { c.fillStyle = '#e8d27a'; c.fillRect(px + r, py - r, s * 0.07, s * 0.07); }
        if (e.mark > 0) { c.fillStyle = '#ffd24a'; c.beginPath(); c.moveTo(px, py - r * 1.9); c.lineTo(px + s * 0.07, py - r * 1.9 + s * 0.08); c.lineTo(px, py - r * 1.9 + s * 0.16); c.lineTo(px - s * 0.07, py - r * 1.9 + s * 0.08); c.fill(); }
        if (e.hp < e.maxHp || e.boss) {
          const w = e.boss ? s * 1.3 : r * 2.2, by = py - (Art.unitHeight(e.type) - 8) * k - 4;
          this.bar(px, by, w, (e.boss ? 5 : 2.8) * Math.max(1, k * .9), e.hp / e.maxHp, e.boss ? 'boss' : '', e);
          if (e.boss) this.text(e.def.name + (e.adapt ? ' · resists ' + e.adapt : ''), px, by - 8, Math.max(10, s * 0.22), '#ffd0d8');
        }
      }

      march(Infinity);

      this.drawBeams(sim, run, X, Y, T);

      this.drawImpacts(X, Y);
      this.drawShots(sim, X, Y, T);
      /* arcs */
      for (const a of this.arcs) {
        a.t += Math.max(simDt, dt * 0.5);
        const f = a.f, lift = (x, y) => { const t = run.towers.find(o => o.x === x && o.y === y); return t ? Art.muzzle(t.type) * k0 : null; }, k0 = s / Art.TILE;
        const l1 = lift(f.x, f.y), l2 = lift(f.x2, f.y2);
        const x1 = X(f.x, f.y), y1 = Y(f.x, f.y) + (l1 === null ? -s * 0.3 : l1), x2 = X(f.x2, f.y2), y2 = Y(f.x2, f.y2) + (l2 === null ? 0 : l2);
        const k = 1 - a.t / a.life;
        if (k <= 0) continue;
        if (a.drain) { this.drawTendril(x1, y1, x2, y2, f.c, k, T); continue; }
        c.globalAlpha = k; c.strokeStyle = f.c;
        for (let pass = 0; pass < 2; pass++) {
          c.lineWidth = pass ? 1.5 : s * (a.drain ? 0.09 : 0.13); if (pass) c.strokeStyle = '#ffffff';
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

      for (const n of this.nums) {
        n.t += dt;
        const size = Math.max(10, s * (n.crit ? 0.36 : n.small ? 0.22 : 0.26)) * (n.crit ? 1 + Math.max(0, 0.15 - n.t) * 3 : 1);
        c.globalAlpha = Math.max(0, 1 - n.t / 0.8);
        this.text(OMW.fmt(Math.max(1, n.v)) + (n.crit ? '!' : ''), X(n.x, n.y), Y(n.x, n.y) - s * 0.35 - n.t * s * 0.6, size, n.c);
        c.globalAlpha = 1;
      }
      this.nums = this.nums.filter(n => n.t < 0.8);
      /* placement ghost */
      const g = view.ghost;
      if (g) {
        const st = sim.stats4({ id: -1, type: g.type, x: g.x, y: g.y, a: 0, b: 0, emp: 0, perm: 0, spent: 0, fusion: 0 });
        sim._true.delete(-1); sim._adj.delete(-1);
        const px = X(g.x, g.y), py = Y(g.x, g.y);
        rangeRing(g.x, g.y, st, g.ok ? TOWERS[g.type].color : '#ff4a4a');
        for (const l of g.links) if (l.tower) { c.strokeStyle = l.kind === 'fusion' ? '#ffd86b' : '#aef0ff'; c.lineWidth = 3; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(px, py); c.lineTo(X(l.tower.x, l.tower.y), Y(l.tower.x, l.tower.y)); c.stroke(); c.setLineDash([]); }
        c.globalAlpha = 0.8; this.drawTowerAt({ x: g.x, y: g.y }, g.type, this.ang(-Math.PI / 2), 0, T, 0); c.globalAlpha = 1;
        c.strokeStyle = g.ok ? '#8effa0' : '#ff5a5a'; c.lineWidth = 2; c.strokeRect(px - s * 0.47, py - s * 0.47, s * 0.94, s * 0.94);
      }
    }
    text(str, x, y, size, color) {
      const c = this.c;
      c.font = `900 ${size}px "OMW Head", Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = Math.max(2, size * 0.22); c.strokeStyle = 'rgba(5,6,12,.9)'; c.strokeText(str, x, y);
      c.fillStyle = color; c.fillText(str, x, y);
    }
  }
  OMW.Renderer = Renderer;
})();
