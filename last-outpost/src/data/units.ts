import type { DamageType, Stats, TroopKind, TowerKind, Tag } from '../core/types';

const zero = { armor: 0, crit: 0.05, critMult: 2, lifesteal: 0, splash: 0, multishot: 0, cleave: 0, chain: 0,
  burnChance: 0, slowChance: 0, freezeChance: 0, boltChance: 0, taunt: 0 };

export interface AttackerDef {
  name: string; tags: Tag[]; damageType: DamageType; stats: Stats;
  projectile?: 'arrow' | 'orb' | 'ball' | 'shard' | 'spark';
  projectileSpeed?: number; desc: string;
}

export const TROOPS: Record<TroopKind, AttackerDef> = {
  infantry: { name: 'Infantry', tags: ['all', 'troop', 'infantry', 'melee'], damageType: 'physical',
    stats: { ...zero, damage: 13, attackSpeed: 1.1, maxHp: 120, armor: 2, range: 30, speed: 82 },
    desc: 'Balanced fighters who block the way.' },
  archer: { name: 'Archer', tags: ['all', 'troop', 'archer', 'ranged'], damageType: 'physical',
    stats: { ...zero, damage: 12, attackSpeed: 0.95, maxHp: 65, crit: 0.1, range: 190, speed: 78 },
    projectile: 'arrow', projectileSpeed: 560, desc: 'Fragile marksmen with keen aim.' },
  guardian: { name: 'Guardian', tags: ['all', 'troop', 'guardian', 'melee'], damageType: 'physical',
    stats: { ...zero, damage: 19, attackSpeed: 0.8, maxHp: 420, armor: 7, range: 34, speed: 62, taunt: 90 },
    desc: 'Heavily armoured; draws enemy attention.' },
  mage: { name: 'Mage', tags: ['all', 'troop', 'mage', 'ranged'], damageType: 'fire',
    stats: { ...zero, damage: 19, attackSpeed: 0.55, maxHp: 60, range: 170, speed: 70, splash: 46 },
    projectile: 'orb', projectileSpeed: 360, desc: 'Arcane blasts that strike groups.' },
};

export const TOWERS: Record<TowerKind, AttackerDef> = {
  arrow: { name: 'Arrow Tower', tags: ['all', 'tower', 'arrow', 'ranged'], damageType: 'physical',
    stats: { ...zero, damage: 17, attackSpeed: 1.4, maxHp: 1, crit: 0.1, range: 250, speed: 0 },
    projectile: 'arrow', projectileSpeed: 640, desc: 'Fast, reliable single-target fire.' },
  cannon: { name: 'Cannon Tower', tags: ['all', 'tower', 'cannon', 'ranged'], damageType: 'explosive',
    stats: { ...zero, damage: 40, attackSpeed: 0.42, maxHp: 1, range: 240, speed: 0, splash: 70 },
    projectile: 'ball', projectileSpeed: 380, desc: 'Slow explosive shells that break swarms.' },
  frost: { name: 'Frost Tower', tags: ['all', 'tower', 'frost', 'ranged'], damageType: 'frost',
    stats: { ...zero, damage: 10, attackSpeed: 0.95, maxHp: 1, range: 215, speed: 0, slowChance: 1, splash: 34 },
    projectile: 'shard', projectileSpeed: 450, desc: 'Chills and slows the enemy.' },
  lightning: { name: 'Lightning Tower', tags: ['all', 'tower', 'lightning', 'ranged'], damageType: 'lightning',
    stats: { ...zero, damage: 29, attackSpeed: 0.75, maxHp: 1, range: 230, speed: 0, chain: 2 },
    desc: 'Arcs between clustered foes.' },
};

/** Tower level multiplies damage and adds a little speed. */
export const TOWER_LEVEL = { damage: 0.6, attackSpeed: 0.12, max: 5 };
