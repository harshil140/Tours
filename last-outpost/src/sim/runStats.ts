export interface RunStats {
  kills: number; damage: number; byTroop: Record<string, number>; byTower: Record<string, number>;
  byPerk: Record<string, number>; perkHeal: Record<string, number>; baseDamage: number;
  largestCrit: number; largestChain: number; resurrections: number; summons: number;
  troopsLost: number; cards: string[]; time: number;
}
export const emptyStats = (): RunStats => ({
  kills: 0, damage: 0, byTroop: {}, byTower: {}, byPerk: {}, perkHeal: {}, baseDamage: 0,
  largestCrit: 0, largestChain: 0, resurrections: 0, summons: 0, troopsLost: 0, cards: [], time: 0,
});
export const bump = (rec: Record<string, number>, key: string, v: number) => { rec[key] = (rec[key] ?? 0) + v; };
export const top = (rec: Record<string, number>, n = 1) =>
  Object.entries(rec).sort((a, b) => b[1] - a[1]).slice(0, n);

/** Named combinations: reported when every group has at least one card in the build. */
export const COMBOS: { name: string; groups: string[][] }[] = [
  { name: 'Immortal Army', groups: [['undying', 'second_wind', 'phoenix'], ['death_burst', 'phoenix']] },
  { name: 'Thunderstorm', groups: [['conductive', 'static', 'storm_arrows', 'eternal_storm', 'tower_lightning'], ['overload', 'eternal_storm', 'tesla', 'keen_eye']] },
  { name: 'Endless Horde', groups: [['horde', 'legion', 'warband', 'grave_call'], ['shared_strength', 'war_banner', 'horde']] },
  { name: 'Absolute Zero', groups: [['absolute_zero', 'deep_winter', 'permafrost', 'rime_bolts', 'frost_edge'], ['shatter', 'frozen_grave', 'absolute_zero']] },
  { name: 'One-Man Army', groups: [['chosen', 'few_proud'], ['vampiric', 'cleave', 'elite_inf', 'bloodlust']] },
  { name: 'Living Fortress', groups: [['living_fortress'], ['masonry', 'engineers', 'volley', 'big_powder', 'tower_crit']] },
];
export function findCombos(stats: RunStats, owned: Record<string, number>) {
  return COMBOS.filter((c) => c.groups.every((g) => g.some((id) => owned[id])))
    .map((c) => ({ name: c.name, damage: [...new Set(c.groups.flat())].reduce((s, id) => s + (stats.byPerk[id] ?? 0), 0) }))
    .sort((a, b) => b.damage - a.damage);
}
