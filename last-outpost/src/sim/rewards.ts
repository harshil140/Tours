import type { Card, Rarity } from '../core/types';
import type { Rng } from '../core/rng';
import { CARDS, CARD_BY_ID } from '../data/cards';
import { RARITY_ORDER, RARITY_TABLE } from '../data/balance';

export interface OfferContext {
  wave: number; owned: Record<string, number>;
  troops: Set<string>; towers: Set<string>; baseHurt: boolean;
}

export function rarityWeights(wave: number): number[] {
  return RARITY_TABLE.find((r) => wave <= r[0])!.slice(1);
}
export function rollRarity(wave: number, rng: Rng): Rarity {
  const w = rarityWeights(wave);
  return rng.weighted(RARITY_ORDER, (r) => w[RARITY_ORDER.indexOf(r)]);
}

export function eligible(card: Card, ctx: OfferContext): boolean {
  if ((ctx.owned[card.id] ?? 0) >= card.maxStacks) return false;
  if (card.id === 'repairs' && !ctx.baseHurt) return false;
  if (card.needs) {
    return card.needs.some((n) => ctx.troops.has(n) || ctx.towers.has(n)
      || (n === 'summon' && (!!ctx.owned.grave_call || !!ctx.owned.legion)));
  }
  return true;
}

/** Light nudge toward cards sharing themes with the build, never enough to guarantee them. */
function affinity(card: Card, themes: Record<string, number>): number {
  let bonus = 0;
  for (const t of card.tags) bonus += Math.min(3, themes[t] ?? 0);
  return 1 + Math.min(1.2, bonus * 0.15);
}

export function rollOffer(ctx: OfferContext, rng: Rng, exclude: string[] = []): string[] {
  const themes: Record<string, number> = {};
  for (const [id, n] of Object.entries(ctx.owned)) for (const t of CARD_BY_ID[id]?.tags ?? []) themes[t] = (themes[t] ?? 0) + n;
  const picked: string[] = [];
  while (picked.length < 3) {
    const rarity = rollRarity(ctx.wave, rng);
    let idx = RARITY_ORDER.indexOf(rarity);
    let pool: Card[] = [];
    // Fall back to lower (then higher) rarities if a tier is exhausted.
    for (const i of [idx, idx - 1, idx - 2, idx - 3, idx - 4, idx + 1, idx + 2, idx + 3, idx + 4]) {
      if (i < 0 || i >= RARITY_ORDER.length) continue;
      pool = CARDS.filter((c) => c.rarity === RARITY_ORDER[i] && !picked.includes(c.id) && !exclude.includes(c.id) && eligible(c, ctx));
      if (pool.length) break;
    }
    if (!pool.length) break;
    picked.push(rng.weighted(pool, (c) => affinity(c, themes)).id);
  }
  return picked;
}
