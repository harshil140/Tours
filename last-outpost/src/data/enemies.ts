import type { DamageType, EnemyKind } from '../core/types';

export interface EnemyDef {
  name: string; hp: number; damage: number; attackSpeed: number; speed: number; range: number;
  armor: number; radius: number; cost: number; unlock: number;
  resist: Partial<Record<DamageType, number>>; // fraction removed (negative = vulnerable)
  boss?: boolean;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  undead:   { name: 'Risen', hp: 62, damage: 10, attackSpeed: 0.8, speed: 38, range: 24, armor: 0, radius: 12, cost: 1, unlock: 1, resist: {} },
  runner:   { name: 'Ghoul', hp: 36, damage: 7, attackSpeed: 1.3, speed: 76, range: 22, armor: 0, radius: 11, cost: 0.9, unlock: 2, resist: {} },
  swarm:    { name: 'Gravemite', hp: 20, damage: 4, attackSpeed: 1.2, speed: 56, range: 18, armor: 0, radius: 8, cost: 0.42, unlock: 3, resist: {} },
  brute:    { name: 'Hulk', hp: 380, damage: 34, attackSpeed: 0.55, speed: 26, range: 32, armor: 2, radius: 21, cost: 4.6, unlock: 4, resist: { frost: 0.2 } },
  spitter:  { name: 'Hexer', hp: 55, damage: 11, attackSpeed: 0.55, speed: 36, range: 160, armor: 0, radius: 12, cost: 1.9, unlock: 6, resist: {} },
  armoured: { name: 'Iron Revenant', hp: 135, damage: 15, attackSpeed: 0.75, speed: 32, range: 26, armor: 4, radius: 15, cost: 2.4, unlock: 7,
    resist: { physical: 0.3, lightning: -0.3, fire: -0.15 } },
  gravewarden: { name: 'The Gravewarden', hp: 1750, damage: 50, attackSpeed: 0.6, speed: 24, range: 46, armor: 4, radius: 38, cost: 0, unlock: 99, resist: {}, boss: true },
  matriarch:   { name: 'The Bone Matriarch', hp: 3000, damage: 32, attackSpeed: 0.5, speed: 20, range: 140, armor: 3, radius: 36, cost: 0, unlock: 99, resist: { frost: 0.3 }, boss: true },
  hollowking:  { name: 'The Hollow King', hp: 6800, damage: 65, attackSpeed: 0.7, speed: 23, range: 52, armor: 8, radius: 44, cost: 0, unlock: 99, resist: { physical: 0.15 }, boss: true },
};
export const BOSS_BY_WAVE: Record<number, EnemyKind> = { 5: 'gravewarden', 10: 'matriarch', 15: 'hollowking' };
