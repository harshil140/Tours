'use strict';
/* The three great ones: how they arrive, how they fight, how they rage. Everything they do is shown on the ground before it hurts. No picture in it.
   f.enter: seconds of the entrance, nobody can hurt it; f.rage: the second half of its strength; f.last: the last quarter of the Eclipse; f.do: what it is doing right now; f.z: how high it is above the ground */
(function (LE) {
  const TAU = Math.PI * 2, R = LE.Run.prototype, wrap = a => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
  /* the order of their attacks: calm and enraged */
  const PLAN = LE.PLAN = {
    stag: [['stomp', 'roots', 'charge', 'call', 'thorns'], ['charge', 'thorns', 'roots', 'stomp', 'charge', 'call']],
    king: [['leap', 'bubbles', 'tongue', 'rain', 'croak'], ['leap', 'tongue', 'bubbles', 'leap', 'rain', 'croak']],
    queen: [['nova', 'stars', 'beam', 'spiral', 'blink'], ['dusk', 'nova', 'beam', 'blink', 'stars', 'spiral', 'halo'], ['dusk', 'halo', 'beam', 'nova', 'blink', 'spiral']],
    serpent: [['rush', 'pearls', 'coil', 'tide', 'rain'], ['rush', 'coil', 'tide', 'pearls', 'rain', 'wisps', 'rush'], ['coil', 'tide', 'rush', 'pearls', 'rain', 'tide']] };
  Object.assign(R, {
    /* a great one steps onto the field, in sight; everything else holds its breath */
    arrive(type) {
      if (this.scene) return null; const f = this.spawn(type, this.x, this.y - 3.3); if (!f) return null; f.enter = 2.7; f.act = 1.1; f.t = 0; f.face = Math.PI / 2; this.scene = { f, t: 0, d: 2.7 }; this.darts.length = 0; this.zones = this.zones.filter(z => z.k !== 'mark'); this.say('enter', { f }); return f;
    },
    acting(dt) {
      const S = this.scene; if (!S) return; S.t += dt; this.inv = Math.max(this.inv, .25); this.still = Math.max(this.still, .06); S.f.enter = S.d - S.t; for (const g of this.foes) if (g !== S.f && !g.dead) { const dx = g.x - S.f.x, dy = g.y - S.f.y, d = Math.hypot(dx, dy) || .1; if (d < 2.1) { g.x += dx / d * 3 * dt; g.y += dy / d * 3 * dt; } }
      if (S.f.type === 'king' && S.t >= S.d * .4 && !S.fell) { S.fell = true; this.say('thud', { x: S.f.x, y: S.f.y }); } if (S.t >= S.d) { this.scene = null; S.f.enter = 0; this.sweep(S.f, 4.2); this.say('stands', { f: S.f, x: S.f.x, y: S.f.y }); }
    },
    /* its might blows the small ones away: room for the fight */
    sweep(f, r) { for (const g of this.foes) if (!g.boss && !g.elite && !g.dead && Math.hypot(g.x - f.x, g.y - f.y) < r) this.kill(g, { el: 'star', src: 'scene', d: 9 }, 0); },
    /* half of its strength is gone (the Eclipse: also at a quarter): it cannot be hurt for a moment, then it fights harder */
    turning(f) {
      const at = !f.rage ? .5 : f.F.final && !f.last ? .24 : 0; if (!at || f.hp > f.max * at) return; f.hp = f.max * at; if (f.rage) f.last = true; f.rage = true; f.roar = 1.15; f.act = 1.4; f.n = -1; f.do = null; f.z = 0; f.spiral = 0; this.darts.length = 0; this.zones = this.zones.filter(z => !z.of); this.say('rage', { f, x: f.x, y: f.y, last: !!f.last });
    },
    /* what it does now; gives the speed it walks with */
    boss(f, dt, d, v) {
      if (f.type === 'serpent') this.trail(f);
      if (f.atk > 0) f.atk -= dt; if (f.roar > 0) { f.roar -= dt; return 0; } if (f.tired > 0) { f.tired -= dt; return 0; } if (f.do) { this.doing(f, dt); return 0; }
      if (f.spiral > 0) { f.spiral -= dt; if ((f.sp2 = (f.sp2 || 0) - dt) <= 0) { f.sp2 = f.last ? .1 : .13; f.sa = (f.sa || 0) + .42; for (let i = 0; i < (f.last ? 3 : 2); i++) this.dart(f.x, f.y - .9, f.sa + i * TAU / (f.last ? 3 : 2), 2.5, 12, 'dark'); } return 0; }
      if ((f.act -= dt) > 0) { if (f.type !== 'serpent') return f.atk > .3 || d < 1.1 ? 0 : v; this.swim(f, dt); return 0; } f.n = (f.n || 0) + 1; f.atk = .9; const plan = PLAN[f.type][f.last ? 2 : f.rage ? 1 : 0], k = plan[(f.n + (f.rage ? 0 : -1)) % plan.length]; f.act = { stag: 1.9, king: 1.8, queen: 2.1, serpent: 2.2 }[f.type] * (f.last ? .62 : f.rage ? .74 : 1); this.attack(f, k); return 0;
    },
    attack(f, k) {
      const mark = (x, y, r, wait, dmg, o) => this.zones.push({ k: 'mark', x, y, r, t: 0, wait, dmg, of: f, ...o }), a = Math.atan2(this.y - f.y, this.x - f.x), hot = f.rage, ahead = s => [this.x + this.ix * s, this.y + this.iy * s], round = (n, r, fn) => { for (let i = 0; i < n; i++) fn(i * TAU / n, i, f.x + Math.cos(i * TAU / n) * r, f.y + Math.sin(i * TAU / n) * r * .85); }; this.say('act', { f, what: k });
      switch (k) {
        /* Old Antler */
        case 'stomp': { mark(this.x, this.y, 1.45, 1.1, 15); if (hot) { mark(...ahead(2.2), 1.2, 1.35, 15); mark(...ahead(-1.8), 1.1, 1.55, 15); } break; }
        case 'roots': for (const s of hot ? [-.42, 0, .42] : [-.2, .2]) for (let i = 1; i < 8; i++) mark(f.x + Math.cos(a + s) * i * 1.05, f.y + Math.sin(a + s) * i * 1.05, .6, .7 + i * .12, 13, { wood: 1 }); break;
        case 'charge': f.do = { k, t: 0, wait: hot ? .75 : .95, a, len: 7.5, left: hot ? 2 : 1 }; this.lane(f, a, 7.5, .85, f.do.wait, 0); break;
        case 'thorns': this.zones.push({ k: 'shock', of: f, x: f.x, y: f.y, r: .5, v: hot ? 3.1 : 2.6, max: 8.5, wait: .7, t: 0, dmg: 16, wood: 1, gaps: this.gaps(hot ? 3 : 4, a), gw: hot ? .36 : .42 }); if (hot) this.zones.push({ k: 'shock', of: f, x: f.x, y: f.y, r: .5, v: 3.1, max: 8.5, wait: 1.75, t: 0, dmg: 16, wood: 1, gaps: this.gaps(3, a + .9), gw: .36 }); break;
        case 'call': round(hot ? 12 : 9, 1.8, (b, i, x, y) => this.spawn(hot && i % 3 === 0 ? 'hound' : 'hoodling', x, y)); break;
        /* the Marsh King */
        case 'leap': f.do = { k, t: 0, stage: 0, left: hot ? 2 : 1 }; break;
        case 'tongue': f.do = { k, t: 0, wait: hot ? .6 : .8, a, left: hot ? 3 : 1 }; this.lane(f, a, 6.4, .42, f.do.wait, 13, 'tongue'); break;
        case 'bubbles': round(hot ? 12 : 8, 1, b => this.dart(f.x + Math.cos(b) * .8, f.y - .5 + Math.sin(b) * .6, b + (hot ? .3 : 0), 1.5, 10, 'bubble')); break;
        case 'rain': mark(this.x, this.y, 1.05, 1.05, 11, { bog: 1 }); for (let i = 0; i < (hot ? 11 : 7); i++) { const b = this.rnd() * TAU, r = 1.3 + this.rnd() * 2.6; mark(this.x + Math.cos(b) * r, this.y + Math.sin(b) * r, .8 + this.rnd() * .35, 1.1 + i * .12, 11, { bog: 1 }); } break;
        case 'croak': round(hot ? 7 : 5, 2, (b, i, x, y) => this.spawn('gloomcap', x, y)); this.zones.push({ k: 'shock', of: f, x: f.x, y: f.y, r: .5, v: 2.8, max: 7, wait: .6, t: 0, dmg: 13, gaps: this.gaps(4, a), gw: .42 }); break;
        /* the Jade Serpent */
        case 'rush': f.do = { k: 'charge', t: 0, wait: hot ? .8 : 1, a, len: 8.5, left: f.last ? 3 : hot ? 2 : 1 }; this.lane(f, a, 8.5, .9, f.do.wait, 0); break;
        case 'pearls': { const n = hot ? 16 : 11, o = this.rnd(); round(n, 1, b => this.dart(f.x, f.y - .6, b + o, 1.9, 12, 'spore')); if (hot) this.after(.6, () => { if (!f.dead && !(f.roar > 0)) for (let i = 0; i < n; i++) this.dart(f.x, f.y - .6, (i + .5) * TAU / n + o, 1.7, 12, 'spore'); }); break; }
        case 'coil': { const n = 14, open = Math.floor(this.rnd() * n), X = this.x, Y = this.y; for (let i = 0; i < n; i++) if ((i - open + n) % n > (f.last ? 1 : 2)) mark(X + Math.cos(i * TAU / n) * 2.5, Y + Math.sin(i * TAU / n) * 2.5, .7, 1.5, 20); if (hot) mark(X, Y, 1.2, 2.1, 20); break; }
        case 'tide': for (let i = 0; i < (f.last ? 3 : hot ? 2 : 1); i++) this.zones.push({ k: 'shock', of: f, x: f.x, y: f.y, r: .5, v: 2.7, max: 8.5, wait: .8 + i * 1.1, t: 0, dmg: 17, gaps: this.gaps(3, a + i * .8), gw: .42 }); break;
        case 'rain': mark(this.x, this.y, 1.1, 1.1, 21); for (let i = 0; i < (hot ? 11 : 7); i++) { const b = this.rnd() * TAU, r = 1.4 + this.rnd() * 2.5; mark(this.x + Math.cos(b) * r, this.y + Math.sin(b) * r, .85 + this.rnd() * .3, 1.15 + i * .11, 19); } break;
        case 'wisps': round(6, 1.8, (b, i, x, y) => this.spawn('moth', x, y)); break;
        /* the Eclipse */
        case 'nova': { const n = hot ? 20 : 15, o = this.rnd(); round(n, 1, b => this.dart(f.x, f.y - .9, b + o, 2.3, 13, 'dark')); if (hot) this.after(.55, () => { if (!f.dead && !(f.roar > 0)) for (let i = 0; i < n; i++) this.dart(f.x, f.y - .9, (i + .5) * TAU / n + o, 2, 13, 'dark'); }); this.say('ringout', { x: f.x, y: f.y }); break; }
        case 'stars': mark(this.x, this.y, 1.25, 1.1, 24, { dark: 1 }); for (let i = 0; i < (hot ? 9 : 6); i++) { const b = this.rnd() * TAU, r = 1.6 + this.rnd() * 2.2; mark(this.x + Math.cos(b) * r, this.y + Math.sin(b) * r, 1.05, 1.15 + i * .1, 22, { dark: 1 }); } break;
        case 'spiral': f.spiral = hot ? 3 : 2.2; break;
        case 'blink': { const b = this.rnd() * TAU; this.say('blink', { x: f.x, y: f.y }); f.x = this.x + Math.cos(b) * 3.2; f.y = this.y + Math.sin(b) * 3.4; this.say('blink', { x: f.x, y: f.y }); if (hot) round(8, 1.6, (c, i, x, y) => this.spawn('hound', x, y)); f.act = .7; break; }
        case 'beam': { const n = f.last ? 4 : hot ? 3 : 2, s = this.rnd() < .5 ? 1 : -1; for (let i = 0; i < n; i++) this.zones.push({ k: 'beam', of: f, on: f, x: f.x, y: f.y, a: a + Math.PI / n + i * TAU / n, spin: s * (hot ? .62 : .5), t: 0, wait: 1, life: hot ? 5 : 4.2, len: 10, w: .3, dmg: 18 }); f.do = { k, t: 0, wait: hot ? 5 : 4.2 }; break; }
        case 'halo': for (let i = 0; i < (f.last ? 3 : 2); i++) this.zones.push({ k: 'shock', of: f, x: f.x, y: f.y, r: .5, v: 2.9, max: 9, wait: .7 + i * 1.05, t: 0, dmg: 18, dark: 1, gaps: this.gaps(3, a + i * .8), gw: .4 }); break;
        /* the whole field goes dark but for one circle of light */
        case 'dusk': { const b = this.rnd() * TAU, r = 2.1 + this.rnd() * .5; this.zones.push({ k: 'dusk', of: f, x: this.x + Math.cos(b) * r, y: this.y + Math.sin(b) * r, r: f.last ? 1.25 : 1.5, t: 0, wait: f.last ? 2.3 : 2.7, dmg: 42 }); f.do = { k, t: 0, wait: f.last ? 2.3 : 2.7 }; break; }
      }
    },
    /* the serpent circles the hero, weaving, and its body goes where its head has been */
    swim(f, dt) {
      f.orb = (f.orb === undefined ? -Math.PI / 2 : f.orb) + dt * (f.rage ? .75 : .55); const r = 3 + .6 * Math.sin(f.t * 1.7), dx = this.x + Math.cos(f.orb) * r - f.x, dy = this.y + Math.sin(f.orb) * r * 1.2 - f.y, d = Math.hypot(dx, dy) || 1, s = Math.min(d, (f.rage ? 3.4 : 2.7) * dt); f.x += dx / d * s; f.y += dy / d * s; f.go = 2;
    },
    trail(f) {
      const l = f.trail || (f.trail = Array.from({ length: 36 }, (_, i) => [f.x + Math.sin(i * .28) * .7, f.y - i * .2])); let h = l[0], d = Math.hypot(f.x - h[0], f.y - h[1]); if (d > 6) return; for (; d >= .2; d -= .2) { h = [h[0] + (f.x - h[0]) * .2 / d, h[1] + (f.y - h[1]) * .2 / d]; l.unshift(h); l.pop(); }
    },
    /* where a ring lets one through: n gaps, one of them never far from the hero */
    gaps(n, a) { const o = a + (this.rnd() - .5) * 1.3, l = []; for (let i = 0; i < n; i++) l.push(wrap(o + i * TAU / n)); return l; },
    lane(f, a, len, w, wait, dmg, kind) { this.zones.push({ k: 'lane', of: f, x: f.x, y: f.y, a, len, w, t: 0, wait, dmg, kind }); },
    doing(f, dt) {
      const q = f.do; q.t += dt; const again = () => { q.left--; if (q.left > 0) { q.t = 0; q.stage = 0; q.a = Math.atan2(this.y - f.y, this.x - f.x); return true; } f.do = null; return false; };
      if (q.k === 'charge') { if (q.t < q.wait) { f.atk = .9; return; } const s = 11 * dt; f.x += Math.cos(q.a) * s; f.y += Math.sin(q.a) * s; f.rush = .12; if (Math.hypot(this.x - f.x, this.y - f.y) < f.r + .3) this.hurt(20); if (q.t - q.wait > q.len / 11) { this.say('halt', { x: f.x, y: f.y }); if (again()) this.lane(f, q.a, q.len, .85, q.wait, 0); else f.tired = 1.5; /* out of breath: now is the time to strike */ } return; }
      if (q.k === 'tongue') { f.atk = .9; if (q.t >= q.wait + .28) { if (again()) this.lane(f, q.a, 6.4, .42, q.wait, 13, 'tongue'); } return; }
      if (q.k === 'leap') {
        if (q.stage === 0) { f.pose = 4; if (q.t > .42) { q.stage = 1; q.t = 0; q.x = f.x; q.y = f.y; this.say('jump', { x: f.x, y: f.y }); } return; }
        if (q.stage === 1) { const D = f.rage ? 1.35 : 1.55, u = q.t / D; f.pose = 5; if (u < .2) { q.gx = this.x; q.gy = this.y; } else if (!q.mark) { q.mark = { k: 'mark', of: f, x: q.gx, y: q.gy, r: 1.3, t: 0, wait: D * .8, dmg: 0, soft: 1, clear: 1 }; this.zones.push(q.mark); } const e = u * u * (3 - 2 * u); f.x = q.x + (q.gx - q.x) * e; f.y = q.y + (q.gy - q.y) * e; f.z = Math.sin(Math.min(1, u) * Math.PI) * 3.4;
          if (u >= 1) { f.z = 0; q.mark = null; q.stage = 2; q.t = 0; this.say('land', { x: f.x, y: f.y, r: 1.3 }); if (Math.hypot(this.x - f.x, this.y - f.y) < 1.3) this.hurt(14); if (f.rage) this.zones.push({ k: 'shock', of: f, x: f.x, y: f.y, r: 1.2, v: 2.6, max: 4.6, wait: .7, t: 0, dmg: 11, gaps: this.gaps(4, Math.atan2(this.y - f.y, this.x - f.x)), gw: .45 }); } return; }
        f.pose = 6; if (q.t > .4) { f.pose = 0; if (!again()) f.tired = .9; } return;
      }
      f.atk = .5; if (q.t >= q.wait) f.do = null;
    },
    /* the zones of the great ones; false: over */
    great(z, dt) {
      const dx = this.x - z.x, dy = this.y - z.y, d = Math.hypot(dx, dy); if (z.of && z.of.dead) return false;
      if (z.k === 'lane') { if (z.t >= z.wait && !z.fell) { z.fell = true; if (z.kind) this.say(z.kind, { x: z.x, y: z.y, a: z.a, len: z.len, f: z.of }); const along = dx * Math.cos(z.a) + dy * Math.sin(z.a), side = Math.abs(-dx * Math.sin(z.a) + dy * Math.cos(z.a)); if (z.dmg && along > 0 && along < z.len && side < z.w + .15) { this.hurt(z.dmg); this.mire = this.t + 1.1; } } return z.t < z.wait + .3; }
      if (z.k === 'shock') { if (z.t < z.wait) return true; if (!z.fell) { z.fell = true; this.say('shock', { x: z.x, y: z.y, wood: z.wood, dark: z.dark }); } z.r += z.v * dt; if (Math.abs(d - z.r) < .24) { const a = Math.atan2(dy, dx); if (!z.gaps.some(g => Math.abs(wrap(a - g)) < z.gw)) this.hurt(z.dmg); } return z.r < z.max; }
      if (z.k === 'beam') { z.x = z.on.x; z.y = z.on.y; if (z.t < z.wait) return true; z.a += z.spin * dt; const along = dx * Math.cos(z.a) + dy * Math.sin(z.a), side = Math.abs(-dx * Math.sin(z.a) + dy * Math.cos(z.a)); if (along > .5 && along < z.len && side < z.w + .12) this.hurt(z.dmg); return z.t < z.life && !(z.on.roar > 0); }
      if (z.k === 'dusk') { if (z.t >= z.wait) { this.say('duskfall', { x: z.x, y: z.y, r: z.r }); if (d > z.r) this.hurt(z.dmg); return false; } return true; }
      if (z.k === 'bog') { if (d < z.r) { this.mire = this.t + .2; if ((z.tk = (z.tk === undefined ? .35 : z.tk) - dt) <= 0) { z.tk = .8; this.hurt(4); } } return z.t < z.life; }
      return false;
    }
  });
})(globalThis.LE);
