'use strict';
/* What makes every weapon its own. way: a rule of its own from the first strike on; it asks for another way to play. last: the sixth step, its final form.
   A weapon with a gauge (`fuel`, 0 to 1) shows it as a ring at the feet of the hero. No picture in here */
(function (LE) {
  const TAU = Math.PI * 2, W = (way, text, last, big, gauge) => ({ way, text, last, big, gauge: !!gauge });
  const WAYS = LE.WAYS = {
    fans: W('Drifting Petals', 'Every third sweep sends two petals of moonlight out, and they come back to you.', 'Moon Dance', 'Every third sweep, petals fly all around you and come back.'),
    lantern: W('Kindled', 'Sparks burst half as wide again on foes that already burn.', 'Wandering Sun', 'Every 4th throw is a little sun that rolls through the crowd and bursts.'),
    rod: W('Static', 'Running charges the rod: the next bolt leaps to up to 5 more foes.', 'Spear of Heaven', 'A charged strike calls down lightning on 6 foes.', 1),
    crescent: W('Waxing Moon', 'Every crescent is larger than the last. The 6th is a full moon, twice as big.', 'Moonrise', 'Every full moon sends 8 crescents out all around. They come back.', 1),
    maul: W('Aftershock', 'The ground remembers: every blow strikes the same place again.', 'Dawnbreaker', 'Every blow tears the ground open in 4 directions.'),
    bow: W('Tailwind', 'You shoot 45% faster while you run.', 'Hurricane', 'Every 3rd shot sends 12 arrows out all around.'),
    flask: W('Bubbling Brew', 'A flask thrown into a puddle makes it larger and far stronger.', 'Witch’s Cauldron', 'Every 4th flask is a cauldron: a lake of poison for 6 seconds.'),
    greatsword: W('Gathering Night', 'Every foe you hit fills the blade. Then giant slashes fly forward.', 'Black Sun', 'A second, pale blade follows every sweep, all around you.', 1),
    scythe: W('Harvest', 'Fallen foes feed the scythe: its circle grows by up to half.', 'Winter’s Reaper', 'A second scythe of ice circles far around you, always.', 1),
    daggers: W('In the Thick of It', 'Each foe close to you: 8% faster cuts, up to 80%.', 'Red Dance', 'Every 3rd strike also cuts 6 foes all over the field.', 1),
    glaive: W('Burning Path', 'You leave a trail of fire wherever you run.', 'Wings of the Phoenix', 'Every 3rd sweep sends out two great wings of fire.'),
    stormstaff: W('Living Lightning', 'When a foe falls to your lightning, a new bolt leaps from it.', 'Crown of Storms', 'Lightning strikes down around you without end.'),
    voidorb: W('Kindling', 'Every fifth cast is a great fireball, twice as strong.', 'Firestorm', 'Where the great fireball is aimed, meteors fall and the ground burns.'),
    starbow: W('Three Marks', 'The 3rd arrow in the same foe makes a star burst.', 'Falling Stars', 'Every shot takes 3 stars along that find their way.'),
    hammer: W('Glowing Iron', 'Stand still and the hammer heats up: up to double damage, and far wider.', 'The Sun Itself', 'A pillar of sun falls on the place of every blow.', 1),
    firebow: W('Far Shot', 'The farther the arrow flies, the bigger it bursts, up to double.', 'Obsidian Rain', 'Every burst comes twice and leaves burning ground.'),
    icebow: W('Splinters', 'Chilled foes may freeze. Frozen ones break into flying shards.', 'Glacier Lance', 'Every 3rd shot is a giant lance of ice that goes through everything.'),
    venombow: W('Contagion', 'When a poisoned foe falls, its poison leaps to 4 others.', 'Wood of Thorns', 'Thorns grow where your arrows hit. They hold and hurt.'),
    tonfa: W('Prowl', 'Strike without a pause: up to 60% faster. A blow against you ends it.', 'Night Fury', 'At full pace every swipe rakes all around.', 1),
    kusari: W('Thirst', 'Cuts give life back. Every fourth throw circles you.', 'Red Gale', 'The chain never stops: it whirls between your throws too, and drinks as it goes.', 1),
    naginata: W('The Tip of the Blade', 'Foes at the edge of the sweep take double damage. Keep your distance.', 'Jade Tempest', 'Every 3rd sweep sends out 3 great blades of wind.'),
    chakram: W('Moon Gate', 'Caught rings build power. When full, a Moon Gate draws foes in.', 'Orbit', 'Four rings always circle you.', 1),
    sabre: W('Bleeding Rose', 'Every hit makes the next one on the same foe 8% stronger, up to 80%.', 'Rose Garden', 'Every 3rd sweep makes roses bloom and burst under 5 foes.'),
    dragonsword: W('Hungry Dragon', 'Fallen foes feed the dragon. When it is full, the next sweep breathes fire far ahead.', 'The Dragon Wakes', 'A dragon of embers circles around you, always.', 1),
    axe: W('Split the Earth', 'A crack runs forward from every blow and hits all on its way.', 'Broken World', 'Three cracks at once, and fire stays in them.'),
    bell: W('Ringing', 'Every blow sends out a ring of sound that hurts and stuns all around you.', 'The Great Bell', 'Every 4th blow rings across the whole field.'),
    shadowchain: W('Undertow', 'Whoever the chain hits is dragged towards you.', 'Shackles of Night', 'Every strike also chains 3 foes farther away.'),
    mirrors: W('Reflection', 'Every critical hit also strikes another foe.', 'Hall of Mirrors', 'Two reflections of you fight at your side, always.'),
    dragonbow: W('Piercing Cold', 'Arrows go through 2 more foes and hit 20% harder with each one.', 'Fangs of Winter', 'Every 4th shot raises a row of ice fangs from the ground.'),
    foxbow: W('The Hunt', 'Whoever you hit is prey for 4 seconds: +30% damage from your arrows.', 'White Foxes', 'Every 3rd shot a spirit fox runs along and bites 5 times.'),
    runes: W('Two Signs', 'The stones chill on their way out and burn on their way back. Where both meet, steam bursts.', 'Living Signs', 'Three stones circle around you, always.'),
    book: W('Turning Pages', 'Every 3rd bolt also falls from the sky.', 'The Open Book', 'Every strike brings down lightning on 2 more foes.'),
    vines: W('Holding On', 'Foes in the dark eyes cannot move.', 'Black Garden', 'Every eye ends in a burst of thorns that holds on for longer.'),
    soul: W('Gathering', 'Every 8 fallen foes: you heal 1%, and your next throw is twice as strong.', 'Lost Souls', 'Four souls circle around you, always.', 1)
  };
  /* what a weapon is worth at each of its steps; the sixth is the final form */
  /* how hard its blows are beside the others, so that all of them carry about the same */
  LE.HEFT = { fans: 1, lantern: 1.4, rod: 1.75, crescent: 1.05, maul: 0.9, bow: 1.45, flask: 0.95, greatsword: 0.48, scythe: 0.8, daggers: 1.1, glaive: 1.1, stormstaff: 0.95, voidorb: 1.3, starbow: 1.4, hammer: 0.95, firebow: 1.25, icebow: 1.5, venombow: 1.15, tonfa: 1.22, kusari: 1, naginata: .72, chakram: 1.15, sabre: 1, dragonsword: .7, axe: .85, bell: .8, shadowchain: .9, mirrors: 1.1, dragonbow: 1.4, foxbow: 1.3, runes: 1.4, book: 1.2, vines: .9, soul: 1.2 };
  LE.GROW = [1, 1.32, 1.75, 2.3, 3, 4.1]; LE.PRIME = 6;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  Object.defineProperties(LE.Run.prototype, Object.getOwnPropertyDescriptors({
    /* a weapon taken up begins from nothing */
    fresh() { this.fuel = 0; this.beatN = 0; this.swift = 0; this.trod = 0; this.spinA = 0; this.crownT = 0; this.idle = 0; this.ringR = 0; },
    fill(v) { if (v > 0 && this.T.study) v *= 1 + this.T.study / 100; const was = this.fuel; this.fuel = clamp(this.fuel + v, 0, 1); if (was < 1 && this.fuel >= 1) this.say('full'); },
    /* what goes on all the time, strike or not */
    living(dt) {
      const k = this.H.art, P = this.prime, base = this.might, src = 'weapon', go = this.moving; this.swift = 0; this.idle += dt;
      switch (k) {
        case 'rod': if (go) this.fill(dt / 1.7); break;
        case 'hammer': this.fill(go ? -dt * 1.1 : dt / 1.3); break;
        case 'kusari': this.fill(go ? dt / 2 : -dt / 1.6); if (P && (this.crownT -= dt) <= 0 && this.closest(this.x, this.y, this.H.range * 1.8)) { this.crownT = .4; this.round(this.reach, base * .5, this.spinA += 2.2, { late: 1 }); } break;
        case 'bow': this.swift = go ? 45 : 0; break;
        case 'scythe': this.fill(-dt * .06); if (P) this.orbit(dt, 1, 2.9, .85, base * .95, 3.1, { el: 'ice', chill: 1, freeze: .06 }); break;
        case 'daggers': { let n = 0; this.near(this.x, this.y, 1.7, () => n++); const g = Math.min(1, n / 10); this.fuel += (g - this.fuel) * Math.min(1, dt * 5); this.swift = 80 * this.fuel; break; }
        case 'tonfa': if (this.idle > 1.5) this.fill(-dt * .6); this.swift = 60 * this.fuel; break;
        case 'chakram': if (this.idle > 3) this.fill(-dt * .5); if (P) this.orbit(dt, 4, 2.05, .42, base * .6, 3.4, { el: 'moon' }); break;
        case 'glaive': if (go && (this.trod += this.H.speed * dt) > .55) { this.trod = 0; this.scorch(this.x, this.y, .62, 2.4, base * .26); } break;
        case 'dragonsword': if (P) this.orbit(dt, 1, 2.5, .8, base * .85, 3.3, { el: 'fire', burn: .35 }); break;
        case 'runes': if (P) this.orbit(dt, 3, 2, .45, base * .6, 2.9, { el: 'wind' }); break;
        case 'soul': if (P) this.orbit(dt, 4, 1.95, .42, base * .5, -2.7, { el: 'poison', poison: 1, pd: base * .08 }); break;
        case 'mirrors': if (P) { while (this.twins.length < 2) this.call(.4, 2); for (let i = 0; i < 2; i++) { const w = this.twins[i]; w.life = w.t + 2; w.mul = Math.max(w.mul, .4); } } break;
        case 'stormstaff': if (P && (this.crownT -= dt * Math.min(2, this.rate)) <= 0) { this.crownT = .34; const f = this.any(5); if (f) this.smite(f, base * 1.15, .95); } break;
      }
    },
    /* the strength of one strike, and how far it reaches */
    get might() { return this.H.dmg * (1 + (LE.HEFT[this.H.art] - 1) * Math.min(1, (this.wlv - 1) / 3)) * LE.GROW[this.wlv - 1] * (1 + .055 * (this.level - 1)); },
    get prime() { return this.wlv >= LE.PRIME; },
    get reach() { return this.H.range * (this.wlv > 1 ? 1.2 : 1) * Math.sqrt(this.area) * (this.H.art === 'kusari' ? 1 + .45 * this.fuel : this.H.art === 'scythe' ? 1 + .5 * this.fuel : 1); },
    any(r) { const l = []; this.near(this.x, this.y, r, f => { if (this.seen(f)) l.push(f); }); return l.length ? l[Math.floor(this.rnd() * l.length)] : null; },
    smite(f, dmg, r) { this.say('strike', { x: f.x, y: f.y, small: 1 }); this.burst(f.x, f.y, r * Math.sqrt(this.area), dmg, { el: 'storm', shock: 1, src: 'weapon', d: 1 }); },
    scorch(x, y, r, life, dmg) { let n = 0; for (const z of this.zones) if (z.k === 'flame') n++; if (n < 26) this.zones.push({ k: 'flame', x, y, r: r * Math.sqrt(this.area), t: 0, life, dmg, id: this.nid++ }); },
    /* things that circle around the hero for good */
    orbit(dt, n, far, r, dmg, v, o) { this.spinA += dt * v; const F = far * Math.sqrt(this.area), R = r * Math.sqrt(this.area); this.ringR = F; this.ringS = R; for (let i = 0; i < n; i++) { const a = this.spinA + i * TAU / n; this.near(this.x + Math.cos(a) * F, this.y + Math.sin(a) * F * .88, R, f => { if ((f.orbT || 0) > this.t) return; f.orbT = this.t + .4; this.hit(f, dmg, { ...o, src: 'weapon', d: 1 }); }); } },
    /* one blow all around */
    round(R, dmg, a, o) { this.say('wield', { form: this.form, a, r: R, el: this.H.el, art: this.H.art, x: this.x, y: this.y, ...o }); this.near(this.x, this.y, R, g => this.hit(g, dmg, { el: this.H.el, src: 'weapon', d: 1, ...this.fx })); },
    /* asked before every strike: d damage, a size, k more jumps or arrows, full: something special */
    way(f) {
      const N = { d: 1, a: 1, k: 0, full: false }; if (this.asTwin) return N; const c = ++this.beatN; this.idle = 0;
      switch (this.H.art) {
        case 'rod': N.k = Math.round(this.fuel * 5); N.d = 1 + .5 * this.fuel; N.full = this.fuel >= 1; this.fuel = 0; break;
        case 'crescent': { const i = (c - 1) % 6; N.full = i === 5; N.a = N.full ? 2 : 1 + .12 * i; N.d = N.full ? 2.2 : 1 + .1 * i; this.fuel = N.full ? 0 : (i + 1) / 5; break; }
        case 'greatsword': if (this.fuel >= 1) { N.full = true; N.a = 1.5; N.d = 2.1; this.fuel = 0; } break;
        case 'scythe': N.a = 1 + .5 * this.fuel; break; case 'hammer': N.d = 1 + this.fuel; N.a = 1 + .4 * this.fuel; N.full = this.fuel >= 1; break;
        case 'dragonsword': if (this.fuel >= 1) { N.breath = true; this.fuel = 0; } break; case 'soul': if (this.fuel >= 1) { N.d = 2; N.a = 1.45; N.full = true; this.fuel = 0; this.heal(this.max * .01); } break;
        case 'voidorb': this.fuel = (c % 5) / 5; if (c % 5 === 0) { N.full = true; N.d = 2; N.a = 1.6; this.fuel = 1; } break; case 'tonfa': this.fill(.07); break; case 'kusari': N.a = 1 + .45 * this.fuel; N.d = 1 + .3 * this.fuel; if (c % 4 === 0) { N.full = true; N.d *= 1.35; } break; case 'chakram': N.d = 1 + .9 * this.fuel; N.a = 1 + .25 * this.fuel; if (this.fuel >= 1) { N.gate = N.full = true; this.fuel = 0; } break;
      } return N;
    },
    /* asked after every strike: the final form */
    finale(f, a, dmg, N) {
      if (this.asTwin) return; const P = this.prime, c = this.beatN, src = 'weapon', x = this.x, y = this.y, A = this.area, S = Math.sqrt(A), fly = (q, o) => this.shoot({ k: 'slash', x: x + Math.cos(q) * .4, y: y + Math.sin(q) * .4, a: q, v: 7, life: .85, r: 1.2 * A, dmg, pierce: 99, art: '', extra: 1, ...o });
      /* what some weapons do with every strike, long before their final form */
      switch (this.H.art) {
        case 'fans': if (c % 3 === 0) { const n = P ? 8 : 2; for (let i = 0; i < n; i++) fly(P ? a + i * TAU / n : a + (i ? .38 : -.38), { art: 'fans', pal: 'moon', v: 8, life: .8, r: .6 * S, dmg: dmg * .55, back: true }); } break;
        case 'dragonsword': if (N.breath) for (const q of [-.4, 0, .4]) fly(a + q, { pal: 'fire', r: 1.15 * A, life: .75, dmg: dmg * 1.05, burn: .5 }); break;
        case 'axe': for (const q of P ? [-.55, 0, .55] : [0]) { this.tear(x + Math.cos(a) * 1.2, y + Math.sin(a) * 1.1, a + q, 2.6 * S, dmg * .4, src); if (P) for (let d = 1; d < 4; d++) this.after(.2 + d * .1, () => this.scorch(x + Math.cos(a + q) * (1 + d * .8), y + Math.sin(a + q) * (1 + d * .74), .55, 2, dmg * .05)); } break;
        case 'bell': this.after(.2, () => this.zones.push({ k: 'drum', pal: 'star', x: this.x, y: this.y, r: 0, R: (P && c % 4 === 0 ? 5.6 : 2.4) * S, t: 0, dmg: dmg * (P && c % 4 === 0 ? .8 : .3), stun: P && c % 4 === 0 ? .9 : .4, met: new Set() })); break;
        case 'book': if (c % 3 === 0 && !f.dead) this.smite(f, dmg * 1.3, 1); break;
      }
      if (!P) return;
      switch (this.H.art) {
        case 'voidorb': if (N.full) { const { x, y } = f; this.scorch(x, y, 1.3, 2.6, dmg * .09); for (let i = 0; i < 3; i++) this.after(.12 + i * .16, () => { const px = x + (this.rnd() - .5) * 2.4, py = y + (this.rnd() - .5) * 2; this.say('pop', { x: px, y: py, r: 1.1 * S }); this.burst(px, py, 1.1 * S, dmg * .4, { el: 'fire', burn: .5, src, d: 1 }); }); } break;
        case 'sabre': if (c % 3 === 0) this.bloom(5, dmg * .8, .9 * S, 'rose'); break;
        case 'shadowchain': { const met = new Set(); this.near(x, y, this.reach, g => { met.add(g); }); for (let i = 0; i < 3; i++) { const g = this.closest(x, y, 5.4, met); if (!g) break; met.add(g); this.say('anchor', { x, y, x2: g.x, y2: g.y, pal: 'shadow' }); this.hit(g, dmg * .9, { el: 'shadow', stun: .5, src, d: 1 }); this.drag(g, 1); } break; }
        case 'dragonbow': if (c % 4 === 0) this.fangs(a, 5, dmg * .7, .1); break;
        case 'foxbow': if (c % 3 === 0) this.own_({ k: 'hunter', look: 'fox', i: 0, n: 1, r: .45, dmg: dmg * .8, left: 5, el: 'moon', life: 6, a }); break;
        case 'book': for (let i = 0; i < 2; i++) this.after(.06 + i * .08, () => { const g = this.any(5.6); if (g) this.smite(g, dmg * .8, .95); }); break;
        case 'lantern': if (c % 4 === 0) { this.zones.push({ k: 'sunball', x, y, a, r: 1.25 * S, v: 3.1, t: 0, life: 2.1, dmg: dmg * .62 }); } break;
        case 'rod': if (N.full) { let n = 0; this.near(f.x, f.y, 3, g => { if (n < 6 && !g.dead) { n++; this.after(n * .05, () => { if (!g.dead) this.smite(g, dmg * .9, 1); }); } }); } break;
        case 'crescent': if (N.full) for (let i = 0; i < 8; i++) fly(a + i * TAU / 8, { v: 7.4, life: .6, r: .95 * A, dmg: dmg * .5, back: true }); break;
        case 'bow': if (c % 3 === 0) for (let i = 0; i < 12; i++) this.shoot({ k: 'arrow', art: 'bow', el: 'wind', x, y, a: a + i * TAU / 12, v: 11.5, life: .6, r: .22, dmg: dmg * .8, pierce: 3 }); break;
        case 'greatsword': this.after(.26, () => { if (N.full) this.cleave(a, dmg * .75 / N.d, 0, 1); else this.round(this.reach * 1.25, dmg * .75 / N.d, a + 2, { dark: 1, all: 1 }); }); break;
        case 'daggers': if (c % 3 === 0) for (let i = 0; i < 6; i++) this.after(i * .04, () => { const g = this.any(4.8); if (g) { this.say('knife', { x: g.x, y: g.y, a: this.rnd() * TAU }); this.burst(g.x, g.y, .75 * S, dmg * 1.1, { el: 'shadow', src, d: 1 }); } }); break;
        case 'glaive': if (c % 3 === 0) for (const q of [-.55, .55]) fly(a + q, { pal: 'fire', r: 1.45 * A, dmg: dmg * .85, burn: .6 }); break;
        case 'starbow': this.stars_(x, y - .4, 3, dmg * .8 / this.lift, src); break;
        case 'icebow': if (c % 3 === 0) fly(a, { k: 'slash', lance: 1, pal: 'ice', v: 11, life: .75, r: 1.05 * A, dmg: dmg * 2.2, freeze: .35 }); break;
        case 'tonfa': if (this.fuel >= 1) { this.round(this.reach * 1.2, dmg * .55, a + this.beatN, { all: 1, late: 1 }); if (c % 2) this.near(x, y, this.reach * 1.2, g => { this.hit(g, dmg * .25, { el: 'shadow', src, d: 1 }); }); } break;
        case 'naginata': if (c % 3 === 0) for (const q of [-.6, 0, .6]) fly(a + q, { pal: 'wind', r: 1.25 * A, dmg: dmg * .8 }); break;
      }
    },
    /* the full blade: great slashes one after another, fanned out ahead, each cutting through everything in its way */
    cleave(a, dmg, more = 0, dark) {
      const S = Math.sqrt(this.area), k = 5 + more; for (let i = 0; i < k; i++) this.after(i * .085, () => { const b = a + (i - (k - 1) / 2) * .13; if (!dark && !i) this.say('wield', { form: 'sweep', a: b, r: this.reach, el: this.H.el, art: 'greatsword', late: i > 0 ? 1 : 0, x: this.x, y: this.y }); this.shoot({ k: 'slash', art: 'greatsword', dark: !!dark, flip: i % 2, x: this.x + Math.cos(b) * .5, y: this.y + Math.sin(b) * .45, a: b, v: 11.5, life: .56, r: 1.45 * S, dmg: dmg * .45, pierce: 99, extra: true, pal: 'shadow', src: 'weapon' }); });
    },
    /* roses or thorns that burst under foes */
    bloom(n, dmg, r, pal, o) { const met = new Set(); for (let i = 0; i < n * 2 && met.size < n; i++) { const g = this.any(5); if (!g || met.has(g)) continue; met.add(g); this.zones.push({ k: 'dusk_', pal, x: g.x, y: g.y, on: g, r, t: 0, wait: .22 + met.size * .05, dmg, ...o }); } },
    /* a row of ice fangs from the ground */
    fangs(a, n, dmg, gap) { const S = Math.sqrt(this.area), x = this.x, y = this.y; for (let d = 1; d <= n; d++) this.zones.push({ k: 'sword', ice: 1, soft: 1, x: x + Math.cos(a) * d * .95 * S, y: y + Math.sin(a) * d * .88 * S, r: .8 * S, t: 0, wait: .3 + d * gap, dmg, src: 'weapon' }); },
    drag(g, far) { if (g.boss || g.elite) return; const d = Math.hypot(g.x - this.x, g.y - this.y), k = Math.min(far, Math.max(0, d - 1.3)) / Math.max(.1, d); g.x += (this.x - g.x) * k; g.y += (this.y - g.y) * k; },
    /* the weapon touches a foe. Gives how much harder */
    touch(f, o) {
      switch (this.H.art) {
        case 'greatsword': if (!o.d) this.fill(1 / 26); break;
        case 'sabre': if (!o.d && !this.asTwin) { f.rose = Math.min(10, (f.rose || 0) + 1); return .92 + .08 * f.rose; } break;
        case 'shadowchain': if (!o.d && !this.asTwin) this.drag(f, .35); break;
        case 'foxbow': { const was = f.fox > this.t; if (!o.d) f.fox = this.t + 4; return was ? 1.3 : 1; }
        case 'naginata': if (!o.d && !this.asTwin && Math.hypot(f.x - this.x, f.y - this.y) > this.reach * .6) { this.say('edge', { x: f.x, y: f.y }); return 2; } break;
        case 'starbow': if (!o.d && (f.star = (f.star || 0) + 1) >= 3) { f.star = 0; const { x, y } = f; this.then(() => { this.say('starburst', { x, y, r: 1.25 * this.area }); this.burst(x, y, 1.25 * this.area, this.might * 1.5, { el: 'star', src: 'weapon', d: 1 }); }); } break;
        case 'icebow': if (!o.d) { if (f.frozen > 0) { const { x, y } = f, b = this.rnd(); this.then(() => { for (let i = 0; i < 4; i++) this.shoot({ k: 'shard', x, y, a: (i + b) * TAU / 4, v: 7, life: .55, r: .22, dmg: this.might * .5, pierce: 2, src: 'weapon' }); }); return 1.5; } if (f.chill > 0 && this.rnd() < .14) this.apply(f, 'freeze', o); } break;
        case 'venombow': if (this.prime && !o.d && !((this.crownT || 0) > this.t)) { this.crownT = this.t + .28; this.zones.push({ k: 'roots', x: f.x, y: f.y, r: 1.05 * Math.sqrt(this.area), t: 0, life: 1.7, dmg: this.might * .55, src: 'weapon' }); } break;
      } return 1;
    },
    /* a foe has fallen, by whatever hand */
    fallen(f, o) {
      const mine = o.src === 'weapon', k = this.H.art, d = o.d || 0;
      if (k === 'scythe' && mine) this.fill(.055); else if (k === 'dragonsword') this.fill(1 / 14); else if (k === 'soul') this.fill(1 / 8);
      else if (k === 'stormstaff' && mine && d < 3) { const { x, y } = f; this.then(() => { const g = this.closest(x, y, 3.2); if (g) this.bolt(x, y - .35, g, this.might * .6, 1, { src: 'weapon', d: d + 1 }); }); }
      else if (k === 'venombow' && f.poison > 0 && d < 5) { const { x, y } = f, v = this.might * .22, met = new Set(); this.then(() => { for (let i = 0; i < 4; i++) { const g = this.closest(x, y, 2.4, met); if (!g) break; met.add(g); this.say('spread', { x, y, x2: g.x, y2: g.y }); this.hit(g, v, { el: 'poison', poison: 1, pd: v * .5, src: 'weapon', d: d + 1 }); } }); }
    },
    /* what weapons leave behind. Gives whether it goes on */
    remains(z, dt) {
      if (z.k === 'flame') { if ((z.tk = (z.tk || 0) - dt) <= 0) { z.tk = .35; this.near(z.x, z.y, z.r, f => { if ((f.flameT || 0) > this.t) return; f.flameT = this.t + .3; this.hit(f, z.dmg, { el: 'fire', burn: .3, src: 'weapon', d: 2 }); }); } return z.t < z.life; }
      if (z.k === 'sunball') { const g = this.crowd(6); if (g && !z.turned) z.goal = g; if (z.goal && !z.goal.dead) { const b = Math.atan2(z.goal.y - z.y, z.goal.x - z.x), e = Math.atan2(Math.sin(b - z.a), Math.cos(b - z.a)); z.a += clamp(e, -2.4 * dt, 2.4 * dt); } z.x += Math.cos(z.a) * z.v * dt; z.y += Math.sin(z.a) * z.v * dt; if ((z.tk = (z.tk || 0) - dt) <= 0) { z.tk = .18; this.burst(z.x, z.y, z.r * .85, z.dmg, { el: 'fire', burn: .5, src: 'weapon', d: 1 }); } if (z.t < z.life) return true; this.say('sunring', { x: z.x, y: z.y, r: z.r * 1.7 }); this.burst(z.x, z.y, z.r * 1.7, z.dmg * 4, { el: 'fire', burn: 1, src: 'weapon', d: 1 }); return false; }
      return false;
    }
  }));
})(globalThis.LE);
