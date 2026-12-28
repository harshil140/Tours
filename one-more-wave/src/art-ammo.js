'use strict';
/* === what the later fusions throw, and what they leave on the ground === lava bombs and glowing pools, flasks and poison pools, the stopped time of the Eternity Clock */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, rng = s => () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const make = (w, h, f) => { const v = document.createElement('canvas'); v.width = w; v.height = h; f(v.getContext('2d')); return v; };
  /* by the ground they leave: the colours of flash, smoke, trail and halo of a shell in flight (R.mortar in art-light.js) */
  Art.AMMO = {
    frost: { flash: ['#6fd0ff', '#f0fcff'], smoke: ['#f4fbff', '#cfe8f6'], trail: ['#dff2fc', '#dff2fc'], halo: '#7fd8ff', wide: 2.4, a: .5, draw: (c, x, y, r, spin) => Art.iceBall(c, x, y, r * 1.3, spin) },
    fire: { flash: ['#ff6a1a', '#fff0b0'], smoke: ['#6a5048', '#4a3c38'], trail: ['#ff8a2a', '#5a4640'], halo: '#ff6a1a', wide: 2.8, a: .6, glow: '#ff7a1f', draw: (c, x, y, r, spin) => spinning(c, 'lava', x, y, r * 1.35, spin) },
    venom: { flash: ['#7fe03a', '#f2ffd0'], smoke: ['#a8cc8a', '#7fa060'], trail: ['#9fd86a', '#6f9a4a'], halo: '#8ee04a', wide: 2, a: .4, draw: (c, x, y, r, spin) => spinning(c, 'flask', x, y, r * 1.5, spin) }
  };
  const pics = {}; const spinning = (c, k, x, y, r, a) => { const p = pics[k] || (pics[k] = PAINT[k]()); c.save(); c.translate(x, y); c.rotate(a); c.drawImage(p, -r * 1.1, -r * 1.1, r * 2.2, r * 2.2); c.restore(); };
  const PAINT = {
    /* a clod of basalt, molten in every crack */
    lava: () => make(96, 96, g => { const u = rng(41), rock = [], n = 11; g.translate(48, 48); for (let i = 0; i < n; i++) { const a = i / n * TAU, d = 36 + u() * 7; rock.push([Math.cos(a) * d, Math.sin(a) * d]); } const path = () => { g.beginPath(); rock.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); };
      let q = g.createRadialGradient(-10, -12, 2, 0, 0, 44); q.addColorStop(0, '#fff6c0'); q.addColorStop(.45, '#ffa22a'); q.addColorStop(1, '#d8380a'); path(); g.fillStyle = q; g.fill(); g.save(); path(); g.clip();
      for (const [x, y, r] of [[-20, -20, 15], [10, -24, 16], [27, -2, 14], [-26, 7, 14], [-2, 1, 15], [16, 22, 15], [-12, 27, 14]]) { const m = 6; g.beginPath(); for (let i = 0; i < m; i++) { const a = i / m * TAU + u(), d = r * (.72 + u() * .28); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); q = g.createLinearGradient(x - r, y - r, x + r, y + r); q.addColorStop(0, '#7a4a3c'); q.addColorStop(.5, '#3a2220'); q.addColorStop(1, '#180c0c'); g.fillStyle = q; g.fill(); } g.restore(); path(); g.lineWidth = 3.4; g.strokeStyle = '#4a1408'; g.stroke(); }),
    /* a round glass flask, corked, half full */
    flask: () => make(96, 96, g => { g.translate(48, 54); let q = g.createRadialGradient(-9, -10, 2, 0, 0, 31); q.addColorStop(0, '#f2ffd8'); q.addColorStop(.35, '#b6f05a'); q.addColorStop(.8, '#4f9a1c'); q.addColorStop(1, '#245208'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fill(); g.lineWidth = 3; g.strokeStyle = '#1f3a0c'; g.stroke();
      g.fillStyle = '#d8ffe0a0'; g.fillRect(-8, -45, 16, 18); g.strokeRect(-8, -45, 16, 18); g.fillStyle = '#9a6a34'; g.fillRect(-9, -53, 18, 11); g.strokeRect(-9, -53, 18, 11); g.fillStyle = '#ffffffd0'; g.beginPath(); g.ellipse(-12, -12, 5, 10, .6, 0, TAU); g.fill(); g.fillStyle = '#eaffb0c0'; for (const [x, y, r] of [[8, 6, 4], [-4, 14, 3], [14, -6, 2.6], [0, -2, 2.4]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } })
  };
  /* pools: two or three of each, the dark crust or rim and the bright inside apart, so that the inside can breathe */
  let pools = null; const paint = () => {
    const blot = (seed, z, n = 26) => { const u = rng(seed), w = Array.from({ length: n }, () => .8 + u() * .2), l = []; for (let i = 0; i < n * 3; i++) { const q = i / 3, m = w[Math.floor(q) % n] * (1 - q % 1) + w[Math.ceil(q) % n] * (q % 1), a = i / (n * 3) * TAU; l.push([128 + Math.cos(a) * 122 * m * z, 64 + Math.sin(a) * 60 * m * z]); } return l; }, fill = (g, l, col) => { g.beginPath(); l.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fillStyle = col; g.fill(); };
    const one = f => [3, 8, 15].map(s => make(256, 128, g => { g.save(); f(g, s); g.restore(); g.filter = 'none'; g.globalCompositeOperation = 'destination-in'; g.translate(128, 64); g.scale(1, .5); const q = g.createRadialGradient(0, 0, 40, 0, 0, 124); q.addColorStop(0, '#000'); q.addColorStop(.55, 'rgba(0,0,0,.85)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); })); /* they thin out towards the rim, never a hard edge */
    pools = { fire: {
      base: one((g, s) => { g.filter = 'blur(3px)'; fill(g, blot(s, 1), 'rgba(30,14,10,.72)'); g.filter = 'blur(1px)'; fill(g, blot(s + 1, .86), '#5a1608'); }),
      hot: one((g, s) => { const u = rng(s * 7), q = g.createRadialGradient(128, 64, 6, 128, 64, 108); q.addColorStop(0, '#fff2a0'); q.addColorStop(.4, '#ffa62a'); q.addColorStop(1, '#e0420a'); fill(g, blot(s + 1, .82), q); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 26; i++) { const a = u() * TAU, d = Math.sqrt(u()), x = 128 + Math.cos(a) * d * 100, y = 64 + Math.sin(a) * d * 48, r = 7 + u() * 13; g.beginPath(); for (let j = 0; j < 7; j++) { const b = j / 7 * TAU, e = r * (.65 + u() * .35); g[j ? 'lineTo' : 'moveTo'](x + Math.cos(b) * e, y + Math.sin(b) * e * .5); } g.closePath(); g.fillStyle = `rgba(${44 + u() * 26},${18 + u() * 10},14,${.72 + .22 * d})`; g.fill(); } }) },
    venom: {
      base: one((g, s) => { g.filter = 'blur(3px)'; fill(g, blot(s, 1), 'rgba(26,52,12,.6)'); g.filter = 'none'; fill(g, blot(s + 1, .88), '#3f7a16'); }),
      hot: one((g, s) => { const u = rng(s * 5), q = g.createRadialGradient(112, 50, 6, 128, 64, 112); q.addColorStop(0, '#dcff8a'); q.addColorStop(.45, '#8fd83a'); q.addColorStop(1, '#4f9a1c'); fill(g, blot(s + 1, .84), q); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 15; i++) { const a = u() * TAU, d = Math.sqrt(u()), x = 128 + Math.cos(a) * d * 96, y = 64 + Math.sin(a) * d * 44, r = 3 + u() * 8; g.fillStyle = 'rgba(220,255,150,.42)'; g.beginPath(); g.ellipse(x, y, r, r * .55, 0, 0, TAU); g.fill(); g.lineWidth = 1.4; g.strokeStyle = 'rgba(40,90,14,.6)'; g.stroke(); } }) } };
  };
  const ground = R.drawFallen; R.drawFallen = function (X, Y) {
    const sim = this.view && this.view.sim, l = sim && sim.fields; if (l && l.length) { const c = this.c, s = this.scale, T = this.simT === undefined ? this.time : this.simT; if (!pools) paint();
      for (const f of l) { const p = pools[f.ground]; if (!p) continue; const x = X(f.x, f.y), y = Y(f.x, f.y) + s * .12, w = f.r * 2.25 * s; if (x < -w || y < -w || x > this.W + w || y > this.H + w) continue; const i = Math.floor(Math.abs(f.x * 7 + f.y * 13)) % 3, age = f.life - f.left, a = Math.min(1, age * 6, f.left * 1.4), g = .7 + .3 * Math.min(1, age * 5), W = w * g;
        c.globalAlpha = a * .6; c.drawImage(p.base[i], x - W / 2, y - W / 4, W, W / 2); c.globalAlpha = a * (.62 + .1 * Math.sin(T * 3 + i * 2)); c.drawImage(p.hot[i], x - W / 2, y - W / 4, W, W / 2); c.globalAlpha = 1;
        if (f.ground === 'fire') { c.save(); c.globalCompositeOperation = 'lighter'; this.blob('#ff6a1a', x, y, W * .5, .2 * a); c.restore(); }
        for (let k = 0, n = this.calm || this.crowd > .5 ? 2 : 5; k < n; k++) { const h = Math.abs(Math.sin((k + 1) * 12.9 + f.x * 78)) % 1, q = (T * (.55 + h * .4) + h * 5) % 1, b = h * TAU * 3, u = x + Math.cos(b) * W * .32 * (.4 + h * .6), v = y + Math.sin(b) * W * .14; if (f.ground === 'fire') { c.globalAlpha = a * (1 - q); c.fillStyle = q < .4 ? '#ffe08a' : '#ff8a2a'; c.beginPath(); c.arc(u + Math.sin(q * 7 + k) * s * .06, v - q * s * .75, s * .026 * (1.3 - q), 0, TAU); c.fill(); } else { const r = s * .055 * Math.min(1, q * 1.5); c.globalAlpha = a * (q > .85 ? (1 - q) / .15 : .85); c.fillStyle = '#c8ff7a'; c.beginPath(); c.arc(u, v, r, 0, TAU); c.fill(); c.fillStyle = '#ffffffb0'; c.beginPath(); c.arc(u - r * .3, v - r * .3, r * .3, 0, TAU); c.fill(); } } c.globalAlpha = 1; } }
    return ground.apply(this, arguments);
  };
  const eat = R.consume; R.consume = function (sim) {
    for (const f of sim.fxq) {
      if (f.k === 'impact' && f.kind === 'flaskbreak') { const z = f.r; if (this.playSheet) { this.playSheet('acid', f.x, f.y, 1.3 + z * 1.2, .7, { dy: .2 }); this.playSheet('poison', f.x, f.y, 1.4 + z, .9, { dy: .1 }); } for (let i = 0; i < 12; i++) this.addSpark({ x: f.x, y: f.y, vx: (Math.random() - .5) * 4.4, vy: -.8 - Math.random() * 2.6, g: 7, life: .4 + Math.random() * .4, c: i % 3 ? '#9fe04a' : '#e8fff0', s: .05 + Math.random() * .05 }); }
      else if (f.k === 'timestop') (this.stops || (this.stops = [])).push({ x: f.x, y: f.y, r: f.r, t: 0 });
    }
    return eat.apply(this, arguments);
  };
  const wipe = R.clearFx; R.clearFx = function () { this.stops = []; return wipe && wipe.apply(this, arguments); };
  /* time stands still: a violet dial opens over the ground, its hands turn back once, and it fades */
  const ground2 = R.drawFallen; R.drawFallen = function (X, Y) {
    const out = ground2.apply(this, arguments), l = this.stops; if (!l || !l.length) return out; const c = this.c, s = this.scale, T = this.simT === undefined ? this.time : this.simT, dt = Math.max(0, Math.min(.06, T - (this._stopAt === undefined ? T : this._stopAt))); this._stopAt = T;
    for (const p of l) { p.t += dt; const q = p.t / 1.15; if (q >= 1) continue; const e = 1 - Math.pow(1 - Math.min(1, q * 3), 3), R_ = p.r * s * e, a = Math.min(1, (1 - q) * 1.8); c.save(); c.translate(X(p.x, p.y), Y(p.x, p.y) + s * .12); c.scale(1, .62); c.globalAlpha = a; const g = c.createRadialGradient(0, 0, R_ * .2, 0, 0, R_); g.addColorStop(0, 'rgba(150,90,255,0)'); g.addColorStop(.82, 'rgba(150,90,255,.16)'); g.addColorStop(1, 'rgba(196,150,255,.34)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R_, 0, TAU); c.fill();
      c.strokeStyle = '#e8c878'; c.lineWidth = s * .03; c.beginPath(); c.arc(0, 0, R_ * .96, 0, TAU); c.stroke(); c.lineWidth = s * .02; c.strokeStyle = '#d8c0ff'; c.beginPath(); c.arc(0, 0, R_ * .8, 0, TAU); c.stroke(); for (let i = 0; i < 12; i++) { const b = i / 12 * TAU; c.lineWidth = s * (i % 3 ? .025 : .05); c.strokeStyle = i % 3 ? '#d8c0ff' : '#ffe2a0'; c.beginPath(); c.moveTo(Math.cos(b) * R_ * .83, Math.sin(b) * R_ * .83); c.lineTo(Math.cos(b) * R_ * .93, Math.sin(b) * R_ * .93); c.stroke(); }
      const turn = -e * TAU; c.lineCap = 'round'; for (const [b, len, w] of [[turn - 1.57, .72, .035], [turn / 12 + .5, .48, .055]]) { c.strokeStyle = '#fff0c8'; c.lineWidth = s * w; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(b) * R_ * len, Math.sin(b) * R_ * len); c.stroke(); } c.restore(); }
    this.stops = l.filter(p => p.t < 1.15); return out;
  };
})();
