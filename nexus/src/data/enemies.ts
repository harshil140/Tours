import type { EnemyDef, EnemyTrait } from '../engine/types';

export const TRAITS: Record<EnemyTrait, { name: string; text: string }> = {
  ambush: { name: 'Ambush', text: 'Deals +80% damage for the first 7s. Punishes slow builds.' },
  critResist: { name: 'Adamant', text: 'Takes 40% less of the bonus damage from critical hits.' },
  cleanse: { name: 'Cleanse', text: 'Every 5s removes 40% of its Poison and Burn.' },
  cleave: { name: 'Cleave', text: 'Every 4s damages all your summons.' },
  pierce: { name: 'Pierce', text: 'Half of its damage ignores Shield.' },
  antiHeal: { name: 'Rot', text: 'Your healing is halved.' },
  armor: { name: 'Iron Skin', text: 'Each hit is reduced by a flat amount. Punishes tiny frequent hits.' },
  burner: { name: 'Ember Touch', text: 'Its attacks set you Burning.' },
  grow: { name: 'Bloodfrenzy', text: 'Gains +8% damage every 3s.' },
  haste: { name: 'Overwind', text: 'Attacks faster the longer the battle lasts.' },
  chill: { name: 'Chill', text: 'Every 6s slows your items for 2s.' },
  barrier: { name: 'Barrier', text: 'Raises a Shield every 6s.' },
  regen: { name: 'Regrowth', text: 'Recovers 2% health every second.' },
  entropy: { name: 'Entropy', text: 'Every 9s cleanses all statuses and halves the damage bonuses your items gained this battle.' },
  leech: { name: 'Leech', text: 'Heals for half the health damage it deals.' },
};

const e = (d: EnemyDef) => d;
export const ENEMIES: EnemyDef[] = [
  e({ id: 'goblin', name: 'Scrap Goblin', tier: 1, hpMul: 1, atkMul: 1, attacks: [{ name: 'Shiv', cd: 2.2, dmg: 9 }], traits: [], art: { body: 'goblin', hue: 95, eye: '#ffd34d' } }),
  e({ id: 'berserk', name: 'Ashen Raider', tier: 1, hpMul: 0.8, atkMul: 0.9, attacks: [{ name: 'Rush', cd: 2, dmg: 8 }], traits: ['ambush'], art: { body: 'brute', hue: 12, eye: '#ff7a4d' } }),
  e({ id: 'sentinel', name: 'Stone Sentinel', tier: 1, hpMul: 1.15, atkMul: 1, attacks: [{ name: 'Slam', cd: 3.2, dmg: 14 }], traits: ['critResist'], art: { body: 'golem', hue: 210, eye: '#6ff3ff' } }),
  e({ id: 'doctor', name: 'Plague Doctor', tier: 1, hpMul: 1, atkMul: 0.95, attacks: [{ name: 'Lancet', cd: 2.4, dmg: 10 }], traits: ['cleanse'], art: { body: 'robe', hue: 150, eye: '#c8ff6a' } }),
  e({ id: 'rotpriest', name: 'Rot Priest', tier: 1, hpMul: 1.05, atkMul: 0.95, attacks: [{ name: 'Curse', cd: 2.8, dmg: 12 }], traits: ['antiHeal'], art: { body: 'robe', hue: 280, eye: '#e27bff' } }),
  e({ id: 'warden', name: 'Grave Warden', tier: 2, hpMul: 1.1, atkMul: 1, attacks: [{ name: 'Spade', cd: 2.6, dmg: 11 }], traits: ['cleave'], art: { body: 'brute', hue: 170, eye: '#7dffd0' } }),
  e({ id: 'stalker', name: 'Void Stalker', tier: 2, hpMul: 0.9, atkMul: 0.9, attacks: [{ name: 'Rend', cd: 2, dmg: 9 }], traits: ['pierce'], art: { body: 'wraith', hue: 255, eye: '#b59bff' } }),
  e({ id: 'ironshell', name: 'Iron Carapace', tier: 2, hpMul: 1, atkMul: 1, attacks: [{ name: 'Crush', cd: 3, dmg: 14 }], traits: ['armor'], art: { body: 'construct', hue: 35, eye: '#ffb347' } }),
  e({ id: 'fiend', name: 'Ember Fiend', tier: 2, hpMul: 1, atkMul: 0.75, attacks: [{ name: 'Sear', cd: 2.4, dmg: 9 }], traits: ['burner'], art: { body: 'goblin', hue: 0, eye: '#ffcf3d' } }),
  e({ id: 'wolf', name: 'Bloodmoon Wolf', tier: 2, hpMul: 1.05, atkMul: 0.8, attacks: [{ name: 'Maul', cd: 1.8, dmg: 8 }], traits: ['grow'], art: { body: 'beast', hue: 345, eye: '#ff4d6d' } }),
  e({ id: 'duelist', name: 'Clockwork Duelist', tier: 3, hpMul: 1, atkMul: 0.85, attacks: [{ name: 'Riposte', cd: 2, dmg: 9 }, { name: 'Lunge', cd: 4.5, dmg: 16 }], traits: ['haste'], art: { body: 'construct', hue: 190, eye: '#5ee7ff' } }),
  e({ id: 'revenant', name: 'Frost Revenant', tier: 3, hpMul: 1.1, atkMul: 0.9, attacks: [{ name: 'Rime Blade', cd: 2.6, dmg: 12 }], traits: ['chill'], art: { body: 'wraith', hue: 200, eye: '#cdf6ff' } }),
  e({ id: 'shade', name: 'Mirror Shade', tier: 3, hpMul: 0.9, atkMul: 0.9, attacks: [{ name: 'Glass Edge', cd: 2.2, dmg: 11 }], traits: ['barrier'], art: { body: 'wraith', hue: 300, eye: '#ffffff' } }),
  e({ id: 'troll', name: 'Bog Troll', tier: 3, hpMul: 1.15, atkMul: 0.9, attacks: [{ name: 'Smash', cd: 3.4, dmg: 17 }], traits: ['regen'], art: { body: 'brute', hue: 100, eye: '#ffef6a' } }),

  e({ id: 'tyrant', name: 'The Brass Tyrant', boss: true, tier: 1, hpMul: 1, atkMul: 1, attacks: [{ name: 'Cog Fist', cd: 2.5, dmg: 9 }, { name: 'Piston Slam', cd: 6, dmg: 22 }], traits: ['armor', 'barrier'], art: { body: 'king', hue: 40, eye: '#ffcc33' } }),
  e({ id: 'matriarch', name: 'Hollow Matriarch', boss: true, tier: 2, hpMul: 1, atkMul: 0.95, attacks: [{ name: 'Kiss', cd: 2.2, dmg: 9 }, { name: 'Wail', cd: 5, dmg: 18 }], traits: ['leech', 'cleave', 'cleanse'], art: { body: 'king', hue: 320, eye: '#ff66c4' } }),
  e({ id: 'architect', name: 'The Null Architect', boss: true, tier: 3, hpMul: 1, atkMul: 0.9, attacks: [{ name: 'Axiom', cd: 2, dmg: 9 }, { name: 'Erasure', cd: 7, dmg: 24 }], traits: ['entropy', 'pierce', 'grow'], art: { body: 'king', hue: 265, eye: '#7df9ff' } }),
];
export const ENEMY: Record<string, EnemyDef> = Object.fromEntries(ENEMIES.map((x) => [x.id, x]));
export const BOSSES = ['tyrant', 'matriarch', 'architect'];
