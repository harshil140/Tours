/* The weapon test (the player asked to try both ways): the same fight, three weapons, two ways of holding them. Added on top of the game; the game itself is not touched. */
(function (LE) {
  const ARMS = [['greatsword', 'Greatsword'], ['hammer', 'Hammer'], ['bow', 'Bow']], WAYS = [['a', 'A · Live 3D'], ['b', 'B · Floating']], ST = { greatsword: 'pole', hammer: 'heavy', bow: 'bow' }, TAU = Math.PI * 2;
  const T = LE.TEST = { way: 'a', arm: 'greatsword' }, V = LE.View.prototype, plain = { figure: V.figure, piece: V.piece, held: V.held, shade: V.shade, trail: V.trail };
  const live = v => T.way === 'a' && ST[v.run_ && v.run_.H.art], floating = v => T.way === 'b' && v.run_ && ST[v.run_.H.art];
  const eased = (v, sq) => { const H = v.who.hit; return sq < H ? sq / H * .5 : .5 + .5 * (sq - H) / (1 - H); };      // the middle of the swing is when the blow lands
  V.piece = function (col, ...a) { if (live(this) && this.run_.over !== 'lost') return; return plain.piece.call(this, col, ...a); };
  V.shade = function (o) { if (o.me && live(this) && this.run_.over !== 'lost') return; return plain.shade.call(this, o); };
  V.trail = function (...a) { if (live(this) || floating(this)) return; return plain.trail.apply(this, a); };
  V.held = function (run, ...a) { if ((T.way === 'a' || T.way === 'b') && ST[run.H.art] && run.over !== 'lost') return; return plain.held.call(this, run, ...a); };
  V.figure = function (run, leg, legs, up, face, x, y, yy, size, o, was) {
    const way = run.over !== 'lost' && ST[run.H.art] && T.way; if (!way) return plain.figure.call(this, run, leg, legs, up, face, x, y, yy, size, o, was);
    const h = this.h, dt = this.dt_ || 1 / 60, moving = run.moving && h.go > .25, st = ST[run.H.art]; let mode = moving ? 'run' : 'rest', q = 0;
    if (h.sw) { mode = 'strike'; q = eased(this, this.swing(h.sw)); } else if (h.hold > .14) { mode = 'strike'; q = st === 'bow' ? .72 : .8; } else if (st === 'bow' && h.calm > 0) { mode = 'strike'; q = 0; }
    if (way === 'a') {
      if (!this.h3d) this.h3d = new LE.Hero3D(this.gl);
      this.h3d.draw(x, y + this.s * .04, this.s * size / 1.08, { st, mode, q, ph: h.ph, face, legs: moving ? run.face : null, moving, dt, white: o.white || 0 }, o.alpha === undefined ? 1 : o.alpha);
      this.tip = this.h3d.tip; if (st === 'bow') this.nockAt = this.h3d.grip; return;
    }
    if (leg >= 0) plain.piece.call(this, leg, legs, x, y, size, o); plain.piece.call(this, up, face, x, yy, size, o); this.hover(run, st, mode, q, x, y, dt);
  };
  /* B: the weapon goes by itself. It rides at her side; to strike it flies out and does its own blow where the foe is */
  V.hover = function (run, st, mode, q, x, y, dt) {
    const W = this.who.w[run.H.art]; if (!W) return; const s = this.s, t = this.time, h = this.h, g = this.gl, u = s / this.who.ppt, c = st === 'heavy' ? [1, .75, .3] : [.55, .82, 1], len = Math.max(W[2], W[3]), mid = [W[0], W[1], W[2], W[3], W[2] / 2, W[3] / 2], big = (st === 'bow' ? 2.1 : st === 'heavy' ? 1.5 : 1.8) * s / len;
    const home = [x + s * (st === 'bow' ? .95 : .85), y - s * (.9 + .07 * Math.sin(t * 2.3)), -Math.PI / 2 * (st === 'bow' ? 0 : 1) + .12 * Math.sin(t * 1.4), 1];
    const at = qq => { const a = h.aim, ease = k => k * k * (3 - 2 * k), cl = k => Math.max(0, Math.min(1, k));
      if (st === 'pole') { const k = cl((qq - .25) / .5), b = a - 1.9 + 3.8 * ease(k), r = s * 1.6; return [x + Math.cos(b) * r, y - s * .45 + Math.sin(b) * r * .72, Math.atan2(Math.sin(b) * .72, Math.cos(b)), 1.15]; }
      if (st === 'heavy') { const up = ease(cl(qq / .36)), down = cl((qq - .36) / .14), tx = x + Math.cos(a) * s * 1.7, ty = y + Math.sin(a) * s * 1.25 - s * .25; return [tx - Math.cos(a) * s * .5 * (1 - down), ty - s * 2.1 * up * (1 - down * down), Math.PI / 2 + (Math.cos(a) < 0 ? 1 : -1) * (2.3 * up * (1 - down) - .1), 1 + .35 * up]; }
      const pull = qq < .5 ? Math.min(1, qq / .3) : Math.max(0, 1 - (qq - .5) * 8); return [x + Math.cos(a) * s * (1.25 - .15 * pull), y - s * .55 + Math.sin(a) * s * .95, a, 1.05 + .1 * pull, pull]; };
    let p = home; if (mode === 'strike') { p = at(q); }
    const last = this.hp_ || (this.hp_ = p.slice()), k = Math.min(1, dt * (mode === 'strike' && q > .2 ? 40 : 14)); for (let i = 0; i < 2; i++) last[i] += (p[i] - last[i]) * k; let d = p[2] - last[2]; d = Math.atan2(Math.sin(d), Math.cos(d)); last[2] += d * k; last[3] += (p[3] - last[3]) * k;
    const flip = st !== 'bow' && Math.cos(last[2]) < 0 ? -1 : 1;
    const paint = (px, py, a, z, alpha, addi) => { g.color(1, 1, 1); g.pic(4, mid, px, py, big * z, big * z * flip, a, alpha, addi, 0); };
    this.pic('glow', last[0], last[1], 1.5 * last[3], { c, add: 1, alpha: .22 }); this.magic('eyering', x + 0, y + s * .02, 1.5, st === 'heavy' ? 'fire' : 'moon', { a: t, sq: .5, add: .5, alpha: .25 });
    if (mode === 'strike' && st !== 'bow' && q > .3 && q < .9) for (let i = 7; i >= 1; i--) { const b = at(Math.max(.25, q - i * .025)); g.color(...c); g.pic(4, mid, b[0], b[1], big * b[3], big * b[3] * flip, b[2], .3 * (1 - i / 8), 1, 0); }
    paint(last[0], last[1], last[2], last[3], 1, .12);
    if (st === 'bow') { const pull = mode === 'strike' ? at(q)[4] : 0, a = last[2], nx = last[0] - Math.cos(a) * s * (.1 + .4 * pull), ny = last[1] - Math.sin(a) * s * (.1 + .4 * pull); if (mode === 'strike' && q < .48) { this.strip(nx, ny, a, s * .95, s * .05, [.8, 1, .9], 1, .6); this.pic('glow', nx + Math.cos(a) * s * .95, ny + Math.sin(a) * s * .95, .35 + .3 * pull, { c: [.6, 1, .8], add: 1, alpha: .8 }); } this.nockAt = [last[0], last[1]]; }
    if (Math.random() < dt * 14) this.bit('dot', (last[0] - x) / s + run.x + (Math.random() - .5) * .5, (last[1] - y) / s + run.y + (Math.random() - .5) * .5, { c, vy: -.5, size: .07, life: .6, add: 1 });
    this.tip = [last[0] + Math.cos(last[2]) * s * .7, last[1] + Math.sin(last[2]) * s * .7];
  };
  const draw = V.draw; V.draw = function (run, dt, rdt) { this.run_ = run; this.dt_ = rdt; return draw.call(this, run, dt, rdt); };
  /* ---------- the two rows of buttons, and straight into the fight ---------- */
  const App = LE.App, start = App.start;
  const wield = k => { const G = App.save.gear; let it = G.items.find(i => i.k === k); if (!it) it = LE.give(G, k, 0, 1); T.arm = k; App.take(it.id); };
  const bar = () => { let d = document.getElementById('lab'); if (!d) { d = document.createElement('div'); d.id = 'lab'; d.style.cssText = 'position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);z-index:6;display:flex;flex-direction:column;gap:7px;align-items:center;pointer-events:none'; document.body.append(d); d.addEventListener('pointerdown', e => e.stopPropagation()); d.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.w) { T.way = b.dataset.w; App.view.hp_ = null; if (App.view.h3d) App.view.h3d.held = null; } else wield(b.dataset.k); paint(); }); }
    const paint = () => { const btn = (on, attr, name) => `<button ${attr} style="pointer-events:auto;font:800 15px 'LE Body',sans-serif;color:${on ? '#1a1030' : '#efe8ff'};background:${on ? '#ffd36a' : 'rgba(30,18,52,.78)'};border:1.5px solid ${on ? '#ffe9b0' : 'rgba(190,170,240,.45)'};border-radius:18px;padding:8px 15px;margin:0 3px">${name}</button>`; d.innerHTML = `<div>${WAYS.map(([w, n]) => btn(T.way === w, `data-w="${w}"`, n)).join('')}</div><div>${ARMS.map(([k, n]) => btn(T.arm === k, `data-k="${k}"`, n)).join('')}</div>`; }; paint(); };
  App.start = function () { start.call(this); document.title = 'Eclipse Weapon Test'; this.save.runs = Math.max(9, this.save.runs); wield(T.arm); const go = () => { if (!this.view) return; this.ready().then(() => { this.begin(); bar(); }).catch(() => setTimeout(go, 500)); }; setTimeout(go, 60);
    /* she cannot fall here: this is for looking and feeling, not for winning */
    LE.Run.prototype.hurt = function () { }; };
})(globalThis.LE);
