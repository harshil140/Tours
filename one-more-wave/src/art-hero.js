'use strict';
/* === the commander on the field === drawn from a walk strip dyed in the commander's colour. A painted hero is used as soon
   as it exists: src/painted/h_<id>.webp (eight walking frames) and h_<id>_atk.webp (eight attack frames), facing right. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, img = n => Art.img(n);
  const BASE = { alchemist: 'a_archer', tempest: 'a_archer', necromancer: 'a_archer' }, TALL = 40;

  /* turn only the cloth to the commander's colour; steel, leather and skin stay as painted */
  const dyed = {};
  function strip(id) {
    const own = img('h_' + id); if (own) return own;
    if (dyed[id]) return dyed[id];
    const im = img(BASE[id] || 'a_guard'); if (!im) return null;
    const v = document.createElement('canvas'), w = v.width = v.naturalWidth = im.naturalWidth, h = v.height = v.naturalHeight = im.naturalHeight, g = v.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    const col = OMW.COMMANDERS[id].color, to = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16) / 255), px = g.getImageData(0, 0, w, h), d = px.data, green = !!BASE[id];
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], e = d[i + 1], b = d[i + 2], hi = Math.max(r, e, b), lo = Math.min(r, e, b); if (d[i + 3] < 8 || hi < 30) continue;
      if (green ? e >= r * .84 && e > b * 1.3 : b > r * 1.12 && b >= e && (hi - lo) / hi > .16) { const l = Math.min(1, hi / 255 * 1.75); for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, 255 * l * (to[j] * .86 + .05)); }
    }
    g.putImageData(px, 0, 0); return (dyed[id] = v);
  }

  const squads = R.squads;
  R.squads = function (sim, run) {
    const h = sim.hero;
    if (!h || h.dead || !strip(h.id)) return squads.call(this, sim, run);
    this.hero = h;
    const list = squads.call(this, sim, run);
    if (h.engaged && h.target && this.foes && !this.foes.has(h.target)) this.foes.set(h.target, h);
    list.push(h); return list.sort((a, b) => this.sy(a.x, a.y) - this.sy(b.x, b.y));
  };
  const soldier = R.drawSoldier;
  R.drawSoldier = function (m, X, Y, time) {
    if (!m.hero) return soldier.call(this, m, X, Y, time);
    const c = this.c, k = this.scale / Art.TILE, col = OMW.COMMANDERS[m.id].color, walk = strip(m.id), atk = img('h_' + m.id + '_atk');
    const dt = m._at === undefined ? 0 : Math.max(0, Math.min(.05, time - m._at)); m._at = time;
    if (m.swing > 0 && !(m._was > 0)) m._blow = 0; m._was = m.swing;
    if (m._blow !== undefined) { m._blow += dt; if (m._blow > .42) m._blow = undefined; }
    const b = m._blow, im = b !== undefined && atk ? atk : walk, f = b !== undefined ? (atk ? Math.min(7, Math.floor(b / .42 * 8)) : b < .12 ? 1 : 0) : m.moving ? Math.floor(time * 13 % 8) : 6;
    const H = TALL, iw = im.naturalWidth / 8, W = H * iw / im.naturalHeight, w = W + 8, h = H + 8, px = X(m.x, m.y), py = Y(m.x, m.y) + 10 * k;
    const pic = this.budget('hero' + m.id, 'hero' + m.id + (im === atk) + f, w, h, w / 2, H + 4, g => {
      const draw = () => g.drawImage(im, iw * f, 0, iw, im.naturalHeight, -W / 2, -H, W, H); g.imageSmoothingQuality = 'high'; draw(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .18; draw();
    });
    /* his own ring of light, brighter while he waits for an order */
    const lit = this.heroLit, pulse = .5 + .5 * Math.sin(time * (lit ? 8 : 2.4));
    c.globalCompositeOperation = 'lighter'; this.blob(col, px, py, (24 + pulse * 3) * k, lit ? .75 : .42); c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgba(0,0,0,.42)'; c.beginPath(); c.ellipse(px, py, W * .32 * k, W * .11 * k, 0, 0, TAU); c.fill();
    c.strokeStyle = '#1a0f08'; c.lineWidth = 3.4 * k; c.beginPath(); c.ellipse(px, py, 17 * k, 6.6 * k, 0, 0, TAU); c.stroke(); c.strokeStyle = lit ? '#ffffff' : '#ffd86b'; c.lineWidth = 1.7 * k; c.stroke();
    const jab = b === undefined || m.shot || atk ? 0 : b < .12 ? -b * 34 : 9 * (1 - (b - .12) / .3), lean = b === undefined || atk ? 0 : m.shot ? -.08 : b < .12 ? -b * 1.6 : .2 * (1 - (b - .12) / .3), breathe = m.moving ? 1 : 1 + Math.sin(time * 2.6) * .016;
    c.save(); c.translate(px + m.face * jab * k, py + 1.5 * k); c.scale(m.face, breathe); c.rotate(lean); c.drawImage(pic, -w / 2 * k, -(H + 4) * k, w * k, h * k); c.restore();
    const cut = img('v_slash');
    if (cut && !m.shot && !atk && b > .12) { const q = (b - .12) / .3; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - q; c.translate(px + m.face * (20 + q * 5) * k, py - 18 * k); c.scale(m.face, 1); c.rotate(-1 + q * 1.7); c.drawImage(cut, -21 * k, -10 * k, 42 * k, 18 * k); c.restore(); }
    const bw = 26 * k, y = py - (H + 5) * k; c.fillStyle = '#120a06'; c.fillRect(px - bw / 2 - 1.5, y - 1.5, bw + 3, 3.4 * k + 3); c.fillStyle = '#c99a4e'; c.fillRect(px - bw / 2 - .5, y - .5, bw + 1, 3.4 * k + 1); c.fillStyle = '#1a1420'; c.fillRect(px - bw / 2, y, bw, 3.4 * k); c.fillStyle = m.hp < .35 ? '#ff6a4a' : '#7be05a'; c.fillRect(px - bw / 2, y, bw * Math.max(0, m.hp), 3.4 * k);
    const crown = img('u_crown'); if (crown) { const cw = 11 * k, ch = cw * crown.naturalHeight / crown.naturalWidth; c.drawImage(crown, px - cw / 2, y - ch - 1.5 * k + Math.sin(time * 2.4) * k, cw, ch); }
  };
  /* is a tap on the hero? (css pixels on the board) */
  R.onHero = function (px, py) { const h = this.hero; if (!h || h.dead) return false; const x = this.sx(h.x, h.y) + this.pan.x, y = this.sy(h.x, h.y) + this.pan.y - 8 * this.scale / Art.TILE; return Math.abs(px - x) < Math.max(20, this.scale * .45) && Math.abs(py - y) < Math.max(24, this.scale * .6); };
  /* the exact spot on the board under a css pixel */
  R.worldAt = function (px, py) { const u = (px - this.pan.x - this.ox) / this.scale - .5, v = (py - this.pan.y - this.oy) / this.scale - .5; return this.portrait ? { x: v, y: u } : { x: u, y: v }; };

  /* powers: the painted emblem crashes down (or swells round the hero) inside a ring of light */
  const consume = R.consume;
  R.consume = function (sim) {
    for (const f of sim.fxq) {
      if (f.k === 'hero') { (this.feats || (this.feats = [])).push({ f, t: 0 }); if (this.opts.shake) this.shake = Math.max(this.shake, f.aim ? 6 : 3); this.burst(f.x, f.y, f.c, 26, 3.2, .09); this._shoutAt = this.time; this._shout = { x: f.x, y: f.y - 1.5, col: f.c, word: f.name.toUpperCase(), tilt: 0 }; OMW.Audio.play(f.aim ? 'smite' : 'chain'); }
      else if (f.k === 'heroshot') { (this.darts || (this.darts = [])).push({ f, t: 0 }); }
    }
    return consume.apply(this, arguments);
  };
  const DART = { alchemist: 'f_goo', tempest: 'f_wind', necromancer: 'f_bolt' };
  const impacts = R.drawImpacts;
  R.drawImpacts = function (X, Y) {
    impacts.apply(this, arguments);
    const c = this.c, s = this.scale, now = this.time, dt = Math.max(0, Math.min(.05, now - (this._featAt === undefined ? now : this._featAt))); this._featAt = now;
    for (const o of this.feats || []) {
      const f = o.f, q = (o.t += dt) / .75; if (q >= 1) continue;
      const x = X(f.x, f.y), y = Y(f.x, f.y), im = img(f.art), fade = Math.min(1, (1 - q) * 2.4), hit = f.aim ? Math.min(1, q / .18) : 1;
      c.save(); c.globalCompositeOperation = 'lighter';
      if (f.aim) { const g = c.createLinearGradient(0, y - s * 5, 0, y); g.addColorStop(0, f.c + '00'); g.addColorStop(1, f.c); c.globalAlpha = fade * .6; c.fillStyle = g; const w = s * .55 * (1 - q * .7); c.fillRect(x - w, y - s * 5, w * 2, s * 5); }
      c.globalAlpha = fade; this.blob(f.c, x, y, f.r * s * (1 + q * .5), fade * .55); c.globalAlpha = fade; c.strokeStyle = f.c; c.lineWidth = s * .1 * (1 - q) + 1; c.beginPath(); c.ellipse(x, y, f.r * s * (.3 + .7 * Math.sqrt(q)), f.r * s * .62 * (.3 + .7 * Math.sqrt(q)), 0, 0, TAU); c.stroke();
      c.globalCompositeOperation = 'source-over';
      if (im) { const h = s * (f.aim ? 1.35 : 1.1) * (f.aim ? 1.5 - hit * .5 : .7 + q * .5), w = h * im.naturalWidth / im.naturalHeight; c.globalAlpha = fade; c.drawImage(im, x - w / 2, y - h * .6 - (f.aim ? (1 - hit) * s * 3 : s * (.6 + q * .5)), w, h); }
      c.restore();
    }
    this.feats = (this.feats || []).filter(o => o.t < .75);
    for (const o of this.darts || []) {
      const f = o.f, q = (o.t += dt) / .16, im = img(DART[f.id]); if (q >= 1 || !im) continue;
      const x1 = X(f.x, f.y), y1 = Y(f.x, f.y) - s * .4, x2 = X(f.x2, f.y2), y2 = Y(f.x2, f.y2) - s * .15, w = s * .6, h = w * im.naturalHeight / im.naturalWidth;
      c.save(); c.translate(x1 + (x2 - x1) * q, y1 + (y2 - y1) * q); c.rotate(Math.atan2(y2 - y1, x2 - x1)); c.drawImage(im, -w * .7, -h / 2, w, h); c.restore();
    }
    this.darts = (this.darts || []).filter(o => o.t < .16);
  };
  /* where an order can go: the whole road glows */
  const decals = R.drawDecals;
  R.drawDecals = function (X, Y) {
    decals.apply(this, arguments);
    if (!this.heroLit) return;
    const c = this.c, l = OMW.MAP.line, pulse = .5 + .5 * Math.sin(this.time * 6);
    c.save(); c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 20; i < l.length - 20; i += 4) c[i > 20 ? 'lineTo' : 'moveTo'](X(l[i][0], l[i][1]), Y(l[i][0], l[i][1]));
    c.strokeStyle = this.heroLit; c.globalAlpha = .16 + pulse * .12; c.lineWidth = this.scale * .95; c.stroke(); c.globalAlpha = .75; c.strokeStyle = '#fff4c8'; c.lineWidth = 2; c.setLineDash([9, 8]); c.lineDashOffset = -this.time * 22; c.stroke(); c.restore();
  };
  const clear = R.clearFx; R.clearFx = function () { this.feats = []; this.darts = []; return clear.apply(this, arguments); };
})();
