export type TroopKind = 'infantry' | 'archer' | 'guardian' | 'mage';
export type TowerKind = 'arrow' | 'cannon' | 'frost' | 'lightning';
export type EnemyKind =
  | 'undead' | 'runner' | 'brute' | 'armoured' | 'swarm' | 'spitter'
  | 'gravewarden' | 'matriarch' | 'hollowking';
export type DamageType = 'physical' | 'explosive' | 'frost' | 'fire' | 'lightning';
export type Lane = 'north' | 'east' | 'south' | 'west';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

/** Tags describe an attacker; modifiers and triggers select by tag. */
export type Tag =
  | 'all' | 'troop' | 'tower' | 'melee' | 'ranged' | 'summon' | 'champion' | 'base'
  | TroopKind | TowerKind;

export interface Stats {
  damage: number; attackSpeed: number; maxHp: number; armor: number;
  crit: number; critMult: number; range: number; speed: number;
  lifesteal: number; splash: number; multishot: number; cleave: number; chain: number;
  burnChance: number; slowChance: number; freezeChance: number; boltChance: number; taunt: number;
}
export type StatName = keyof Stats;

/** `add` is applied first, then all `mul` bonuses sum into one multiplier (mul: 0.25 = +25%). */
export interface Modifier { tag: Tag; stat: StatName; add?: number; mul?: number }

export type CountSource = 'activeTroop' | 'fallenTroop' | 'tower' | 'nearbyTroop';
/** Scaling that grows with a live count; multiplies separately from plain modifiers. */
export interface Scaling { tag: Tag; stat: 'damage' | 'attackSpeed'; per: CountSource; mul: number; max?: number }

export type EventName =
  | 'attack' | 'hit' | 'crit' | 'kill' | 'damaged' | 'troopDeath' | 'enemyDeath' | 'resurrect'
  | 'freeze' | 'burn' | 'lightningHit' | 'towerAttack' | 'waveStart' | 'waveEnd' | 'summon' | 'timer';

export type Condition = 'frozen' | 'burning' | 'lowHp' | 'lightningKill';

export type Effect =
  | { type: 'explode'; radius: number; flat?: number; frac?: number; hpFrac?: number; damage: DamageType; freeze?: number; burn?: number }
  | { type: 'chain'; jumps: number; frac: number; damage: DamageType }
  | { type: 'bolt'; flat: number; frac?: number }
  | { type: 'heal'; radius: number; amount: number }
  | { type: 'healBase'; frac: number }
  | { type: 'buff'; who: 'self' | 'towers' | 'troopsNear' | 'towersNear'; stat: StatName; mul: number; duration: number; maxStacks: number; radius?: number }
  | { type: 'summon'; unit: TroopKind; lifetime: number }
  | { type: 'extraShot' }
  | { type: 'meteor'; radius: number; flat: number };

export interface Trigger {
  on: EventName;
  /** source (or dying unit) must carry this tag */
  who?: Tag;
  chance?: number;
  /** fire on every Nth qualifying event */
  every?: number;
  /** internal cooldown in seconds */
  cooldown?: number;
  /** period in seconds for `timer` triggers */
  period?: number;
  cond?: Condition;
  effect: Effect;
}

export type Grant =
  | { type: 'troops'; unit: TroopKind; count: number }
  | { type: 'tower'; tower: TowerKind }
  | { type: 'healBase'; frac: number }
  | { type: 'champion' };

export type Category =
  | 'Troops' | 'Training' | 'New Tower' | 'Tower Upgrade' | 'Outpost'
  | 'Elemental' | 'Ability' | 'Synergy' | 'Legendary';

export interface Card {
  id: string; name: string; rarity: Rarity; category: Category; icon: string; text: string;
  maxStacks: number;
  /** used for light context weighting of offers */
  tags: string[];
  needs?: TroopKind[] | TowerKind[] | string[];
  grants?: Grant[];
  mods?: Modifier[];
  scaling?: Scaling[];
  triggers?: Trigger[];
  /** named rule flags read by the simulation */
  flags?: Record<string, number>;
}
