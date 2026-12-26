'use strict';
/* === artpack: what sets the newer foes apart === the dome of the pavise bearer, the dash of the hound */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, TAU = Math.PI * 2;
  /* a pane of golden light, painted once: clear in the middle, bright along the rim, faint facets */
  let pane;
  const dome = () => pane || (pane = (() => {
    const v = document.createElement('canvas'), S = 256; v.width = S; v.height = 200; const g = v.getContext('2d'), cx = S / 2, by = 150, rx = 118, ry = 44, top = 138;
    const shape = () => { g.beginPath(); g.moveTo(cx - rx, by); g.bezierCurveTo(cx - rx, by - top * .9, cx - rx * .5, by - top, cx, by - top); g.bezierCurveTo(cx + rx * .5, by - top, cx + rx, by - top * .9, cx + rx, by); g.ellipse(cx, by, rx, ry, 0, 0, Math.PI); g.closePath(); };
    g.save(); shape(); g.clip();
    let q = g.createRadialGradient(cx + 14, by - 40, 20, cx, by - 38, 130); q.addColorStop(0, 'rgba(255,214,120,0)'); q.addColorStop(.6, 'rgba(255,206,110,.10)'); q.addColorStop(.86, 'rgba(255,206,104,.4)'); q.addColorStop(1, 'rgba(255,240,190,.95)'); g.fillStyle = q; g.fillRect(0, 0, S, 200);
    g.lineWidth = 1; for (let r = 0; r < 7; r++) for (let i = -1; i < 9; i++) { const x = i * 32 + (r % 2) * 16, y = 12 + r * 27; g.strokeStyle = 'rgba(255,232,170,' + (.05 + .16 * Math.min(1, Math.hypot(x - cx, (y - 100) * 1.1) / 110)) + ')'; g.beginPath(); for (let j = 0; j < 6; j++) { const a = j * TAU / 6 + TAU / 12; g[j ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 18, y + Math.sin(a) * 18); } g.closePath(); g.stroke(); }
    q = g.createLinearGradient(cx - 90, 20, cx - 20, 90); q.addColorStop(0, 'rgba(255,250,225,.42)'); q.addColorStop(1, 'rgba(255,250,225,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(cx - 58, 62, 30, 52, .55, 0, TAU); g.fill(); g.restore();
    return v;
  })());
  const unit = R.drawUnit;
  R.drawUnit = function (e, px, py, T) {
    const c = this.c, s = this.scale, k = s / Art.TILE;
    if (e.dash > 0 && !(e.frozen > 0)) { /* embers and dust thrown up behind it */
      const f = (e._lx !== undefined && px < e._lx ? -1 : e._face || 1), a = Math.min(1, e.dash);
      for (let i = 1; i < 6; i++) { const q = (T * 5 + i * .37 + e.id * .13) % 1; this.blob(i % 2 ? '#ff7a2a' : '#c9a37a', px - f * (8 + i * 5 + q * 9) * k, py + (8 - q * 9 + (i % 3) * 2) * k, (4.5 - q * 2.5) * k, a * (1 - q) * .55); }
    }
    if (e.cast > 0) { /* the shade gathers power: rings of violet light draw in on it */
      const q = 1 - e.cast / 1.3; c.save(); c.globalCompositeOperation = 'lighter'; this.blob('#8a6bff', px, py - 12 * k, s * (.5 + q * .7), .35 + q * .4);
      for (let i = 0; i < 3; i++) { const u = (q * 2 + i / 3) % 1, r = s * 1.7 * (1 - u); c.globalAlpha = Math.sin(Math.PI * u) * .8; c.strokeStyle = i % 2 ? '#c9b8ff' : '#8a6bff'; c.lineWidth = s * .05; c.beginPath(); c.ellipse(px, py + 6 * k, r, r * .55, 0, 0, TAU); c.stroke(); }
      c.restore();
    }
    unit.call(this, e, px, py, T);
    if (e.wall > 0) {
      const q = e.wall / e.def.wall, w = e.def.cover * 2 * s, h = w * 200 / 256, tired = q < .4 ? .55 + .45 * Math.abs(Math.sin(T * 13 + e.id)) : 1;
      c.save(); c.globalAlpha = (.62 + .3 * q) * tired; c.drawImage(dome(), px - w / 2, py + 9 * k - h * .75, w, h); c.restore();
    }
  };
  const eat = R.consume;
  R.consume = function (sim) { for (const f of sim.fxq) if (f.k === 'bolted') { this.playSheet('puff', f.x, f.y, 1.1, .5, { dy: .3 }); } return eat.apply(this, arguments); };
})();
