'use strict';
/* === animated effects === hand-painted frame-by-frame sheets, cut by tools/slice_fx.py: bursts that play once
   and loops worn by monsters. Visual only. Each older, simpler effect steps aside when its sheet is there. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype;
  /* name: [frame width, height, ground point x, y], all in pixels of the 512 painting */
  const META = { explosion: [426, 394, 212, 303], lightning: [415, 469, 212, 394], ice: [411, 270, 203, 143], fire: [371, 326, 185, 300], acid: [444, 299, 223, 204], sword: [354, 367, 163, 188], magic: [232, 327, 115, 273], puff: [378, 361, 190, 332], gold: [435, 346, 216, 301], built: [411, 386, 205, 324], burn: [306, 331, 153, 304], poison: [251, 346, 125, 339], mist: [376, 229, 188, 114.5], shield: [373, 364, 186.5, 182], stun: [378, 251, 189, 125.5], portal: [302, 378, 151, 189], zap: [430, 350, 216, 216], sun: [345, 380, 173, 297], chip: [401, 389, 207, 209] };
  const N = 7, img = n => Art.img('z_' + n), rand = (a, b) => a + Math.random() * (b - a);
  Art.sheet = (c, name, f, x, y, z, a) => { const im = img(name), m = META[name]; if (!im) return false; const iw = im.naturalWidth / N, old = c.globalAlpha; if (a !== undefined) c.globalAlpha = old * a; c.drawImage(im, iw * f, 0, iw, im.naturalHeight, x - m[2] * z, y - m[3] * z, m[0] * z, m[1] * z); c.globalAlpha = old; return true; };

  /* between two pictures the next one melts in over the one before, so that seven of them flow instead of ticking. at: 0..7, wraps when `loop` */
  Art.sheetAt = (c, name, at, x, y, z, a, loop) => {
    const f = Math.min(N - 1, Math.floor(at)), m = Math.max(0, (at - f - .35) / .65), n = f + 1 < N ? f + 1 : loop ? 0 : -1; a = a === undefined ? 1 : a;
    if (m <= .02) { Art.sheet(c, name, f, x, y, z, a); return; }
    Art.sheet(c, name, f, x, y, z, a * (1 - m * m)); if (n >= 0) Art.sheet(c, name, n, x, y, z, a * m * (2 - m));
  };

  /* ---------- bursts ---------- size is the width of the full painting in tiles; a wait lets a body lie before it goes */
  R.playSheet = function (name, x, y, size, life, o) { const l = this.plays || (this.plays = []); if (img(name) && l.length < 34) l.push(Object.assign({ name, x, y, size, life, t: name === 'explosion' ? life / N : 0, dy: 0, flip: Math.random() < .5 }, o)); };
  const consume = R.consume;
  R.consume = function (sim) {
    const busy = (this.plays || []).length / 34, some = p => Math.random() < p * (1 - busy * .7);
    for (const f of sim.fxq) {
      if (f.k === 'impact') {
        const j = { dy: .06 };
        if (f.kind === 'mortar') { const r = f.r || 1; this.playSheet('explosion', f.x, f.y, Math.min(3.4, 1.1 + r * 1.35), .72, { dy: .2 }); if (f.gold) this.playSheet('gold', f.x, f.y, 2, .8, { dy: .1 }); }
        else if (f.kind === 'venom' || f.kind === 'plaguefire') { if (some(.9)) this.playSheet('acid', f.x, f.y, 1.5, .62, { dy: .3 }); }
        else if (f.kind === 'flame') { if (some(.8)) this.playSheet('burn', f.x, f.y, 1.25, .42, { dy: .3 }); }
        else if (f.kind === 'bolt') { if (some(.9)) this.playSheet('chip', f.x, f.y, .95, .34); }
        else if (f.kind === 'bone') { if (some(.9)) this.playSheet('magic', f.x, f.y, 1.2, .5, { dy: .2 }); }
        else if (f.kind === 'midas') { if (some(.5)) this.playSheet('gold', f.x, f.y, 1.05, .6, j); }
      }
      else if (f.k === 'boom' && !f.soft) this.playSheet('explosion', f.x, f.y, Math.min(2.8, .9 + f.r * 1.2), .62, { dy: .2 });
      else if (f.k === 'storm') { if (!this.strip) this.playSheet('lightning', f.x, f.y, 2, .5, { dy: .2 }); this.playSheet('zap', f.x, f.y, 1.7, .5, { dy: .2 }); }
      else if (f.k === 'hex') this.playSheet('magic', f.x, f.y, Math.min(3, f.r * 1.7), .6, { dy: .3 });
      else if (f.k === 'coin') { if (some(.8)) this.playSheet('gold', f.x, f.y, 1.4, .8, { dy: .15 }); }
      else if (f.k === 'die') { if (f.boss) { for (let i = 0; i < 4; i++) this.playSheet('explosion', f.x + rand(-.7, .7), f.y + rand(-.4, .4), rand(1.8, 2.8), .7, { t: -i * .16 }); this.playSheet('gold', f.x, f.y, 3, 1, { t: -.3 }); } else this.playSheet('puff', f.x, f.y, 1.45, .95, { dy: .3 - (f.e && f.e._lift || 0) / Art.TILE }); /* the foe is gone behind it: see art-props.js */ }
    }
    return consume.apply(this, arguments);
  };
  const shots = R.drawShots;
  R.drawShots = function (sim, X, Y, T) {
    shots.apply(this, arguments);
    const now = T, dt = Math.max(0, Math.min(.05, now - (this._playAt === undefined ? now : this._playAt))), c = this.c, s = this.scale; this._playAt = now;
    if (!this.plays || !this.plays.length) return;
    this.plays.sort((a, b) => a.y - b.y);
    for (const b of this.plays) {
      b.t += dt; if (b.t < 0 || b.t >= b.life) continue;
      const f = b.t / b.life * N, z = b.size * s / 512, x = X(b.x, b.y), y = Y(b.x, b.y) + b.dy * s;
      if (b.flip) { c.save(); c.translate(x, y); c.scale(-1, 1); Art.sheetAt(c, b.name, f, 0, 0, z); c.restore(); } else Art.sheetAt(c, b.name, f, x, y, z);
    }
    this.plays = this.plays.filter(b => b.t < b.life);
  };
  const clear = R.clearFx; R.clearFx = function () { this.plays = []; return clear.apply(this, arguments); };

  /* ---------- loops ---------- what a monster is suffering, fitted to its height */
  const unit = R.drawUnit;
  R.drawUnit = function (e, px, py, T) {
    const c = this.c, k = this.scale / Art.TILE, h = Art.unitHeight(e.type), foot = py + 11 * k, f = r => (T * r + e.id * 2.3) % N, wrap = (h * 1.16 + 8) * k / 400;
    const cold = e.chillT > 0 && !(e.frozen > 0); if (cold && this.chillLow) this.chillLow(e, px, foot, h, k, T);
    unit.call(this, e, px, py, T); if (cold && this.chillHigh) this.chillHigh(e, px, foot, h, k, T);
    if (e.poisonN > 0) Art.sheetAt(c, 'poison', f(8), px, foot + 3 * k, wrap, .85, true);
    if (e.burnN > 0) Art.sheetAt(c, 'burn', f(12), px, foot + 3 * k, wrap, .8, true);
    /* .1 is only the grip of the fighter in front of it */ if (e.holdT > .11 && !(e.frozen > 0)) Art.sheet(c, 'stun', Math.floor(f(10)), px, foot - h * k * .98, (h * .3 + 20) * k / 440);
  };
  const ward = Art.ward;
  /* a thin film of light that lets the fighter show through; it flares for a moment when it takes a blow (hit 1..0) */
  Art.ward = function (c, x, y, r, frac, t, hit) { hit = hit || 0; const a = c.globalAlpha; c.globalAlpha = a * (.07 + .45 * hit); ward.call(Art, c, x, y, r * (1 + hit * .04), frac, t); c.globalAlpha = a; Art.sheetAt(c, 'shield', t * 7 % N, x, y, r * 2.05 / 330, .1 + frac * .14 + hit * .55, true); };
})();
