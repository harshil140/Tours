'use strict';
/* The sky of talents: six constellations, lit with points that come from slain foes, won or lost. No picture in here.
   A star: k its key, r its row (0 to 5), x where it stands (0 to 1), max how often it can be lit, i icon, n name, t the text for a value, put where its value goes:
   'a:x' a number of the hero (Run.A), 'c:x' a rule the class cards know too (Run.C), 't:x' a rule of the talents (Run.T); v the value of each step, or a list of values. cost: points for one step.
   The last row of a constellation holds three crowns: only one of them can shine */
(function (LE) {
  const TAU = Math.PI * 2, S = (k, x, i, n, max, put, v, t, o) => ({ k, x, i, n, max, put, v, t, cost: 1, ...o }), CROWN = { cost: 5, crown: true };
  /* points already spent in a constellation before a row opens */
  LE.GATE = [0, 3, 7, 13, 19, 25]; LE.LINK_AT = 10;
  const SKY = LE.SKY = {
    sword: { name: 'The Sword', c: '#b98aff', icon: 'm_fight', about: 'Your weapon', rows: [
      [S('s1', .5, 'p_edge', 'Whetted', 5, 'c:wdmg', 4, n => `+${n}% weapon damage`)],
      [S('s2', .27, 'p_reach', 'Long Arm', 4, 'a:area', 3, n => `+${n}% size of every attack`), S('s3', .72, 'p_swift', 'Swift Hand', 4, 'a:rate', 3, n => `+${n}% attack speed`)],
      [S('s4', .15, 'r_ambush', 'Open Guard', 3, 'c:open', 4, n => `Whoever your weapon hits takes ${n}% more damage from everything for 3 seconds`), S('s5', .5, 'r_crit_evolution', 'Fifth Blow', 3, 'c:heavy', 25, n => `Every 5th strike hits ${n}% harder`), S('s6', .85, 'r_echo', 'Double Cut', 3, 'c:twice', 4, n => `${n}% of your strikes come twice`)],
      [S('s7', .3, 'u_up', 'Practised', 2, 't:start', 1, n => `You begin every night with your weapon at level ${n + 1}`), S('s8', .7, 'u_swords', 'No Mercy', 3, 'c:exec', 3, n => `Your weapon fells foes with less than ${n}% health at once`)],
      [S('s9', .24, 'r_overcharge_reset', 'Deep Breath', 3, 't:study', 12, n => `Weapons with a ring at your feet fill ${n}% faster. All others strike ${Math.round(n / 3)}% faster`), S('s10', .76, 'r_overkill', 'Blood Rush', 3, 'c:dance', .6, n => `Every fallen foe: +${n}% attack speed for 4 seconds, up to 15 times`)],
      [S('s11', .14, 'p_valor', 'The Last Word', 1, 't:word', 25, () => 'In its final form your weapon does 25% more damage', CROWN), S('s12', .5, 'w_moon', 'Ringing Steel', 1, 't:ringing', 1, () => 'Every 8th strike also cuts everything around you', CROWN), S('s13', .86, 'sword', 'One Blade', 1, 't:lone', 10, () => '+10% weapon damage for every skill place you leave empty', CROWN)]] },
    ember: { name: 'The Phoenix', c: '#ff9a4a', icon: 'w_ember', about: 'Fire, ice, lightning and poison', rows: [
      [S('e1', .5, 'r_wildfire', 'Old Magic', 5, 't:els', 3, n => `+${n}% damage of every element`)],
      [S('e2', .3, 'r_septic', 'Slow Burn', 4, 't:dot', 10, n => `Burning and poison hurt ${n}% more`), S('e3', .78, 'r_frostbite', 'Brittle', 4, 'c:frail', 3, n => `Foes who burn, freeze or are poisoned take ${n}% more damage`)],
      [S('e4', .12, 'r_philosopher', 'Alchemist', 3, 'c:react', 16, n => `When two elements meet, it hurts ${n}% more`), S('e5', .52, 'r_contagion', 'Contagious', 3, 't:spread', 12, n => `${n}% chance that fire, frost or poison leaps from a fallen foe to 2 others`), S('e6', .88, 'r_lens', 'Prism', 3, 't:prism', 1.5, n => `+${n}% damage for every element that struck in the last 4 seconds`)],
      [S('e7', .27, 'r_shrapnel', 'Wide Bloom', 3, 't:wide', 12, n => `The burst of two elements reaches ${n}% farther`), S('e8', .7, 'r_golden_ammo', 'Branding', 3, 't:brand', 7, n => `${n}% of your critical hits set fire, freeze or shock`)],
      [S('e9', .16, 'i_rebirth', 'Warm Ashes', 3, 't:ashes', 2, n => `Every 10th time two elements meet you heal ${n}% of your health`), S('e10', .82, 'r_conductor', 'Restless Sky', 3, 't:sky', 1, n => `Every ${[13, 10, 7][n - 1]} seconds lightning leaps through the crowd`)],
      [S('e11', .14, 'firestorm', 'Twice Burnt', 1, 't:twiceburnt', 25, () => '25% of all bursts of two elements happen twice', CROWN), S('e12', .5, 'r_sunflare', 'Rainbow Edge', 1, 't:rainbow', 1, () => 'Your weapon burns, chills, shocks and poisons by turns', CROWN), S('e13', .86, 'r_shatter', 'Fire and Ice', 1, 't:both', 20, () => 'Foes with two elements on them take 20% more damage', CROWN)]] },
    moon: { name: 'The Moon', c: '#8fb4ff', icon: 'constellation', about: 'Your skills', rows: [
      [S('m1', .5, 'r_ley_lines', 'Spellcraft', 5, 'c:magic', 4, n => `Your skills hurt ${n}% more`)],
      [S('m2', .22, 'u_clock', 'Flow', 4, 'c:flow', 3, n => `Your skills come back ${n}% sooner`), S('m3', .7, 'r_static_harvest', 'Great Charge', 4, 'c:ult', 6, n => `Your great skill charges ${n}% faster`)],
      [S('m4', .14, 'p_focus', 'Impatience', 3, 't:soon', 6, n => `Ultimates come ${n}% sooner`), S('m5', .48, 'stormeye', 'Strong Bond', 3, 't:fused', 5, n => `Fused skills hurt ${n}% more`), S('m6', .86, 'r_portfolio', 'Well Read', 3, 't:many', 1.5, n => `+${n}% skill damage for every skill you carry`)],
      [S('m7', .34, 'l_gem', 'Head Start', 2, 't:head', 1, n => `You begin every night with a skill of level ${n}`), S('m8', .76, 'twin', 'Second Voice', 3, 't:echo', 5, n => `${n}% chance that a skill comes twice`)],
      [S('m9', .2, 'm_crown', 'Sixth Sense', 1, 't:six', 1, () => 'A place for a sixth skill', { cost: 3 }), S('m10', .8, 'r_superconductor', 'Feedback', 3, 't:charge', 4, n => `Every ultimate charges your great skill by ${n}%`)],
      [S('m11', .14, 'comet', 'Twin Crowns', 1, 't:super', 25, () => 'Ultimates hurt 25% more', CROWN), S('m12', .5, 'rift', 'Early Union', 1, 't:union', 1, () => 'Two skills can be fused from level 2 on', CROWN), S('m13', .86, 'i_moonfall', 'High Tide', 1, 't:tide', 1, () => 'Your great skill makes all other skills ready at once', CROWN)]] },
    shield: { name: 'The Shield', c: '#7fe08a', icon: 'm_guard', about: 'Staying alive', rows: [
      [S('h1', .5, 'p_vigour', 'Stout Heart', 5, 'a:hp', 10, n => `+${n} health`)],
      [S('h2', .28, 'u_shield', 'Old Leather', 4, 't:hide', 3, n => `Every blow hurts ${n}% less`), S('h3', .74, 'u_heart', 'Campfire', 4, 'a:regen', .3, n => `Heals ${n} health a second`)],
      [S('h4', .13, 'r_jetstream', 'Light Step', 3, 'c:dodge', 3, n => `${n}% of all blows miss you`), S('h5', .5, 'r_apex', 'Last Wall', 3, 't:wall', 8, n => `Below half your health every blow hurts ${n}% less`), S('h6', .87, 'r_interest', 'Soul Sip', 3, 'c:sip', 2, n => `${n}% chance that a fallen foe heals you by 1`)],
      [S('h7', .3, 'r_polished', 'Sunlit', 3, 'a:hpPct', 5, n => `+${n}% health`), S('h8', .7, 'l_heart', 'Big Hearts', 3, 't:hearts', 30, n => `Hearts lie on the field ${n}% more often and heal ${n}% more`)],
      [S('h9', .22, 'dome', 'Moonlit Veil', 3, 't:veil', 1, n => `Every ${[36, 28, 20][n - 1]} seconds a veil of light takes one blow for you`), S('h10', .78, 'i_rebirth', 'Not Today', 3, 't:rise', 15, n => `Once a night, when you would fall, you rise with ${n}% of your health`)],
      [S('h11', .14, 'r_frostbite', 'Iron Moon', 1, 't:iron', 25, () => 'No single blow can take more than 25% of your health', CROWN), S('h12', .5, 'forestheart', 'Thornlight', 1, 't:thorn', 1, () => 'Whoever hurts you wakes a ring of light that strikes and stuns', CROWN), S('h13', .86, 'r_blood_contract', 'Red Moon', 1, 't:drain', 0.4, () => 'Critical hits heal 0.4% of your health, up to 3 times a second', CROWN)]] },
    hunter: { name: 'The Hunter', c: '#ff7a94', icon: 'm_boots', about: 'Critical hits and great prey', rows: [
      [S('t1', .5, 'p_keen', 'Keen Eye', 5, 'a:crit', 2, n => `+${n}% critical chance`)],
      [S('t2', .24, 'r_golden_ammo', 'Deadly', 4, 'a:critdmg', 7, n => `+${n}% critical damage`), S('t3', .76, 'f_wind', 'Light Feet', 4, 'a:speed', 2, n => `+${n}% running speed`)],
      [S('t4', .16, 'r_ambush', 'First Strike', 3, 'c:first', 10, n => `+${n}% damage to unhurt foes`), S('t5', .54, 'r_apex', 'Big Game', 3, 't:big', 6, n => `+${n}% damage to elites and great ones`), S('t6', .86, 'u_swords', 'One After the Other', 3, 'c:sure', 8, n => `${n}% chance after a fallen foe that your next hit is critical`)],
      [S('t7', .3, 'r_jetstream', 'Momentum', 3, 't:run', 0.8, n => `+${n}% damage for every second you run without a stop, up to 10 times`), S('t8', .68, 'p_reach', 'Far Shot', 3, 'c:far', 5, n => `+${n}% damage to foes who are far away`)],
      [S('t9', .2, 'u_clock', 'Killing Spree', 3, 't:spree', 1, n => `Every 120 fallen foes: ${n + 1} seconds of frenzy, twice as fast and half as big again`), S('t10', .8, 'r_lens', 'Marked Prey', 3, 't:prey', 6, n => `Whoever takes a critical hit takes ${n}% more damage for 4 seconds`)],
      [S('t11', .14, 'i_moonfall', 'Blood Moon', 1, 't:blood', 1, () => 'Every 40 seconds, for 6 seconds, every hit is critical', CROWN), S('t12', .5, 'quake', 'Giant’s Bane', 1, 't:giant', 25, () => 'Elites and great ones take 25% more damage, and elites fall at once below 15% health', CROWN), S('t13', .86, 'whirl', 'Never Still', 1, 't:never', 16, () => 'While you run: +16% damage, and 8% of all blows miss you', CROWN)]] },
    clover: { name: 'The Clover', c: '#ffd166', icon: 'm_purse', about: 'Luck, gold and learning', rows: [
      [S('c1', .5, 'p_purse', 'Deep Pockets', 5, 'a:gold', 6, n => `+${n}% gold`)],
      [S('c2', .26, 'r_portfolio', 'Curious', 4, 'a:xp', 4, n => `+${n}% experience`), S('c3', .7, 'm_magnet', 'Long Fingers', 4, 'a:pick', 12, n => `Gems come from ${n}% farther`)],
      [S('c4', .14, 'p_fortune', 'Lucky Hand', 3, 'a:luck', 12, n => `Rare cards come ${n}% more often`), S('c5', .5, 'r_echo', 'Second Look', 3, 'a:rerolls', 1, n => `${n} free new draw${n > 1 ? 's' : ''} every night`), S('c6', .87, 'p_patron', 'Treasure Nose', 3, 'c:loot', 8, n => `${n}% chance that an elite drops one more chest`)],
      [S('c7', .3, 'u_coins', 'Fourth Card', 1, 't:four', 1, () => 'One more card to choose from, always', { cost: 3 }), S('c8', .72, 'p_bounty', 'Bounty', 3, 't:bounty', 12, n => `+${n}% gold for the slain`)],
      [S('c9', .22, 'r_ley_lines', 'Pull of the Moon', 3, 't:magnet', 1, n => `Every ${[70, 55, 40][n - 1]} seconds all gems on the field come to you`), S('c10', .8, 'l_star', 'Star Reader', 3, 't:scholar', 6, n => `Slain foes count ${n}% more for talent points`)],
      [S('c11', .14, 'r_midas_touch', 'Golden Touch', 1, 't:midas', 1, () => '+1% damage for every 25 gold found this night, up to 30%', CROWN), S('c12', .5, 'stars', 'Lucky Seven', 1, 't:seven', 1, () => 'Every 7th level brings only rare cards or better', CROWN), S('c13', .86, 'l_chest', 'Treasure Hunter', 1, 't:better', 30, () => '30% of all chests are one kind better', CROWN)]] }
  };
  /* where two strong constellations touch, a star lights up by itself */
  const LINKS = LE.LINKS = [
    ['sword', 'ember', 'Burning Steel', 'a_glaive', '20% of your weapon hits burn, chill or shock'], ['sword', 'moon', 'Spellblade', 'a_stormstaff', 'Every 8th strike brings all your skills back 1 second sooner'], ['sword', 'shield', 'Guardian', 'a_maul', '+1% weapon damage for every 10 health you have, up to 30%'], ['sword', 'hunter', 'Duellist', 'a_daggers', 'Critical hits of your weapon hurt 20% more'], ['sword', 'clover', 'Master’s Pride', 'a_greatsword', '+2% to all damage for every level of your weapon'],
    ['ember', 'moon', 'Wise Flame', 'breath', '+4% skill damage for every different element among your skills'], ['ember', 'shield', 'Warm Hearth', 'r_polished', 'Every time two elements meet near you, you heal 1'], ['ember', 'hunter', 'Weak Point', 'chain', '+12% critical chance against foes with an element on them'], ['ember', 'clover', 'Gold from Ashes', 'r_midas_touch', 'Foes who fall to an element drop coins more often'],
    ['moon', 'shield', 'Moon Veil', 'dome', 'Every ultimate protects you for 1.2 seconds'], ['moon', 'hunter', 'Cold Eye', 'stars', 'Critical hits of your skills hurt 25% more'], ['moon', 'clover', 'Wise Fool', 'r_philosopher', '40% chance that a new skill begins at level 2'],
    ['shield', 'hunter', 'Riposte', 'u_shield', 'For 4 seconds after a blow against you: +25% damage'], ['shield', 'clover', 'Lucky Escape', 'p_fortune', 'Every 18 seconds one blow misses you for certain'], ['hunter', 'clover', 'Trophies', 'm_crown', 'Every elite you fell: +3% damage for this night, up to 10 times']
  ].map(([a, b, n, i, t]) => ({ id: a + '+' + b, a, b, n, i, t }));
  const STARS = LE.TALENTS = {}; for (const c in SKY) SKY[c].rows.forEach((row, r) => row.forEach((s, i) => { s.r = r; s.in = c; s.cost = r < 2 ? 1 : r < 4 ? 2 : 3; const up = r && SKY[c].rows[r - 1]; s.from = !r ? [] : up.length === 1 ? [up[0].k] : up.map((u, j) => [Math.abs(u.x - s.x), u.k]).sort((p, q) => p[0] - q[0]).slice(0, r === 5 && row.length === 3 && i === 1 ? 2 : row.length > up.length && i === 1 ? 2 : 1).map(p => p[1]); if (r === 3) s.from = up.filter(u => Math.abs(u.x - s.x) < .4).map(u => u.k); STARS[s.k] = s; }));
  /* ---------- points ---------- */
  /* how many slain foes the n-th point asks for, and how many points so many foes are worth */
  LE.pointCost = n => 300 + 24 * n; LE.pointsOf = slain => { let n = 0; while (slain >= LE.pointCost(n)) slain -= LE.pointCost(n++); return { n, have: Math.floor(slain), need: LE.pointCost(n) }; };
  /* a tree from a save: only what makes sense is kept */
  LE.mendTree = (t, points) => { const o = {}; if (!t || typeof t !== 'object') return o; const want = { ...t }; for (let go = true; go;) { go = false; for (const k in STARS) if (Number.isFinite(want[k]) && (o[k] || 0) < Math.min(STARS[k].max, Math.floor(want[k])) && LE.may(o, k, points) === '') { o[k] = (o[k] || 0) + 1; go = true; } } return o; };
  LE.spentIn = (t, c) => { let n = 0; for (const k in t) if (STARS[k] && (!c || STARS[k].in === c)) n += t[k] * STARS[k].cost; return n; };
  /* why a star cannot be lit now; '' when it can */
  LE.may = (t, k, points) => { const s = STARS[k]; if (!s) return 'no'; if ((t[k] || 0) >= s.max) return 'full'; const own = LE.spentIn(t, s.in); if (own < LE.GATE[s.r]) return 'gate'; if (s.from.length && !s.from.some(q => t[q])) return 'path'; const swap = s.crown && SKY[s.in].rows[5].some(q => q !== s && t[q.k]); if (!swap && points - LE.spentIn(t) < s.cost) return 'points'; return ''; };
  LE.light = (t, k, points) => { if (LE.may(t, k, points)) return false; const s = STARS[k]; if (s.crown) for (const q of SKY[s.in].rows[5]) delete t[q.k]; t[k] = (t[k] || 0) + 1; return true; };
  LE.linked = t => LINKS.filter(l => LE.spentIn(t, l.a) >= LE.LINK_AT && LE.spentIn(t, l.b) >= LE.LINK_AT);
  LE.starValue = (s, n) => Math.round(s.v * n * 100) / 100;
  /* all of it as numbers and rules for a run */
  LE.heaven = tree => { const o = { a: {}, c: {}, t: {}, L: {}, procs: [] }; for (const k in tree || {}) { const s = STARS[k], n = s && Math.min(s.max, tree[k]); if (!n) continue; const [w, q] = s.put.split(':'); o[w][q] = (o[w][q] || 0) + LE.starValue(s, n); } for (const l of LE.linked(tree || {})) o.L[l.id] = true; if (o.t.sky) o.procs.push({ on: 'timer', every: Array(4).fill([13, 10, 7][o.t.sky - 1]), act: 'bolt', k: 1, q: o.t.sky - 1, src: 'talent' }); return o; };

  /* ---------- in the run ---------- */
  const ELS = ['burn', 'chill', 'shock', 'poison'], marks = f => (f.burn > 0) + (f.chill > 0 || f.frozen > 0) + (f.shock > 0) + (f.poison > 0);
  Object.defineProperties(LE.Run.prototype, Object.getOwnPropertyDescriptors({
    get places() { return this.T.six ? 6 : 5; }, get fuseAt() { return this.T.union ? 2 : 3; },
    /* before the first step */
    blessedStart() { const T = this.T; this.wlv = 1 + (T.start || 0); this.runT = 0; this.veil = false; this.veilT = 6; this.bloodT = 40; this.spreeN = 0; this.trophies = 0; this.elT = {}; this.pullT = 0; this.escT = 0; if (T.head) { const l = Object.keys(LE.POWERS); this.powers.push({ id: l[Math.floor(this.rnd() * l.length)], lv: T.head }); this.blend(); } },
    heavens(dt) {
      const T = this.T; this.runT = this.moving ? Math.min(10, this.runT + dt) : 0; if (this.frenzy > 0 && !this.gear.total) this.frenzy -= dt; if (this.escT > 0) this.escT -= dt; if (this.drainT > 0) this.drainT -= dt;
      if (T.veil && !this.veil && (this.veilT -= dt) <= 0) { this.veil = true; this.say('domeup'); }
      if (T.blood && (this.bloodT -= dt) <= 0) { if (this.bloodT > -6) { if (!this.red) { this.red = true; this.say('bloodmoon'); } } else { this.bloodT = 34; this.red = false; } }
      if (T.magnet && (this.pullT += dt) > [70, 55, 40][T.magnet - 1]) { this.pullT = 0; for (const g of this.gems) if (g.k !== 'chest') g.to = true; }
    },
    /* how much harder a blow is by all the talents */
    starry(f, o) {
      const T = this.T, L = this.L, mine = o.src === 'weapon', skill = !!(LE.POWERS[o.src] || LE.FUSIONS[o.src]); let v = 1, w = 0; if (T.els) w += T.els; if (T.run) w += T.run * Math.floor(this.runT); if (T.never && this.moving) w += T.never; if (T.midas) w += Math.min(30, this.gold / 25); if (this.trophies) w += 3 * this.trophies; if (L['sword+clover']) w += 2 * this.wlv; if (L['shield+hunter'] && this.t - this.hurtAt < 4) w += 25;
      if (T.prism) { let n = 0; for (const k in this.elT) if (this.t - this.elT[k] < 4) n++; w += T.prism * n; if (o.el) this.elT[o.el] = this.t; } v *= 1 + w / 100; if (T.dot && o.tick) v *= 1 + T.dot / 100; if (f.boss || f.elite) v *= 1 + ((T.big || 0) + (T.giant || 0)) / 100; if (T.prey && f.prey > this.t) v *= 1 + T.prey / 100; if (T.both && marks(f) > 1) v *= 1 + T.both / 100;
      if (mine) { let q = 0; if (T.word && this.prime) q += T.word; if (T.lone) q += T.lone * Math.max(0, this.places - this.powers.length); if (L['sword+shield']) q += Math.min(30, this.max / 10); v *= 1 + q / 100; }
      else if (skill) { let q = 0; if (T.many) q += T.many * this.skills.length; if (T.fused && this.within(o.src)) q += T.fused; if (L['ember+moon']) q += 4 * new Set(this.skills.map(p => LE.skill(p.id).el)).size; v *= 1 + q / 100; } return v;
    },
    /* does this skill belong to a fusion? */
    within(id) { if (LE.FUSIONS[id]) return true; const p = this.power(id); return !!(p && p.in); },
    eye(f, o) { if (this.T.blood && this.red) return 1; return this.L['ember+hunter'] && marks(f) ? .12 : 0; },
    /* a critical hit: how much more, and what it brings */
    critical(f, o) { const T = this.T, L = this.L, mine = o.src === 'weapon'; if (T.prey) f.prey = this.t + 4; if (T.brand && this.rnd() * 100 < T.brand) this.element(f, Math.floor(this.rnd() * 3)); if (T.drain && !(this.drainT > 0)) { this.drainT = .33; this.heal(this.max * T.drain / 100, true); } if (this.H.art === 'mirrors' && mine && !(o.d > 0) && !this.asTwin) this.then(() => { const g = this.any(4.4); if (g) { this.say('knife', { x: g.x, y: g.y, a: this.rnd() * TAU, pal: 'ice' }); this.hit(g, this.might * .8, { el: 'ice', src: 'weapon', d: 1 }); } }); return (L['sword+hunter'] && mine ? 1.2 : 1) * (L['moon+hunter'] && !mine && (LE.POWERS[o.src] || LE.FUSIONS[o.src]) ? 1.25 : 1); },
    element(f, i) { if (f.dead) return; const k = ELS[i]; if (k === 'chill') { this.apply(f, 'chill', {}); if (this.rnd() < .25) this.apply(f, 'freeze', {}); } else this.apply(f, k, { pd: 4 * this.lift }); },
    /* the weapon has touched a foe */
    edged(f, o) { if (o.tick || f.dead) return; if (this.T.rainbow && o.w) this.element(f, this.hue = ((this.hue || 0) + 1) % 4); if (this.L['sword+ember'] && this.rnd() < .2) this.element(f, Math.floor(this.rnd() * 3)); },
    /* every strike of the weapon */
    struck() { const T = this.T, n = this.strikes; if (T.ringing && n % 8 === 0) { this.round(Math.max(2.4, Math.min(3.4, this.H.range)) * Math.sqrt(this.area), this.might * 1.1, this.aim, { art: 'greatsword', all: 1, late: 1 }); } if (this.L['sword+moon'] && n % 8 === 0) for (const p of this.skills) if (p.cd > 0) p.cd -= 1; },
    /* a foe has fallen */
    starfall(f, o) {
      const T = this.T, d = o.d || 0; this.souls += (f.boss ? 100 : f.elite ? 10 : 1) * (1 + .1 * (this.night.n - 1)) * (1 + (T.scholar || 0) / 100); if (f.elite && this.L['hunter+clover']) this.trophies = Math.min(10, this.trophies + 1);
      if (T.spree && ++this.spreeN >= 120) { this.spreeN = 0; this.frenzy = Math.max(this.frenzy, T.spree + 1); this.say('total'); } if (this.L['ember+clover'] && (o.tick || o.src === 'reaction') && this.rnd() < .07) this.drop('coin', f, 1 + Math.floor(this.min / 2));
      if (T.spread && d < 4 && marks(f) && this.rnd() * 100 < T.spread) { const { x, y } = f, l = [f.burn > 0, f.chill > 0 || f.frozen > 0, f.shock > 0, f.poison > 0]; this.then(() => { const met = new Set(); for (let i = 0; i < 2; i++) { const g = this.closest(x, y, 2.4, met); if (!g) break; met.add(g); l.forEach((q, j) => { if (q) this.element(g, j); }); } }); }
    },
    /* a blow against the hero. Gives what is left of it, or -1 when it never lands */
    warded(v) {
      const T = this.T; if (this.L['shield+clover'] && !(this.escT > 0)) { this.escT = 18; this.inv = .5; this.say('dodge', { x: this.x, y: this.y }); return -1; } if (T.never && this.moving && this.rnd() < .08) { this.inv = .35; this.say('dodge', { x: this.x, y: this.y }); return -1; }
      if (this.veil) { this.veil = false; this.veilT = [36, 28, 20][T.veil - 1]; this.inv = .8; this.say('domebreak', { x: this.x, y: this.y, r: 1.5 }); return -1; }
      v *= 1 - (T.hide || 0) / 100; if (T.wall && this.hp < this.max / 2) v *= 1 - T.wall / 100; if (T.iron) v = Math.min(v, this.max * T.iron / 100); return v;
    },
    wounded() { this.hurtAt = this.t; if (this.T.thorn) { this.say('domebreak', { x: this.x, y: this.y, r: 2.6 }); this.burst(this.x, this.y, 2.6 * Math.sqrt(this.area), 40 * this.lift + this.might, { el: 'star', stun: 1, src: 'thorns' }); } },
    /* two elements have met */
    bloomed(f, k) { this.met = (this.met || 0) + 1; if (this.T.ashes && this.met % 10 === 0) this.heal(this.max * this.T.ashes / 100); if (this.L['ember+shield'] && Math.hypot(f.x - this.x, f.y - this.y) < 4) this.heal(1, true); }
  }));
})(globalThis.LE);
