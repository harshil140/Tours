/** The item effect language. Everything here is plain JSON: no functions, no code strings. */
export const CATS = ['sword', 'dagger', 'bow', 'hammer', 'spear', 'scythe', 'shield', 'staff', 'chakram', 'claw', 'spellbook', 'potion', 'scroll', 'crystal', 'relic', 'talisman', 'ring', 'crown', 'artifact', 'totem', 'machine', 'familiar', 'container', 'asset', 'cursed', 'effigy'] as const
export type Cat = (typeof CATS)[number]
export const CAT_NAME: Record<Cat, string> = { sword: 'Sword', dagger: 'Dagger', bow: 'Bow', hammer: 'Hammer', spear: 'Spear', scythe: 'Scythe', shield: 'Shield', staff: 'Staff', chakram: 'Chakram', claw: 'Claw', spellbook: 'Spellbook', potion: 'Potion', scroll: 'Scroll', crystal: 'Crystal', relic: 'Relic', talisman: 'Talisman', ring: 'Ring', crown: 'Crown', artifact: 'Artifact', totem: 'Totem', machine: 'Machine', familiar: 'Familiar', container: 'Container', asset: 'Asset', cursed: 'Cursed object', effigy: 'Effigy' }
export const ELEMENTS = ['fire', 'frost', 'poison', 'lightning', 'shadow', 'arcane', 'holy', 'blood', 'nature', 'time', 'void'] as const
export type Element = (typeof ELEMENTS)[number]
export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Anomalous'] as const

export const RESOURCES = ['hp', 'maxHp', 'shield', 'poison', 'burn', 'energy', 'souls', 'gold'] as const
export type Res = (typeof RESOURCES)[number]

/** Combat events first, then run-level (market) events. */
export const EVENTS = ['start', 'end', 'activate', 'attack', 'dmgDealt', 'dmgTaken', 'crit', 'heal', 'overheal', 'shieldGain', 'shieldBreak', 'poisonApply', 'poisonTick', 'burnApply', 'burnTick', 'freeze', 'destroyed', 'goldGain', 'goldSpend', 'energyGain', 'soulGain', 'convert', 'summon', 'timer', 'lowHp', 'threshold',
  'buy', 'sell', 'upgrade', 'reroll', 'round'] as const
export type Ev = (typeof EVENTS)[number]
export const RUN_EVENTS: readonly Ev[] = ['buy', 'sell', 'upgrade', 'reroll', 'round']

/** Whose event counts, relative to the listening item. */
export const SCOPES = ['self', 'adj', 'left', 'right', 'ally', 'other', 'foe'] as const
export type Scope = (typeof SCOPES)[number]

export const STATS = ['missHp', 'time', 'acts', 'empty', 'cat', 'adjCat', 'items', 'destroyed', 'spent', 'dealt', 'wins', 'summons', 'mem', 'level'] as const
export type StatName = (typeof STATS)[number]

export type Expr =
  | { k: 'n'; v: number }
  | { k: 'res'; r: Res; foe?: boolean }
  | { k: 'stat'; s: StatName; cat?: Cat }
  | { k: 'ev' }
  | { k: 'add' | 'mul' | 'min' | 'max'; a: Expr; b: Expr }
  | { k: 'floor'; a: Expr }

export interface Cond { a: Expr; op: '>=' | '<' ; b: Expr }

export interface Trigger {
  on: Ev
  scope?: Scope
  /** Fire on every Nth matching event. */
  every?: number
  /** Seconds between fires, for `timer`. */
  sec?: number
  /** Resource and level, for `threshold`; percent for `lowHp`. */
  res?: Res
  at?: number
  /** Only events whose source item has this category. */
  cat?: Cat
}

export const SELECTORS = ['self', 'left', 'right', 'adj', 'all', 'others', 'cat', 'small', 'common', 'fastest', 'slowest', 'random', 'nearest', 'farthest', 'source', 'foeRandom', 'foeFastest', 'foeSlowest', 'foeFirst', 'foeLast', 'foeAll'] as const
export type SelName = (typeof SELECTORS)[number]
export interface Sel { s: SelName; cat?: Cat }

export const BUFFS = ['pow', 'mul', 'spd', 'crit', 'critd', 'multi'] as const
export type Buff = (typeof BUFFS)[number]

export type Effect =
  | { op: 'dmg' | 'selfDmg' | 'heal' | 'shield' | 'poison' | 'burn' | 'selfPoison' | 'selfBurn' | 'cleanse'; amt: Expr }
  | { op: 'freeze' | 'slow' | 'haste' | 'charge' | 'silence'; sel: Sel; amt: Expr }
  | { op: 'gain' | 'spend' | 'steal'; res: Res; amt: Expr }
  | { op: 'convert'; from: Res; to: Res; amt: Expr; rate: number }
  | { op: 'buff'; sel: Sel; stat: Buff; amt: Expr }
  | { op: 'drain'; sel: Sel; amt: Expr }
  | { op: 'grow'; stat: 'pow' | 'spd' | 'crit'; amt: Expr }
  | { op: 'mem'; amt: Expr }
  | { op: 'repeat' | 'copy'; sel: Sel }
  | { op: 'destroy'; sel: Sel; amt: Expr }
  | { op: 'summon'; amt: Expr; secs: number; cat: Cat }
  | { op: 'ward'; amt: Expr; secs: number }
  | { op: 'luck'; amt: Expr }
  | { op: 'mutate'; sel: Sel }
export type Op = Effect['op']

export interface Ability {
  on: Trigger
  if?: Cond
  cost?: { res: Res; amt: number }
  /** Base probability in percent; raised by Luck. */
  p?: number
  /** Maximum fires per combat. */
  limit?: number
  do: Effect[]
}

export type UpgradePath = 'might' | 'haste' | 'precision' | 'echo'
export interface ItemDef {
  id: string
  name: string
  cat: Cat
  size: 1 | 2 | 3
  rarity: number
  element: Element
  /** Seconds between activations; 0 for purely reactive items. */
  cd: number
  crit: number
  abilities: Ability[]
  path: UpgradePath
  curse?: boolean
  flavor: string
  /** Health price instead of gold is decided by laws, this is the base gold price. */
  cost: number
  art: number
  /** Item ids this one was fused or mutated from. */
  from?: string[]
}

export interface ItemInst {
  uid: number
  def: ItemDef
  level: number
  /** Permanent growth, in percent. */
  pow: number
  spd: number
  crit: number
  mem: number
  paid: number
}
export interface Placed extends ItemInst { pos: number }

/** One side of a fight: a complete, serialisable input to the simulator. */
export interface SideInput {
  name: string
  hp: number
  gold: number
  slots: number
  wins: number
  /** Sets the length of the opening ward. Older replays have none and use round 1. */
  round?: number
  items: Placed[]
  /** Character passive and world laws, as pseudo-items made of the same abilities. */
  auras: Aura[]
}
export interface Aura { id: string; name: string; abilities: Ability[] }

export const LEVEL_MUL = [0, 1, 1.5, 2.2, 3.2]
export const MAX_LEVEL = 4
/** Utility effects (gold, freeze, charge...) grow more slowly with level. */
export const LEVEL_UTIL = [0, 1, 1.25, 1.5, 1.8]
export const n = (v: number): Expr => ({ k: 'n', v })
export const mul = (a: Expr, b: Expr): Expr => ({ k: 'mul', a, b })
export const add = (a: Expr, b: Expr): Expr => ({ k: 'add', a, b })
