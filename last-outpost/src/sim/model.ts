import type { DamageType, EnemyKind, Lane, Stats, TowerKind, TroopKind, Tag, StatName } from '../core/types';

export interface Buff { key: string; stat: StatName; mul: number; stacks: number; until: number }

export interface Troop {
  side: 'friend'; id: number; kind: TroopKind; x: number; y: number; px: number; py: number;
  hp: number; maxHp: number; r: number; cd: number; targetId: number; alive: boolean;
  facing: number; swing: number; flash: number; moving: boolean;
  rosterId: number; champion: boolean; summonUntil: number; // 0 = permanent
  phoenix: boolean; buffs: Buff[]; hits: number; ox: number; oy: number; think: number;
  /** Mid-battle command: a post to march to and hold, replacing the squad banner until the wave ends. */
  order?: { x: number; y: number; gx: number; gy: number; marching: boolean };
}

export interface Enemy {
  side: 'enemy'; id: number; kind: EnemyKind; x: number; y: number; px: number; py: number;
  hp: number; maxHp: number; r: number; cd: number; targetId: number; alive: boolean;
  facing: number; swing: number; flash: number; moving: boolean;
  lane: Lane; dmg: number; speed: number; jitter: number; think: number;
  slowUntil: number; frozenUntil: number; freezeImmuneUntil: number;
  burnUntil: number; burnDps: number; burnTick: number; burnPerk?: string;
  abilityCd: number[]; enraged: boolean;
}

export interface Tower {
  id: number; slot: number; kind: TowerKind; level: number; cd: number;
  buffs: Buff[]; hits: number; aim: number; recoil: number;
}

/** Where a hit came from: drives statistics, proc depth and chain length. */
export interface Source {
  key: TroopKind | TowerKind | 'base' | 'perk';
  tags: Tag[];
  perk?: string;
  depth: number;
  chain: { n: number };
  attacker?: Troop | Tower;
  stats?: Stats;
  shares?: [string, number][];
}

export interface Projectile {
  x: number; y: number; px: number; py: number; tx: number; ty: number;
  targetId: number; speed: number; look: 'arrow' | 'orb' | 'ball' | 'shard' | 'spark' | 'hex';
  damage: number; damageType: DamageType; hostile: boolean; src: Source;
}

export interface Telegraph { x: number; y: number; r: number; t: number; dur: number; damage: number; kind: 'slam' | 'volley' }

export type Fx =
  | { t: 'shoot'; x: number; y: number; look: string; tower?: TowerKind }
  | { t: 'slash'; x: number; y: number; angle: number; big: boolean }
  | { t: 'hit'; x: number; y: number; type: DamageType }
  | { t: 'num'; x: number; y: number; v: number; crit: boolean; hostile?: boolean }
  | { t: 'death'; x: number; y: number; kind: string; friendly: boolean; boss: boolean }
  | { t: 'explode'; x: number; y: number; r: number; type: DamageType }
  | { t: 'arc'; pts: number[] }
  | { t: 'bolt'; x: number; y: number }
  | { t: 'meteor'; x: number; y: number; r: number }
  | { t: 'heal'; x: number; y: number }
  | { t: 'resurrect'; x: number; y: number }
  | { t: 'summon'; x: number; y: number }
  | { t: 'freeze'; x: number; y: number }
  | { t: 'baseHit'; x: number; y: number; big: boolean }
  | { t: 'slam'; x: number; y: number; r: number }
  | { t: 'enrage'; x: number; y: number }
  | { t: 'boss'; name: string };
