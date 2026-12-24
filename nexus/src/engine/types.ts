/** Shared data types. Items, enemies and relics are plain data that the engine interprets. */

export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';
export type Tag = 'weapon' | 'armor' | 'crystal' | 'engine' | 'relic' | 'totem' | 'tonic';
export type Status = 'poison' | 'burn' | 'freeze' | 'slow';
export type UnitId = 'skeleton' | 'serpent' | 'wraith' | 'imp';
/** A number, or one number per item level (1..3). */
export type Val = number | [number, number, number];

/** Signals travel along wires from the item that produced them. */
export type SignalKind = 'use' | 'hit' | 'crit' | 'heal' | 'shield' | 'status' | 'summon' | 'grow';

export type Trigger =
  | 'use' // this item's cooldown completed
  | 'start' // battle start (passives, positional bonuses)
  | `link:${SignalKind}` // an upstream wired item produced this signal
  | 'hit' | 'heal' | 'overheal' | 'shield' | 'freeze' | 'poisonTick' | 'lightning'
  | 'burnApplied' | 'statusApplied' | 'newStatus' | 'summon' | 'summonDeath' | 'gold'
  | 'soul' | 'activation' | 'lowHp';

export type Target = 'self' | 'origin' | 'out' | 'adjacent' | 'weapons' | 'all';
export type BuffStat = 'flat' | 'inc' | 'crit' | 'critMult' | 'haste';
export type PerKind =
  | 'amount' | 'gold' | 'uniqueStatus' | 'souls' | 'summons' | 'shield' | 'poison' | 'maxHp' | 'missingHpPct' | 'burn';

export interface Effect {
  k:
    | 'damage' | 'heal' | 'shield' | 'status' | 'lightning' | 'charge' | 'buff' | 'gold' | 'summon'
    | 'soul' | 'maxHp' | 'repeat' | 'double' | 'sacrifice' | 'permanent' | 'store' | 'cleanseSelf';
  v?: Val;
  t?: Target;
  st?: Status;
  stat?: BuffStat;
  unit?: UnitId;
  /** Adds k x (current value of `of`) to v. */
  per?: { of: PerKind; k: Val };
}

export interface Ability {
  on: Trigger;
  do: Effect[];
  /** Fire on every Nth matching event. */
  every?: Val;
  /** Percent chance. */
  chance?: Val;
  /** Internal cooldown in seconds. */
  icd?: number;
  /** Only available from this item level. */
  min?: number;
  /** Fire at most once per battle. */
  once?: boolean;
}

export interface ItemDef {
  id: string;
  name: string;
  icon: string;
  rarity: Rarity;
  w: 1 | 2;
  h: 1 | 2;
  tags: Tag[];
  /** Seconds between activations. 0 = passive. */
  cd: number;
  crit?: number;
  /** Number of outgoing wires (default 1). */
  outputs?: Val;
  /** Signals passing through this item are multiplied by this. */
  relay?: Val;
  abilities: Ability[];
  /** Human text. `{a|b|c}` picks the value for the item level. */
  text: string;
  /** What changes at level 3. */
  up3?: string;
}

export interface Placed {
  uid: number;
  id: string;
  lvl: number;
  x: number; // grid position; -1 when in storage
  y: number;
  /** Permanent stat growth carried between battles. */
  grown?: number;
}

export interface Wire { from: number; to: number }

export interface Mods {
  maxHpPct: number; maxHpFlat: number; weaponInc: number; crit: number; critMult: number;
  summonInc: number; poisonInc: number; burnInc: number; shieldInc: number; healInc: number;
  startCharge: number; freezeInc: number; hops: number; minInterval: number; echoFirst: number;
  startShieldPct: number; overhealShield: number; statusInc: number; extraOutput: number;
  chargeEvery: number; startSkeleton: number; reraise: number; goldPerWin: number; lifesteal: number;
}

export type EnemyTrait =
  | 'ambush' | 'critResist' | 'cleanse' | 'cleave' | 'pierce' | 'antiHeal' | 'armor' | 'burner'
  | 'grow' | 'haste' | 'chill' | 'barrier' | 'regen' | 'entropy' | 'leech';

export interface EnemyDef {
  id: string;
  name: string;
  boss?: boolean;
  tier: 1 | 2 | 3;
  hpMul: number;
  atkMul: number;
  /** Attack cooldown and damage (before scaling). */
  attacks: { name: string; cd: number; dmg: number }[];
  traits: EnemyTrait[];
  art: { body: 'goblin' | 'brute' | 'golem' | 'robe' | 'beast' | 'wraith' | 'construct' | 'king'; hue: number; eye: string };
}

export interface BattleSetup {
  seed: number;
  items: Placed[];
  wires: Wire[];
  maxHp: number;
  gold: number;
  mods: Mods;
  enemy: EnemyDef;
  fight: number;
  elite: boolean;
}
