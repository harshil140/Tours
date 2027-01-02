'use strict';
/* The six weapons the player plays with now, and their great arts. The other weapons are not gone: they are only not shown (the player's wish). To bring one back, put it into SHOWN. */
(function (LE) {
  const TAU = Math.PI * 2, SHOWN = LE.SHOWN = ['greatsword', 'hammer', 'voidorb', 'bow', 'daggers', 'scythe', 'kusari', 'fans', 'chakram', 'tonfa', 'mirrors', 'shadowchain', 'runes', 'book', 'soul', 'venombow', 'icebow', 'hourglass', 'tarot', 'celestial', 'riftfang', 'naginata', 'nightstep', 'inkbrush'];
  LE.shown = k => !LE.ARMS[k] || SHOWN.includes(k);
  LE.ARMS.scythe.name = 'Reaper’s Scythe';
  /* six weapons, six classes: the staff belongs to the mage now */
  { const C = LE.CLASSES; C.warlock.arms = C.warlock.arms.filter(k => k !== 'voidorb'); C.mage.arms = ['voidorb', ...C.mage.arms]; LE.ARMS.voidorb.cls = 'mage';
    C.hammer.arms = C.hammer.arms.filter(k => k !== 'kusari'); C.warlock.arms = [...C.warlock.arms, 'kusari']; LE.ARMS.kusari.cls = 'warlock';
    C.mage.arms = C.mage.arms.filter(k => k !== 'runes'); C.assassin.arms = [...C.assassin.arms, 'runes']; LE.ARMS.runes.cls = 'assassin'; }
  /* each of the six has an art of its own in place of the great skill of its class */
  const ART = (name, icon, at, text) => ({ name, icon, at, text });
  Object.assign(LE.ULTS, {
    art_greatsword: ART('Moonfall Tempest', 'a_greatsword', 1, 'Three widening rings of frost-light, then great crescents fly out before you.'),
    art_hammer: ART('Sunfall', 'a_hammer', 1.05, 'A hammer of sunlight comes down on the thickest crowd and sends out waves.'),
    art_voidorb: ART('Meteor Fall', 'a_voidorb', 1.05, 'Meteors of fire rain on the thickest crowd, and a great one ends it.'),
    art_bow: ART('Sky Phoenix', 'a_bow', 1, 'Fans of arrows fly ahead while a rain of them falls on the crowd.'),
    art_daggers: ART('Phantom Dance', 'a_daggers', 1, 'You step between the worlds and cut foe after foe.'),
    art_kusari: ART('Crimson Harvest', 'a_kusari', 1.05, 'Claws of light hook every foe near and drag them in, then one great whirl drinks their life.'),
    art_chakram: ART('Eclipse Wheel', 'a_chakram', 1.05, 'One great wheel of moonlight sweeps out, draws the foes back with it, and a Moon Gate opens around you.'),
    art_mirrors: ART('Execution Vortex', 'a_mirrors', 1, 'Spin inside a circle of ember and frost that drags foes in, then ends them in one great cut.'),
    art_shadowchain: ART('Passing Night', 'a_shadowchain', 1, 'Dash through your foes and back again. A breath later, every cut you made lands at once.'),
    art_runes: ART('Thousand Stars', 'a_runes', 1, 'A great barrage: waves of stars fly out all around and cut through your foes.'),
    art_book: ART('Elemental Convergence', 'a_book', 1, 'A ring of fire, a ring of frost and a ring of lightning, and then all three meet.'),
    art_soul: ART('Procession of the Dead', 'a_soul', 1, 'The bell tolls three times, and a host of spirits rises to fight for you.'),
    art_venombow: ART('Corrupted Forest', 'a_venombow', 1, 'A forest of thorns bursts out ring after ring, and its flowers shoot.'),
    art_icebow: ART('Glacier Volley', 'a_icebow', 1, 'Fans of frost arrows fly ahead, shards of ice fall, and winter closes in.'),
    art_hourglass: ART('The Last Grain', 'a_hourglass', 1, 'Time stops. Sand gathers on every foe near, then all of it breaks at once.'),
    art_tarot: ART('The Great Spread', 'a_tarot', 1, 'The Sun burns, then the Moon freezes, then the Tower falls.'),
    art_celestial: ART('A Hundred Staves', 'a_celestial', 1, 'Golden staves shoot out all around you, one after another, then once more.'),
    art_riftfang: ART('A Thousand Folds', 'a_riftfang', 1.05, 'A spiral of ink unwinds around you, cuts hang in the air, and then all of them part at once.'),
    art_naginata: ART('Jade Dragon', 'a_naginata', 1.05, 'A dragon of jade wind uncoils around you in wide turns.'),
    art_nightstep: ART('Night Unseen', 'a_nightstep', 1.05, 'Great crescents cross the crowd one after another, then every cut opens at once.'),
    art_inkbrush: ART('The Still Circle', 'a_inkbrush', 1, 'A great circle is painted around you and opens into a still pool that slows and wears down all inside.'),
    art_tonfa: ART('Night Hunt', 'a_tonfa', 1, 'Claws strike from the shadows all around you, then one great rake tears the field.'),
    art_fans: ART('Moonlit Dance', 'a_fans', 1, 'Three turns of the dance, each wider, then a ring of petals flies out and returns.'),
    art_scythe: ART('Reaping Moon', 'a_scythe', 1.05, 'Two vast circles of the scythe. The fallen give you back your strength.')
  });
  /* what lies and what was worn: every one of the six is in the bag, as good as the best weapon owned, and one of them is in the hand */
  LE.sixfold = g => {
    const arms = g.items.filter(i => LE.ARMS[i.k]), best = arms.reduce((a, b) => !a || b.r > a.r || (b.r === a.r && b.lv > a.lv) ? b : a, null);
    if (!g.six || !g.seven || !g.eight || !g.nine || !g.ten || !g.eleven || !g.twelve || !g.thirteen || !g.fourteen || !g.fifteen || !g.sixteen || !g.seventeen || !g.eighteen || !g.nineteen || !g.twenty || !g.twentyone || !g.twentytwo || !g.twentythree || !g.twentyfour) { g.fifteen = g.sixteen = g.seventeen = g.eighteen = g.nineteen = g.twenty = g.twentyone = g.twentytwo = g.twentythree = g.twentyfour = true; g.six = g.seven = g.eight = g.nine = g.ten = g.eleven = g.twelve = g.thirteen = g.fourteen = true; /* a weapon added later is handed out once */ for (const k of SHOWN) if (!g.items.some(i => i.k === k && (!best || i.r >= best.r))) LE.give(g, k, best ? best.r : 0, best ? best.lv : 1); }
    const worn = LE.item(g, g.worn.weapon); if (!worn || !LE.shown(worn.k)) { const mine = g.items.filter(i => SHOWN.includes(i.k)).sort((a, b) => b.r - a.r || b.lv - a.lv); const it = mine[0] || LE.give(g, 'greatsword', 0); g.worn.weapon = it.id; it.new = false; }
    return g;
  };
  const R = LE.Run.prototype, arm = R.arm, ult = R.ult;
  R.arm = function (...a) { const v = arm.apply(this, a); if (SHOWN.includes(this.H.art)) this.ultId = 'art_' + this.H.art; return v; };
  /* the thirst of the chain sickle: a part of what it cuts comes back as life, never more than a little in one second */
  const hit = R.hit;
  R.hit = function (f, dmg, o) {
    if ((this.H.art !== 'kusari' && this.H.art !== 'nightstep') || o.tick || (o.src !== 'weapon' && o.src !== 'ult')) return hit.call(this, f, dmg, o);
    const night = this.H.art === 'nightstep' && (this.chaining || o.src === 'ult'); const was = f.hp, v = hit.call(this, f, dmg, o), dealt = Math.min(was, was - f.hp); if (!(dealt > 0)) return v;
    if (this.sipT === undefined || this.t - this.sipT >= 1) { this.sipT = this.t; this.sipped = 0; this.motes_ = 0; }
    /* nightstep's ultimate: every foe it fells gives back 1.5% of full life, up to a fifth in three seconds */
    if (night && f.dead) { if (this.feastT === undefined || this.t - this.feastT > 3) { this.feastT = this.t; this.feast = 0; } const g = Math.min(this.max * .015, this.max * .2 - this.feast); if (g > 0 && this.hp < this.max) { this.feast += g; this.heal(g, true); } }
    const gain = Math.min(dealt * .03, this.max * .03 - this.sipped); if (gain > 0 && this.hp < this.max) { this.sipped += gain; this.heal(gain, true); }
    if (this.motes_++ < 6) this.say('siphon', { x: f.x, y: f.y }); return v;
  };
  R.ult = function () {
    if (!this.ultId.startsWith('art_')) return ult.call(this); if (this.charge < this.ultNeed || this.over || this.choice) return false; this.charge = 0;
    const D = this.ultDmg = (42 + this.min * 13) * this.lift, A = this.area, art = this.ultId.slice(4), f = this.closest(this.x, this.y, 9), a = f ? Math.atan2(f.y - this.y, f.x - this.x) : this.face || 0, mid = this.crowd(6) || f || this;
    this.say('ult', { id: this.ultId }); if (this.T.tide) for (const p of this.skills) if (p.cd > .3) p.cd = .3;
    const see = (step, o) => this.say('art', { art, step, x: this.x, y: this.y, a, ...o }), struck = (x, y, r, dmg, o) => this.burst(x, y, r, dmg, { src: 'ult', ...o });
    if (art === 'greatsword') {
      for (let i = 0; i < 3; i++) this.after(.05 + i * .24, () => { const r = (2.3 + i * .85) * A; see('ring', { r, i }); struck(this.x, this.y, r, D * .5, { el: 'ice', chill: 1 }); });
      this.after(.82, () => { see('loose', {}); for (const q of [-.55, 0, .55]) this.shoot({ k: 'slash', art: 'greatsword', x: this.x, y: this.y, a: a + q, v: 9.5, life: .8, r: 1.9 * A, dmg: D * .8, pierce: 99, extra: true, pal: 'shadow', src: 'ult' }); });
    } else if (art === 'hammer') {
      const x = mid.x, y = mid.y; see('raise', { x, y, r: 3 * A }); this.after(.55, () => { see('fall', { x, y, r: 3.2 * A }); struck(x, y, 3.2 * A, D * 1.6, { el: 'star', stun: 1 }); });
      for (let i = 0; i < 3; i++) this.after(.72 + i * .2, () => { const r = (3.6 + i) * A; see('wave', { x, y, r, i }); struck(x, y, r, D * .3, { el: 'star' }); });
    } else if (art === 'voidorb') {
      const x = mid.x, y = mid.y, fall = (t, px, py, r, dmg, big) => { this.after(t, () => see('drop', { x: px, y: py, r, big })); this.after(t + .42, () => { see('land', { x: px, y: py, r, big }); struck(px, py, r, dmg, { el: 'fire', burn: .8 }); }); };
      see('mark', { x, y, r: 3 * A }); for (let i = 0; i < 9; i++) { const q = this.rnd() * TAU, d = Math.sqrt(this.rnd()) * 2.5 * A; fall(.05 + i * .13, x + Math.cos(q) * d, y + Math.sin(q) * d * .85, 1.35 * A, D * .38); }
      fall(1.35, x, y, 2.9 * A, D * 1.2, 1);
    } else if (art === 'bow') {
      for (let w = 0; w < 4; w++) this.after(.08 + w * .2, () => { see('volley', { i: w }); for (let i = -3; i <= 3; i++) this.shoot({ k: 'arrow', art: 'bow', el: 'wind', child: 1, x: this.x, y: this.y, a: a + i * .11 + (w % 2 ? .05 : -.05), v: 12, life: .75, r: .26, dmg: D * .24, pierce: 6 }); });
      see('mark', { x: mid.x, y: mid.y, r: 2.6 * A }); for (let i = 0; i < 22; i++) { const q = this.rnd() * TAU, d = Math.sqrt(this.rnd()) * 2.6 * A; this.zones.push({ k: 'rain', x: mid.x + Math.cos(q) * d, y: mid.y + Math.sin(q) * d, r: .8, t: 0, wait: .4 + i * .05, dmg: D * .4, src: 'ult' }); }
    } else if (art === 'daggers') {
      this.inv = Math.max(this.inv, 1.6); see('veil', {}); for (let i = 0; i < 16; i++) this.after(.08 + i * .07, () => { const g = this.any(6) || this.closest(this.x, this.y, 8); if (!g) return; see('cut', { x: g.x, y: g.y, i, a: this.rnd() * TAU }); struck(g.x, g.y, .95 * A, D * .5, { el: 'shadow' }); });
    } else if (art === 'chakram') {
      this.inv = Math.max(this.inv, 1.4); const R = 4.4 * A; see('wheel', { r: R });
      for (let i = 0; i < 2; i++) this.after(.18 + i * .24, () => struck(this.x, this.y, R * (.6 + .4 * i), D * .45, { el: 'moon' }));
      this.after(.8, () => { see('back', { r: R }); this.near(this.x, this.y, R + .8, g => { if (!g.boss) this.drag(g, 1); }); struck(this.x, this.y, R, D * .5, { el: 'moon', stun: .4 }); });
      this.after(1.25, () => { see('gate', { r: 2.4 * A }); this.zones.push({ k: 'rift', x: this.x, y: this.y, r: 2.4 * A, t: 0, life: 1.8, dmg: D * .22, src: 'ult', art: 'chakram' }); struck(this.x, this.y, 2.6 * A, D * .7, { el: 'moon' }); });
    } else if (art === 'mirrors') {
      this.inv = Math.max(this.inv, 2); see('vortex', { r: 3.8 * A });
      for (let i = 0; i < 7; i++) this.after(.15 + i * .2, () => { this.near(this.x, this.y, 4.6 * A, g => this.drag(g, .28)); struck(this.x, this.y, 3.4 * A, D * .22, { el: 'wind' }); });
      this.after(1.65, () => { see('execute', { r: 4.2 * A }); struck(this.x, this.y, 4.2 * A, D * 1.5, { el: 'wind', stun: .8 }); });
    } else if (art === 'shadowchain') {
      this.inv = Math.max(this.inv, 2.2); const N = 12, step = 4.6 / N, marked = new Set();
      for (const [way, at] of [[1, .12], [-1, .62]]) { this.after(at, () => see('dash', { x2: this.x + Math.cos(a) * 4.6 * way, y2: this.y + Math.sin(a) * 4.6 * way })); for (let i = 0; i < N; i++) this.after(at + i * .022, () => { this.x += Math.cos(a) * step * way; this.y += Math.sin(a) * step * way; see('step', {}); this.near(this.x, this.y, 2 * A, g => { if (!marked.has(g)) { marked.add(g); this.say('mark', { x: g.x, y: g.y }); } }); }); }
      this.after(1.3, () => { let i = 0; see('sheathe', { r: 3.4 * A }); for (const g of marked) { if (g.dead) continue; this.say('phantom', { x: g.x, y: g.y, a: i++ * 2.3 }); struck(g.x, g.y, .9 * A, D * .8, { el: 'shadow' }); } struck(this.x, this.y, 3.4 * A, D * .9, { el: 'shadow', stun: .7 }); });
    } else if (art === 'runes') {
      this.inv = Math.max(this.inv, 1.4);
      for (let w = 0; w < 4; w++) this.after(.08 + w * .3, () => { see('barrage', { i: w }); for (let i = 0; i < 9; i++) this.own_({ k: 'disc', art: 'runes', dmg: D * .2, r: .36, left: 2, life: 1.7, i, n: 9, a: i * Math.PI * 2 / 9 + w * .35, look: 'star', src: 'ult' }); });
      this.after(1.35, () => { see('nova', { r: 3.6 * A }); struck(this.x, this.y, 3.6 * A, D * .8, { el: 'shadow', stun: .7 }); });
    } else if (art === 'book') {
      this.inv = Math.max(this.inv, 1.8);
      [['fire', { burn: 1 }], ['ice', { chill: 1, freeze: .5 }], ['storm', { shock: 1 }]].forEach(([el, o], i) => this.after(.1 + i * .34, () => { const r = (2.4 + i * .8) * A; see('ring', { r, i }); struck(this.x, this.y, r, D * .5, { el, ...o }); }));
      this.after(1.3, () => { see('converge', { r: 4.3 * A }); struck(this.x, this.y, 4.3 * A, D * 1.3, { el: 'star', stun: .8 }); });
    } else if (art === 'soul') {
      this.inv = Math.max(this.inv, 1.8);
      for (let w = 0; w < 3; w++) this.after(.1 + w * .42, () => { const r = (2.4 + w * .9) * A; see('toll', { r, i: w }); struck(this.x, this.y, r, D * .55, { el: 'moon', stun: w === 2 ? .8 : .3 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + w * .7; this.raise(this.x + Math.cos(a) * r * .55, this.y + Math.sin(a) * r * .45, ['hoodling', 'capling'][i % 2], D * .1, 9); } });
    } else if (art === 'venombow') {
      this.inv = Math.max(this.inv, 1.8); see('forest', { r: 4.2 * A });
      [[5, 1.5], [8, 2.7], [11, 3.9]].forEach(([n, R], w) => { for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n + w * .4; this.vine(this.x + Math.cos(a) * R * A, this.y + Math.sin(a) * R * A * .85, 1.15, D * .3, .1 + w * .3 + i * .012, 'ult'); } });
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .5; this.after(.5 + i * .07, () => this.flowerUp(this.x + Math.cos(a) * 2.1, this.y + Math.sin(a) * 1.8, D * .12, 4.5)); }
    } else if (art === 'icebow') {
      this.inv = Math.max(this.inv, 1.8);
      for (let w = 0; w < 3; w++) this.after(.08 + w * .22, () => { see('volley', { i: w }); for (let i = -4; i <= 4; i++) this.shoot({ k: 'arrow', art: 'icebow', el: 'ice', child: 1, x: this.x, y: this.y, a: a + i * .12 + (w % 2 ? .06 : -.06), v: 12, life: .75, r: .26, dmg: D * .16, pierce: 5, src: 'ult' }); });
      for (let i = 0; i < 14; i++) { const q = i * 2.4, d = .9 + (i % 5) * .62; this.zones.push({ k: 'sword', ice: 1, soft: 1, x: this.x + Math.cos(q) * d * A, y: this.y + Math.sin(q) * d * .85 * A, r: .85, t: 0, wait: .5 + i * .06, dmg: D * .22, src: 'ult' }); }
      this.after(1.6, () => { see('winter', { r: 4.4 * A }); struck(this.x, this.y, 4.4 * A, D * .7, { el: 'ice', chill: 1, freeze: .9 }); });
    } else if (art === 'hourglass') {
      this.inv = Math.max(this.inv, 2.8); const R = 5.4 * A, cx = this.x, cy = this.y, caught = [];
      this.zones.push({ k: 'clock', x: cx, y: cy, r: R, t: 0, life: 2.6 });
      this.near(cx, cy, R, f => { caught.push(f); f.stun = Math.max(f.stun || 0, f.boss ? .8 : 2.5); });
      caught.slice(0, 16).forEach((f, i) => this.after(.3 + i * .08, () => { if (!f.dead) { this.say('grain', { x: f.x, y: f.y }); this.hit(f, D * .12, { el: 'star', src: 'ult' }); } }));
      this.after(2.3, () => { see('break', { r: R }); for (const f of caught) if (!f.dead) this.say('grain', { x: f.x, y: f.y, big: 1 }); struck(cx, cy, R, D * 1.15, { el: 'star', stun: .8 }); });
    } else if (art === 'tarot') {
      this.inv = Math.max(this.inv, 2.6); const R = 5.4 * A, cx = this.x, cy = this.y;
      ['sun', 'moon', 'tower'].forEach((c, i) => { this.zones.push({ k: 'arcana', card: c, x: cx + (i - 1) * 2.1, y: cy - 1.5 - (i === 1 ? .7 : 0), t: -i * .5, life: 2.4 - i * .3 });
        this.after(.45 + i * .6, () => { see(c, { r: R }); struck(cx, cy, R, D * [.45, .4, .75][i], c === 'sun' ? { el: 'fire', burn: 1 } : c === 'moon' ? { el: 'ice', chill: 1, freeze: .7 } : { el: 'storm', stun: .9 }); }); });
    } else if (art === 'celestial') {
      this.inv = Math.max(this.inv, 2);
      for (let w = 0; w < 2; w++) for (let i = 0; i < 12; i++) this.after(.1 + w * .75 + i * .045, () => this.pole('thrust', a + (i + w * .5) * Math.PI / 6, 1, 5.4 * A, D * (w ? .4 : .3), { d: .2, life: .46, src: 'ult', stun: w ? .7 : 0 }));
      this.after(.05, () => see('staves', { i: 0 })); this.after(.8, () => see('staves', { i: 1 }));
    } else if (art === 'riftfang') {
      this.inv = Math.max(this.inv, 2.6); const R = 5.6 * A;
      this.zones.push({ k: 'coil', x: this.x, y: this.y, R, t: 0, life: 1.3, dmg: D * .45, src: 'ult', met: new Set() }); see('coil', {});
      for (let i = 0; i < 14; i++) { const q = i * 2.4, d = 1.2 + (i % 4) * 1.05; this.gash(this.x + Math.cos(q) * d * A, this.y + Math.sin(q) * d * .85 * A, q * 1.7, 2.6, D * .3, 1.75 - i * .06, { src: 'ult', wait: 1.75, t: -i * .001, born: .35 + i * .06 }); }
      this.after(1.8, () => { see('part', {}); struck(this.x, this.y, R, D * .45, { el: 'shadow', stun: .9 }); });
    } else if (art === 'naginata') {
      this.inv = Math.max(this.inv, 2.2); const R = 5.6 * A; see('dragon', {});
      for (let w = 0; w < 2; w++) this.after(w * .55, () => this.zones.push({ k: 'coil', x: this.x, y: this.y, R: R * (w ? 1 : .85), t: 0, life: 1.45, dmg: D * (w ? .6 : .45), src: 'ult', turn: w * Math.PI, met: new Set() }));
      this.after(1.25, () => { for (let i = 0; i < 8; i++) this.windblade(i * Math.PI / 4, D * .18); });
    } else if (art === 'nightstep') {
      /* the night opens: great crossing crescents over the crowd, one after another, then every foe near is cut at once; the hero stays where they are */
      this.inv = Math.max(this.inv, 2.2); const R = 6 * A; see('veil', {});
      for (let i = 0; i < 9; i++) { const q = i * 2.4, d = i ? 1.3 + (i % 4) * 1.05 : 0; this.crossCut(this.x + Math.cos(q) * d, this.y + Math.sin(q) * d * 1.1, D * .4, 3.2, { t: -i * .09, src: 'ult' }); }
      this.after(1.15, () => { this.slits(30, D * .47, R, { src: 'ult' }); struck(this.x, this.y, R, D * .4, { el: 'shadow', stun: .9 }); });
    } else if (art === 'inkbrush') {
      this.inv = Math.max(this.inv, 1.8); const R = 4.4 * A, cx = this.x, cy = this.y;
      this.zones.push({ k: 'pond', x: cx, y: cy, r: R, t: 0, open: .7, life: 4.6, tk: 0, dmg: D * .085 });
      this.after(.7, () => { see('still', { r: R }); struck(cx, cy, R, D * .5, { el: 'moon', stun: .7 }); });
    } else if (art === 'tonfa') {
      this.inv = Math.max(this.inv, 1.6); see('melt', {});
      for (let i = 0; i < 12; i++) this.after(.1 + i * .08, () => { const g = this.any(6) || this.closest(this.x, this.y, 8); if (!g) return; this.say('rake', { x: g.x, y: g.y, a: this.rnd() * TAU }); struck(g.x, g.y, .95 * A, D * .45, { el: 'shadow' }); });
      this.after(1.2, () => { see('maw', { r: 4.2 * A }); struck(this.x, this.y, 4.2 * A, D * 1.3, { el: 'shadow', stun: .7 }); });
    } else if (art === 'fans') {
      this.inv = Math.max(this.inv, 1.2);
      for (let i = 0; i < 3; i++) this.after(.05 + i * .28, () => { const r = (2.3 + i * .7) * A; see('turn', { r, i }); struck(this.x, this.y, r, D * .45, { el: 'moon' }); });
      this.after(.95, () => { see('bloom', {}); for (let i = 0; i < 12; i++) { const q = a + i * TAU / 12; this.shoot({ k: 'slash', art: 'fans', pal: 'moon', x: this.x + Math.cos(q) * .5, y: this.y + Math.sin(q) * .5, a: q, v: 8.5, life: .85, r: .85 * A, dmg: D * .4, pierce: 99, extra: true, back: true, src: 'ult' }); } });
    } else if (art === 'kusari') {
      const met = new Set(); for (let i = 0; i < 14; i++) { const g = this.closest(this.x, this.y, 7 * A, met); if (!g) break; met.add(g); }
      const hooked = [...met]; see('lash', { foes: hooked }); for (const g of hooked) { struck(g.x, g.y, .3, D * .4, { el: 'shadow', stun: .7 }); this.drag(g, 1); }
      this.after(.5, () => { const r = 3.6 * A; see('whirl', { r }); struck(this.x, this.y, r, D * 1.35, { el: 'shadow' }); this.heal(this.max * .12); });
    } else if (art === 'scythe') {
      for (let i = 0; i < 2; i++) this.after(.1 + i * .5, () => { const r = (3.4 + i * .6) * A; see('circle', { r, i }); struck(this.x, this.y, r, D * .85, { el: 'ice', chill: 1 }); });
      this.after(1.15, () => { see('gather', { r: 4 * A }); this.heal(this.max * .1); });
    }
    this.inv = Math.max(this.inv, .8); return true;
  };
})(globalThis.LE);
