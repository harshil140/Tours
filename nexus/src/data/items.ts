import type { Ability, Effect, ItemDef, Val } from '../engine/types';

/*
 * The item library. To add an item, add an entry here (and an icon in ui/icons.ts).
 * The engine only knows triggers, effects and targets, never item ids.
 */
const on = (o: Ability['on'], fx: Effect[], extra: Partial<Ability> = {}): Ability => ({ on: o, do: fx, ...extra });
const dmg = (v: Val, extra: Partial<Effect> = {}): Effect => ({ k: 'damage', v, ...extra });
const heal = (v: Val, extra: Partial<Effect> = {}): Effect => ({ k: 'heal', v, ...extra });
const shield = (v: Val, extra: Partial<Effect> = {}): Effect => ({ k: 'shield', v, ...extra });
const status = (st: Effect['st'], v: Val, extra: Partial<Effect> = {}): Effect => ({ k: 'status', st, v, ...extra });
const buff = (stat: Effect['stat'], v: Val, t: Effect['t'] = 'self'): Effect => ({ k: 'buff', stat, v, t });
const charge = (v: Val, t: Effect['t'] = 'out'): Effect => ({ k: 'charge', v, t });

export const ITEMS: ItemDef[] = [
  // ───────────── Weapons ─────────────
  { id: 'rapid_blade', name: 'Rapid Blade', icon: 'dagger', rarity: 'common', w: 1, h: 1, tags: ['weapon'], cd: 2, crit: 10,
    abilities: [on('use', [dmg([7, 11, 17])]), on('use', [{ k: 'repeat', t: 'self' }], { every: 4, min: 3 })],
    text: 'Deals {7|11|17} damage.', up3: 'Every 4th strike hits again.' },
  { id: 'berserker_axe', name: 'Berserker Axe', icon: 'axe', rarity: 'uncommon', w: 1, h: 2, tags: ['weapon'], cd: 3.2, crit: 5,
    abilities: [on('use', [dmg([15, 22, 32]), buff('inc', [6, 9, 12])]), on('use', [{ k: 'permanent', v: 1 }], { once: true, min: 3 })],
    text: 'Deals {15|22|32} damage. Gains +{6|9|12}% damage each attack.', up3: 'Permanently gains +1 damage per battle.' },
  { id: 'venom_dagger', name: 'Venom Dagger', icon: 'fang2', rarity: 'common', w: 1, h: 1, tags: ['weapon'], cd: 2.4, crit: 5,
    abilities: [on('use', [dmg([3, 4, 6]), status('poison', [2, 3, 5])]), on('use', [status('poison', 1, { per: { of: 'poison', k: 0.05 } })], { min: 3 })],
    text: 'Deals {3|4|6} damage and applies {2|3|5} Poison.', up3: 'Also adds 5% of current Poison.' },
  { id: 'flame_brand', name: 'Cinder Brand', icon: 'torch', rarity: 'uncommon', w: 1, h: 2, tags: ['weapon'], cd: 3, crit: 5,
    abilities: [on('use', [dmg([9, 14, 20]), status('burn', [3, 5, 8])]), on('use', [dmg(0, { per: { of: 'burn', k: 2 } })], { min: 3 })],
    text: 'Deals {9|14|20} damage and applies {3|5|8} Burn.', up3: 'Also strikes for 2× current Burn.' },
  { id: 'frost_bow', name: 'Rimebow', icon: 'bow', rarity: 'uncommon', w: 2, h: 1, tags: ['weapon'], cd: 3.4, crit: 15,
    abilities: [on('use', [dmg([12, 18, 27]), status('slow', [1.2, 1.6, 2])]), on('use', [status('freeze', 0.7)], { every: 3, min: 3 })],
    text: 'Deals {12|18|27} damage and Slows {1.2|1.6|2}s.', up3: 'Every 3rd shot Freezes 0.7s.' },
  { id: 'warhammer', name: 'Colossus Maul', icon: 'hammer', rarity: 'rare', w: 2, h: 2, tags: ['weapon'], cd: 5.5,
    abilities: [on('use', [dmg([48, 72, 110])]), on('use', [shield(10, { per: { of: 'maxHp', k: 0.06 } })], { min: 3 })],
    text: 'A crushing blow for {48|72|110} damage.', up3: 'Each swing grants shield from max health.' },
  { id: 'needle_swarm', name: 'Needle Swarm', icon: 'needles', rarity: 'common', w: 1, h: 1, tags: ['weapon'], cd: 1.2, crit: 20,
    abilities: [on('use', [dmg([3, 4, 6])]), on('use', [status('poison', 1)], { min: 3 })],
    text: 'Rapid needles: {3|4|6} damage. 20% crit.', up3: 'Each volley applies 1 Poison.' },
  { id: 'gilded_pistol', name: 'Gilded Pistol', icon: 'pistol', rarity: 'uncommon', w: 1, h: 1, tags: ['weapon'], cd: 2.8, crit: 10,
    abilities: [on('use', [dmg([5, 8, 12], { per: { of: 'gold', k: [0.4, 0.6, 0.9] } })]), on('use', [{ k: 'gold', v: 1 }], { every: 5, min: 3 })],
    text: 'Deals {5|8|12} damage, +{0.4|0.6|0.9} per gold you hold.', up3: 'Every 5th shot mints 1 gold.' },
  { id: 'reaper_scythe', name: 'Soul Scythe', icon: 'scythe', rarity: 'rare', w: 1, h: 2, tags: ['weapon'], cd: 3.6, crit: 10,
    abilities: [on('use', [dmg([14, 20, 30], { per: { of: 'souls', k: [6, 9, 14] } })]), on('use', [{ k: 'soul', v: 1 }], { every: 3, min: 3 })],
    text: 'Deals {14|20|30} damage, +{6|9|14} per Soul.', up3: 'Every 3rd swing harvests a Soul.' },
  { id: 'bulwark_ram', name: 'Bulwark Ram', icon: 'ram', rarity: 'uncommon', w: 2, h: 1, tags: ['weapon', 'armor'], cd: 3.5,
    abilities: [on('use', [dmg([8, 12, 18], { per: { of: 'shield', k: [0.3, 0.45, 0.65] } })]), on('use', [shield(15)], { min: 3 })],
    text: 'Deals {8|12|18} + {30|45|65}% of your Shield as damage.', up3: 'Also grants 15 Shield.' },
  { id: 'thorn_whip', name: 'Bloodthorn Whip', icon: 'whip', rarity: 'uncommon', w: 1, h: 2, tags: ['weapon'], cd: 2.6, crit: 10,
    abilities: [on('use', [dmg([7, 10, 15], { per: { of: 'missingHpPct', k: [0.3, 0.45, 0.7] } })]), on('use', [heal(0, { per: { of: 'missingHpPct', k: 0.3 } })], { min: 3 })],
    text: 'Deals {7|10|15} damage, more the lower your health.', up3: 'Also heals based on missing health.' },

  // ───────────── Crystals & wire tech ─────────────
  { id: 'blood_crystal', name: 'Blood Crystal', icon: 'gem', rarity: 'common', w: 1, h: 1, tags: ['crystal'], cd: 0,
    abilities: [on('link:use', [buff('crit', [6, 9, 12], 'origin')]), on('link:use', [buff('critMult', 0.08, 'origin')], { min: 3 })],
    text: 'WIRE IN: each time the source activates, it gains +{6|9|12}% crit chance.', up3: 'Also +8% crit damage per activation.' },
  { id: 'time_engine', name: 'Time Engine', icon: 'gear', rarity: 'rare', w: 1, h: 1, tags: ['engine'], cd: 0,
    abilities: [on('link:crit', [charge([0.7, 0.95, 1.3])], { icd: 0.2 }), on('link:crit', [buff('inc', 3, 'out')], { min: 3, icd: 0.2 })],
    text: 'WIRE IN: critical hits charge the item this is wired to by {0.7|0.95|1.3}s (the source if unwired).', up3: 'Charged items also gain +3% damage.' },
  { id: 'vampire_fang', name: 'Vampire Fang', icon: 'fang', rarity: 'uncommon', w: 1, h: 1, tags: ['relic'], cd: 0,
    abilities: [on('link:hit', [heal(0, { per: { of: 'amount', k: [0.2, 0.3, 0.45] } })]), on('start', [buff('crit', 10, 'adjacent')], { min: 3 })],
    text: 'WIRE IN: heals you for {20|30|45}% of the source’s damage.', up3: 'Adjacent items gain +10% crit.' },
  { id: 'mirror', name: 'Mirror of Echoes', icon: 'mirror', rarity: 'legendary', w: 1, h: 2, tags: ['relic'], cd: 0,
    abilities: [on('link:use', [{ k: 'repeat', t: 'origin' }], { every: [5, 4, 3] })],
    text: 'WIRE IN: every {5th|4th|3rd} activation received is repeated.', up3: 'Echoes every 3rd activation.' },
  { id: 'chaos_dice', name: 'Chaos Dice', icon: 'dice', rarity: 'uncommon', w: 1, h: 1, tags: ['relic'], cd: 0,
    abilities: [on('link:use', [{ k: 'double', t: 'origin' }], { chance: [25, 35, 45] }), on('link:use', [charge(0.5, 'origin')], { chance: 20, min: 3 })],
    text: 'WIRE IN: {25|35|45}% chance to double the source’s next activation.', up3: 'May also charge the source.' },
  { id: 'amplifier', name: 'Amplifier', icon: 'amp', rarity: 'uncommon', w: 1, h: 1, tags: ['engine'], cd: 0, relay: [1.6, 1.9, 2.4],
    abilities: [on('link:use', [charge(0.15, 'out')], { min: 3 })],
    text: 'Signals passing through are {1.6|1.9|2.4}× stronger. Wire: source → Amplifier → effect.', up3: 'Also adds a small charge.' },
  { id: 'splitter', name: 'Splitter', icon: 'split', rarity: 'uncommon', w: 1, h: 1, tags: ['engine'], cd: 0, outputs: [2, 3, 3],
    abilities: [on('link:use', [charge(0.2, 'out')], { min: 3 })],
    text: 'Has {2|3|3} output wires and relays every signal to all of them.', up3: 'Also charges its targets 0.2s.' },
  { id: 'battery', name: 'Aether Battery', icon: 'battery', rarity: 'uncommon', w: 1, h: 2, tags: ['engine'], cd: 0,
    abilities: [on('link:use', [{ k: 'store', v: [0.4, 0.6, 0.8] }]), on('start', [buff('haste', 10, 'adjacent')], { min: 3 })],
    text: 'Stores {0.4|0.6|0.8}s per activation wired in, plus wasted charge. At 2.5s it discharges into its output.', up3: 'Adjacent items gain 10% haste.' },
  { id: 'accumulator', name: 'Accumulator', icon: 'coil', rarity: 'rare', w: 2, h: 1, tags: ['engine'], cd: 0,
    abilities: [on('link:use', [{ k: 'repeat', t: 'out' }, { k: 'repeat', t: 'out' }], { every: [6, 5, 4] })],
    text: 'WIRE IN: stores triggers. Every {6th|5th|4th}, the item it is wired to activates twice.', up3: 'Needs only 4 triggers.' },
  { id: 'magnet', name: 'Lodestone', icon: 'magnet', rarity: 'rare', w: 1, h: 1, tags: ['engine'], cd: 0,
    abilities: [on('link:grow', [buff('inc', 0, 'out')]), on('start', [buff('inc', 15, 'adjacent')], { min: 3 })],
    text: 'WIRE IN: copies {40|60|80}% of the source’s stat gains to the item this is wired to.', up3: 'Adjacent items gain +15% power.' },

  // ───────────── Time & tempo ─────────────
  { id: 'hourglass', name: 'Hourglass', icon: 'hourglass', rarity: 'rare', w: 1, h: 2, tags: ['engine'], cd: 0,
    abilities: [on('activation', [charge([1.0, 1.4, 2.0])], { every: [5, 5, 4] })],
    text: 'Every {5th|5th|4th} item activation charges the item this is wired to by {1|1.4|2}s.', up3: 'Triggers every 4th activation.' },
  { id: 'war_drum', name: 'War Drum', icon: 'drum', rarity: 'uncommon', w: 2, h: 1, tags: ['totem'], cd: 5,
    abilities: [on('use', [buff('haste', [12, 18, 25], 'adjacent')]), on('use', [buff('inc', 8, 'adjacent')], { min: 3 })],
    text: 'Adjacent items gain +{12|18|25}% haste (stacks).', up3: 'Also +8% damage.' },
  { id: 'phoenix_feather', name: 'Phoenix Feather', icon: 'feather', rarity: 'uncommon', w: 1, h: 1, tags: ['relic'], cd: 0,
    abilities: [on('lowHp', [buff('haste', [35, 55, 80], 'all')], { once: true }), on('lowHp', [heal(0, { per: { of: 'maxHp', k: 0.3 } })], { once: true, min: 3 })],
    text: 'Below 50% health, all items gain +{35|55|80}% haste.', up3: 'Also restores 30% health.' },

  // ───────────── Positional ─────────────
  { id: 'whetstone', name: 'Whetstone', icon: 'stone', rarity: 'common', w: 1, h: 1, tags: ['tonic'], cd: 0,
    abilities: [on('start', [buff('flat', [3, 5, 8], 'adjacent')]), on('start', [buff('inc', 20, 'adjacent')], { min: 3 })],
    text: 'Adjacent items deal +{3|5|8} damage per hit.', up3: 'And +20% damage.' },
  { id: 'prism', name: 'Fortune Prism', icon: 'prism', rarity: 'common', w: 1, h: 1, tags: ['crystal'], cd: 0,
    abilities: [on('start', [buff('crit', [12, 18, 25], 'adjacent')]), on('start', [buff('critMult', 0.3, 'adjacent')], { min: 3 })],
    text: 'Adjacent items gain +{12|18|25}% crit chance.', up3: 'And +30% crit damage.' },

  // ───────────── Healing & defence ─────────────
  { id: 'mending_salve', name: 'Mending Salve', icon: 'flask', rarity: 'common', w: 1, h: 1, tags: ['tonic'], cd: 2.8,
    abilities: [on('use', [heal([11, 17, 26])]), on('use', [{ k: 'cleanseSelf', v: 2 }], { min: 3 })],
    text: 'Heals {11|17|26}.', up3: 'Also removes 2 Burn from you.' },
  { id: 'guardian_shield', name: 'Guardian Shield', icon: 'shield', rarity: 'common', w: 1, h: 2, tags: ['armor'], cd: 3.5,
    abilities: [on('use', [shield([15, 24, 36])]), on('use', [buff('inc', 10)], { min: 3 })],
    text: 'Grants {15|24|36} Shield.', up3: 'Grows 10% stronger every time.' },
  { id: 'spiked_aegis', name: 'Spiked Aegis', icon: 'aegis', rarity: 'rare', w: 2, h: 2, tags: ['armor'], cd: 6,
    abilities: [on('shield', [dmg(0, { per: { of: 'amount', k: [0.35, 0.55, 0.8] } })], { icd: 0.25 }), on('use', [shield([18, 28, 42])])],
    text: 'Grants {18|28|42} Shield. Whenever you gain Shield, deals {35|55|80}% of it as damage.', up3: 'Retaliates for 80%.' },
  { id: 'retribution_orb', name: 'Retribution Orb', icon: 'orb', rarity: 'rare', w: 1, h: 1, tags: ['crystal'], cd: 0, crit: 0,
    abilities: [on('heal', [dmg(0, { per: { of: 'amount', k: [0.8, 1.2, 1.8] } })], { icd: 0.25 })],
    text: 'Effective healing also deals {80|120|180}% of it as damage.', up3: 'Deals 180% of healing.' },
  { id: 'overflow_chalice', name: 'Overflow Chalice', icon: 'chalice', rarity: 'uncommon', w: 1, h: 1, tags: ['tonic'], cd: 5,
    abilities: [on('overheal', [shield(0, { per: { of: 'amount', k: [0.6, 0.9, 1.3] } })], { icd: 0.1 }), on('use', [heal([8, 12, 18])])],
    text: 'Heals {8|12|18}. Overhealing becomes Shield ({60|90|130}%).', up3: '130% of overheal becomes Shield.' },
  { id: 'world_tree', name: 'World Tree', icon: 'tree', rarity: 'legendary', w: 2, h: 2, tags: ['totem'], cd: 4,
    abilities: [on('use', [heal([14, 22, 34]), { k: 'maxHp', v: [6, 10, 16] }]), on('heal', [{ k: 'maxHp', v: 0, per: { of: 'amount', k: [0.15, 0.22, 0.32] } }])],
    text: 'Heals {14|22|34} and grows max health by {6|10|16}. {15|22|32}% of all healing becomes max health.', up3: 'A third of healing becomes max health.' },
  { id: 'heartwood', name: 'Heartwood Club', icon: 'club', rarity: 'uncommon', w: 1, h: 2, tags: ['weapon'], cd: 3.8,
    abilities: [on('use', [dmg([4, 6, 9], { per: { of: 'maxHp', k: [0.08, 0.12, 0.18] } })]), on('use', [{ k: 'maxHp', v: 8 }], { min: 3 })],
    text: 'Deals {4|6|9} + {8|12|18}% of your max health.', up3: 'Each swing adds 8 max health.' },

  // ───────────── Poison, gold & alchemy ─────────────
  { id: 'plague_censer', name: 'Plague Censer', icon: 'censer', rarity: 'uncommon', w: 1, h: 2, tags: ['tonic'], cd: 4,
    abilities: [on('use', [status('poison', [4, 6, 10]), status('slow', 1)]), on('use', [status('burn', 4)], { min: 3 })],
    text: 'Applies {4|6|10} Poison and Slows 1s.', up3: 'Also applies 4 Burn.' },
  { id: 'toxic_merchant', name: 'Toxic Merchant', icon: 'scales', rarity: 'uncommon', w: 1, h: 1, tags: ['relic'], cd: 0,
    abilities: [on('poisonTick', [{ k: 'gold', v: 1 }], { every: [4, 3, 2] }), on('gold', [charge(0.6)], { min: 3 })],
    text: 'Every {4th|3rd|2nd} Poison tick pays 1 gold.', up3: 'Gold also charges its output.' },
  { id: 'golden_idol', name: 'Golden Idol', icon: 'idol', rarity: 'rare', w: 1, h: 2, tags: ['totem'], cd: 0,
    abilities: [on('start', [{ k: 'buff', stat: 'inc', t: 'weapons', v: 0, per: { of: 'gold', k: [1.5, 2.2, 3] } }]), on('gold', [buff('inc', [8, 12, 18], 'weapons')])],
    text: 'Weapons gain +{1.5|2.2|3}% damage per gold held, and +{8|12|18}% per gold earned in battle.', up3: '+3% per gold held.' },
  { id: 'lucky_coin', name: 'Lucky Coin', icon: 'coin', rarity: 'common', w: 1, h: 1, tags: ['relic'], cd: 6,
    abilities: [on('use', [{ k: 'gold', v: [1, 1, 2] }]), on('link:crit', [{ k: 'gold', v: 1 }], { icd: 1.2 })],
    text: 'Mints {1|1|2} gold. WIRE IN: crits mint gold.', up3: 'Mints 2 gold.' },
  { id: 'serpent_shrine', name: 'Serpent Shrine', icon: 'snake', rarity: 'rare', w: 2, h: 2, tags: ['totem'], cd: 4.5,
    abilities: [on('use', [{ k: 'gold', v: 1 }]), on('gold', [{ k: 'summon', unit: 'serpent', v: 1 }], { every: [3, 2, 1], icd: 0.3 }),
      on('start', [{ k: 'summon', unit: 'serpent', v: 0, per: { of: 'gold', k: 0.04 } }])],
    text: 'Mints gold. Every {3rd|2nd|1st} gold earned summons a venomous Serpent; starts with 1 per 25 gold held.', up3: 'Every gold summons a Serpent.' },
  { id: 'alembic', name: 'Alembic', icon: 'alembic', rarity: 'uncommon', w: 1, h: 1, tags: ['tonic'], cd: 3.2,
    abilities: [on('use', [heal(3, { per: { of: 'poison', k: [0.6, 0.9, 1.4] } })]), on('use', [shield(0, { per: { of: 'poison', k: 0.6 } })], { min: 3 })],
    text: 'Transmutes venom: heals 3 + {60|90|140}% of the enemy’s Poison.', up3: 'Also shields from Poison.' },

  // ───────────── Elements ─────────────
  { id: 'frost_crystal', name: 'Frost Crystal', icon: 'snow', rarity: 'uncommon', w: 1, h: 1, tags: ['crystal'], cd: 0,
    abilities: [on('hit', [status('freeze', [1, 1.3, 1.7])], { every: [8, 6, 5] })],
    text: 'Every {8th|6th|5th} hit Freezes the enemy for {1|1.3|1.7}s.', up3: 'Freezes every 5th hit.' },
  { id: 'thunder_heart', name: 'Thunder Heart', icon: 'bolt', rarity: 'rare', w: 1, h: 1, tags: ['relic'], cd: 0,
    abilities: [on('freeze', [{ k: 'lightning', v: [35, 55, 85] }], { icd: 0.4 }), on('freeze', [charge(1.5, 'adjacent')], { min: 3 })],
    text: 'Freezing an enemy calls Lightning for {35|55|85}.', up3: 'Also charges adjacent items.' },
  { id: 'storm_rod', name: 'Storm Rod', icon: 'rod', rarity: 'uncommon', w: 1, h: 2, tags: ['totem'], cd: 4.2, crit: 10,
    abilities: [on('use', [{ k: 'lightning', v: [20, 30, 46] }]), on('use', [{ k: 'lightning', v: 25 }], { min: 3 })],
    text: 'Calls Lightning for {20|30|46}.', up3: 'Strikes twice.' },
  { id: 'volcano_core', name: 'Volcano Core', icon: 'volcano', rarity: 'rare', w: 2, h: 1, tags: ['relic'], cd: 0,
    abilities: [on('lightning', [status('burn', [6, 10, 16])])],
    text: 'Lightning strikes apply {6|10|16} Burn.', up3: 'Applies 16 Burn.' },
  { id: 'ember_totem', name: 'Imp Totem', icon: 'imp', rarity: 'uncommon', w: 1, h: 1, tags: ['totem'], cd: 0,
    abilities: [on('statusApplied', [{ k: 'summon', unit: 'imp', v: 1 }], { every: [5, 4, 3] })],
    text: 'Every {5th|4th|3rd} status you inflict summons a fiery Imp.', up3: 'Summons every 3rd status.' },
  { id: 'ancient_tome', name: 'Ancient Tome', icon: 'book', rarity: 'uncommon', w: 1, h: 1, tags: ['weapon', 'relic'], cd: 3.5, crit: 5,
    abilities: [on('use', [dmg([9, 13, 20], { per: { of: 'uniqueStatus', k: [8, 12, 18] } })]), on('newStatus', [buff('inc', [30, 45, 70])])],
    text: 'Deals {9|13|20} damage, +{8|12|18} per unique status inflicted. Each new status: +{30|45|70}% power.', up3: '+70% per new status.' },

  // ───────────── Summons & death ─────────────
  { id: 'necro_staff', name: 'Necromancer Staff', icon: 'staff', rarity: 'uncommon', w: 1, h: 2, tags: ['totem'], cd: 4,
    abilities: [on('use', [{ k: 'summon', unit: 'skeleton', v: 1 }]), on('use', [{ k: 'summon', unit: 'skeleton', v: 1 }], { min: 3 })],
    text: 'Raises a Skeleton.', up3: 'Raises two.' },
  { id: 'death_bomb', name: 'Death Bomb', icon: 'bomb', rarity: 'common', w: 1, h: 1, tags: ['relic'], cd: 0,
    abilities: [on('summonDeath', [dmg([14, 22, 34])]), on('summonDeath', [status('burn', 3)], { min: 3 })],
    text: 'Your summons explode on death for {14|22|34}.', up3: 'Explosions apply 3 Burn.' },
  { id: 'soul_harvester', name: 'Soul Harvester', icon: 'lantern', rarity: 'uncommon', w: 1, h: 1, tags: ['relic'], cd: 0,
    abilities: [on('summonDeath', [{ k: 'soul', v: 1 }, buff('flat', [1, 2, 3], 'weapons')])],
    text: 'Summon deaths yield a Soul; each Soul gives weapons +{1|2|3} damage.', up3: '+3 damage per Soul.' },
  { id: 'lich_crown', name: 'Lich Crown', icon: 'crown', rarity: 'legendary', w: 2, h: 1, tags: ['relic'], cd: 0,
    abilities: [on('soul', [{ k: 'summon', unit: 'wraith', v: 1 }], { every: [3, 2, 2], icd: 0.3 }), on('summon', [buff('inc', 4, 'weapons')], { min: 3 })],
    text: 'Every {3rd|2nd|2nd} Soul raises a mighty Wraith.', up3: 'Each summon empowers weapons by 4%.' },
  { id: 'sacrifice_altar', name: 'Sacrifice Altar', icon: 'altar', rarity: 'uncommon', w: 2, h: 1, tags: ['totem'], cd: 3.5,
    abilities: [on('use', [{ k: 'sacrifice' }, buff('inc', [18, 28, 42], 'weapons'), charge(1, 'adjacent')])],
    text: 'Sacrifices a summon: weapons gain +{18|28|42}% damage and adjacent items charge 1s.', up3: '+42% damage per sacrifice.' },
  { id: 'grave_bell', name: 'Grave Bell', icon: 'bell', rarity: 'common', w: 1, h: 1, tags: ['totem'], cd: 0,
    abilities: [on('summon', [charge([0.5, 0.75, 1.1])], { icd: 0.2 }), on('summonDeath', [heal(6)], { min: 3 })],
    text: 'Each summon charges the item this is wired to by {0.5|0.75|1.1}s.', up3: 'Summon deaths heal 6.' },
];

export const ITEM: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

/** Lodestone copy fraction per level (it has no numeric value of its own). */
export const MAGNET_COPY = [0.4, 0.6, 0.8];

export const PRICE = { common: 4, uncommon: 6, rare: 9, legendary: 14 } as const;
export const val = (v: Val | undefined, lvl: number, d = 0): number =>
  v === undefined ? d : typeof v === 'number' ? v : v[Math.max(0, Math.min(2, lvl - 1))];

/** Resolve `{a|b|c}` placeholders in item text for a level. */
export const itemText = (def: ItemDef, lvl: number): string =>
  def.text.replace(/\{([^}]*)\}/g, (_, g: string) => g.split('|')[lvl - 1] ?? g);
