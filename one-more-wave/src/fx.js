'use strict';
/* Signature attacks: every tower family throws, burns, splashes or bends time in its own way.
   Presentation only; the simulation never reads any of this. */
(function () {
  const { TOWERS } = OMW;
  const TAU = Math.PI * 2;
  const R = OMW.Renderer.prototype;
  const rand = (a, b) => a + Math.random() * (b - a);

  R.addDecal = function (d) { if (this.decals.length >= 90) this.decals.shift(); d.t = 0; this.decals.push(d); };
  R.addSpark = function (p) { if (this.parts.length < 260) this.parts.push(Object.assign({ vx: 0, vy: 0, g: 0, t: 0 }, p)); };

  /* what a hit leaves behind */
  R.impact = function (f) {
    const { x, y, kind } = f;
    if (kind === 'bolt') { OMW.Art.img('z_chip') || this.addDecal({ kind: 'splinter', x, y, life: 0.22, a: rand(0, TAU) }); }
    else if (kind === 'flame' || kind === 'plaguefire') {
      const c = kind === 'flame' ? '#ff7a1f' : '#a8e82a';
      for (let i = 0; i < 6; i++) this.addSpark({ x: x + rand(-0.15, 0.15), y: y + rand(-0.1, 0.1), vx: rand(-0.3, 0.3), vy: rand(-1.4, -0.4), life: rand(0.25, 0.55), c: i % 3 ? c : '#ffe9a0', s: rand(0.05, 0.11) });
      this.addDecal({ kind: 'scorch', x, y, life: 0.9, r: 0.24, c });
    } else if (kind === 'bone') this.burst(x, y, '#d8ccff', 7, 1.6, 0.06, 2);
    else if (kind === 'frost') OMW.Art.img('z_ice') || this.addDecal({ kind: 'ice', x, y, life: 0.55, a: rand(0, TAU) });
    else if (kind === 'venom') { if (!OMW.Art.img('q_venom')) { this.addDecal({ kind: 'splat', x, y, life: 1.4, seed: rand(0, 99) }); this.burst(x, y, '#b8f86a', 6, 1.5, 0.06, 4); } }
    else if (kind === 'midas') { if (!OMW.Art.img('z_chip')) this.addDecal({ kind: 'glint', x, y, life: 0.35 }); this.burst(x, y, '#ffd24a', 5, 1.8, 0.05, 5); }
    else if (kind === 'mortar') {
      const r = f.r || 1;
      this.addDecal({ kind: 'crater', x, y, life: 2.4, r: r * 0.55, seed: rand(0, 99) });
      if (!OMW.Art.img('z_chip')) this.addDecal({ kind: 'shock', x, y, life: 0.3, r: r * 1.15, c: f.gold ? '#ffe48a' : '#ffd0a0' });
      for (let i = 0; i < 9; i++) this.addSpark({ x, y, vx: rand(-2.2, 2.2), vy: rand(-3, -0.6), g: 7, life: rand(0.35, 0.7), c: f.gold ? '#ffd24a' : '#c9a27c', s: rand(0.05, 0.1) });
      if (this.opts.shake) this.shake = Math.max(this.shake, f.gold ? 4 : 2.5);
    }
  };

  /* ground layer: drawn under towers and enemies */
  R.drawDecals = function (X, Y, dt) {
    const c = this.c, s = this.scale;
    for (const d of this.decals) {
      d.t += dt;
      const k = d.t / d.life; if (k >= 1) continue;
      const x = X(d.x, d.y), y = Y(d.x, d.y), fade = 1 - k;
      c.save(); c.translate(x, y);
      if (d.kind === 'scorch') { OMW.Art.stain(c, 0, 0, d.r * s, '#140a06', fade * 0.6); this.blob(d.c, 0, 0, d.r * s * 1.3, fade * 0.7); }
      else if (d.kind === 'crater') {
        OMW.Art.crater(c, 0, 0, d.r * s, Math.min(1, fade * 2), d.seed); if (k < 0.25) this.blob('#ff7a2f', 0, 0, d.r * s * 1.4, 1 - k * 4);
      } else if (d.kind === 'splat') {
        c.globalAlpha = Math.min(1, fade * 2) * 0.75; c.fillStyle = '#4c9a1c';
        for (let i = 0; i < 6; i++) { const a = i * 2.4 + d.seed, r = i ? (0.1 + (i % 3) * 0.05) * s : 0; c.beginPath(); c.ellipse(Math.cos(a) * r * 1.5, Math.sin(a) * r, (i ? 0.07 : 0.19) * s, (i ? 0.05 : 0.12) * s, 0, 0, TAU); c.fill(); }
        c.fillStyle = '#b8f86a'; for (let i = 0; i < 3; i++) { const p = (d.t * 1.6 + i / 3) % 1; c.beginPath(); c.arc((i - 1) * 0.1 * s, -p * 0.12 * s, (1 - p) * 0.035 * s, 0, TAU); c.fill(); }
      }
      c.restore();
    }
  };

  /* effects above the units */
  R.drawImpacts = function (X, Y) {
    const c = this.c, s = this.scale;
    for (const d of this.decals) {
      const k = d.t / d.life; if (k >= 1) continue;
      const x = X(d.x, d.y), y = Y(d.x, d.y), fade = 1 - k;
      c.save(); c.translate(x, y); c.globalAlpha = fade;
      if (d.kind === 'ice') {
        const grow = Math.min(1, k * 5);
        c.fillStyle = '#e8fbff'; c.strokeStyle = '#3b86b8'; c.lineWidth = 1;
        for (let i = 0; i < 6; i++) { c.save(); c.rotate(d.a + i * TAU / 6); c.beginPath(); c.moveTo(0.08 * s, -0.045 * s); c.lineTo((0.2 + 0.22 * grow) * s * (i % 2 ? 0.75 : 1), 0); c.lineTo(0.08 * s, 0.045 * s); c.closePath(); c.fill(); c.stroke(); c.restore(); }
      } else if (d.kind === 'splinter') {
        c.strokeStyle = '#fff1d0'; c.lineWidth = 1.5; c.beginPath();
        for (let i = 0; i < 5; i++) { const a = d.a + i * TAU / 5, r = (0.1 + k * 0.28) * s; c.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        c.stroke();
      } else if (d.kind === 'glint') {
        const r = (0.15 + k * 0.25) * s; c.fillStyle = '#fff3b8'; c.beginPath();
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8, q = i % 2 ? r * 0.25 : r; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
        c.fill();
      } else if (d.kind === 'shock') {
        const r = d.r * s * (0.3 + 0.7 * Math.sqrt(k)); c.strokeStyle = d.c; c.globalAlpha = fade * .55; c.lineWidth = 1 + fade * 3; c.beginPath(); c.ellipse(0, 0, r, r * 0.7, 0, 0, TAU); c.stroke();
      } else if (d.kind === 'clock') {
        /* Chronos: a dial sweeps outwards and its hands run backwards */
        const r = d.r * s * (0.35 + 0.65 * Math.sqrt(k));
        c.strokeStyle = '#6ef2d0'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
        c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r * 0.82, 0, TAU); c.stroke();
        c.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; c.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke();
        c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(-k * 9) * r * 0.75, -Math.cos(-k * 9) * r * 0.75); c.moveTo(0, 0); c.lineTo(Math.sin(-k * 3) * r * 0.5, -Math.cos(-k * 3) * r * 0.5); c.stroke();
      } else if (d.kind === 'hex') {
        const r = d.r * s * Math.sqrt(k);
        c.strokeStyle = d.c; c.lineWidth = 1 + fade * 5;
        for (const q of [1, 0.7]) { c.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * TAU / 6 + k; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * q, Math.sin(a) * r * q); } c.stroke(); }
      } else if (d.kind === 'ray') {
        const tx = X(d.x2, d.y2) - x, ty = Y(d.x2, d.y2) - y, w = (0.05 + 0.12 * d.w) * s;
        c.globalAlpha = Math.min(1, fade * 2.5); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
        c.beginPath(); c.moveTo(0, d.mz * s / OMW.Art.TILE); c.lineTo(tx, ty);
        c.strokeStyle = d.c; c.lineWidth = w * 2; c.globalAlpha *= 0.45; c.stroke(); c.globalAlpha = Math.min(1, fade * 2.5);
        c.lineWidth = w; c.globalCompositeOperation = 'source-over'; c.stroke(); c.strokeStyle = '#fffdf0'; c.lineWidth = w * 0.3; c.stroke();
        c.globalCompositeOperation = 'lighter'; this.blob(d.c, tx, ty, s * (0.14 + 0.14 * d.w), 0.6);
      } else if (d.kind === 'gust') {
        const fire = d.c === '#ffa04a';
        c.strokeStyle = d.c; c.lineCap = 'round';
        for (let i = 0; i < 5; i++) { const r = d.r * s * (0.25 + 0.75 * k) * (0.7 + (i % 3) * 0.15), a = i * TAU / 5 + k * 5; c.lineWidth = (fire ? 5 : 3) * fade + 0.5; c.beginPath(); c.arc(0, 0, r, a, a + 1.1); c.stroke(); }
        if (fire) this.blob('#ff6a1f', 0, 0, d.r * s * k, fade * 0.7);
      } else if (d.kind === 'clash') {
        const cut = OMW.Art.img && !OMW.Art.img('z_sword') && OMW.Art.img('v_slash'); c.globalCompositeOperation = 'lighter'; this.blob('#fff0c0', 0, -s * .2, s * (.2 + k * .2), fade * .8);
        if (cut) { c.save(); c.translate(0, -s * .22); c.rotate(-.7 + k * 1.1); c.drawImage(cut, -s * .4, -s * .17, s * .8, s * .34); c.restore(); } c.globalCompositeOperation = 'source-over';
        c.strokeStyle = d.c; c.lineWidth = 1.5; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(0, 0); c.lineTo(X(d.x2, d.y2) - x, Y(d.x2, d.y2) - y); c.stroke(); c.setLineDash([]);
      } else if (d.kind === 'storm') {
        c.globalAlpha = Math.min(1, fade * 2);
        c.fillStyle = '#3c4468';
        for (const [cx, cy, cr] of [[-0.3, -1.45, 0.2], [0, -1.6, 0.27], [0.3, -1.45, 0.2], [0, -1.4, 0.24]]) OMW.Art.smoke(c, cx * s, cy * s, cr * s * 1.25, '#5c668e', .95, cx * 3 + 1);
        if (k < 0.5 && !OMW.Art.img('z_lightning')) {
          c.beginPath(); c.moveTo(0, -1.35 * s); c.lineTo(rand(-0.2, 0.05) * s, -0.9 * s); c.lineTo(rand(-0.02, 0.2) * s, -0.55 * s); c.lineTo(0, 0);
          c.strokeStyle = '#9fb4ff'; c.lineWidth = 0.14 * s; c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 0.05 * s; c.stroke();
          this.blob('#cfe0ff', 0, 0, s * 0.45, fade);
        }
      }
      c.restore();
    }
    this.decals = this.decals.filter(d => d.t < d.life);
  };

  /* venom: one long shard of living fluid. Sharp at the head, it is drawn out in flight, twists like a ribbon and snaps short as it lands.
     q: how far along the lob the head is (0..1); far: length of the lob in tiles */
  R.ribbon = function (x0, y0, x1, y1, q, far, T, ground) {
    const c = this.c, s = this.scale, N = 22, pull = Math.sin(Math.PI * Math.min(1, q * 1.05)), len = (.95 + .75 * pull) / Math.max(.6, far), tail = Math.max(0, q - len), nx = -(y1 - y0), ny = x1 - x0, nl = Math.hypot(nx, ny) || 1, arc = s * Math.min(.62, .22 + far * .16), have = Math.min(1, (q - tail) / len);
    const at = u => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - Math.sin(Math.PI * u) * arc], P = [];
    /* the whole length snakes; the head flies true */
    for (let i = 0; i <= N; i++) { const f = i / N, p = at(tail + (q - tail) * f), w = Math.sin(f * 7.6 * have - T * 15) * s * .13 * Math.pow(1 - f, .75) * have; P.push([p[0] + nx / nl * w, p[1] + ny / nl * w]); }
    /* side(k): a line along the ribbon, k = -1..1 across its width; the band turns, so its lines cross over and back */
    const O = P.map((p, i) => { const f = i / N, a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = s * .1 * (1.1 - .25 * pull) * (.35 + .65 * have) * (f < .74 ? Math.pow(f / .74, .85) * (.8 + .2 * Math.cos((f - .74) * 13)) : 1 - (f - .74) / .26); return [-dy / d * w, dx / d * w]; });
    const side = k => P.map((p, i) => { const z = typeof k === 'number' ? k : k(i / N); return [p[0] + O[i][0] * z, p[1] + O[i][1] * z]; });
    const run = (l, first) => { l.forEach((p, i) => { if (!i && first) c.moveTo(p[0], p[1]); else if (i && i < l.length - 1) c.quadraticCurveTo(p[0], p[1], (p[0] + l[i + 1][0]) / 2, (p[1] + l[i + 1][1]) / 2); else c.lineTo(p[0], p[1]); }); };
    const band = (a, b, paint) => { c.beginPath(); run(side(a), true); run(side(b).reverse()); c.closePath(); c.fillStyle = paint; c.fill(); };
    const blend = (...l) => { const g = c.createLinearGradient(P[0][0], P[0][1], P[N][0], P[N][1] + .01); l.forEach((k, i) => g.addColorStop(i / (l.length - 1), k)); return g; };
    const turn = (f, o) => Math.cos(f * 9 - T * 11 + o) * Math.min(1, (1 - f) * 2.4);
    c.save(); c.lineJoin = c.lineCap = 'round';
    c.fillStyle = 'rgba(8,16,4,.14)'; c.beginPath(); c.ellipse(P[14][0], ground + s * .05, s * (.1 + len * far * .14), s * .035, 0, 0, TAU); c.fill();
    /* smoked green glass: thin veils laid over each other, densest along the core and fading out at the rim, so the ground shows through */
    for (const [k, a, b] of [[1.5, '14', '22'], [1.18, '20', '34'], [.9, '30', '50'], [.62, '38', '5c'], [.34, '34', '58']]) band(k, -k, blend('#06281000', '#08321466', '#0c4a1c' + a, '#145c20' + b, '#2a7a26' + b));
    band(-.95, f => turn(f, 0) * .6 - .15, blend('#02180a00', '#03200e50', '#04281070', '#08361478', '#12481a50'));
    band(f => .62 + turn(f, .6) * .1, f => .34 + turn(f, .6) * .26, blend('#9fdc6a00', '#8fd05a10', '#a4dc6a30', '#bfe88a58', '#d8f4a870'));
    /* beads it leaves behind */
    for (let i = 0; i < 3; i++) { const u = tail - (.02 + i * .09) / Math.max(.6, far); if (u < 0) break; const p = at(u), r = s * (.028 - i * .006); c.fillStyle = i ? '#1f5c2070' : '#2f782890'; c.beginPath(); c.ellipse(p[0] + Math.sin(T * 9 + i * 2) * s * .04, p[1] + s * .05 * (i + 1), r * .8, r * 1.25, 0, 0, TAU); c.fill(); }
    c.restore();
  };

  R.drawShots = function (sim, X, Y, T) {
    const c = this.c, s = this.scale;
    for (const p of sim.shots) {
      const type = p.tower.type, mz = OMW.Art.muzzle(type) * s / OMW.Art.TILE;
      /* shots leave from the weapon and settle onto the target */
      const whole = Math.hypot(p.tx - p.tower.x, p.ty - p.tower.y) || 1, left = Math.min(1, Math.hypot(p.tx - p.x, p.ty - p.y) / whole);
      const px = X(p.x, p.y), ground = Y(p.x, p.y), py = ground - (p.h || 0) * s + mz * left;
      const tx = X(p.tx, p.ty), ty = Y(p.tx, p.ty), a = Math.atan2(ty - py, tx - px);
      if (p.kind === 'bolt') {
        c.lineCap = 'round';
        c.beginPath(); c.moveTo(px - Math.cos(a) * s * 0.95, py - Math.sin(a) * s * 0.95); c.lineTo(px, py); c.strokeStyle = 'rgba(255,241,208,.3)'; c.lineWidth = s * 0.05; c.stroke();
        c.save(); c.translate(px, py); c.rotate(a);
        c.strokeStyle = '#1d120a'; c.lineWidth = s * 0.11; c.beginPath(); c.moveTo(-0.34 * s, 0); c.lineTo(0, 0); c.stroke();
        c.strokeStyle = '#d9b27c'; c.lineWidth = s * 0.055; c.stroke();
        c.fillStyle = '#eef3fa'; c.beginPath(); c.moveTo(0.13 * s, 0); c.lineTo(-0.04 * s, -0.08 * s); c.lineTo(-0.04 * s, 0.08 * s); c.closePath(); c.fill();
        c.fillStyle = '#b3202e'; c.beginPath(); c.moveTo(-0.26 * s, 0); c.lineTo(-0.4 * s, -0.08 * s); c.lineTo(-0.34 * s, 0); c.lineTo(-0.4 * s, 0.08 * s); c.closePath(); c.fill();
        c.restore();
      } else if (p.kind === 'flame' || p.kind === 'plaguefire') {
        /* a roaring jet from the brazier to the leading gout */
        const x0 = X(p.tower.x, p.tower.y), y0 = Y(p.tower.x, p.tower.y) + mz, green = p.kind === 'plaguefire';
        const cols = green ? ['#3f8a12', '#a8e82a', '#fbffd0'] : ['#d8381a', '#ff8a1f', '#ffe9a0'];
        c.globalCompositeOperation = 'lighter';
        for (let i = 1; i <= 9; i++) {
          const q = i / 9, wob = Math.sin(T * 34 + i * 1.7) * s * 0.07 * q;
          const x = x0 + (px - x0) * q - Math.sin(a) * wob, y = y0 + (py - y0) * q + Math.cos(a) * wob;
          this.blob(cols[0], x, y, s * (0.09 + 0.2 * q), 0.7); this.blob(cols[1], x, y, s * (0.05 + 0.13 * q), 0.85);
          if (i % 2) this.blob(cols[2], x, y, s * (0.03 + 0.05 * q));
        }
        c.globalCompositeOperation = 'source-over';
      } else if (p.kind === 'frost') {
        c.save(); c.translate(px, py); c.rotate(a);
        this.blob('#7fd8ff', 0, 0, s * 0.28, 0.8);
        c.fillStyle = '#e8fbff'; c.strokeStyle = '#2a6a9a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0.2 * s, 0); c.lineTo(0, -0.08 * s); c.lineTo(-0.18 * s, 0); c.lineTo(0, 0.08 * s); c.closePath(); c.fill(); c.stroke();
        c.restore();
        if (Math.random() < 0.5) this.addSpark({ x: p.x + rand(-0.1, 0.1), y: p.y + rand(-0.1, 0.1), life: 0.3, c: '#bfeeff', s: 0.045 });
      } else if (p.kind === 'venom') {
        this.ribbon(X(p.tower.x, p.tower.y), Y(p.tower.x, p.tower.y) + mz, tx, ty, 1 - left, whole, T + p.tower.id * 1.7, ground);
      } else if (p.kind === 'midas') {
        /* a spinning coin */
        const spin = Math.abs(Math.cos(T * 18 + p.tower.id));
        this.blob('#ffd24a', px, py, s * 0.25, 0.7);
        c.fillStyle = '#ffd24a'; c.strokeStyle = '#5a3a04'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(px, py, s * 0.13 * (0.2 + 0.8 * spin), s * 0.13, 0, 0, TAU); c.fill(); c.stroke();
      } else if (p.kind === 'mortar') {
        const gold = type === 'goldcannon', h = p.h || 0;
        c.fillStyle = `rgba(0,0,0,${0.45 - h * 0.2})`; c.beginPath(); c.ellipse(px, ground, s * 0.15, s * 0.08, 0, 0, TAU); c.fill();
        const rad = s * (gold ? 0.2 : 0.16) * (1 + h * 0.4);
        this.blob(gold ? '#ffe9a0' : '#ff7a2a', px, py, rad * 2, .55); OMW.Art.shot(c, px, py, rad, gold);
        if (Math.random() < 0.6) this.addSpark({ x: p.x, y: p.y - h, vy: -0.2, life: 0.4, c: gold ? '#ffd24a' : '#8a8494', s: 0.08 });
      } else if (p.kind === 'bone') {
        this.blob(type === 'plaguecrypt' ? '#8ee04a' : '#b8a8ff', px, py, s * 0.26, 0.85);
        c.save(); c.translate(px, py); c.rotate(T * 14); c.strokeStyle = '#f4ecd4'; c.lineWidth = s * 0.055; c.lineCap = 'round'; c.beginPath(); c.moveTo(-0.13 * s, 0); c.lineTo(0.13 * s, 0); c.stroke();
        c.fillStyle = '#f4ecd4'; for (const q of [-1, 1]) for (const w of [-1, 1]) { c.beginPath(); c.arc(q * 0.14 * s, w * 0.035 * s, 0.035 * s, 0, TAU); c.fill(); } c.restore();
      } else { this.blob(p.c, px, py, s * 0.2); this.blob('#ffffff', px, py, s * 0.06); }
    }
  };

  /* Parasite tendrils writhe back to their host, carrying beads of stolen life */
  R.drawTendril = function (x1, y1, x2, y2, color, k, T) {
    const c = this.c, s = this.scale, len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
    const at = q => { const w = Math.sin(q * 11 - T * 22) * s * 0.14 * Math.sin(q * Math.PI); return [x1 + (x2 - x1) * q + nx * w, y1 + (y2 - y1) * q + ny * w]; };
    const trace = () => { c.beginPath(); for (let i = 0; i <= 14; i++) { const [x, y] = at(i / 14); c[i ? 'lineTo' : 'moveTo'](x, y); } };
    c.lineCap = 'round'; c.globalAlpha = Math.min(1, k * 1.6);
    trace(); c.strokeStyle = 'rgba(30,4,18,.8)'; c.lineWidth = s * 0.13; c.stroke();
    trace(); c.strokeStyle = color; c.lineWidth = s * 0.07; c.stroke();
    c.globalAlpha = 1;
    for (let i = 0; i < 3; i++) { const q = (1 - k + i / 3) % 1, [x, y] = at(q); this.blob('#ffe0f0', x, y, s * 0.09, k); }
  };

  R.strikeFx = function (f) {
    if (f.k === 'impact') this.impact(f);
    else if (f.k === 'ray') this.addDecal({ kind: 'ray', x: f.x, y: f.y, x2: f.x2, y2: f.y2, w: f.w, c: f.c, mz: f.mz === undefined ? -19 : f.mz, life: f.life + 0.05 });
    else if (f.k === 'gust') this.addDecal({ kind: 'gust', x: f.x, y: f.y, r: f.r, c: f.c, life: 0.55 });
    else if (f.k === 'clash') this.addDecal({ kind: 'clash', x: f.x, y: f.y, x2: f.x2, y2: f.y2, c: f.c, life: 0.2 });
    else if (f.k === 'pulse') this.addDecal({ kind: 'clock', x: f.x, y: f.y, r: 1.4, life: 0.6 });
    else if (f.k === 'storm') this.addDecal({ kind: 'storm', x: f.x, y: f.y, life: 0.4 });
    else if (f.k === 'hex') this.addDecal({ kind: 'hex', x: f.x, y: f.y, r: f.r, c: f.c, life: 0.5 });
  };
})();
