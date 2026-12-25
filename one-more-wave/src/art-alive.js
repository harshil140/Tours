'use strict';
/* === a living land === for the rendered maps: trees sway, the mill turns, pennants fly, battle leaves its marks, the rift breathes haze,
   and cartoon units are softened to sit in a modelled world. Everything here is only drawn, never part of the simulation. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2, { MAP } = OMW;
  const V = { x0: -3.7, y0: -3.1, x1: 34.7, y1: 17.9 }, VW = V.x1 - V.x0;
  const LAND = { citadel: { woods: /*WOODS*/[[27.97,12.84,0,0.75],[27.09,-0.9,0,0.68],[5.09,-1.39,0,0.83],[0.2,10.1,0,0.76],[16.48,8.53,0,0.58],[12.22,10.06,0,0.73],[23.66,8.18,0,0.72],[28.92,5.63,0,0.65],[0.11,6.32,0,0.8],[0.13,11.75,0,0.89],[24.89,8.48,0,0.7],[25.25,-0.53,0,0.74],[26.97,12.4,0,0.66],[22.06,8.05,0,0.86],[28.93,6.2,0,0.88],[8.13,7.6,0,0.89],[15.74,0.45,0,0.79],[2.81,1.85,0,0.73],[30.98,2.31,0,0.6],[18.71,-0.34,0,0.68],[28.71,12.46,0,0.72],[-0.29,-1.23,0,0.75],[23.81,-1.04,0,0.72],[16.86,10.24,0,0.76],[6.06,9.86,0,0.7],[29.19,4.01,0,0.6],[9.53,4.43,0,0.76],[29.32,11.8,0,0.75],[25.47,12.35,0,0.55],[21.47,2.82,0,0.71],[17.59,9.46,0,0.67],[28.94,5.14,0,0.5],[2.63,4.83,0,0.66],[-0.1,5.29,0,0.7],[3.78,4.06,0,0.59],[11.62,0.55,0,0.67],[21.92,9.21,0,0.9],[30.31,5.93,0,0.75],[31.58,0.99,0,0.51],[8.05,3.89,0,0.68],[9.42,-0.54,0,0.75],[11.64,4.6,0,0.67],[30.04,3.49,0,0.6],[6.34,-1.41,0,0.72],[31.14,-0.49,0,0.68],[15.97,1.45,0,0.59],[26.91,6.19,0,0.64],[10.92,8.63,0,0.71],[26.51,2.52,0,0.82],[9.6,-1.92,0,0.7],[28.47,9.45,0,0.54],[29.19,5.51,0,0.66],[29.69,0.25,0,0.55],[33.0,3.0,0,1.7],[-2.69,0.52,0,0.91],[4.4,15.61,0,0.88],[32.34,-0.93,0,0.89],[33.92,18.24,0,0.68],[33.55,9.51,0,0.92],[-3.03,1.37,0,1.02],[23.83,15.73,0,1.05],[34.78,14.66,0,0.93],[-3.51,4.37,0,1.09],[22.44,16.5,0,0.81],[-1.61,-2.81,0,0.94],[-3.9,6.51,0,1.03],[26.21,8.73,0,0.44],[-1.95,-0.97,0,1.0],[0.88,15.73,0,0.84],[3.56,18.16,0,0.97],[32.41,15.29,0,0.62],[14.55,14.31,0,1.07],[32.43,17.15,0,1.08],[18.06,16.56,0,0.68],[-2.27,14.72,0,1.06],[34.86,9.57,0,0.84],[17.65,-2.01,0,0.94],[32.17,-2.02,0,0.7],[33.54,4.27,0,1.05],[16.36,17.88,0,0.87],[-2.67,7.63,0,1.04],[20.1,17.39,0,0.62],[32.55,0.21,0,0.86],[16.63,16.49,0,0.87],[8.95,-3.41,0,1.0],[-2.38,3.44,0,1.04],[32.81,12.75,0,0.9],[20.37,-2.82,0,1.03],[-3.48,12.45,0,0.9],[29.36,18.35,0,1.05],[32.69,5.73,0,0.9],[21.53,-2.12,0,1.1],[10.97,13.98,0,0.9],[7.11,-2.93,0,1.04],[5.79,15.33,0,1.0],[-3.08,17.98,0,1.05],[9.62,17.46,0,1.11],[5.2,16.21,0,1.05],[-2.14,15.76,0,0.97],[-1.04,1.78,0,0.88],[15.3,15.35,0,1.06],[30.01,17.23,0,0.98],[25.96,18.08,0,1.11],[-0.65,17.79,0,0.71],[33.09,7.47,0,0.98],[-3.18,8.46,0,0.66],[-0.85,9.73,0,0.86],[31.09,14.97,0,0.89],[2.9,16.89,0,0.81],[32.56,15.88,0,1.03],[27.46,-2.16,0,0.87],[17.5,15.3,0,0.82],[34.52,18.01,0,0.77],[-3.35,-3.34,0,1.03],[-1.95,10.73,0,0.82],[33.6,-0.54,0,0.87],[0.4,-3.48,0,1.03],[27.57,17.17,0,0.85],[34.67,16.57,0,0.89],[12.64,-0.95,0,0.89],[32.05,2.57,0,1.01],[-0.67,7.1,0,0.87],[-1.81,12.57,0,0.83],[4.52,17.06,0,1.09],[17.6,14.01,0,0.81],[11.77,18.15,0,1.04],[7.54,17.09,0,0.95],[32.11,6.54,0,0.92],[33.19,14.21,0,0.69],[15.84,-1.7,0,0.96],[22.64,17.07,0,0.78],[23.21,18.22,0,1.05],[33.36,0.35,0,0.9],[17.13,17.97,0,0.67],[2.29,17.86,0,0.85],[-0.05,16.18,0,0.82],[-1.24,-1.89,0,0.97],[34.65,1.98,0,0.99],[-2.5,5.35,0,0.39],[-1.05,11.71,0,0.97],[31.46,-2.9,0,1.05],[-1.07,12.88,0,0.81],[33.79,6.22,0,0.89],[-3.15,5.81,0,0.97],[19.27,17.48,0,0.79],[22.45,17.9,0,0.81],[20.4,17.56,0,0.9],[31.0,-1.79,0,0.67],[30.34,16.55,0,0.84],[14.69,17.44,0,0.93],[34.66,0.86,0,1.04],[-3.81,13.16,0,0.76],[-2.09,13.37,0,0.95],[31.83,18.04,0,1.07],[25.49,16.11,0,0.98],[26.26,14.58,0,0.91],[-2.04,5.32,0,0.98],[15.73,16.93,0,0.62],[-0.73,3.93,0,1.01],[18.5,17.84,0,0.69],[29.96,-1.96,0,0.66],[31.34,14.08,0,0.91],[34.92,6.61,0,1.01],[15.48,18.16,0,0.62],[34.69,-2.05,0,0.77],[33.71,12.5,0,0.81],[1.18,17.26,0,0.84],[26.05,-2.34,0,1.02],[14.59,13.7,0,0.83],[-3.64,10.17,0,0.83],[24.64,16.36,0,0.86],[34.32,15.88,0,0.78],[22.2,13.99,0,1.01],[15.46,11.32,0,0.42],[-1.31,17.51,0,0.74],[21.46,17.82,0,0.63],[14.29,15.9,0,0.99],[24.48,-2.83,0,1.06],[32.63,-1.73,0,0.91],[32.34,1.38,0,0.87],[22.29,15.51,0,0.85],[33.74,17.76,0,0.66],[16.56,15.57,0,0.63],[33.46,16.14,0,0.66],[34.18,13.42,0,0.94],[23.67,17.24,0,0.7],[21.29,18.24,0,0.91],[33.18,2.5,0,0.89],[11.17,-1.49,0,1.11],[-3.26,15.65,0,0.96],[11.85,17.08,0,0.95],[34.02,8.61,0,0.99],[16.32,14.19,0,1.12],[-2.82,11.01,0,1.11],[4.76,18.48,0,0.9],[17.46,17.2,0,0.65],[0.76,18.22,0,0.8],[28.21,17.85,0,0.91],[24.33,17.22,0,0.62],[3.08,15.91,0,0.81],[-0.1,18.17,0,0.64],[18.8,9.54,0,0.34],[31.15,10.14,0,0.39],[34.78,0.11,0,0.74],[26.45,17.26,0,1.0],[2.83,1.32,0,0.39],[15.87,16.19,0,0.82],[17.66,14.96,0,0.64],[-2.96,-0.37,0,0.87],[7.72,-0.44,0,0.47],[33.65,-1.87,0,1.03],[-3.0,-1.62,0,1.05],[24.79,18.02,0,0.68],[25.86,-3.09,0,0.84],[8.51,17.72,0,0.84],[-1.22,18.34,0,0.77],[18.83,-2.61,0,0.98],[26.98,14.05,0,0.74],[34.2,17.35,0,0.62],[33.57,15.2,0,0.86],[-1.18,5.89,0,1.12],[-2.24,16.89,0,1.06],[34.37,-1.17,0,0.82],[33.26,1.08,0,0.82],[0.53,4.96,0,0.48],[11.68,9.0,0,0.32],[26.08,13.48,0,0.31],[32.55,14.33,0,0.67],[5.77,17.78,0,0.93],[16.52,5.9,0,0.33],[32.63,8.73,0,0.89],[24.14,13.78,0,0.45],[33.92,16.48,0,0.75],[9.5,13.96,0,0.84],[-3.31,14.53,0,0.86],[20.71,17.15,0,0.62],[29.45,-2.29,0,0.63],[-3.67,10.98,0,0.64],[32.51,4.89,0,0.94],[-0.88,15.54,0,0.41],[11.16,3.61,0,0.5],[-2.53,9.91,0,0.92],[15.97,17.24,0,0.86],[23.98,18.25,0,0.62],[18.21,14.6,0,0.6],[28.34,-0.03,0,0.48],[32.82,16.74,0,0.77],[8.67,14.51,0,0.32],[20.71,13.82,0,0.83],[24.93,14.9,0,1.12],[28.53,-2.07,0,0.9],[-0.49,16.92,0,0.84],[14.86,18.41,0,0.87],[29.25,9.24,0,0.42],[20.56,-0.95,0,0.33],[-2.19,12.61,0,0.3],[18.71,14.11,0,0.78],[-1.46,7.87,0,0.88],[32.79,18.29,0,0.85],[31.05,4.24,0,0.37],[22.82,-2.03,0,0.97],[-1.93,17.86,0,0.9],[8.03,11.8,0,0.32],[16.97,15.96,0,0.86],[11.99,1.77,0,0.37],[21.6,15.76,0,0.36],[9.51,7.83,0,0.35],[9.07,9.4,0,0.49],[1.91,16.75,0,0.83],[18.15,17.16,0,0.66],[6.97,18.27,0,0.7],[34.62,4.6,0,0.96],[7.25,14.11,0,0.92],[32.14,9.44,0,1.09],[12.26,0.56,0,0.33],[2.16,16.53,0,0.46],[19.29,16.98,0,0.6],[20.18,3.16,0,0.3],[23.41,13.97,0,0.9],[-0.66,10.82,0,0.91],[31.88,15.35,0,0.66],[10.61,18.08,0,0.42],[6.55,16.47,0,0.93],[-3.05,17.6,0,0.6],[17.74,17.63,0,0.68],[21.53,16.49,0,0.61],[21.55,17.18,0,0.63],[21.06,8.92,0,0.52],[34.76,-0.47,0,0.8],[1.18,13.3,0,0.48],[-2.79,6.83,0,0.88],[16.35,-0.98,0,0.97],[5.16,4.33,0,0.37],[32.02,-0.25,0,0.92],[24.96,17.37,0,0.66],[-1.07,15.77,0,0.85],[22.27,13.94,0,0.33],[30.55,-2.35,0,0.64],[-3.74,11.8,0,0.91],[7.31,10.47,0,0.31],[4.06,1.87,0,0.43],[34.15,0.15,0,0.82],[31.27,15.97,0,0.98],[3.99,16.31,0,0.87],[5.87,-1.55,0,0.4],[27.34,10.42,0,0.35],[19.3,13.91,0,0.79],[16.58,17.28,0,0.71],[17.9,18.32,0,0.6],[33.18,18.05,0,0.64],[-0.48,-2.22,0,0.35],[33.1,1.8,0,0.7],[-3.69,8.8,0,0.65],[33.47,16.98,0,0.75],[25.53,13.7,0,0.93]]/*END*/, mill: { x: 20.0, y: 10.017, r: 1.45, q: .6157, box: [18.4, 8.1, 21.7, 11.4] } } };
  const pic = () => MAP.big && Art.img('world_' + MAP.id), hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };

  /* ---------- units ---------- black outlines melt into brown, and enemies carry a thin light edge */
  const soften = (g, pale) => {
    const v = g.canvas, w = v.width, h = v.height, d = g.getImageData(0, 0, w, h), p = d.data, r = Math.max(1, Math.round(w / 110)), a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = p[i * 4 + 3];
    for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
      const i = y * w + x, q = i * 4; if (a[i] < 30) continue; const lum = p[q] * .3 + p[q + 1] * .6 + p[q + 2] * .1; if (lum > 60) continue;
      const out = a[i - r] < 60 || a[i + r] < 60 || a[i - r * w] < 60 || a[i + r * w] < 60; if (!out) continue;
      const lit = a[i - r] < 60 || a[i - r * w] < 60, k = 1 - lum / 60; p[q] += ((lit ? 150 : 74) - p[q]) * k * .8; p[q + 1] += ((lit ? 126 : 60) - p[q + 1]) * k * .8; p[q + 2] += ((lit ? 96 : 50) - p[q + 2]) * k * .8; p[q + 3] *= 1 - k * .45;
    }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(d, 0, 0);
    if (pale) { g.globalCompositeOperation = 'destination-over'; g.shadowColor = 'rgba(255,240,205,.95)'; g.shadowBlur = Math.max(2, w / 45); g.drawImage(v, 0, 0); g.drawImage(v, 0, 0); }
    g.restore();
  };
  const halo = g => { const v = g.canvas; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-over'; g.shadowColor = 'rgba(255,240,205,.8)'; g.shadowBlur = Math.max(2, v.width / 60); g.drawImage(v, 0, 0); g.restore(); };
  const budget = R.budget;
  R.budget = function (base, key, w, h, ax, ay, paint) {
    const unit = key.startsWith('pu:'); if (!MAP.big || !(unit || key.startsWith('pt:'))) return budget.apply(this, arguments);
    return budget.call(this, base, key, w, h, ax, ay, g => { paint(g); const real = Art.real(key.slice(3).split(':')[0].replace(/(true|false).*/, '').replace(/\d+$/, '')); if (!real) soften(g, unit); else if (unit) halo(g); });
  };
  const GROW = 1.24, drawUnit = R.drawUnit, tall = Art.unitHeight; let big = false;
  Art.unitHeight = t => tall(t) * (big && !(OMW.ENEMIES[t] || {}).boss ? GROW : 1);
  R.drawUnit = function (e, px, py, T) {
    if (!MAP.big || e.boss) return drawUnit.call(this, e, px, py, T);
    const c = this.c, f = py + 9 * this.scale / Art.TILE; c.save(); c.translate(px, f); c.scale(GROW, GROW); c.translate(-px, -f); drawUnit.call(this, e, px, py, T); c.restore();
  };
  const draw = R.draw; R.draw = function (view, dt) {
    /* a phone that cannot keep 40 frames a second keeps its trees still */
    if (MAP.big && dt > 0) { this.pace = (this.pace || .016) * .985 + Math.min(.1, dt) * .015; this.warm = (this.warm || 0) + 1; if (this.warm > 150 && this.pace > .025) { if (!this.calm) this.calm = true; else if ((this.cap || 2) > 1.1 && !(this.time - this.dragT < .4)) { this.cap = Math.max(1.1, Math.min(this.cap || 2, window.devicePixelRatio || 1) * .75); this.save_(); this.resize(); } this.warm = 60; this.pace = .02; } }
    big = !!MAP.big; try { return draw.apply(this, arguments); } finally { big = false; } };

  /* what this phone can manage is remembered, so the next visit starts smooth */
  const KEY = 'omw.pace'; R.save_ = function () { try { localStorage.setItem(KEY, String(Math.max(1.5, this.cap))); } catch (e) { /* private mode */ } };
  const size = R.resize; R.resize = function () { if (this.cap === undefined) { let v = 0; try { v = +localStorage.getItem(KEY); } catch (e) { /* private mode */ } this.cap = v >= 1.1 && v <= 2 ? v : 2; if (this.cap < 2) this.calm = true; } return size.apply(this, arguments); };

  /* ---------- trees ---------- each crown is lifted from the picture through a soft mask and leans a little with the gusts */
  let black = null; const dark = im => { if (!black) { black = document.createElement('canvas'); black.width = im.naturalWidth; black.height = im.naturalHeight; const g = black.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0a0a18'; g.fillRect(0, 0, 9999, 9999); } return black; };
  const crowns = new Map(); let from = null;
  const crown = (p, i, t) => {
    let v = crowns.get(i); if (v) { crowns.delete(i); crowns.set(i, v); return v; }
    const z = p.naturalWidth / VW, r = t[3] * z, n = Math.ceil(r * 2), k = Math.min(1, 150 / n); v = document.createElement('canvas'); v.width = v.height = Math.ceil(n * k); const g = v.getContext('2d'), m = v.width / 2;
    { const X0 = (t[0] - V.x0) * z - r, Y0 = (t[1] - V.y0) * z - r; for (const [im, x, y, w, h] of R.mapTiles()) if (x < X0 + n && y < Y0 + n && x + w > X0 && y + h > Y0) g.drawImage(im, (x - X0) * k, (y - Y0) * k, w * k, h * k); } g.globalCompositeOperation = 'destination-in'; const q = g.createRadialGradient(m, m, m * .5, m, m, m); q.addColorStop(0, '#000'); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(0, 0, v.width, v.height);
    crowns.set(i, v); if (crowns.size > 110) crowns.delete(crowns.keys().next().value); return v;
  };
  const ground = R.drawGround;
  R.drawGround = function () {
    ground.call(this); const p = pic(), L = LAND[MAP.id]; if (!p || !L || !this.cam) return;
    if (from !== p) { from = p; crowns.clear(); }
    const c = this.c, s = this.scale, T = this.time, X = x => this.ox + (x + .5) * s, Y = y => this.oy + (y + .5) * s; let made = 0;
    /* no wind while the map is being dragged: nothing may compete with the finger */
    const moved = Math.abs(this.ox - (this._ox || 0)) + Math.abs(this.oy - (this._oy || 0)) > .5; this._ox = this.ox; this._oy = this.oy; if (moved) this.dragT = T; this.wind = (this.wind || 0) + ((T - this.dragT < .3 ? 0 : 1) - (this.wind || 0)) * .12;
    if (s > 30 && !this.calm && this.wind > .04) L.woods.forEach((t, i) => {
      const r = t[3] * s, x = X(t[0]), y = Y(t[1]); if (x < -r || y < -r || x > this.W + r || y > this.H + r) return; if (!crowns.has(i) && (++made > 1 || moved)) return;
      const im = crown(p, i, t), gust = .55 + .45 * Math.sin(T * .37 - t[0] * .22), a = (Math.sin(T * 1.5 - t[0] * .5 + i) * .7 + Math.sin(T * 2.9 + i * 2.1) * .3 + .35) * gust * .042 * this.wind;
      c.save(); c.translate(x, y + r); c.transform(1, 0, -a, 1 + a * .25, 0, 0); c.drawImage(im, -r, -r * 2, r * 2, r * 2); c.restore();
    });
    /* the mill: a render without sails, and the sails turning on the slanted plane the camera sees */
    const bare = Art.img('mill_bare'), sails = Art.img('mill_sails'), m = L.mill;
    if (bare && sails && X(m.box[2]) > 0 && X(m.box[0]) < this.W && Y(m.box[3]) > 0 && Y(m.box[1]) < this.H) {
      c.drawImage(bare, X(m.box[0]), Y(m.box[1]), (m.box[2] - m.box[0]) * s, (m.box[3] - m.box[1]) * s); const z = m.r * s;
      for (const shade of [1, 0]) { c.save(); c.translate(X(m.x) + shade * s * .16, Y(m.y) + shade * s * .1); c.scale(1, m.q); c.rotate(-T * .42); c.scale(1, 1 / m.q); if (shade) c.globalAlpha = .28; c.drawImage(shade ? dark(sails) : sails, -z, -z, z * 2, z * 2); c.restore(); }
    }
    /* what the battle leaves: scorched earth and stains that take half a minute to fade */
    for (const d of this.marks || []) { const k = (T - d.t) / 34; if (k > 1) continue; const x = this.sx(d.x, d.y), y = this.sy(d.x, d.y); if (x > -s && y > -s && x < this.W + s && y < this.H + s) Art.stain(c, x, y + s * .12, d.r * s, d.c, Math.min(1, (1 - k) * 2) * d.a); }
  };
  const mark = (r, x, y, c, size, a) => { const m = r.marks || (r.marks = []); if (m.some(d => Math.hypot(d.x - x, d.y - y) < size * .6 && r.time - d.t < 6)) return; if (m.length > 70) m.shift(); m.push({ x, y, c, r: size, a, t: r.time }); };
  const decal = R.addDecal;
  R.addDecal = function (d) { if (MAP.big) { if (d.kind === 'crater') mark(this, d.x, d.y, '#1a0e08', d.r * .8, .75); else if (d.kind === 'scorch') mark(this, d.x, d.y, '#1a0e08', .26, .5); else if (d.kind === 'splat') mark(this, d.x, d.y, '#2c4a10', .22, .5); } return decal.call(this, d); };
  const consume = R.consume;
  R.consume = function (sim) { if (MAP.big) for (const f of sim.fxq) if (f.k === 'die') mark(this, f.x, f.y, '#3a1d16', f.boss ? 1.1 : .24, .55); return consume.call(this, sim); };

  /* ---------- the rift's haze ---------- enemies inside it take half damage, so its edge must be seen; pennants on the citadel */
  const portal = R.drawPortal;
  R.drawPortal = function (T) {
    portal.call(this, T); const h = MAP.big && MAP.def.haze; if (!h) return;
    const c = this.c, s = this.scale, p = {}; c.save(); c.globalCompositeOperation = 'lighter';
    for (const lane of MAP.side && this.wave >= MAP.side.from ? [0, 1] : [0]) for (let i = 0, n = this.calm ? 5 : 9; i < n; i++) {
      const q = ((i + T * .11) % n) / n * h; MAP.pos(MAP.start(lane) + q, p, lane); const x = this.sx(p.x, p.y), y = this.sy(p.x, p.y) + Math.sin(T * .8 + i * 2) * s * .12; if (x < -s * 2 || y < -s * 2 || x > this.W + s * 2 || y > this.H + s * 2) continue;
      this.blob('#8a4ae0', x, y, s * (1.3 + .2 * Math.sin(T * .6 + i)), .34 * Math.min(1, (h - q) / 1.5) * Math.min(1, .4 + q));
    }
    c.restore();
    const gx = this.sx(MAP.cols - .5, MAP.way[MAP.way.length - 1][1]), gy = this.sy(MAP.cols - .5, MAP.way[MAP.way.length - 1][1]), k = s / Art.TILE; if (gx > this.W + 80 || gy > this.H + 160) return;
    for (const [ox, oy, col] of [[-30, -92, '#3f7fd8'], [30, -92, '#3f7fd8'], [0, -122, '#d8433a']]) {
      const x = gx + ox * k, y = gy + oy * k, n = 7, w = 21 * k, z = 9 * k; c.strokeStyle = '#4a2f18'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(x, y + 13 * k); c.lineTo(x, y - 4 * k); c.stroke();
      const wave_ = q => Math.sin(T * 5 - q * 5 + ox) * 2.4 * k * q; c.beginPath(); c.moveTo(x, y - 4 * k); for (let i = 1; i <= n; i++) c.lineTo(x + w * i / n, y - 4 * k + z * .5 * i / n + wave_(i / n)); for (let i = n - 1; i >= 0; i--) c.lineTo(x + w * i / n, y - 4 * k + z - z * .5 * i / n + wave_(i / n)); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = '#0006'; c.lineWidth = .8 * k; c.stroke();
    }
  };
})();
