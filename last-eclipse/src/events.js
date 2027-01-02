'use strict';
/* What breaks up a night, the three clever foes, and what a weapon learns in long use. No picture in it.
   Surprises: a glimmer that flees with a sack of gold, a moon shrine that gives a gift to whoever stands by it, and the red rush, a short hard one with a reward at its end. */
(function (LE) {
  const TAU = Math.PI * 2, R = LE.Run.prototype;
  /* ---------- the clever foes: all of them close in and touch, none throws anything ---------- */
  /* as: whose figure it wears. tint: its colour. size: how large it is drawn */
  Object.assign(LE.FOES, {
    pouncer: { hp: 26, speed: 1.45, dmg: 14, r: .32, xp: 3, from: 96, w: 0, leaps: true, as: 'hound', tint: [1, .5, .42], size: 1.18, name: 'Leaper' },
    warden: { hp: 46, speed: .98, dmg: 13, r: .4, xp: 4, from: 128, w: 1.6, shield: 4, as: 'brute', tint: [.62, .8, 1], size: .72, name: 'Shield bearer' },
    brood: { hp: 40, speed: 1.1, dmg: 10, r: .38, xp: 2, from: 152, w: 1.8, splits: 2, as: 'gloomcap', tint: [.55, 1, .5], size: 1.25, name: 'Brood cap' },
    sprout: { hp: 11, speed: 1.9, dmg: 6, r: .22, xp: 1, from: 0, w: 0, as: 'gloomcap', tint: [.7, 1, .55], size: .68 },
    glimmer: { hp: 150, speed: 2.35, dmg: 0, r: .34, xp: 4, from: 0, w: 0, flees: 13, as: 'hoodling', tint: [1, .86, .35], size: 1.12, name: 'Glimmer' },
  });
  /* when each surprise comes, in the order they come */
  const DAYS = LE.SURPRISES = [[72, 'glimmer'], [128, 'shrine'], [214, 'blood'], [300, 'glimmer']];
  R.surprises = function (dt) {
    if (this.scene) return; const boss = this.foes.some(f => f.boss), S = DAYS[this.dayN || 0];
    if (S && this.t >= S[0] && !boss) { this.dayN = (this.dayN || 0) + 1; this.surprise(S[1]); }
    if (this.blood > 0) {
      if ((this.blood -= dt) <= 0) { this.blood = 0; const at = { x: this.x, y: this.y - 1.4 }; this.drop('chest', at, 0); for (let i = 0; i < 10; i++) this.drop('coin', at, 2 + Math.floor(this.min)); this.say('surprise', { what: 'dawned' }); }
      else if ((this.rushT = (this.rushT || 0) - dt) <= 0) { this.rushT = .7; const a = this.rnd() * TAU; for (let i = 0; i < 2 + Math.floor(this.min); i++) { const [x, y] = this.edge(a + (this.rnd() - .5) * .9); const f = this.spawn(this.rnd() < .5 ? 'hound' : 'hoodling', x, y); if (f) f.pace *= 1.25; } }
    }
    const H = this.shrine; if (H) { H.t += dt; const near = Math.hypot(this.x - H.x, this.y - H.y) < H.r; H.got = Math.max(0, Math.min(H.need, H.got + (near ? dt : -dt * .5)));
      if (H.got >= H.need) { this.shrine = null; this.say('surprise', { what: 'blessed', x: H.x, y: H.y }); this.heal(this.max * .3); this.later('gift'); } else if (H.t > H.life) { this.shrine = null; this.say('surprise', { what: 'faded', x: H.x, y: H.y }); } }
  };
  R.surprise = function (what) {
    const a = this.rnd() * TAU;
    if (what === 'glimmer') { const f = this.spawn('glimmer', this.x + Math.cos(a) * 3, this.y + Math.sin(a) * 4.2); if (!f) return; f.left = f.F.flees; }
    else if (what === 'shrine') this.shrine = { x: this.x + Math.cos(a) * 3.2, y: this.y + Math.sin(a) * 4.6, r: 1.35, need: 3, got: 0, t: 0, life: 26 };
    else this.blood = 20;
    this.say('surprise', { what });
  };
  /* the glimmer runs from the hero, weaving, stays about the field, and is gone for good when its time is up */
  R.flee = function (f, dt, dx, dy, d) {
    if ((f.left -= dt) <= 0) { f.dead = true; this.say('surprise', { what: 'escaped', x: f.x, y: f.y }); return null; }
    let ax = -dx / d, ay = -dy / d; const w = Math.sin(f.t * 2.2 + f.id) * .9; [ax, ay] = [ax - ay * w, ay + ax * w];
    const ox = (f.x - this.x) / (this.vw - .6), oy = (f.y - this.y) / (this.vh - 1.6); if (Math.abs(ox) > .8) ax -= Math.sign(ox) * 1.7; if (Math.abs(oy) > .8) ay -= Math.sign(oy) * 1.7;
    return [ax, ay, f.F.speed * (d < 3.5 ? 1 : .45)];
  };
  /* the leaper: it crouches, the ground shows where it will come down, it flies there, and it stands a moment spent */
  R.pounce = function (f, dt, dx, dy, d) {
    const L = f.leap;
    if (!L) { if ((f.wait = (f.wait === undefined ? .6 : f.wait) - dt) <= 0 && d > 1.3 && d < 3.8 && this.seen(f)) { const tx = this.x, ty = this.y; f.leap = { t: 0, x0: f.x, y0: f.y, x: tx, y: ty }; this.zones.push({ k: 'mark', x: tx, y: ty, r: .8, t: 0, wait: .95, dmg: 0, soft: 1 }); } return false; }
    L.t += dt; f.halt = L.t < .6; f.vx = f.vy = 0;
    if (L.t >= .6) { const q = Math.min(1, (L.t - .6) / .35); f.x = L.x0 + (L.x - L.x0) * q; f.y = L.y0 + (L.y - L.y0) * q; f.z = Math.sin(q * Math.PI) * .9;
      if (q >= 1) { f.z = 0; f.leap = null; f.wait = 2.4 + this.rnd(); f.stun = Math.max(f.stun || 0, .55); if (Math.hypot(this.x - f.x, this.y - f.y) < .8) this.hurt(f.F.dmg); this.say('surprise', { what: 'landed', x: f.x, y: f.y }); } }
    return true;
  };
  const hit = R.hit;
  R.hit = function (f, dmg, o) {
    /* the shield takes most of a blow and breaks after a few of them; fire and poison that are already on the foe creep past it */
    if (f.shield > 0 && !o.tick && !f.dead) { dmg *= .25; if (!(f.guard > this.t)) { f.guard = this.t + .22; if (--f.shield <= 0) { this.say('surprise', { what: 'broke', x: f.x, y: f.y }); f.stun = Math.max(f.stun || 0, .6); } } }
    return hit.call(this, f, dmg, o);
  };
  const kill = R.kill;
  R.kill = function (f, o, over) {
    if (f.dead) return; kill.call(this, f, o, over); this.learned(f);
    if (f.F.splits && o.src !== 'scene') for (let i = 0; i < f.F.splits; i++) this.then(() => this.spawn('sprout', f.x + (i ? .35 : -.35), f.y + .1));
    if (f.type === 'glimmer') { for (let i = 0; i < 16; i++) this.drop('coin', { x: f.x + (this.rnd() - .5) * 1.8, y: f.y + (this.rnd() - .5) * 1.4 }, 3 + Math.floor(this.min * 1.5)); this.drop('magnet', f, 0); this.drop('chest', f, 0); this.say('surprise', { what: 'caught', x: f.x, y: f.y }); }
  };

  /* ---------- weapon mastery: three steps for every weapon ---------- */
  /* at: foes felled with it, over all nights. The third step also asks for a night won with it */
  const STEPS = LE.MASTERY = { at: [600, 2500, 6000] };
  /* the special skill of the second step: its own for every weapon. every: each so many strikes of the weapon */
  const SKILLS = LE.MASTER_SKILLS = {
    greatsword: { name: 'Frost Fan', text: 'Every 8th sweep throws a fan of ice shards.', every: 8, go: r => { for (let i = -3; i <= 3; i++) r.shard(r.x, r.y - .3, r.aim + i * .22, 'mastery'); } },
    hammer: { name: 'Second Thunder', text: 'Every 6th blow sends a ring of force around you.', every: 6, go: r => { r.say('pop', { x: r.x, y: r.y, r: 2.4 * r.area }); r.burst(r.x, r.y, 2.4 * r.area, r.H.dmg * 1.1 * r.lift, { el: 'star', stun: .5, src: 'mastery' }); } },
    voidorb: { name: 'Three Embers', text: 'Every 8th cast adds three seeking stars.', every: 8, go: r => r.stars_(r.x, r.y - .4, 3, r.H.dmg * .9 * r.lift, 'mastery') },
    bow: { name: 'Ring of Leaves', text: 'Every 10th shot sends arrows all around.', every: 10, go: r => { for (let i = 0; i < 10; i++) r.shoot({ k: 'arrow', x: r.x, y: r.y - .3, a: i * TAU / 10, v: 9, life: .8, r: .2, dmg: r.H.dmg * .7 * r.lift, pierce: 2, src: 'mastery' }); } },
    daggers: { name: 'Red Spark', text: 'Every 9th cut leaps as a spark from foe to foe.', every: 9, go: r => { const f = r.closest(r.x, r.y, 3.2); if (f) r.bolt(r.x, r.y - .3, f, r.H.dmg * 1.5 * r.lift, 4, { src: 'mastery' }); } },
    scythe: { name: 'Soul Tithe', text: 'Every 7th sweep gives back a little health and cuts all around.', every: 7, go: r => { r.heal(r.max * .025, true); r.say('pop', { x: r.x, y: r.y, r: 2.6 * r.area }); r.burst(r.x, r.y, 2.6 * r.area, r.H.dmg * .8 * r.lift, { el: 'shadow', src: 'mastery' }); } },
    fans: { name: 'Night Blossom', text: 'Every 9th sweep opens a blossom of petals around you.', every: 9, go: r => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; r.shoot({ k: 'slash', art: 'fans', pal: 'moon', x: r.x + Math.cos(a) * .4, y: r.y + Math.sin(a) * .4, a, v: 6.5, life: .75, r: .6, dmg: r.H.dmg * .7 * r.lift, pierce: 99, extra: true, back: true, src: 'mastery' }); } } },
    chakram: { name: 'Twin Eclipse', text: 'Every 8th throw sends a crown of rings out all around you, and they come back.', every: 8, go: r => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; r.shoot({ k: 'slash', art: 'chakram', x: r.x + Math.cos(a) * .4, y: r.y + Math.sin(a) * .4, a, v: 7, life: .75, r: .55, dmg: r.H.dmg * .7 * r.lift, pierce: 99, extra: true, back: true, curl: 1, src: 'mastery' }); } } },
    tonfa: { name: 'Triple Fang', text: 'Every 9th swipe rakes five foes near you at once.', every: 9, go: r => { const met = new Set(); for (let i = 0; i < 5; i++) { const g = r.closest(r.x, r.y, 4, met); if (!g) break; met.add(g); r.say('rake', { x: g.x, y: g.y, a: Math.atan2(g.y - r.y, g.x - r.x) + Math.PI / 2 }); r.hit(g, r.H.dmg * 1.2 * r.lift, { el: 'shadow', src: 'mastery' }); } } },
    mirrors: { name: 'Ember and Frost', text: 'Every 9th strike draws a two-coloured circle that cuts all around.', every: 9, go: r => { r.say('wheel2', { x: r.x, y: r.y, r: 3 * r.area }); r.near(r.x, r.y, 3 * r.area, g => r.hit(g, r.H.dmg * 1.3 * r.lift, { el: 'wind', src: 'mastery' })); } },
    shadowchain: { name: 'Black Moon', text: 'Every 8th cut, the blade turns a full circle of night.', every: 8, go: r => { r.say('blackmoon', { x: r.x, y: r.y, r: 3.1 * r.area }); r.near(r.x, r.y, 3.1 * r.area, g => r.hit(g, r.H.dmg * 1.4 * r.lift, { el: 'shadow', src: 'mastery' })); } },
    runes: { name: 'Night Flower', text: 'Every 10th throw, stars fly out in all directions.', every: 10, go: r => { r.say('starwheel', { x: r.x, y: r.y }); for (let i = 0; i < 10; i++) r.own_({ k: 'disc', art: 'runes', dmg: r.H.dmg * .8 * r.lift, r: .34, left: 2, life: 1.8, i, n: 10, a: i * Math.PI / 5, look: 'star' }); } },
    book: { name: 'Three as One', text: 'Every 10th blow, fire, frost and lightning fly at once.', every: 10, go: r => { for (let e = 0; e < 3; e++) r.throwGem(e, r.any(6) || r.closest(r.x, r.y, 7), r.H.dmg * r.lift, true, 1); } },
    soul: { name: 'Death Knell', text: 'Every 10th cast, the bell tolls and two spirits rise.', every: 10, go: r => { r.say('toll', { x: r.x, y: r.y, r: 2.6 }); r.burst(r.x, r.y, 2.6, r.H.dmg * r.lift, { el: 'moon', src: 'weapon', d: 1 }); for (let i = 0; i < 2; i++) r.raise(r.x + (i ? 1 : -1), r.y, i ? 'hoodling' : 'capling', r.H.dmg * r.lift * .5); } },
    hourglass: { name: 'Turned Glass', text: 'Every 10th cast, every pool of sand bursts and a new ring of pools opens.', every: 10, go: r => { for (const z of r.zones) if (z.k === 'sand') z.t = z.life; for (let i = 0; i < 5; i++) { const a = i * TAU / 5; r.sand(r.x + Math.cos(a) * 2.3, r.y + Math.sin(a) * 1.9, r.H.dmg * r.lift, 3); } } },
    tarot: { name: 'The Wheel', text: 'Every 10th cast, a wheel of twelve cards flies out.', every: 10, go: r => { for (let i = 0; i < 12; i++) { const e = i % 3; r.own_({ k: 'disc', art: 'tarot', suit: e, el: ['fire', 'ice', 'star'][e], burn: e === 0 ? 1 : 0, chill: e === 1 ? 1 : 0, dmg: r.H.dmg * r.lift * .5, r: .42, left: 3, life: .8, i, n: 12, a: i * Math.PI / 6, v: 5, top: 10 }); } } },
    celestial: { name: 'Eight Winds', text: 'Every 10th cast, golden waves fly out in eight directions.', every: 10, go: r => { for (let i = 0; i < 8; i++) r.wave(i * Math.PI / 4, r.H.dmg * r.lift * .9); } },
    riftfang: { name: 'Six Wounds', text: 'Every 10th cast, six tears open in a ring and snap shut.', every: 10, go: r => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; r.gash(r.x + Math.cos(a) * 2.4, r.y + Math.sin(a) * 2, a + Math.PI / 2, 2.6, r.H.dmg * r.lift, .3 + i * .05, {}); } } },
    naginata: { name: 'Six Winds', text: 'Every 10th cast, wind blades fly out in six directions.', every: 10, go: r => { for (let i = 0; i < 6; i++) r.windblade(i * Math.PI / 3, r.H.dmg * r.lift * .9); } },
    nightstep: { name: 'Silent Step', text: 'Every 10th cast, late cuts open on six foes.', every: 10, go: r => r.slits(6, r.H.dmg * r.lift * .9, 6) },
    inkbrush: { name: 'Four Strokes', text: 'Every 10th cast, four strokes of ink cross around you.', every: 10, go: r => { for (let i = 0; i < 4; i++) r.stroke(r.aim + i * Math.PI / 2, 1, 3.6, r.H.dmg * r.lift * .9); } },
    venombow: { name: 'Full Bloom', text: 'Every 10th cast, a ring of thorns rises around you and a flower opens.', every: 10, go: r => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; r.vine(r.x + Math.cos(a) * 2, r.y + Math.sin(a) * 1.7, 1, r.H.dmg * r.lift, i * .04); } r.flowerUp(r.x, r.y - 1, r.H.dmg * r.lift * .4); } },
    icebow: { name: 'Frost Bloom', text: 'Every 10th shot, frost arrows fly out all around.', every: 10, go: r => { for (let i = 0; i < 12; i++) r.shoot({ k: 'arrow', art: 'icebow', el: 'ice', child: 1, x: r.x, y: r.y, a: i * Math.PI / 6, v: 11, life: .55, r: .24, dmg: r.H.dmg * .8 * r.lift, pierce: 2 }); r.say('frost', { x: r.x, y: r.y, r: 1.6 }); } },
    kusari: { name: 'Red Hooks', text: 'Every 9th throw drags foes near you inward and cuts them.', every: 9, go: r => { r.near(r.x, r.y, 3.6, f => { if (!f.boss && !f.elite) { f.x += (r.x - f.x) * .4; f.y += (r.y - f.y) * .4; } r.hit(f, r.H.dmg * .8 * r.lift, { el: 'shadow', src: 'mastery' }); }); r.say('pop', { x: r.x, y: r.y, r: 2.2 }); } },
  };
  /* what is remembered of a weapon: n foes felled, w nights won */
  LE.masteryOf = (book, k) => { const m = (book && book[k]) || {}; return { n: Math.max(0, Math.floor(m.n) || 0), w: Math.max(0, Math.floor(m.w) || 0) }; };
  LE.masteryStep = m => m.n >= STEPS.at[2] && m.w > 0 ? 3 : m.n >= STEPS.at[1] ? 2 : m.n >= STEPS.at[0] ? 1 : 0;
  /* the foes of this night, by the weapon that was in the hand */
  R.learned = function (f) { const k = this.H.art, M = this.felled || (this.felled = {}); M[k] = (M[k] || 0) + 1; };
  const weapon = R.weapon;
  R.weapon = function (dt) {
    const was = this.strikes; weapon.call(this, dt);
    const S = SKILLS[this.H.art]; if (S && this.master >= 2 && this.strikes > was && !this.asTwin && ++this.drill >= S.every) { this.drill = 0; S.go(this); }
  };
  const step = R.step;
  R.step = function (dt) {
    const t = this.t; step.call(this, dt); if (this.t > t && !this.over) this.surprises(this.t - t);
  };
  const arm = R.arm;
  R.arm = function (g, bare) { arm.call(this, g, bare); this.drill = 0; this.master = LE.masteryStep(LE.masteryOf(this.book, this.H.art)); };
})(globalThis.LE);
