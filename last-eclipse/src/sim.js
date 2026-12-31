'use strict';
/* One run, without any picture: step(dt) moves the world on, `events` tells the painter and the loudspeaker what happened.
   Lengths are tiles, times are seconds. What one blow sets off is put in a queue and worked through with a limit, so the wildest build can never choke the game. */
(function (LE) {
  const { HERO, ULTS, POWERS, FUSIONS, TRAITS, FOES, OFFERS } = LE, TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, CELL = 1.1, MAXFOES = LE.MAXFOES || 600, MAXSHOTS = 260, MAXGEMS = 240;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + Math.max(-k, Math.min(k, d)); };

  /* ---------- the land goes on for ever; what stands in one square of 8 x 8 tiles is always the same ---------- */
  const LAND = new Map(), SOLID = { oak1: .34, oak2: .3, oak3: .32, ember: .28, blossom1: .3, blossom2: .26, willow1: .3, willow2: .28, pine1: .28, pine2: .25, pine3: .27, shroom1: .24, shroom2: .22, rock1: .5, rock2: .32, crystal1: .28, crystal2: .22, rune: .3, lamp: .24, column: .26, log: .3 };
  /* smooth chance over the whole world, always the same: where the old paths run, where the violet heath begins, where trees stand close */
  const spot = (i, j, n) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(n, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const wide = (x, y, n) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = spot(i, j, n), b = spot(i, j + 1, n); return a + (spot(i + 1, j, n) - a) * u + (b - a + (spot(i + 1, j + 1, n) - spot(i + 1, j, n) - b + a) * u) * v; };
  const squares = new Map(), square = (cx, cy) => { const k = cx * 4099 + cy; let q = squares.get(k); if (q === undefined) { const a = spot(cx, cy, 5); q = cx === 0 && cy === 0 ? null : a < .27 ? { x: cx * 8 + 2.6 + spot(cx, cy, 6) * 2.8, y: cy * 8 + 2.6 + spot(cx, cy, 7) * 2.8, r: a < .13 ? 2.5 : 1.7, kind: a < .05 ? 'gate' : a < .09 ? 'rune' : a < .13 ? 'ruin' : 'lamp' } : null; if (squares.size > 900) squares.clear(); squares.set(k, q); } return q; };
  /* 1 on the old paving, 0 on the grass */
  LE.path = (x, y) => { let v = 1 - Math.abs(wide(x * .062 + 3.3, y * .062 + 8.1, 1) + .22 * (wide(x * .21, y * .21, 2) - .5) - .5) * 15; for (let i = Math.floor(x / 8 - .5), a = i; a < i + 2; a++) for (let j = Math.floor(y / 8 - .5), b = j; b < j + 2; b++) { const q = square(a, b); if (q) v = Math.max(v, (q.r - Math.hypot(x - q.x, y - q.y)) * 1.4 + .5); } v = Math.max(v, (2.1 - Math.hypot(x, y)) * 1.2 + .5); return v < 0 ? 0 : v > 1 ? 1 : v; };
  LE.heath = (x, y) => { const v = (wide(x * .05 + 40, y * .05 + 11, 3) * .75 + wide(x * .13, y * .13, 4) * .25 - .545) * 6 + .5; return v < 0 ? 0 : v > 1 ? 1 : v; };
  LE.land = (cx, cy) => {
    const key = cx + ',' + cy; let l = LAND.get(key); if (l) return l; const r = rng(cx * 73856093 ^ cy * 19349663 ^ 77), one = a => a[Math.floor(r() * a.length)]; l = []; const free = (x, y, d) => Math.hypot(x, y) > 3.2 && l.every(o => Math.hypot(o.x - x, o.y - y) > d + (o.r ? .3 : 0));
    const put = (k, x, y, s) => l.push({ k, x, y, r: SOLID[k] || 0, flip: r() < .5, s: s || .92 + r() * .2 }), add = (pick, d, on) => { for (let i = 0; i < 7; i++) { const x = cx * 8 + r() * 8, y = cy * 8 + r() * 8, p = LE.path(x, y); if ((on ? p > .8 : p < .12) && free(x, y, d)) { put(pick(LE.heath(x, y) > .5), x, y); return; } } };
    const q = square(cx, cy); if (q) { if (q.kind === 'gate') { put('gate', q.x, q.y - .5, 1.05); put('lamp', q.x - 1.9, q.y + .3); put('lamp', q.x + 1.9, q.y + .3); } else if (q.kind === 'rune') { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + .4; put('rune', q.x + Math.cos(a) * 1.75, q.y + Math.sin(a) * 1.5); } } else if (q.kind === 'ruin') { put('column', q.x - 1.4, q.y - .7); put('column', q.x + 1.3, q.y - .9); put('column', q.x + 1.5, q.y + .9); put('lamp', q.x - 1.3, q.y + 1.1); } else put('lamp', q.x, q.y - .4); }
    const close = wide(cx * .37 + 5, cy * .37 + 2, 9), n = close > .58 ? 3 : close > .36 ? 2 : 1; for (let i = 0; i < n; i++) add(h => h ? one(['blossom1', 'blossom2', 'oak3', 'pine3', 'shroom2']) : one(['oak1', 'oak2', 'willow1', 'willow2', 'pine1', 'pine2', 'shroom1', 'ember']), 2.5);
    add(h => one(h ? ['crystal1', 'crystal2', 'rock2', 'log'] : ['rock1', 'rock2', 'log', 'crystal2']), 1.5); for (let i = 0; i < 4; i++) add(h => one(h ? ['tuft2', 'bells2', 'bush2', 'bush3', 'fern2', 'bells2', 'tuft2'] : ['fern1', 'fern2', 'bells1', 'tuft1', 'bush1', 'caps', 'tuft1', 'fern1']), .85); if (r() < .5) add(() => 'tuft1', .7, true);
    if (LAND.size > 400) LAND.clear(); LAND.set(key, l); return l;
  };


  class Run {
    constructor(arm, o = {}) {
      { const Q = this.Q = LE.heaven(o.tree); this.T = Q.t; this.L = Q.L; this.souls = 0; this.hurtAt = -99; }
      this.night = LE.NIGHTS[(o.night || 1) - 1]; this.loot = { wood: 0, silver: 0, gold: 0, eclipse: 0 }; this.lootT = 150; this.ran = 0; this.frenzy = 0; this.totalT = 20; this.danced = 0; this.danceT = 0; this.book = o.book; /* what the weapons have learned over earlier nights */ this.arm(o.gear || { weapon: null, pow: 1, add: {}, E: {}, procs: [], C: {} }, arm);
      this.seed = o.seed === undefined ? Math.floor(Math.random() * 1e9) : o.seed; this.rnd = rng(this.seed); this.vw = 4.1; this.vh = 9.2;
      this.t = 0; this.x = 0; this.y = 0; this.ix = 0; this.iy = 0; this.face = Math.PI / 2; this.moving = false; this.inv = 0; this.surge = 0; this.level = 1; this.xp = 0; this.pending = 0; this.gold = 0; this.kills = 0; this.charge = 0; this.wlv = 1; this.wt = .5; this.strikes = 0; this.hits = 0; this.ultT = 0; this.still = 0;
      this.foes = []; this.shots = []; this.darts = []; this.zones = []; this.gems = []; this.foxes = []; this.twins = []; this.powers = []; this.mix = {}; this.awake = null; this.beat = 0; this.beats = 0; this.traits = {}; this.offers = []; this.events = []; this.queue = []; this.late = []; this.must = []; /* cards still to be shown: never dropped */ this.grid = new Map(); this.buff = { conductor: 0, conductorT: 0 };
      this.grow = { kills: 0, bolts: 0, frozen: 0, burns: 0, strikes: 0 }; this.damage = {}; this.nid = 1; this.spawnT = 0; this.eliteN = 0; this.offerN = 0; this.setN = 0; this.choice = null; this.over = ''; this.dawn = false; this.reactions = 0; this.healed = 0; this.endless = 0; this.fused = [];
      this.begun = true; this.rerolls = 0; this.redraw = 0; this.blessedStart(); this.sum(); this.rerolls = this.A.rerolls || 0; this.hp = this.max;
    }
    /* takes up a weapon and a card; also in the middle of a run. bare: the weapon when the gear holds none */
    arm(g, bare) {
      const k = g.weapon ? g.weapon.k : LE.ARMS[bare] ? bare : 'lantern', w = g.weapon || { ...LE.ARMS[k], k, r: 0 }, B = LE.CLASSES[w.cls].base; this.gear = g; this.C = g.C || {}; this.form = w.form; this.wind = null; this.ultId = g.card && LE.CLASSES[g.card.k].ult || LE.CLASSES[w.cls].ult; if (this.ultId === 'ember' && w.el === 'storm') this.ultId = 'storm';
      this.H = { ...HERO, weapon: w.name, cls: w.cls, el: w.el, cd: w.cd, dmg: w.dmg, range: w.range * (1 + (this.C.range || 0) / 100), levels: LE.FORMS[w.form], icon: w.icon, art: k, more: w.more || 0, returns: !!w.back, hp: HERO.hp + (B.hp || 0), armor: B.armor || 0, speed: HERO.speed + (B.speed || 0), crit: HERO.crit + (B.crit || 0) }; this.fx = w.fx || {}; this.fresh(); this.procs = [...g.procs, ...this.Q.procs].map(p => ({ ...p, c: 0, wait: 0 }));
      if (this.begun) { const q = this.hp / this.max; this.sum(); this.hp = Math.max(1, Math.min(this.max, Math.round(this.max * q))); this.wt = Math.max(this.wt, .3); }
    }
    say(k, o) { if (this.events.length < 900) this.events.push(this.asTwin ? Object.assign({ k, twin: this.asTwin }, o) : Object.assign({ k }, o)); }
    has(id) { return this.traits[id] || 0; }
    /* everything that adds up */
    sum() {
      const A = this.A = { dmg: 0, rate: 0, crit: 0, hp: 0, hpPct: 0, speed: 0, area: 0, pick: 0, xp: 0, armor: 0, regen: 0, luck: 0, gold: 0, count: 0, rerolls: 0, critdmg: 0 }, put = (l, n) => { for (const k in l || {}) A[k] = (A[k] || 0) + l[k] * n; };
      put(this.Q.a, 1); this.C = { ...(this.gear.C || {}) }; for (const c in this.Q.c) this.C[c] = (this.C[c] || 0) + this.Q.c[c]; for (const k in this.traits) { put(TRAITS[k].add, this.traits[k]); for (const c in TRAITS[k].c || {}) this.C[c] = (this.C[c] || 0) + TRAITS[k].c[c] * this.traits[k]; } put(this.gear.add, 1);
      if (this.offers.includes('longnight')) A.xp += 35; if (this.offers.includes('thinskin')) A.hpPct -= 25; if (this.offers.includes('chase')) A.dmg += 35;
      const G = this.grow, step = id => this.has(id) ? Math.floor(G[TRAITS[id].grow] / TRAITS[id].per) : 0; A.dmg += 2 * step('candle'); A.rate += step('endless'); A.crit += .5 * step('jar'); this.E = { fire: 4 * step('sun'), ice: 5 * step('heart'), storm: 4 * step('jar') }; for (const e in this.gear.E) this.E[e] = (this.E[e] || 0) + this.gear.E[e];
      const max = Math.max(20, Math.round((this.H.hp + A.hp) * Math.max(.2, 1 + A.hpPct / 100))); A.armor += this.H.armor || 0; if (this.max && max > this.max) this.hp += max - this.max; this.max = max; this.hp = Math.min(this.hp === undefined ? max : this.hp, max);
    }
    get rate() { return (this.frenzy > 0 ? 2 : 1) * (1 + (this.A.rate + (this.moving ? 22 * this.has('runner') : 0) + 2 * this.buff.conductor + this.swift + (this.T.study && !LE.WAYS[this.H.art].gauge ? this.T.study / 3 : 0) + this.danced * (this.C.dance || 0)) / 100); }
    get area() { return (1 + this.A.area / 100) * (this.frenzy > 0 ? 1.5 : 1); }
    get min() { return this.t / 45; } /* the night's own minute: eight of them pass in six, so its whole rise is kept */
    /* what the slain are worth: paid at the end of every run, also when the hero falls early; and the coins that still lie on the field */
    get bounty() { return Math.floor(this.kills / 5 * (1 + (this.T.bounty || 0) / 100) * (1 + .25 * (this.night.n - 1)) * (1 + this.A.gold / 100)); }
    get lying() { let n = 0; for (const g of this.gems) if (g.k === 'coin') n += g.v; return n; }
    get need() { return Math.round((4 + this.level * 3.8 + Math.pow(this.level, 1.8)) / 1.6); } /* quick levels, so fusions come early; the night is hardier for it */
    /* so many foes must fall before the great skill comes, by itself */
    get ultNeed() { return Math.round((42 + Math.min(100, this.level * 3.4)) * ULTS[this.ultId].at / (1 + (this.C.ult || 0) / 100)); }
    /* every skill that is at work, also those inside a wild fusion or an Eclipse */
    get skills() { const l = [], add = p => { if (p.sub) p.sub.forEach(add); else l.push(p); }; this.powers.forEach(add); return l; }
    power(id) { const find = l => { for (const p of l) { if (p.id === id) return p; const q = p.sub && find(p.sub); if (q) return q; } }; return find(this.powers); }
    /* the numbers of a skill at its step. A fusion has five steps too: it begins below its written strength and ends above it */
    num(p) { if (POWERS[p.id]) return POWERS[p.id].n(p.lv); const q = FUSIONS[p.id].n(1 + (p.lv - 1) / 2); if (q.k) q.k = Math.floor(q.k); return q; }

    /* ---------- one moment ---------- */
    step(dt) {
      if (this.over || this.choice) return; this.t += dt; this.inv -= dt; if (this.still > 0) this.still -= dt; const B = this.buff; if ((B.conductorT -= dt) <= 0) B.conductor = 0;
      const m = Math.hypot(this.ix, this.iy); this.moving = m > .12; if (this.moving) { const v = this.H.speed * (1 + this.A.speed / 100) * (this.mire > this.t ? .62 : 1) * Math.min(1, m) / m; this.x += this.ix * v * dt; this.y += this.iy * v * dt; this.face = Math.atan2(this.iy, this.ix); this.ran += v * dt; if (this.ran >= .5) { this.ran = 0; this.stir('run'); } }
      if (this.procs.length || this.gear.total) this.own(dt); if (this.t > this.lootT) { this.lootT += 150; this.find('wood'); }
      if (this.A.regen && !this.has('contract')) this.heal(this.A.regen * dt, true);
      this.acting(dt); this.index(); if (this.charge >= this.ultNeed && this.company()) this.ult(); this.heavens(dt); this.living(dt); this.weapon(dt); for (const p of this.powers) this.cast(p, dt); this.moveShots(dt); this.moveZones(dt); this.moveFoxes(dt); if (this.twins.length) this.moveTwins(dt); this.moveFoes(dt); this.moveDarts(dt); this.moveGems(dt); this.director(dt);
      if (this.ultT > 0) { this.ultT -= dt; if ((this.ultB = (this.ultB || 0) - dt) <= 0) { this.ultB = .15; const l = this.foes.filter(f => this.seen(f)); if (l.length) { const f = l[Math.floor(this.rnd() * l.length)]; if (this.ultId === 'knives') { this.ultB = .075; this.say('knife', { x: f.x, y: f.y, a: this.rnd() * TAU }); this.burst(f.x, f.y, .8, this.ultDmg * .4, { el: 'shadow', src: 'ult' }); } else { this.say('strike', { x: f.x, y: f.y }); this.burst(f.x, f.y, 1.1, this.ultDmg * .62, { el: 'storm', src: 'ult' }); } } } }
      if (this.late.length) { const go = this.late.filter(q => (q.t -= dt) <= 0); this.late = this.late.filter(q => q.t > 0); for (const q of go) q.fn(); } for (let n = 0; this.queue.length && n < 70; n++) this.queue.shift()(); if (this.must.length && !this.choice && !this.over) this.must.shift()();
      let j = 0; for (const f of this.foes) if (!f.dead) this.foes[j++] = f; this.foes.length = j;
      if (this.pending && !this.choice && !this.over && !this.scene) { this.pending--; this.open('level'); }
    }
    seen(f) { return Math.abs(f.x - this.x) < this.vw + .4 && Math.abs(f.y - this.y) < this.vh + .6; }
    index() { const g = this.grid; if (g.size > 1200) g.clear(); else for (const l of g.values()) l.length = 0; for (const f of this.foes) { if (f.dead) continue; const k = Math.floor(f.x / CELL) * 5003 + Math.floor(f.y / CELL), l = g.get(k); if (l) l.push(f); else g.set(k, [f]); } }
    near(x, y, r, fn) { const q = r + .85, g = this.grid, x1 = Math.floor((x + q) / CELL), y1 = Math.floor((y + q) / CELL); for (let i = Math.floor((x - q) / CELL); i <= x1; i++) for (let j = Math.floor((y - q) / CELL); j <= y1; j++) { const l = g.get(i * 5003 + j); if (l) for (const f of l) if (!f.dead) { const d = Math.hypot(f.x - x, f.y - y); if (d < r + f.r) fn(f, d); } } }
    closest(x, y, r, skip) { let b = null, m = 1e9; this.near(x, y, r, (f, d) => { if (d < m && !(skip && skip.has(f))) { m = d; b = f; } }); return b; }
    crowd(r) { let b = null, n = 0; for (let i = 0; i < 9 && this.foes.length; i++) { const f = this.foes[Math.floor(this.rnd() * this.foes.length)]; if (Math.hypot(f.x - this.x, f.y - this.y) > r || !this.seen(f)) continue; let k = 0; this.near(f.x, f.y, 1.5, q => { k += q.boss ? 4 : 1; }); if (k > n) { n = k; b = f; } } return b; }

    /* the great skill waits until it is worth it */
    company() { let n = 0; for (const f of this.foes) if (this.seen(f) && Math.hypot(f.x - this.x, f.y - this.y) < 5) { n += f.boss || f.elite ? 5 : 1; if (n >= 5) return true; } return false; }
    /* ---------- the weapon in the hand ---------- */
    weapon(dt) {
      if (this.scene) return; this.wt -= dt * this.rate; if (this.danceT > 0 && (this.danceT -= dt) <= 0) this.danced = 0;
      if (this.wind) { const w = this.wind; if ((w.t -= dt) > 0) return; this.wind = null; const g = w.f.dead ? this.closest(this.x, this.y, this.H.range * Math.sqrt(this.area) + .5) : w.f; if (g) this.lands(g); return; }
      if (this.wt > 0) return; const f = this.closest(this.x, this.y, this.H.range * Math.sqrt(this.area)); if (!f) { this.wt = .08; return; } this.wt = this.H.cd / (this.wlv > 3 && this.form !== 'chain' ? 1.25 : 1);
      /* first the arm goes back, then the blow lands: what is seen and what happens belong together. A hammer blow has its waiting time in itself */
      const all = this.wt / this.rate, blow = this.form === 'blow', lead = blow ? .2 : Math.min(.15, all * .34); this.aim = Math.atan2(f.y - this.y, f.x - this.x); this.say('swing', { a: this.aim, lead, all }); if (blow) this.lands(f); else this.wind = { f, t: lead };
    }
    lands(f) {
      this.strike(f, true); if (this.awake && ++this.beat >= 9) { this.beat = 0; const P = LE.partsOf(this.awake); this.super(P[this.beats++ % P.length], f, .5, { id: this.awake }); this.say('awake', { el: POWERS[P[0]].el }); } if (this.twins.length) this.mirror(); const twice = (this.C.twice || 0) / 100; if (twice && this.rnd() < twice) this.after(.1, () => { const g = f.dead ? this.closest(this.x, this.y, this.H.range) : f; if (g) this.strike(g); });
      if (this.has('echo') && this.rnd() < .14 * this.has('echo')) this.then(() => { if (!f.dead) { this.say('echo'); this.strike(f); } });
    }
    /* every reflection strikes where it stands, with a part of the strength */
    mirror() { const x = this.x, y = this.y, a = this.aim, c = this.procs, n = this.strikes; this.procs = []; for (const w of this.twins) { this.x = w.x; this.y = w.y; const g = this.closest(w.x, w.y, this.H.range * Math.sqrt(this.area)); if (!g) continue; this.asTwin = w; this.soft = w.mul; this.strike(g); w.a = this.aim; this.soft = 1; this.asTwin = null; } this.x = x; this.y = y; this.aim = a; this.procs = c; this.strikes = n; }
    moveTwins(dt) { let j = 0; for (const w of this.twins) { w.t += dt; if (w.t > w.life) { this.say('twinout', { x: w.x, y: w.y }); continue; } const a = w.i * TAU / Math.max(1, this.twins.length) + 2.5 + this.t * .25, gx = this.x + Math.cos(a) * 1.15, gy = this.y + Math.sin(a) * .85, dx = gx - w.x, dy = gy - w.y, d = Math.hypot(dx, dy), v = Math.min(d * 5, 4.4); w.go = v > .5; if (d > .02) { w.x += dx / d * v * dt; w.y += dy / d * v * dt; if (w.go) w.face = Math.atan2(dy, dx); } this.twins[j++] = w; } this.twins.length = j; }
    strike(f, seen) {
      this.strikes++; this.count('strikes', 1); const five = this.has('fifth') && this.strikes % 5 === 0, N = this.way(f), dmg = this.might * N.d * (this.soft || 1) * (five ? 1 + this.has('fifth') : 1) * (this.C.heavy && this.strikes % 5 === 0 ? 1 + this.C.heavy / 100 : 1), close = Math.hypot(f.x - this.x, f.y - this.y) < 1, a = seen && close ? this.aim : Math.atan2(f.y - this.y, f.x - this.x), /* in the thick of them the arm goes where it was raised for */ n = this.A.count, L = this.wlv, Z = N.a; this.aim = a; if (!seen) this.say('swing', { a, lead: 0, all: .4 });
      if (this.H.art === 'runes') { const k = 4 + (L > 2) + n, hops = 4 + (L > 1) + (L > 3) + (L > 4 ? 3 : 0); for (let i = 0; i < k; i++) { const s = this.own_({ k: 'disc', art: 'runes', dmg: dmg * (i ? .85 : 1), r: .5, left: hops, life: 1.4, i, n: k, a: a + (i - (k - 1) / 2) * .24, look: 'star', top: 8.2 }); } }
      else if (this.H.art === 'hourglass') { const used = new Set(), k = (L > 4 ? 2 : 1) + (n ? 1 : 0); for (let i = 0; i < k; i++) { const g = i ? this.closest(f.x, f.y, 6, used) || this.any(this.H.range) || f : f; used.add(g); this.sand(g.x, g.y, dmg * (i ? .7 : 1), L); } }
      else if (this.H.art === 'tarot') { const all = L > 4 && this.strikes % 4 === 0, turn = (this.strikes - 1) % 3; (all ? [0, 1, 2] : [turn]).forEach(e => this.deal(e, a + (all ? (e - 1) * .34 : 0), dmg * (all && e !== turn ? .8 : 1), L, n)); }
      else if (this.H.art === 'celestial') { const g = Math.sqrt(this.area) * (L > 1 ? 1.1 : 1), way = this.strikes % 2 ? 1 : -1, v = dmg * (L > 2 ? 1.15 : 1);
        this.pole('sweep', a, way, 2.9 * g, v, { span: 2.8, d: .2, life: .3 });
        if (L > 4) this.pole('sweep', a + Math.PI, way, 2.4 * g, v * .6, { span: 2.4, d: .2, life: .3 });
        if (this.strikes % (L > 4 ? 2 : 3) === 0) for (let i = 0; i < 1 + (n ? 1 : 0); i++) this.wave(a + (i ? .42 : 0), dmg * (i ? .6 : .9), g); }
      else if (this.H.art === 'riftfang') { const g = Math.sqrt(this.area) * (L > 1 ? 1.12 : 1), form = (this.strikes - 1) % 3, way = this.strikes % 2 ? 1 : -1, v = dmg * (L > 2 ? 1.15 : 1);
        if (form === 0) { this.ink(a, way, 3.3 * g, v, {}); if (L > 4) this.ink(a + Math.PI, way, 2.7 * g, v * .6, {}); }
        else if (form === 1) { const c = this.crowd(this.H.range) || f, q = a + Math.PI / 2; for (let i = 0; i < 1 + (L > 4 ? 1 : 0); i++) this.gash(c.x, c.y, q + i * Math.PI / 2 + .35, 3.2 * g, v * (i ? .8 : 1.35), .34, {}); }
        else { const c = this.crowd(this.H.range) || f, k = 1 + (L > 3 ? 1 : 0) + (n ? 1 : 0); for (let i = 0; i < k; i++) this.fangBite(c.x + Math.cos(a) * i * 1.5 * g, c.y + Math.sin(a) * i * 1.5 * g, a, v * (i ? .75 : 1.2), g, .26 + i * .12); } }
      else if (this.H.art === 'naginata') { const g = Math.sqrt(this.area) * (L > 1 ? 1.1 : 1), way = this.strikes % 2 ? 1 : -1, v = dmg * (L > 2 ? 1.15 : 1);
        this.pole('sweep', a, way, 3.4 * g, v, { span: 3.2, d: .2, life: .34 });
        if (L > 4) this.pole('sweep', a + Math.PI, way, 2.7 * g, v * .6, { span: 2.6, d: .2, life: .34 });
        if (this.strikes % 3 === 0) { const k = (L > 4 ? 3 : 1) + (n ? 1 : 0); for (let i = 0; i < k; i++) this.windblade(a + (i - (k - 1) / 2) * .34, dmg * .8, g); } }
      else if (this.H.art === 'nightstep') { const g = Math.sqrt(this.area) * (L > 1 ? 1.1 : 1), v = dmg * (L > 2 ? 1.15 : 1), form = (this.strikes - 1) % 3, c = this.crowd(this.H.range) || f;
        if (form === 2) this.moonSpin((L > 4 ? 3.5 : 2.9) * g, v * 1.1);
        else if (form === 1) this.slits((L > 3 ? 7 : 5) + n, v * .75, this.H.range + .5);
        else this.crossCut(c.x, c.y, v, 3 * g); }
      else if (this.H.art === 'venombow') { const R = 2.8 * Math.sqrt(this.area) * (L > 1 ? 1.15 : 1), way = this.strikes % 2 ? 1 : -1;
        for (let i = 0; i < (L > 4 ? 2 : 1); i++) this.zones.push({ k: 'eden', x: this.x, y: this.y, R: R * (i ? .82 : 1), way, a0: a - way * 1.1 + i * Math.PI, t: 0, d: .34, life: .48, dmg: dmg * (i ? .6 : 1) * (L > 2 ? 1.15 : 1), met: new Set() });
        for (let i = 0; i < n; i++) { const g = this.any(this.H.range) || f; this.vine(g.x, g.y, .8, dmg * .6); }
        if (this.strikes % (L > 4 ? 2 : 3) === 0) this.flowerUp(f.x, f.y, dmg * .4); }
      else if (this.H.art === 'soul') { const k = 2 + (L > 2) + n, used = new Set(); for (let i = 0; i < k; i++) { const g = this.closest(this.x, this.y, this.H.range, used) || f; used.add(g); const s = this.own_({ k: 'disc', art: 'soul', dmg: dmg * (i ? .75 : 1), r: .34, left: 1 + (L > 3), life: 2, i, n: k, a: a + (i - (k - 1) / 2) * .8, top: 8 }); if (s) s.goal = g; } }
      else if (this.H.art === 'book') { const P_ = L > 4 && this.strikes % 4 === 0, turn = (this.strikes - 1) % 3; for (const e of P_ ? [0, 1, 2] : [turn]) this.throwGem(e, e === turn ? f : this.any(this.H.range) || f, dmg * (P_ && e !== turn ? .7 : 1), L > 2, n); }
      else if (this.form === 'spark') { const k = 1 + (L > 1) + n; for (let i = 0; i < k; i++) this.shoot({ k: 'spark', x: this.x + Math.cos(a) * .35, y: this.y - .1 + Math.sin(a) * .3, a: a + (i - (k - 1) / 2) * .2, v: 8.2, life: 1.05, r: .2, dmg, burst: .62 * (L > 2 ? 1.35 : 1) * this.area * Z, five, art: this.H.art, el: this.H.el }); }
      else if (this.form === 'chain') { const go = () => this.bolt(this.x, this.y - .5, f, dmg * (L > 2 ? 1.2 : 1), 2 + (L > 1) + (L > 3) + n + N.k, { w: true, src: 'weapon' }); go(); if (L > 4) this.then(() => { if (!f.dead) go(); }); }
      else if (this.form === 'blow') { const far = Math.min(1.75, Math.max(.8, Math.hypot(f.x - this.x, f.y - this.y))), R = 1.4 * (L > 1 ? 1.25 : 1) * this.area * Z, blow = q => { const x = this.x + Math.cos(q) * far, y = this.y + Math.sin(q) * far; this.zones.push({ k: 'blow', x, y, r: R, t: 0, wait: .2, dmg: dmg * (q === a ? 1 : .7), stun: L > 2 ? .55 : 0, a: q, wave: L > 4, twin: !!this.asTwin }); }; blow(a); for (let i = 0; i < n; i++) blow(a + Math.PI * (i + 1) / Math.max(1, n + .001) * (n > 1 ? 1 : 1)); }
      else if (this.form === 'arrow') { const k = 1 + (L > 1) + n + (this.H.more); for (let i = 0; i < k; i++) this.shoot({ k: 'arrow', art: this.H.art, el: this.H.el, x: this.x + Math.cos(a) * .3, y: this.y + Math.sin(a) * .25, a: a + (i - (k - 1) / 2) * .13, v: 12.5, life: .72, r: .2, dmg, pierce: 1 + (L > 2 ? 2 : 0) + (this.H.art === 'dragonbow' ? 2 : 0), split: L > 4, five }); }
      else if (this.form === 'lob') { const k = 1 + (L > 2) + n; for (let i = 0; i < k; i++) { const g = i ? this.crowd(this.H.range) || f : f; this.lob(g.x + (i ? (this.rnd() - .5) * .8 : 0), g.y + (i ? (this.rnd() - .5) * .8 : 0), dmg, '', !i && this.prime && !this.asTwin && this.beatN % 4 === 0); } }
      else if (this.form === 'sweep' || this.form === 'spin' || this.form === 'cross') { const R = this.H.range * (L > 1 ? 1.2 : 1) * Math.sqrt(this.area) * Z * (this.form === 'cross' ? 1.05 : 1), v = dmg * (L > 2 ? 1.2 : 1), wide = this.form === 'spin' || N.full ? 9 : this.form === 'cross' ? 1.05 : 1.35, blow = (q, late) => { this.say('wield', { form: this.form, a: q, r: R, el: this.H.el, art: this.H.art, late, all: N.full, x: this.x, y: this.y }); let first = true; this.near(this.x, this.y, R, g => { const b = Math.atan2(g.y - this.y, g.x - this.x); if (Math.abs(turn(q, b, 9) - q) > wide) return; this.hit(g, v, { el: this.H.el, w: first, src: 'weapon', ...this.fx }); first = false; }); };
        if (N.full && this.H.art === 'greatsword') { this.cleave(a, v, n); }
        else { const k = 1 + n + (this.form === 'cross' ? 1 + 2 * (L > 4) : +(L > 4)); for (let i = 0; i < k; i++) if (!i) blow(a, 0); else this.after(.11 * i, () => blow(this.form === 'cross' ? a + (this.rnd() - .5) * .7 : a + Math.PI * i, i)); } }
      else if (this.form === 'hole') { const k = 1 + n + (L > 4); for (let i = 0; i < k; i++) { const g = i ? this.crowd(this.H.range) || f : f; this.zones.push({ k: 'rift', x: g.x, y: g.y, r: 1.3 * (L > 1 ? 1.2 : 1) * this.area, t: 0, life: 1.5, mine: 1, dmg: dmg * (L > 2 ? 1.2 : 1) * .62, src: 'weapon', art: this.H.art }); } }
      else { const rings = this.H.art === 'chakram', hand = this.strikes & 1, w = .85 * (L > 1 ? 1.25 : 1) * this.area * Z, one = q => { const c = rings ? (hand ? -1 : 1) * (Math.abs(turn(0, q - a, 9)) > 2 ? -1 : 1) : 0; /* a ring leaves wide of the mark and curves in on it */ this.shoot({ k: 'slash', x: this.x + Math.cos(q) * .3, y: this.y + Math.sin(q) * .3, a: q - c * .55, v: rings ? 8 : 7.4, life: (rings ? .8 : .52) * Math.sqrt(this.area), r: w, dmg, pierce: 99, back: L > 4 || this.H.returns, five, art: this.H.art, curl: c, hand }); }; one(a); if (rings && N.gate) this.zones.push({ k: 'rift', x: f.x, y: f.y, r: 1.7 * this.area, t: 0, life: 1.5, mine: 1, dmg: dmg * .25, src: 'weapon', art: 'chakram' }); if (L > 2) one(a + Math.PI); for (let i = 0; i < n; i++) one(a + (i % 2 ? -1 : 1) * (.7 + .4 * Math.floor(i / 2))); }
      this.finale(f, a, dmg, N); if (seen && !this.asTwin) this.struck(); this.say('fire', { form: this.form, el: this.H.el, a, five }); if (this.procs.length) this.stir('strike');
    }
    lob(x, y, dmg, src, big) { if (this.zones.length < 90) this.zones.push({ k: 'flask', x0: this.x, y0: this.y, x, y, t: 0, wait: .42 + Math.hypot(x - this.x, y - this.y) * .035, dmg, src, big }); }
    shoot(o) { if (this.shots.length >= MAXSHOTS) return; o.t = 0; if (this.asTwin) o.twin = true; o.vx = Math.cos(o.a) * o.v; o.vy = Math.sin(o.a) * o.v; o.id = this.nid++; this.shots.push(o); return o; }
    /* lightning from a point to a foe, and on from there */
    /* the gauntlets: 0 a ball of fire that bursts, 1 a shard of frost that bursts, 2 lightning from the knuckles */
    throwGem(e, f, dmg, big, more) {
      if (!f || f.dead) return; this.say('cast', { x: this.x, y: this.y, a: Math.atan2(f.y - this.y, f.x - this.x), e });
      if (e === 2) return this.bolt(this.x, this.y - .5, f, dmg * .9, 2 + (big ? 1 : 0) + more, { w: true, src: 'weapon', shock: 1 });
      const s = this.own_({ k: 'orb', art: 'book', el: e ? 'ice' : 'fire', dmg, r: .32, burst: (big ? 1.5 : 1.15) * Math.sqrt(this.area), life: 2, i: 0, n: 1, a: Math.atan2(f.y - this.y, f.x - this.x), v: 7.5, top: 9 }); if (s) { s.free = true; s.goal = f; }
    }
    bolt(x, y, f, dmg, jumps, o) { const met = new Set(); let px = x, py = y; for (let i = 0; i < jumps + 1 && f; i++) { met.add(f); this.say('bolt', { x: px, y: py, x2: f.x, y2: f.y - .35, w: !!o.w, n: i, src: o.src }); px = f.x; py = f.y - .35; this.hit(f, dmg * Math.pow(.86, i), Object.assign({ el: 'storm', shock: 1 }, o, i ? { w: false } : null)); f = this.closest(f.x, f.y, 2.7, met); } }

    /* ---------- a blow: o.el element, o.w from the weapon itself, o.d how many blows led to this one ---------- */
    hit(f, dmg, o) {
      if (f.dead || f.enter > 0 || f.roar > 0) return; const d = o.d || 0; let v = dmg * this.gear.pow * (1 + this.A.dmg / 100) * (1 + ((this.E[o.el] || 0)) / 100); if (f.poison > 0) v *= 1 + .22 * this.has('venom'); if (f.burn > 0 && this.H.el === 'fire') v *= 1.15; v *= this.blessed(f, o) * this.starry(f, o); if (f.tired > 0) v *= 1.3; if (f.shock > 0) v *= 1.12; if (f.mark === 'stone') v *= .62; if (o.src === 'weapon' && !o.tick && !this.twinHit) v *= this.touch(f, o);
      let crit = false; if (!o.tick) { const c = (this.H.crit + this.A.crit + (f.frozen > 0 ? 18 : 0) + (this.mix[o.src] && this.mix[o.src].el === 'moon' ? 25 : 0)) / 100 + this.eye(f, o); crit = this.rnd() < c; if (this.sure && o.w) { this.sure = false; crit = true; } if (crit) { v *= (2 + this.A.critdmg / 100 + Math.max(0, c - 1 - (this.red ? 1 : 0))) * this.critical(f, o); this.crits = (this.crits || 0) + 1; } } v *= .92 + this.rnd() * .16;
      const src = o.src === 'weapon' && (this.asTwin || this.twinHit) ? this.power('mooncourt') ? 'mooncourt' : 'twin' : o.src || 'other'; f.hp -= v; f.flash = .1; this.damage[src] = (this.damage[src] || 0) + v; this.say('hit', { f, x: f.x, y: f.y, v, crit, el: o.el, tick: !!o.tick, w: !!o.w });
      if (o.el === 'storm' && !o.tick) { this.count('bolts', 1); if (this.has('conductor')) { this.buff.conductor = Math.min(20, this.buff.conductor + 1); this.buff.conductorT = 4; } }
      if (o.burn && this.rnd() < o.burn) this.apply(f, 'burn', o); if (o.chill) this.apply(f, 'chill', o); if (o.freeze && this.rnd() < o.freeze) this.apply(f, 'freeze', o); if (o.poison) this.apply(f, 'poison', o); if (o.shock) this.apply(f, 'shock', o); if (o.stun && !f.boss) f.stun = Math.max(f.stun || 0, o.stun);
      if (o.src === 'weapon' && !o.tick) { const C = this.C; if (C.open) f.open = this.t + 3; if (C.daze && !f.boss && this.rnd() * 100 < C.daze) f.stun = Math.max(f.stun || 0, .7); if (C.pois && this.rnd() * 100 < C.pois) this.apply(f, 'poison', { pd: 4 * this.lift }); if (C.exec && !f.boss && !f.elite && f.hp > 0 && f.hp < f.max * C.exec / 100) { this.say('exec', { x: f.x, y: f.y }); f.hp = 0; } }
      if (o.src === 'weapon') this.edged(f, o); if (this.T.giant && f.elite && f.hp > 0 && f.hp < f.max * .15) { this.say('exec', { x: f.x, y: f.y }); f.hp = 0; }
      { const M = this.mix[o.src]; if (M && M.el && !f.dead) this.carry(f, M.el, o); }
      if (o.w) { this.hits++; const s = this.power('stars'); if (s && this.hits % 8 === 0) { const q = this.num(s); this.stars_(this.x, this.y - .4, q.k + this.A.count, q.dmg, 'stars'); } }
      if (crit) { if (this.procs.length && d < 1) this.stir('crit', f); if (this.has('contract')) this.heal(1); const c = this.power('chain'); if (c && d < 1 && !(c.wait > 0)) { const q = this.num(c); c.wait = q.icd; this.then(() => { const g = this.closest(f.x, f.y, 2.6, new Set([f])) || (f.dead ? null : f); if (g) this.bolt(f.x, f.y - .35, g, q.dmg * this.lift, q.j - 1 + this.A.count, { src: 'chain', d: d + 1 }); }); } }
      if (f.boss) this.turning(f); if (f.hp <= 0) this.kill(f, o, -f.hp);
    }
    /* what the class card adds to a blow */
    blessed(f, o) {
      const C = this.C; let v = 1; if (FUSIONS[o.src]) { const p = this.power(o.src); v = p ? [.6, .72, .85, 1, 1.2][p.lv - 1] : 1; } if (o.src === 'weapon') v *= 1 + (C.wdmg || 0) / 100; else if (C.magic && (POWERS[o.src] || FUSIONS[o.src])) v *= 1 + C.magic / 100; if (C.open && f.open > this.t) v *= 1 + C.open / 100; if (C.fury) v *= 1 + C.fury / 100 * (1 - this.hp / this.max); if (C.far && Math.hypot(f.x - this.x, f.y - this.y) > 2.8) v *= 1 + C.far / 100; if (C.first && f.hp >= f.max * .99) v *= 1 + C.first / 100;
      if (C.frail && (f.poison > 0 || f.burn > 0 || f.chill > 0 || f.frozen > 0)) v *= 1 + C.frail / 100; if (C.harvest) v *= 1 + C.harvest / 100 * Math.floor(this.kills / 100); if (C.react && o.src === 'reaction') v *= 1 + C.react / 100; const M = this.mix[o.src]; if (M) v *= M.k; if (f.weak > this.t) v *= 1.2; return v;
    }
    /* who shares a place with whom: their elements, and how much harder they hit */
    blend() { this.mix = {}; const go = (p, k) => { if (p.id[0] === '*') p.sub.forEach(c => go(c, k * 1.25)); else if (p.sub) { const [a, b] = LE.skill(p.id).wild, same = POWERS[a].el === POWERS[b].el; this.mix[a] = { el: same ? '' : POWERS[b].el, k: k * (same ? 1.3 : 1.08) }; this.mix[b] = { el: same ? '' : POWERS[a].el, k: k * (same ? 1.3 : 1.08) }; } else if (k > 1) this.mix[p.id] = { el: '', k }; const lv = p.lv; if (p.sub) for (const c of p.sub) { c.lv = lv; c.in = true; } }; for (const p of this.powers) go(p, 1); }
    /* a skill that carries the element of its partner */
    carry(f, el, o) { if (el === 'fire') { if (this.rnd() < .45) this.apply(f, 'burn', o); } else if (el === 'ice') { this.apply(f, 'chill', o); if (this.rnd() < .12) this.apply(f, 'freeze', o); } else if (el === 'storm') this.apply(f, 'shock', o); else if (el === 'poison') this.apply(f, 'poison', { pd: 5 * this.lift }); else if (el === 'star') { if (!f.boss && this.rnd() < .3) f.stun = Math.max(f.stun || 0, .6); } else if (el === 'shadow') f.weak = this.t + 3; else if (el === 'wind') f.chillW = Math.max(f.chillW || 0, 1.2); }
    get lift() { return 1 + .055 * (this.level - 1); }     /* powers grow with you a little, as the weapon does */
    stars_(x, y, k, dmg, src) { for (let i = 0; i < k; i++) this.shoot({ k: 'star', x, y, a: -Math.PI / 2 + (i - (k - 1) / 2) * (TAU / Math.max(6, k)), v: 5.2, life: 2.1, r: .22, dmg: dmg * this.lift, seek: 1, src }); }
    burst(x, y, r, dmg, o) { this.near(x, y, r, f => this.hit(f, dmg, o)); }
    apply(f, s, o) {
      if (f.dead) return; const boss = f.boss ? .35 : 1;
      if (s === 'burn') { const v = 2.6 * this.lift + (o.bd || 0); f.burnV = Math.max(f.burn > 0 ? f.burnV : 0, v); f.burn = 3; if (f.poison > 0) this.react(f, 'wild'); else if (f.chill > 0 || f.frozen > 0) { this.react(f, 'steam'); f.chill = 0; } }
      else if (s === 'chill') { f.chill = Math.max(f.chill || 0, 2.4); if (f.burn > 0) this.react(f, 'steam'); }
      else if (s === 'freeze') { if (f.boss || f.icy > 0) return; f.frozen = 1.7; f.icy = 3.6; f.chill = Math.max(f.chill || 0, 3); this.count('frozen', 1); this.say('frozen', { f }); }
      else if (s === 'poison') { f.poisonV = Math.max(f.poison > 0 ? f.poisonV : 0, o.pd || 3); f.poison = 3; if (f.burn > 0) this.react(f, 'wild'); }
      else if (s === 'shock') { f.shock = 2 * boss + 1; if (f.chill > 0 || f.frozen > 0) this.react(f, 'crack'); }
    }
    /* two elements meet */
    react(f, k) {
      if (f.rc > 0 || this.queue.length > 120) return; f.rc = 1.5; this.reactions++; const big = this.has('stone') ? 2 : 1, r = (k === 'wild' ? 1.35 : 1.1) * (big > 1 ? 1.35 : 1) * this.area * (1 + (this.T.wide || 0) / 100), dmg = (16 + this.level * 2.6) * big, x = f.x, y = f.y;
      this.bloomed(f, k); const twice = this.T.twiceburnt && this.rnd() * 100 < this.T.twiceburnt; if (twice) this.after(.25, () => { this.say('react', { name: k, x, y, r }); this.near(x, y, r, g => this.hit(g, dmg, { el: k === 'wild' ? 'fire' : k === 'steam' ? 'ice' : 'storm', src: 'reaction', d: 1 })); });
      this.then(() => { this.say('react', { name: k, x, y, r }); this.near(x, y, r, g => this.hit(g, dmg, { el: k === 'wild' ? 'fire' : k === 'steam' ? 'ice' : 'storm', src: 'reaction', d: 1, burn: k === 'wild' ? .5 : 0 })); if (k === 'crack') for (let i = 0; i < 3; i++) this.shard(x, y, i * TAU / 3 + this.rnd()); });
    }
    shard(x, y, a, src) { this.shoot({ k: 'shard', x, y, a, v: 7, life: .55, r: .2, dmg: 9 * this.lift, pierce: 2, src: src || 'shatter' }); }
    count(k, n) { const G = this.grow, was = G[k]; G[k] += n; for (const id in this.traits) { const T = TRAITS[id]; if (T.grow === k && Math.floor(G[k] / T.per) > Math.floor(was / T.per)) { this.sum(); this.say('grew', { id }); } } }
    kill(f, o, over) {
      if (this.H.art === 'nightstep' && !this.chaining) this.surge = Math.min(1, this.surge + (this.t - (this.hurtAt === undefined ? -9 : this.hurtAt) > 4 ? 1.6 : 1) / 130);
      if (f.dead) return; f.dead = true; this.kills++; { const C = this.C; if (C.dance) { this.danced = Math.min(15, this.danced + 1); this.danceT = 4; } if (C.sure && this.rnd() * 100 < C.sure) this.sure = true; if (C.sip && this.rnd() * 100 < C.sip) this.heal(1, true); } if (o.src !== 'ult') this.charge = Math.min(this.ultNeed, this.charge + (f.elite ? 8 : f.boss ? 40 : 1)); this.count('kills', 1); this.fallen(f, o); this.starfall(f, o); if (this.procs.length) this.stir('kill', f); this.say('die', { f, x: f.x, y: f.y, el: o.el }); const d = o.d || 0, F = f.F;
      if (this.H.art === 'soul' && !f.boss && !this.over && this.kills % (this.wlv > 4 ? 4 : 6) === 0) this.raise(f.x, f.y, f.type, this.H.dmg * this.lift * .5);
      let xp = F.xp * (f.elite ? 7 : 1); for (; xp > 0;) { const v = xp >= 20 ? 20 : xp >= 5 ? 5 : 1; xp -= v; this.drop(v === 1 ? 'xp' : v === 5 ? 'xp5' : 'xp20', f, v); if (this.gems.length > MAXGEMS + 40) break; }
      const g = 1 + this.A.gold / 100; if (this.rnd() < .055 || f.elite || f.boss) this.drop('coin', f, Math.max(1, Math.round((f.boss ? 40 : f.elite ? 10 : 1 + this.rnd() * (1 + this.min * .35)) * g))); if (this.rnd() < .009 * (1 + (this.T.hearts || 0) / 100)) this.drop('heart', f, 18); if (this.rnd() < .0028) this.drop('magnet', f, 0); if (f.elite || (f.boss && f.type !== 'queen')) this.drop('chest', f, 0);
      if (this.has('harvest') && this.kills % 14 === 0) this.heal(3 * this.has('harvest'));
      const m = this.power('mist'); if (m) { const q = this.num(m); if (this.rnd() < q.p / 100) this.mist(f.x, f.y, q.r * this.area, q.dmg, 'mist'); }
      if (this.has('kindling') && f.burn > 0 && d < 4) this.then(() => { this.say('pop', { x: f.x, y: f.y, r: .95 * this.area }); this.near(f.x, f.y, .95 * this.area, h => this.hit(h, 12 * this.has('kindling') * this.lift, { el: 'fire', src: 'kindling', d: d + 1, burn: .6 })); });
      if (this.has('shatter') && f.frozen > 0 && d < 4) { const k = 3 + this.has('shatter'); this.say('shatter', { x: f.x, y: f.y }); for (let i = 0; i < k; i++) this.shard(f.x, f.y, i * TAU / k + this.rnd() * .5); }
      if (this.has('overkill') && over > 4 && d < 5) this.then(() => { const h = this.closest(f.x, f.y, 2.2); if (h) { this.say('leap', { x: f.x, y: f.y, x2: h.x, y2: h.y }); this.hit(h, Math.min(over, f.max * 1.5) * .7 / (1 + this.A.dmg / 100), { src: 'overkill', el: o.el, d: d + 1, tick: true }); } });
      if (f.mark === 'splitting') for (let i = 0; i < 4; i++) this.spawn(f.type, f.x + Math.cos(i * TAU / 4) * .5, f.y + Math.sin(i * TAU / 4) * .4); if (f.mark === 'burning') this.zones.push({ k: 'mark', x: f.x, y: f.y, r: 1.4, t: 0, wait: .9, dmg: 14, fire: 1 });
      if (f.elite && this.rnd() < .3) this.find('wood'); if (f.elite && this.C.loot && this.rnd() * 100 < this.C.loot) this.find('wood'); if (f.boss) { this.find(f.type === 'queen' ? 'gold' : 'silver'); if (f.type === 'king' && this.rnd() < .4) this.find('gold'); this.zones = this.zones.filter(z => !z.of); this.darts.length = 0; for (let i = 0; i < 14; i++) this.drop('coin', { ...f, x: f.x + (this.rnd() - .5) * 2.6, y: f.y + (this.rnd() - .5) * 2 }, 3 + Math.floor(this.min)); this.drop('heart', f, 30); if (f.type !== 'stag' && this.endless) this.find('eclipse'); this.say('fell', { f }); if (f.type === 'queen') { this.wins = (this.wins || 0) + 1; for (const h of this.foes) if (!h.boss) { h.dead = true; this.say('die', { f: h, x: h.x, y: h.y, el: 'star' }); } this.zones = this.zones.filter(z => z.k !== 'mark'); this.darts.length = 0; this.over = 'won'; } }
    }
    /* thorns that burst out of the ground, and the flowers they leave behind */
    vine(x, y, r, dmg, wait = 0, src = 'weapon') { this.zones.push({ k: 'vine', x, y, r: r * Math.sqrt(this.area), dmg, src, t: -wait, life: .95, seed: this.nid++ }); }
    sand(x, y, dmg, L = 1) { let n = 0; for (const z of this.zones) if (z.k === 'sand') n++; if (n >= 7) return; this.zones.push({ k: 'sand', x, y, r: (L > 2 ? 1.75 : 1.45) * Math.sqrt(this.area), dmg, t: 0, life: 1.7, tk: .12, hold: L > 4, seed: this.nid++ }); }
    /* cards of one suit: 0 the Sun, 1 the Moon, 2 the Star. They fly straight and pass through */
    deal(e, a, dmg, L = 1, n = 0) { const k = 2 + (L > 2 ? 1 : 0) + n; for (let i = 0; i < k; i++) this.own_({ k: 'disc', art: 'tarot', suit: e, el: ['fire', 'ice', 'star'][e], burn: e === 0 ? 1 : 0, chill: e === 1 ? 1 : 0, dmg: dmg * (e === 2 ? .85 : .62), r: .42, left: 3 + (L > 1) + (L > 3), life: .85, i, n: k, a: a + (i - (k - 1) / 2) * .27, v: 6, top: 11 }); }
    /* a blow of the staff: 'sweep' turns it through span, 'thrust' lets it grow out along a */
    pole(kind, a, way, R, dmg, o) { this.zones.push({ k: 'pole', kind, x: this.x, y: this.y, a, way, R, dmg, t: 0, d: kind === 'thrust' ? .16 : .26, life: kind === 'thrust' ? .36 : .4, span: 3.5, met: new Set(), ...o }); }
    /* a golden wave from the staff: straight on, through whoever stands there */
    wave(a, dmg, g = 1) { this.own_({ k: 'disc', art: 'celestial', el: 'star', a, dmg, r: .75 * g, left: 6, life: .62, v: 7, top: 11 }); }
    /* a stroke of ink round the hero; a tear that hangs, then snaps shut; two fangs that clap shut */
    ink(a, way, R, dmg, o) { this.zones.push({ k: 'ink', x: this.x, y: this.y, a, way, R, dmg, t: 0, d: .2, life: .62, span: 3.6, seed: this.nid++, met: new Set(), ...o }); }
    gash(x, y, a, len, dmg, wait, o) { let n = 0; for (const z of this.zones) if (z.k === 'gash') n++; if (n >= 24) return; this.zones.push({ k: 'gash', x, y, a, len, dmg, t: 0, wait, born: 0, life: wait + .24, ...o }); this.say('gash', { x, y }); }
    fangBite(x, y, a, dmg, g = 1, wait = .26) { this.zones.push({ k: 'bite', x, y, a, dmg, t: 0, wait, life: wait + .3, r: 1.25 * g, g }); }
    /* a blade of wind from the naginata: straight on, through whoever stands there */
    windblade(a, dmg, g = 1) { this.own_({ k: 'disc', art: 'naginata', el: 'wind', a, dmg, r: .8 * g, left: 6, life: .62, v: 7, top: 11 }); }
    /* nightstep: two slashes that cross, cuts that open a moment later, and a wheel of moon blades; only the chain moves the hero */
    crossCut(x, y, dmg, len, o) { this.zones.push({ k: 'xcut', x, y, len, dmg, t: 0, wait: .12, life: .42, ...o }); }
    slits(n, dmg, R, o) { const l = []; this.near(this.x, this.y, R, f => l.push(f)); for (let i = 0; i < n && l.length; i++) { const f = l.splice(Math.floor(this.rnd() * l.length), 1)[0]; this.zones.push({ k: 'slit', f, x: f.x, y: f.y, a: this.rnd() * Math.PI, len: 1.5, dmg, t: 0, wait: .3 + i * .03, life: .52 + i * .03, ...o }); } }
    between(x0, y0, x1, y1, w, fn) { const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1; this.near((x0 + x1) / 2, (y0 + y1) / 2, Math.sqrt(L2) / 2 + w + 1, f => { const u = Math.max(0, Math.min(1, ((f.x - x0) * dx + (f.y - y0) * dy) / L2)); if (Math.hypot(f.x - x0 - dx * u, f.y - y0 - dy * u) < w + f.r) fn(f); }); }
    hop(f, past) { const x0 = this.x, y0 = this.y, a = Math.atan2(f.y - y0, f.x - x0); this.x = f.x + Math.cos(a) * past; this.y = f.y + Math.sin(a) * past; this.face = a; this.zones.push({ k: 'warp', x0, y0, x1: this.x, y1: this.y, t: 0, life: .3 }); this.say('warp', { x0, y0, x1: this.x, y1: this.y }); return [x0, y0]; }
    /* two crescent blades that wheel once round the hero, widening */
    moonSpin(R, dmg) { this.zones.push({ k: 'whorl', x: this.x, y: this.y, R, dmg, t: 0, life: .5, a: this.face, met: new Set() }); }
    /* whom the chain takes: up to eight near the hero, the great ones first, ordered so that the path criss-crosses like a star; none until three stand near, or a great one */
    chainPick(R = 6.5, most = 8) {
      const l = []; this.near(this.x, this.y, R, f => { if (!f.dead && !(f.enter > 0) && Math.abs(f.x - this.x) < 4 && Math.abs(f.y - this.y) < 6.5) l.push(f); }); if (l.length < 3 && !l.some(f => f.boss || f.elite)) return [];
      const far = f => Math.hypot(f.x - this.x, f.y - this.y) - (f.boss ? 100 : f.elite ? 50 : 0); l.sort((p, q) => far(p) - far(q)); const c = l.slice(0, most), turn = f => Math.atan2(f.y - this.y, f.x - this.x); c.sort((p, q) => turn(p) - turn(q));
      const n = c.length, step = n % 3 ? 3 : n > 4 ? 5 : 1, out = []; for (let i = 0, k = 0; i < n; i++, k = (k + step) % n) { while (out.includes(c[k].id)) k = (k + 1) % n; out.push(c[k].id); } return out;
    }
    /* Chain Slash: the hero flashes through the chosen foes one after another; only at the end do all the cuts open */
    chainGo(ids, o = {}) { if (!ids.length || this.zones.some(z => z.k === 'chainrun')) return false; if (!o.free) { if (this.surge < 1) return false; this.surge = 0; } this.zones.push({ k: 'chainrun', ids, i: 0, t: 0, next: .05, end: 0, met: new Map(), path: [[this.x, this.y]], dmg: o.dmg || this.H.dmg * this.lift, free: !!o.free, src: o.src || 'weapon' }); this.say('chaingo'); return true; }
    chainStep(z) {
      this.inv = Math.max(this.inv, .5);
      if (z.i < z.ids.length) { if (z.t < z.next) return true; const id = z.ids[z.i++], f = this.foes.find(g => g.id === id && !g.dead); if (f) { const [x0, y0] = this.hop(f, .7); z.path.push([this.x, this.y]); this.between(x0, y0, this.x, this.y, .85, g => z.met.set(g, Math.max(z.met.get(g) || 0, g === f ? 6 : 3))); this.say('chainhit', { x: f.x, y: f.y, n: z.i }); z.next = z.t + .12; } return true; }
      if (!z.end) { z.end = z.t + .4; return true; }
      if (z.t < z.end) return true;
      const before = this.kills; this.chaining = true; let i = 0; for (const [g, k] of z.met) if (!g.dead) { this.hit(g, z.dmg * k * 1.35, { el: 'shadow', src: z.src, w: z.src === 'weapon', stun: .5 }); if (i++ < 40) this.zones.push({ k: 'slit', f: g, x: g.x, y: g.y, a: i * 2.4, len: 1.9, dmg: 0, t: 0, wait: 0, fell: true, life: .45 }); } this.chaining = false;
      const got = this.kills - before; for (const g of this.gems) if (g.k !== 'chest' && Math.hypot(g.x - this.x, g.y - this.y) < 9) g.to = true; if (!z.free && got >= 20) this.surge = Math.max(this.surge, .4); this.say('chainend', { n: got, back: !z.free && got >= 20 }); return false;
    }
    flowerUp(x, y, dmg, life) { let n = 0; for (const z of this.zones) if (z.k === 'bloom') n++; if (n >= 8) return; this.zones.push({ k: 'bloom', x, y, dmg, t: 0, life: life || 3.2, cd: .35, seed: this.nid++ }); this.say('bloom', { x, y }); }
    /* a fallen foe stands up again on the hero's side */
    raise(x, y, type, dmg, life) {
      let n = 0; for (const z of this.zones) if (z.k === 'ghost') n++; if (n >= (life ? 14 : this.wlv > 4 ? 9 : 6)) return false;
      this.zones.push({ k: 'ghost', x, y, type, dmg, t: 0, life: life || (this.wlv > 4 ? 8 : 6), cd: .3, face: 0, id: this.nid++ }); this.say('rise', { x, y }); return true;
    }
    heal(v, quiet) { const was = this.hp; this.hp = Math.min(this.max, this.hp + v); this.healed += this.hp - was; if (!quiet && this.hp > was) this.say('heal', { v: this.hp - was }); }
    hurt(v) {
      if (this.inv > 0 || this.over) return; if (this.C.dodge && this.rnd() * 100 < Math.min(60, this.C.dodge)) { this.inv = .35; this.say('dodge', { x: this.x, y: this.y }); return; } this.hurtAt = this.t; { const p = this.skills.find(q => q.up); if (p) { const q = this.num(p); p.up = false; p.sh = q.dome || q.cd; this.inv = .7; this.say('domebreak', { x: this.x, y: this.y, r: (q.r > 1.5 ? q.r : 2.4) * this.area }); this.burst(this.x, this.y, (q.r > 1.5 ? q.r : 2.4) * this.area, (q.burst || q.dmg) * this.lift, { el: 'star', stun: .8, src: p.id }); return; } } v = Math.max(1, v * (1 + .11 * this.min) * this.night.dmg - this.A.armor); v = this.warded(v); if (v < 0) return; this.hp -= v; if (this.procs.length) this.stir('hurt'); this.inv = .45; if (this.H.art === 'tonfa') this.fuel = 0; this.hurts = (this.hurts || 0) + 1; this.say('hurt', { v }); this.wounded(); if (this.has('thorns')) this.stars_(this.x, this.y - .4, 10 + this.A.count, 15, 'thorns');
      if (this.hp <= 0) { if (this.T.rise && !this.rose) { this.rose = true; this.hp = this.max * this.T.rise / 100; this.inv = 2.5; this.say('dawn'); this.burst(this.x, this.y, 3.5, 40 * this.lift, { el: 'star', src: 'dawn', stun: 1 }); } else if (this.C.again && !this.risen) { this.risen = true; this.hp = this.max * Math.min(100, this.C.again) / 100; this.inv = 2.5; this.say('dawn'); this.burst(this.x, this.y, 3.5, 40 * this.lift, { el: 'star', src: 'dawn', stun: 1 }); } else if (this.has('dawn') && !this.dawn) { this.dawn = true; this.hp = this.max / 2; this.inv = 2.5; this.say('dawn'); this.burst(this.x, this.y, 4, 60 * this.lift, { el: 'fire', src: 'dawn', burn: 1 }); } else { this.hp = 0; this.over = 'lost'; this.say('lost'); } }
    }

    /* ---------- powers ---------- */
    cast(p, dt) {
      dt *= 1 + (this.C.flow || 0) / 100; const q = p.sub ? null : this.num(p), A = this.area, L = this.lift, n = this.A.count; if (p.wait > 0) p.wait -= dt; if (p.lv >= LE.LAST && !p.in) this.crown(p, dt); if (p.sub) { for (const c of p.sub) this.cast(c, dt / (1 + (this.C.flow || 0) / 100)); return; }
      if (p.id === 'chain' || p.id === 'stars' || p.id === 'mist') return;
      if (p.id === 'dome' || p.id === 'forestheart') { if (!p.up && (p.sh = (p.sh === undefined ? 2 : p.sh) - dt) <= 0) { p.up = true; this.say('domeup'); } if (p.id === 'dome') return; }
      if (p.id === 'mooncourt') { const k = q.k + n; for (const w of this.twins) { w.life = w.t + 2; w.mul = q.mul; } while (this.twins.length < k) this.call(q.mul, 2); return; }
      if (p.id === 'blades' || p.id === 'constellation') { p.a = (p.a || 0) + dt * 2.7; const k = q.k + n, r = q.r * A * (1 + .16 * Math.sin(this.t * 1.7)); p.k = k; p.r = r; for (let i = 0; i < k; i++) { const a = p.a + i * TAU / k; this.near(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r * .9, .34, f => { if ((f.bladeT || 0) > this.t) return; f.bladeT = this.t + .42; this.hit(f, q.dmg * L, { el: 'moon', src: p.id }); }); }
        if (p.id === 'constellation' && (p.st = (p.st || 0) - dt) <= 0) { p.st = 1.15 / k; p.i = ((p.i || 0) + 1) % k; const a = p.a + p.i * TAU / k; this.shoot({ k: 'star', x: this.x + Math.cos(a) * r, y: this.y + Math.sin(a) * r * .9, a, v: 5.2, life: 2, r: .22, dmg: q.st * L, seek: 1, src: p.id }); } return; }
      if (p.id === 'foxes' || p.id === 'marshpack') { const k = q.k + n + (p.hunt > 0 ? 6 : 0); if (p.hunt > 0) p.hunt -= dt; while (this.foxes.length < k) this.foxes.push({ x: this.x, y: this.y, a: 0, t: this.rnd(), i: this.foxes.length }); this.foxes.length = k; this.pack = p; return; }
      if (p.id === 'breath' && p.on > 0) { p.on -= dt; const f = this.closest(this.x, this.y, q.r * A + 1); if (f) p.a = turn(p.a, Math.atan2(f.y - this.y, f.x - this.x), 2.4 * dt); if ((p.tk = (p.tk || 0) - dt) <= 0) { p.tk = .15; this.near(this.x, this.y, q.r * A, (g, d) => { const b = Math.atan2(g.y - this.y, g.x - this.x); if (Math.abs(turn(p.a, b, 9) - p.a) < .36 + .25 / Math.max(.6, d)) this.hit(g, q.dmg * L, { el: 'fire', src: 'breath', burn: .3 }); }); } p.len = q.r * A; return; }
      if ((p.cd = (p.cd === undefined ? 1.2 : p.cd) - dt * (1 + this.A.rate / 220)) > 0) return;
      const f = this.crowd(p.id === 'breath' ? 4.5 : 6); if (!f) { p.cd = .3; return; } p.cd = q.cd; this.release(p, q, f, n); if (this.T.echo && this.rnd() * 100 < this.T.echo) this.after(.35, () => { const g = this.crowd(6); if (g) this.release(p, q, g, n); });
    }
    release(p, q, f, n) {
      const A = this.area, L = this.lift;
      if (p.id === 'breath') { p.on = q.t; p.a = Math.atan2(f.y - this.y, f.x - this.x); this.say('breath'); }
      else if (p.id === 'frost') { this.zones.push({ k: 'nova', x: this.x, y: this.y, r: 0, R: q.r * A, t: 0, dmg: q.dmg * L, fr: q.fr / 100, met: new Set() }); this.say('frost', { x: this.x, y: this.y, r: q.r * A }); }
      else if (p.id === 'sword') { const sworn = []; for (let i = 0; i < 1 + n; i++) { let b = null, m = -1; for (const g of this.foes) if (this.seen(g) && !g.sworn && g.hp > m) { m = g.hp; b = g; } if (!b) break; b.sworn = true; sworn.push(b); this.zones.push({ k: 'sword', x: b.x, y: b.y, on: b, r: q.r * A, t: 0, wait: .5 + i * .12, dmg: q.dmg * L, src: p.as || 'sword' }); } for (const b of sworn) b.sworn = false; }
      else if (p.id === 'glacier') for (let i = 0; i < q.k + n; i++) { const a = i * TAU / (q.k + n), r = 2.1 * Math.sqrt(A); this.zones.push({ k: 'sword', ice: 1, x: this.x + Math.cos(a) * r, y: this.y + Math.sin(a) * r, r: q.r * A, t: 0, wait: .45 + i * .06, dmg: q.dmg * L, src: p.as || 'glacier' }); }
      else if (p.id === 'dragon' || p.id === 'stormdragon') { for (let i = 0; i < q.k + (n > 1 ? 1 : 0); i++) { const a = Math.atan2(f.y - this.y, f.x - this.x) + (this.rnd() - .5) * .5 + i * 2.2, D = Math.hypot(this.vw, this.vh) * .72 + 1; this.zones.push({ k: 'dragon', storm: p.id === 'stormdragon', x: f.x - Math.cos(a) * D, y: f.y - Math.sin(a) * D, x0: f.x - Math.cos(a) * D, y0: f.y - Math.sin(a) * D, a, t: 0, n: q.len, w: q.w * A, v: 6.4, far: D * 2 + q.len * .36, turn: this.rnd() < .5 ? 1 : -1, dmg: q.dmg * L, bolt: (q.bolt || 0) * L, src: p.as || p.id, met: new Map() }); } this.say('roar', { storm: p.id === 'stormdragon' }); }
      else if (p.id === 'quake') { const a = Math.atan2(f.y - this.y, f.x - this.x), k = q.k + n; for (let i = 0; i < k; i++) this.tear(this.x, this.y, a + i * TAU / k, q.len * Math.sqrt(A), q.dmg * L, p.as || 'quake'); this.say('quake', { x: this.x, y: this.y }); }
      else if (p.id === 'roots') { for (let i = 0; i < q.k + n; i++) { const g = i ? this.crowd(5.5) || f : f; this.zones.push({ k: 'roots', x: g.x + (i ? this.rnd() - .5 : 0), y: g.y + (i ? this.rnd() - .5 : 0), r: q.r * A, t: 0, life: q.t, dmg: q.dmg * L, src: p.as || 'roots' }); } this.say('roots'); }
      else if (p.id === 'forestheart') { const k = q.k + n; for (let i = 0; i < k; i++) { const a = i * TAU / k; this.zones.push({ k: 'roots', x: this.x + Math.cos(a) * 1.9 * Math.sqrt(A), y: this.y + Math.sin(a) * 1.7 * Math.sqrt(A), r: q.r * A, t: 0, life: q.t, dmg: q.dmg * L, src: p.as || p.id }); } this.heal(this.max * q.heal / 100); this.say('roots'); }
      else if (p.id === 'thunder') { for (let i = 0; i < (q.k || 1) + n; i++) { const g = i ? this.crowd(6) || f : f; this.zones.push({ k: 'storm', x: g.x, y: g.y, t: 0, life: q.t, every: q.every, dmg: q.dmg * L, r: 2.1 * Math.sqrt(A), src: p.as || 'thunder' }); } this.say('storm'); }
      else if (p.id === 'twin') { for (let i = 0; i < q.k + n; i++) this.call(q.mul, q.t); }
      else if (p.id === 'fallingsky') { for (let i = 0; i < q.k + n; i++) { const g = i ? this.crowd(6) || f : f; this.zones.push({ k: 'comet', x: g.x + (i ? this.rnd() * 2 - 1 : 0), y: g.y + (i ? this.rnd() * 2 - 1 : 0), on: g, r: q.r * A, t: 0, wait: .7 + i * .2, dmg: q.dmg * L, tear: q.dmg * L * .4, src: p.as || 'fallingsky' }); } }
      else if (p.id === 'comet') { for (let i = 0; i < q.k + n; i++) { const g = i ? this.crowd(6) || f : f; this.zones.push({ k: 'comet', x: g.x + (i ? this.rnd() - .5 : 0), y: g.y + (i ? this.rnd() - .5 : 0), on: g, r: q.r * A, t: 0, wait: .8 + i * .22, dmg: q.dmg * L }); } }
      else if (p.id === 'rift') { this.zones.push({ k: 'rift', x: f.x, y: f.y, r: q.r * A, t: 0, life: q.t, dmg: q.dmg * L, src: p.as || 'rift' }); this.say('rift'); }
      else if (p.id === 'stormeye') { this.zones.push({ k: 'rift', eye: 1, x: f.x, y: f.y, r: q.r * A, t: 0, life: q.t, dmg: q.dmg * L, src: p.as || 'stormeye' }); this.say('rift'); }
      else if (p.id === 'whirl' || p.id === 'firestorm') { const fire = p.id === 'firestorm'; for (let i = 0; i < (q.k || 1) + n; i++) { const a = Math.atan2(f.y - this.y, f.x - this.x) + i * TAU / ((q.k || 1) + n); this.zones.push({ k: 'whirl', fire, x: this.x + Math.cos(a) * .7, y: this.y + Math.sin(a) * .7, a, r: q.r * A, t: 0, life: q.t, dmg: q.dmg * L, src: p.as || p.id }); } this.say('whirl', { fire }); }
    }
    call(mul, life) { const i = this.twins.length; if (i > 6) return; this.twins.push({ i, x: this.x, y: this.y, face: this.face, a: 0, t: 0, life, mul, go: false }); this.say('twinin', { x: this.x, y: this.y }); }
    tear(x, y, a, len, dmg, src) { this.zones.push({ k: 'tear', x, y, a, len, t: 0, d: 0, n: 0, dmg, src }); }
    mist(x, y, r, dmg, src) { let n = 0, old = null; for (const z of this.zones) if (z.k === 'mist') { n++; if (!old) old = z; if (Math.hypot(z.x - x, z.y - y) < .5) { z.t = Math.min(z.t, .5); return; } } if (n > 22) old.t = old.life; this.zones.push({ k: 'mist', x, y, r, t: 0, life: 3.6, dmg: dmg * this.lift, src }); }
    /* step 5: the ultimate of a skill, by itself; a fusion does both of its parts at once */
    crown(p, dt) {
      p.ut = (p.ut === undefined ? 2.5 : p.ut) - dt; if (p.ut > 0) return; const f = this.crowd(6.5); if (!f || this.over) { p.ut = .4; return; } const U = LE.superOf(p.id), P = LE.partsOf(p.id); p.ut = U.every * (1 - (this.T.soon || 0) / 100); if (this.T.charge) this.charge = Math.min(this.ultNeed, this.charge + this.ultNeed * this.T.charge / 100); if (this.L['moon+shield']) this.inv = Math.max(this.inv, 1.2); this.say('super', { id: p.id, els: P.map(k => POWERS[k].el), first: !p.woke }); p.woke = true; P.forEach((k, i) => i ? this.after(i * .22, () => this.super(k, f, U.m, p)) : this.super(k, f, U.m, p));
    }
    super(id, f, m, p) {
      m *= 1 + (this.T.super || 0) / 100; const L = this.lift * m, A = this.area, S = Math.sqrt(A), src = FUSIONS[p.id] ? p.id : id, x = this.x, y = this.y, go = Math.atan2(f.y - y, f.x - x), some = i => i ? this.crowd(6.5) || f : f, off = d => (this.rnd() - .5) * d;
      switch (id) {
        case 'breath': this.zones.push({ k: 'nova', fire: 1, x, y, r: 0, R: 4.6 * S, t: 0, dmg: 120 * L, met: new Set(), src }); this.say('sunring', { x, y, r: 4.2 * S }); break; case 'frost': this.zones.push({ k: 'nova', x, y, r: 0, R: 5.6 * S, t: 0, dmg: 90 * L, fr: .85, met: new Set(), src }); this.say('frost', { x, y, r: 5.6 * S }); break;
        case 'chain': for (let i = 0; i < 3; i++) this.after(i * .16, () => { const g = this.closest(this.x, this.y, 6); if (g) this.bolt(this.x, this.y - .5, g, 70 * L, 13, { src, d: 1 }); }); break; case 'blades': for (let i = 0; i < 14; i++) this.shoot({ k: 'slash', x, y, a: i * TAU / 14, v: 7.5, life: .75, r: .95 * A, dmg: 62 * L, pierce: 99, back: true, src }); break;
        case 'stars': this.stars_(x, y - .4, 18, 48 * m, src); break; case 'sword': for (let i = 0; i < 7; i++) { const g = some(i); this.zones.push({ k: 'sword', x: g.x + (i ? off(2.4) : 0), y: g.y + (i ? off(2.4) : 0), r: 1.4 * A, t: 0, wait: .45 + i * .1, dmg: 130 * L, src }); } break;
        case 'mist': for (let i = 0; i < 7; i++) { const a = i * TAU / 6, d = i < 6 ? 2.1 : 0; this.mist(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 1.5 * A, 22 * m, src); } break; case 'rift': this.zones.push({ k: 'rift', x: f.x, y: f.y, r: 3.5 * S, t: 0, life: 3.4, dmg: 36 * L, src }); this.say('rift'); break;
        case 'comet': for (let i = 0; i < 8; i++) { const g = some(i); this.zones.push({ k: 'comet', x: g.x + (i ? off(3) : 0), y: g.y + (i ? off(3) : 0), r: 1.6 * A, t: 0, wait: .7 + i * .13, dmg: 125 * L, src }); } break; case 'quake': for (let i = 0; i < 10; i++) this.tear(x, y, go + i * TAU / 10, 5 * S, 80 * L, src); this.say('quake', { x, y }); break;
        case 'dragon': case 'thunder': case 'whirl': this.release({ id, as: src }, { dragon: { k: 3, dmg: 90 * m, len: 20, w: .95 }, thunder: { k: 3, t: 5.5, every: .28, dmg: 68 * m }, whirl: { k: 5, t: 4.6, dmg: 26 * m, r: 1.15 } }[id], f, 0); break;
        case 'roots': for (let i = 0; i < 9; i++) { const a = i * TAU / 9; this.zones.push({ k: 'roots', x: x + Math.cos(a) * 2.5 * S, y: y + Math.sin(a) * 2.3 * S, r: 1.4 * A, t: 0, life: 3.6, dmg: 38 * L, src }); } this.say('roots'); break; case 'twin': for (let i = 0; i < 4; i++) this.call(1.1 * m, 7); break;
        case 'dome': this.heal(this.max * .1 * m); this.burst(x, y, 4.2 * S, 170 * L, { el: 'star', stun: 1, src }); this.say('domebreak', { x, y, r: 4.2 * S }); { const h = this.skills.find(q => q.id === 'dome' || q.id === 'forestheart'); if (h) { h.up = true; this.say('domeup'); } } break; case 'foxes': if (this.pack) this.pack.hunt = 5 * m; break;
      }
    }
    ult() {
      if (this.charge < this.ultNeed || this.over || this.choice) return false; this.charge = 0; const dmg = this.ultDmg = (42 + this.min * 13) * this.lift; this.say('ult', { id: this.ultId }); if (this.T.tide) for (const p of this.skills) if (p.cd > .3) p.cd = .3;
      if (this.ultId === 'ember') this.zones.push({ k: 'nova', fire: 1, x: this.x, y: this.y, r: 0, R: 6 * this.area, t: 0, dmg: dmg * 1.5, met: new Set() }); else if (this.ultId === 'storm' || this.ultId === 'knives') { this.ultT = 2.6; this.ultB = 0; } else if (this.ultId === 'dawn') { this.zones.push({ k: 'nova', light: 1, x: this.x, y: this.y, r: 0, R: 5 * this.area, t: 0, dmg: dmg * 1.35, met: new Set() }); this.heal(this.max * .18); }
      else if (this.ultId === 'wood') { const f = this.crowd(6) || this; for (let i = 0; i < 26; i++) { const q = this.rnd() * TAU, d = Math.sqrt(this.rnd()) * 2.6 * this.area; this.zones.push({ k: 'rain', x: f.x + Math.cos(q) * d, y: f.y + Math.sin(q) * d, r: .8, t: 0, wait: .35 + i * .055, dmg: dmg * .52 }); } }
      else if (this.ultId === 'marsh') { const c = this.crowd(5); if (c) this.lob(c.x, c.y, dmg * .75, 'ult'); for (let i = c ? 1 : 0; i < 8; i++) { const q = i * TAU / 8; this.lob(this.x + Math.cos(q) * (1.7 + i % 2 * 1.5), this.y + Math.sin(q) * (1.7 + i % 2 * 1.5), dmg * .75, 'ult'); } }
      else { this.still = 3.2; for (let i = 0; i < 10; i++) this.shoot({ k: 'slash', x: this.x, y: this.y, a: i * TAU / 10, v: 7, life: .8, r: 1 * this.area, dmg: dmg * .6, pierce: 99, src: 'ult' }); }
      this.inv = Math.max(this.inv, .8); return true;
    }

    /* ---------- what flies, lies and runs ---------- */
    moveShots(dt) {
      const S = this.shots; let j = 0; for (const s of S) {
        this.twinHit = !!s.twin; if (s.own) { this.twinHit = false; if (!this.flyOwn(s, dt)) S[j++] = s; continue; }
        s.t += dt; let gone = s.t > s.life;
        if (s.seek) { if (!s.goal || s.goal.dead) s.goal = s.t > .18 ? this.closest(s.x, s.y, 5.5) : null; if (s.goal) { s.a = turn(s.a, Math.atan2(s.goal.y - .25 - s.y, s.goal.x - s.x), (4 + s.t * 9) * dt); s.v = Math.min(9.5, s.v + 8 * dt); } s.vx = Math.cos(s.a) * s.v; s.vy = Math.sin(s.a) * s.v; }
        if (s.curl && !s.home) { s.a += s.curl * 2.6 * dt; s.vx = Math.cos(s.a) * s.v; s.vy = Math.sin(s.a) * s.v; }
        if (s.back && s.t > s.life * .5) { const a = Math.atan2(this.y - s.y, this.x - s.x); if (!s.home) { s.home = true; s.met = null; s.life += .5; } s.vx = Math.cos(a) * s.v; s.vy = Math.sin(a) * s.v; if (Math.hypot(this.x - s.x, this.y - s.y) < .4) { gone = true; if (s.art === 'chakram' && !s.twin && s.hand !== undefined) this.fill(.07); } }
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (!gone) if (s.k === 'spark' || s.k === 'ember') { const f = this.closest(s.x, s.y, s.r); if (f) { gone = true; const w = s.k === 'spark'; if (w && s.art === 'lantern' && f.burn > 0) { s.burst *= 1.5; s.dmg *= 1.25; } if (w && s.art === 'firebow') { const m = clamp(s.t * s.v / 5, 0, 1); s.burst *= .85 + .75 * m; s.dmg *= .9 + 1.1 * m; if (this.prime && !s.twin) { const { x, y } = s, R = s.burst, v = s.dmg; this.scorch(x, y, R * .75, 2.2, v * .16); this.after(.22, () => { this.say('burst', { x, y, r: R * 1.15, art: s.art }); this.burst(x, y, R * 1.15, v * .7, { el: 'fire', src: 'weapon', d: 1 }); }); } } this.say('burst', { x: s.x, y: s.y, r: s.burst, small: !w, art: s.art, el: s.el }); let first = w; this.near(s.x, s.y, s.burst, g => { this.hit(g, s.dmg * (g === f ? 1 : .7), s.el && s.el !== 'fire' ? { el: s.el, w: first && g === f, src: 'weapon', poison: 1, pd: s.dmg * .12 } : { el: 'fire', w: first && g === f, src: 'weapon', burn: w ? .34 : .15 }); }); if (w && this.wlv > 4) for (let i = 0; i < 3; i++) this.shoot({ k: 'ember', x: s.x, y: s.y, a: s.a + (i - 1) * 1.1, el: s.el, v: 5.5, life: .42, r: .16, dmg: s.dmg * .34, burst: .36 * this.area }); } }
          else if (s.seek) { const f = this.closest(s.x, s.y, s.r); if (f) { gone = true; this.say('ping', { x: s.x, y: s.y }); this.hit(f, s.dmg, { el: 'star', src: s.src, d: 1 }); } }
          else if (s.k === 'arrow') { const met = s.met || (s.met = new Set()); this.near(s.x, s.y, s.r, f => { if (gone || met.has(f)) return; met.add(f); const was = this.crits; this.hit(f, s.dmg, { el: s.el || 'wind', w: !s.child, src: 'weapon', d: s.child ? 1 : 0, ...this.fx }); if (s.art === 'dragonbow') s.dmg *= 1.2; if (s.split && !s.child && this.crits > was) for (const q of [-.6, 0, .6]) { const c = this.shoot({ k: 'arrow', child: 1, art: s.art, el: s.el, x: s.x, y: s.y, a: s.a + q, v: 11, life: .4, r: .18, dmg: s.dmg * .45, pierce: 1 }); if (c) c.met = new Set([f]); } if (met.size > s.pierce) gone = true; }); }
          else { const met = s.met || (s.met = new Set()); this.near(s.x, s.y, s.k === 'slash' ? s.r * .8 : s.r, f => { if (gone || met.has(f)) return; met.add(f); const w = s.k === 'slash' && !s.src; this.hit(f, s.dmg, s.k === 'shard' ? { el: 'ice', chill: 1, freeze: s.freeze, src: s.src, d: 2 } : s.art === 'runes' && !s.src ? { el: s.home ? 'fire' : 'ice', w: w && !s.home, src: 'weapon', chill: !s.home, burn: s.home ? .7 : 0 } : { el: s.gold ? 'star' : s.pal || 'moon', w: w && !s.extra, src: s.src || 'weapon', d: s.extra ? 1 : 0, burn: s.burn, freeze: s.freeze, chill: s.lance || s.cold }); if (met.size > s.pierce) gone = true; }); }
        if (!gone) S[j++] = s; else if (s.k === 'shard') this.say('tink', { x: s.x, y: s.y });
      } S.length = j; this.twinHit = false;
    }
    moveZones(dt) {
      const Z = this.zones, more = []; let j = 0; const all = Z.slice(); Z.length = 0; for (const z of all) {
        z.t += dt; let on = true;
        if (z.k === 'nova') { z.r = z.R * Math.min(1, z.t / .42); this.near(z.x, z.y, z.r, f => { if (z.met.has(f)) return; z.met.add(f); this.hit(f, z.dmg, z.light ? { el: 'star', stun: 1.1, src: 'ult' } : z.fire ? { el: 'fire', burn: 1, src: z.src || 'ult' } : { el: 'ice', chill: 1, freeze: z.fr, src: z.src || 'frost' }); }); on = z.t < .55; }
        else if (z.k === 'sword') { if (z.on && !z.on.dead && z.t < z.wait - .12) { z.x = z.on.x; z.y = z.on.y; } if (!z.fell && z.t >= z.wait) { z.fell = true; this.say(z.soft ? 'fang' : z.ice ? 'icesword' : 'swordfall', { x: z.x, y: z.y, r: z.r }); this.burst(z.x, z.y, z.r, z.dmg, z.ice ? { el: 'ice', chill: 1, freeze: .4, src: z.src } : { el: 'star', stun: .5, src: z.src }); } on = z.t < z.wait + .7; }
        else if (z.k === 'comet') { if (z.on && !z.on.dead && z.t < z.wait - .35) { z.x = z.on.x; z.y = z.on.y; } if (z.t >= z.wait) { on = false; this.say('cometfall', { x: z.x, y: z.y, r: z.r }); this.burst(z.x, z.y, z.r, z.dmg, { el: 'shadow', src: z.src || 'comet' }); if (z.tear) { const b = this.rnd() * TAU; for (let i = 0; i < 3; i++) this.tear(z.x, z.y, b + i * TAU / 3, 2.2, z.tear, z.src); } } }
        else if (z.k === 'dragon') on = this.fly(z, dt);
        else if (z.k === 'tear') { z.d += 8.5 * dt; while (z.n * .55 < Math.min(z.d, z.len)) { z.n++; const b = z.a + Math.sin(z.n * 1.9 + z.a * 5) * .22, x = z.x + Math.cos(b) * z.n * .55, y = z.y + Math.sin(b) * z.n * .52; this.say('spike', { x, y, last: z.n * .55 >= z.len, n: z.n }); this.near(x, y, .62, f => { if ((f.tearT || 0) > this.t) return; f.tearT = this.t + .3; this.hit(f, z.dmg, { el: 'star', stun: .6, src: z.src }); }); } on = z.d < z.len; }
        else if (z.k === 'roots') { this.near(z.x, z.y, z.r, f => { if (!f.boss) { f.stun = Math.max(f.stun || 0, .12); f.held = this.t + .15; } }); if ((z.tk = (z.tk === undefined ? .1 : z.tk) - dt) <= 0) { z.tk = .4; this.burst(z.x, z.y, z.r, z.dmg, { el: 'poison', src: z.src, d: 1 }); } on = z.t < z.life; }
        else if (z.k === 'storm') { if (!z.goal || z.goal.dead || (z.re = (z.re || 0) - dt) <= 0) { z.goal = this.crowd(6.5); z.re = 1.2; } if (z.goal) { const dx = z.goal.x - z.x, dy = z.goal.y - z.y, d = Math.hypot(dx, dy) || 1, v = Math.min(1.7, d * 2); z.x += dx / d * v * dt; z.y += dy / d * v * dt; } if (z.t > .45 && (z.tk = (z.tk || 0) - dt) <= 0) { z.tk = z.every; const l = []; this.near(z.x, z.y, z.r, f => l.push(f)); const g = l.length ? l[Math.floor(this.rnd() * l.length)] : null, x = g ? g.x : z.x + (this.rnd() - .5) * 2, y = g ? g.y : z.y + (this.rnd() - .5) * 1.6; this.say('strike', { x, y, small: 1 }); this.burst(x, y, .85, z.dmg, { el: 'storm', shock: 1, src: z.src }); } on = z.t < z.life; }
        else if (z.k === 'rift') { const pull = 2.7 * dt; this.near(z.x, z.y, z.r, (f, d) => { if (!f.boss && d > .25) { const k = pull * (f.elite || f.type === 'brute' ? .45 : 1) / d; f.x += (z.x - f.x) * k; f.y += (z.y - f.y) * k; } }); if ((z.tk = (z.tk || 0) - dt) <= 0) { z.tk = .3; this.burst(z.x, z.y, z.r * .72, z.dmg * (z.eye ? .3 : 1), { el: 'shadow', src: z.src, d: z.mine ? 1 : 0, stun: z.art === 'vines' ? .4 : 0 }); if (z.eye) for (let i = 0; i < 2; i++) { const l = []; this.near(z.x, z.y, z.r + .8, f => l.push(f)); if (l.length) this.bolt(z.x, z.y - .3, l[Math.floor(this.rnd() * l.length)], z.dmg, 1, { src: z.src, d: 1 }); } } on = z.t < z.life; if (!on && z.mine && this.prime && this.H.art === 'vines' && z.art === 'vines') { this.say('tendril', { x: z.x, y: z.y, r: z.r }); this.burst(z.x, z.y, z.r * 1.1, z.dmg * 3.5, { el: 'shadow', src: 'weapon', d: 1 }); more.push({ k: 'roots', x: z.x, y: z.y, r: z.r, t: 0, life: 1.4, dmg: z.dmg * .5, src: 'weapon' }); } if (!on && z.mine && this.prime && this.H.art === 'voidorb') { this.say('cometfall', { x: z.x, y: z.y, r: z.r * .95 }); this.burst(z.x, z.y, z.r * 1.15, z.dmg * 5, { el: 'shadow', src: 'weapon', d: 1 }); } }
        else if (z.k === 'whirl') { if (!z.goal || z.goal.dead || (z.re = (z.re || 0) - dt) <= 0) { const l = []; this.near(z.x, z.y, 4, f => l.push(f)); z.goal = l.length ? l[Math.floor(this.rnd() * l.length)] : null; z.re = 1.1; } if (z.goal) z.a = turn(z.a, Math.atan2(z.goal.y - z.y, z.goal.x - z.x), 3 * dt); const v = 2.5; z.x += Math.cos(z.a) * v * dt; z.y += Math.sin(z.a) * v * dt; if ((z.tk = (z.tk || 0) - dt) <= 0) { z.tk = .25; this.near(z.x, z.y, z.r, f => { if (!f.boss) f.chillW = .3; this.hit(f, z.dmg, z.fire ? { el: 'fire', burn: .4, src: z.src } : { el: 'wind', src: z.src }); }); } on = z.t < z.life; }
        else if (z.k === 'flame' || z.k === 'sunball') on = this.remains(z, dt);
        else if (z.k === 'drum' || z.k === 'dusk_' || z.k === 'starfall' || z.k === 'circle' || z.k === 'halo' || z.k === 'ghost' || z.k === 'vine' || z.k === 'bloom' || z.k === 'eden' || z.k === 'sand' || z.k === 'clock' || z.k === 'arcana' || z.k === 'pole' || z.k === 'wheel' || z.k === 'ink' || z.k === 'gash' || z.k === 'bite' || z.k === 'slit' || z.k === 'xcut' || z.k === 'whorl' || z.k === 'chainrun' || z.k === 'warp' || z.k === 'coil') on = this.signZone(z, dt);
        else if (z.k === 'blow') { if (!z.fell && z.t >= z.wait) { z.fell = true; this.say('hammer', { x: z.x, y: z.y, r: z.r, art: this.H.art, again: z.again, hot: this.H.art === 'hammer' ? this.fuel : 0 }); if (!z.again && !z.twin) { if (this.H.art === 'maul') { more.push({ ...z, k: 'blow', t: 0, wait: .55, r: z.r * 1.15, dmg: z.dmg * .55, again: 1, wave: false, fell: false }); if (this.prime) for (let i = 0; i < 4; i++) this.late.push({ t: .05, fn: () => this.tear(z.x, z.y, z.a + i * TAU / 4, 3 * Math.sqrt(this.area), z.dmg * .55, 'weapon') }); } else if (this.H.art === 'hammer' && this.prime) more.push({ k: 'sword', x: z.x, y: z.y, r: z.r * 1.2, t: 0, wait: .4, dmg: z.dmg * .85, src: 'weapon' }); } let first = true; this.near(z.x, z.y, z.r, f => { this.hit(f, z.dmg, { el: 'star', w: first, stun: z.stun, src: 'weapon' }); first = false; }); if (z.wave) this.shoot({ k: 'slash', x: z.x, y: z.y, a: z.a, v: 7, life: .5, r: .8 * this.area, dmg: z.dmg * .6, pierce: 99, src: 'weapon', gold: 1 }); } on = z.t < z.wait + .1; }
        else if (z.k === 'rain') { if (!z.fell && z.t >= z.wait) { z.fell = true; this.say('arrowfall', { x: z.x, y: z.y }); this.burst(z.x, z.y, z.r, z.dmg, { el: 'wind', src: z.src || 'ult' }); } on = z.t < z.wait + .3; }
        else if (z.k === 'flask') { if (z.t >= z.wait) { on = false; const L = this.wlv, R = .95 * (L > 1 ? 1.3 : 1) * this.area * (z.big ? 2.1 : 1); this.say('flask', { x: z.x, y: z.y, r: R }); let first = !z.src; this.near(z.x, z.y, R, f => { this.hit(f, z.dmg, { el: 'poison', poison: 1, pd: 4 * this.lift, w: first, src: z.src || 'weapon' }); first = false; }); const old = !z.src && this.H.art === 'flask' && all.concat(more).find(o => o.k === 'mist' && o.brew && o.t < o.life && Math.hypot(o.x - z.x, o.y - z.y) < o.r * .9), q = { k: 'mist', brew: 1, x: z.x, y: z.y, r: R, r0: R, d0: z.dmg * .24, t: 0, life: z.big ? 6 : 2.6, dmg: z.dmg * .24, src: 'weapon', boom: L > 4 ? z.dmg * .8 : 0 }; if (old && !z.big) { old.r = Math.min(old.r0 * 1.6, old.r * 1.14); old.dmg = Math.min(old.d0 * 4, old.dmg * 1.45); old.t = Math.min(old.t, .5); } else if (more.length + all.length < 150) more.push(q); } }
        else if (z.k === 'mist') { if ((z.tk = (z.tk === undefined ? .15 : z.tk) - dt) <= 0) { z.tk = .5; this.near(z.x, z.y, z.r, f => { this.hit(f, z.dmg, { el: 'poison', poison: 1, pd: z.dmg * .55, tick: true, src: z.src, d: 2 }); }); } on = z.t < z.life; if (!on && z.boom) { this.say('flask', { x: z.x, y: z.y, r: z.r }); this.burst(z.x, z.y, z.r, z.boom, { el: 'poison', src: z.src, d: 1 }); } }
        else if (z.k === 'lane' || z.k === 'shock' || z.k === 'beam' || z.k === 'dusk' || z.k === 'bog') on = this.great(z, dt);
        else if (z.k === 'mark') { if (!z.fell && z.t >= z.wait) { z.fell = true; this.say('slam', { x: z.x, y: z.y, r: z.r, fire: z.fire, dark: z.dark, wood: z.wood, bog: z.bog, soft: z.of && z.soft }); if (z.dmg && Math.hypot(this.x - z.x, this.y - z.y) < z.r + .1) this.hurt(z.dmg); if (z.bog) more.push({ k: 'bog', of: z.of, x: z.x, y: z.y, r: z.r * .95, t: 0, life: 4.5 }); } on = z.t < z.wait + .25; }
        if (on) more.push(z);
      } this.zones = more.concat(this.zones);
    }
    /* a dragon winds along its way; its body follows the head. Where it is after s tiles: */
    bend(z, s) { const a = z.a, w = Math.sin(s * .62) * 1.35 * z.turn * Math.min(1, s * .2); return [z.x0 + Math.cos(a) * s - Math.sin(a) * w, z.y0 + Math.sin(a) * s + Math.cos(a) * w]; }
    fly(z, dt) { const s = z.t * z.v; [z.x, z.y] = this.bend(z, s); if ((z.tk = (z.tk || 0) - dt) <= 0) { z.tk = .1; for (let i = 0; i < z.n; i += 2) { const d = s - i * .36; if (d < 0) break; const [x, y] = this.bend(z, d); this.near(x, y, z.w, f => { if ((z.met.get(f) || 0) > this.t) return; z.met.set(f, this.t + .4); this.hit(f, z.dmg, z.storm ? { el: 'storm', shock: 1, src: z.src } : { el: 'ice', chill: 1, freeze: .08, src: z.src }); }); } if (z.bolt && (z.bt = (z.bt || 0) - .1) <= 0) { z.bt = .3; const g = this.closest(z.x, z.y, 4); if (g) this.bolt(z.x, z.y - .5, g, z.bolt, 3, { src: z.src, d: 1 }); } } return s < z.far; }
    moveFoxes(dt) {
      const p = this.pack; if (!p || !this.foxes.length) return; const q = this.num(p), marsh = p.id === 'marshpack'; for (const x of this.foxes) {
        x.t -= dt; if (!x.goal || x.goal.dead || Math.hypot(x.goal.x - this.x, x.goal.y - this.y) > 5.5) { x.goal = null; const l = []; this.near(this.x, this.y, 4.6, f => l.push(f)); if (l.length) x.goal = l[Math.floor(this.rnd() * l.length)]; }
        const g = x.goal, a0 = x.i * TAU / this.foxes.length + this.t * .4, tx = g ? g.x : this.x + Math.cos(a0) * 1.1, ty = g ? g.y : this.y + Math.sin(a0) * .9, dx = tx - x.x, dy = ty - x.y, d = Math.hypot(dx, dy); x.run = d > .3; if (d > .12) { x.a = Math.atan2(dy, dx); const v = Math.min(d / dt, Math.hypot(this.x - x.x, this.y - x.y) > 7 ? 14 : 5.6); x.x += dx / d * v * dt; x.y += dy / d * v * dt; }
        if (g && d < g.r + .35 && x.t <= 0) { x.t = q.cd / (1 + this.A.rate / 200); this.say('bite', { x: g.x, y: g.y, marsh }); this.hit(g, q.dmg * this.lift, { el: marsh ? 'poison' : 'ice', chill: marsh ? 0 : 1, poison: marsh ? 1 : 0, pd: marsh ? q.md * this.lift * .5 : 0, src: p.id }); if (marsh) this.mist(g.x, g.y, q.r * this.area, q.md, p.id); if (this.rnd() < .5) x.goal = null; }
      }
    }
    moveFoes(dt) {
      const quick = (this.has('hourglass') ? 1.12 : 1) * (this.offers.includes('chase') ? 1.15 : 1), still = this.still > 0; for (const f of this.foes) {
        if (f.dead) continue; const F = f.F; f.t += dt; if (f.flash > 0) f.flash -= dt; if (f.rc > 0) f.rc -= dt; if (f.icy > 0) f.icy -= dt; if (f.shock > 0) f.shock -= dt; if (f.chillW > 0) f.chillW -= dt; if (f.chill > 0) f.chill -= dt; if (f.frozen > 0) f.frozen -= dt; if (f.stun > 0) f.stun -= dt; f.hitT -= dt;
        if (f.burn > 0 || f.poison > 0) { if (f.burn > 0) f.burn -= dt; if (f.poison > 0) f.poison -= dt; if ((f.dot = (f.dot || 0) - dt) <= 0) { f.dot = .5; if (f.burn > 0) { this.count('burns', 1); this.hit(f, f.burnV, { el: 'fire', tick: true, src: 'burning', d: 2 }); } if (!f.dead && f.poison > 0) this.hit(f, f.poisonV, { el: 'poison', tick: true, src: 'poison', d: 2 }); if (f.dead) continue; } }
        if (f.mark === 'mending') f.hp = Math.min(f.max, f.hp + f.max * .012 * dt);
        const dx = this.x - f.x, dy = this.y - f.y, d = Math.hypot(dx, dy) || 1; if (still || f.frozen > 0 || f.stun > 0) { f.vx = f.vy = 0; f.halt = true; continue; } f.halt = false;
        if (!f.boss && (Math.abs(dx) > this.vw + 3.2 || Math.abs(dy) > this.vh + 3.2)) { const [x, y] = this.edge(Math.atan2(this.iy, this.ix) + (this.rnd() - .5) * 2.4); f.x = x; f.y = y; continue; }
        let ax = dx / d, ay = dy / d, v = F.speed * f.pace * quick * (f.chill > 0 ? .58 : 1) * (f.poison > 0 && this.H.el === 'poison' ? .85 : 1) * (f.chillW > 0 ? .5 : 1) * (f.mark === 'swift' ? 1.5 : 1);
        if (F.leaps && this.pounce(f, dt, dx, dy, d)) continue;
        if (F.flees) { const w = this.flee(f, dt, dx, dy, d); if (!w) continue; [ax, ay, v] = w; if (f.chill > 0) v *= .7; }
        if (F.flank && d > 1.6) { const s = f.id % 2 ? 1 : -1, k = Math.min(1, d / 5) * .8; [ax, ay] = [ax - ay * s * k, ay + ax * s * k]; } if (F.fly && !f.boss) { const w = Math.sin(f.t * 2.6 + f.id) * .7; [ax, ay] = [ax - ay * w, ay + ax * w]; }
        if (F.shoots) { if (d < 4.1 && this.seen(f)) { v = d < 2.6 ? -v * .6 : 0; if ((f.sh -= dt) <= 0) { f.sh = 3.1 + this.rnd(); f.atk = .35; this.dart(f.x, f.y - .35, Math.atan2(dy, dx), 2.7, F.dmg, 'spore'); } } }
        if (F.bursts) { if (f.fuse > 0) { v = 0; if ((f.fuse -= dt) <= 0) { f.dead = true; this.say('slam', { x: f.x, y: f.y, r: 1.3, fire: 1 }); if (d < 1.4) this.hurt(F.dmg); this.burst(f.x, f.y, 1.3, 30 * this.lift, { el: 'fire', src: 'cinder', d: 2 }); this.kills++; this.drop('xp', f, 2); continue; } } else if (d < 1.15) { f.fuse = .85; this.zones.push({ k: 'mark', x: f.x, y: f.y, r: 1.3, t: 0, wait: .85, dmg: 0, on: f, fire: 1, soft: 1 }); } }
        if (f.boss) v = this.boss(f, dt, d, v);
        const e = Math.min(1, dt * (F.flank ? 3.2 : 5)), n = Math.hypot(ax, ay) || 1; f.vx += (ax / n * v - f.vx) * e; f.vy += (ay / n * v - f.vy) * e; let x = f.x + f.vx * dt, y = f.y + f.vy * dt;
        /* they give each other room */
        if (!f.boss) { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); let px = 0, py = 0, c = 0; room: for (let i = cx - 1; i <= cx + 1; i++) for (let k = cy - 1; k <= cy + 1; k++) { const l = this.grid.get(i * 5003 + k); if (l) for (const g of l) { if (g === f || g.dead) continue; const ex = x - g.x, ey = y - g.y, q = (f.r + g.r) * (g.boss ? 1 : .98), h = ex * ex + ey * ey; if (h < q * q && h > 1e-6) { const w = Math.sqrt(h), o = (q - w) / w * (g.r / (f.r + g.r)); px += ex * o; py += ey * o; if (++c > 7) break room; /* eight neighbours are enough, however thick the crowd */ } } } const k = Math.min(1, dt * 14); x += px * k; y += py * k; }
        f.x = x; f.y = y; if (Math.hypot(f.vx, f.vy) > .15) f.face = Math.atan2(f.vy, f.vx); if (F.shoots && v <= 0) f.face = Math.atan2(dy, dx); f.go = Math.hypot(f.vx, f.vy);
        if (d < f.r + .3 && f.hitT <= 0 && !(f.fuse > 0) && !F.bursts && F.dmg > 0) { f.hitT = .75; this.hurt(F.dmg * (f.elite ? 1.4 : 1)); }
      }
    }
    dart(x, y, a, v, dmg, k) { if (this.darts.length < 170) this.darts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 6, dmg, k }); }
    moveDarts(dt) { if (this.still > 0) return; /* whoever is hit may bring down the great one, and with it all that still flies: so the list is made anew */ const l = this.darts, keep = this.darts = []; for (const s of l) { s.t += dt; if (s.k === 'bubble' && s.t < 4.5) { const a = turn(Math.atan2(s.vy, s.vx), Math.atan2(this.y - .3 - s.y, this.x - s.x), 1.1 * dt), v = Math.hypot(s.vx, s.vy); s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; } s.x += s.vx * dt; s.y += s.vy * dt; if (Math.hypot(s.x - this.x, s.y - (this.y - .3)) < .34) { const f = this.kills; this.hurt(s.dmg); if (this.kills > f && !this.foes.some(q => q.boss && !q.dead)) return; continue; } if (s.t < s.life) keep.push(s); } }
    drop(k, f, v) {
      /* the ground holds only so much: the one left farthest behind makes room, so what falls now is always seen where it fell */
      const xp = k.startsWith('xp');
      if (this.gems.length >= (xp ? MAXGEMS : MAXGEMS + 50)) {
        const old = this.farthest(q => xp ? q.k.startsWith('xp') : q.k === 'coin' || q.k.startsWith('xp'));
        if (old >= 0) { const q = this.gems.splice(old, 1)[0]; if (xp) { v += q.v; k = v >= 20 ? 'xp20' : v >= 5 ? 'xp5' : 'xp'; } else if (q.k === 'coin') this.gold += q.v; else this.learn(q.v); }
      }
      const a = this.rnd() * TAU, r = k === 'xp' ? .1 + this.rnd() * .25 : .25 + this.rnd() * .5; this.gems.push({ k, v, x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r, t: 0, sp: 0 });
    }
    farthest(ok) { let at = -1, d = -1; for (let i = 0; i < this.gems.length; i++) { const q = this.gems[i]; if (q.to || !ok(q)) continue; const e = (q.x - this.x) ** 2 + (q.y - this.y) ** 2; if (e > d) { d = e; at = i; } } return at; }
    moveGems(dt) {
      /* too much lies unclaimed: a magnet goes off by itself and clears the ground */
      if (this.gems.length >= MAXGEMS) { let n = 0; for (const g of this.gems) if (!g.to && g.k !== 'chest') n++; if (n >= MAXGEMS) { for (const g of this.gems) if (g.k !== 'chest') g.to = true; this.say('take', { what: 'magnet', v: 0 }); } }
      const R = 1.55 * (1 + this.A.pick / 100); let j = 0; for (const g of this.gems) { g.t += dt; const dx = this.x - g.x, dy = this.y - .25 - g.y, d = Math.hypot(dx, dy); if (!g.to && g.t > .25 && d < (g.k === 'chest' ? .7 : R)) g.to = true;
        if (g.to) { g.sp = Math.min(17, g.sp + 26 * dt); if (d < .32 || g.sp * dt > d) { this.take(g); continue; } g.x += dx / d * g.sp * dt; g.y += dy / d * g.sp * dt; } this.gems[j++] = g; } this.gems.length = j;
    }
    take(g) {
      this.say('take', { what: g.k, v: g.v }); if (g.k.startsWith('xp')) this.learn(g.v); else if (g.k === 'coin') this.gold += g.v; else if (g.k === 'heart') this.heal(g.v * (1 + (this.T.hearts || 0) / 100)); else if (g.k === 'magnet') for (const q of this.gems) { if (q.k !== 'chest') q.to = true; } else if (g.k === 'chest') this.chests = (this.chests || 0) + 1, this.later('chest');
    }
    learn(v) { this.xp += v * (1 + this.A.xp / 100); while (this.xp >= this.need) { this.xp -= this.need; this.level++; this.pending++; this.say('level'); } }

    /* ---------- who comes, and when: tides that rise and fall ---------- */
    edge(a) { const c = Math.cos(a), s = Math.sin(a), w = this.vw + 1, h = this.vh + 1, k = Math.min(w / Math.max(.001, Math.abs(c)), h / Math.max(.001, Math.abs(s))); return [this.x + c * k, this.y + s * k]; }
    /* the hero grows with every level, so the night grows too: nothing extra in the first minute, then steadily up to LE.LATE more health at six minutes (the great ones get half of it) */
    nightGrows(boss) { const k = Math.max(0, Math.min(1, (this.t - 60) / 300)); return 1 + (LE.LATE === undefined ? .4 : LE.LATE) * k * (boss ? .5 : 1); }
    spawn(type, x, y, o = {}) {
      if (this.foes.length >= MAXFOES && !o.elite && !FOES[type].boss && !FOES[type].flees) return null; const F = FOES[type], m = this.min, big = o.elite ? 8.5 : 1, hp = F.hp * (F.boss ? 1 + Math.max(0, m - { stag: 4, king: 6, queen: 8 }[type]) * .55 + (type === 'queen' ? 1.3 : .5) : 1 + .56 * m + .67 * m * m + .21 * m * m * m + .0076 * Math.pow(m, 5) + Math.pow(Math.max(0, m - 8), 2.6) * 2) * big * (this.has('midas') ? 1.15 : 1) * this.night.hp * (F.boss ? 1.35 : 1 + Math.min(.5, m * .14)) * this.nightGrows(F.boss);
      const f = { id: this.nid++, type, F, x, y, vx: 0, vy: 0, hp, max: hp, r: F.r * (o.elite ? 1.45 : 1), t: this.rnd() * 3, pace: .9 + this.rnd() * .22, hitT: 0, flash: 0, face: 0, go: 0, sh: 1 + this.rnd() * 2, elite: !!o.elite, mark: o.mark || '', boss: !!F.boss, act: 2.2, shield: F.shield || 0 }; this.foes.push(f); if (f.elite || f.boss) this.say('comes', { f }); return f;
    }
    who() { const l = Object.entries(FOES).filter(([, F]) => F.w && this.t >= F.from); let s = 0; for (const [, F] of l) s += F.w; let r = this.rnd() * s; for (const [k, F] of l) if ((r -= F.w) <= 0) return k; return 'hoodling'; }
    elite() { const marks = Object.keys(LE.MARKS), l = ['hoodling', 'hound', 'moth', 'gloomcap', 'brute'].filter(k => this.t >= FOES[k].from), [x, y] = this.edge(this.rnd() * TAU); return this.spawn(l[Math.floor(this.rnd() * l.length)], x, y, { elite: true, mark: marks[Math.floor(this.rnd() * marks.length)] }); }
    director(dt) {
      const t = this.t, m = this.min, boss = this.foes.some(f => f.boss), many = this.offers.includes('longnight') ? 1.3 : 1;
      if (this.scene) return; if (!this.stag && t >= LE.STAG_AT) { this.stag = true; this.arrive('stag'); } else if (!this.king && t >= LE.KING_AT && !boss) { this.king = true; this.arrive('king'); } else if (!this.queen && t >= LE.RUN && !boss) { this.queen = true; this.say('dark'); this.arrive('queen'); }
      if (this.endless && t > this.endless + 110) { this.endless = t; this.arrive(['stag', 'king', 'queen'][Math.floor(this.rnd() * 3)]); }
      while (this.eliteN < LE.ELITE_AT.length && t >= LE.ELITE_AT[this.eliteN]) { this.eliteN++; this.elite(); } if (this.endless && Math.floor(t / 28) > (this.eN || 0)) { this.eN = Math.floor(t / 28); this.elite(); }
      if (this.offerN < LE.OFFER_AT.length && t >= LE.OFFER_AT[this.offerN] && !boss) { this.offerN++; this.open('offer'); }
      const SET = [52, 86, 124, 154, 206, 236, 270, 304, 338]; if (this.setN < SET.length && t >= SET[this.setN]) { const i = this.setN++; if (i % 3 === 0) { const n = 16 + i * 3, r = 5.2; this.say('ring'); for (let k = 0; k < n; k++) { const a = k * TAU / n; this.spawn('hoodling', this.x + Math.cos(a) * r * .95, this.y + Math.sin(a) * r * 1.35); } } else { const a = this.rnd() * TAU, [x, y] = this.edge(a), k = i % 3 === 1 ? 'hound' : 'moth'; for (let n = 0; n < 9 + i * 2; n++) this.spawn(k, x + (this.rnd() - .5) * 3, y + (this.rnd() - .5) * 3); } }
      if ((this.spawnT -= dt) > 0) return; this.spawnT = .42; const tide = .62 + .38 * Math.sin((t - 12) / 46 * TAU), want = Math.min(MAXFOES - 20, (10 + 17 * m) * tide * many * this.night.many * (boss ? .32 : 1) + 5); if (this.foes.length >= want) return;
      const n = Math.min(want - this.foes.length, (2 + m * .72) * this.night.many), a = this.rnd() * TAU, k = this.who(); for (let i = 0; i < n; i++) { const [x, y] = this.edge(a + (this.rnd() - .5) * 1.1); this.spawn(i % 3 ? k : this.who(), x + (this.rnd() - .5), y + (this.rnd() - .5)); }
    }
    /* ---------- cards ---------- */
    open(kind) {
      if (this.choice || this.over) { if (!this.over) this.later(kind); return; }
      if (kind === 'offer') { const l = Object.keys(OFFERS).filter(k => !this.offers.includes(k)), pick = () => l.splice(Math.floor(this.rnd() * l.length), 1)[0]; this.choice = { kind, cards: [pick(), pick()].map(id => ({ t: 'offer', id })) }; } else this.choice = { kind, cards: this.draw(kind) }; this.say('choice', { kind });
    }
    /* the classes of the hero now: that of the weapon and that of the card */
    get classes() { const s = new Set([this.H.cls]), c = this.gear.card; if (c && !LE.CLASSES[c.k].general) s.add(c.k); return s; }
    /* how well a card fits this very moment, and why. Gives [how much more often it comes, the reason in a few words] */
    fitting(c) {
      const T = c.t === 'trait' ? TRAITS[c.id] : null, A = T && T.add || {}, C = T && T.c || {}, hurt = this.hp / this.max, next = this.t < LE.STAG_AT ? LE.STAG_AT : this.t < LE.KING_AT ? LE.KING_AT : LE.RUN, soon = next - this.t > 0 && next - this.t < 70, own = this.powers, P = c.t === 'power' && LE.skill(c.id); let many = 0; for (const f of this.foes) if (Math.abs(f.x - this.x) < 4 && Math.abs(f.y - this.y) < 6) many++;
      if (T && hurt < .45 && (A.hp || A.regen || A.armor || C.dodge || C.sip || c.id === 'harvest' || c.id === 'dawn')) return [3, 'You are badly hurt']; if (c.t === 'power' && hurt < .4 && (c.id === 'dome' || c.id === 'forestheart' || c.id === 'roots')) return [2.4, 'You are badly hurt'];
      if (P && LE.POWERS[c.id]) { const mate = own.find(p => p.id !== c.id && LE.POWERS[p.id] && LE.FUSIONS[LE.fuseId(p.id, c.id)]); if (mate && c.lv === 3 && mate.lv >= 3) return [2.6, 'One card away from ' + LE.skill(LE.fuseId(mate.id, c.id)).name]; if (mate && c.lv === 1) return [1.5, 'Perfect match for ' + LE.skill(mate.id).name]; }
      if (c.t === 'power' && c.lv === 5) return [1.8, 'Its ultimate is one card away']; if (c.t === 'weapon' && c.lv === 5 && own.some(p => p.lv > 4)) return [2, 'Level 5 can awaken it'];
      if (soon && (c.id === 'sword' || A.dmg || A.crit || C.wdmg || C.heavy || c.id === 'fifth' || c.t === 'weapon')) return [1.7, 'A great foe comes soon']; if (P && c.lv < 3 && many > 55 && ['frost', 'breath', 'quake', 'whirl', 'comet', 'thunder', 'roots', 'rift', 'blades'].includes(c.id)) return [1.7, 'Good against this crowd'];
      if (T && T.el && own.some(p => LE.partsOf(p.id).some(k => POWERS[k].el === T.el))) return [1.3, 'Makes your ' + { fire: 'fire', ice: 'ice', storm: 'lightning', poison: 'poison', star: 'star light' }[T.el] + ' stronger']; if (T && C.magic && own.length > 2) return [1.6, 'You have many skills']; if (P && c.lv === 1 && this.gear.card && LE.CLASSES[this.gear.card.k].likes.includes(c.id)) return [1, 'Suits your ' + LE.CLASSES[this.gear.card.k].name]; return [1, ''];
    }
    draw(kind) {
      const mine = this.classes, pool = [], out = [], own = this.powers, rare = kind === 'chest' || kind === 'gift' || (kind === 'level' && !!this.T.seven && (this.level - this.pending) % 7 === 0), m = this.min, luck = 1 + this.A.luck / 100, add = (w, c) => { const [k, why] = this.fitting(c); if (why) c.why = why; pool.push([w * k, c]); }, els = new Set(own.map(p => LE.skill(p.id).el)); els.add(this.H.el); if (this.power('sword')) els.add('star');
      if (kind === 'legend') { const l = Object.keys(TRAITS).filter(k => TRAITS[k].rar === 3 && !this.has(k)); while (out.length < 3 && l.length) out.push({ t: 'trait', id: l.splice(Math.floor(this.rnd() * l.length), 1)[0] }); return out.length ? out : [{ t: 'gold', v: 100 }]; }
      const used = new Set(this.fused);
      const wide = own.length < this.places, early = this.level < 4 && !rare; for (const p of own) if (p.lv < LE.LAST) add((rare ? 6 : 19) * (POWERS[p.id] ? 1 : 1.35), { t: 'power', id: p.id, lv: p.lv + 1 });
      if (wide) for (const id in POWERS) if (!this.power(id) && !used.has(id)) { const mate = Object.values(FUSIONS).some(f => f.from.includes(id) && f.from.some(k => k !== id && this.power(k))); add((early ? 20 : 6 - own.length * .5) * 11 / Object.keys(POWERS).length * (this.gear.card && LE.CLASSES[this.gear.card.k].likes.includes(id) ? 1.9 : 1) * (mate ? 2.2 : 1) * (rare ? .5 : 1), { t: 'power', id, lv: 1 }); }
      if (this.wlv > 4 && !this.awake) { const l = own.filter(p => p.lv > 4); if (l.length) add(60, { t: 'awaken', id: l[Math.floor(this.rnd() * l.length)].id }); }
      const arm = { t: 'weapon', lv: this.wlv + 1 }; if (this.wlv < LE.PRIME && !early) { if (this.level >= [0, 4, 7, 11, 15, 20][this.wlv]) { const [, why] = this.fitting(arm); if (why) arm.why = why; out.push(arm); } else if (this.wlv < 5) add(rare ? 16 : 13, arm); }
      if (!early) for (const id in TRAITS) { const T = TRAITS[id], n = this.has(id); if (n >= T.max || (rare && !T.rar) || (T.cls && !mine.has(T.cls))) continue; add((T.cls ? 1.7 : 1) * [5.2 - m * .22, (2.6 + m * .14) * luck, (.75 + m * .2) * luck, (.1 + m * .055) * luck][T.rar] * (rare ? [0, 1.4, 2.6, 3.4][T.rar] : 1) * (T.el ? els.has(T.el) ? 2 : .12 : 1), { t: 'trait', id, n: n + 1 }); }
      const n = this.T.four ? 4 : 3; while (out.length < n && pool.length) { let s = 0; for (const [w] of pool) s += w; let r = this.rnd() * s, i = 0; while (i < pool.length - 1 && (r -= pool[i][0]) > 0) i++; out.push(pool.splice(i, 1)[0][1]); } while (out.length < n) out.push(out.some(c => c.t === 'heal') ? { t: 'gold', v: 25 } : { t: 'heal', v: 40 }); return out;
    }
    /* all pairs that can be fused now: two of level 3, or an Eclipse of two of level 5. Perfect pairs first, then what is strongest */
    get pairs() {
      const l = [], P = this.powers; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j], plain = POWERS[a.id] && POWERS[b.id], n = LE.partsOf(a.id).length + LE.partsOf(b.id).length; if (plain ? a.lv < this.fuseAt || b.lv < this.fuseAt : a.lv < 5 || b.lv < 5 || n > LE.MAXPARTS) continue; const id = LE.fuseId(a.id, b.id, !plain); l.push({ t: 'fusion', id, a: a.id, b: b.id, lv: plain ? Math.max(a.lv, b.lv) : 5, perfect: !!FUSIONS[id], big: !plain }); }
      return l.sort((x, y) => y.big - x.big || y.perfect - x.perfect || y.lv - x.lv);
    }
    /* fusing is the choice of this level: it takes the place of a card */
    fuse(c) {
      const a = this.powers.find(p => p.id === c.a), b = this.powers.find(p => p.id === c.b); if (!a || !b || !this.choice) return false; const p = { id: c.id, lv: c.lv }; if (!FUSIONS[c.id]) p.sub = [a, b].flatMap(q => q.id[0] === '*' ? q.sub : [q]); else { if (c.a === 'foxes' || c.b === 'foxes') this.foxes.length = 0; if (c.a === 'twin' || c.b === 'twin') this.twins.length = 0; }
      this.powers = this.powers.filter(q => q !== a && q !== b); this.powers.push(p); this.fused.push(...LE.partsOf(c.id)); if (this.awake === c.a || this.awake === c.b) this.awake = c.id; this.blend(); this.choice = null; this.inv = Math.max(this.inv, .9); this.sum(); this.say('fused', { id: c.id }); this.say('picked', { c }); return true;
    }
    get redrawCost() { return this.rerolls > 0 ? 0 : 8 + 8 * this.redraw; }
    again() { const c = this.choice; if (!c || c.kind === 'offer' || (this.rerolls <= 0 && this.gold < this.redrawCost)) return false; if (this.rerolls > 0) this.rerolls--; else { this.gold -= this.redrawCost; this.redraw++; } c.cards = this.draw(c.kind); return true; }
    /* i: which card; -1: none of them */
    pick(i) {
      const C = this.choice, c = C && C.cards[i]; if (!C) return; this.choice = null; this.inv = Math.max(this.inv, .9); if (!c) { if (C.kind !== 'offer') this.heal(12); return; }
      if (c.t === 'power') { const p = this.power(c.id); if (p) p.lv++; else this.powers.push({ id: c.id, lv: this.L['moon+clover'] && this.rnd() < .4 ? 2 : 1 }); this.blend(); }
      else if (c.t === 'awaken') { this.awake = c.id; this.say('total'); }
      else if (c.t === 'weapon') { this.wlv++; if (this.prime) { this.say('prime'); this.fill(1); } } else if (c.t === 'trait') { this.traits[c.id] = this.has(c.id) + 1; const g = TRAITS[c.id].grow; if (g) this.grow[g] = 0; } else if (c.t === 'gold') this.gold += c.v; else if (c.t === 'heal') this.heal(c.v);
      else if (c.t === 'offer') { this.offers.push(c.id); if (c.id === 'thinskin') { this.later('gift'); this.later('gift'); } if (c.id === 'hunted') { this.elite(); this.elite(); } if (c.id === 'coin') { if (this.rnd() < .5) { this.say('coin', { win: true }); this.later('legend'); } else { this.hp = Math.max(1, this.hp / 2); this.say('coin', { win: false }); } } }
      this.sum(); this.say('picked', { c });
    }
    later(kind) { this.must.push(() => this.open(kind)); }
    after(t, fn) { this.late.push({ t, fn }); }
    /* ---------- what the things a hero wears do by themselves ---------- */
    find(kind) { if (this.T.better && this.rnd() * 100 < this.T.better) kind = { wood: 'silver', silver: 'gold', gold: 'eclipse' }[kind] || kind; const N = this.night.n, up = kind === 'wood' && this.rnd() < .06 * (N - 1) ? 'silver' : kind === 'silver' && this.rnd() < .07 * (N - 1) ? 'gold' : kind === 'gold' && this.rnd() < .05 * (N - 1) ? 'eclipse' : kind; this.loot[up]++; this.say('loot', { what: up }); }
    stir(on, f) { for (const p of this.procs) { if (p.on !== on) continue; const e = p.every[p.q]; if (on === 'crit') { if (p.wait > 0 || this.rnd() * 100 >= e) continue; p.wait = .3; } else if (on === 'hurt') { if (p.wait > 0) continue; p.wait = e; } else if (++p.c < (on === 'run' ? e * 1.4 : e)) continue; p.c = 0; this.then(() => this.deed(p, f)); } }
    own(dt) {
      for (const p of this.procs) { if (p.wait > 0) p.wait -= dt; if (p.on === 'timer') { if ((p.c += dt) >= p.every[p.q] && this.foes.length) { p.c = 0; this.deed(p); } } else if (p.on === 'low' && !(p.wait > 0) && this.hp < this.max * .4) { p.wait = p.every[p.q]; this.deed(p); } }
      if (this.gear.total) { if (this.frenzy > 0) this.frenzy -= dt; if ((this.totalT -= dt) <= 0) { this.totalT = 20; this.frenzy = 6; this.say('total'); } }
    }
    deed(p, f) {
      if (p.act === 'sign') { this.sign(p, f); return; }
      if (this.over) return; const n = LE.DEEDS[p.act].n[p.q] * p.k, L = this.lift * [1, 1.35, 1.9, 2.8][p.q], src = 'gear', g = f && !f.dead ? f : this.crowd(6); this.deeds = (this.deeds || 0) + 1; const x = this.x, y = this.y, need = !['frost', 'sun', 'wave', 'heal', 'still', 'guard', 'ult', 'echo', 'reap', 'star', 'icesword'].includes(p.act); if (need && !g) return; this.say('deed', { act: p.act });
      switch (p.act) {
        case 'comet': for (let i = 0; i < n; i++) { const h = i ? this.crowd(6) || g : g; this.zones.push({ k: 'comet', x: h.x + (i ? this.rnd() - .5 : 0), y: h.y + (i ? this.rnd() - .5 : 0), on: h, r: 1.35, t: 0, wait: .7 + i * .16, dmg: 44 * L, src }); } break;
        case 'sword': for (let i = 0; i < n; i++) { const h = i ? this.crowd(6) || g : g; this.zones.push({ k: 'sword', x: h.x, y: h.y, on: h, r: 1.2, t: 0, wait: .45 + i * .13, dmg: 52 * L, src }); } break;
        case 'icesword': for (let i = 0; i < n; i++) { const a = i * TAU / n; this.zones.push({ k: 'sword', ice: 1, x: x + Math.cos(a) * 1.9, y: y + Math.sin(a) * 1.9, r: 1.05, t: 0, wait: .4 + i * .05, dmg: 30 * L, src }); } break;
        case 'bolt': this.bolt(x, y - .5, g, 24 * L, n - 1, { src, d: 1 }); break; case 'star': this.stars_(x, y - .4, n, 17 * L / this.lift, src); break;
        case 'frost': this.zones.push({ k: 'nova', x, y, r: 0, R: n, t: 0, dmg: 28 * L, fr: .25 + .1 * p.q, met: new Set(), src }); this.say('frost', { x, y, r: n }); break; case 'sun': this.zones.push({ k: 'nova', fire: 1, x, y, r: 0, R: n, t: 0, dmg: 34 * L, met: new Set(), src }); this.say('sunring', { x, y, r: n }); break;
        case 'wave': for (let i = 0; i < n; i++) this.shoot({ k: 'slash', x, y, a: i * TAU / n + this.aim || 0, v: 7, life: .6, r: .8, dmg: 26 * L, pierce: 99, src }); break;
        case 'rift': this.zones.push({ k: 'rift', x: g.x, y: g.y, r: n, t: 0, life: 2.6, dmg: 15 * L, src }); this.say('rift'); break;
        case 'whirl': case 'firewhirl': for (let i = 0; i < n; i++) { const a = Math.atan2(g.y - y, g.x - x) + i * TAU / n; this.zones.push({ k: 'whirl', fire: p.act === 'firewhirl', x: x + Math.cos(a) * .7, y: y + Math.sin(a) * .7, a, r: 1.05, t: 0, life: 3.4, dmg: 12 * L, src }); } this.say('whirl', { fire: p.act === 'firewhirl' }); break;
        case 'mist': for (let i = 0; i < n; i++) { const h = i ? this.crowd(6) || g : g; this.mist(h.x + (i ? this.rnd() - .5 : 0), h.y + (i ? this.rnd() - .5 : 0), 1.25, 9 * L / this.lift, src); } break;
        case 'echo': if (g) for (let i = 0; i < n; i++) this.after(.12 * (i + 1), () => { const h = g.dead ? this.closest(this.x, this.y, this.H.range) : g; if (h) { const c = this.procs; this.procs = []; this.strike(h); this.procs = c; } }); break;
        case 'quake': { const a = Math.atan2(g.y - y, g.x - x); for (let i = 0; i < n; i++) this.tear(x, y, a + i * TAU / n, 3.2, 30 * L, src); break; }
        case 'arrows': for (let i = 0; i < n; i++) { const q = this.rnd() * TAU, d = Math.sqrt(this.rnd()) * 2; this.zones.push({ k: 'rain', x: g.x + Math.cos(q) * d, y: g.y + Math.sin(q) * d, r: .75, t: 0, wait: .35 + i * .04, dmg: 17 * L, src }); } break;
        case 'heal': this.heal(this.max * n / 100); break; case 'still': this.still = Math.max(this.still, n); break; case 'guard': this.inv = Math.max(this.inv, n); this.say('guard', { t: n }); break; case 'ult': this.charge = Math.min(this.ultNeed, this.charge + this.ultNeed * n / 100); break;
        case 'reap': this.say('reap', { x, y, r: 3.2 }); this.near(x, y, 3.2, h => { if (!h.boss && !h.elite && h.hp < h.max * n / 100) this.kill(h, { el: 'shadow', src, d: 3 }); }); break;
      }
    }
    then(fn) { if (this.queue.length < 260) this.queue.push(fn); }
    /* after the victory: on into the night */
    goOn() { if (this.over !== 'won') return; this.over = ''; this.endless = this.t; this.hp = this.max; this.inv = 2; }
  }
  LE.Run = Run; LE.rng = rng;
})(globalThis.LE);
