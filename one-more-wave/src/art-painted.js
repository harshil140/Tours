'use strict';
/* === painted art === towers, enemies, bosses, portraits and menu scene from the images in src/painted
   (cut by tools/slice.py, embedded by build.js as OMW_PAINT). Still paintings are brought to life here:
   legs lift, flames and robes sway, weapons turn to aim. Anything missing falls back to the drawn art. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { Pen, TOWERS } = OMW;
  const IMG = {};
  for (const [name, src] of Object.entries(globalThis.OMW_PAINT || {})) { const i = new Image(); i.src = src; IMG[name] = i; }
  const has = n => IMG[n] && IMG[n].naturalWidth > 0;
  Art.img = n => (has(n) ? IMG[n] : null);
  const smooth = g => { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; };

  /* ---------- towers ----------
     w: width in board units; m: height of the business end, as a fraction from the top;
     sway: the part above this fraction ripples like flame or cloth; glow: colour of its pulse;
     gun: [width, how it turns] for towers whose weapon is a separate painting */
  const T = {
    ballista: { w: 39, m: .2, gun: [31, 'turn'] }, inferno: { w: 37, m: .14, sway: .27, glow: '#ff7a1f' }, frost: { w: 37, m: .15, glow: '#7fd8ff' },
    venom: { w: 38, m: .16, sway: .15, glow: '#8ee04a' }, tesla: { w: 37, m: .12, glow: '#a86aff' }, mortar: { w: 44, m: .22, gun: [27, 'flip'] },
    chronos: { w: 36, m: .36, glow: '#6ef2d0' }, midas: { w: 41, m: .22, sway: .13, glow: '#ffd24a' }, parasite: { w: 41, m: .17, gun: [28, 'turn'] },
    reactor: { w: 41, m: .28, glow: '#4ac8ff' }, barracks: { w: 43, m: .3 }, mirror: { w: 40, m: .27, gun: [27, 'turn'] },
    gale: { w: 39, m: .2, sway: .36, glow: '#7ff0d8' }, bone: { w: 37, m: .24, glow: '#b8a8ff' },
    plaguefire: { w: 40, m: .24, sway: .34, glow: '#b8f02a' }, thunderstorm: { w: 40, m: .14, sway: .2, glow: '#8fa4ff' }, goldcannon: { w: 48, m: .22, gun: [33, 'turn'] },
    overload: { w: 46, m: .12, glow: '#d06bff' }, frozeninfection: { w: 45, m: .17, gun: [29, 'turn'] }, royalguard: { w: 50, m: .3, sway: .14 },
    prism: { w: 41, m: .17, glow: '#e8d8ff' }, cyclone: { w: 43, m: .16, sway: .4, glow: '#ff7a1f' }, plaguecrypt: { w: 45, m: .24, glow: '#9ae83a' }
  };
  const FOOT = 18; /* the front stone rests this far below the middle of the tile */
  const height = type => T[type].w * IMG[type].naturalHeight / IMG[type].naturalWidth;
  const painted = type => T[type] && has(type) && (!T[type].gun || has('w_' + type));
  Art.hasGun = type => !!(T[type] && T[type].gun && painted(type));
  Art.muzzleOf = type => (painted(type) ? height(type) * (1 - T[type].m) - FOOT : 0);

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
  function towerBody(g, type, t, tier) {
    const d = T[type], img = IMG[type], h = height(type), sc = 1 + Math.min(4, tier) * .018, w = d.w * sc, hh = h * sc;
    smooth(g);
    Pen(g).ell(2, FOOT - 5, w * .52, w * .2, '#0007');
    if (d.sway) ripple(g, img, -w / 2, FOOT - hh, w, hh, d.sway, t, type === 'gale' ? 1.1 : type === 'cyclone' ? 2.4 : 1.7);
    else g.drawImage(img, -w / 2, FOOT - hh, w, hh);
  }
  function pips(g, type, tier) {
    const p = Pen(g), n = Math.min(4, tier);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 6; p.poly([[x, 15.5], [x + 2.8, 18.4], [x, 21.3], [x - 2.8, 18.4]], '#ffd86b', '#1a0f08', 1.2); }
  }
  /* the weapon alone, pointing along angle a; mirrored rather than hung upside down */
  function gun(g, type, a, kick) {
    const [w, how] = T[type].gun, img = IMG['w_' + type], h = w * img.naturalHeight / img.naturalWidth, left = Math.cos(a) < 0;
    smooth(g);
    if (how === 'flip') { g.scale(left ? -1 : 1, 1); g.translate(-kick * 2.4, kick * 2.6); g.drawImage(img, -w * .5, -h * .55, w, h); return; }
    g.rotate(a); if (left) g.scale(1, -1);
    g.translate(-kick * 5, 0); g.drawImage(img, -w * .44, -h / 2, w, h);
  }

  const vector = Art.drawTower;
  Art.drawTower = function (c, type, a, t, tier, noBase) {
    if (!painted(type)) return vector(c, type, a, t, tier, noBase);
    c.save(); towerBody(c, type, t, tier || 0);
    if (T[type].gun) { c.save(); c.translate(0, -Art.muzzleOf(type)); gun(c, type, a, 0); c.restore(); }
    pips(c, type, tier || 0); c.restore();
  };
  const vectorIcon = Art.towerIcon;
  Art.towerIcon = function (g, type, size) {
    if (!painted(type)) return vectorIcon(g, type, size);
    const h = height(type) + (T[type].gun ? 9 : 0), k = size * .97 / Math.max(h, T[type].w);
    g.scale(k, k); g.translate(0, h / 2 - FOOT); Art.drawTower(g, type, -.35, .1, 0);
  };

  const oldTowerAt = R.drawTowerAt;
  R.drawTowerAt = function (t, type, angle, anim, time, tier) {
    if (!painted(type)) return oldTowerAt.call(this, t, type, angle, anim, time, tier);
    const c = this.c, k = this.scale / Art.TILE, d = T[type], lv = Math.min(4, tier || 0), px = this.sx(t.x, t.y), py = this.sy(t.x, t.y);
    const frame = d.sway ? Math.floor((time * .9 % 1) * 10) : 0;
    const img = this.budget('pt:' + type + lv, 'pt:' + type + lv + ':' + frame, 76, 96, 38, 72, g => { towerBody(g, type, frame / 10, lv); pips(g, type, lv); });
    c.drawImage(img, px - 38 * k, py - 72 * k, 76 * k, 96 * k);
    const up = Art.muzzleOf(type);
    if (d.gun) {
      /* the barrel swings round instead of snapping */
      let a = angle;
      if (t.id !== undefined) {
        const was = t === this._ghost ? undefined : (this.aims || (this.aims = new Map())).get(t.id);
        if (was !== undefined) { const turn = Math.atan2(Math.sin(angle - was), Math.cos(angle - was)); a = was + turn * .22; }
        this.aims.set(t.id, a);
      }
      c.save(); c.translate(px, py - up * k); c.scale(k, k); gun(c, type, a, this._kick || 0); c.restore();
    } else if (d.glow) {
      const a = .2 + Math.sin(time * 2.6) * .08;
      c.globalCompositeOperation = 'lighter'; this.blob(d.glow, px, py - up * k, 15 * k, a); c.globalCompositeOperation = 'source-over';
    }
  };

  /* ---------- enemies ---------- h: height on the board; legs: hip line and how many strides fit across the feet;
     robe: hem line that billows instead of stepping */
  const U = {
    grunt: { h: 33, legs: [.62, 1.1], lift: .1 }, runner: { h: 25, legs: [.5, 1.7], lift: .2 }, tank: { h: 36, legs: [.66, 1], lift: .08 },
    swarm: { h: 18, legs: [.45, 2.4], lift: .22 }, regen: { h: 38, legs: [.68, 1.1], lift: .09 }, shield: { h: 36, legs: [.66, 1.1], lift: .09 },
    splitter: { h: 36, legs: [.72, 1], lift: .08 }, shard: { h: 18, legs: [.45, 2.4], lift: .22 }, support: { h: 41, robe: .62 },
    colossus: { h: 74, legs: [.66, 1], lift: .06 }, brood: { h: 64, legs: [.5, 2.4], lift: .12 }, shade: { h: 82, robe: .45 }, devourer: { h: 70, robe: .8 }
  };
  const oldEnemy = Art.drawEnemy, oldEnemyIcon = Art.enemyIcon, oldScale = Art.unitScale, oldHeight = Art.unitHeight;
  Art.unitHeight = t => (has(t) && U[t] ? U[t].h : oldHeight(t));

  /* one pose of the walk, feet at y = 0 */
  function pose(g, type, t, H) {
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
    c.save(); c.translate(0, 14); Pen(c).ell(1, -1, W * .42, W * .13, '#0008'); pose(c, type, t, H); c.restore();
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
    if (e._lx !== undefined && Math.abs(px - e._lx) > .15) e._face = px < e._lx ? -1 : 1;
    e._lx = px;
    const face = e._face || 1, still = e.frozen > 0 || e.holdT > 0, stride = this.stride && this.stride(e), clock = this.simT === undefined ? time : this.simT;
    const f = e.frozen > 0 ? 0 : still && stride ? 2 : Math.floor((((stride ? e.d * stride : clock * .8) + e.id * .37) % 1) * 10);
    const ice = e.frozen > 0, rage = e.boss && e.hp < e.maxHp * .4, w = W + 12, h = H + 10;
    const img = this.budget('pu:' + type + rage + ice, 'pu:' + type + ':' + f + rage + ice, w, h, w / 2, H + 4, g => {
      pose(g, type, f / 10, H);
      /* lit a little brighter than painted, to stand clear of the road */
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = .34; pose(g, type, f / 10, H); g.globalAlpha = 1;
      if (ice) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(150,220,255,.6)'; g.fillRect(-w, -h, w * 2, h * 2); }
      else if (rage) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,40,20,.24)'; g.fillRect(-w, -h, w * 2, h * 2); }
    });
    if (type === 'swarm' || type === 'runner' || type === 'shard') py += ((e.id % 3) - 1) * 6.5 * k;
    const foot = py + 11 * k;
    c.fillStyle = 'rgba(0,0,0,.42)'; c.beginPath(); c.ellipse(px, foot - k, W * .4 * k, W * .13 * k, 0, 0, TAU); c.fill();
    c.save(); c.translate(px, foot); c.scale(face, 1); c.drawImage(img, -w / 2 * k, -(H + 4) * k, w * k, h * k); c.restore();
    /* shards of ice grip the feet */
    if (ice) { const p = Pen(c), z = Math.max(.6, W / 34); c.save(); c.translate(px, foot + k); c.scale(k * z, k * z); for (const [x, y, w2, h2, tilt] of [[-13, 0, 3, 13, -4], [12, 0, 3.2, 15, 4], [-6, 2, 2.6, 9, -2], [5, 3, 2.8, 10, 1]]) OMW.crystal(p, x, y, w2, h2, tilt, '#a8e4ff'); c.restore(); }
  };

  /* ---------- soldiers: the knight in the citadel's colours ---------- */
  const oldSoldier = R.drawSoldier;
  R.drawSoldier = function (m, X, Y, time) {
    if (!has('shield')) return oldSoldier.call(this, m, X, Y, time);
    const c = this.c, k = this.scale / Art.TILE, H = m.gold ? 31 : 28, img = IMG.shield, W = H * img.naturalWidth / img.naturalHeight, px = X(m.x, m.y), py = Y(m.x, m.y) + 9 * k;
    const f = m.moving ? Math.floor((time * 1.9 + m.x) % 1 * 10) : 0, w = W + 8, h = H + 8;
    const cut = this.budget('ps' + !!m.gold, 'ps' + !!m.gold + f, w, h, w / 2, H + 3, g => {
      if (m.moving) pose(g, 'shield', f / 10, H); else { smooth(g); g.drawImage(img, -W / 2, -H, W, H); }
      g.globalCompositeOperation = 'color'; g.fillStyle = m.gold ? '#e0a020' : '#c8382c'; g.globalAlpha = m.gold ? .8 : .62; g.fillRect(-w, -h, w * 2, h * 2);
      g.globalCompositeOperation = 'soft-light'; g.fillStyle = '#ffffff'; g.globalAlpha = .55; g.fillRect(-w, -h, w * 2, h * 2);
      g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; if (m.moving) return maskPose(g, 'shield', f / 10, H, w, h); g.drawImage(img, -W / 2, -H, W, H);
    });
    /* raise, then thrust */
    const s = m.swing > 0 ? 1 - m.swing / .22 : -1, jab = s < 0 ? 0 : s < .4 ? -s * 6 : (1 - s) * 10, tilt = s < 0 ? 0 : s < .4 ? -s * .5 : (1 - s) * .36;
    c.fillStyle = m.gold ? 'rgba(255,200,70,.4)' : 'rgba(110,190,255,.36)'; c.beginPath(); c.ellipse(px, py - k, W * .44 * k, W * .17 * k, 0, 0, TAU); c.fill();
    c.save(); c.translate(px + m.face * jab * k, py); c.scale(m.face, 1); c.rotate(tilt); c.drawImage(cut, -w / 2 * k, -(H + 3) * k, w * k, h * k); c.restore();
    if (m.hp < .999) { const b = 16 * k, y = py - (H + 5) * k; c.fillStyle = '#000c'; c.fillRect(px - b / 2 - 1, y - 1, b + 2, 2.6 * k + 2); c.fillStyle = m.hp < .4 ? '#ffb04a' : '#6ab8ff'; c.fillRect(px - b / 2, y, b * Math.max(0, m.hp), 2.6 * k); }
  };
  /* tints spill into empty pixels, so trim back to the pose itself */
  function maskPose(g, type, t, H, w, h) {
    const v = document.createElement('canvas'), z = g.getTransform().a; v.width = g.canvas.width; v.height = g.canvas.height;
    const q = v.getContext('2d'); q.scale(z, z); q.translate(w / 2, H + 3); pose(q, type, t, H); g.drawImage(v, -w / 2, -H - 3, w, h);
  }

  /* ---------- the rift opens on a ruined platform; the gate is the citadel itself ---------- */
  function vortex(c, x, y, rx, ry, t, n) {
    c.save(); c.translate(x, y); c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, '#f4e4ff'); g.addColorStop(.25, '#a24dff'); g.addColorStop(.7, '#3a0f78'); g.addColorStop(1, '#14042ce0'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const a = t * TAU + i * TAU / n; c.strokeStyle = i % 2 ? '#c98bff' : '#7a35e8'; c.lineWidth = rx * .1; c.globalAlpha = .75; c.beginPath(); for (let j = 0; j <= 10; j++) { const q = j / 10, b = a + q * 3.4, r = rx * (1 - q * .92); c[j ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); } c.stroke(); }
    c.restore();
  }
  const oldPortal = R.drawPortal;
  R.drawPortal = function (time) {
    if (!has('plot') || !has('royalguard')) return oldPortal.call(this, time);
    const c = this.c, k = this.scale / Art.TILE, MAP = OMW.MAP, a = MAP.way[0][1], z = MAP.way[MAP.way.length - 1][1], fit = (v, lo, hi) => Math.max(lo * k, Math.min(hi, v));
    const f = Math.floor(time / 3 % 1 * 24), hp = this.hpFrac === undefined ? 1 : this.hpFrac, st = hp > .66 ? 0 : hp > .33 ? 1 : 2, gf = Math.floor(time % 1 * 8);
    const W = 66, H = W * IMG.plot.naturalHeight / IMG.plot.naturalWidth;
    const rift = this.budget('prift', 'prift' + f, 88, 94, 44, 80, g => {
      smooth(g); const x = -W / 2, y = 10 - H, t = f / 24;
      vortex(g, x + W * .635, y + H * .245, W * .13, H * .17, t, 3); g.drawImage(IMG.plot, x, y, W, H); vortex(g, x + W * .52, y + H * .565, W * .225, H * .125, t, 4);
    });
    const rx = fit(this.sx(0, a), 32, this.W - 34 * k) - 2 * k, ry = fit(this.sy(0, a), 62, this.H - 14 * k) + 6 * k;
    c.drawImage(rift, rx - 44 * k, ry - 80 * k, 88 * k, 94 * k);
    c.globalCompositeOperation = 'lighter'; this.blob('#8a3cff', rx, ry - 26 * k, (42 + Math.sin(time * 2.2) * 5) * k, .42);
    for (let i = 0; i < 6; i++) { const q = (time * .45 + i / 6) % 1; this.blob('#c98bff', rx + Math.sin(i * 9 + q * 5) * 15 * k, ry - (18 + q * 44) * k, 4 * (1 - q) * k, 1 - q); }
    c.globalCompositeOperation = 'source-over';

    const GW = 72, GH = GW * IMG.royalguard.naturalHeight / IMG.royalguard.naturalWidth;
    const gate = this.budget('pgate' + st, 'pgate' + st + gf, 96, 112, 48, 98, g => {
      const p = Pen(g); p.ell(2, 3, GW * .5, GW * .16, '#0008'); 
      const v = document.createElement('canvas'), z = g.getTransform().a; v.width = Math.ceil(GW * z); v.height = Math.ceil(GH * z);
      const q = v.getContext('2d'); smooth(q); q.scale(z, z); q.drawImage(IMG.royalguard, 0, 0, GW, GH);
      if (st) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = st === 1 ? 'rgba(20,8,4,.22)' : 'rgba(40,8,2,.45)'; q.fillRect(0, 0, GW, GH); }
      g.drawImage(v, -GW / 2, 8 - GH, GW, GH);
      if (st) for (const [x, y, s] of st === 1 ? [[-21, -34, .8]] : [[-21, -36, 1.1], [20, -40, .9], [2, -52, 1.2], [-8, 4, .7]]) OMW.flame(p, x, y, 9 * s, 22 * s, ['#e8381a', '#ff9a1f', '#ffe9a0'], (gf / 8 + x * .13 + 9) % 1);
    });
    const gx = fit(this.sx(MAP.cols - .5, z), 38, this.W - 38 * k), gy = fit(this.sy(MAP.cols - .5, z), 78, this.H - 21 * k) + 10 * k;
    c.globalCompositeOperation = 'lighter'; this.blob(st === 2 ? '#ff3a2a' : '#ffb45a', gx, gy - 24 * k, 50 * k, st === 2 ? .5 : .22); c.globalCompositeOperation = 'source-over';
    c.drawImage(gate, gx - 48 * k, gy - 98 * k, 96 * k, 112 * k);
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
