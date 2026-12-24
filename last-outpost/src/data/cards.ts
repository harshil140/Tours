import type { Card, Category, Modifier, Rarity, Tag, TowerKind, TroopKind } from '../core/types';

type Extra = Partial<Pick<Card, 'maxStacks' | 'tags' | 'needs' | 'grants' | 'mods' | 'scaling' | 'triggers' | 'flags'>>;
const DEFAULT_STACKS: Record<Rarity, number> = { common: 5, uncommon: 4, rare: 2, epic: 2, legendary: 1 };

function card(id: string, name: string, rarity: Rarity, category: Category, icon: string, text: string, x: Extra): Card {
  return { id, name, rarity, category, icon, text, maxStacks: DEFAULT_STACKS[rarity], tags: [], ...x };
}
const recruit = (unit: TroopKind, count: number) => ({ type: 'troops' as const, unit, count });
const mul = (tag: Tag, stat: Modifier['stat'], v: number): Modifier => ({ tag, stat, mul: v });
const add = (tag: Tag, stat: Modifier['stat'], v: number): Modifier => ({ tag, stat, add: v });
const towerCard = (tower: TowerKind, rarity: Rarity, name: string, text: string) =>
  card(`tower_${tower}`, name, rarity, 'New Tower', `tower_${tower}`, text,
    { maxStacks: 99, tags: ['tower', tower], grants: [{ type: 'tower', tower }] });

export const CARDS: Card[] = [
  // ---------------- Troops ----------------
  card('reinforcements', 'Reinforcements', 'common', 'Troops', 'infantry', 'Recruit 3 infantry.',
    { maxStacks: 8, tags: ['infantry', 'horde'], grants: [recruit('infantry', 3)] }),
  card('bowmen', 'Volunteer Bowmen', 'common', 'Troops', 'archer', 'Recruit 2 archers.',
    { maxStacks: 8, tags: ['archer', 'horde'], grants: [recruit('archer', 2)] }),
  card('shield_oath', 'Shield Oath', 'uncommon', 'Troops', 'guardian', 'Recruit 1 guardian.',
    { maxStacks: 6, tags: ['guardian', 'elite'], grants: [recruit('guardian', 1)] }),
  card('apprentices', 'Wandering Apprentice', 'uncommon', 'Troops', 'mage', 'Recruit 1 mage.',
    { maxStacks: 6, tags: ['mage', 'fire'], grants: [recruit('mage', 1)] }),
  card('warband', 'Warband', 'rare', 'Troops', 'banner', 'Recruit 4 infantry and 2 archers.',
    { maxStacks: 4, tags: ['infantry', 'archer', 'horde'], grants: [recruit('infantry', 4), recruit('archer', 2)] }),
  card('muster', 'Muster Horn', 'rare', 'Troops', 'horn', 'Recruit 2 infantry. The outpost redeploys fallen troops 40% sooner.',
    { tags: ['infantry', 'horde', 'revive'], grants: [recruit('infantry', 2)], flags: { redeploy: 0.4 } }),
  card('royal_guard', 'Royal Guard', 'epic', 'Troops', 'crown', 'Recruit 2 guardians. Guardians gain +20% health.',
    { tags: ['guardian', 'elite'], grants: [recruit('guardian', 2)], mods: [mul('guardian', 'maxHp', 0.2)] }),
  card('arcane_circle', 'Arcane Circle', 'epic', 'Troops', 'rune', 'Recruit 3 mages.',
    { tags: ['mage', 'fire'], grants: [recruit('mage', 3)] }),

  // ---------------- Training ----------------
  card('sharpened', 'Sharpened Blades', 'common', 'Training', 'sword', 'Melee troops deal +25% damage.',
    { tags: ['melee'], mods: [mul('melee', 'damage', 0.25)] }),
  card('quick_hands', 'Quick Hands', 'common', 'Training', 'bow', 'Archers attack 22% faster.',
    { tags: ['archer'], needs: ['archer'], mods: [mul('archer', 'attackSpeed', 0.22)] }),
  card('heavy_armour', 'Heavy Armour', 'common', 'Training', 'armor', 'Troops gain +20% health and +2 armour.',
    { tags: ['troop'], mods: [mul('troop', 'maxHp', 0.2), add('troop', 'armor', 2)] }),
  card('drills', 'Morning Drills', 'common', 'Training', 'boot', 'Troops move 15% faster and attack 10% faster.',
    { tags: ['troop'], mods: [mul('troop', 'speed', 0.15), mul('troop', 'attackSpeed', 0.1)] }),
  card('keen_eye', 'Keen Eye', 'uncommon', 'Training', 'eye', 'Troops gain +10% critical chance.',
    { tags: ['crit'], mods: [add('troop', 'crit', 0.1)] }),
  card('bodkin', 'Bodkin Arrows', 'uncommon', 'Training', 'arrow', 'Archers deal +30% damage.',
    { tags: ['archer'], needs: ['archer'], mods: [mul('archer', 'damage', 0.3)] }),
  card('bulwark', 'Bulwark Stance', 'uncommon', 'Training', 'shield', 'Guardians gain +40% health and draw enemies from farther.',
    { tags: ['guardian', 'elite'], needs: ['guardian'], mods: [mul('guardian', 'maxHp', 0.4), add('guardian', 'taunt', 40)] }),
  card('kindled', 'Kindled Staves', 'uncommon', 'Training', 'staff', 'Mages deal +30% damage.',
    { tags: ['mage', 'fire'], needs: ['mage'], mods: [mul('mage', 'damage', 0.3)] }),
  card('elite_inf', 'Veteran Footmen', 'rare', 'Training', 'helmet', 'Infantry gain +45% damage and +40% health.',
    { tags: ['infantry', 'elite'], mods: [mul('infantry', 'damage', 0.45), mul('infantry', 'maxHp', 0.4)] }),
  card('elite_arch', 'Deadeye Company', 'rare', 'Training', 'target', 'Archers gain +25% damage, +15% crit and +15% range.',
    { tags: ['archer', 'crit', 'elite'], needs: ['archer'], mods: [mul('archer', 'damage', 0.25), add('archer', 'crit', 0.15), mul('archer', 'range', 0.15)] }),
  card('elite_guard', 'Oathsworn', 'rare', 'Training', 'shield', 'Guardians deal +80% damage and gain +5 armour.',
    { tags: ['guardian', 'elite'], needs: ['guardian'], mods: [mul('guardian', 'damage', 0.8), add('guardian', 'armor', 5)] }),
  card('elite_mage', 'Archmagi', 'rare', 'Training', 'rune', 'Mages cast 30% faster with 35% larger blasts.',
    { tags: ['mage', 'fire', 'elite'], needs: ['mage'], mods: [mul('mage', 'attackSpeed', 0.3), mul('mage', 'splash', 0.35)] }),
  card('cleave', 'Cleaving Strikes', 'rare', 'Training', 'axe', 'Melee attacks also strike 1 more nearby enemy.',
    { tags: ['melee', 'elite'], mods: [add('melee', 'cleave', 1)] }),
  card('vampiric', 'Vampiric Steel', 'rare', 'Training', 'drop', 'Melee troops heal for 14% of damage dealt.',
    { tags: ['melee', 'elite'], mods: [add('melee', 'lifesteal', 0.14)] }),
  card('few_proud', 'The Few', 'epic', 'Training', 'fist', 'Troops gain +60% damage and +60% health, minus 3% for each living troop (never below +0%).',
    { maxStacks: 1, tags: ['elite'], flags: { fewProud: 0.6 } }),

  // ---------------- New towers ----------------
  towerCard('arrow', 'common', 'Arrow Tower', 'Build or upgrade a fast single-target tower.'),
  towerCard('cannon', 'uncommon', 'Cannon Tower', 'Build or upgrade an explosive area tower.'),
  towerCard('frost', 'uncommon', 'Frost Tower', 'Build or upgrade a slowing tower.'),
  towerCard('lightning', 'rare', 'Lightning Tower', 'Build or upgrade a chain-lightning tower.'),

  // ---------------- Tower upgrades ----------------
  card('long_sight', 'Extended Range', 'common', 'Tower Upgrade', 'spyglass', 'Towers gain +18% range.',
    { maxStacks: 3, tags: ['tower'], mods: [mul('tower', 'range', 0.18)] }),
  card('fletcher', "Fletcher's Stores", 'common', 'Tower Upgrade', 'arrow', 'Arrow towers fire 28% faster.',
    { tags: ['arrow', 'tower'], needs: ['arrow'], mods: [mul('arrow', 'attackSpeed', 0.28)] }),
  card('heavy_shot', 'Heavy Shot', 'common', 'Tower Upgrade', 'bomb', 'Cannons deal +35% damage.',
    { tags: ['cannon', 'tower'], needs: ['cannon'], mods: [mul('cannon', 'damage', 0.35)] }),
  card('masonry', 'Master Masonry', 'uncommon', 'Tower Upgrade', 'hammer', 'All towers deal +20% damage.',
    { tags: ['tower'], mods: [mul('tower', 'damage', 0.2)] }),
  card('tower_crit', 'Sighting Lenses', 'uncommon', 'Tower Upgrade', 'eye', 'Towers gain +12% critical chance.',
    { tags: ['tower', 'crit'], mods: [add('tower', 'crit', 0.12)] }),
  card('volley', 'Twin Volley', 'rare', 'Tower Upgrade', 'volley', 'Arrow towers loose 1 extra arrow at another enemy.',
    { tags: ['arrow', 'tower'], needs: ['arrow'], mods: [add('arrow', 'multishot', 1)] }),
  card('big_powder', 'Black Powder', 'rare', 'Tower Upgrade', 'bomb', 'Cannon blasts are 40% wider and deal +20% damage.',
    { tags: ['cannon', 'tower'], needs: ['cannon'], mods: [mul('cannon', 'splash', 0.4), mul('cannon', 'damage', 0.2)] }),
  card('deep_winter', 'Deep Winter', 'rare', 'Tower Upgrade', 'snow', 'Frost towers have a 18% chance to freeze.',
    { tags: ['frost', 'tower'], needs: ['frost'], mods: [add('frost', 'freezeChance', 0.18)] }),
  card('tesla', 'Forked Coils', 'rare', 'Tower Upgrade', 'bolt', 'Lightning towers chain to 2 more enemies.',
    { tags: ['lightning', 'tower'], needs: ['lightning'], mods: [add('lightning', 'chain', 2)] }),
  card('engineers', 'Siege Engineers', 'epic', 'Tower Upgrade', 'gear', 'Towers attack 25% faster and deal +25% damage.',
    { tags: ['tower'], mods: [mul('tower', 'attackSpeed', 0.25), mul('tower', 'damage', 0.25)] }),

  // ---------------- Outpost ----------------
  card('walls', 'Fortified Walls', 'common', 'Outpost', 'wall', 'Outpost gains +300 maximum health and repairs 300.',
    { maxStacks: 4, tags: ['base'], flags: { baseHp: 300 } }),
  card('repairs', 'Field Repairs', 'common', 'Outpost', 'hammer', 'Restore 40% of outpost health.',
    { maxStacks: 99, tags: ['base'], grants: [{ type: 'healBase', frac: 0.4 }] }),
  card('ramparts', 'Stone Ramparts', 'uncommon', 'Outpost', 'wall', 'The outpost takes 20% less damage.',
    { maxStacks: 3, tags: ['base'], flags: { baseArmor: 0.2 } }),
  card('watchfires', 'Watch Archers', 'uncommon', 'Outpost', 'flame', 'The outpost shoots twice as fast and twice as hard.',
    { maxStacks: 3, tags: ['base'], mods: [mul('base', 'damage', 1), mul('base', 'attackSpeed', 1)] }),
  card('sanctuary', 'Sanctuary', 'rare', 'Outpost', 'heart', 'Repair 15% of the outpost after each wave. Troops near it regenerate.',
    { tags: ['base', 'elite'], flags: { sanctuary: 0.15 } }),
  card('thorns', 'Burning Palisade', 'rare', 'Outpost', 'thorn', 'Enemies that strike the outpost are burned and wounded.',
    { tags: ['base', 'fire'], flags: { thorns: 14 } }),
  card('ballista', 'Great Ballista', 'epic', 'Outpost', 'target', 'Outpost shots explode, reach farther and hit 3x harder.',
    { maxStacks: 1, tags: ['base'], mods: [mul('base', 'damage', 2), mul('base', 'range', 0.4), add('base', 'splash', 60)] }),

  // ---------------- Elemental ----------------
  card('flame_arrows', 'Flame Arrows', 'uncommon', 'Elemental', 'flame', 'Archers and arrow towers have a 30% chance to ignite.',
    { maxStacks: 3, tags: ['fire', 'archer', 'arrow'], mods: [add('archer', 'burnChance', 0.3), add('arrow', 'burnChance', 0.3)] }),
  card('frost_edge', 'Rime-edged Blades', 'uncommon', 'Elemental', 'snow', 'Melee hits chill, with a 7% chance to freeze.',
    { maxStacks: 3, tags: ['frost', 'melee'], mods: [add('melee', 'slowChance', 0.5), add('melee', 'freezeChance', 0.07)] }),
  card('rime_bolts', 'Glacial Sorcery', 'rare', 'Elemental', 'snow', 'Mages chill everything they hit, with a 15% chance to freeze.',
    { tags: ['frost', 'mage'], needs: ['mage'], mods: [add('mage', 'slowChance', 1), add('mage', 'freezeChance', 0.15)] }),
  card('pitch', 'Burning Pitch', 'rare', 'Elemental', 'flame', 'Cannon blasts set enemies alight.',
    { maxStacks: 1, tags: ['fire', 'cannon'], needs: ['cannon'], mods: [add('cannon', 'burnChance', 1)] }),
  card('static', 'Static Charge', 'rare', 'Elemental', 'bolt', 'Troop hits have a 9% chance to call a lightning bolt.',
    { tags: ['lightning', 'troop'], mods: [add('troop', 'boltChance', 0.09)] }),
  card('storm_arrows', 'Storm Arrows', 'rare', 'Elemental', 'volley', 'Every 4th archer or arrow-tower attack arcs to 3 more enemies.',
    { tags: ['lightning', 'archer', 'arrow'], triggers: [
      { on: 'hit', who: 'archer', every: 4, effect: { type: 'chain', jumps: 3, frac: 0.9, damage: 'lightning' } },
      { on: 'hit', who: 'arrow', every: 4, effect: { type: 'chain', jumps: 3, frac: 0.9, damage: 'lightning' } }] }),
  card('wildfire', 'Wildfire', 'epic', 'Elemental', 'flame', 'Burning enemies explode into flame when they die, igniting others.',
    { tags: ['fire'], triggers: [{ on: 'enemyDeath', cond: 'burning', effect: { type: 'explode', radius: 70, flat: 16, damage: 'fire', burn: 10 } }] }),
  card('permafrost', 'Permafrost', 'epic', 'Elemental', 'snow', 'Freezes last 60% longer. Every attack gains a 6% chance to freeze.',
    { maxStacks: 1, tags: ['frost'], mods: [add('all', 'freezeChance', 0.06)], flags: { freezeDur: 0.6 } }),

  // ---------------- Abilities ----------------
  card('medic', 'Battle Medic', 'uncommon', 'Ability', 'heart', 'Troop kills have a 20% chance to heal nearby allies.',
    { maxStacks: 3, tags: ['troop', 'elite'], triggers: [{ on: 'kill', who: 'troop', chance: 0.2, effect: { type: 'heal', radius: 100, amount: 30 } }] }),
  card('bloodlust', 'Bloodlust', 'rare', 'Ability', 'drop', 'Kills grant a troop +12% attack speed for 4s (stacks 5 times).',
    { tags: ['troop', 'elite'], triggers: [{ on: 'kill', who: 'troop', effect: { type: 'buff', who: 'self', stat: 'attackSpeed', mul: 0.12, duration: 4, maxStacks: 5 } }] }),
  card('war_banner', 'War Banner', 'rare', 'Ability', 'banner', 'Troops attack 5% faster for each ally nearby (up to 8).',
    { tags: ['horde', 'troop'], scaling: [{ tag: 'troop', stat: 'attackSpeed', per: 'nearbyTroop', mul: 0.05, max: 8 }] }),
  card('explosive_ammo', 'Explosive Ammunition', 'rare', 'Ability', 'bomb', 'Archer and arrow-tower hits have a 20% chance to explode.',
    { tags: ['archer', 'arrow', 'explosion'], triggers: [
      { on: 'hit', who: 'archer', chance: 0.2, effect: { type: 'explode', radius: 55, frac: 0.9, damage: 'explosive' } },
      { on: 'hit', who: 'arrow', chance: 0.2, effect: { type: 'explode', radius: 55, frac: 0.9, damage: 'explosive' } }] }),
  card('death_burst', 'Martyr’s Fire', 'epic', 'Ability', 'burst', 'Fallen troops and summons explode.',
    { tags: ['revive', 'explosion', 'horde'], triggers: [{ on: 'troopDeath', effect: { type: 'explode', radius: 85, flat: 55, damage: 'fire' } }] }),
  card('meteor', 'Starfall', 'epic', 'Ability', 'meteor', 'Every 7s a falling star strikes the thickest cluster of enemies.',
    { tags: ['explosion', 'fire'], triggers: [{ on: 'timer', period: 7, effect: { type: 'meteor', radius: 95, flat: 110 } }] }),

  // ---------------- Synergy ----------------
  card('shatter', 'Shattering Frost', 'rare', 'Synergy', 'shatter', 'Frozen enemies take +60% damage.',
    { tags: ['frost'], flags: { shatter: 0.6 } }),
  card('frozen_grave', 'Frozen Grave', 'epic', 'Synergy', 'shatter', 'Frozen enemies burst on death, freezing those around them.',
    { tags: ['frost', 'explosion'], triggers: [{ on: 'enemyDeath', cond: 'frozen', effect: { type: 'explode', radius: 75, flat: 24, hpFrac: 0.12, damage: 'frost', freeze: 1 } }] }),
  card('conductive', 'Conductive Edge', 'rare', 'Synergy', 'bolt', 'Critical hits have a 30% chance to call lightning.',
    { tags: ['lightning', 'crit'], triggers: [{ on: 'crit', chance: 0.3, effect: { type: 'bolt', flat: 16, frac: 0.4 } }] }),
  card('overload', 'Static Overload', 'epic', 'Synergy', 'gear', 'Lightning kills give all towers +10% attack speed for 5s (stacks 8 times).',
    { tags: ['lightning', 'tower'], triggers: [{ on: 'kill', cond: 'lightningKill', effect: { type: 'buff', who: 'towers', stat: 'attackSpeed', mul: 0.1, duration: 5, maxStacks: 8 } }] }),
  card('executioner', 'Executioner', 'epic', 'Synergy', 'axe', 'Critical hits deal +90% damage to enemies below half health. +8% crit.',
    { tags: ['crit'], mods: [add('all', 'crit', 0.08)], flags: { execute: 0.9 } }),
  card('shared_strength', 'Shared Strength', 'epic', 'Synergy', 'fist', 'Everything deals +2% damage for each living troop.',
    { maxStacks: 2, tags: ['horde'], scaling: [{ tag: 'all', stat: 'damage', per: 'activeTroop', mul: 0.02, max: 60 }] }),
  card('legion', 'Growing Legion', 'epic', 'Synergy', 'infantry', 'Every 8th enemy slain calls a spectral soldier for 20s.',
    { tags: ['horde', 'summon'], triggers: [{ on: 'enemyDeath', every: 8, effect: { type: 'summon', unit: 'infantry', lifetime: 20 } }] }),
  card('grave_call', 'Grave Calling', 'rare', 'Synergy', 'skull', 'Troop kills have a 10% chance to raise a spectral soldier for 14s.',
    { tags: ['summon', 'horde'], triggers: [{ on: 'kill', who: 'troop', chance: 0.1, effect: { type: 'summon', unit: 'infantry', lifetime: 14 } }] }),
  card('spectral', 'Spectral Host', 'uncommon', 'Synergy', 'ghost', 'Summoned soldiers deal +60% damage and gain +50% health.',
    { tags: ['summon'], needs: ['summon'], mods: [mul('summon', 'damage', 0.6), mul('summon', 'maxHp', 0.5)] }),
  card('chain_reaction', 'Chain Reaction', 'epic', 'Synergy', 'burst', 'Slain enemies have an 18% chance to explode for 40% of their health.',
    { tags: ['explosion'], triggers: [{ on: 'enemyDeath', chance: 0.18, effect: { type: 'explode', radius: 72, hpFrac: 0.4, damage: 'explosive' } }] }),
  card('second_wind', 'Second Wind', 'rare', 'Synergy', 'phoenix', 'Troops have a 12% chance to resurrect, healing allies around them.',
    { maxStacks: 2, tags: ['revive'], flags: { resurrect: 0.12 }, triggers: [{ on: 'resurrect', effect: { type: 'heal', radius: 110, amount: 45 } }] }),

  // ---------------- Legendary ----------------
  card('undying', 'Undying Legion', 'legendary', 'Legendary', 'phoenix', 'Fallen troops have a 40% chance to rise again where they stood.',
    { tags: ['revive', 'horde'], flags: { resurrect: 0.4 } }),
  card('phoenix', 'Phoenix Army', 'legendary', 'Legendary', 'phoenix', '+20% resurrection. The resurrected burst into flame and fight with +90% damage and speed.',
    { tags: ['revive', 'fire'], flags: { resurrect: 0.2, phoenix: 0.9 }, triggers: [{ on: 'resurrect', effect: { type: 'explode', radius: 90, flat: 50, damage: 'fire', burn: 14 } }] }),
  card('eternal_storm', 'Eternal Storm', 'legendary', 'Legendary', 'storm', 'Lightning hits have a 30% chance to strike again. A storm bolt falls every second.',
    { tags: ['lightning'], triggers: [
      { on: 'lightningHit', chance: 0.3, effect: { type: 'bolt', flat: 18, frac: 0.5 } },
      { on: 'timer', period: 1, effect: { type: 'bolt', flat: 45 } }] }),
  card('last_stand', 'Last Stand', 'legendary', 'Legendary', 'fist', 'Each fallen troop grants the living +14% damage and +7% attack speed.',
    { tags: ['horde', 'elite'], scaling: [
      { tag: 'troop', stat: 'damage', per: 'fallenTroop', mul: 0.14, max: 30 },
      { tag: 'troop', stat: 'attackSpeed', per: 'fallenTroop', mul: 0.07, max: 30 }] }),
  card('living_fortress', 'Living Fortress', 'legendary', 'Legendary', 'castle', 'Tower shots embolden nearby troops; troop kills hasten nearby towers. Towers +15% damage per tower.',
    { tags: ['tower', 'troop'], scaling: [{ tag: 'tower', stat: 'damage', per: 'tower', mul: 0.15 }], triggers: [
      { on: 'towerAttack', cooldown: 0.25, effect: { type: 'buff', who: 'troopsNear', stat: 'damage', mul: 0.12, duration: 4, maxStacks: 5, radius: 190 } },
      { on: 'kill', who: 'troop', effect: { type: 'buff', who: 'towersNear', stat: 'attackSpeed', mul: 0.12, duration: 5, maxStacks: 6, radius: 260 } }] }),
  card('chosen', 'The Chosen', 'legendary', 'Legendary', 'crown', 'One soldier becomes a towering champion who cleaves, heals by fighting and returns after death.',
    { tags: ['elite', 'melee'], grants: [{ type: 'champion' }] }),
  card('horde', 'Endless Horde', 'legendary', 'Legendary', 'banner', 'Recruit 8 infantry. Troops deal +2.5% damage per living troop and redeploy much sooner.',
    { tags: ['horde', 'infantry'], grants: [recruit('infantry', 8)], flags: { redeploy: 0.4 },
      scaling: [{ tag: 'troop', stat: 'damage', per: 'activeTroop', mul: 0.025, max: 60 }] }),
  card('absolute_zero', 'Absolute Zero', 'legendary', 'Legendary', 'shatter', 'All attacks can freeze (+14%). Frozen enemies take +50% damage and shatter on death.',
    { tags: ['frost'], mods: [add('all', 'freezeChance', 0.14)], flags: { shatter: 0.5 },
      triggers: [{ on: 'enemyDeath', cond: 'frozen', effect: { type: 'explode', radius: 65, hpFrac: 0.15, damage: 'frost', freeze: 0.8 } }] }),
  card('mirror', 'Mirrored Volley', 'legendary', 'Legendary', 'volley', 'Every ranged attack has a 35% chance to fire again instantly.',
    { tags: ['archer', 'tower', 'crit'], triggers: [{ on: 'attack', who: 'ranged', chance: 0.35, effect: { type: 'extraShot' } }] }),
];

export const CARD_BY_ID: Record<string, Card> = Object.fromEntries(CARDS.map((c) => [c.id, c]));
