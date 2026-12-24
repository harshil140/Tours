import type { Mods } from '../engine/types';

export interface HeroDef {
  id: string; name: string; title: string; icon: string; color: string;
  passive: string; mods: Partial<Mods>; gold: number;
  start: { id: string; x: number; y: number }[];
  /** Items this hero sees a little more often. */
  leans: string[];
}

export const HEROES: HeroDef[] = [
  { id: 'chrono', name: 'Vesper', title: 'Chronomancer', icon: 'hourglass', color: '#4fd8ff',
    passive: 'Borrowed Time: every 7th item activation charges all your items by 0.6s.', mods: { chargeEvery: 7 }, gold: 9,
    start: [{ id: 'rapid_blade', x: 0, y: 0 }, { id: 'blood_crystal', x: 1, y: 0 }, { id: 'needle_swarm', x: 0, y: 1 }],
    leans: ['time_engine', 'hourglass', 'mirror', 'accumulator', 'battery', 'war_drum'] },
  { id: 'alch', name: 'Morrow', title: 'Alchemist', icon: 'alembic', color: '#9be15d',
    passive: 'Catalyst: statuses are 25% stronger. +3 gold per victory.', mods: { statusInc: 25, goldPerWin: 3 }, gold: 12,
    start: [{ id: 'venom_dagger', x: 0, y: 0 }, { id: 'toxic_merchant', x: 1, y: 0 }, { id: 'mending_salve', x: 2, y: 0 }],
    leans: ['plague_censer', 'alembic', 'golden_idol', 'gilded_pistol', 'serpent_shrine', 'lucky_coin'] },
  { id: 'necro', name: 'Ilse', title: 'Necromancer', icon: 'crown', color: '#b07bff',
    passive: 'Undying Court: start each battle with a Skeleton. Fallen summons may rise again (35%).', mods: { startSkeleton: 1, reraise: 35 }, gold: 9,
    start: [{ id: 'necro_staff', x: 0, y: 0 }, { id: 'death_bomb', x: 1, y: 0 }, { id: 'rapid_blade', x: 2, y: 0 }],
    leans: ['soul_harvester', 'sacrifice_altar', 'lich_crown', 'grave_bell', 'reaper_scythe', 'ember_totem'] },
  { id: 'jugg', name: 'Brannoc', title: 'Juggernaut', icon: 'shield', color: '#f4b740',
    passive: 'Iron Vigil: +25% max health, start shielded (12%). Half of overhealing becomes Shield.', mods: { maxHpPct: 25, startShieldPct: 12, overhealShield: 50 }, gold: 9,
    start: [{ id: 'guardian_shield', x: 0, y: 0 }, { id: 'bulwark_ram', x: 1, y: 0 }, { id: 'mending_salve', x: 1, y: 1 }],
    leans: ['spiked_aegis', 'retribution_orb', 'world_tree', 'overflow_chalice', 'heartwood', 'warhammer'] },
];
export const HERO: Record<string, HeroDef> = Object.fromEntries(HEROES.map((h) => [h.id, h]));
