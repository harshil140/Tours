import type { Rarity } from '../core/types';

export const SIM_DT = 1 / 30;
export const CAMPAIGN_WAVES = 15;
export const BOSS_WAVES = [5, 10, 15];

export const BASE = { maxHp: 1200, radius: 62, shotDamage: 14, shotRange: 210, shotRate: 0.8 };
export const START = { troops: { infantry: 5, archer: 2, guardian: 0, mage: 0 }, tower: 'arrow' as const, rerolls: 1 };

/** Hard ceilings that keep extreme builds spectacular but bounded. */
export const LIMITS = {
  friendlies: 90, summons: 30, enemies: 260, projectiles: 260,
  procDepth: 3, procDepthFalloff: 0.65, procsPerTick: 40, procsPerTriggerPerTick: 8,
  resurrectCap: 0.75, critCap: 1, freezeImmunity: 1.6,
};

export const COMBAT = {
  reinforceEvery: 2.5,      // seconds between outpost redeployments
  reinforceDelay: 16,       // a fallen troop must wait this long
  minArmourFraction: 0.3,   // armour can never remove more than 70% of a hit
  leash: 150,
  defendRadius: 270,
  slowFactor: 0.55,
  slowDuration: 2,
  freezeDuration: 1.4,
  burnDuration: 3,
  burnFrac: 0.35,           // burn dps as a fraction of the igniting hit
};

export const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#9a9c98', uncommon: '#5fb45a', rare: '#4a93e0', epic: '#a964e0', legendary: '#f2b63c',
};

/** [last wave of band, common, uncommon, rare, epic, legendary] */
export const RARITY_TABLE: [number, number, number, number, number, number][] = [
  [3, 45, 35, 15, 4, 1],
  [6, 30, 35, 24, 9, 2],
  [9, 20, 30, 30, 15, 5],
  [12, 10, 25, 32, 23, 10],
  [Infinity, 5, 15, 30, 32, 18],
];
