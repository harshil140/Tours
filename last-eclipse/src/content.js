'use strict';
/* Everything that can be tuned: heroes and the one weapon each carries, powers, fusions, traits, foes, offers. No code of the game itself. */
(function (LE) {
  LE.RUN = 360; /* seconds until the Eclipse herself comes */
  LE.RARITY = ['common', 'rare', 'epic', 'legendary'];
  LE.ELEMENT = { fire: '#ff9a3c', ice: '#7fdcff', storm: '#a9b8ff', star: '#ffe08a', moon: '#d9c8ff', poison: '#8ee05a', shadow: '#c07aff', wind: '#a8f0dc' };
  /* one weapon in the hand. text: what it does. levels: what each step of it brings */
  LE.HERO = { name: 'Sela', title: 'Keeper of the Last Lantern', hp: 110, speed: 2.85, crit: 6 };
  /* the great skills: one for every class; the mage has two, as the weapon wants it. at: how many foes it needs, compared */
  LE.ULTS = {
    ember: { name: 'Sunburst', icon: 'r_sunflare', at: .92, text: 'A ring of fire bursts out all around.' }, storm: { name: 'Tempest', icon: 'r_superconductor', at: 1.1, text: 'Lightning strikes all over the field.' }, moon: { name: 'Moonfall', icon: 'i_moonfall', at: 1.12, text: 'Everything stands still in moonlight, crescents fly out all around.' },
    dawn: { name: 'Wall of Light', icon: 'r_polished', at: .8, text: 'Light pushes out, hurts foes and heals you.' }, wood: { name: 'Rain of Arrows', icon: 'r_golden_ammo', at: 1, text: 'Arrows rain down on the thickest crowd.' }, marsh: { name: 'The Big Brew', icon: 'r_contagion', at: 1, text: 'Eight flasks fly in all directions.' }, knives: { name: 'Night of Knives', icon: 'chain', at: 1, text: 'Shadows cut down one foe after the other, all over the field.' }
  };
  /* Powers: five steps each. `n(l)` gives the numbers of step l, 1 to 5 */
  /* magic colours: dark edge, rich colour, glowing core */
  LE.PAL = { moon: ['#2a0a7a', '#a03cff', '#ffe9a0'], fire: ['#4a0a3c', '#ff5a22', '#ffbe8c'], poison: ['#02200e', '#128036', '#b4f04a'], ice: ['#0a3290', '#46b4ff', '#f2ffff'], star: ['#8a4400', '#ffae1a', '#fffbe0'], storm: ['#1a249a', '#6a8cff', '#fffbd8'], shadow: ['#1c0450', '#b42cff', '#ffc8ff'], wind: ['#06403c', '#36d0a4', '#f0fff0'], gold: ['#8a3a00', '#ffc21a', '#ffffff'], rose: ['#5a0420', '#ff3a6e', '#ffe2d8'], royal: ['#160646', '#7a34ff', '#f6ecff'], snow: ['#2a86d8', '#8fdcff', '#ffffff'] };
  LE.PALS = new Float32Array(Object.values(LE.PAL).flat().flatMap(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255)).concat(Array(9).fill(1)));
  LE.POWERS = {
    breath: { name: 'Dragon Breath', el: 'fire', text: 'Breathes fire at the thickest crowd.', step: 'Longer and hotter', n: l => ({ cd: 6.2 - l * .3, t: 1.2 + l * .25, dmg: 4 + l * 2.2, r: 3.3 + l * .22 }) },
    frost: { name: 'Winter Ring', el: 'ice', text: 'A ring of frost spreads around you. It slows foes and freezes some.', step: 'Wider, freezes more often', n: l => ({ cd: 6.4 - l * .35, dmg: 12 + l * 7, r: 2.3 + l * .25, fr: 14 + l * 8 }) },
    chain: { name: 'Chain Lightning', el: 'storm', text: 'Your critical hits throw lightning.', step: 'Stronger, one more leap', n: l => ({ dmg: 9 + l * 5.5, j: 2 + l, icd: .32 - l * .03 }) },
    blades: { name: 'Moon Blades', el: 'moon', text: 'Blades of moonlight circle around you.', step: 'One more blade', n: l => ({ k: 1 + l, dmg: 8 + l * 3.2, r: 1.45 + l * .08 }) },
    stars: { name: 'Falling Stars', el: 'star', text: 'Every 8th hit of your weapon releases stars that seek foes.', step: 'One more star', n: l => ({ k: 2 + l, dmg: 9 + l * 4 }) },
    sword: { name: 'Sky Sword', el: 'star', text: 'A giant sword falls on the strongest foe.', step: 'Falls more often and harder', n: l => ({ cd: 4.6 - l * .42, dmg: 34 + l * 24, r: 1.05 + l * .08 }) },
    mist: { name: 'Marsh Mist', el: 'poison', text: 'Fallen foes may leave poisonous mist.', step: 'More often, stronger poison', n: l => ({ p: 14 + l * 6, dmg: 4 + l * 2.6, r: 1.05 + l * .08 }) },
    rift: { name: 'Night Rift', el: 'shadow', text: 'A rift opens and draws foes into it.', step: 'Wider and stronger', n: l => ({ cd: 9.2 - l * .55, t: 2.6, dmg: 5 + l * 3.6, r: 1.9 + l * .16 }) },
    comet: { name: 'Void Comet', el: 'shadow', text: 'Violet comets crash into the crowd.', step: 'Harder, a new comet at 3 and 5', n: l => ({ cd: 5.8 - l * .35, k: 1 + (l > 2) + (l > 4), dmg: 24 + l * 15, r: 1.15 + l * .07 }) },
    dragon: { name: 'Spirit Dragon', el: 'ice', text: 'A dragon of light winds its way through the crowd.', step: 'Longer, stronger, comes sooner', n: l => ({ cd: 9.4 - l * .6, k: 1, dmg: 17 + l * 9, len: 9 + l * 2, w: .62 + l * .05 }) },
    quake: { name: 'Earthquake', el: 'star', text: 'The ground tears open and throws up rocks that stun.', step: 'More cracks, harder', n: l => ({ cd: 6.6 - l * .4, k: 2 + l, dmg: 15 + l * 9, len: 3 + l * .35 }) },
    roots: { name: 'Grasping Roots', el: 'poison', text: 'Roots burst from the ground and hold foes fast.', step: 'More roots, hold longer', n: l => ({ cd: 6.8 - l * .4, k: 1 + (l > 1) + (l > 3), dmg: 9 + l * 5, t: 1.9 + l * .3, r: 1.05 + l * .07 }) },
    thunder: { name: 'Thunderstrike', el: 'storm', text: 'Lightning strikes down on the crowd, again and again.', step: 'More strikes, and harder ones', n: l => ({ cd: 9.6 - l * .5, t: 3.4 + l * .5, dmg: 15 + l * 9, every: .52 - l * .04 }) },
    twin: { name: 'Moon Twin', el: 'moon', text: 'Your reflection steps out of the moonlight and fights beside you.', step: 'Stays longer, strikes harder', n: l => ({ cd: 12.5 - l * .6, t: 5 + l * .8, k: 1, mul: .55 + l * .13 }) },
    dome: { name: 'Sun Shield', el: 'star', text: 'A shield of light swallows one blow, then bursts.', step: 'Returns sooner, bursts harder', n: l => ({ cd: 15 - l * 1.7, dmg: 40 + l * 28, r: 2.1 + l * .16 }) },
    foxes: { name: 'Spirit Foxes', el: 'ice', text: 'A fox of pale light hunts at your side.', step: 'Faster, a new fox at 3 and 5', n: l => ({ k: 1 + (l > 2) + (l > 4), dmg: 13 + l * 6, cd: .72 - l * .06 }) },
    whirl: { name: 'Whirlwind', el: 'wind', text: 'A whirlwind wanders through the crowd.', step: 'Lasts longer, blows harder', n: l => ({ cd: 6.8 - l * .35, t: 2.8 + l * .35, dmg: 5 + l * 2.8, r: .85 + l * .05 }) }
  };
  /* two powers of step 3 or more become one, and a place is free again. Steps 1 to 3 */
  /* step 5 of a skill wakes its ultimate: it comes by itself, again and again. every: seconds */
  LE.LAST = 5; LE.SUPERS = {
    breath: { name: 'Dragonfire', text: 'a sea of fire bursts out all around you' }, frost: { name: 'Ice Age', text: 'ice covers the whole field and freezes nearly everyone' }, chain: { name: 'Wrath of the Sky', text: 'lightning leaps through the whole crowd' }, blades: { name: 'Shattered Moon', text: '14 great crescents fly out and come back' },
    stars: { name: 'Meteor Night', text: '18 stars hunt the foes at once' }, sword: { name: 'Heaven’s Armoury', text: 'seven giant swords fall' }, mist: { name: 'The Black Marsh', text: 'poison floods the field' }, rift: { name: 'Black Sun', text: 'a huge black hole swallows the crowd' }, comet: { name: 'End of the World', text: 'eight comets crash down' },
    dragon: { name: 'Dragon Kings', text: 'three dragons cross the field' }, quake: { name: 'World Breaker', text: 'the ground tears open in every direction' }, roots: { name: 'Prison of Thorns', text: 'a wide ring of roots holds everyone' }, thunder: { name: 'Mother of Storms', text: 'lightning rains down everywhere' },
    twin: { name: 'Hall of Mirrors', text: 'four reflections fight beside you' }, dome: { name: 'Sunrise', text: 'light bursts out, heals you, and the shield is back at once' }, foxes: { name: 'The Wild Hunt', text: 'six more foxes hunt for 5 seconds' }, whirl: { name: 'Hurricane', text: 'five whirlwinds rage' } };
  Object.assign(LE.SUPERS, {
    blizzard: { name: 'White Silence', text: 'the whole field freezes, and six snow whirlwinds sweep it' }, phoenix: { name: 'Rebirth Flame', text: 'twelve burning comets fall in a widening spiral, and you heal' }, thunderblade: { name: 'Judgement', text: 'two rings of swords close in, all crackling with lightning' }, galaxy: { name: 'Big Bang', text: 'a vast galaxy swallows the crowd, then bursts into stars' },
    plague: { name: 'The Rotting Sea', text: 'six green whirlwinds rage over a sea of poison' }, worldtree: { name: 'Root of the World', text: 'the ground splits ten ways, two walls of roots rise, and you heal' }, pyredragon: { name: 'Four Suns', text: 'four fire dragons cross the field from every side' }, thundermoon: { name: 'Tempest Crown', text: 'ten moon blades fly out and lightning leaps through the crowd' } });
  LE.FUSIONS = {
    fallingsky: { name: 'Falling Sky', from: ['comet', 'quake'], el: 'shadow', text: 'Comets rain down, and the ground tears open wherever they strike.', step: 'More comets', n: l => ({ cd: 5.2 - l * .3, k: 2 + l, dmg: 58 + l * 30, r: 1.35 }) },
    stormdragon: { name: 'Storm Dragon', from: ['dragon', 'thunder'], el: 'storm', text: 'A dragon of storm that hurls lightning as it flies.', step: 'Stronger, comes sooner', n: l => ({ cd: 7.2 - l * .6, k: 1 + (l > 2), dmg: 40 + l * 21, len: 18 + l * 3, w: .82, bolt: 24 + l * 13 }) },
    forestheart: { name: 'Heart of the Forest', from: ['roots', 'dome'], el: 'poison', text: 'A ring of roots guards you, heals you, and your shield returns fast.', step: 'Holds longer, heals more', n: l => ({ cd: 6.2 - l * .4, k: 5 + l, dmg: 16 + l * 8, t: 2.6 + l * .3, r: 1.15, heal: 2 + l, dome: 7 - l, burst: 160 + l * 60 }) },
    mooncourt: { name: 'Moon Court', from: ['twin', 'blades'], el: 'moon', text: 'Two reflections never leave your side.', step: 'One more reflection, stronger', n: l => ({ k: 1 + l, mul: .62 + l * .14, t: 9 }) },
    firestorm: { name: 'Firestorm', from: ['breath', 'whirl'], el: 'fire', text: 'Two burning whirlwinds hunt through the crowd.', step: 'Hotter, one more storm', n: l => ({ cd: 5.4, k: 1 + l, t: 4.4, dmg: 15 + l * 9, r: 1.15 }) },
    glacier: { name: 'Glacier Court', from: ['frost', 'sword'], el: 'ice', text: 'Swords of ice fall in a circle and freeze what they hit.', step: 'More swords', n: l => ({ cd: 4.6 - l * .3, k: 4 + l * 2, dmg: 62 + l * 34, r: 1.25 }) },
    stormeye: { name: 'Eye of the Storm', from: ['chain', 'rift'], el: 'storm', text: 'A great rift that throws lightning without end.', step: 'More lightning', n: l => ({ cd: 7.4, t: 3.8, dmg: 26 + l * 15, r: 2.7 }) },
    constellation: { name: 'Constellation', from: ['blades', 'stars'], el: 'star', text: 'The circling blades send out stars, on and on.', step: 'More blades, more stars', n: l => ({ k: 5 + l, dmg: 27 + l * 11, r: 1.9, st: 24 + l * 13 }) },
    blizzard: { name: 'Blizzard', from: ['frost', 'whirl'], el: 'ice', text: 'Whirlwinds of snow roam the field and freeze what they catch.', step: 'One more whirlwind', n: l => ({ cd: 6.2 - l * .3, k: 1 + l, t: 4, dmg: 12 + l * 8, r: 1.1 }) },
    phoenix: { name: 'Phoenix Fall', from: ['breath', 'comet'], el: 'fire', text: 'Burning comets fall, and each one opens into a ring of fire.', step: 'More comets', n: l => ({ cd: 5.6 - l * .35, k: 2 + l, dmg: 44 + l * 24, r: 1.35 }) },
    thunderblade: { name: 'Storm Blades', from: ['sword', 'thunder'], el: 'storm', text: 'Swords fall from the storm, and lightning leaps from each one.', step: 'More swords', n: l => ({ cd: 4.8 - l * .3, k: 2 + l, dmg: 48 + l * 26, r: 1.15, zap: 22 + l * 12 }) },
    galaxy: { name: 'Black Galaxy', from: ['rift', 'stars'], el: 'shadow', text: 'A turning galaxy draws foes in and throws stars out in a spiral.', step: 'Wider, more stars', n: l => ({ cd: 8 - l * .5, t: 3.4, dmg: 16 + l * 10, r: 2.4 + l * .1, st: 14 + l * 8 }) },
    plague: { name: 'Plague Tempest', from: ['mist', 'whirl'], el: 'poison', text: 'Green whirlwinds that leave poisonous mist wherever they pass.', step: 'One more whirlwind', n: l => ({ cd: 6.6, k: 1 + l, t: 4.2, dmg: 10 + l * 6, r: 1.1, md: 8 + l * 4 }) },
    worldtree: { name: 'World Tree', from: ['roots', 'quake'], el: 'poison', text: 'The ground splits in every direction, and great roots rise along the cracks.', step: 'More cracks and roots', n: l => ({ cd: 6.8 - l * .4, k: 3 + l, dmg: 24 + l * 13, len: 3.6, t: 2 + l * .3 }) },
    pyredragon: { name: 'Pyre Dragon', from: ['dragon', 'breath'], el: 'fire', text: 'A dragon of fire winds through the crowd and sets it alight.', step: 'Hotter, comes sooner', n: l => ({ cd: 8 - l * .6, k: 1 + (l > 2), dmg: 36 + l * 18, len: 16 + l * 3, w: .82 }) },
    thundermoon: { name: 'Thunder Moon', from: ['chain', 'blades'], el: 'storm', text: 'Circling moon blades that throw lightning.', step: 'One more blade', n: l => ({ k: 3 + l, dmg: 16 + l * 7, r: 1.8, zap: 26 + l * 14 }) },
    marshpack: { name: 'Marsh Pack', from: ['mist', 'foxes'], el: 'poison', text: 'A pack of green foxes. Every bite leaves poisonous mist.', step: 'One more fox', n: l => ({ k: 3 + l, dmg: 38 + l * 18, cd: .42, r: 1.15, md: 17 + l * 8 }) }
  };
  /* any two skills of level 3 can fuse. A perfect pair makes one of the FUSIONS; every other pair a wild one, '~a+b': both go on in one place, and each takes the element of the other along.
     Two of level 5, at least one of them fused, make an Eclipse, '*a|b': everything both could do. MAXPARTS: how many plain skills one place can hold */
  const WORD = { breath: ['Burning', 'Breath'], frost: ['Frozen', 'Winter'], chain: ['Crackling', 'Lightning'], blades: ['Moonlit', 'Blades'], stars: ['Starlit', 'Stars'], sword: ['Heavenly', 'Sword'], mist: ['Poisoned', 'Mist'], rift: ['Devouring', 'Rift'], comet: ['Falling', 'Comet'], dragon: ['Dragon’s', 'Dragon'], quake: ['Shattering', 'Earthquake'], roots: ['Thorned', 'Roots'], thunder: ['Thundering', 'Storm'], twin: ['Mirrored', 'Twin'], dome: ['Radiant', 'Shield'], foxes: ['Hunting', 'Foxes'], whirl: ['Raging', 'Whirlwind'] };
  LE.GIFT = { fire: 'sets foes on fire', ice: 'chills and freezes', storm: 'shocks', poison: 'poisons', star: 'stuns', moon: 'hits critically far more often', shadow: 'weakens foes', wind: 'slows foes down' }; LE.MAXPARTS = 4;
  const ordered = Object.keys(LE.POWERS), known = {};
  LE.partsOf = id => LE.POWERS[id] ? [id] : LE.FUSIONS[id] ? LE.FUSIONS[id].from : id[0] === '~' ? id.slice(1).split('+') : id.slice(1).split('|').flatMap(LE.partsOf);
  LE.fuseId = (a, b, big) => { if (big) return '*' + [a, b].flatMap(k => k[0] === '*' ? k.slice(1).split('|') : [k]).join('|'); const f = Object.keys(LE.FUSIONS).find(k => LE.FUSIONS[k].from.includes(a) && LE.FUSIONS[k].from.includes(b)); return f || '~' + [a, b].sort((x, y) => ordered.indexOf(x) - ordered.indexOf(y)).join('+'); };
  /* everything there is to say about a skill, plain or fused */
  LE.skill = id => { if (LE.POWERS[id] || LE.FUSIONS[id]) return LE.POWERS[id] || LE.FUSIONS[id]; if (known[id]) return known[id]; const P = LE.partsOf(id), [A, B] = P.map(k => LE.POWERS[k]);
    if (id[0] === '~') return known[id] = { name: WORD[P[0]][0] + ' ' + WORD[P[1]][1], el: A.el, wild: P, step: 'Both become stronger', text: A.el === B.el ? `${A.name} and ${B.name} strike as one, and both hit 30% harder.` : `${A.name} now also ${LE.GIFT[B.el]}, ${B.name} also ${LE.GIFT[A.el]}.` };
    const L = id.slice(1).split('|').map(LE.skill); return known[id] = { name: 'Eclipse of ' + WORD[P[0]][1] + ' and ' + WORD[P[P.length - 1]][1], el: L[0].el, eclipse: P, step: '', text: `${L.slice(0, -1).map(x => x.name).join(', ')} and ${L[L.length - 1].name} become one, and hit 25% harder.` }; };
  LE.superOf = id => { if (LE.FUSIONS[id] && LE.SUPERS[id]) return { name: LE.SUPERS[id].name, every: 10, m: 1.5, own: true, long: 'Every 10 seconds ' + LE.SUPERS[id].text }; const l = LE.partsOf(id).map(k => LE.SUPERS[k]), n = l.length; return { name: n < 3 ? l.map(u => u.name).join(' + ') : 'Total Eclipse', every: [12, 10, 9, 9][n - 1] || 9, m: n > 1 ? 1.5 : 1, long: n === 1 ? 'Every 12 seconds ' + l[0].text : n === 2 ? `Every 10 seconds both at once, +50% power: ${l[0].text}, and ${l[1].text}` : `Every 9 seconds ${n} ultimates at once: ${l.map(u => u.name).join(', ')}` }; };
  /* Traits. add: plain bonuses per copy. Everything else is wired by its id in sim.js */
  LE.TRAITS = {
    edge: { name: 'Honed Edge', icon: 'p_edge', rar: 0, max: 8, add: { dmg: 10 }, text: '+10% damage' },
    swift: { name: 'Quick Hands', icon: 'p_swift', rar: 0, max: 6, add: { rate: 9 }, text: '+9% attack speed' },
    keen: { name: 'Keen Eye', icon: 'p_keen', rar: 0, max: 6, add: { crit: 6 }, text: '+6% chance of a critical hit' },
    vigour: { name: 'Stout Heart', icon: 'p_vigour', rar: 0, max: 6, add: { hp: 22 }, text: '+22 health, and heals as much' },
    boots: { name: 'Feather Step', icon: 'r_jetstream', rar: 0, max: 4, add: { speed: 7 }, text: '+7% running speed' },
    reach: { name: 'Far Sight', icon: 'p_reach', rar: 0, max: 5, add: { area: 10 }, text: '+10% size of every attack' },
    lure: { name: 'Glow of the Deep', icon: 'r_ley_lines', rar: 0, max: 3, add: { pick: 40, xp: 6 }, text: 'Gems come from 40% farther, +6% experience' },
    ward: { name: 'Old Shield', icon: 'u_shield', rar: 0, max: 5, add: { armor: 2 }, text: 'Every blow hurts 2 less' },
    mend: { name: 'Warm Soup', icon: 'u_heart', rar: 0, max: 4, add: { regen: .6 }, text: 'Heals 0.6 health a second' },
    luck: { name: 'Four-leaf Clover', icon: 'p_fortune', rar: 0, max: 3, add: { luck: 25 }, text: 'Rare cards come 25% more often' },
    fifth: { name: 'Fifth Strike', icon: 'r_crit_evolution', rar: 1, max: 2, text: 'Every 5th attack of your weapon does double damage' },
    runner: { name: 'Wind at Your Back', icon: 'f_wind', rar: 1, max: 2, text: '+22% attack speed while you run' },
    kindling: { name: 'Wildfire', icon: 'r_wildfire', rar: 1, max: 2, el: 'fire', text: 'Burning foes burst when they fall, and the fire spreads' },
    shatter: { name: 'Brittle Ice', icon: 'r_shatter', rar: 1, max: 2, el: 'ice', text: 'Frozen foes shatter into ice that flies on' },
    conductor: { name: 'Conductor', icon: 'r_conductor', rar: 1, max: 1, el: 'storm', text: 'Each lightning hit: +2% attack speed for 4 seconds, up to 40%' },
    venom: { name: 'Bitter Fang', icon: 'r_septic', rar: 1, max: 2, el: 'poison', text: 'Poisoned foes take 22% more damage from everything' },
    harvest: { name: 'Second Harvest', icon: 'r_interest', rar: 1, max: 2, text: 'Every 14 fallen foes heal you by 3' },
    echo: { name: 'Echo', icon: 'r_echo', rar: 1, max: 2, text: '14% chance that your weapon strikes again at once' },
    thorns: { name: 'Shrapnel Cloak', icon: 'r_shrapnel', rar: 1, max: 1, el: 'star', text: 'When you are hurt, ten stars fly out' },
    candle: { name: 'Soul Candle', icon: 'r_ossuary', rar: 2, max: 1, grow: 'kills', per: 40, text: 'Every 40 fallen foes: +2% damage for this run' },
    jar: { name: 'Storm Jar', icon: 'r_static_harvest', rar: 2, max: 1, el: 'storm', grow: 'bolts', per: 50, text: 'Every 50 lightning hits: +4% lightning damage and +0.5% critical chance' },
    heart: { name: 'Frost Heart', icon: 'r_frostbite', rar: 2, max: 1, el: 'ice', grow: 'frozen', per: 20, text: 'Every 20 frozen foes: +5% ice damage' },
    sun: { name: 'Sun Ember', icon: 'r_sunflare', rar: 2, max: 1, el: 'fire', grow: 'burns', per: 90, text: 'Every 90 times fire burns a foe: +4% fire damage' },
    endless: { name: 'Endless Arsenal', icon: 'r_overcharge_reset', rar: 2, max: 1, grow: 'strikes', per: 40, text: 'Every 40 attacks of your weapon: +1% attack speed for this run' },
    glass: { name: 'Glass Lens', icon: 'r_lens', rar: 2, max: 1, cursed: true, add: { dmg: 55, hpPct: -35 }, text: '+55% damage, but 35% less health' },
    hourglass: { name: 'Racing Hourglass', icon: 'p_focus', rar: 2, max: 1, cursed: true, add: { rate: 35 }, text: '+35% attack speed, but foes run 12% faster' },
    contract: { name: 'Dark Contract', icon: 'r_blood_contract', rar: 2, max: 1, cursed: true, text: 'Critical hits heal 1, but you no longer heal by yourself' },
    midas: { name: 'Gilded Hand', icon: 'r_midas_touch', rar: 2, max: 1, cursed: true, add: { gold: 80 }, text: '+80% gold, but foes have 15% more health' },
    crown: { name: 'Crown of Many', icon: 'r_apex', rar: 3, max: 1, add: { count: 1 }, text: 'One more of everything: spark, leap, crescent, blade, star, fox' },
    overkill: { name: 'Too Much', icon: 'r_overkill', rar: 3, max: 1, text: 'Damage beyond what a foe could take jumps to the next one' },
    stone: { name: 'Philosopher’s Stone', icon: 'r_philosopher', rar: 3, max: 1, text: 'When two elements meet, the burst is twice as strong and wider' },
    dawn: { name: 'Second Dawn', icon: 'i_rebirth', rar: 3, max: 1, text: 'Once, when you would fall, you rise again with half your health' },
    /* class cards: they come only to who carries a weapon or a card of the class. add: numbers, c: rules of Run.C */
    b1: { name: 'Whetstone', icon: 'p_edge', rar: 0, max: 4, cls: 'blade', c: { wdmg: 18 }, text: '+18% weapon damage' },
    b2: { name: 'Wide Stance', icon: 'p_reach', rar: 1, max: 3, cls: 'blade', add: { area: 14 }, text: '+14% size of every attack' },
    b3: { name: 'No Mercy', icon: 'u_swords', rar: 2, max: 2, cls: 'blade', c: { exec: 7 }, text: 'Your weapon fells foes with less than 7% health at once' },
    b4: { name: 'Storm of Blades', icon: 'a_greatsword', rar: 3, max: 2, cls: 'blade', c: { twice: 18 }, text: '18% of your strikes come twice' },
    h1: { name: 'Dead Weight', icon: 'a_maul', rar: 0, max: 4, cls: 'hammer', c: { wdmg: 22 }, text: '+22% weapon damage' },
    h2: { name: 'Stubborn', icon: 'u_shield', rar: 1, max: 3, cls: 'hammer', add: { hp: 28, armor: 1 }, text: '+28 health, every blow hurts 1 less' },
    h3: { name: 'Thunderclap', icon: 'r_superconductor', rar: 1, max: 2, cls: 'hammer', c: { daze: 15 }, text: '15% of your weapon hits stun' },
    h4: { name: 'Titan', icon: 'a_hammer', rar: 3, max: 2, cls: 'hammer', c: { heavy: 90 }, text: 'Every 5th strike hits 90% harder' },
    s1: { name: 'Cool Head', icon: 'p_keen', rar: 0, max: 4, cls: 'assassin', add: { crit: 7, critdmg: 12 }, text: '+7% critical chance, +12% critical damage' },
    s2: { name: 'Poisoned Edge', icon: 'r_contagion', rar: 1, max: 2, cls: 'assassin', c: { pois: 25 }, text: '25% of your weapon hits poison' },
    s3: { name: 'Vanish', icon: 'r_jetstream', rar: 2, max: 2, cls: 'assassin', c: { dodge: 9 }, text: '9% of all blows miss you' },
    s4: { name: 'Dance of Shadows', icon: 'a_daggers', rar: 3, max: 2, cls: 'assassin', c: { dance: 2 }, text: 'Every fallen foe: +2% attack speed for 4 seconds, up to 15 times' },
    r1: { name: 'Long Aim', icon: 'r_lens', rar: 0, max: 4, cls: 'ranger', c: { far: 18 }, text: '+18% damage to foes who are far away' },
    r2: { name: 'Nimble Fingers', icon: 'p_swift', rar: 1, max: 3, cls: 'ranger', add: { rate: 13 }, text: '+13% attack speed' },
    r3: { name: 'Opening Shot', icon: 'p_focus', rar: 2, max: 2, cls: 'ranger', c: { first: 35 }, text: '+35% damage to unhurt foes' },
    r4: { name: 'Twin String', icon: 'a_starbow', rar: 3, max: 1, cls: 'ranger', add: { count: 1 }, text: 'One more of everything: arrow, spark, star, fox' },
    m1: { name: 'Old Books', icon: 'r_portfolio', rar: 0, max: 4, cls: 'mage', c: { magic: 14 }, text: 'Your skills hurt 14% more' },
    m2: { name: 'Clear Mind', icon: 'u_clock', rar: 1, max: 3, cls: 'mage', c: { flow: 9 }, text: 'Your skills come back 9% faster' },
    m3: { name: 'Mixed Elements', icon: 'r_philosopher', rar: 2, max: 2, cls: 'mage', c: { react: 45 }, text: 'When two elements meet, it hurts 45% more' },
    m4: { name: 'The Great Spell', icon: 'a_stormstaff', rar: 3, max: 2, cls: 'mage', c: { ult: 35 }, text: 'Your great skill charges 35% faster' },
    y1: { name: 'Fine Sand', icon: 'p_edge', rar: 0, max: 4, cls: 'mystic', c: { wdmg: 18 }, text: '+18% weapon damage' },
    y2: { name: 'Slow Hours', icon: 'u_clock', rar: 1, max: 3, cls: 'mystic', c: { flow: 9 }, text: 'Your skills come back 9% faster' },
    y3: { name: 'Thin Veil', icon: 'r_lens', rar: 2, max: 2, cls: 'mystic', c: { open: 12 }, text: 'Whoever your weapon hits takes 12% more damage for 3 seconds' },
    y4: { name: 'Second Turning', icon: 'a_hourglass', rar: 3, max: 2, cls: 'mystic', c: { twice: 18 }, text: '18% of your strikes come twice' },
    w1: { name: 'Slow Rot', icon: 'r_septic', rar: 0, max: 4, cls: 'warlock', c: { frail: 12 }, text: '+12% damage to foes who burn, freeze or are poisoned' },
    w2: { name: 'Little Souls', icon: 'u_heart', rar: 1, max: 3, cls: 'warlock', c: { sip: 4 }, text: '4% chance that a fallen foe heals you by 1' },
    w3: { name: 'Creeping Blight', icon: 'a_flask', rar: 1, max: 2, cls: 'warlock', c: { pois: 25 }, text: '25% of your weapon hits poison' },
    w4: { name: 'Debt of the Fallen', icon: 'a_voidorb', rar: 3, max: 2, cls: 'warlock', c: { harvest: 2 }, text: 'Every 100 fallen foes: +2% damage, for the whole night' }
  };
  /* r: how wide it is. from: the second it first appears */
  LE.FOES = {
    hoodling: { hp: 17, speed: 1.22, dmg: 8, r: .3, xp: 1, from: 0, w: 10 },
    hound: { hp: 15, speed: 2.25, dmg: 7, r: .32, xp: 1, from: 41, w: 5, flank: true },
    moth: { hp: 11, speed: 1.75, dmg: 6, r: .28, xp: 1, from: 79, w: 5, fly: true },
    gloomcap: { hp: 34, speed: 1.2, dmg: 11, r: .3, xp: 2, from: 101, w: 3 },
    cinder: { hp: 24, speed: 1.8, dmg: 20, r: .28, xp: 2, from: 139, w: 2.4, bursts: true },
    brute: { hp: 135, speed: .82, dmg: 17, r: .55, xp: 6, from: 161, w: 1.4 },
    stag: { hp: 4400, speed: .9, dmg: 15, r: .85, xp: 60, boss: 'Old Antler', title: 'The forest gone dark', w: 0 },
    king: { hp: 14500, speed: .8, dmg: 15, r: .95, xp: 90, boss: 'The Marsh King', title: 'He swallowed the moon’s reflection', w: 0 },
    queen: { hp: 42000, speed: .85, dmg: 22, r: .8, xp: 0, boss: 'The Eclipse', title: 'She who put out the light', w: 0, fly: true, final: true }
  };
  /* the temple's own folk: each stands where a creature of the wood would, with the same strength, and one thing of its own (grip: holds the feet; cracks: falls into two) */
  { const F = LE.FOES, of = (k, o) => Object.assign({}, F[k], { w: 0 }, o);
    F.vine = of('hoodling', { grip: true }); F.creeper = of('gloomcap', { grip: true, size: 1.15 }); F.monkey = of('hound'); F.wisp = of('moth'); F.puff = of('cinder', { soft: true }); F.guard = of('brute', { cracks: true, xp: 4 }); F.chip = of('hoodling', { hp: 40, speed: 1.5, xp: 1, size: 1 }); }
  LE.FOES.serpent = Object.assign({}, LE.FOES.queen, { boss: 'The Jade Serpent', title: 'Keeper of the drowned halls', r: .95, hp: 90000 });
  LE.TEMPLEFOLK = { queen: 'serpent', hoodling: 'vine', gloomcap: 'creeper', hound: 'monkey', moth: 'wisp', cinder: 'puff', brute: 'guard' };
  /* the old seals of the temple: stand in the ring, and after a moment it wakes */
  LE.SEALS = { ward: { pal: 'moon', name: 'Seal of Warding', time: 6 }, mend: { pal: 'poison', name: 'Seal of Mending', part: .3 }, wave: { pal: 'ice', name: 'Seal of Stillness', r: 5.5, time: 2.6 } }; LE.SEAL = { r: 1.2, wake: 1.5, rest: 40 };
  LE.MARKS = { swift: { name: 'Swift', c: '#8affd0' }, stone: { name: 'Stone-skinned', c: '#c8d4e8' }, splitting: { name: 'Splitting', c: '#ffb0f0' }, burning: { name: 'Burning', c: '#ffb060' }, mending: { name: 'Mending', c: '#a8ff8a' } };
  /* the Eclipse makes an offer: always a known price for a known reward */
  LE.OFFERS = {
    longnight: { name: 'The Long Night', icon: 'i_moonfall', gain: '+35% experience until the end', price: '30% more foes until the end' },
    thinskin: { name: 'Two Gifts at Once', icon: 'p_patron', gain: 'Two rare cards, right now', price: '25% less health until the end' },
    hunted: { name: 'The Hunt', icon: 'r_ambush', gain: 'Two chests with rare cards', price: 'Two marked foes come for them, at once' },
    coin: { name: 'The Coin', icon: 'p_bounty', gain: 'Half the time: a legendary card', price: 'Half the time: half of your health is gone' },
    chase: { name: 'The Chase', icon: 'p_valor', gain: '+35% damage until the end', price: 'Foes run 15% faster until the end' }
  };
  LE.OFFER_AT = [112, 248];
  LE.ELITE_AT = [60, 94, 139, 214, 259, 296, 330]; LE.STAG_AT = 180; LE.KING_AT = 270; /* when the great ones come */
})(globalThis.LE = globalThis.LE || {});
