'use strict';
/* The town at work. No screen, no clock of its own: step(dt) moves everything on by dt seconds. The same choices always give the same town.
   Every workshop has one worker, who does everything there: work, carry the goods where they are needed, and fetch what is missing from the village on the way back. So short ways make a rich town. */
(function () {
  const VR = globalThis.VR, { BUILDINGS, GOODS, VILLAGE, LEVELS, PEOPLE } = VR, PACE = 1.55, CAP = 6, LOAD = 4;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  class Town {
    get land() { return VR.landOf(this.m); }
    cost(level) { const v = VILLAGE[level]; return v && ((this.m.grow && this.m.grow[level]) || v.cost); } /* what the village asks for its next step */
    constructor(mission, saved) {
      this.m = VR.MISSIONS.find(m => m.id === mission) || VR.MISSIONS[0];
      if (saved) { Object.assign(this, saved); this.m = VR.MISSIONS.find(m => m.id === saved.id); for (const g in GOODS) this.store[g] = this.store[g] || 0; this.events = []; return; }
      this.id = this.m.id; this.t = 0; this.next = 1; this.level = 1; this.buildings = []; this.carts = []; this.people = { ...this.m.people }; this.builders = [];
      this.store = { gold: 0, water: 0, wheat: 0, flour: 0, bread: 0, wool: 0, cloth: 0, fish: 0, pork: 0, sausage: 0, grapes: 0, wine: 0, flax: 0, clay: 0, pottery: 0, furniture: 0, ...this.m.start }; this.made = {}; this.earned = 0; this.given = {}; this.sell = {}; this.tax = 10; this.event = null; this.later = null; this.laurel = 0; this.done = false; this.growing = 0;
      this.events = []; /* what the screen should show since the last look: coins, goods, dust */
    }
    say(k, o) { if (this.events.length < 200) this.events.push({ k, ...o }); }
    /* ---------- places ---------- */
    get heart() { return [this.land.village[0], this.land.village[1] + 1.35]; } /* the steps of the village, where goods arrive */
    door(b) { const a = BUILDINGS[b.type].at; return [b.x + a[0], b.y + a[1]]; }
    roadAt(x) { const r = this.land.road; for (let i = 1; i < r.length; i++) if (x <= r[i][0]) { const q = (x - r[i - 1][0]) / (r[i][0] - r[i - 1][0]), s = q * q * (3 - 2 * q); return r[i - 1][1] + (r[i][1] - r[i - 1][1]) * s; } return r[r.length - 1][1]; }
    /* why a building may not stand here: '' if it may */
    blocked(type, x, y, but) {
      const [hx, hy] = BUILDINGS[type].box, near = BUILDINGS[type].near;
      if (x - hx < 0.1 || x + hx > this.land.w - 0.1 || y - hy < this.land.forest || y + hy > this.land.h - 0.5) return 'edge';
      if (near === 'shore' && !this.land.coast) return 'shore';
      if (this.land.coast) { const s = Math.max(VR.shoreAt(this.land, y - hy), VR.shoreAt(this.land, y), VR.shoreAt(this.land, y + hy)); if (x - hx < s + 0.15) return 'water'; if (near === 'shore' && x - hx > s + 0.95) return 'shore'; }
      if (Math.abs(x - this.land.village[0]) < hx + this.land.room[0] && Math.abs(y - this.land.village[1] - 0.1) < hy + this.land.room[1]) return 'village';
      for (let q = -hx; q <= hx + 1e-9; q += hx / 2) { const r = this.roadAt(x + q); if (y - hy < r + 0.42 && y + hy > r - 0.42) return 'road'; }
      if (((x - this.land.rocks[0]) / (2.6 + hx * 0.8)) ** 2 + ((y - this.land.rocks[1]) / (1.5 + hy * 0.8)) ** 2 < 1) return 'rocks';
      for (const b of this.buildings) if (b.id !== but) { const o = BUILDINGS[b.type].box; if (Math.abs(b.x - x) < o[0] + hx + 0.12 && Math.abs(b.y - y) < o[1] + hy + 0.3) return 'building'; }
      if (near === 'forest' && y > this.land.forest + this.land.reach - 1) return 'forest';
      if (near === 'rocks' && Math.hypot(x - this.land.rocks[0], (y - this.land.rocks[1]) * 1.3) > this.land.reach + 1.6) return 'farrocks';
      return '';
    }
    /* the free spot nearest to a wish */
    spot(type, x, y, but) { let best = null, bd = 1e9; for (let r = 0; r < 60 && !(best && r * 0.25 > bd + 0.5); r++) for (let i = 0, n = Math.max(1, r * 6); i < n; i++) { const a = i / n * Math.PI * 2, u = Math.round((x + Math.cos(a) * r * 0.25) * 4) / 4, v = Math.round((y + Math.sin(a) * r * 0.25) * 4) / 4; if (!this.blocked(type, u, v, but)) { const d = Math.hypot(u - x, v - y); if (d < bd) { bd = d; best = [u, v]; } } } return best; }
    /* ---------- paying ---------- */
    can(cost) { return Object.entries(cost || {}).every(([k, n]) => (this.store[k] || 0) >= n); }
    pay(cost) { if (!this.can(cost)) return false; for (const k in cost) this.store[k] -= cost[k]; return true; }
    get busy() { return this.buildings.filter(b => b.staff).length; }
    get head() { return this.people.worker + this.people.builder + this.people.trader; }
    get room() { return VILLAGE[this.level].room; }
    /* ---------- what the player does ---------- */
    build(type, x, y) {
      if (!this.m.allow.includes(type) || this.blocked(type, x, y) || !this.pay(BUILDINGS[type].cost)) return null;
      const b = { id: this.next++, type, x, y, lv: 1, up: 0, left: BUILDINGS[type].build, all: BUILDINGS[type].build, in: {}, out: {}, staff: false, w: null, round: 0, idle: 0 }; this.buildings.push(b); this.say('site', { x, y }); return b;
    }
    upgrade(b) { const L = LEVELS[b.lv + 1]; if (!L || b.left > 0 || !this.pay(L.cost)) return false; b.up = 1; b.left = b.all = BUILDINGS[b.type].build * 0.8; return true; }
    move(b, x, y) { if (this.blocked(b.type, x, y, b.id)) return false; b.x = x; b.y = y; if (b.w) { b.w.x = this.door(b)[0]; b.w.y = this.door(b)[1]; if (b.w.load) { this.store[b.w.load.g] += b.w.load.n; b.w.load = null; } b.w.do = 'home'; } this.say('site', { x, y }); return true; }
    remove(b) { const c = BUILDINGS[b.type].cost; for (const k in c) this.store[k] += Math.round(c[k] * 0.5); for (const q of [b.in, b.out]) for (const g in q) this.store[g] += q[g]; if (b.w && b.w.load) this.store[b.w.load.g] += b.w.load.n; this.buildings = this.buildings.filter(o => o !== b); this.say('dust', { x: b.x, y: b.y }); }
    train(who) { if (this.head >= this.room || !this.pay({ gold: PEOPLE[who].cost })) return false; this.people[who]++; this.say('join', { who }); return true; }
    grow() { const v = VILLAGE[this.level + 1]; if (!v || this.growing > 0 || !this.pay(this.cost(this.level + 1))) return false; this.growing = 6; return true; }
    give() { const g = this.goal('caesar'); if (!g) return 0; let n = 0; for (const k in g.caesar) { const q = Math.min(this.store[k], g.caesar[k] - (this.given[k] || 0)); if (q > 0) { this.store[k] -= q; this.given[k] = (this.given[k] || 0) + q; n += q; } } return n; }
    answer(yes) { const e = this.event && this.m.event; if (!e) return false; if (yes) { if (!this.pay(e.yes.cost)) return false; this.later = { at: this.t + 45, gain: e.yes.gain, text: e.yes.later }; } this.event = null; this.answered = true; return true; }
    /* ---------- goals ---------- */
    goal(k) { return this.m.goals.find(g => g[k]); }
    progress(g) { /* [reached, wanted] */
      if (g.made) return [Math.min(g.n, this.made[g.made] || 0), g.n]; if (g.level) return [this.level >= g.level ? 1 : 0, 1]; if (g.earned) return [Math.min(g.earned, this.earned), g.earned];
      const all = Object.values(g.caesar).reduce((a, b) => a + b, 0); return [Object.keys(g.caesar).reduce((a, k) => a + Math.min(g.caesar[k], this.given[k] || 0), 0), all];
    }
    get stars() { return this.t <= this.m.stars[0] ? 3 : this.t <= this.m.stars[1] ? 2 : 1; }
    /* ---------- the clock ---------- */
    step(dt) {
      if (this.done) return; this.t += dt;
      if ((this.tax -= dt) <= 0) { this.tax += 10; const n = VILLAGE[this.level].tax; this.store.gold += n; this.say('coin', { x: this.land.village[0], y: this.land.village[1] - 1, n }); }
      if (this.growing > 0 && (this.growing -= dt) <= 0) { this.growing = 0; this.level++; this.say('grown', { x: this.land.village[0], y: this.land.village[1] }); }
      const e = this.m.event; if (e && !this.answered && !this.event && this.t >= e.when && this.can(e.yes.cost)) { this.event = true; this.say('event', {}); }
      if (this.later && this.t >= this.later.at) { const g = this.later.gain; if (g.gold) this.store.gold += g.gold; if (g.laurel) this.laurel += g.laurel; this.say('news', { text: this.later.text }); this.later = null; }
      this.stepBuilders(dt); this.staff(); for (const b of this.buildings) if (b.w && !(b.left > 0 && !b.up)) this.stepWorker(b, dt); this.stepCarts(dt);
      if (this.m.goals.every(g => { const [a, n] = this.progress(g); return a >= n; })) { this.done = true; this.say('won', {}); }
    }
    walk(p, to, dt) { const d = dist([p.x, p.y], to), s = PACE * dt; if (d <= s) { p.x = to[0]; p.y = to[1]; p.go = false; return true; } p.face = to[0] < p.x - 0.02 ? -1 : to[0] > p.x + 0.02 ? 1 : p.face || 1; p.x += (to[0] - p.x) / d * s; p.y += (to[1] - p.y) / d * s; p.go = true; p.way = (p.way || 0) + s; return false; }
    stepBuilders(dt) {
      while (this.builders.length < this.people.builder) this.builders.push({ x: this.heart[0] - 0.8 - 0.35 * this.builders.length, y: this.heart[1] + 0.1, job: 0, face: 1 });
      this.builders.forEach((m, i) => {
        let b = this.buildings.find(b => b.id === m.job && b.left > 0);
        if (!b) { b = this.buildings.find(b => b.left > 0 && !this.builders.some(o => o !== m && o.job === b.id)); m.job = b ? b.id : 0; }
        m.hit = false; if (!b) { if (this.walk(m, [this.heart[0] - 0.9 - 0.5 * i, this.heart[1] + 0.12 * (i % 2)], dt)) m.face = 1; return; }
        const s = BUILDINGS[b.type].box; if (!this.walk(m, [b.x - s[0] * 0.75, b.y + s[1] + 0.12], dt)) return;
        m.hit = true; m.face = 1; b.left -= dt; if (b.left <= 0) { b.left = 0; if (b.up) { b.lv++; b.up = 0; } m.job = 0; this.say('built', { x: b.x, y: b.y, type: b.type }); }
      });
    }
    /* workers go to the workshops in the order these were built */
    staff() { let n = this.people.worker; for (const b of this.buildings) { const on = n > 0 && !(b.left > 0 && !b.up); if (on) n--; if (on && !b.staff) { b.staff = true; b.w = { x: this.heart[0], y: this.heart[1], do: 'home', load: null, face: 1 }; } b.staff = on; if (!on && !(b.left > 0)) b.w = null; } }
    /* who needs this good most: the nearest workshop that is running short, else the village */
    target(b, g) { let best = null, bd = 1e9; for (const o of this.buildings) if (o !== b && !(o.left > 0 && !o.up) && BUILDINGS[o.type].needs[g] && (o.in[g] || 0) + (o.due && o.due[g] || 0) < CAP) { const have = (o.in[g] || 0) + (o.due && o.due[g] || 0), d = dist(this.door(b), this.door(o)) + have * 1.2 - (have < BUILDINGS[o.type].needs[g] ? Math.min(60, this.t - (o.fed && o.fed[g] || 0)) * 0.9 : 0); /* near ones first, but nobody goes hungry for long */ if (d < bd) { bd = d; best = o; } } if (best) { best.fed = best.fed || {}; best.fed[g] = this.t; } return best; }
    stepWorker(b, dt) {
      const D = BUILDINGS[b.type], w = b.w, home = this.door(b);
      switch (w.do) {
        case 'home': if (this.walk(w, home, dt)) { if (w.load) { b.in[w.load.g] = (b.in[w.load.g] || 0) + w.load.n; w.load = null; } w.do = 'think'; } break;
        case 'think': {
          b.idle = 0; const g = Object.keys(D.makes)[0];
          if ((b.out[g] || 0) >= Math.min(LOAD, D.makes[g] * 2)) { const n = Math.min(LOAD, b.out[g]), o = this.target(b, g); b.out[g] -= n; w.load = { g, n }; w.to = o ? o.id : 0; if (o) { o.due = o.due || {}; o.due[g] = (o.due[g] || 0) + n; } w.do = 'carry'; break; }
          const miss = Object.keys(D.needs).find(k => (b.in[k] || 0) < D.needs[k]);
          if (!miss) { for (const k in D.needs) b.in[k] -= D.needs[k]; b.round = D.time * LEVELS[b.lv].time; b.full = b.round; w.do = 'work'; break; }
          if ((b.out[g] || 0) > 0 && !(this.store[miss] >= 1)) { const n = b.out[g], o = this.target(b, g); b.out[g] = 0; w.load = { g, n }; w.to = o ? o.id : 0; if (o) { o.due = o.due || {}; o.due[g] = (o.due[g] || 0) + n; } w.do = 'carry'; break; } /* nothing to do but to bring away what there is */
          if (this.store[miss] >= 1) { w.do = 'fetch'; w.want = miss; break; }
          b.idle = 1; b.miss = miss; break;
        }
        case 'work': if ((b.round -= dt) <= 0) { b.round = 0; for (const k in D.makes) { b.out[k] = (b.out[k] || 0) + D.makes[k]; this.made[k] = (this.made[k] || 0) + D.makes[k]; this.say('good', { x: b.x, y: b.y - 0.9, g: k, n: D.makes[k] }); } w.do = 'think'; } break;
        case 'carry': {
          const o = w.to && this.buildings.find(o => o.id === w.to), to = o ? this.door(o) : this.heart; if (!this.walk(w, to, dt)) break;
          const { g, n } = w.load; if (o) { o.in[g] = (o.in[g] || 0) + n; if (o.due) o.due[g] = Math.max(0, (o.due[g] || 0) - n); } else { this.store[g] += n; this.say('stored', { x: to[0], y: to[1], g, n }); } w.load = null;
          /* back home, with something useful if the village has it */
          if (!o) { const miss = Object.keys(D.needs).find(k => (b.in[k] || 0) < D.needs[k] * 2 && this.store[k] >= 1); if (miss) { const q = Math.min(LOAD, this.store[miss]); this.store[miss] -= q; w.load = { g: miss, n: q }; } }
          w.do = 'home'; break;
        }
        case 'fetch': if (this.walk(w, this.heart, dt)) { const q = Math.min(LOAD, this.store[w.want]); if (q > 0) { this.store[w.want] -= q; w.load = { g: w.want, n: q }; } w.do = 'home'; } break;
      }
    }
    /* traders: load what may be sold, off to Rome by the east road, back with gold */
    stepCarts(dt) {
      while (this.carts.length < this.people.trader) this.carts.push({ x: this.heart[0] + 1.2 + this.carts.length * 0.9, y: this.roadAt(14) + 0.02, do: 'wait', load: null, gold: 0, face: 1, rest: 0 });
      this.carts.forEach((c, i) => {
        const base = [this.heart[0] + 1.2 + i * 0.9, this.roadAt(this.heart[0] + 1.2 + i * 0.9)];
        if (c.do === 'wait') { if ((c.rest -= dt) > 0) return; c.go = false; const g = Object.keys(this.sell).filter(g => this.sell[g] && this.store[g] >= VR.CART / 2).sort((a, b) => GOODS[b].price - GOODS[a].price)[0]; if (!g) { c.rest = 1; return; } const n = Math.min(VR.CART, this.store[g]); this.store[g] -= n; c.load = { g, n }; c.do = 'out'; return; }
        const go = to => { const s = PACE * 1.5 * dt, d = to - c.x; if (Math.abs(d) <= s) { c.x = to; return true; } c.face = d < 0 ? -1 : 1; c.x += Math.sign(d) * s; c.y = this.roadAt(c.x); c.go = true; c.way = (c.way || 0) + s; return false; };
        if (c.do === 'out') { if (go(28.6)) { c.do = 'rome'; c.rest = 4; } } else if (c.do === 'rome') { c.go = false; if ((c.rest -= dt) <= 0) { c.gold = c.load.n * GOODS[c.load.g].price; c.load = null; c.do = 'back'; } }
        else if (go(base[0])) { this.store.gold += c.gold; this.earned += c.gold; this.say('coin', { x: c.x, y: c.y - 0.6, n: c.gold, big: true }); c.gold = 0; c.do = 'wait'; c.rest = 1; c.face = 1; c.go = false; }
      });
    }
    save() { const { m, events, ...rest } = this; return JSON.stringify(rest); }
    static load(text) { try { const o = JSON.parse(text); return VR.MISSIONS.some(m => m.id === o.id) && Array.isArray(o.buildings) ? new Town(o.id, o) : null; } catch (_) { return null; } }
  }
  VR.Town = Town;
})();
