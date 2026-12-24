import type { Card, CountSource, Stats, Tag, Trigger } from '../core/types';
import { CARD_BY_ID } from '../data/cards';

export interface LiveTrigger { card: string; def: Trigger; stacks: number; count: number; readyAt: number; fired: number }

/** Everything derived from the owned cards. Rebuilt whenever a card is taken. */
export class Build {
  owned: Record<string, number> = {};
  triggers: LiveTrigger[] = [];
  private flagCache: Record<string, number> = {};

  add(id: string) {
    this.owned[id] = (this.owned[id] ?? 0) + 1;
    this.refresh();
  }
  load(owned: Record<string, number>) { this.owned = { ...owned }; this.refresh(); }

  private refresh() {
    this.flagCache = {};
    this.triggers = [];
    for (const [id, stacks] of Object.entries(this.owned)) {
      const card = CARD_BY_ID[id];
      if (!card) continue;
      for (const [k, v] of Object.entries(card.flags ?? {})) this.flagCache[k] = (this.flagCache[k] ?? 0) + v * stacks;
      for (const def of card.triggers ?? []) this.triggers.push({ card: id, def, stacks, count: 0, readyAt: 0, fired: 0 });
    }
  }
  flag(name: string): number { return this.flagCache[name] ?? 0; }
  flagCard(name: string): string | undefined {
    return Object.keys(this.owned).find((id) => CARD_BY_ID[id]?.flags?.[name]);
  }
  cards(): [Card, number][] { return Object.entries(this.owned).map(([id, n]) => [CARD_BY_ID[id], n]); }

  /**
   * Resolve final stats for a tag set. Also returns, per card, the fraction of damage
   * that card is responsible for, so the results screen can credit it accurately.
   */
  resolve(base: Stats, tags: Tag[], counts: Record<CountSource, number>): { stats: Stats; shares: [string, number][] } {
    const stats = { ...base };
    const muls: Partial<Record<keyof Stats, number>> = {};
    const dmgBy: [string, number][] = [];
    const scales: { card: string; stat: 'damage' | 'attackSpeed'; f: number }[] = [];
    for (const [id, stacks] of Object.entries(this.owned)) {
      const card = CARD_BY_ID[id];
      if (!card) continue;
      for (const m of card.mods ?? []) {
        if (!tags.includes(m.tag)) continue;
        if (m.add) stats[m.stat] += m.add * stacks;
        if (m.mul) {
          muls[m.stat] = (muls[m.stat] ?? 0) + m.mul * stacks;
          if (m.stat === 'damage') dmgBy.push([id, m.mul * stacks]);
        }
      }
      for (const s of card.scaling ?? []) {
        if (!tags.includes(s.tag) || s.per === 'nearbyTroop') continue;
        const n = Math.min(counts[s.per], s.max ?? Infinity);
        scales.push({ card: id, stat: s.stat, f: 1 + s.mul * stacks * n });
      }
    }
    for (const [k, v] of Object.entries(muls)) stats[k as keyof Stats] *= 1 + v!;
    const shares: [string, number][] = dmgBy.map(([id, v]) => [id, v / (1 + (muls.damage ?? 0))]);
    for (const s of scales) {
      stats[s.stat] *= s.f;
      if (s.stat === 'damage' && s.f > 1) shares.push([s.card, 1 - 1 / s.f]);
    }
    if (tags.includes('troop') && this.owned.few_proud) {
      const f = 1 + Math.max(0, this.flag('fewProud') - 0.03 * counts.activeTroop);
      stats.damage *= f; stats.maxHp *= f;
      if (f > 1) shares.push(['few_proud', 1 - 1 / f]);
    }
    stats.crit = Math.min(1, stats.crit);
    return { stats, shares };
  }
}
