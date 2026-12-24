import type { Mods } from '../engine/types';

export interface RelicDef {
  id: string; name: string; icon: string; text: string;
  mods?: Partial<Mods>;
  /** One-off effects applied when picked. */
  now?: { gold?: number; wires?: number; upgrade?: boolean; rows?: number };
  weight?: number;
  unique?: boolean;
}

export const RELICS: RelicDef[] = [
  { id: 'wire', name: 'Spare Filament', icon: 'split', text: '+1 wire connection.', now: { wires: 1 }, weight: 2.2 },
  { id: 'vigor', name: 'Titan Marrow', icon: 'tree', text: '+25% max health.', mods: { maxHpPct: 25 } },
  { id: 'edge', name: 'Honed Edges', icon: 'dagger', text: 'Weapons deal +25% damage.', mods: { weaponInc: 25 } },
  { id: 'fortune', name: 'Loaded Fate', icon: 'dice', text: 'All items +10% crit chance.', mods: { crit: 10 } },
  { id: 'cruel', name: 'Cruel Geometry', icon: 'prism', text: '+60% critical damage.', mods: { critMult: 0.6 } },
  { id: 'purse', name: 'Deep Purse', icon: 'coin', text: 'Gain 14 gold now.', now: { gold: 14 } },
  { id: 'tithe', name: 'Victory Tithe', icon: 'scales', text: '+3 gold after every victory.', mods: { goldPerWin: 3 } },
  { id: 'legion', name: 'Bone Standard', icon: 'crown', text: 'Summons have +60% health and damage.', mods: { summonInc: 60 } },
  { id: 'venom', name: 'Black Venom', icon: 'censer', text: 'Poison is 40% stronger.', mods: { poisonInc: 40 } },
  { id: 'pyre', name: 'Everflame', icon: 'torch', text: 'Burn is 50% stronger.', mods: { burnInc: 50 } },
  { id: 'bastion', name: 'Bastion Seal', icon: 'shield', text: 'Shields are 35% stronger.', mods: { shieldInc: 35 } },
  { id: 'grace', name: 'Saint’s Phial', icon: 'flask', text: 'Healing is 35% stronger.', mods: { healInc: 35 } },
  { id: 'spring', name: 'Wound Spring', icon: 'gear', text: 'Items start battle 50% charged.', mods: { startCharge: 0.5 } },
  { id: 'winter', name: 'Deep Winter', icon: 'snow', text: 'Freezes last 50% longer.', mods: { freezeInc: 50 } },
  { id: 'relay', name: 'Long Conduit', icon: 'coil', text: 'Signals travel 2 wires further and every relay adds +25% power.', mods: { hops: 2 }, unique: true },
  { id: 'braid', name: 'Braided Wire', icon: 'split', text: 'Every item gets a second output wire. +1 wire.', mods: { extraOutput: 1 }, now: { wires: 1 }, unique: true, weight: 0.6 },
  { id: 'echo', name: 'Opening Echo', icon: 'mirror', text: 'Each item’s first activation repeats.', mods: { echoFirst: 1 }, unique: true },
  { id: 'overclock', name: 'Overclock', icon: 'hourglass', text: 'Items can activate far more often (min interval 0.2s).', mods: { minInterval: -0.15 }, unique: true, weight: 0.6 },
  { id: 'leech', name: 'Red Thirst', icon: 'fang', text: 'Heal for 8% of all hit damage.', mods: { lifesteal: 8 } },
  { id: 'forge', name: 'Master’s Forge', icon: 'hammer', text: 'Upgrade a random item on your grid.', now: { upgrade: true }, weight: 1.4 },
];
export const RELIC: Record<string, RelicDef> = Object.fromEntries(RELICS.map((r) => [r.id, r]));
