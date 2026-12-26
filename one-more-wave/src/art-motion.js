'use strict';
/* === enemy movement and attacks === gaits, strikes on soldiers and on the gate. Visual only. */
(function () {
  const TAU = Math.PI * 2, R = OMW.Renderer.prototype, Art = OMW.Art;
  const sin = Math.sin, abs = Math.abs;

  /* gait: whole-body motion layered over the walk frames. w is the stride phase 0..1, t the sim clock.
     Returns lean (radians, forward positive), lift (board units up), sx, sy. */
  const GAIT = {
    grunt: w => ({ lean: .07 + sin(w * TAU) * .09, lift: abs(sin(w * TAU)) * 2.2 }),
    runner: w => ({ lean: sin(w * TAU) * .17, lift: abs(sin(w * TAU)) * 4.5, sx: 1 + sin(w * TAU * 2) * .11, sy: 1 - sin(w * TAU * 2) * .09 }),
    tank: w => { const land = Math.max(0, 1 - abs(sin(w * TAU)) * 3); return { lean: sin(w * TAU) * .06, lift: abs(sin(w * TAU)) * 2.6, sx: 1 + land * .08, sy: 1 - land * .09 }; },
    swarm: w => ({ lean: sin(w * TAU) * .07, lift: abs(sin(w * TAU * 2)) * 1.6 }),
    regen: w => ({ lean: sin(w * TAU) * .15, lift: abs(sin(w * TAU)) * 1.6, sy: 1 + sin(w * TAU * 2) * .04 }),
    shield: w => ({ lean: .08, lift: abs(sin(w * TAU)) * 1.4 }),
    splitter: w => ({ sx: 1 + sin(w * TAU * 2) * .12, sy: 1 - sin(w * TAU * 2) * .12 }),
    shard: w => { const up = abs(sin(w * TAU)), land = Math.max(0, 1 - up * 3); return { lift: up * 7, lean: .12, sx: 1 + land * .2 - up * .06, sy: 1 - land * .2 + up * .08 }; },
    support: (w, t) => ({ lean: sin(t * 2.4) * .09, lift: 2 + sin(t * 3.1) * 2 }),
    colossus: w => { const land = Math.max(0, 1 - abs(sin(w * TAU)) * 3); return { lean: sin(w * TAU) * .07, lift: abs(sin(w * TAU)) * 3.5, sx: 1 + land * .06, sy: 1 - land * .07 }; },
    brood: w => ({ lean: sin(w * TAU * 2) * .06, lift: abs(sin(w * TAU * 2)) * 2 }),
    shade: (w, t) => ({ lean: sin(t * 1.7) * .08, lift: 6 + sin(t * 2.2) * 4 }),
    devourer: (w, t) => { const beat = sin(t * 4); return { lift: 0, sx: 1 + beat * .05, sy: 1 - beat * .06 }; }
  };
  /* one attack: [seconds, lunge in board units, kind of blow] */
  const ATTACK = {
    grunt: [.7, 7, 'slash'], runner: [.45, 9, 'claw'], tank: [1.1, 6, 'slam'], swarm: [.35, 8, 'sting'], regen: [.9, 7, 'slam'], shield: [.8, 6, 'slash'],
    splitter: [.7, 8, 'bite'], shard: [.5, 9, 'bite'], support: [.9, 2, 'spell'], raven: [.6, 6, 'claw'], hound: [.45, 9, 'claw'], pavise: [.9, 6, 'slash'], colossus: [1.4, 9, 'slam'], brood: [.8, 10, 'claw'], shade: [1, 8, 'spell'], devourer: [1.2, 11, 'bite']
  };

  /* who is fighting whom, rebuilt every frame from the soldiers on the field */
  const squads = R.squads;
  R.squads = function (sim, run) {
    const list = squads.call(this, sim, run);
    const foes = this.foes = new Map();
    this.blows = [];
    this.simT = sim.active ? sim.time : this.time;
    for (const m of list) if (m.engaged && m.target && !foes.has(m.target)) foes.set(m.target, m);
    return list;
  };
  R.strikePhase = function (e) { return (this.simT / ATTACK[e.type][0] + e.id * .37) % 1; };

  Art.blowKind = t => ATTACK[t][2];

  function blow(c, kind, q, col) {
    /* q runs 0..1 from the moment of impact */
    c.globalAlpha = 1 - q; c.lineCap = 'round';
    const line = (pts, w, s) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.stroke(); };
    if (kind === 'slash') { c.strokeStyle = '#ffffff'; c.lineWidth = 3 * (1 - q); c.beginPath(); c.arc(-3, 0, 9, -1.4 + q * .8, .7 + q * .8); c.stroke(); }
    else if (kind === 'claw') for (const o of [-4, 0, 4]) line([[-5 + o, -7], [2 + o + q * 3, 6]], 2 * (1 - q), '#ffd0b0');
    else if (kind === 'slam') { /* dust driven out along the ground, no hard lines */
      const puff = (x, y, r, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(226,205,166,${a})`); g.addColorStop(.6, `rgba(206,182,140,${a * .45})`); g.addColorStop(1, 'rgba(206,182,140,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }, out = 1 - (1 - q) * (1 - q);
      c.save(); c.translate(0, 9); c.scale(1, .5); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + .3, r = 4 + out * (10 + i % 3 * 3); puff(Math.cos(a) * r, Math.sin(a) * r - q * (2 + i % 2 * 4), 4 + out * 5, .5); } c.restore(); }
    else if (kind === 'sting') { line([[-7 + q * 6, -2], [3 + q * 4, 1]], 2, '#e8ff8a'); line([[3, -3], [7, -6]], 1.2, '#e8ff8a'); line([[3, 3], [7, 6]], 1.2, '#e8ff8a'); }
    else if (kind === 'bite') for (const s of [-1, 1]) { const y = s * (8 - Math.min(1, q * 2.5) * 6); line([[-7, y], [-3.5, y - s * 4], [0, y], [3.5, y - s * 4], [7, y]], 1.8, '#fff6e0'); }
    else { c.strokeStyle = col; c.lineWidth = 2 * (1 - q); c.beginPath(); c.arc(0, 0, 3 + q * 11, 0, TAU); c.stroke(); c.fillStyle = col; for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + q * 4; c.beginPath(); c.arc(Math.cos(a) * (4 + q * 9), Math.sin(a) * (4 + q * 9), 1.8 * (1 - q), 0, TAU); c.fill(); } }
    c.globalAlpha = 1;
  }

  const drawUnit = R.drawUnit;
  R.drawUnit = function (e, px, py, T) {
    const c = this.c, k = this.scale / Art.TILE, t = this.simT === undefined ? T : this.simT, frozen = e.frozen > 0;
    const foe = !frozen && this.foes && this.foes.get(e);
    const flying = e.type === 'shade' || !!e.def.fly;
    let lean = 0, lift = 0, sx = 1, sy = 1, dx = 0, dy = 0, hit = -1, tx = 0, ty = 0;
    if (foe) {
      const [, reach, kind] = ATTACK[e.type], q = this.strikePhase(e);
      tx = this.sx(foe.x, foe.y); ty = this.sy(foe.x, foe.y);
      const len = Math.hypot(tx - px, ty - py) || 1, ux = (tx - px) / len, uy = (ty - py) / len;
      if (Math.abs(tx - px) > 1) e._face = tx < px ? -1 : 1;
      /* wind up, snap forward, settle back */
      const wind = q < .45 ? sin(q / .45 * Math.PI / 2) : q < .55 ? 1 - (q - .45) / .1 : 0;
      const go = q < .45 ? 0 : q < .55 ? (q - .45) / .1 : q < .9 ? 1 - (q - .55) / .35 : 0;
      const away = -.4 * wind * reach + go * reach;
      dx = ux * away * k; dy = uy * away * k * .6;
      lean = -.2 * wind + .28 * go; sy = 1 + wind * .08 - go * .05; sx = 1 - wind * .05 + go * .08;
      lift = flying ? 4 : kind === 'slam' ? wind * 5 : 0;
      if (Art.actCell && Art.actCell('x_', e.type, 1)) { lean = lift = 0; sx = sy = 1; dx = ux * go * reach * .45 * k; dy = 0; } /* the painted attack does the rest */
      if (q >= .55 && q < .85) hit = (q - .55) / .3;
    } else if (!frozen) {
      const real = Art.walkPace && Art.walkPace(e.type), w = (e.d * (real || STRIDE[e.type] || 1.8) + e.id * .37) % 1;
      /* the painted walk already carries the body; only the ghost still floats */
      const g = real ? (flying ? { lift: 6 + sin(t * 2.2 + e.id) * 4 } : {}) : GAIT[e.type](w, t + e.id * .7);
      lean = g.lean || 0; lift = g.lift || 0; sx = g.sx || 1; sy = g.sy || 1;
      /* a last leap at the gate */
      const near = e.d - (OMW.MAP.length - .9);
      if (near > 0) { const p = Math.min(1, near / .9); lift += sin(p * Math.PI) * 9; lean += p * .3; }
      /* heavy feet raise dust */
      if ((e.type === 'tank' || e.type === 'colossus') && e.holdT <= 0 && !OMW.MAP.big) {
        const land = (w * 2) % 1;
        if (land < .35) { const big = e.boss ? 1.8 : 1; c.fillStyle = `rgba(190,170,140,${.45 * (1 - land / .35)})`; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(px + s * (7 + land * 22) * k * big, py + 8 * k * big, (2 + land * 7) * k * big, (1.4 + land * 3) * k * big, 0, 0, TAU); c.fill(); } }
      }
    }
    /* the body's own weight: shoved by blows, leaning into its walk (art-body.js) */
    const went = e._bd === undefined ? 0 : e.d - e._bd, step = Math.max(.001, T - (e._bt || 0)); e._bd = e.d; e._bt = T; if (this.flinch && !frozen) this.flinch(e, T);
    const b = Art.body(e, frozen ? e._bz || T : T, e._face || 1, !foe && Art.upright(e.type) ? Math.max(-1, Math.min(1, went / step)) * (e._face || 1) * .8 : 0); if (frozen) b.at = T; e._bz = T;
    if (!flying && !e.def.fly && e.out > 1 && !foe) this.tread(e, e.d * (this.stride(e) || 1.8) * 2, e.x, e.y + .02, Art.unitScale(e.type) * (e.boss ? 2 : 1));
    dx += b.x * k; dy += b.y * k; sx *= 1 + b.s; sy *= 1 - b.s;
    /* stepping out of the rift */
    const born = Math.min(1, Math.max(0, (e.out - .6) / .45));
    if (born < 1) { sx *= .55 + born * .45; sy *= .55 + born * .45; }
    const face = e._face || 1, feet = py + 14 * Art.unitScale(e.type) * k;
    c.save();
    if (born < 1) c.globalAlpha *= .25 + born * .75;
    c.translate(px + dx, feet + dy - lift * k); c.rotate(lean * face + b.a); c.scale(sx, sy); c.translate(-px, -feet);
    drawUnit.call(this, e, px, py, T);
    c.restore();
    /* drawn with the other effects, above every soldier */
    if (hit >= 0 && this.blows && (ATTACK[e.type][2] === 'slam' || !(Art.actCell && Art.actCell('x_', e.type, 1)))) this.blows.push({ x: tx, y: ty - 5 * k, face, size: (e.boss ? 2 : 1.35) * k, kind: ATTACK[e.type][2], q: hit, col: e.def.color });
  };
  /* stride cycles per tile walked, so feet keep pace with the ground (slowed, hurried or pushed) */
  const STRIDE = { swarm: 2.4, grunt: 2, runner: 1.7, tank: 1.8, regen: 1.9, shield: 1.9, splitter: 1.6, shard: 1.8, colossus: 1.4, brood: 2.2 };
  R.stride = e => (Art.walkPace && Art.walkPace(e.type)) || STRIDE[e.type];

  /* the gate takes the blow */
  const consume = R.consume;
  R.consume = function (sim) {
    for (const f of sim.fxq) if (f.k === 'leak') this.addDecal({ kind: 'gatehit', x: OMW.MAP.cols - .65, y: f.y, life: .5 });
    consume.call(this, sim);
  };
  const impacts = R.drawImpacts;
  R.drawImpacts = function (X, Y) {
    const c = this.c, k = this.scale / Art.TILE;
    for (const b of this.blows || []) { c.save(); c.translate(b.x, b.y); c.scale(b.size * b.face, b.size); blow(c, b.kind, b.q, b.col); c.restore(); }
    for (const d of this.decals) {
      const q = d.t / d.life; if (d.kind !== 'gatehit' || q >= 1) continue;
      c.save(); c.translate(X(d.x, d.y), Y(d.x, d.y)); c.scale(k * 2, k * 2);
      blow(c, 'claw', q, '#ff4a5a'); blow(c, 'slam', q, '#ff4a5a');
      c.restore();
    }
    impacts.call(this, X, Y);
  };
})();
