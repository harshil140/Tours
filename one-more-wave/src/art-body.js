'use strict';
/* === weight === what makes a fight look like bodies meeting. Every fighter carries a small set of springs: a blow shoves him back, he leans into
   a start and rocks at a stop, and settles again. Blades that meet throw sparks, feet raise dust or press
   prints into the snow, and each figure casts a shadow of its own shape. Visual only: nothing here is read by the rules. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW, rnd = (a, b) => a + Math.random() * (b - a);
  /* how much of a shove a body feels */
  const GIVE = { swarm: 1.5, shard: 1.4, runner: 1.25, raven: .6, jelly: 1.2, watcher: .6, hound: 1.05, grunt: 1, support: .9, shield: .7, pavise: .5, splitter: .65, regen: .5, tank: .35, colossus: .1, brood: .12, shade: .2, devourer: .08 };
  const BIG = { tank: .2, regen: .14, splitter: .12, hound: .14, pavise: .12, grunt: .08 };
  const LOW = new Set(['swarm', 'grunt', 'runner', 'hound', 'shard', 'brood', 'devourer', 'raven', 'shade', 'jelly', 'watcher']), SOFT = new Set(['grunt', 'swarm', 'regen', 'splitter', 'shard', 'brood', 'devourer', 'raven', 'shade', 'support', 'jelly']);

  /* ---------- springs ---------- x, y: pushed aside (board units), a: tilt to the right (radians), s: pressed flat. `go`: walking speed to the right, -1..1 */
  Art.body = function (o, time, face, go) {
    const b = o._b || (o._b = { x: 0, y: 0, a: 0, s: 0, vx: 0, vy: 0, va: 0, vs: 0, turn: face, at: time, go: 0 }); let dt = Math.max(0, Math.min(.1, time - b.at)); b.at = time;
    b.go += ((go || 0) - b.go) * Math.min(1, dt * 9); b.turn = face;
    for (; dt > 0; dt -= .017) { const h = Math.min(.017, dt);
      b.vx += (-190 * b.x - 17 * b.vx) * h; b.vy += (-190 * b.y - 17 * b.vy) * h; b.va += (150 * (b.go * .085 - b.a) - 13 * b.va) * h; b.vs += (-320 * b.s - 19 * b.vs) * h; b.x += b.vx * h; b.y += b.vy * h; b.a += b.va * h; b.s += b.vs * h; }
    b.a = Math.max(-.42, Math.min(.42, b.a)); b.s = Math.max(-.12, Math.min(.16, b.s)); return b;
  };
  /* a turn is a clean mirror: a painting narrowed on its way round looks pressed flat */
  Art.side = b => (b.turn < 0 ? -1 : 1);
  /* which way to look: at whoever is being fought, and never to and fro between two steps */
  Art.facing = function (o, face, time) {
    const t = o.target; if (t && !t.dead && Math.abs(t.x - o.x) < 1.7 && Math.abs(t.y - o.y) < 1.2) { if (Math.abs(t.x - o.x) < .12 && o._look) return o._look; face = t.x < o.x ? -1 : 1; }
    if (!o._look || Math.abs(time - (o._lookT || 0)) > 3) o._look = face; if (face === o._look) o._lookT = time; else if (time - o._lookT > .18) { o._look = face; o._lookT = time; } return o._look;
  };
  const shove = (o, dx, dy, p) => { const b = o._b; if (!b) return; const n = Math.hypot(dx, dy) || 1; b.vx += dx / n * p * 74; b.vy += dy / n * p * 34; b.va += (dx < 0 ? -1 : 1) * p * 2.5; b.vs += p * 1.5; };

  /* ---------- a blow lands ---------- from (x, y) on the fighter `o`; power 1 is a soldier's sword */
  R.clash = function (o, type, x, y, power) {
    if (!o) return; const give = type ? GIVE[type] || .8 : .8; shove(o, o.x - x, o.y - y, power * give);
    const d = Math.hypot(o.x - x, o.y - y) || 1, reach = Math.min(.3, d * .45), hx = o.x - (o.x - x) / d * reach, hy = o.y - (o.y - y) / d * reach - .34, soft = type && SOFT.has(type), l = this.chips || (this.chips = []), n = Math.round((soft ? 4 : 7) * Math.min(1.7, power)), dir = Math.atan2(hy + .34 - y, hx - x);
    for (let i = 0; i < n && l.length < 150; i++) { const a = dir + rnd(-1.1, 1.1), v = rnd(.8, soft ? 1.9 : 3.4) * Math.min(1.4, .7 + power * .3); l.push({ x: hx + Math.cos(a) * .05, y: hy + Math.sin(a) * .05, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6 - rnd(.4, 1.5), t: 0, life: rnd(.16, soft ? .3 : .4), soft }); }
    if (!soft) l.push({ x: hx, y: hy, glow: Math.min(1.5, power), t: 0, life: .1 });
  };

  /* ---------- feet ---------- */
  const snowy = () => MAP.id === 'gorge', bridge = (x, y) => MAP.river && MAP.away(x, y, MAP.river) < .75;
  R.footfall = function (x, y, size, dx, dy, foot) {
    if (this.calm) return; const n = Math.hypot(dx, dy); if (n < .0005) return; const ux = dx / n, uy = dy / n, p = this.puffs || (this.puffs = []), wood = bridge(x, y); if (wood) return;
    if (p.length < 70) p.push({ x: x - ux * .06, y, t: 0, life: rnd(.35, .6), r: size * rnd(.09, .15), vx: -ux * rnd(.1, .28), a: snowy() ? .5 : .3 });
    if (snowy()) { const l = this.prints || (this.prints = []); if (l.length > 170) l.shift(); l.push({ x: x - uy * foot * .055 * size, y: y + ux * foot * .05 * size, a: Math.atan2(uy, ux), r: size * .06, t: this.time }); }
  };
  /* call with the running stride (whole numbers: a foot touches down) */
  R.tread = function (o, beat, x, y, size) { const n = Math.floor(beat); if (o._foot !== undefined && n !== o._foot && Math.abs(n - o._foot) < 4) this.footfall(x, y, size, x - o._fx, y - o._fy, n % 2 ? 1 : -1); if (n !== o._foot) { o._foot = n; o._fx = x; o._fy = y; } };

  /* ---------- a shadow with the shape of its owner ---------- the maps are lit from the upper left, so it falls down to the right */
  const shapes = new WeakMap();
  const shape = pic => { let v = shapes.get(pic); if (v) return v; const w = Math.max(8, Math.round(pic.width / 3)), h = Math.max(8, Math.round(pic.height / 3)); v = document.createElement('canvas'); v.width = w; v.height = h; const g = v.getContext('2d'); g.drawImage(pic, 0, 0, w, h); g.globalCompositeOperation = 'source-in'; const q = g.createLinearGradient(0, h, 0, 0); q.addColorStop(0, 'rgba(18,14,34,1)'); q.addColorStop(1, 'rgba(18,14,34,.35)'); g.fillStyle = q; g.fillRect(0, 0, w, h); shapes.set(pic, v); return v; };
  /* pic is drawn at (x, y, w, h) around the feet at (px, foot), mirrored by `side` */
  R.shadowOf = function (pic, px, foot, side, x, y, w, h) { if (this.calm || !this.sky) return; const c = this.c, a = .42 * this.sky.shade; if (a < .05) return; c.save(); c.globalAlpha *= a; c.translate(px, foot); c.transform(1, 0, -.62, -.3, 0, 0); c.scale(side, 1); c.drawImage(shape(pic), x, y, w, h); c.restore(); };

  /* ---------- who strikes whom ---------- a foe's blow lands as its phase passes .55 */
  const POWER = { slam: 1.7, claw: 1, bite: 1.2, slash: 1, sting: .5, spell: .7 }, squads = R.squads;
  R.squads = function (sim, run) {
    const list = squads.call(this, sim, run);
    for (const [e, m] of this.foes || []) { const q = this.strikePhase(e), was = e._ph; e._ph = q; if (e.frozen > 0 || was === undefined || !(was < .55 && q >= .55 && q - was < .4)) continue; const o = m.src || m; if (o.x === undefined) o.x = m.x; this.clash(o, '', e.x, e.y, (POWER[Art.blowKind(e.type)] || 1) * (e.boss ? 1.5 : 1)); }
    return list;
  };
  /* a heavy hit from a tower makes a foe flinch */
  R.flinch = function (e, time) { const hp = e.hp + Math.max(0, e.shield || 0) * .5, was = e._hp; e._hp = hp; if (was === undefined || was - hp < e.maxHp * .05 || time - (e._fl || -9) < .22) return; e._fl = time; const b = e._b, g = GIVE[e.type] || .8, f = e._face || 1; if (b) { b.vx -= f * 26 * g; b.va -= f * 1.7 * g; b.vs += 1.2 * g; } };
  /* a big body draws back from whoever holds it, so that they fight face to face; in tiles to the right */
  R.brace = function (e, time) { if (!e.boss && !BIG[e.type]) return 0; const m = this.foes && this.foes.get(e), dt = Math.max(0, Math.min(.05, time - (e._bkT || time))); e._bkT = time; e._bk = (e._bk || 0) + ((m ? (m.x < e.x ? 1 : -1) * (e.boss ? .52 : BIG[e.type]) : 0) - (e._bk || 0)) * Math.min(1, dt * 5); return e._bk; };
  Art.upright = t => !LOW.has(t);

  /* ---------- drawing ---------- prints and dust belong to the ground, sparks to the air */
  /* one print, painted once: a hollow with a lit rim */
  let step = null; const tread = () => { if (step) return step; step = document.createElement('canvas'); step.width = step.height = 48; const g = step.getContext('2d'); g.translate(24, 24); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(2.2, 3.2, 16, 8.3, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(74,92,140,.42)'; g.beginPath(); g.ellipse(0, 0, 16, 8, 0, 0, TAU); g.fill(); return step; };
  const fallen = R.drawFallen;
  R.drawFallen = function (X, Y, dt) {
    const c = this.c, s = this.scale;
    if (this.prints) { for (const p of this.prints) { const k = (this.time - p.t) / 9; if (k >= 1 || k < 0) continue; const x = X(p.x, p.y), y = Y(p.x, p.y) + s * .2; if (x < -9 || y < -9 || x > this.W + 9 || y > this.H + 9) continue; const r = p.r * s, a = Math.min(1, (1 - k) * 1.6); c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(p.a); c.drawImage(tread(), -r * 1.5, -r * 1.5, r * 3, r * 3); c.restore(); } if (this.prints.length && this.time - this.prints[0].t > 9) this.prints.shift(); }
    if (this.puffs && this.puffs.length) { const col = snowy() ? '#f4f8ff' : '#d8c49a'; for (const p of this.puffs) { p.t += dt || 0; const q = Math.min(1, p.t / p.life); this.blob(col, X(p.x + p.vx * q, p.y), Y(p.x + p.vx * q, p.y) + s * (.2 - q * .09), p.r * s * (.8 + q * 1.5), p.a * (1 - q)); } this.puffs = this.puffs.filter(p => p.t < p.life); }
    return fallen.call(this, X, Y, dt);
  };
  const impacts = R.drawImpacts;
  R.drawImpacts = function (X, Y) {
    impacts.call(this, X, Y); const l = this.chips; if (!l || !l.length) return; const c = this.c, s = this.scale, now = this.time, dt = Math.max(0, Math.min(.05, now - (this._chipT || now))); this._chipT = now;
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const p of l) { p.t += dt; const q = Math.min(1, p.t / p.life); if (p.glow) { this.blob('#ffe2a0', X(p.x, p.y), Y(p.x, p.y), s * .15 * p.glow * (.7 + q * .6), .5 * (1 - q)); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 7 * dt; const x = X(p.x, p.y), y = Y(p.x, p.y); if (p.soft) { this.blob('#b99a72', x, y, s * .055 * (1 + q), .5 * (1 - q)); continue; }
      c.globalAlpha = 1 - q * q; c.strokeStyle = q < .2 ? '#ffe0a0' : '#ff9c3a'; c.lineWidth = Math.max(.6, s * .012 * (1.2 - q * .7)); const tail = .03 * Math.min(1, q * 6); c.beginPath(); c.moveTo(x, y); c.lineTo(x - p.vx * s * tail, y - p.vy * s * tail); c.stroke(); }
    c.restore(); this.chips = l.filter(p => p.t < p.life);
  };
  const wipe = R.clearFx; R.clearFx = function () { this.chips = []; this.puffs = []; this.prints = []; return wipe && wipe.apply(this, arguments); };
})();
