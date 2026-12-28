'use strict';
/* Tower definitions. `ex` holds behaviour numbers that upgrades, mutations and relics may modify.
   Tier mods: dmg / rate are additive bonuses, mul is multiplicative, range is in tiles, ex adds to `ex`. */
(function () {
  const T = (name, desc, cost, mod) => ({ name, desc, cost, mod });
  OMW.TOWERS = {
    ballista: {
      name: 'Ballista', cost: 60, color: '#d9b27c', kind: 'bolt', tags: ['physical'],
      dmg: 15, cd: 0.85, range: 3.2, crit: 0.08, ex: { ramp: 0.12, rampMax: 8, split: 0, armorPen: 0 },
      desc: 'Heavy bolts. Each repeat hit on the same enemy deals more.',
      good: 'Bosses and tough targets; split arrows for groups', bad: 'Large swarms', target: 'strong',
      paths: [
        { name: 'Siege', tiers: [T('Barbed Bolts', '+40% damage', 50, { dmg: 0.4 }), T('Armour Piercer', 'Ignores 10 armour, +30% damage', 90, { dmg: 0.3, ex: { armorPen: 10 } }), T('Giant Slayer', 'Ramp grows twice as fast and higher', 180, { dmg: 0.5, ex: { ramp: 0.12, rampMax: 8 } })] },
        { name: 'Rapid', tiers: [T('Windlass', '+30% attack speed', 50, { rate: 0.3 }), T('Split Arrows', 'Each shot splits into 3 arrows at 3 enemies', 100, { rate: 0.2, ex: { split: 2 } }), T('Arrow Rain', '5 arrows at 5 enemies, +40% attack speed', 180, { rate: 0.4, ex: { split: 2 } })] }
      ]
    },
    inferno: {
      name: 'Inferno', cost: 75, color: '#ff7a2f', kind: 'flame', tags: ['fire', 'status'],
      dmg: 5, cd: 0.6, range: 2.3, crit: 0.05, ex: { burn: 1, burnDps: 3.2, burnMax: 20, spread: 0.2 },
      desc: 'Stacks burn. Flames leap between close enemies.',
      good: 'Packed groups', bad: 'Fast enemies slipping past', target: 'first',
      paths: [
        { name: 'Heat', tiers: [T('Stoked Coals', 'Burn damage +50%', 60, { ex: { burnDps: 1.6 } }), T('White Flame', '+1 burn stack per hit', 110, { ex: { burn: 1, burnMax: 10 } }), T('Sunforge', 'Burn damage more than doubles', 210, { ex: { burnDps: 4, burnMax: 15 } })] },
        { name: 'Spread', tiers: [T('Bellows', '+0.4 range', 50, { range: 0.4 }), T('Embers', 'Flames leap far more often', 90, { ex: { spread: 0.35 }, rate: 0.15 }), T('Firestorm', '+50% attack speed, flames always leap', 180, { rate: 0.5, ex: { spread: 0.45 } })] }
      ]
    },
    frost: {
      name: 'Frost', cost: 70, color: '#7fd8ff', kind: 'frost', tags: ['frost', 'status'],
      dmg: 13, cd: 0.9, range: 2.5, crit: 0.05, ex: { slow: 0.3, freezeNeed: 4, freezeDur: 1.2, splash: 0 },
      desc: 'Chills and slows. Repeated chills freeze solid.',
      good: 'Runners, holding crowds in range', bad: 'Little damage of its own', target: 'first',
      paths: [
        { name: 'Glacier', tiers: [T('Biting Cold', 'Stronger slow', 50, { ex: { slow: 0.12 } }), T('Deep Freeze', 'Freezes after one fewer chill, lasts longer', 120, { ex: { freezeNeed: -1, freezeDur: 0.4 } }), T('Absolute Zero', '+150% damage, longer freeze', 200, { dmg: 1.5, ex: { freezeDur: 0.6 } })] },
        { name: 'Blizzard', tiers: [T('Long Winter', '+0.4 range', 50, { range: 0.4 }), T('Hail Burst', 'Shards chill an area', 110, { ex: { splash: 0.9 } }), T('Whiteout', '+50% attack speed, wider area', 190, { rate: 0.5, ex: { splash: 0.4 } })] }
      ]
    },
    venom: {
      name: 'Venom', cost: 70, color: '#8ee04a', kind: 'venom', tags: ['poison', 'status'],
      dmg: 4, cd: 0.85, range: 2.7, crit: 0.05, ex: { poison: 2, poisonDps: 1.5, poisonDur: 6, poisonMax: 60, cloud: 0 },
      desc: 'Stacking poison that ignores armour and curbs regeneration.',
      good: 'Tanks, regenerators, long paths', bad: 'Slow to start killing', target: 'healthy',
      paths: [
        { name: 'Toxin', tiers: [T('Fang Extract', '+1 stack per hit', 60, { ex: { poison: 1 } }), T('Black Ichor', 'Poison damage +60%', 110, { ex: { poisonDps: 1 } }), T('Plague Doctor', '+2 stacks, higher stack cap', 210, { ex: { poison: 2, poisonMax: 60 } })] },
        { name: 'Miasma', tiers: [T('Atomiser', '+25% attack speed', 50, { rate: 0.25 }), T('Gas Cloud', 'Poisons a small area', 120, { ex: { cloud: 0.8 } }), T('Choking Fog', 'Wider cloud, +0.5 range', 180, { range: 0.5, ex: { cloud: 0.5 } })] }
      ]
    },
    tesla: {
      name: 'Tesla', cost: 90, color: '#b58cff', kind: 'chain', tags: ['lightning', 'crit'],
      dmg: 19, cd: 1.0, range: 2.6, crit: 0.15, ex: { chains: 3, falloff: 0.8, critChains: 2 },
      desc: 'A continuous beam of lightning that links foes and drains them. Criticals link further. With nobody left to link, the spare arcs surge into the toughest foe.',
      good: 'Shields, groups', bad: 'Heavy armour', target: 'first',
      paths: [
        { name: 'Arc', tiers: [T('Copper Coil', '+1 chain', 60, { ex: { chains: 1 } }), T('Forked Arc', '+2 chains, less falloff', 120, { ex: { chains: 2, falloff: 0.1 } }), T('Storm Lattice', '+80% damage, +2 chains', 220, { dmg: 0.8, ex: { chains: 2 } })] },
        { name: 'Surge', tiers: [T('Capacitor', '+10% critical chance', 60, { crit: 0.1 }), T('Overvolt', '+35% attack speed', 110, { rate: 0.35 }), T('Ion Cannon', '+20% crit, criticals hit harder', 210, { crit: 0.2, critMul: 1 })] }
      ]
    },
    mortar: {
      name: 'Mortar', cost: 100, color: '#e8605a', kind: 'mortar', tags: ['explosive', 'physical'],
      dmg: 50, cd: 2.8, range: 4.6, minRange: 1.0, crit: 0.05, ex: { radius: 1.1, tubes: 1 },
      desc: 'Upright tubes lob shells in a high arc that blast an area. The greater upgrades add a second and a third tube, and each finds a target of its own. Cannot hit point-blank.',
      good: 'Clumps of enemies, long range', bad: 'Runners, adjacent path', target: 'first',
      paths: [
        { name: 'Payload', tiers: [T('Black Powder', '+45% damage', 80, { dmg: 0.45 }), T('High Explosive', '+1 tube, +60% damage', 140, { dmg: 0.6, ex: { tubes: 1 } }), T('Doom Shell', '+1 tube, damage x1.8, bigger blast', 260, { mul: 1.8, ex: { radius: 0.35, tubes: 1 } })] },
        { name: 'Barrage', tiers: [T('Quick Loader', '+25% attack speed', 70, { rate: 0.25 }), T('Wide Charge', '+1 tube, bigger blast', 110, { ex: { radius: 0.4, tubes: 1 } }), T('Artillery Line', '+1 tube, +55% attack speed', 220, { rate: 0.55, ex: { tubes: 1 } })] }
      ]
    },
    chronos: {
      name: 'Chronos', cost: 90, color: '#6ef2d0', kind: 'pulse', tags: ['time', 'support'],
      dmg: 0, cd: 3, range: 2.2, crit: 0, ex: { haste: 0.18, rewind: 0.35 },
      desc: 'Hastens every tower in its range and rewinds their cooldowns.',
      good: 'Multiplying slow, strong neighbours', bad: 'Deals no damage', target: 'first',
      paths: [
        { name: 'Haste', tiers: [T('Fine Gears', 'Aura speed +10%', 60, { ex: { haste: 0.1 } }), T('Time Dilation', 'Aura speed +14%', 130, { ex: { haste: 0.14 } }), T('Eternity Wheel', 'Aura speed +25%', 250, { ex: { haste: 0.25 } })] },
        { name: 'Rewind', tiers: [T('Loose Spring', 'Pulses 25% more often', 60, { rate: 0.25 }), T('Backstep', 'Rewinds much more', 120, { ex: { rewind: 0.35 } }), T('Stopped Clock', 'Pulses slow all nearby enemies', 200, { rate: 0.3, range: 1, ex: { stasis: 1 } })] }
      ]
    },
    midas: {
      name: 'Midas', cost: 80, color: '#ffd24a', kind: 'midas', tags: ['gold', 'economy'],
      dmg: 8, cd: 1.0, range: 2.7, crit: 0.05, ex: { bounty: 2 },
      desc: 'Marks enemies. Marked enemies drop extra gold.',
      good: 'Building wealth', bad: 'Weak fighter', target: 'unmarked',
      paths: [
        { name: 'Greed', tiers: [T('Gilded Seal', '+1 gold per marked kill', 70, { ex: { bounty: 1 } }), T('Tax Collector', '+25% attack speed, +0.3 range', 100, { rate: 0.25, range: 0.3 }), T('Golden Age', '+3 gold per marked kill', 230, { ex: { bounty: 3 } })] },
        { name: 'Weight', tiers: [T('Heavy Coins', '+80% damage', 60, { dmg: 0.8 }), T('Minted Edge', 'Coins hit 2.2x harder', 120, { mul: 2.2 }), T('Bullion Rain', '+50% attack speed, damage x1.6', 200, { rate: 0.5, mul: 1.6 })] }
      ]
    },
    parasite: {
      name: 'Parasite', cost: 85, color: '#e0489c', kind: 'drain', tags: ['blood', 'infect', 'status'],
      dmg: 11, cd: 0.45, range: 2.6, crit: 0.05, ex: { pct: 0.011, growth: 0.025 },
      desc: 'Drains a share of current health. Grows forever as infected die.',
      good: 'Giants, long runs', bad: 'Weak early, small targets', target: 'strong',
      paths: [
        { name: 'Hunger', tiers: [T('Barbed Maw', 'Drains more current health', 60, { ex: { pct: 0.003 } }), T('Gorge', '+60% damage', 120, { dmg: 0.6 }), T('Devourer', 'Drain x2, damage x1.5', 230, { mul: 1.5, ex: { pct: 0.008 } })] },
        { name: 'Brood', tiers: [T('Fertile Host', 'Grows twice as fast', 70, { ex: { growth: 0.015 } }), T('Long Tendrils', '+0.5 range', 90, { range: 0.5 }), T('Hive Mind', '+60% speed, faster growth', 200, { rate: 0.6, ex: { growth: 0.02 } })] }
      ]
    },
    reactor: {
      name: 'Reactor', cost: 95, color: '#4ac8ff', kind: 'reactor', tags: ['energy', 'support'],
      dmg: 12, cd: 1, range: 2.0, crit: 0, ex: { capacity: 8, boostRate: 0.5, boostDmg: 0.2, boostDur: 3 },
      desc: 'Gathers energy from the attacks of every tower in its range, then overcharges them.',
      good: 'Dense clusters of fast towers', bad: 'Useless alone', target: 'first',
      paths: [
        { name: 'Core', tiers: [T('Heat Sink', 'Needs 2 less energy', 60, { ex: { capacity: -2 } }), T('Fusion Core', 'Overcharge +30% speed', 130, { ex: { boostRate: 0.3 } }), T('Singularity Core', 'Overcharge damage +60%', 260, { ex: { boostDmg: 0.6 } })] },
        { name: 'Field', tiers: [T('Wide Field', 'Overcharge lasts 1s longer', 60, { ex: { boostDur: 1 } }), T('Feedback', 'Discharge arcs deal 4x damage', 110, { mul: 4 }), T('Perpetuum', 'Needs 3 less energy, lasts longer', 220, { ex: { capacity: -3, boostDur: 1 } })] }
      ]
    },

    barracks: {
      name: 'Barracks', cost: 75, color: '#c9ced8', kind: 'guard', tags: ['physical', 'control'],
      dmg: 16, cd: 0.9, range: 1.6, crit: 0.05, ex: { guards: 2, holdDur: 0.8, armorPen: 0 },
      desc: 'Soldiers hold the road and fight. Tap them to post them elsewhere. Fallen ones return after 6s. Even a boss stops to fight them, but beats them down fast.',
      good: 'Stalling in your other towers\' range', bad: 'Short reach, bosses', target: 'first',
      paths: [
        { name: 'Steel', tiers: [T('Sharp Blades', '+50% damage', 60, { dmg: 0.5 }), T('War Hammers', 'Ignores 8 armour, +40% damage', 110, { dmg: 0.4, ex: { armorPen: 8 } }), T('Champions', 'Damage x2', 220, { mul: 2 })] },
        { name: 'Muster', tiers: [T('Recruits', 'One more soldier', 60, { ex: { guards: 1 } }), T('Shield Wall', 'Tougher soldiers, +0.3 range', 110, { range: 0.3, ex: { holdDur: 0.35 } }), T('Legion', 'Two more soldiers', 210, { ex: { guards: 2 } })] }
      ]
    },
    mirror: {
      name: 'Sun Mirror', cost: 90, color: '#ffe27a', kind: 'ray', tags: ['light', 'fire'],
      dmg: 8, cd: 0.5, range: 3.0, crit: 0.05, ex: { focus: 0.15, focusMax: 12, rays: 1 },
      desc: 'A sunbeam that burns hotter the longer it stays on one enemy.',
      good: 'Giants and bosses', bad: 'Armour and crowds', target: 'strong',
      paths: [
        { name: 'Lens', tiers: [T('Ground Glass', '+40% damage', 70, { dmg: 0.4 }), T('Burning Lens', 'Focus builds higher', 120, { ex: { focusMax: 8 } }), T('Solar Lance', 'Damage x1.8', 240, { mul: 1.8 })] },
        { name: 'Array', tiers: [T('Tall Frame', '+0.5 range', 50, { range: 0.5 }), T('Split Pane', 'A second beam', 140, { ex: { rays: 1 } }), T('Sun Choir', 'A third beam, faster', 230, { rate: 0.3, ex: { rays: 1 } })] }
      ]
    },
    gale: {
      name: 'Gale Spire', cost: 80, color: '#8fe8d8', kind: 'gust', tags: ['wind', 'control'],
      dmg: 7, cd: 1.7, range: 2.0, crit: 0.05, ex: { gust: 0.4 },
      desc: 'A headwind that never lets up: everything in its reach, flyers too, walks 40% slower.',
      good: 'Runners and leaks', bad: 'Low damage, bosses barely move', target: 'first',
      paths: [
        { name: 'Tempest', tiers: [T('Sharp Winds', '+80% damage', 60, { dmg: 0.8 }), T('Cutting Air', 'Damage x1.8', 120, { mul: 1.8 }), T('Hurricane', 'Damage x2', 230, { mul: 2 })] },
        { name: 'Squall', tiers: [T('Wide Vanes', '+0.4 range', 50, { range: 0.4 }), T('Strong Gusts', 'Slows by 15% more', 110, { ex: { gust: 0.15 } }), T('Endless Storm', '+50% gust speed', 200, { rate: 0.5 })] }
      ]
    },
    bone: {
      name: 'Bone Shrine', cost: 85, color: '#d8d2b8', kind: 'bone', tags: ['death', 'explosive'],
      dmg: 14, cd: 1.0, range: 2.5, crit: 0.05, ex: { souls: 6, skull: 4.5, radius: 0.9 },
      desc: 'Collects souls from nearby deaths, and by striking bosses, then raises spirits that march back and explode.',
      good: 'Big crowds', bad: 'Lone bosses', target: 'first',
      paths: [
        { name: 'Legion', tiers: [T('Grave Dust', 'Needs 1 fewer soul', 60, { ex: { souls: -1 } }), T('Mass Grave', 'Needs 2 fewer souls', 120, { ex: { souls: -2 } }), T('Bone Tide', '+60% speed and damage', 220, { rate: 0.6, dmg: 0.6 })] },
        { name: 'Ruin', tiers: [T('Cursed Bones', 'Spirits hit 40% harder', 70, { ex: { skull: 2 } }), T('Bone Bombs', 'Bigger blasts', 110, { ex: { radius: 0.35 } }), T('Dread Host', 'Damage x1.8', 240, { mul: 1.8 })] }
      ]
    },

    /* ---------- Fusions ---------- */
    plaguefire: {
      name: 'Plaguefire', cost: 0, color: '#c8f03a', kind: 'plaguefire', fused: true, tags: ['fire', 'poison', 'status', 'explosive'],
      dmg: 12, cd: 0.55, range: 2.8, crit: 0.08, ex: { burn: 2, burnDps: 4, burnMax: 40, poison: 3, poisonDps: 2, poisonDur: 6, poisonMax: 120, spread: 0.35, fuel: 50, erupt: 0.5 },
      desc: 'Poison fuels its flames: burn damage multiplies with poison stacks. Victims erupt, spreading both.', good: 'Crowds of anything', bad: 'First strike on lone targets', target: 'healthy', paths: []
    },
    thunderstorm: {
      name: 'Thunderstorm', cost: 0, color: '#9fb4ff', kind: 'storm', fused: true, tags: ['lightning', 'frost', 'crit', 'status'],
      dmg: 20, cd: 0.9, range: 3.4, crit: 0.2, ex: { strikes: 4, slow: 0.35, freezeNeed: 3, freezeDur: 1.2 },
      desc: 'A storm strikes many foes at once, chilling them. Frozen targets are struck critically and burst into forked lightning. Spare bolts strike again.', good: 'Shields, swarms, runners', bad: 'Single armoured bosses', target: 'first', paths: []
    },
    goldcannon: {
      name: 'Golden Cannon', cost: 0, color: '#ffc02e', kind: 'mortar', fused: true, tags: ['explosive', 'gold', 'economy', 'physical'],
      dmg: 90, cd: 2.6, range: 5, minRange: 0.8, crit: 0.1, ex: { radius: 1.4, tubes: 3, ammo: 3, wealth: 0.0015, loot: 1 },
      desc: 'Three golden tubes lob coin shot at three targets (3 gold a volley). Damage grows with your treasury and blast kills drop loot.', good: 'Rich economies', bad: 'Empty pockets', target: 'first', paths: []
    },
    frostmortar: {
      name: 'Frost Mortar', cost: 0, color: '#8fdcff', kind: 'mortar', fused: true, tags: ['explosive', 'frost', 'status'],
      dmg: 64, cd: 2.7, range: 4.8, minRange: 0.8, crit: 0.05, ex: { radius: 1.35, tubes: 3, slow: 0.4, freezeNeed: 3, freezeDur: 1.3, field: 3, fieldDmg: 0.08, ground: 'frost' },
      desc: 'Three tubes lob ice bombs at three targets. Each blast wounds and chills everyone in it, and leaves the ground frozen for 3 seconds: whoever walks there is slowed and hurt. The third blast freezes.', good: 'Crowds on the ground, bends and crossings', bad: 'Flyers, point-blank range', target: 'first', paths: []
    },
    volcano: {
      name: 'Volcano', cost: 0, color: '#ff7a2f', kind: 'mortar', fused: true, tags: ['explosive', 'fire', 'status'],
      dmg: 72, cd: 2.8, range: 4.8, minRange: 0.8, crit: 0.05, ex: { radius: 1.25, tubes: 3, field: 4, fieldDmg: 0, ground: 'fire', burn: 3, burnDps: 6, burnMax: 40 },
      desc: 'Three tubes hurl lava bombs at three targets. Each blast sets everyone in it alight and leaves a pool of lava for 4 seconds: whoever walks through it keeps burning.', good: 'Long files of enemies, slow foes', bad: 'Flyers, point-blank range', target: 'first', paths: []
    },
    plaguemortar: {
      name: 'Plague Mortar', cost: 0, color: '#9be03a', kind: 'mortar', fused: true, tags: ['explosive', 'poison', 'status'],
      dmg: 48, cd: 2.6, range: 4.9, minRange: 0.8, crit: 0.05, ex: { radius: 1.45, tubes: 3, field: 5, fieldDmg: 0, ground: 'venom', poison: 3, poisonDps: 3.4, poisonDur: 6, poisonMax: 80 },
      desc: 'Three tubes throw flasks that burst into poison and leave a pool for 5 seconds. Every step in it adds more poison, which ignores armour.', good: 'Armour, healers, long roads', bad: 'Flyers, needs time to work', target: 'healthy', paths: []
    },
    blizzard: {
      name: 'Blizzard', cost: 0, color: '#bfeaff', kind: 'gust', fused: true, tags: ['wind', 'frost', 'control', 'status'],
      dmg: 24, cd: 1.3, range: 2.7, crit: 0.1, ex: { gust: 0.3, slow: 0.45, freezeNeed: 4, freezeDur: 1.1 },
      desc: 'A snowstorm wheels round the tower. It slows everyone in it deeply and freezes whoever stays too long. Flyers too.', good: 'Crowds, runners, flyers', bad: 'Low damage of its own', target: 'first', paths: []
    },
    sunlens: {
      name: 'Sunfire Lens', cost: 0, color: '#ffa632', kind: 'ray', fused: true, tags: ['light', 'fire', 'status'],
      dmg: 17, cd: 0.45, range: 3.3, crit: 0.1, ex: { focus: 0.13, focusMax: 18, rays: 3, burn: 1, burnDps: 5, burnMax: 40 },
      desc: 'Three beams of gathered sunlight that burn hotter the longer they hold, and set their targets alight.', good: 'Bosses and tough packs', bad: 'Large swarms', target: 'strong', paths: []
    },
    eternity: {
      name: 'Eternity Clock', cost: 0, color: '#b98cff', kind: 'pulse', fused: true, tags: ['time', 'energy', 'support', 'control'],
      dmg: 34, cd: 3, range: 2.8, crit: 0.05, ex: { haste: 0.35, rewind: 0.55, halt: 0.9 },
      desc: 'Hastens every tower in its range by 35% and rewinds their cooldowns. With each stroke time stops for the enemies around it: they stand still for almost a second, bosses for a moment.', good: 'The heart of a tower group beside the road', bad: 'Alone it does little', target: 'first', paths: []
    },
    overload: {
      name: 'Overload Engine', cost: 0, color: '#d06bff', kind: 'overload', fused: true, tags: ['lightning', 'energy', 'crit', 'support'],
      dmg: 28, cd: 0.6, range: 2.8, crit: 0.2, ex: { chains: 5, falloff: 0.9, critChains: 2, capacity: 20, boostRate: 0.6, boostDmg: 0.3, boostDur: 3, growth: 0.04 },
      desc: 'Charges from its own hits and neighbours. At full charge it lashes every enemy on the field and permanently grows.', good: 'Dense tower grids', bad: 'Isolated placement', target: 'first', paths: []
    },
    frozeninfection: {
      name: 'Frozen Infection', cost: 0, color: '#8fb8ff', kind: 'spores', fused: true, tags: ['blood', 'infect', 'frost', 'status'],
      dmg: 14, cd: 0.5, range: 2.8, crit: 0.08, ex: { pct: 0.01, growth: 0.03, slow: 0.4, freezeNeed: 5, freezeDur: 1.1 },
      desc: 'Infects with ice parasites. Infected deaths burst into spores that infect and chill others, a living epidemic.', good: 'Dense waves, giants', bad: 'Thin, fast trickles', target: 'uninfected', paths: []
    },
    royalguard: {
      name: 'Royal Guard', cost: 0, color: '#ffd86b', kind: 'guard', fused: true, tags: ['physical', 'control', 'gold', 'economy'],
      dmg: 40, cd: 0.8, range: 2.0, crit: 0.1, ex: { guards: 5, holdDur: 1.1, armorPen: 10, bounty: 3 },
      desc: 'Gilded knights hold the road, and everything they touch drops extra gold.', good: 'Stalling while you grow rich', bad: 'Bosses', target: 'first', paths: []
    },
    prism: {
      name: 'Prism', cost: 0, color: '#bff4ff', kind: 'ray', fused: true, tags: ['light', 'frost', 'status'],
      dmg: 15, cd: 0.45, range: 3.3, crit: 0.1, ex: { focus: 0.1, focusMax: 16, rays: 4, slow: 0.3, freezeNeed: 6, freezeDur: 1 },
      desc: 'Splits sunlight into four freezing beams, each burning hotter the longer it holds.', good: 'Tough packs', bad: 'Heavy armour', target: 'strong', paths: []
    },
    cyclone: {
      name: 'Fire Cyclone', cost: 0, color: '#ffa04a', kind: 'gust', fused: true, tags: ['wind', 'fire', 'control', 'status'],
      dmg: 30, cd: 1.3, range: 2.6, crit: 0.1, ex: { gust: 0.5, burn: 4, burnDps: 6, burnMax: 40 },
      desc: 'A burning whirlwind: everyone in it walks at half their pace and is set alight.', good: 'Crowds and runners', bad: 'Bosses', target: 'first', paths: []
    },
    plaguecrypt: {
      name: 'Plague Crypt', cost: 0, color: '#a8d86a', kind: 'bone', fused: true, tags: ['death', 'poison', 'explosive', 'status'],
      dmg: 32, cd: 0.7, range: 2.9, crit: 0.1, ex: { souls: 5, skull: 5, radius: 1.2, poison: 3, poisonDps: 1.2, poisonDur: 6, poisonMax: 100 },
      desc: 'Raises rotting dead whose blasts poison everything around them.', good: 'Endless hordes', bad: 'Lone bosses', target: 'first', paths: []
    },
    dragonbow: {
      name: 'Fire Bow', cost: 0, color: '#ff8a3a', kind: 'bolt', fused: true, tags: ['physical', 'fire', 'status'],
      dmg: 46, cd: 0.8, range: 3.6, crit: 0.1, ex: { ramp: 0.12, rampMax: 12, split: 2, armorPen: 12, burn: 3, burnDps: 5, burnMax: 40 },
      desc: 'Fire arrows cut through armour and set three enemies alight with every shot. Repeat hits deal more.', good: 'Bosses and armour', bad: 'Large swarms', target: 'strong', paths: []
    },
    winterbow: {
      name: 'Frost Bow', cost: 0, color: '#a8e2ff', kind: 'bolt', fused: true, tags: ['physical', 'frost', 'status'],
      dmg: 52, cd: 0.85, range: 3.7, crit: 0.1, ex: { ramp: 0.1, rampMax: 10, split: 2, armorPen: 4, slow: 0.35, freezeNeed: 3, freezeDur: 1.3, brittle: 1 },
      desc: 'Ice arrows slow and freeze three enemies at a time. Frozen enemies take double damage from them.', good: 'Tough enemies on a long road', bad: 'Large swarms', target: 'strong', paths: []
    },
    stormlance: {
      name: 'Storm Bow', cost: 0, color: '#b9a4ff', kind: 'bolt', fused: true, tags: ['physical', 'lightning', 'crit'],
      dmg: 42, cd: 0.8, range: 3.6, crit: 0.2, ex: { ramp: 0.1, rampMax: 10, split: 2, armorPen: 6, leap: 4, leapDmg: 0.4 },
      desc: 'Electric arrows at three enemies. The main one also leaps on to four more near its target, for half its damage.', good: 'A strong enemy with company', bad: 'Lone targets', target: 'strong', paths: []
    },
    serpentbow: {
      name: 'Venom Bow', cost: 0, color: '#9ee04a', kind: 'bolt', fused: true, tags: ['physical', 'poison', 'status'],
      dmg: 40, cd: 0.8, range: 3.6, crit: 0.1, ex: { ramp: 0.1, rampMax: 10, split: 2, armorPen: 4, poison: 3, poisonDps: 1.6, poisonDur: 6, poisonMax: 100, spill: 9 },
      desc: 'Poison arrows at three enemies. The venom stacks, and from a badly poisoned enemy it spills on to those close by.', good: 'Healthy, slow enemies', bad: 'Quick kills', target: 'strong', paths: []
    }
  };

  OMW.BASE_TOWERS = ['ballista', 'inferno', 'frost', 'venom', 'tesla', 'mortar', 'chronos', 'midas', 'parasite', 'reactor', 'barracks', 'mirror', 'gale', 'bone'];

  OMW.FUSIONS = [
    { result: 'plaguefire', a: 'inferno', b: 'venom' },
    { result: 'thunderstorm', a: 'frost', b: 'tesla' },
    { result: 'goldcannon', a: 'mortar', b: 'midas' },
    { result: 'frostmortar', a: 'mortar', b: 'frost' },
    { result: 'volcano', a: 'mortar', b: 'inferno' },
    { result: 'plaguemortar', a: 'mortar', b: 'venom' },
    { result: 'blizzard', a: 'gale', b: 'frost' },
    { result: 'sunlens', a: 'mirror', b: 'inferno' },
    { result: 'eternity', a: 'chronos', b: 'reactor' },
    { result: 'overload', a: 'reactor', b: 'tesla' },
    { result: 'frozeninfection', a: 'parasite', b: 'frost' },
    { result: 'royalguard', a: 'barracks', b: 'midas' },
    { result: 'prism', a: 'mirror', b: 'frost' },
    { result: 'cyclone', a: 'gale', b: 'inferno' },
    { result: 'plaguecrypt', a: 'bone', b: 'venom' },
    { result: 'dragonbow', a: 'ballista', b: 'inferno' },
    { result: 'winterbow', a: 'ballista', b: 'frost' },
    { result: 'stormlance', a: 'ballista', b: 'tesla' },
    { result: 'serpentbow', a: 'ballista', b: 'venom' }
  ];
  OMW.SPLIT = 0.45;          /* what each further arrow of a split shot deals */
  OMW.SHELL = 0.35;          /* what each further shell of a mortar's volley deals, and */
  OMW.SHELL_SIZE = 0.8;      /* how wide it blasts, next to the first */
  OMW.FUSION_COST = 120;
  OMW.FUSION_TIERS = 4;      /* upgrade tiers each ingredient needs: all a tower can have, one path to the third and the other to the first (the player's rule). Empower is not asked for */
})();
