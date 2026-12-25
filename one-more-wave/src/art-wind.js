'use strict';
/* === wind === the turning sails of the Gale Spire (cut out by tools/slice_sails.py), the gust that leaves it, and enemies being shoved back */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, img = Art.img, rand = (a, b) => a + Math.random() * (b - a);
  /* for each building: the axle, as a fraction of the picture, and the width of the rotor against the width of the building */
  const SAIL = { 1: [.3949, .3395, .8537], 2: [.4637, .3541, 1.0747], 3: [.4782, .3445, 1.0815] };
  /* the rotor on a building whose picture stands at x, y with size w, h; `blur` leaves faint sails behind it */
  Art.sails = function (g, n, x, y, w, h, a, blur) {
    const m = SAIL[n], im = img('k' + n + '_gale'); if (!im) return; const d = m[2] * w;
    g.save(); g.translate(x + m[0] * w, y + m[1] * h); g.imageSmoothingEnabled = true; const al = g.globalAlpha;
    for (let i = blur > .15 ? 3 : 0; i >= 0; i--) { g.save(); g.rotate(a - i * .13 * blur); g.globalAlpha = al * (i ? .3 * blur * (1 - i * .2) : 1 - .25 * blur); g.drawImage(im, -d / 2, -d / 2, d, d); g.restore(); }
    g.restore();
  };
  /* sails idle in the breeze, race when a gust is let go and run down again */
  R.sailTurn = function (t) {
    const map = this.sailing || (this.sailing = new Map()), now = this.time, hit = this.attackAnim && this.attackAnim.get(t); let s = map.get(t); if (!s) map.set(t, s = { a: (t.id || 0) * 1.3, at: now, v: 1 });
    const dt = Math.max(0, Math.min(.1, now - s.at)), age = hit ? now - hit.at : 9, want = age >= 0 && age < .35 ? 13 : 1.1; s.at = now; s.v += (want - s.v) * Math.min(1, dt * (want > s.v ? 14 : 1.9)); s.a = (s.a + s.v * dt) % TAU; return s;
  };

  /* ---------- the gust ---------- long ribbons of air that curl away from the sails, dust and leaves carried along the ground */
  const strike = R.strikeFx;
  R.strikeFx = function (f) {
    if (f.k !== 'gust') return strike.apply(this, arguments);
    const l = this.winds || (this.winds = []), fire = f.c === '#ffa04a'; if (l.length > 9) l.shift();
    const w = { x: f.x, y: f.y, r: f.r, fire, t: 0, life: .8, a: rand(0, TAU), ribs: [], bits: [] };
    for (let i = 0; i < 8; i++) w.ribs.push({ a: i * TAU / 8 + rand(-.2, .2), late: rand(0, .16), curl: rand(.9, 1.7), far: rand(.8, 1.05), w: rand(.05, .12), lift: rand(.02, .3) });
    for (let i = 0; i < 12; i++) w.bits.push({ a: rand(0, TAU), far: rand(.55, 1.05), s: rand(.035, .06), spin: rand(5, 12), hop: rand(.12, .4), c: fire ? ['#ffb04a', '#ff7a2a'][i % 2] : ['#c8742a', '#d89a3a', '#8a9a4a'][i % 3] });
    l.push(w);
    if (fire) for (let i = 0; i < 5; i++) { const a = rand(0, 7), d = f.r * rand(.3, .85); this.playSheet('burn', f.x + Math.cos(a) * d, f.y + Math.sin(a) * d * .8, 1.1, .5, { t: -i * .06, dy: .2 }); }
  };
  const LIT = '#f4fffc', shots = R.drawShots;
  R.drawShots = function (sim, X, Y, T) {
    const c = this.c, s = this.scale, dt = Math.max(0, Math.min(.05, T - (this._windAt === undefined ? T : this._windAt))); this._windAt = T;
    for (const g of this.winds || []) {
      g.t += dt; const q = g.t / g.life; if (q >= 1) continue; const x = X(g.x, g.y), y = Y(g.x, g.y), rs = g.r * s, out = 1 - Math.pow(1 - q, 2.2);
      c.save(); c.translate(x, y); c.lineCap = 'round'; c.lineJoin = 'round';
      /* a low wall of dust runs ahead */
      for (let i = 0; i < 14; i++) { const a = g.a + i * TAU / 14, d = rs * (.2 + .8 * out) * (.94 + .07 * Math.sin(i * 5)); this.blob(g.fire ? '#c8743a' : '#d9d2bc', Math.cos(a) * d, Math.sin(a) * d * .74 + s * .1, s * (.16 + .22 * q), .3 * Math.sin(Math.PI * Math.min(1, q * 1.15))); }
      /* the painted wind, faint, under the ribbons */
      if (this.dart && img('q_wind')) for (let i = 0; i < 4; i++) { const a = g.a + i * Math.PI / 2 + q * .9, d = rs * (.18 + .5 * out); this.dart('wind', Math.cos(a) * d, Math.sin(a) * d * .74, a + 1.15, rs * (.62 + q * .25), q * 7, .5, .8 * Math.min(1, q * 6)); }
      c.globalCompositeOperation = 'lighter';
      for (const r of g.ribs) {
        const u = Math.min(1, Math.max(0, (q - r.late) / (1 - r.late))); if (u <= 0) continue; const head = 1 - Math.pow(1 - u, 2.6), tail = Math.max(0, head - .62 * (1 - u * .4)), pts = [];
        for (let i = 0; i <= 14; i++) { const v = tail + (head - tail) * i / 14, a = r.a + v * r.curl, d = rs * r.far * (.12 + .88 * v); pts.push([Math.cos(a) * d, Math.sin(a) * d * .74 - Math.sin(Math.PI * v) * r.lift * s - (1 - v) * s * .55]); }
        const fade = Math.min(1, u * 5) * Math.min(1, head * head * 2.6) * Math.min(1, (1 - u) * 2.2);
        /* a band of fine threads, each fading out at both ends, with a breath of haze round them: never a solid shape */
        for (let n = 0; n < 5; n++) {
          const off = (n - 2) * r.w * s * .62, from = n % 2, to = 14 - (n * 5) % 3; c.strokeStyle = n % 2 ? LIT : g.fire ? '#ffb070' : '#9fe6da'; c.lineWidth = Math.max(.6, s * (n === 2 ? .02 : .012));
          for (let i = from; i < to; i += 2) {
            const v = (i + 1) / 14; c.globalAlpha = fade * Math.pow(Math.sin(Math.PI * v), 1.5) * (n === 2 ? .6 : .36); c.beginPath();
            for (let j = i; j <= Math.min(14, i + 2); j++) { const p = pts[Math.max(0, j - 1)], m = pts[Math.min(14, j + 1)], dx = m[0] - p[0], dy = m[1] - p[1], len = Math.hypot(dx, dy) || 1, h = off * Math.sin(Math.PI * j / 14 + n * .35); c[j === i ? 'moveTo' : 'lineTo'](pts[j][0] - dy / len * h, pts[j][1] + dx / len * h); }
            c.stroke();
          }
        }
        c.globalAlpha = 1; for (const i of [5, 8, 11]) this.blob(g.fire ? '#ff8a3a' : '#a8e8dc', pts[i][0], pts[i][1], s * (r.w * 2.4 + .05), .13 * fade);
      }
      c.globalCompositeOperation = 'source-over';
      for (const b of g.bits) { const a = b.a + out * 1.1, d = rs * b.far * (.15 + .85 * out), z = b.s * s; c.save(); c.globalAlpha = Math.min(1, (1 - q) * 2.4, q * 8); c.translate(Math.cos(a) * d, Math.sin(a) * d * .74 - Math.sin(Math.PI * out) * b.hop * s); c.rotate(b.a + g.t * b.spin); c.scale(1, .35 + .65 * Math.abs(Math.sin(g.t * b.spin * .8 + b.a))); c.fillStyle = b.c; c.beginPath(); c.moveTo(-z * 1.5, 0); c.quadraticCurveTo(0, -z * 1.3, z * 1.5, 0); c.quadraticCurveTo(0, z * 1.3, -z * 1.5, 0); c.fill(); c.restore(); }
      c.restore();
    }
    if (this.winds) this.winds = this.winds.filter(g => g.t < g.life);
    return shots.apply(this, arguments);
  };

  /* ---------- being blown back ---------- thrown off its feet, leaning away from the wind, heels dragging dust, then it catches itself */
  const unit = R.drawUnit;
  R.drawUnit = function (e, px, py, T) {
    const c = this.c, k = this.scale / Art.TILE, go = e.shove > .02 ? 1 : 0, dt = Math.max(0, Math.min(.05, T - (e._blAt === undefined ? T : e._blAt))); e._blAt = T;
    if (!go && !(e._bl > .01)) return unit.call(this, e, px, py, T);
    const was = e._bl || 0; e._bl = was + ((go ? 1 : 0) - was) * Math.min(1, dt * (go ? 22 : 6)); e._blT = go ? (was < .05 ? 0 : (e._blT || 0) + dt) : (e._blT || 0) + dt;
    const b = e._bl, heavy = e.boss ? .3 : e.def.size > .5 ? .7 : 1, face = e._face || 1, feet = py + 13 * Art.unitScale(e.type) * k, fly = !!e.def.fly;
    if (go && !fly) for (let i = 0; i < 4; i++) { const q = (T * 3.4 + i * .25 + e.id * .17) % 1; this.blob('#cfc3a4', px + face * (4 + q * 17) * k, feet - q * 5 * k, (3 + q * 5) * k, .5 * (1 - q) * b); }
    c.save(); c.translate(px, feet - Math.abs(Math.sin(Math.min(1, e._blT / .3) * Math.PI)) * 11 * k * heavy * go); c.rotate(-face * (.85 * b + (go ? 0 : Math.sin(e._blT * 16) * .1 * b)) * heavy); c.scale(1 + .05 * b, 1 - .06 * b); c.translate(-px, -feet);
    unit.call(this, e, px, py, T); c.restore();
    if (go) { /* streaks of air tearing past it */
      const h = 38 * Math.max(.8, Art.unitScale(e.type)) * k; c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.strokeStyle = LIT;
      for (let i = 0; i < 4; i++) { const q = (T * 4 + i * .29 + e.id * .31) % 1, x = px + face * (15 - q * 34) * k, y = feet - h * (.15 + i * .26), len = (7 + 6 * Math.sin(Math.PI * q)) * k; c.globalAlpha = .42 * Math.sin(Math.PI * q) * b; c.lineWidth = (i % 2 ? .6 : 1) * k; c.beginPath(); c.moveTo(x + face * len, y); c.quadraticCurveTo(x, y - 3 * k, x - face * len, y + 1.5 * k); c.stroke(); }
      c.restore();
    }
  };
  const clear = R.clearFx; R.clearFx = function () { this.winds = []; this.sailing = new Map(); return clear.apply(this, arguments); };
})();
