'use strict';
/* === painted art === towers, enemies, bosses, portraits and menu scene from the images in src/painted
   (cut by tools/slice.py, embedded by build.js as OMW_PAINT). Still paintings are brought to life here:
   legs lift, flames and robes sway, weapons turn to aim. Anything missing falls back to the drawn art. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { Pen, TOWERS } = OMW;
  const IMG = {};
  for (const [name, src] of Object.entries(globalThis.OMW_PAINT || {})) { const i = new Image(); i.src = src; IMG[name] = i; }
  /* settled once every picture can be measured */
  Art.painted = () => Promise.all(Object.values(IMG).map(i => i.complete || new Promise(q => { i.addEventListener('load', q); i.addEventListener('error', q); })));
  /* the realistic set (tools/slice_real.py): three buildings for every tower type, and walks for the eight common enemies */
  const REAL = { ballista: [.17, .22, .22], inferno: [.12, .1, .1], frost: [.12, .12, .1], venom: [.08, .08, .07], tesla: [.07, .1, .1], mortar: [.21, .18, .16], barracks: [.3, .3, .3],
    chronos: [.17, .2, .24], midas: [.2, .2, .22], parasite: [.05, .03, .04], reactor: [.36, .42, .42], mirror: [-.03, -.06, -.05], gale: [.33, .33, .33], bone: [.17, .27, .25],
    plaguefire: [.14, .14], thunderstorm: [.1, .1], goldcannon: [.235, .235], frostmortar: [.21, .16], volcano: [.21, .16], plaguemortar: [.21, .16], blizzard: [.14, .14], sunlens: [.13, .13], eternity: [.12, .16], overload: [.15, .15], frozeninfection: [.22, .22], royalguard: [.3, .3], prism: [.13, .13], cyclone: [.14, .14], plaguecrypt: [.22, .22],
    dragonbow: [.22, .22], winterbow: [.22, .22], stormlance: [.22, .22], serpentbow: [.22, .22] };
  const WALK = ['grunt', 'tank', 'regen', 'shield', 'splitter', 'support', 'runner', 'swarm', 'shard', 'colossus', 'brood', 'shade', 'devourer', 'raven', 'hound', 'pavise', 'jelly', 'watcher'];
  for (const t in REAL) { IMG[t] = IMG['r1_' + t]; if (!IMG['r2_' + t]) IMG['r2_' + t] = IMG[t]; /* the bows look the same when mastered */ if (IMG['rw_' + t]) IMG['w_' + t] = IMG['rw_' + t]; }
  IMG.shard = IMG.splitter; IMG.a_shard = IMG.a_splitter; IMG.d_shard = IMG.d_splitter; Art.real = t => !!REAL[t] || WALK.includes(t);
  /* an upgrade never makes a tower smaller: each step stands a little higher than the one before, the last one broad and tall */
  const FEET = 380; /* the stone foot of every building picture, in pixels (tools/slice_real.py) */
  const sizes = {}, grows = type => {
    if (sizes[type]) return sizes[type]; const [a, b, c] = [1, 2, 3].map(n => IMG['r' + n + '_' + type]), fit = (im, n) => Math.min(35 / FEET, (52 + n * 4) / im.naturalHeight); let k2 = Math.max(fit(b, 2), Math.min(41 / b.naturalWidth, 62 / b.naturalHeight, fit(a, 1) * a.naturalHeight * 1.04 / b.naturalHeight)), h2 = k2 * b.naturalHeight;
    const k3 = Math.max(fit(c, 3), Math.min(45 / c.naturalWidth, 67 / c.naturalHeight, h2 * 1.05 / c.naturalHeight)), h3 = k3 * c.naturalHeight; if (h2 > h3 * .98) { h2 = h3 * .98; k2 = h2 / b.naturalHeight; }
    const out = [Math.min(fit(a, 1), h2 * .95 / a.naturalHeight), k2 * .965, k2, k3]; if (a.naturalWidth && b.naturalWidth && c.naturalWidth) sizes[type] = out; return out;
  };
  /* which building stands at an upgrade stage, and its size: feet of equal width, higher with every stage */
  const house = (type, st) => { const fused = TOWERS[type].fused, n = (fused ? [1, 1, 2, 2] : [1, 2, 2, 3])[st.stage], im = IMG['r' + n + '_' + type], k = fused ? Math.min(40 / FEET, (68 + st.stage * 1.5) / im.naturalHeight) : grows(type)[st.stage]; return { im, w: im.naturalWidth * k, h: im.naturalHeight * k, m: REAL[type][n - 1] }; };
  const has = n => IMG[n] && IMG[n].naturalWidth > 0;
  Art.img = n => (has(n) ? IMG[n] : null); Art.store = IMG;
  const smooth = g => { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; };

  /* ---------- towers ----------
     w: width in board units; m: height of the business end, as a fraction from the top;
     sway: the part above this fraction ripples like flame or cloth; glow: colour of its pulse;
     gun: [width, how it turns] for towers whose weapon is a separate painting */
  const T = {
    ballista: { w: 39, m: .2, gun: [31, 'turn'] }, inferno: { w: 37, m: .14, sway: .27, glow: '#ff7a1f' }, frost: { w: 37, m: .15, glow: '#7fd8ff' },
    venom: { w: 38, m: .16, sway: .15, glow: '#8ee04a' }, tesla: { w: 37, m: .12, glow: '#a86aff' }, mortar: { w: 44, m: .22, tubes: true },
    chronos: { w: 36, m: .36, glow: '#6ef2d0' }, midas: { w: 41, m: .22, sway: .13, glow: '#ffd24a' }, parasite: { w: 41, m: .17, gun: [30, 'flip'] },
    reactor: { w: 41, m: .28, glow: '#4ac8ff' }, barracks: { w: 43, m: .3 }, mirror: { w: 40, m: .27, gun: [23, 'flip'] },
    gale: { w: 39, m: .2, sway: .36 }, bone: { w: 37, m: .24, glow: '#b8a8ff' },
    plaguefire: { w: 40, m: .24, sway: .34, glow: '#b8f02a' }, thunderstorm: { w: 40, m: .14, sway: .2, glow: '#8fa4ff' }, goldcannon: { w: 48, m: .22, tubes: true }, frostmortar: { w: 44, m: .2, tubes: true, glow: '#7fd8ff' }, volcano: { w: 44, m: .2, tubes: true, glow: '#ff6a1f' }, plaguemortar: { w: 44, m: .2, tubes: true, glow: '#9be03a' },
    blizzard: { w: 43, m: .16, sway: .4, glow: '#9fe0ff' }, sunlens: { w: 41, m: .17, glow: '#ffb040' }, eternity: { w: 44, m: .14, glow: '#b070ff' },
    overload: { w: 46, m: .12, glow: '#d06bff' }, frozeninfection: { w: 45, m: .17, gun: [29, 'flip'] }, royalguard: { w: 50, m: .3, sway: .14 },
    prism: { w: 41, m: .17, glow: '#e8d8ff' }, cyclone: { w: 43, m: .16, sway: .4, glow: '#ff7a1f' }, plaguecrypt: { w: 45, m: .24, glow: '#9ae83a' },
    dragonbow: { w: 42, m: .2, gun: [34, 'turn'], glow: '#ff7a1f' }, winterbow: { w: 42, m: .2, gun: [34, 'turn'], glow: '#7fd8ff' }, stormlance: { w: 42, m: .2, gun: [34, 'turn'], glow: '#a86aff' }, serpentbow: { w: 42, m: .2, gun: [34, 'turn'], glow: '#8ee04a' }
  };
  const FOOT = 18; /* the front stone rests this far below the middle of the tile */
  const height = type => T[type].w * IMG[type].naturalHeight / IMG[type].naturalWidth;
  const painted = type => T[type] && has(type) && (!T[type].gun || has('w_' + type));
  Art.hasGun = type => !!(T[type] && (T[type].gun || T[type].tubes) && painted(type));
  /* the mortar's tubes are sunk into its roof, mostly round holes with a short rim (the player's wish), one, then two, at most three (the player's wish), the second and third with the second and third step of a path: where each foot rests (from the middle of the roof), the farthest first, and how wide they are.
     tube_1..4.webp come from tools/make_tubes.py; `mouth` is where the shell leaves */
  const POTS = [null, [15.5, 0, [[0, 0]]], [11.7, 5.9, [[-1, 0], [1, 0]]], [10.8, 5.9, [[0, -1], [-1, .56], [1, .56]]], [12.4, 6.9, [[0, -1], [-1, .56], [1, .56]]]]; /* the last: the Golden Cannon's three */
  Art.tubes = function (type, st) {
    if (!T[type] || !T[type].tubes || !has('tube_1')) return null; if (!st) return true;
    const own = { goldcannon: 'tube_4', frostmortar: 'tube_5', volcano: 'tube_6', plaguemortar: 'tube_7' }[type], gold = !!own, n = gold ? 3 : Math.max(1, Math.min(3, Math.max(st.a || 0, st.b || 0))), [w, r, spots] = POTS[gold ? 4 : n], look = gold && has(own) ? own : ['tube_1', 'tube_2', 'tube_2', 'tube_3'][st.stage], im = IMG[look], h = w * im.naturalHeight / im.naturalWidth, up = lip(type, st) - 1;
    return { im, w, h, at: spots.map(([x, y]) => ({ x: x * r, y: y * r * .52 - up, mouth: y * r * .52 - up - h * .295 })) };
  };
  /* `fired`: seconds since each tube last fired; it jolts down into its bed and comes back slowly */
  function tubes(g, type, st, fired) {
    const p = Art.tubes(type, st); if (!p) return; smooth(g);
    p.at.forEach((o, i) => {
      const q = fired && fired[i] !== undefined ? fired[i] : 9, k = q < 0 || q > .5 ? 0 : q < .05 ? q / .05 : (1 - (q - .05) / .45) ** 2;
      g.fillStyle = 'rgba(8,7,10,.4)'; g.beginPath(); g.ellipse(o.x + p.w * .05, o.y + p.w * .03, p.w * .52, p.w * .29, 0, 0, TAU); g.fill();
      const h = p.h * (1 - k * .1), w = p.w * (1 + k * .05); g.drawImage(p.im, o.x - w / 2, o.y - h * .625, w, h);
      if (q >= 0 && q < .3) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${{ frostmortar: '130,220,255', plaguemortar: '160,240,80' }[type] || '255,130,50'},${.55 * (1 - q / .3)})`; g.beginPath(); g.ellipse(o.x, o.mouth + k, p.w * .3, p.w * .16, 0, 0, TAU); g.fill(); g.restore(); } /* the bore still glows */
    });
  }
  const lip = (type, st) => { if (!REAL[type]) return Art.muzzleOf(type) * grown(st); const b = house(type, st); return b.h * (1 - b.m) - FOOT; };
  Art.muzzleOf = type => (REAL[type] ? lip(type, { stage: 1 }) : painted(type) ? height(type) * (1 - T[type].m) - FOOT : 0);

  /* rows above `line` slide sideways in a travelling wave, more the higher they are */
  function ripple(g, img, x, y, w, h, line, phase, amp, below) {
    const iw = img.naturalWidth, ih = img.naturalHeight, n = 18, from = below ? line : 0, to = below ? 1 : line, d = (to - from) / n;
    if (below) g.drawImage(img, 0, 0, iw, ih * line, x, y, w, h * line); else g.drawImage(img, 0, ih * line, iw, ih * (1 - line), x, y + h * line, w, h * (1 - line));
    for (let i = 0; i < n; i++) {
      const q = from + i * d, far = below ? (q - from) / (to - from) : 1 - (q - from) / (to - from);
      const dx = Math.sin(phase * TAU + (below ? -1 : 1) * i * .42) * amp * far;
      g.drawImage(img, 0, ih * q, iw, Math.min(ih * d + 1, ih - ih * q), x + dx, y + h * q, w, h * d + .35);
    }
  }
  const S = Art.stage, grown = st => 1 + st.stage * .035;
  function towerBody(g, type, t, st, bare, plain) {
    if (REAL[type]) {
      const { im, w, h } = house(type, st), sway = { inferno: [.2, 1.3], venom: [.06, .5], plaguefire: [.16, .9], cyclone: [.2, 1.6], blizzard: [.2, 1.6] }[type]; smooth(g); g.save(); g.translate(1.5, FOOT - 5); g.scale(1, .4); const q = g.createRadialGradient(0, 0, 8, 0, 0, 23); q.addColorStop(0, '#0009'); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(-24, -24, 48, 48); g.restore();
      if (sway) ripple(g, im, -w / 2, FOOT - h, w, h, sway[0], t, sway[1]); else g.drawImage(im, -w / 2, FOOT - h, w, h);
      if (type === 'gale' && !bare) Art.sails(g, [1, 2, 2, 3][st.stage], -w / 2, FOOT - h, w, h, .1, 0);
      if (!plain && !TOWERS[type].fused) Art.jewels(g, st.a, st.b); return;
    }
    const d = T[type], img = S.skin(type, type, st.dark, st.stage), h = height(type), sc = grown(st), w = d.w * sc, hh = h * sc;
    smooth(g);
    Pen(g).ell(2, FOOT - 5, w * .52, w * .2, '#0007'); S.dais(g, w, st, TOWERS[type].color); S.dress(g, type, st, true); smooth(g);
    if (d.sway) ripple(g, img, -w / 2, FOOT - hh, w, hh, d.sway, t, type === 'gale' ? 1.1 : type === 'cyclone' || type === 'blizzard' ? 2.4 : 1.7);
    else g.drawImage(img, -w / 2, FOOT - hh, w, hh);
    S.dress(g, type, st, false);
  }
  function pips(g, type, tier) {
    if (REAL[type]) { if (TOWERS[type].fused) Art.jewels(g, tier, 0, true); return; }
    const p = Pen(g), n = Math.min(4, tier);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 6; p.poly([[x, 15.5], [x + 2.8, 18.4], [x, 21.3], [x - 2.8, 18.4]], '#ffd86b', '#1a0f08', 1.2); }
  }
  /* the weapon alone, pointing along angle a; mirrored rather than hung upside down */
  function gun(g, type, a, kick, st) {
    /* the first path fits a bigger weapon, the second fits more of them */
    if (!TOWERS[type].fused && st.b > 1 && !(REAL[type] && T[type].gun[1] === 'flip' && type !== 'mortar')) { for (const o of [-1, 1]) { g.save(); g.translate(o * (st.b > 2 ? 9.5 : 8), o * 1.5); barrel(g, type, a, kick, st, st.b > 2 ? .8 : .7); g.restore(); } return; }
    barrel(g, type, a, kick, st, 1 + st.a * .07);
  }
  function barrel(g, type, a, kick, st, z) {
    const how = T[type].gun[1], w = T[type].gun[0] * z, img = REAL[type] ? IMG['w_' + type] : S.skin('w_' + type, type, st.dark, st.stage), h = w * img.naturalHeight / img.naturalWidth, left = Math.cos(a) < 0;
    smooth(g);
    if (how === 'flip') { g.scale(left ? -1 : 1, 1); g.translate(-kick * 2.4, kick * 2.6); g.drawImage(img, -w * .5, -h * .55, w, h); return; }
    g.rotate(a); if (left) g.scale(1, -1);
    g.translate(-kick * 5, 0); g.drawImage(img, -w * .44, -h / 2, w, h);
  }

  const vector = Art.drawTower;
  Art.drawTower = function (c, type, a, t, tier, noBase, stage) {
    if (!painted(type)) return vector(c, type, a, t, tier, noBase);
    const st = stage || S.of(type, tier, 0, 0);
    c.save(); towerBody(c, type, t, st);
    if (T[type].gun) { c.save(); c.translate(0, -lip(type, st)); gun(c, type, a, 0, st); c.restore(); } else if (T[type].tubes) tubes(c, type, st);
    pips(c, type, tier || 0); c.restore();
  };
  const vectorIcon = Art.towerIcon;
  Art.towerIcon = function (g, type, size, t) {
    if (!painted(type)) return vectorIcon(g, type, size);
    const st = t ? S.of(type, t.a, t.b, t.emp) : S.of(type, 0, 0, 0), h = (REAL[type] ? house(type, st).h : height(type) * grown(st)) + (T[type].gun ? 9 : T[type].tubes ? 2 : 0) + st.stage * 2, k = size * .97 / Math.max(h, T[type].w + st.stage * 3);
    g.scale(k, k); g.translate(0, h / 2 - FOOT - (st.stage ? 2 : 0)); Art.drawTower(g, type, -.35, .1, 0, false, st);
  };

  /* a picture painted at the screen's own size, laid down pixel on pixel: half a pixel beside it every edge would be smeared over two. While the map slides it glides along freely */
  R.exact = function (img, x, y, w, h) {
    const c = this.c, d = this.dpr; if (!(this.roams && this.roams())) { const m = c.getTransform(); if (!m.b && !m.c && Math.abs(m.a - d) < .002 && Math.abs(m.d - d) < .002) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(img, Math.round(m.e + x * d), Math.round(m.f + y * d)); c.setTransform(m); return; } }
    c.drawImage(img, x, y, w, h);
  };
  const oldTowerAt = R.drawTowerAt;
  R.drawTowerAt = function (t, type, angle, anim, time, tier) {
    if (!painted(type)) return oldTowerAt.call(this, t, type, angle, anim, time, tier);
    const c = this.c, k = this.scale / Art.TILE, d = T[type], lv = Math.min(4, tier || 0), px = this.sx(t.x, t.y), py = this.sy(t.x, t.y);
    const frame = d.sway ? Math.floor((time * .9 % 1) * 10) : 0;
    const st = S.of(type, t.a, t.b, t.emp), look = type + st.a + st.b + ':' + lv, top = st.stage > 2;
    if (top && type !== 'frost') this.aura(px, py + 11 * k, d.w * .62 * k, TOWERS[type].color, time);
    const img = this.budget('pt:' + look, 'pt:' + look + ':' + frame + (Art.snowed(type) ? 's' : ''), 84, 100, 42, 75, g => { towerBody(g, type, frame / 10, st, true, true); if (Art.snowed(type)) Art.snowcap(g); if (REAL[type] && !TOWERS[type].fused) Art.jewels(g, st.a, st.b); pips(g, type, lv); });
    this.exact(img, px - 42 * k, py - 75 * k, 84 * k, 100 * k);
    if (type === 'venom' && st.b > 1 && has('a_slime')) { const im = IMG.a_slime, w = im.naturalWidth / 8, h = 11 * k; c.drawImage(im, w * (Math.floor(time * 7) % 8), 0, w, im.naturalHeight, px + 15 * k - h * w / im.naturalHeight / 2, py + 10 * k, h * w / im.naturalHeight, h); }
    if (type === 'ballista' && st.b > 0 && has('a_archer')) this.bowmen(t, angle, time, st.b, px, py, k);
    if (type === 'gale') { const { w, h } = house(type, st), s = t.id === undefined || t === this._ghost ? { a: time * 1.1, v: 1 } : this.sailTurn(t); Art.sails(c, [1, 2, 2, 3][st.stage], px - w * k / 2, py + (FOOT - h) * k, w * k, h * k, s.a, Math.min(1, Math.max(0, s.v - 2) / 9)); }
    const up = lip(type, st);
    if (d.tubes) { const shot = this._tubes && this._tubes.get(t.id); c.save(); c.translate(px, py); c.scale(k, k); tubes(c, type, st, shot && shot.map(at => this.time - at)); c.restore(); }
    else if (d.gun) {
      /* the barrel swings round instead of snapping */
      let a = angle;
      if (t.id !== undefined) {
        const was = t === this._ghost ? undefined : (this.aims || (this.aims = new Map())).get(t.id);
        if (was !== undefined) { const turn = Math.atan2(Math.sin(angle - was), Math.cos(angle - was)); a = was + turn * .22; }
        this.aims.set(t.id, a);
      }
      if (d.glow) { c.globalCompositeOperation = 'lighter'; this.blob(d.glow, px, py - up * k, 13 * k, .22 + Math.sin(time * 2) * .06); c.globalCompositeOperation = 'source-over'; }
      c.save(); c.translate(px, py - up * k); c.scale(k, k); gun(c, type, a, this._kick || 0, st); c.restore();
    } else if (d.glow) {
      const a = .2 + st.stage * .07 + Math.sin(time * 2.6) * .08;
      c.globalCompositeOperation = 'lighter'; this.blob(d.glow, px, py - up * k, 15 * k, a); c.globalCompositeOperation = 'source-over';
    }
  };

  /* the ballista's second path posts archers at its foot; they loose together with the tower.
     cells of a_archer: stand, three draws, release, follow through, lower, stand */
  const loosed = new WeakMap();
  R.bowmen = function (t, angle, time, n, px, py, k) {
    const im = IMG.a_archer, w = im.naturalWidth / 8, h = 21 * k, W = h * w / im.naturalHeight, left = Math.cos(angle) < 0, c = this.c; if ((this._kick || 0) > .6) loosed.set(t, time);
    for (let i = 0; i < Math.min(2, n); i++) {
      const q = time - (loosed.has(t) ? loosed.get(t) : -9) - i * .07, f = q < 0 ? 3 : q < .1 ? 4 : q < .24 ? 5 : q < .4 ? 6 : q < .6 ? 0 : q < .75 ? 1 : q < .9 ? 2 : q < 2 ? 3 : 0;
      c.save(); c.translate(px + (i ? 17 : -17) * k, py + 20 * k); c.fillStyle = '#0005'; c.beginPath(); c.ellipse(0, 0, 6 * k, 2.2 * k, 0, 0, TAU); c.fill(); if (left) c.scale(-1, 1); c.drawImage(im, w * f, 0, w, im.naturalHeight, -W / 2, -h, W, h); c.restore();
    }
  };

  /* ---------- enemies ---------- h: height on the board; legs: hip line and how many strides fit across the feet;
     robe: hem line that billows instead of stepping */
  const U = {
    grunt: { h: 29, legs: [.62, 1.1], lift: .1 }, runner: { h: 29, robe: .5 }, tank: { h: 36, legs: [.66, 1], lift: .08 },
    swarm: { h: 18, legs: [.45, 2.4], lift: .22 }, regen: { h: 38, legs: [.68, 1.1], lift: .09 }, shield: { h: 36, legs: [.66, 1.1], lift: .09 },
    splitter: { h: 36, legs: [.72, 1], lift: .08 }, shard: { h: 18, legs: [.45, 2.4], lift: .22 }, support: { h: 41, robe: .62 }, raven: { h: 39, robe: .5 }, hound: { h: 31, robe: .5 }, pavise: { h: 41, legs: [.66, 1.1], lift: .09 }, jelly: { h: 38, robe: .5 }, watcher: { h: 38, robe: .5 },
    colossus: { h: 74, legs: [.66, 1], lift: .06 }, brood: { h: 64, legs: [.5, 2.4], lift: .12 }, shade: { h: 82, robe: .45 }, devourer: { h: 70, robe: .8 }
  };
  /* everybody but the bosses is drawn a little smaller, which leaves more road to see; the little ones shrink less, to stay easy to spot */
  Art.SMALL = t => (OMW.ENEMIES[t] && OMW.ENEMIES[t].boss ? 1 : t === 'swarm' || t === 'shard' ? .93 : .85);
  for (const t in U) U[t].h *= Art.SMALL(t);
  const oldEnemy = Art.drawEnemy, oldEnemyIcon = Art.enemyIcon, oldScale = Art.unitScale, oldHeight = Art.unitHeight;
  Art.unitHeight = t => (has(t) && U[t] ? U[t].h : oldHeight(t));

  /* one pose of the walk, feet at y = 0 */
  const walk = type => (has('a_' + type) ? IMG['a_' + type] : null);
  /* full walk cycles, one per so many tiles so the feet keep to the ground */
  const PACE = { grunt: 1.25, runner: 1.2, tank: .75, swarm: 1.1, regen: .7, shield: .75, splitter: .75, shard: 1.3, support: .85, raven: .75, hound: 1.2, pavise: .7, jelly: .5, watcher: .6, colossus: .5, brood: .7, shade: .55, devourer: .6 };
  Art.walkPace = type => (walk(type) ? PACE[type] * (OMW.ENEMIES[type].boss ? 1.45 : 1.2) : 0); /* a calm march in shorter steps, so that legs never stand still between two pictures */
  /* size of one frame when the monster itself is H tall */
  /* strips from the sixteen-frame sheets (tools/slice_smooth.py): n pictures of the walk (six: one step, played twice), x of a blow with the hit on the eighth, drawn at xb and db px for the height of a walk strip */
  const BOSS = { n: 8, x: 15, d: 15 }, ROUND = { n: 12, x: 15, d: 15, xb: 260, db: 260 }, BALL = { n: 1, x: 15, d: 15, xb: 240, db: 240 }, CUT = { colossus: BOSS, brood: BOSS, devourer: BOSS, shade: BOSS, grunt: ROUND, jelly: ROUND, watcher: ROUND, shield: { n: 6, x: 12, xb: 300, db: 246 }, support: { n: 6, x: 15, xb: 300, db: 246 }, tank: { n: 12, x: 15, xb: 300, db: 246 }, hound: BALL, raven: { n: 12, x: 15 }, pavise: { n: 6, x: 15, xb: 300, db: 270 }, regen: { n: 12, x: 15, xb: 300, db: 246 }, splitter: { n: 12, x: 15, xb: 300, db: 246 }, runner: BALL, swarm: { n: 12, x: 15, xb: 220, db: 126 } };
  CUT.shard = CUT.splitter;
  /* how far above the ground point a bar must sit (negative: up), in board px. REACH: the tallest picture of the walk or the blow against the walk's own height
     (measured from the strips); floaters and birds also hang in the air */
  const REACH = { brood: 1.11, colossus: 1.05, devourer: 1.01, shade: 1.05, shield: 1.03, splitter: 1.07, shard: 1.07, support: 1.1, regen: 1.1, swarm: 1.22, tank: 1.13, pavise: 1.01 };
  Art.barRise = e => { const H = Art.unitHeight(e.type), grown = OMW.ENEMIES[e.type].boss || !OMW.MAP.big ? 1 : 1.24, spread = e.type === 'swarm' || e.type === 'runner' || e.type === 'hound' || e.type === 'shard' ? ((e.id % 3) - 1) * 6.5 * grown : 0;
    return 11 + spread - H * 1.06 * (REACH[e.type] || 1) - (e.def.drift || e.def.fly ? 11 * grown : 0); };
  const steps = type => (CUT[type] ? CUT[type].n : 8), acts = (kind, type) => (CUT[type] && CUT[type][kind[0]]) || 8; Art.fallN = type => acts('d_', type); Art.stepN = type => steps(type);
  /* round creatures have no left or right: they never turn over on a bend, only a blow points at whoever is hit. A ball is one picture that rolls */
  const round = type => CUT[type] === ROUND, rolls = type => CUT[type] === BALL;
  /* the sun stays where it is while the ball turns beneath it */
  let sun = null; const sunlight = () => { if (sun) return sun; sun = document.createElement('canvas'); sun.width = sun.height = 96; const g = sun.getContext('2d'); let q = g.createRadialGradient(36, 32, 14, 48, 48, 46); q.addColorStop(0, 'rgba(16,10,34,0)'); q.addColorStop(.55, 'rgba(16,10,34,.12)'); q.addColorStop(.86, 'rgba(16,10,34,.46)'); q.addColorStop(1, 'rgba(16,10,34,0)'); g.fillStyle = q; g.fillRect(0, 0, 96, 96); q = g.createRadialGradient(33, 27, 0, 33, 27, 27); q.addColorStop(0, 'rgba(255,240,205,.42)'); q.addColorStop(1, 'rgba(255,240,205,0)'); g.fillStyle = q; g.fillRect(0, 0, 96, 96); return sun; };
  const cell = (type, H) => { const im = walk(type), h = H * 1.06; return [h * im.naturalWidth / steps(type) / im.naturalHeight, h]; };
  /* attack (x_) and death (d_) strips share the scale of the walk strip and stand on their bottom edge */
  Art.actCell = (kind, type, H) => { const im = IMG[kind + type], base = walk(type); if (!im || !base || !has(kind + type)) return null; const q = CUT[type], k = H * 1.06 / ((q && (kind === 'x_' ? q.xb : q.db)) || base.naturalHeight); return [im.naturalWidth / acts(kind, type) * k, im.naturalHeight * k, im]; };
  /* The last touch on every fighter: a little brighter and richer than the picture, sunlight on head and shoulders, shade towards the feet so that he stands on the ground instead of floating over it */
  /* where feet meet the ground: dark in the middle, gone at the edge */
  const done = new WeakMap();
  Art.finished = im => { let v = done.get(im); if (!v) { v = document.createElement('canvas'); v.width = im.naturalWidth; v.height = im.naturalHeight; const g = v.getContext('2d'), draw = () => g.drawImage(im, 0, -v.height); g.translate(0, v.height); draw(); Art.finish(g, draw, v.width, v.height); done.set(im, v); } return v; };
  let pool = null;
  Art.contact = function (c, x, y, rx, ry) {
    if (!pool) { pool = document.createElement('canvas'); pool.width = pool.height = 64; const g = pool.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(14,10,20,.72)'); q.addColorStop(.45, 'rgba(14,10,20,.46)'); q.addColorStop(1, 'rgba(14,10,20,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
    c.drawImage(pool, x - rx, y - ry, rx * 2, ry * 2);
  };
  /* ---------- standing on the ground ---------- where every foot of every picture touches down: [x from the middle, height above the lowest foot, half its width], in picture heights.
     Found once per strip: the undersides that nothing hangs below, up to `reach` high (many-legged beasts stand with their far feet well above the near ones) */
  const soles = new WeakMap(), REACH_ = { brood: .28, devourer: .16, swarm: .3, shade: .05, guard: .1, knight: .1, tempest: .2, merchant: .2, alchemist: .2 };
  Art.soles = function (im, cells, who) {
    let out = soles.get(im); if (out) return out; const reach = REACH_[who] || .12, h = 128, w = Math.max(8, Math.round(im.naturalWidth / cells / im.naturalHeight * h)), v = document.createElement('canvas'); v.width = w * cells; v.height = h; const g = v.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, v.width, h);
    const a = g.getImageData(0, 0, v.width, h).data; out = [];
    for (let f = 0; f < cells; f++) {
      const low = []; let floor = -1; for (let x = 0; x < w; x++) { let y = h - 1; while (y >= 0 && a[(y * v.width + f * w + x) * 4 + 3] < 150) y--; low.push(y); floor = Math.max(floor, y); }
      const feet = [], used = new Array(w).fill(false); feet.up = 0;
      while (feet.length < 6) { let b = -1; for (let x = 0; x < w; x++) if (!used[x] && low[x] >= 0 && floor - low[x] <= reach * h && (b < 0 || low[x] > low[b])) b = x; if (b < 0) break;
        let l = b, q = b; while (l > 0 && !used[l - 1] && low[b] - low[l - 1] < 5) l--; while (q < w - 1 && !used[q + 1] && low[b] - low[q + 1] < 5) q++;
        /* a hollow between two feet is no foot: on both sides the picture must rise */
        const foot = (l === 0 || low[l - 1] < low[b]) && (q === w - 1 || low[q + 1] < low[b]); for (let x = Math.max(0, l - 3); x <= Math.min(w - 1, q + 3); x++) used[x] = true; if (foot && q - l > 0) feet.push([((l + q + 1) / 2 - w / 2) / h, (floor - low[b]) / h, Math.min(.16, (q - l + 1) / 2 / h)]); }
      feet.reach = reach; feet.mid = feet.length ? feet.reduce((n, o) => n + o[1], 0) / feet.length : 0; out.push(feet);
    }
    soles.set(im, out); return out;
  };
  /* a small dark patch right under each foot, painted behind the figure; h: height of the picture as drawn. A lifted foot darkens the ground less */
  Art.stand = function (g, feet, h, k) {
    if (!feet) return; const many = feet.reach > .13, z = k || 1; g.save(); if (!k) g.globalCompositeOperation = 'destination-over'; /* k: straight onto the board, before the figure */
    for (const [x, up, r] of feet) { const rx = r * h * 1.25 + 1.3 * z, ry = Math.max(1.1 * z, rx * .3); g.globalAlpha = .95 * (1 - (many ? .3 : .6) * up / feet.reach); Art.contact(g, x * h, -up * h - ry * .1, rx, ry); Art.contact(g, x * h, -up * h - ry * .1, rx, ry); }
    g.restore();
  };
  Art.finish = function (g, pose, w, H) {
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = .13; pose(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .55; pose(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
    const q = g.createLinearGradient(0, -H, 0, 1); q.addColorStop(0, 'rgba(255,238,196,.2)'); q.addColorStop(.38, 'rgba(255,238,196,0)'); q.addColorStop(.6, 'rgba(24,20,44,0)'); q.addColorStop(1, 'rgba(24,20,44,.3)'); g.fillStyle = q; g.fillRect(-w, -H * 2, w * 2, H * 3); g.globalCompositeOperation = 'source-over';
  };
  Art.drawAct = (g, kind, type, f, H) => { const [w, h, im] = Art.actCell(kind, type, H), iw = im.naturalWidth / acts(kind, type); smooth(g); g.drawImage(im, iw * f, 0, iw, im.naturalHeight, -w / 2, -h, w, h); };
  /* The painted steps differ in height and lean by up to a tenth, which shows as a jerk at every change. Between two steps the picture is
     stretched and sheared a little about the feet, so that head and shoulders glide from one to the next. */
  const gaits = new WeakMap();
  function measure(im, cells) {
    const h = 96, w = Math.max(8, Math.round(im.naturalWidth / cells / im.naturalHeight * h)), v = document.createElement('canvas'); v.width = w * cells; v.height = h; const g = v.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, v.width, h);
    const a = g.getImageData(0, 0, v.width, h).data, out = [];
    for (let f = 0; f < cells; f++) {
      const rows = []; let all = 0; for (let y = 0; y < h; y++) { let n = 0; for (let x = f * w; x < f * w + w; x++) n += a[(y * v.width + x) * 4 + 3]; rows.push(n); all += n; }
      const at = q => { let n = 0; for (let y = 0; y < h; y++) { if (n + rows[y] >= all * q) return y + (all * q - n) / (rows[y] || 1); n += rows[y]; } return h; }, half = at(.4); let m = 0, n = 0;
      for (let y = 0; y < half; y++) for (let x = 0; x < w; x++) { const p = a[(y * v.width + f * w + x) * 4 + 3]; m += p * x; n += p; }
      out.push([1 - (at(.08) + at(.25)) / 2 / h, m / (n || 1) / h]); /* how high the shoulders are and where, in frame heights */
    }
    return out;
  }
  Art.measured = (im, type) => { if (!gaits.has(im)) gaits.set(im, measure(im, type.startsWith('guard') ? 9 : steps(type))); };
  Art.gait = function (c, im, beat, cells = 8, loop = cells) {
    let m = gaits.get(im); if (!m) gaits.set(im, m = measure(im, cells));
    const i = Math.floor(beat) % loop, q = beat - Math.floor(beat), o = m[i], n = m[(i + (q < .5 ? loop - 1 : 1)) % loop], z = Math.abs(q - .5), up = o[0] + (n[0] - o[0]) * z, x = o[1] + (n[1] - o[1]) * z, sy = Math.max(.92, Math.min(1.09, up / o[0]));
    c.transform(1, 0, Math.max(-.08, Math.min(.08, (o[1] - x) / o[0])), sy, 0, 0);
  };
  /* while many new pictures are being painted, a unit keeps its own last pose for a frame instead of borrowing somebody else's */
  R.ownPose = function (who, group, base, key, w, h, ax, ay, paint) {
    if (who._pose && !this.sprites.has(key) && this._made >= 3 && who._poseOf === group + this.scale) return who._pose;
    who._poseOf = group + this.scale; return who._pose = this.budget(base, key, w, h, ax, ay, paint);
  };
  function pose0(g, type, t, H) {
    const strip = walk(type);
    if (strip) { const n = steps(type), iw = strip.naturalWidth / n, [w, h] = cell(type, H); smooth(g); g.drawImage(strip, iw * (Math.floor(t * n + .01) % n), 0, iw, strip.naturalHeight, -w / 2, -h, w, h); return w; }
    const u = U[type], img = IMG[type], iw = img.naturalWidth, ih = img.naturalHeight, W = H * iw / ih, x = -W / 2;
    smooth(g);
    if (u.robe) { ripple(g, img, x, -H, W, H, u.robe, t, H * (type === 'devourer' ? .012 : .035), true); return W; }
    const [hip, strides] = u.legs, n = 26, low = H * (1 - hip);
    for (let i = 0; i < n; i++) {
      const q = i / n, up = Math.max(0, Math.sin(t * TAU + q * strides * TAU)) * u.lift * H;
      g.drawImage(img, iw * q, ih * hip, Math.min(iw / n + 1, iw - iw * q), ih * (1 - hip), x + W * q, -low - .2, W / n + .3, low - up);
    }
    g.drawImage(img, 0, 0, iw, ih * hip + 1, x, -H, W, H * hip + .4);
    return W;
  }
  Art.drawEnemy = function (c, type, t, opt) {
    if (!has(type)) return oldEnemy(c, type, t, opt);
    const H = U[type].h / oldScale(type), W = H * IMG[type].naturalWidth / IMG[type].naturalHeight;
    c.save(); c.translate(0, 14); if (!(opt && opt.bare)) Pen(c).ell(1, -1, W * .42, W * .13, '#0008'); pose0(c, type, t, H); c.restore();
  };
  Art.enemyIcon = function (g, type, size) {
    if (!has(type)) return oldEnemyIcon(g, type, size);
    const img = IMG[type], k = size * .96 / Math.max(img.naturalWidth, img.naturalHeight); smooth(g);
    g.drawImage(img, -img.naturalWidth * k / 2, -img.naturalHeight * k / 2, img.naturalWidth * k, img.naturalHeight * k);
  };

  const oldUnit = R.drawUnit;
  R.drawUnit = function (e, px, py, time) {
    if (!has(e.type)) return oldUnit.call(this, e, px, py, time);
    const c = this.c, k = this.scale / Art.TILE, type = e.type, H = U[type].h, W = H * IMG[type].naturalWidth / IMG[type].naturalHeight;
    /* he faces where he walks, measured on the land: a dragged map must not turn him round */
    const lx = (px - this.ox) / this.scale; if (e._lx === undefined || (this.foes && this.foes.get(e))) e._lx = lx; else if ((lx - e._lx) * (e._face || 1) >= 0) e._lx = lx; else if (Math.abs(lx - e._lx) > .2) { /* it has really turned back: a road that only wavers, as on a bridge, does not count */ e._face = lx < e._lx ? -1 : 1; e._lx = lx; }
    const face = e._face || 1, still = e.frozen > 0 || e.holdT > 0, stride = this.stride && this.stride(e), clock = this.simT === undefined ? time : this.simT;
    const strip = walk(type), N = strip ? steps(type) : 10, legs = N === 6 ? 2 : 1, foe = this.foes && this.foes.get(e);
    /* in a fight: gather, then the long step of the lunge */
    const beat = (((stride ? e.d * stride : clock * .8) + e.id * .37) * legs % 1) * N, f = e.frozen > 0 ? 0 : strip && foe ? (this.strikePhase(e) < .45 ? 1 : 0) : still && stride ? 2 : Math.floor(beat);
    const ice = e.frozen > 0, cold = !ice && e.chillT > 0, rage = e.boss && e.hp < e.maxHp * .4;
    /* a painted attack: four frames of wind-up, the blow as strikePhase passes .5, three to recover */
    /* a ball rolls by the road it has covered; in a fight it first comes to rest the right way up */
    const ball = !!strip && rolls(type); if (ball) { if (e._rd !== undefined && Math.abs(e.d - e._rd) < 1) e._roll += (e.d - e._rd) * Art.TILE / (H * .5) * face; else if (e._roll === undefined) e._roll = e.id * 1.7; e._rd = e.d; if (foe && !ice) { const full = Math.round(e._roll / TAU) * TAU, dt = Math.max(0, Math.min(.05, time - (e._rt || time))); e._roll += (full - e._roll) * Math.min(1, dt * 9); if (Math.abs(full - e._roll) < .06) e._roll = full; } e._rt = time; }
    const act = strip && foe && !ice && !(ball && e._roll % TAU) ? Art.actCell('x_', type, H) : null, sp = act ? this.strikePhase(e) : 0, af = !act ? 0 : acts('x_', type) > 8 ? (sp < .5 ? Math.floor(sp * 14) : sp < .62 ? 7 : Math.min(acts('x_', type) - 1, 8 + Math.floor((sp - .62) / .38 * (acts('x_', type) - 8)))) : (sp < .5 ? Math.floor(sp * 8) : sp < .64 ? 4 : Math.min(7, 5 + Math.floor((sp - .64) / .12)));
    const w = (act ? act[0] : strip ? cell(type, H)[0] : W) + 12, h = (act ? act[1] : H * (strip ? 1.06 : 1)) + 10;
    const sheet = act ? act[2] : strip, ph = act ? act[1] : H * 1.06, feet = strip && !e.def.fly && !e.def.drift && !(ball && !act) ? Art.soles(sheet, act ? acts('x_', type) : N, type)[act ? af : f] : null, rise = feet ? feet.mid * ph : 0;
    const img = this.ownPose(e, '' + rage + ice + cold + !!act, 'pu:' + type + rage + ice + cold + !!act, 'pu:' + type + ':' + (act ? 'x' + af : f) + rage + ice + cold, w, h, w / 2, h - 6, g => {
      const pose = act ? () => Art.drawAct(g, 'x_', type, af, H) : pose0;
      pose(g, type, f / N, H);
      /* lit a little brighter than painted, to stand clear of the road */
      if (strip) Art.finish(g, () => pose(g, type, f / N, H), w, H); else { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .34; pose(g, type, f / N, H); g.globalAlpha = 1; }
      if (ice) { /* turned to ice: the painting keeps its light and shade, the colour goes blue, frost whitens the top */
        g.globalCompositeOperation = 'color'; g.fillStyle = '#4fb4f0'; g.fillRect(-w, -h, w * 2, h * 2); g.globalCompositeOperation = 'screen'; const q = g.createLinearGradient(0, -H, 0, 0); q.addColorStop(0, '#d8f4ffb0'); q.addColorStop(.45, '#5ab8f060'); q.addColorStop(1, '#3a90d870'); g.fillStyle = q; g.fillRect(-w, -h, w * 2, h * 2);
        g.globalCompositeOperation = 'destination-in'; pose(g, type, f / N, H); g.globalCompositeOperation = 'source-over';
      }
      else if (cold) { /* rime creeps up from the feet */ g.globalCompositeOperation = 'source-atop'; const q = g.createLinearGradient(0, -H, 0, 0); q.addColorStop(0, '#d8f2ff30'); q.addColorStop(.55, '#a8dcfa58'); q.addColorStop(1, '#dff4ff98'); g.fillStyle = q; g.fillRect(-w, -h, w * 2, h * 2); }
      else if (rage) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,40,20,.24)'; g.fillRect(-w, -h, w * 2, h * 2); }
      if (feet) Art.stand(g, feet, ph);
    });
    if (type === 'swarm' || type === 'runner' || type === 'hound' || type === 'shard') py += ((e.id % 3) - 1) * 6.5 * k;
    const foot = py + 11 * k;
    if (e.def.fly) { c.fillStyle = 'rgba(0,0,0,.26)'; c.beginPath(); c.ellipse(px + 5 * k, foot + 26 * k, W * .2 * k, W * .08 * k, 0, 0, TAU); c.fill(); }
    else if (e.def.drift) Art.contact(c, px + 3 * k, foot + ((e._lift || 0) - 1) * k, W * .34 * k, W * .1 * k); /* its shadow stays on the road */
    else { const a = c.globalAlpha; c.globalAlpha = a * .72; Art.contact(c, px, foot - (2.2 + rise) * k, W * .5 * k, (W * .13 + rise * .5) * k); c.globalAlpha = a; }
    if (this.iceBack) this.iceBack(e, px, foot, W, k);
    const side = round(type) && !act || ball && !act ? 1 : e._b ? Art.side(e._b) : face; e._side = side; if (this.shadowOf && !e.def.fly) this.shadowOf(img, px + (e._lift || 0) * .6 * k, foot + ((e._lift || 0) - 1.5 - rise * .8) * k, side, -w / 2 * k, -(h - 6) * k, w * k, h * k);
    c.save(); c.translate(px, foot); c.scale(side, 1); if (ball && !act) { const mid = H * .53 * k; c.translate(0, -mid + H * (type === 'runner' ? .085 : .055) * k); /* the spikes touch the road */ c.rotate(e._roll); c.drawImage(img, -w / 2 * k, mid - (h - 6) * k, w * k, h * k); c.rotate(-e._roll); const r = H * .345 * k; c.drawImage(sunlight(), -r, -r, r * 2, r * 2); } else { if (strip && !act && !foe && !still) Art.gait(c, strip, beat, N); c.drawImage(img, -w / 2 * k, -(h - 6) * k, w * k, h * k); } c.restore();
if (ice && this.iceFront) this.iceFront(e, px, foot, W, k);
  };

  /* ---------- the rift opens on a ruined platform; the gate is the citadel itself ---------- */
  function vortex(c, x, y, rx, ry, t, n) {
    c.save(); c.translate(x, y); c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, '#f4e4ff'); g.addColorStop(.25, '#a24dff'); g.addColorStop(.7, '#3a0f78'); g.addColorStop(1, '#14042ce0'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const a = t * TAU + i * TAU / n; c.strokeStyle = i % 2 ? '#c98bff' : '#7a35e8'; c.lineWidth = rx * .1; c.globalAlpha = .75; c.beginPath(); for (let j = 0; j <= 10; j++) { const q = j / 10, b = a + q * 3.4, r = rx * (1 - q * .92); c[j ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); } c.stroke(); }
    c.restore();
  }
  /* the citadel stands a little up and to the right of the road's last point, so that the road ends at its steps (also "castle" in tools/world/*.json) */
  const GATE = R.gateShift = [.2, -.36];
  const FIRES = [[], [[-21, -34, .8]], [[-21, -36, 1.1], [20, -40, .9], [2, -52, 1.2], [-8, 4, .7]]];
  const oldPortal = R.drawPortal;
  R.drawPortal = function (time) {
    if (!has('plot') || !has('gate')) return oldPortal.call(this, time);
    const c = this.c, k = this.scale / Art.TILE, MAP = OMW.MAP, a = MAP.way[0][1], fit = (v, lo, hi) => (MAP.big ? v : Math.max(lo * k, Math.min(hi, v))), gz = MAP.big ? 1.5 : 1;
    const f = Math.floor(time / 3 % 1 * 24), hp = this.hpFrac === undefined ? 1 : this.hpFrac, st = hp > .66 ? 0 : hp > .33 ? 1 : 2, gf = Math.floor(time % 1 * 8);
    const W = 66, H = W * IMG.plot.naturalHeight / IMG.plot.naturalWidth;
    const swirl = Art.img('z_portal'), pf = swirl ? Math.floor(time * 9) % 7 : f;
    const gateway = key => this.budget('prift', key, 88, 94, 44, 80, g => {
      const im = Art.img('rift');
      if (im) { /* a standing stone gate; the storm inside it turns */
        const w = 78, h = w * im.naturalHeight / im.naturalWidth, x = -w / 2, y = 12 - h, cx = x + w * .499, cy = y + h * .552, rx = w * .256, ry = h * .335;
        smooth(g); Pen(g).ell(1, 7, w * .5, 9, '#0008'); /* the opening is cut clear: the storm turns behind the arch */
        g.save(); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.clip(); g.fillStyle = '#17102a'; g.fillRect(x, y, w, h); if (swirl) { const iw = swirl.naturalWidth / 7; g.drawImage(swirl, iw * pf, 0, iw, swirl.naturalHeight, cx - rx * 1.12, cy - ry * 1.1, rx * 2.24, ry * 2.2); } else { g.globalAlpha = .8; vortex(g, cx, cy, rx, ry, f / 24, 5); } g.restore(); g.drawImage(im, x, y, w, h); return;
      }
      smooth(g); const x = -W / 2, y = 10 - H, t = f / 24;
      vortex(g, x + W * .635, y + H * .245, W * .13, H * .17, t, 3); g.drawImage(IMG.plot, x, y, W, H); vortex(g, x + W * .52, y + H * .565, W * .225, H * .125, t, 4);
    });
    const open = (at, ox = 0) => {
      const rx = fit(this.sx(ox, at), 32, this.W - 34 * k) - 2 * k, ry = fit(this.sy(ox, at), 62, this.H - 14 * k) + 6 * k;
      c.drawImage(gateway('prift' + pf), rx - 44 * k, ry - 80 * k, 88 * k, 94 * k);
      c.globalCompositeOperation = 'lighter'; this.blob('#8a3cff', rx, ry - 26 * k, (42 + Math.sin(time * 2.2) * 5) * k, .42);
      for (let i = 0; i < 6; i++) { const q = (time * .45 + i / 6) % 1; this.blob('#c98bff', rx + Math.sin(i * 9 + q * 5) * 15 * k, ry - (18 + q * 44) * k, 4 * (1 - q) * k, 1 - q); }
      c.globalCompositeOperation = 'source-over';
    };
    open(a); if (MAP.rift2()) open(MAP.side.at[1], MAP.riftX()); /* the second one glows from the start too, though nobody comes out of it yet (the player's wish: no dark hole) */

    const own = IMG['gate_' + MAP.id], castle = own || IMG.gate, GW = 72, GH = GW * castle.naturalHeight / castle.naturalWidth; /* own: set into this map's ground by tools/gate.py */
    const gate = this.budget('pgate' + st, 'pgate' + st + gf + (own ? MAP.id : gz > 1 ? 'b' : ''), 96 * gz, 112 * gz, 48 * gz, 98 * gz, g => {
      g.scale(gz, gz);
      const p = Pen(g); if (!own) p.ell(2, 3, GW * .5, GW * .16, '#0008');
      const v = document.createElement('canvas'), z = g.getTransform().a; v.width = Math.ceil(GW * z); v.height = Math.ceil(GH * z);
      const q = v.getContext('2d'); smooth(q); q.scale(z, z); q.drawImage(castle, 0, 0, GW, GH);
      if (st) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = st === 1 ? 'rgba(20,8,4,.22)' : 'rgba(40,8,2,.45)'; q.fillRect(0, 0, GW, GH); }
      g.drawImage(v, -GW / 2, 8 - GH, GW, GH);
      if (st && !Art.img('z_burn')) for (const [x, y, s] of FIRES[st]) OMW.flame(p, x, y, 9 * s, 22 * s, ['#e8381a', '#ff9a1f', '#ffe9a0'], (gf / 8 + x * .13 + 9) % 1);
    });
    for (const [ex, z] of MAP.ends()) {
    const gx = fit(this.sx(ex, z), 38, this.W - 38 * k) + (own ? GATE[0] * this.scale : 0), gy = fit(this.sy(ex, z), 78, this.H - 21 * k) + 10 * k + (own ? GATE[1] * this.scale : 0);
    c.globalCompositeOperation = 'lighter'; this.blob(st === 2 ? '#ff3a2a' : '#ffb45a', gx, gy - 24 * k, 50 * k, st === 2 ? .5 : .22); c.globalCompositeOperation = 'source-over';
    c.drawImage(gate, gx - 48 * k * gz, gy - 98 * k * gz, 96 * k * gz, 112 * k * gz);
    /* a wounded citadel burns in real, painted fire: one of the two flames on every picture of the sheet, each melting into the next */
    const burn = st && Art.img('z_burn'); if (burn) { const iw = burn.naturalWidth / 7, u = k * gz, was = c.globalAlpha;
      FIRES[st].forEach(([x, y, s], i) => { const at = (time * 9 + i * 2.6) % 7, n = Math.floor(at), m = at - n, [sx, sy, sw, sh] = i % 2 ? [152, 118, 136, 134] : [26, 164, 120, 152], h = 25 * s * u, w = h * sw / sh, X = gx + x * u, Y = gy + (y + 3) * u; c.globalCompositeOperation = 'lighter'; this.blob('#ff7a2a', X, Y - h * .35, h * .8, .34 + .06 * Math.sin(time * 7 + i)); c.globalCompositeOperation = 'source-over';
        c.globalAlpha = was * (1 - m * m * .8); c.drawImage(burn, iw * n + sx, sy, sw, sh, X - w / 2, Y - h, w, h); c.globalAlpha = was * m * (2 - m); c.drawImage(burn, iw * ((n + 1) % 7) + sx, sy, sw, sh, X - w / 2, Y - h, w, h); c.globalAlpha = was; }); }
    }
  };

  /* ---------- portraits, menu scene, end of run ---------- */
  const oldPortrait = Art.portrait;
  Art.portrait = id => (has('p_' + id) ? IMG['p_' + id].src : oldPortrait(id));

  const oldKey = Art.keyart;
  Art.keyart = function (c, W, H) {
    const img = Art.img('menu'); if (!img) return oldKey(c, W, H);
    const iw = img.naturalWidth, ih = img.naturalHeight; smooth(c);
    if (H > W) { const s = Math.max(W / iw, H / ih); c.drawImage(img, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s); }
    else {
      /* a wide screen shows the burning castle, with the scene's own foreground laid along the bottom */
      const s = W / iw; c.fillStyle = '#081015'; c.fillRect(0, 0, W, H); c.drawImage(img, 0, -ih * s * .008, iw * s, ih * s);
      const f = document.createElement('canvas'); f.width = W; f.height = H; const g = f.getContext('2d'), z = s * .52; smooth(g);
      g.drawImage(img, 0, H - ih * z, iw * z, ih * z); 
      /* mirrored for the right half, melting into the left one */
      const f2 = document.createElement('canvas'); f2.width = W; f2.height = H; const g2 = f2.getContext('2d'); smooth(g2); g2.translate(W, 0); g2.scale(-1, 1); g2.drawImage(img, 0, H - ih * z, iw * z, ih * z);
      const melt = (q, x0, x1) => { q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-in'; const l = q.createLinearGradient(x0, 0, x1, 0); l.addColorStop(0, '#0000'); l.addColorStop(1, '#000'); q.fillStyle = l; q.fillRect(0, 0, W, H); };
      melt(g2, W * .485, W * .6); melt(g, W * .515, W * .4); g.globalCompositeOperation = 'source-over'; g.drawImage(f2, 0, 0);
      g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(0, H * .56, 0, H * .8); m.addColorStop(0, '#0000'); m.addColorStop(1, '#000'); g.fillStyle = m; g.fillRect(0, 0, W, H);
      c.drawImage(f, 0, 0);
    }
  };
})();
