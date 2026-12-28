'use strict';
/* === juice === bloom, ground light, debris, explosions, trails and screen reactions.
   Reads the fx queue and the sim; never writes to either. Positions are in tiles, z is height. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const HIT = {
    bolt: ['#fff1c0', '#ffffff'], flame: ['#ff8a1f', '#ffe27a'], plaguefire: ['#a8e82a', '#f0ffb0'], frost: ['#8fe4ff', '#ffffff'],
    venom: ['#8ee04a', '#d8ff9a'], midas: ['#ffd24a', '#fff6c0'], bone: ['#b8a8ff', '#efe8ff'], mortar: ['#ff9a3a', '#ffe9a0']
  };

  const on = r => r.opts.fx !== false;
  function state(r) {
    return r.juice || (r.juice = { parts: [], lights: [], rings: [], stains: [], towers: new Map(), primed: false, quality: 1, slow: 1 / 60, bloom: true, flash: 0, flashC: '#ffffff', danger: 0, since: 9, jdt: 1 / 60, fighting: false });
  }
  /* kinds: spark (additive streak), glow (additive dot), smoke, chunk, coin, shard */
  function emit(r, p) {
    const j = state(r);
    if (j.parts.length >= 420 * j.quality * (1 - .55 * (r.crowd || 0)) || (r.crowd > 0 && Math.random() < r.crowd * .45) || !r.seen(r.sx(p.x, p.y), r.sy(p.x, p.y), r.scale * 1.5)) return;
    j.parts.push(Object.assign({ z: 0, vx: 0, vy: 0, vz: 0, g: 0, t: 0, life: .5, s: .06, spin: rand(0, TAU) }, p));
  }
  function spray(r, n, x, y, z, kind, cols, speed, up, s, life, g, drag) {
    n = Math.ceil(n * state(r).quality);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), v = speed * rand(.3, 1);
      emit(r, { x, y, z, kind, c: cols[i % cols.length], vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7, vz: up * rand(.3, 1), s: s * rand(.6, 1.4), life: life * rand(.6, 1.3), g, drag: drag || 0 });
    }
  }
  const light = (r, x, y, rad, c, a, life) => { const j = state(r); if (j.lights.length < 40) j.lights.push({ x, y, r: rad, c, a, life, t: 0 }); };
  const ring = (r, x, y, rad, c, life, w) => { const j = state(r); if (j.rings.length < 30) j.rings.push({ x, y, r: rad, c, life, w, t: 0 }); };
  const stain = (r, x, y, rad, c, life) => { const j = state(r); if (j.stains.length >= 40) j.stains.shift(); j.stains.push({ x, y, r: rad, c, life, t: 0, seed: rand(0, 99) }); };
  function flash(r, c, a) { const j = state(r); if (j.since < .35) return; j.since = 0; j.flash = a; j.flashC = c; }

  function explode(r, x, y, rad, col, clean) {
    const snow = OMW.snowy() ? .45 : 1; /* white ground needs far less light */
    light(r, x, y, rad * 2.1, col, .62 * snow, .45);
    light(r, x, y, rad, '#ffe2b0', .4 * snow, .12);
    if (!Art.img('z_chip')) { ring(r, x, y, rad * 1.5, '#ffdcae', .34, .1); ring(r, x, y, rad * 1.1, col, .5, .07); }
    spray(r, snow < 1 ? 7 : 16, x, y, .15, 'glow', ['#ffe9a0', col, '#ff5a1f'], rad * 2.2, 1.4, .2, .36, 0, 4);
    spray(r, 20, x, y, .1, 'spark', ['#ffffff', '#ffd27a', col], rad * 4.5, 3.4, .06, .55, 9, 1.5);
    spray(r, 9, x, y, .1, 'chunk', ['#4a3628', '#6e5640', '#2c221c'], rad * 2.4, 4, .075, .9, 12);
    spray(r, 7, x, y, .2, 'smoke', ['#8a7f76', '#a89c90', '#6e655e'], rad * .7, .9, .26, 1.2, -.3, 2);
    if (!clean) stain(r, x, y, rad * .4, snow < 1 ? '#4c5468' : '#3a281a', 4);
    if (r.opts.shake) r.shake = Math.max(r.shake, Math.min(7, 2 + rad * 2.5));
  }

  const consume = R.consume;
  R.consume = function (sim) {
    if (on(this)) for (const f of sim.fxq) {
      if (f.k === 'impact' && f.kind === 'flaskbreak') { light(this, f.x, f.y, f.r * 1.4, '#a8f050', .35, .3); continue; }
      if (f.k === 'impact' && f.kind === 'icebomb') { light(this, f.x, f.y, f.r * 1.5, '#9fe6ff', .45, .3); spray(this, 9, f.x, f.y, .4, 'shard', ['#e8fbff', '#9fe0fa', '#5fb8e8'], 3, 3.2, .1, .7, 9); continue; }
      if (f.k === 'impact') {
        const c = HIT[f.kind] || HIT.bolt;
        if (f.kind === 'mortar') { explode(this, f.x, f.y, f.r || 1, f.gold ? '#ffd24a' : '#ff8a2a'); continue; }
        light(this, f.x, f.y, .7, c[0], .55, .18);
        spray(this, 3, f.x, f.y, .25, 'spark', c, 3.2, 2, .035, .28, 7, 2);
        if (f.kind === 'frost') spray(this, 4, f.x, f.y, .25, 'shard', c, 1.8, 2.4, .09, .55, 9);
        else if (f.kind === 'venom') { spray(this, 5, f.x, f.y, .25, 'shard', ['#2f8a34', '#7fcf4a', '#c9f58a'], 2, 2.2, .085, .5, 9); spray(this, 2, f.x, f.y, .25, 'drop', ['#4f9a2a', '#a8e85a'], 1.4, 2, .04, .5, 10); }
        else if (f.kind === 'flame' || f.kind === 'plaguefire') spray(this, 3, f.x, f.y, .2, 'glow', c, .5, 1.6, .12, .5, -1);
      } else if (f.k === 'boom' && !f.soft) explode(this, f.x, f.y, Math.min(2, Math.max(.6, f.r)), f.c);
      else if (f.k === 'die') {
        const big = f.boss ? 3 : 1;
        spray(this, 9 * big, f.x, f.y, .25, 'chunk', [f.c, OMW.shade(f.c, -.35), OMW.shade(f.c, .35)], 2.2 * Math.sqrt(big), 3.4, .085, .8, 11);
        spray(this, 8 * big, f.x, f.y, .25, 'spark', ['#ffffff', f.c], 3.6, 2.6, .05, .35, 6, 2);
        emit(this, { x: f.x, y: f.y, z: .3, kind: 'glow', c: '#dcd0ff', vz: 1.1, s: .17 * big, life: .8 });
        light(this, f.x, f.y, .9 * big, f.c, .6, .25);
        if (!f.boss) stain(this, f.x, f.y, .22 * big, OMW.shade(f.c, -.55), 5);
        if (f.boss) {
          for (let i = 0; i < 5; i++) explode(this, f.x + rand(-.6, .6), f.y + rand(-.4, .4), rand(.7, 1.4), i % 2 ? f.c : '#ffd27a', true);
          ring(this, f.x, f.y, 4, '#ffe9a0', .8, .035); flash(this, '#fff4d0', .4);
          spray(this, 40, f.x, f.y, .4, 'coin', ['#ffd24a'], 3.5, 6, .11, 1.3, 13);
        }
      } else if (f.k === 'coin') { spray(this, 4, f.x, f.y, .3, 'coin', ['#ffd24a'], 1.1, 4, .085, .75, 13); light(this, f.x, f.y, .6, '#ffd24a', .5, .3); }
      else if (f.k === 'freeze') { spray(this, 9, f.x, f.y, .3, 'shard', ['#e8fbff', '#8fe4ff'], 2.4, 3, .11, .7, 9); ring(this, f.x, f.y, .8, '#cdf4ff', .35, .08); light(this, f.x, f.y, 1.3, '#7fd8ff', .7, .35); }
      else if (f.k === 'storm') { light(this, f.x, f.y, 1.1, '#bcd0ff', .3, .3); spray(this, 14, f.x, f.y, .1, 'spark', ['#ffffff', '#9fe6ff'], 4.5, 3, .06, .4, 8, 2); /* no flash of the whole screen: the user's wish for lightning */ }
      else if (f.k === 'bolt') { light(this, f.x2, f.y2, .55, f.c, .18, .2); spray(this, 3, f.x2, f.y2, .25, 'spark', [f.c, '#ffffff'], 2.6, 1.6, .04, .2, 4, 2); }
      else if (f.k === 'hex') { ring(this, f.x, f.y, f.r * 1.2, f.c, .5, .12); light(this, f.x, f.y, f.r * 1.6, f.c, .7, .4); }
      else if (f.k === 'clash') spray(this, 5, f.x, f.y, .3, 'spark', ['#ffffff', '#ffd27a'], 2.6, 2.4, .045, .25, 8, 2);
      else if (f.k === 'num' && f.crit) { emit(this, { x: f.x, y: f.y, z: .35, kind: 'flare', c: '#ffd27a', s: .42, life: .24 }); light(this, f.x, f.y, .7, '#ffe36b', .4, .18); }
      else if (f.k === 'boss') { state(this).danger = 1; }
      else if (f.k === 'leak') {
        const x = OMW.MAP.end(f.lane)[0] - .1;
        state(this).danger = 1; explode(this, x, f.y, .9, '#ff3a4a'); flash(this, '#ff2a3a', .22);
      }
    }
    consume.call(this, sim);
  };

  /* muzzle flashes, and a pillar of light when a tower is built or upgraded */
  const drawTowerAt = R.drawTowerAt;
  R.drawTowerAt = function (t, type, ang, anim, T, lv) {
    const j = state(this), grown = t.id !== undefined && j.towers.get(t.id), fresh = grown && grown.up < Art.GROW_TIME;
    if (grown && grown.lv >= 0 && (grown.lv !== lv || grown.type !== type || grown.emp !== t.emp)) drawTowerAt.call(this, Object.assign({}, t, { a: grown.a, b: grown.b, emp: grown.emp }), grown.type, ang, anim, T, grown.lv); /* the old one, once more: the new one grows from the next picture on */
    else if (fresh) { /* it settles onto its stones: a little squat, then up */
      grown.up += j.jdt; const c = this.c, x = this.sx(t.x, t.y), y = this.sy(t.x, t.y) + 14 * this.scale / Art.TILE, q = Math.min(1, grown.up / .42), z = Math.sin(q * Math.PI * 2) * (1 - q) * .07;
      c.save(); c.translate(x, y); c.scale(1 + z, 1 - z); c.translate(-x, -y); this.risen(t, type, grown, () => drawTowerAt.call(this, t, type, ang, anim, T, lv), o => drawTowerAt.call(this, Object.assign({}, t, o), o.type, ang, anim, T, o.lv)); if (on(this)) this.sheen(t, grown, OMW.TOWERS[type].color, () => drawTowerAt.call(this, t, type, ang, 0, T, lv)); c.restore();
    } else drawTowerAt.call(this, t, type, ang, anim, T, lv);
    if (!on(this) || t.id === undefined) return;
    const col = OMW.TOWERS[type].color, z = -Art.muzzle(type) / Art.TILE;
    let m = j.towers.get(t.id);
    if (!m) { m = { anim: 0, lv: -1, type, x: t.x, y: t.y, a: t.a, b: t.b, emp: t.emp }; j.towers.set(t.id, m); if (j.primed) m.lv = -2; else m.lv = lv; }
    if (m.lv !== lv || m.type !== type || m.emp !== t.emp) {
      const snow = OMW.snowy(); m.up = 0; m.old = m.lv < 0 ? null : { type: m.type, a: m.a, b: m.b, emp: m.emp, lv: m.lv }; if (type === 'barracks' || type === 'royalguard') for (const o of this.troops || []) if (o.t === t) for (let i = 0; i < 6; i++) emit(this, { x: o.x + rand(-.2, .2), y: o.y + .05, z: rand(0, .5), kind: 'glow', c: i % 2 ? '#ffd890' : '#fff4d8', vz: rand(.3, .8), s: rand(.016, .03), life: rand(.7, 1.3) }); light(this, t.x, t.y + .1, 1.5, col, snow ? .25 : .45, .8);
      /* dust, or snow, is pushed out along the ground; motes of its own colour drift up after it */
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + rand(-.2, .2), v = rand(.7, 1.3); emit(this, { x: t.x + Math.cos(a) * .42, y: t.y + .27 + Math.sin(a) * .15, z: 0, kind: 'smoke', c: snow ? '#f2f6ff' : ['#d9c6a2', '#c8b48e'][i % 2], vx: Math.cos(a) * v, vy: Math.abs(Math.sin(a)) * v * .3, s: rand(.06, .1), life: rand(.45, .8), drag: 3.6 }); }
      for (let i = 0; i < 8; i++) { const a = rand(0, TAU); emit(this, { x: t.x + Math.cos(a) * rand(.3, .5), y: t.y + .1 + Math.sin(a) * .2, z: rand(0, .4), kind: 'glow', c: i % 3 ? col : '#ffd890', vz: rand(.4, 1), s: rand(.018, .034), life: rand(.8, 1.4) }); }
      m.lv = lv; m.type = type; m.a = t.a; m.b = t.b; m.emp = t.emp;
    } else if (anim > m.anim + 1e-4 && type !== 'barracks' && type !== 'royalguard') {
      if (type === 'venom') spray(this, 5, t.x, t.y, z, 'drop', ['#6cc22a', '#a8e85a'], .9, 2, .035, .4, 9);
      else if (OMW.TOWERS[type].kind === 'mortar' && Art.tubes(type)) light(this, t.x, t.y, 1, { frostmortar: '#8fdcff', plaguemortar: '#a8f050' }[type] || '#ff9a4a', .3, .16); /* flame and smoke come from each tube in turn: R.lob */
      else if (type === 'mortar' || type === 'goldcannon') { light(this, t.x, t.y, 1, '#ff9a4a', .5, .16); emit(this, { x: t.x, y: t.y, z, kind: 'puff', c: '#ff9a4a', s: .15, life: .13 }); /* pale powder smoke that climbs and thins out */ const ux = Math.cos(ang), uy = Math.sin(ang), mx = t.x + ux * .3, my = t.y + uy * .12, mz = z + .16 - uy * .2;
        for (let i = 0; i < 7; i++) emit(this, { x: mx, y: my, z: mz, kind: 'smoke', c: ['#e4ded4', '#c4bdb2', '#d8d2c8'][i % 3], vx: ux * rand(.2, 2.2) + rand(-.25, .25), vy: uy * rand(.1, 1) , vz: rand(.35, 1) - uy * rand(0, 1), s: rand(.1, .19), life: rand(.7, 1.4), g: -.35, drag: 2.6 });
        spray(this, 5, mx, my, mz, 'spark', ['#ffb45a', '#fff0c0'], 1.8, 1.4, .03, .3, 4, 2); }
      else if (type !== 'frost' && type !== 'gale' && OMW.TOWERS[type].kind !== 'bolt' && OMW.TOWERS[type].kind !== 'pulse') { light(this, t.x, t.y, 1, col, .45, .16);
      emit(this, { x: t.x, y: t.y, z, kind: 'puff', c: col, s: type === 'bone' || type === 'plaguecrypt' ? .13 : .19, life: .15 });
      spray(this, 3, t.x, t.y, z, 'spark', [col, '#ffffff'], 1.6, 1.2, .035, .25, 3, 2); }
    }
    m.anim = anim;
  };

  /* on the ground, under everything: stains, then light spilling across the floor */
  const decals = R.drawDecals;
  R.drawDecals = function (X, Y, dt) {
    decals.call(this, X, Y, dt);
    if (!on(this)) return;
    const j = state(this), c = this.c, s = this.scale;
    for (const d of j.stains) {
      d.t += j.jdt; const fade = Math.min(1, (1 - d.t / d.life) * 2); if (fade <= 0) continue;
      Art.stain(c, X(d.x, d.y), Y(d.x, d.y), d.r * s, d.c, fade * .6);
    }
    j.stains = j.stains.filter(d => d.t < d.life);
    c.globalCompositeOperation = 'lighter';
    for (const l of j.lights) {
      l.t += j.jdt; const k = 1 - l.t / l.life; if (k <= 0) continue;
      c.save(); c.translate(X(l.x, l.y), Y(l.x, l.y)); c.scale(1, .72); this.blob(l.c, 0, 0, l.r * s, l.a * k * .75 * (j.calm || 1)); c.restore();
    }
    c.globalCompositeOperation = 'source-over';
  };

  /* a quarter-size buffer: whatever is drawn into it spreads into a soft halo */
  function bloomBuffer(r) {
    const w = Math.max(1, Math.round(r.W / 4)), h = Math.max(1, Math.round(r.H / 4));
    let b = r.bloomCv;
    if (!b) b = r.bloomCv = document.createElement('canvas');
    if (b.width !== w || b.height !== h) { b.width = w; b.height = h; }
    const g = b.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    return g;
  }

  const shots = R.drawShots;
  R.drawShots = function (sim, X, Y, T) {
    shots.call(this, sim, X, Y, T);
    if (!on(this)) return;
    const j = state(this), c = this.c, s = this.scale, dt = j.jdt, g = bloomBuffer(this);
    /* the busier the fight, the gentler each light, so monsters never vanish in the glare */
    let busy = j.parts.length / 90 + j.lights.length / 8; for (const b of sim.beams) busy += b.nodes.length / 5;
    const calm = 1 / (1 + Math.max(0, busy - 1) * .55); j.calm = calm;
    let hx0 = 1e9, hy0 = 1e9, hx1 = -1e9, hy1 = -1e9; const spot = (x, y, r) => { hx0 = Math.min(hx0, x - r); hy0 = Math.min(hy0, y - r); hx1 = Math.max(hx1, x + r); hy1 = Math.max(hy1, y + r); }; /* where anything glows at all */
    const halo = (x, y, r, col, a) => { if (!j.bloom || x + r < 0 || y + r < 0 || x - r > this.W || y - r > this.H) return; spot(x, y, r); g.globalAlpha = a * calm; g.drawImage(this.glow(col), (x - r) / 4, (y - r) / 4, r / 2, r / 2); };

    for (const b of sim.beams) for (const n of b.nodes) if (!n.e.dead) {
      halo(X(n.e.x, n.e.y), Y(n.e.x, n.e.y), s * .55, b.c, .3);
      if (Math.random() < .12 * j.quality) spray(this, 1, n.e.x, n.e.y, .25, 'spark', [b.c, '#ffffff'], 2.2, 2, .04, .25, 7, 2);
    }
    /* enemies on fire shed embers; infected ones drip */
    for (const e of sim.enemies) if (!e.dead && e.out >= .6) {
      if (this.lively && !this.calm && sim.active) this.lively(e, emit, j.quality * (sim.enemies.length > 24 ? .4 : 1));
      if (e.burnN > 0 && Math.random() < .06 * j.quality) emit(this, { x: e.x + rand(-.15, .15), y: e.y, z: rand(.1, .5), kind: 'glow', c: '#ff8a1f', vz: rand(.6, 1.3), s: .06, life: .6 });
      else if (e.poisonN > 0 && Math.random() < .03 * j.quality) emit(this, { x: e.x + rand(-.15, .15), y: e.y, z: .35, kind: 'drop', c: '#8ee04a', g: 6, s: .032, life: .4 });
    }

    /* shockwaves */
    for (const w of j.rings) {
      w.t += dt; const k = w.t / w.life; if (k >= 1) continue;
      const x = X(w.x, w.y), y = Y(w.x, w.y), rr = w.r * s * (.15 + .85 * Math.sqrt(k));
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = (1 - k) * .5 * (.35 + calm * .65); c.strokeStyle = w.c; c.lineWidth = Math.max(1, w.w * s * (1 - k) * 1.3);
      c.beginPath(); c.ellipse(x, y, rr, rr * .72, 0, 0, TAU); c.stroke();
      spot(x, y, rr + 6 + w.w * s); g.globalAlpha = (1 - k) * .35 * calm; g.strokeStyle = w.c; g.lineWidth = Math.max(1, w.w * s * (1 - k)); g.beginPath(); g.ellipse(x / 4, y / 4, rr / 4, rr * .18, 0, 0, TAU); g.stroke();
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    j.rings = j.rings.filter(w => w.t < w.life);
    for (const l of j.lights) { const k = 1 - l.t / l.life; if (k > 0) halo(X(l.x, l.y), Y(l.x, l.y) - s * .2, l.r * s * .5, l.c, l.a * k * .6); }

    /* solid bits first, then everything made of light in one go: changing between the two again and again is slow */
    const LIT = { glow: 1, spark: 1, flare: 1, puff: 1 }; for (const lit of [false, true]) { c.globalCompositeOperation = lit ? 'lighter' : 'source-over'; for (const p of j.parts) {
      if (!!LIT[p.kind] !== lit) continue; p.t += dt; if (p.t >= p.life) continue;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt;
      if (p.drag) { const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; }
      if (p.z < 0 && p.g > 0) { p.z = 0; p.vz = -p.vz * .38; p.vx *= .6; p.vy *= .6; }
      const k = p.t / p.life, fade = 1 - k, x = X(p.x, p.y), y = Y(p.x, p.y) - p.z * s, size = p.s * s;
      if (p.kind === 'glow') { this.blob(p.c, x, y, size * 2 * (.5 + fade * .5), fade * .9 * (.4 + calm * .6)); halo(x, y, size * 3, p.c, fade * .5); }
      else if (p.kind === 'spark') {
        /* a streak along the direction it is travelling on screen */
        const nx = p.x + p.vx * .045, ny = p.y + p.vy * .045, tx = X(nx, ny), ty = Y(nx, ny) - (p.z + p.vz * .045) * s;
        c.globalAlpha = fade * (.45 + calm * .55); c.strokeStyle = p.c; c.lineWidth = Math.max(.7, size * fade * .55); c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - (tx - x), y - (ty - y)); c.stroke();
        halo(x, y, size * 3, p.c, fade * .7);
      } else if (p.kind === 'smoke') { Art.smoke(c, x, y, size * (.55 + k * 1.2), p.c, Math.min(1, k * 8) * fade * .72 * (1 - .5 * (this.sky ? this.sky.lamp : 0)), p.spin); }
      else if (p.kind === 'drop') { c.globalAlpha = Math.min(1, fade * 2.5); c.fillStyle = p.c; c.beginPath(); c.arc(x, y, size, 0, TAU); c.fill(); c.fillStyle = '#ffffffb0'; c.beginPath(); c.arc(x - size * .3, y - size * .3, size * .32, 0, TAU); c.fill(); }
      else if (p.kind === 'chunk' || p.kind === 'shard') {
        const a = p.spin + p.t * 11, shard = p.kind === 'shard';
        c.globalAlpha = Math.min(1, fade * 2.5); Art.chip(c, x, y, size * (shard ? 1.25 : 1), p.c, a, shard);
      } else if (p.kind === 'coin') { c.globalAlpha = Math.min(1, fade * 3); Art.coin(c, x, y, size, p.spin + p.t * 14); halo(x, y, size * 2.2, '#ffd24a', fade * .3);
      } else if (p.kind === 'flare') {
        Art.glint(c, x, y, size * (.7 + k * .5), p.c, fade, p.spin * .1); halo(x, y, size * 1.2, p.c, fade * .5);
      } else if (p.kind === 'puff') { /* light at a muzzle: no star, only a breath of it */
        this.blob(p.c, x, y, size * (1 + k * .8), fade * .7 * calm); this.blob('#ffffff', x, y, size * .4, fade * .5); halo(x, y, size * 1.6, p.c, fade * .5);
      }
      c.globalAlpha = 1;
    } }
    c.globalCompositeOperation = 'source-over';
    j.parts = j.parts.filter(p => p.t < p.life);

    g.globalAlpha = 1;
    /* only the part of the screen that glows is laid on, usually a small one */
    const bw = this.bloomCv.width, bh = this.bloomCv.height, x0 = Math.max(0, Math.floor(hx0 / 4) - 1), y0 = Math.max(0, Math.floor(hy0 / 4) - 1), x1 = Math.min(bw, Math.ceil(hx1 / 4) + 1), y1 = Math.min(bh, Math.ceil(hy1 / 4) + 1); if (!j.bloom || x1 <= x0 || y1 <= y0) return;
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = OMW.snowy() ? .16 + .34 * (this.sky ? this.sky.lamp : 0) : .52; /* snow in daylight is bright enough */ c.imageSmoothingEnabled = true;
    { const kx = this.W / bw, ky = this.H / bh; c.drawImage(this.bloomCv, x0, y0, x1 - x0, y1 - y0, x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  };

  const draw = R.draw;
  R.draw = function (view, dt, simDt) {
    const j = state(this), { sim, run } = view;
    j.jdt = Math.min(.05, Math.max(simDt, dt * .4));
    /* thin the effects out on a struggling device */
    j.slow += (dt - j.slow) * .05;
    if (j.slow > 1 / 50) j.quality = Math.max(.35, j.quality - dt * .5);
    else if (j.slow < 1 / 57) j.quality = Math.min(1, j.quality + dt * .1);
    /* the full-screen glow is the costly pass: drop it on slow devices, restore it once frames recover */
    if (j.slow > 1 / 42) j.bloom = false; else if (j.slow < 1 / 55) j.bloom = true;
    /* a wave just cleared: the towers cheer */
    if (j.fighting && !sim.active && run.hp > 0 && on(this)) for (const t of run.towers) {
      spray(this, 9, t.x, t.y, .7, 'glow', ['#ffd86b', '#fff0c8', OMW.TOWERS[t.type].color], .7, 1.1, .05, 1.1, .3, 1);
      light(this, t.x, t.y, 1.2, '#ffd86b', .5, .6);
    }
    j.fighting = sim.active;
    draw.call(this, view, dt, simDt);
    j.primed = true;
    j.since += dt;
    if (!on(this)) return;
    const c = this.c, W = this.W, H = this.H;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (j.flash > .005) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = j.flash; c.fillStyle = j.flashC; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; j.flash *= Math.pow(.002, dt); }
    /* red at the edges when the gate is hit, a boss arrives, or health is nearly gone */
    const low = run.hp / run.maxHp < .25 && sim.active ? .35 + Math.sin(this.time * 4) * .12 : 0, a = Math.max(j.danger * .7, low);
    if (a > .01) {
      const gr = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .68);
      gr.addColorStop(0, '#ff102000'); gr.addColorStop(1, '#ff1020');
      c.globalAlpha = a; c.fillStyle = gr; c.fillRect(0, 0, W, H);
    }
    c.globalAlpha = 1;
    j.danger *= Math.pow(.12, dt);
  };

  const clearFx = R.clearFx;
  R.clearFx = function () { clearFx.call(this); const q = this.juice ? this.juice.quality : 1; this.juice = null; state(this).quality = q; };
})();
