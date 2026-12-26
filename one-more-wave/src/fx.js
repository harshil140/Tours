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
    else if (kind === 'venom') this.burst(x, y, '#7cc24a', 6, 1.5, 0.05, 4);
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
  /* anything thrown by a tower is a shard, see art-light.js; this is the plain spark for whatever has no shard of its own */
  R.drawShots = function (sim, X, Y) {
    const s = this.scale;
    for (const p of sim.shots) { const x = X(p.x, p.y), y = Y(p.x, p.y); this.blob(p.c, x, y, s * 0.2); this.blob('#ffffff', x, y, s * 0.06); }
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
