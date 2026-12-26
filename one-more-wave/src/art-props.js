'use strict';
/* === props and effects === soldiers, camps, trees and painted bursts cut by tools/slice_props.py.
   Loaded last of the art: it dresses up what the earlier layers already do, and steps aside for any missing image. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { Pen } = OMW;
  const img = n => Art.img(n), rand = (a, b) => a + Math.random() * (b - a);
  const place = (g, im, h, x, y) => { const w = h * im.naturalWidth / im.naturalHeight; g.imageSmoothingQuality = 'high'; g.drawImage(im, (x || 0) - w / 2, (y || 0) - h, w, h); };

  /* ---------- the wilds ---------- [chance, picture, height]; each theme dyes them to its own light */
  const WILD = {
    citadel: [[.2, 's_oak', 34], [.16, 's_shrub', 29], [.16, 's_pine', 36], [.17, 's_pines', 46], [.1, 's_bush', 25], [.08, 's_rocks', 19], [.09, 's_boulder', 27], [.04, 's_hill', 44]],
    frost: [[.28, 's_pine', 37], [.26, 's_pines', 47], [.16, 's_rocks', 20], [.08, 's_boulder', 27], [.16, 's_crag', 34], [.06, 's_ruin', 44]],
    mire: [[.13, 's_pine', 37], [.17, 's_pines', 46], [.2, 's_oak', 33], [.2, 's_shrub', 28], [.12, 's_hill', 42], [.1, 's_rocks', 19], [.08, 's_ruin', 44]],
    ember: [[.44, 's_crag', 34], [.42, 's_rocks', 21], [.07, 's_ruin', 46], [.07, 's_fence', 22]]
  };
  const DYE = { citadel: ['#4f9a34', .5, '#0c2a10', .06], frost: ['#8fb4dc', .62, '#eaf4ff', .2], mire: ['#2a9a86', .5, '#000000', 0], ember: ['#a8482a', .5, '#1a0804', .24] };
  /* lands with their own painted props: [chance, number on the sheet, height]; `low` is for places in front of towers */
  const OWN = {
    m_meadow_: { tall: [[.2, 1, 58], [.2, 2, 50], [.13, 3, 58], [.17, 4, 60], [.1, 5, 52], [.06, 6, 26], [.05, 7, 26], [.05, 9, 28], [.04, 10, 22]], low: [[.22, 6, 23], [.24, 7, 23], [.2, 8, 20], [.12, 9, 24], [.12, 10, 19], [.05, 11, 22], [.05, 12, 18]] },
  };
  Art.LANDMARKS = {
    m_meadow_: [[['m_meadow_15', 62, 0, 4], ['m_meadow_16', 24, 36, 12], ['m_meadow_7', 18, -30, 10]], [['m_meadow_14', 48, 0, 6], ['m_meadow_8', 18, 30, 10], ['m_meadow_6', 20, -30, 10]], [['m_meadow_13', 56, 0, 2], ['m_meadow_10', 17, 34, 8]], [['m_meadow_12', 25, 8, 8], ['m_meadow_11', 27, -26, 6]], [['s_tent', 50, 0, 4], ['s_crates', 21, 34, 12], ['s_banner', 42, -36, 10]]],
  };
  const cut = {};
  function dyed(name, kind) {
    const key = name + kind, im = img(name); if (!im || cut[key] || name.startsWith('m_')) return cut[key] || im;
    const v = document.createElement('canvas'), W = v.width = v.naturalWidth = im.naturalWidth, H = v.height = v.naturalHeight = im.naturalHeight, g = v.getContext('2d'); g.drawImage(im, 0, 0);
    /* the sheet's trees were painted for a dark page */
    if (/oak|pine|shrub|bush/.test(name)) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = kind === 'mire' ? .15 : .3; g.drawImage(im, 0, 0); }
    if (DYE[kind]) { const plant = /oak|pine|shrub|bush/.test(name), [c1, a1, c2, a2] = kind === 'citadel' && !plant ? ['#000', 0, '#000', 0] : DYE[kind], made = /tent|crate|target|banner|fence|hut|spikes/.test(name); g.globalCompositeOperation = 'color'; g.globalAlpha = a1 * (made ? .4 : 1); g.fillStyle = c1; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a2; g.fillStyle = c2; g.fillRect(0, 0, W, H); }
    if (kind === 'frost') { /* snow settles on whatever faces up */
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1; const s = g.createLinearGradient(0, 0, 0, H * .75); s.addColorStop(0, '#b8d0e8a0'); s.addColorStop(1, '#b8d0e800'); g.fillStyle = s; g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.drawImage(im, 0, 0);
    return (cut[key] = v);
  }
  Art.prop = function (g, name, kind, h, x, y, shade) {
    const im = dyed(name, kind); if (!im) return;
    const w = h * im.naturalWidth / im.naturalHeight;
    if (shade !== false) Pen(g).ell((x || 0) + 2, (y || 0) - 1, w * .5, w * .15, '#0007');
    place(g, im, h, x, y);
  };
  const drawnWild = Art.scenery;
  Art.scenery = function (p, kind, rng, g, low) {
    if (!img('s_oak') || !g) return drawnWild(p, kind, rng);
    const land = Art.land && Art.land(kind), kit = land && OWN[land];
    if (kit) { let q = rng.next(); for (const [w, n, h] of kit[low ? 'low' : 'tall']) if ((q -= w) <= 0) { if (rng.chance(.5)) g.scale(-1, 1); return Art.prop(g, land + n, kind, h * (.88 + rng.next() * .2), 0, 6); } return; }
    let q = rng.next(); for (const [w, name, h] of WILD[kind]) if ((q -= w) <= 0) { if (rng.chance(.5)) g.scale(-1, 1); return Art.prop(g, name, kind, h * (.9 + rng.next() * .2), 0, 6); }
  };
  /* small encampments, drawn where the margin has room: [picture, height, x, y] back to front */
  Art.CAMPS = [
    [['s_tent', 50, 0, 4], ['s_crates', 21, 34, 12], ['s_banner', 42, -36, 10]],
    [['s_hut', 50, 0, 6], ['s_spikes', 25, 38, 14], ['s_crate', 15, -30, 12]],
    [['s_spikes', 30, 0, 4], ['s_target', 27, -30, 8]],
    [['s_ruin', 46, 0, 0], ['s_rocks', 17, 26, 8], ['s_shrub', 20, -24, 8]],
    [['s_target', 29, -14, 0], ['s_crate', 18, 14, 6], ['s_fence', 24, 34, 2]],
    [['s_rune', 42, 0, 4], ['s_rocks', 15, -28, 8]]
  ];

  /* campfires in place of the braziers: the ring of stones stays put, the flame dances */
  const oldBrazier = Art.brazier;
  Art.brazier = function (c, x, y, flicker, phase) {
    const im = img('s_fire'); if (!im || phase === undefined) return oldBrazier(c, x, y, flicker);
    const th = OMW.themeOf(OMW.MAP.id), kind = Object.keys(OMW.THEMES).find(n => OMW.THEMES[n] === th), W = 40, H = W * im.naturalHeight / im.naturalWidth, iw = im.naturalWidth, ih = im.naturalHeight, line = .62, n = 22;
    const v = document.createElement('canvas'), z = c.getTransform().a; v.width = Math.ceil((W + 12) * z); v.height = Math.ceil((H + 4) * z);
    const g = v.getContext('2d'); g.scale(z, z); g.translate(6, 2); g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, ih * line, iw, ih * (1 - line), 0, H * line, W, H * (1 - line));
    for (let i = 0; i < n; i++) { const q = line * i / n, far = 1 - i / n, dx = Math.sin(phase * TAU + i * .5) * 3 * far; g.drawImage(im, 0, ih * q, iw, ih * line / n + 1, dx, H * q, W, H * line / n + .3); }
    if (kind === 'frost' || kind === 'mire') { g.globalCompositeOperation = 'source-atop'; g.globalCompositeOperation = 'hue'; g.fillStyle = kind === 'frost' ? '#3aa8ff' : '#6ae03a'; g.fillRect(-6, -2, W + 12, H + 4); g.globalCompositeOperation = 'destination-in'; const m = document.createElement('canvas'); m.width = v.width; m.height = v.height; const q = m.getContext('2d'); q.scale(z, z); q.fillStyle = '#000'; q.translate(6, 2); q.drawImage(im, 0, ih * line, iw, ih * (1 - line), 0, H * line, W, H * (1 - line)); for (let i = 0; i < n; i++) q.drawImage(im, 0, ih * line * i / n, iw, ih * line / n + 1, Math.sin(phase * TAU + i * .5) * 3 * (1 - i / n), H * line * i / n, W, H * line / n + .3); g.drawImage(m, -6, -2, W + 12, H + 4); }
    c.save(); c.translate(x, y); const p = Pen(c); p.glow(0, 0, 56, th.fire, .36 + flicker * .05); p.ell(0, 15, W * .5, 5, '#0008'); c.drawImage(v, -W / 2 - 6, 18 - H - 2, W + 12, H + 4); c.restore();
  };

  /* the royal guard: a full march; in a fight he gathers, then drives forward behind the blade */
  /* a_ holds six pictures of one step and three of breathing, x_ fifteen of a blow: gather fast, strike on the eighth, come back calmly */
  const BLOW = .62, blow = b => b < .14 ? 2 + Math.floor(b / .14 * 5) : b < .26 ? 7 + Math.floor((b - .14) / .12 * 2) : Math.min(14, 9 + Math.floor((b - .26) / .36 * 6));
  /* standing he is one picture that breathes: the feet and the shield's foot stay put, chest and head rise and sink once in four seconds. (Changing between three pictures looked like trembling.) */
  const HIP = .46;
  function guard(m, X, Y, time) {
    { const o = m.src || m; const look = Art.facing ? Art.facing(o, m.face, time) : m.face; if (look !== m.face) m = Object.assign({}, m, { src: o, face: look }); }
    const c = this.c, k = this.scale / Art.TILE, who = m.gold && img('a_knight') ? 'knight' : 'guard', H = m.gold ? 42 : 39, base = img('a_' + who), hit = img('x_' + who), a = m.src || m, px = X(m.x, m.y), py = Y(m.x, m.y) + 9 * k;
    /* the list holds copies, so the clock of the blow lives on the soldier itself */
    const dt = a._at === undefined ? 0 : Math.max(0, Math.min(.05, time - a._at)); a._at = time;
    if (m.swing > 0 && !(a._was > 0)) a._blow = 0; a._was = m.swing;
    /* no two men are quite alike in pace and size; time all but stops for the instant the blade meets something */
    if (a._id === undefined) a._id = Math.random(); const pace = .92 + a._id * .2, before = a._blow;
    if (a._blow !== undefined) { a._blow += dt * pace * (a._blow > .165 && a._blow < .19 ? .4 : 1); if (before < .165 && a._blow >= .165 && m.engaged && m.target && this.clash) this.clash(m.target, m.target.type, m.x, m.y, m.gold ? 1.25 : 1); if (a._blow > BLOW) a._blow = undefined; }
    /* the stride follows the ground covered, and a short memory of walking hides single still frames */
    const went = a._gx === undefined ? 0 : Math.hypot(m.x - a._gx, m.y - a._gy); a._gx = m.x; a._gy = m.y; a._stride = ((a._stride || 0) + Math.min(.4, went) * 1.25) % 1; const gx = went > .0004 ? (m.x - a._ox0) / Math.max(dt, .008) : 0; a._ox0 = m.x; a._go = m.moving && went > 0 ? .12 : Math.max(0, (a._go || 0) - dt);
    const b = a._blow, on = b !== undefined && hit, walks = !m.engaged && a._go > 0, im = on || m.engaged && hit ? hit : base, f = on ? blow(b) : im === hit ? 0 : walks ? Math.floor(a._stride * 12) % 6 : 6, cells = im === hit ? 15 : 9;
    const s = H / base.naturalHeight, iw = im.naturalWidth / cells, W = iw * s, h0 = im.naturalHeight * s, w = W + 6, h = h0 + 6, foot = H * base.naturalWidth / 9 / base.naturalHeight, tag = 'gd' + !!m.gold + (im === hit);
    const paintAt = f => this.ownPose(a, tag, tag, tag + f, w, h, w / 2, h0 + 3, g => {
      const draw = () => g.drawImage(im, iw * f, 0, iw, im.naturalHeight, -W / 2, -h0, W, h0); g.imageSmoothingQuality = 'high'; draw(); Art.finish(g, draw, w, H);
      if (m.gold && who === 'guard') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,190,50,.34)'; g.fillRect(-w, -h, w * 2, h * 2); }
    });
    const pic = paintAt(f), rest = im === base && !walks, lung = rest ? .5 - .5 * Math.cos(time * 1.55 * pace + a._id * 40) : 0;
    /* on guard he shifts his weight; in a blow he gathers, steps in behind the blade and draws back */
    const body = Art.body(a, time, m.face, walks ? Math.max(-1, Math.min(1, gx)) : 0), sway = im === hit && !on ? time * 2.1 + a._id * 20 : 0, size = .97 + a._id * .07, side = Art.side(body);
    const go = b === undefined ? 0 : b < .13 ? -2.4 * Math.sin(b / .13 * Math.PI / 2) : b < .18 ? -2.4 + 8.2 * (b - .13) / .05 : b < .24 ? 5.8 : Math.max(0, 5.8 * (1 - (b - .24) / .3)), lean = b === undefined ? (sway ? Math.sin(sway) * .022 : 0) : go * .016;
    if (walks) this.tread(a, (a._tread = (a._tread || 0) + Math.min(.4, went) * 2.5), m.x, m.y + .02, .8);
    const breathe = (sway ? 1 + Math.sin(sway * 1.25) * .016 : 1) - body.s, ox = m.face * go + body.x + (sway ? Math.cos(sway * .5) * .5 : 0), draw = g0 => {
      if (!rest) { c.drawImage(g0, -w / 2 * k, -(h0 + 3) * k, w * k, h * k); return; }
      /* the picture in narrow bands: each one lies a little higher and is a little wider than the one below it, up to the shoulders */
      const n = 14, up = 1.15 * lung, hip = HIP * h0, at = v => { const q = Math.max(0, Math.min(1, (v - hip) / (h0 * .8 - hip))); return q * q * (3 - 2 * q); };
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, v0 = h0 + 3 - h * t0, v1 = h0 + 3 - h * t1, y0 = -(v0 + up * at(v0)), y1 = -(v1 + up * at(v1)), chest = Math.max(0, 1 - Math.abs((v0 + v1) / 2 / h0 - .66) / .2), W1 = w * (1 + .022 * lung * chest); c.drawImage(g0, 0, g0.height * t0, g0.width, g0.height / n, -W1 / 2 * k, y0 * k, W1 * k, (y1 - y0) * k + .4); }
    };
    if (this.shadowOf) this.shadowOf(pic, px + ox * k, py, side * size, -w / 2 * k, -(h0 + 3) * k, w * k, h * k);
    Art.contact(c, px, py, foot * .46 * k, foot * .15 * k);
    c.strokeStyle = m.gold ? 'rgba(255,205,80,.5)' : 'rgba(140,205,255,.42)'; c.lineWidth = .8 * k; c.beginPath(); c.ellipse(px, py, foot * .38 * k, foot * .14 * k, 0, 0, TAU); c.stroke();
    c.save(); c.translate(px + ox * k, py + (1.5 + body.y) * k); c.rotate(m.face * lean + body.a); c.scale(side * size * (1 + body.s), breathe * size); if (im === base && walks) Art.gait(c, base, a._stride * 12, 9, 6); draw(pic); c.restore();
    if (m.hp < .999) { const bw = 16 * k, y = py - (H + 5) * k; this.bar(px, y, bw, 2.6 * k, m.hp, m.hp < .4 ? 'hurt' : 'ally'); }
  }

  /* ---------- the fallen ---------- a painted death plays once, the body lies a moment and fades */
  /* nobody ends up flat on the ground: they sink to their knees and stay there. The last picture of the painted death that still kneels */
  const KNEEL = { pavise: 4, shield: 3, support: 4, tank: 4, regen: 4, splitter: 4, shard: 4 };
  const DOWN = .62, LIE = .9, FADE = .6, squads = R.squads, eat = R.consume, wipe = R.clearFx;
  const fall = (r, o) => { const l = r.fallen || (r.fallen = []); if (l.length > 26) l.shift(); l.push(Object.assign({ t: 0, face: 1, off: 0 }, o)); };
  /* bosses go down slowly and stay longer */
  const spell = o => o.boss ? [1.7, 1.8, .9] : [DOWN, LIE, FADE];
  R.squads = function (sim, run) {
    if (sim.active) for (const t of run.towers) if (OMW.TOWERS[t.type].kind === 'guard') for (const m of sim.rt(t).squad) { if (m.dead && !m._fell && img('d_guard')) fall(this, { type: 'guard', x: m.x, y: m.y, face: m.face, gold: t.type === 'royalguard' }); m._fell = m.dead; }
    return squads.call(this, sim, run);
  };
  R.consume = function (sim) {
    for (const f of sim.fxq) if (f.k === 'die' && f.e && (Art.actCell('d_', f.type, 1) || Art.real(f.type))) fall(this, { boss: f.boss, type: f.type, x: f.x + (f.e._bk || 0), y: f.y, face: f.e._side || f.e._face || 1, off: f.type === 'swarm' || f.type === 'runner' || f.type === 'hound' || f.type === 'shard' ? (f.e.id % 3 - 1) * 6.5 : 0, lift: f.e._lift || 0, ice: f.e.frozen > 0 });
    return eat.apply(this, arguments);
  };
  /* bodies lie on top of stains and scorch marks */
  R.drawFallen = function (X, Y, dt) {
    const c = this.c, k = this.scale / Art.TILE; if (!this.fallen || !this.fallen.length) return;
    for (const o of this.fallen) {
      o.t += dt || 0; const [down, lie, fade] = spell(o), N = o.type === 'guard' ? 8 : KNEEL[o.type] ? KNEEL[o.type] + 1 : Art.fallN(o.type), f = Math.min(N - 1, Math.floor(o.t / down * N)), who = o.gold && img('d_knight') ? 'knight' : 'guard', guardH = o.gold ? 42 : 39, tinted = o.gold && who === 'guard', a = Math.min(1, (down + lie + fade - o.t) / fade); if (a <= 0) continue;
      const px = X(o.x, o.y), foot = Y(o.x, o.y) + (o.type === 'guard' ? 10.5 : 11 + o.off) * k, high = o.lift ? o.lift * (1 - Math.min(1, o.t / down * 1.5) ** 2) * k : 0; let w, h, paint;
      /* the spider and the raven simply drop: the spider's body comes down between its legs, the bird falls out of the air */
      if ((o.type === 'swarm' || o.type === 'raven') && img('a_' + o.type)) {
        const bird = o.type === 'raven', im = img('a_' + o.type), n = Art.stepN(o.type), H = Art.unitHeight(o.type) * 1.06, iw = im.naturalWidth / n, ih = im.naturalHeight, W = H * iw / ih, q = Math.min(1, o.t / (bird ? .5 : .3)), z = q * q, hop = q < 1 ? 0 : Math.max(0, Math.sin(Math.min(1, (o.t - (bird ? .5 : .3)) / .2) * Math.PI));
        c.save(); c.globalAlpha = a; c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(px, foot - k, W * .4 * k, W * .11 * k, 0, 0, TAU); c.fill(); c.translate(px, foot); c.scale(o.face * k, k);
        if (bird) { c.translate(0, -(o.lift + H * .35) * (1 - z) - hop * 1.5 + H * .3 * z); c.rotate(.5 * Math.sin(z * Math.PI * .8)); c.drawImage(im, iw * (q < 1 ? 1 : 3), 0, iw, ih, -W / 2, -H, W, H); }
        else { const cut = .66, legs = H * (1 - cut) * (1 - z * .8 + hop * .1), v = ih * cut; c.drawImage(im, 0, v, iw, ih - v, -W / 2 * (1 + z * .05), 1.5 * z - legs, W * (1 + z * .05), legs); c.drawImage(im, 0, 0, iw, v + 1, -W / 2 * (1 + z * .05), 1.5 * z - legs - H * cut, W * (1 + z * .05), H * cut + .2); }
        if (o.ice) this.blob('#9fe6ff', 0, -H * .3, H * .5, .5 * a); c.restore(); continue;
      }
      /* no painted death: the figure buckles, topples backwards and sinks into the ground */
      if (Art.real(o.type) && !Art.actCell('d_', o.type, 1)) {
        const im = img('a_' + o.type), H = Art.unitHeight(o.type) * 1.06, iw = im.naturalWidth / Art.stepN(o.type), W = H * iw / im.naturalHeight, q = Math.min(1, o.t / down), z = q * q * (3 - 2 * q), low = ['swarm', 'runner', 'hound', 'raven', 'shard', 'brood', 'devourer', 'shade'].includes(o.type); c.save(); c.globalAlpha = a; c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(px, foot - k, W * .45 * k, W * .13 * k, 0, 0, TAU); c.fill();
        c.translate(px, foot); c.scale(o.face * k, k); if (low) { c.scale(1, 1 - z * .55); c.rotate(-z * .18); } else { c.translate(-z * H * .18, -Math.sin(q * Math.PI) * 4); c.rotate(-z * 1.42); c.scale(1 - z * .12, 1); }
        c.drawImage(im, iw * 2, 0, iw, im.naturalHeight, -W / 2, -H + (low ? 0 : z * W * .22), W, H); if (o.ice) this.blob('#9fe6ff', 0, -H * .3, H * .5, .5 * a); c.restore(); continue;
      }
      if (o.type === 'guard') { const im = img('d_' + who), s = guardH / im.naturalHeight, iw = im.naturalWidth / 8; w = iw * s; h = im.naturalHeight * s; paint = g => g.drawImage(im, iw * f, 0, iw, im.naturalHeight, -w / 2, -h, w, h); }
      else { const H = Art.unitHeight(o.type); [w, h] = Art.actCell('d_', o.type, H); paint = g => Art.drawAct(g, 'd_', o.type, f, H); }
      const key = 'dead:' + o.type + !!o.gold + !!o.ice, pic = this.budget(key, key + f, w + 6, h + 6, w / 2 + 3, h + 3, g => { g.imageSmoothingQuality = 'high'; paint(g); if (o.ice || tinted) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = o.ice ? 'rgba(150,220,255,.5)' : 'rgba(255,190,50,.34)'; g.fillRect(-w, -h - 6, w * 2, h * 2); } });
      c.save(); c.globalAlpha = a; c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(px, foot - k, w * (o.boss ? .28 : .34) * k, w * (o.boss ? .06 : .09) * k, 0, 0, TAU); c.fill();
      c.translate(px, foot - high); c.scale(o.face, 1); c.drawImage(pic, -(w / 2 + 3) * k, -(h + 3) * k, (w + 6) * k, (h + 6) * k); c.restore();
    }
    this.fallen = this.fallen.filter(o => o.t < spell(o).reduce((a, b) => a + b));
  };
  R.clearFx = function () { this.fallen = []; return wipe && wipe.apply(this, arguments); };

  /* ---------- soldiers ---------- march with spear and shield, then sword up, sword down */
  const oldSoldier = R.drawSoldier;
  R.drawSoldier = function (m, X, Y, time) {
    if (img('a_guard')) return guard.call(this, m, X, Y, time);
    if (!img('k_spear') || !img('k_raise') || !img('k_strike')) return oldSoldier.call(this, m, X, Y, time);
    const c = this.c, k = this.scale / Art.TILE, H = m.gold ? 28 : 25, px = X(m.x, m.y), py = Y(m.x, m.y) + 9 * k;
    /* the sim's blow lasts .22s; the follow-through is eased out here so the frames can be seen */
    const dt = m._at === undefined ? 0 : Math.max(0, Math.min(.05, time - m._at)); m._at = time;
    if (m.swing > 0 && !(m._was > 0)) m._blow = 0; m._was = m.swing;
    if (m._blow !== undefined) { m._blow += dt; if (m._blow > .38) m._blow = undefined; }
    const b = m._blow, look = b === undefined ? 'k_spear' : b < .11 ? 'k_raise' : 'k_strike';
    const f = m.moving ? Math.floor((time * 2 + m.x) % 1 * 10) : 0, im = img(look), W = H * im.naturalWidth / im.naturalHeight, w = W + 8, h = H + 8;
    const pic = this.budget('kn' + look + !!m.gold, 'kn' + look + !!m.gold + f, w, h, w / 2, H + 4, g => {
      g.imageSmoothingQuality = 'high'; const n = 14, hip = .72;
      if (f) { for (let i = 0; i < n; i++) { const q = i / n, up = Math.max(0, Math.sin((f / 10 + q * 1.1) * TAU)) * H * .09; g.drawImage(im, im.naturalWidth * q, im.naturalHeight * hip, im.naturalWidth / n, im.naturalHeight * (1 - hip), -W / 2 + W * q, -H * (1 - hip), W / n + .3, H * (1 - hip) - up); } g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight * hip + 1, -W / 2, -H, W, H * hip + .3); }
      else g.drawImage(im, -W / 2, -H, W, H);
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = m.gold ? 'rgba(255,190,50,.36)' : 'rgba(190,215,255,.14)'; g.fillRect(-w, -h, w * 2, h * 2);
    });
    const bob = m.moving ? Math.abs(Math.sin((time * 2 + m.x) * TAU)) * 1.2 : Math.sin(time * 2.4 + m.x * 5) * .35;
    const jab = b === undefined ? 0 : b < .11 ? -b * 26 : 6 * (1 - (b - .11) / .27);
    c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(px, py, W * .42 * k, W * .13 * k, 0, 0, TAU); c.fill();
    c.strokeStyle = m.gold ? 'rgba(255,205,80,.75)' : 'rgba(110,190,255,.6)'; c.lineWidth = 1.2 * k; c.beginPath(); c.ellipse(px, py, W * .44 * k, W * .15 * k, 0, 0, TAU); c.stroke();
    c.save(); c.translate(px + m.face * jab * k, py - bob * k); c.scale(m.face, 1); c.drawImage(pic, -w / 2 * k, -(H + 4) * k, w * k, h * k); c.restore();
    const cutIn = img('v_slash');
    if (cutIn && b > .11) { const q = (b - .11) / .27; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - q; c.translate(px + m.face * (15 + q * 4) * k, py - 13 * k); c.scale(m.face, 1); c.rotate(-.9 + q * 1.5); c.drawImage(cutIn, -15 * k, -7 * k, 30 * k, 12 * k); c.restore(); }
    if (m.hp < .999) { const bw = 16 * k, y = py - (H + 6) * k; this.bar(px, y, bw, 2.6 * k, m.hp, m.hp < .4 ? 'hurt' : 'ally'); }
  };

  /* ---------- bursts ---------- a painted flash that swells, turns a little and fades */
  const NEWER = { f_boom: 'z_explosion', v_boom: 'z_explosion', v_goo: 'z_acid', v_storm: 'z_lightning' };
  const burst = (r, name, x, y, size, life, o) => { if (NEWER[name] && img(NEWER[name])) return; const l = r.bursts || (r.bursts = []); if (img(name) && l.length < 26) l.push(Object.assign({ name, x, y, size, life, t: 0, rot: 0, turn: 0, up: 0, grow: .7 }, o)); };
  const consume = R.consume;
  R.consume = function (sim) {
    for (const f of sim.fxq) {
      if (f.k === 'impact') {
        if (f.kind === 'mortar') { burst(this, 'f_boom', f.x, f.y, Math.min(2, (f.r || 1) * 1.5), .3, { solid: true, turn: .15, up: .2, grow: .4 }); burst(this, 'v_boom', f.x, f.y, Math.min(2.2, (f.r || 1) * 1.7), .36, { rot: rand(0, TAU), turn: .5, up: .15 }); }
        else if (f.kind === 'venom') burst(this, 'v_goo', f.x, f.y, .85, .34, { grow: .5 });
        else if (f.kind === 'flame' && Math.random() < .5) burst(this, 'v_boom', f.x, f.y, .7, .22, { rot: rand(0, TAU), up: .2 });
      } else if (f.k === 'boom') burst(this, 'v_boom', f.x, f.y, Math.min(2.4, f.r * 1.6), .36, { rot: rand(0, TAU), turn: .5, up: .15 });
      if (f.k === 'storm') burst(this, 'v_storm', f.x, f.y, 1.3, .4, { foot: true, grow: .3 });
      else if (f.k === 'cloud') for (let i = 0; i < 3; i++) burst(this, 'f_gas', f.x + rand(-.35, .35) * f.r, f.y + rand(-.3, .3) * f.r, Math.min(1.5, f.r), rand(.6, .95), { solid: true, turn: rand(-.4, .4), rise: .4, a: .6 });
      else if (f.k === 'die' && f.boss) for (let i = 0; i < 4; i++) burst(this, 'v_boom', f.x + rand(-.6, .6), f.y + rand(-.5, .5), rand(1.2, 2.2), rand(.4, .7), { rot: rand(0, TAU), turn: .4 });
    }
    return consume.apply(this, arguments);
  };
  /* the biggest blasts shout: one word at a time, so numbers stay readable */
  const shout = (r, x, y, words, col) => { if (r.opts.numbers && (r._shoutAt === undefined || r.time - r._shoutAt > 1.6 || r.time < r._shoutAt)) { r._shoutAt = r.time; r._shout = { x, y, col, word: words[Math.floor(Math.random() * words.length)], tilt: rand(-.22, .22) }; } };
  const drawImpacts = R.drawImpacts;
  R.drawImpacts = function (X, Y) {
    drawImpacts.apply(this, arguments);
    const w = this._shout, c = this.c, k = this.scale / Art.TILE; if (!w) return;
    const q = (this.time - this._shoutAt) / .75; if (q >= 1 || q < 0) { this._shout = null; return; }
    const z = (q < .16 ? q / .16 * 1.25 : 1.25 - Math.min(1, (q - .16) / .1) * .25) * k, e = X(w.x, w.y), f = Y(w.x, w.y) - (30 + q * 9) * k;
    c.save(); c.translate(...(OMW.MAP.big ? [e, f] : [Math.max(44 * k, Math.min(this.W - 44 * k, e)), Math.max(20 * k, f)])); c.rotate(w.tilt); c.scale(z, z); c.globalAlpha = q > .7 ? (1 - q) / .3 : 1;
    c.font = '900 17px "OMW Head", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.strokeStyle = '#2a0f06'; c.lineWidth = 6; c.strokeText(w.word, 0, 0); c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.strokeText(w.word, 0, 0); c.fillStyle = w.col; c.fillText(w.word, 0, 0); c.restore();
  };
  const clear = R.clearFx; R.clearFx = function () { this.bursts = []; return clear.apply(this, arguments); };

  /* ---------- bursts, over everything in flight ---------- */
  const shots = R.drawShots;
  R.drawShots = function (sim, X, Y, T) {
    shots.apply(this, arguments);
    const c = this.c, s = this.scale;
    const l = this.bursts; if (!l || !l.length) return;
    const now = T, dt = Math.max(0, Math.min(.05, now - (this._burstAt === undefined ? now : this._burstAt))), calm = (this.juice && this.juice.calm) || 1; this._burstAt = now;
    for (const b of l) {
      b.t += dt; if (b.t >= b.life) continue;
      const q = b.t / b.life, im = img(b.name), z = b.size * s * (b.grow + (1 - b.grow) * (1 - Math.pow(1 - q, 3))), w = z, h = z * im.naturalHeight / im.naturalWidth;
      c.save(); c.globalAlpha = (q < .15 ? q / .15 : Math.pow(1 - (q - .15) / .85, 1.4)) * (b.a || .95) * (b.solid ? 1 : .45 + calm * .55);
      if (!b.solid) c.globalCompositeOperation = 'lighter';
      c.translate(X(b.x, b.y), Y(b.x, b.y) - ((b.up || 0) + (b.rise || 0) * q) * s); c.rotate(b.rot + b.turn * q); c.drawImage(im, -w / 2, b.foot ? -h * .85 : -h / 2, w, h); c.restore();
    }
    this.bursts = l.filter(b => b.t < b.life);
  };
})();
