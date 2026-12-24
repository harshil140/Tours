/* Run state: economy, shop, inventory, wires, progression. Pure functions, no DOM. */
import { BOSSES, ENEMIES, ENEMY } from '../data/enemies';
import { HERO } from '../data/heroes';
import { ITEM, ITEMS, PRICE } from '../data/items';
import { RELIC, RELICS } from '../data/relics';
import { Battle } from './combat';
import { Rng, hashSeed } from './rng';
import type { BattleSetup, Mods, Placed, Rarity, Wire } from './types';

export const COLS = 5;
export const STORAGE = 4;
export const FIGHTS = 12;
export const HEARTS = 3;
/** Gold that gold-scaling items see in sandbox battles. */
export const SANDBOX_GOLD = 30;

export interface Offer { id: string; lvl: number; sold?: boolean }
export interface RunState {
  v: 1;
  seed: number;
  hero: string;
  fight: number; // 1..12
  attempt: number;
  hearts: number;
  gold: number;
  xp: number;
  rows: number;
  items: Placed[];
  wires: Wire[];
  maxWires: number;
  relics: string[];
  shop: Offer[];
  shops: number; // shops generated, for seeding
  rerolls: number;
  locked: boolean;
  spoolBought: number; // act in which a spool was last bought
  enemyId: string;
  elite: boolean;
  phase: 'shop' | 'reward' | 'over' | 'victory';
  rewards: string[];
  nextUid: number;
  sandbox?: boolean;
  totals: { damage: number; wins: number; losses: number; peakDps: number; activations: number; bestHit: number };
}

export const BASE_MODS: Mods = {
  maxHpPct: 0, maxHpFlat: 0, weaponInc: 0, crit: 0, critMult: 0, summonInc: 0, poisonInc: 0, burnInc: 0, shieldInc: 0, healInc: 0,
  startCharge: 0, freezeInc: 0, hops: 0, minInterval: 0, echoFirst: 0, startShieldPct: 0, overhealShield: 0, statusInc: 0, extraOutput: 0,
  chargeEvery: 0, startSkeleton: 0, reraise: 0, goldPerWin: 0, lifesteal: 0,
};

export function modsOf(r: RunState): Mods {
  const m = { ...BASE_MODS };
  const add = (p?: Partial<Mods>) => { for (const k in p) m[k as keyof Mods] += p[k as keyof Mods]!; };
  add(HERO[r.hero]?.mods);
  for (const id of r.relics) add(RELIC[id]?.mods);
  return m;
}
export const level = (r: RunState) => 1 + Math.floor(r.xp / 3);
export const maxHp = (r: RunState) => Math.round((110 + (level(r) - 1) * 42 + modsOf(r).maxHpFlat) * (1 + modsOf(r).maxHpPct / 100));
export const act = (fight: number) => Math.ceil(fight / 4);
export const isBoss = (fight: number) => fight % 4 === 0;

// ───────────── inventory ─────────────
export const size = (id: string) => ({ w: ITEM[id].w, h: ITEM[id].h });
export const onGrid = (r: RunState) => r.items.filter((i) => i.x >= 0);
export const stored = (r: RunState) => r.items.filter((i) => i.x < 0);

export function itemAt(r: RunState, x: number, y: number): Placed | undefined {
  return onGrid(r).find((i) => x >= i.x && x < i.x + ITEM[i.id].w && y >= i.y && y < i.y + ITEM[i.id].h);
}
export function blockers(r: RunState, id: string, x: number, y: number, ignore?: number): Placed[] | null {
  const { w, h } = size(id);
  if (x < 0 || y < 0 || x + w > COLS || y + h > r.rows) return null;
  return onGrid(r).filter((o) => o.uid !== ignore && x < o.x + ITEM[o.id].w && o.x < x + w && y < o.y + ITEM[o.id].h && o.y < y + h);
}
export function findSpot(r: RunState, id: string, ignore?: number): { x: number; y: number } | null {
  for (let y = 0; y < r.rows; y++) for (let x = 0; x < COLS; x++) if (blockers(r, id, x, y, ignore)?.length === 0) return { x, y };
  return null;
}

/** Move an item so its top-left is at (x,y); a single blocking item swaps into the old place. */
export function moveItem(r: RunState, uid: number, x: number, y: number): boolean {
  const it = r.items.find((i) => i.uid === uid);
  if (!it) return false;
  const { w, h } = size(it.id);
  x = Math.max(0, Math.min(x, COLS - w));
  y = Math.max(0, Math.min(y, r.rows - h));
  const hit = blockers(r, it.id, x, y, uid);
  if (!hit) return false;
  const old = { x: it.x, y: it.y };
  if (!hit.length) { it.x = x; it.y = y; return dropStoredWires(r); }
  const snapshot = hit.map((o) => ({ o, x: o.x, y: o.y }));
  it.x = x; it.y = y;
  let ok = true;
  for (const o of hit) {
    o.x = -1; o.y = -1;
  }
  for (const o of hit) {
    let spot = old.x >= 0 && blockers(r, o.id, old.x, old.y, o.uid)?.length === 0 ? old : findSpot(r, o.id, o.uid);
    if (!spot && old.x < 0 && stored(r).length <= STORAGE) spot = { x: -1, y: -1 };
    if (!spot) { ok = false; break; }
    o.x = spot.x; o.y = spot.y;
  }
  if (!ok) {
    for (const s of snapshot) { s.o.x = s.x; s.o.y = s.y; }
    it.x = old.x; it.y = old.y;
    return false;
  }
  return dropStoredWires(r);
}
export function toStorage(r: RunState, uid: number): boolean {
  const it = r.items.find((i) => i.uid === uid);
  if (!it || it.x < 0 || stored(r).length >= STORAGE) return false;
  it.x = -1; it.y = -1;
  return dropStoredWires(r);
}
function dropStoredWires(r: RunState): boolean {
  const live = new Set(onGrid(r).map((i) => i.uid));
  r.wires = r.wires.filter((w) => live.has(w.from) && live.has(w.to));
  return true;
}

// ───────────── wires ─────────────
export const outputsOf = (r: RunState, p: Placed): number => {
  const o = ITEM[p.id].outputs;
  const base = o === undefined ? 1 : typeof o === 'number' ? o : o[p.lvl - 1];
  return base + modsOf(r).extraOutput;
};
/** Connect from → to. Returns an explanation when it cannot. Replaces the oldest wire when the item's outputs are full. */
export function connect(r: RunState, from: number, to: number): string | null {
  const a = r.items.find((i) => i.uid === from), b = r.items.find((i) => i.uid === to);
  if (!a || !b || a.x < 0 || b.x < 0) return 'Both items must be on the grid.';
  if (from === to) return 'An item cannot wire to itself.';
  const same = r.wires.findIndex((w) => w.from === from && w.to === to);
  if (same >= 0) { r.wires.splice(same, 1); return null; }
  const mine = r.wires.filter((w) => w.from === from);
  if (mine.length >= outputsOf(r, a)) r.wires.splice(r.wires.indexOf(mine[0]), 1);
  else if (r.wires.length >= r.maxWires) return `All ${r.maxWires} wires are in use. Remove one first.`;
  r.wires.push({ from, to });
  return null;
}

// ───────────── items, buying, selling ─────────────
export const sellValue = (p: Placed) => Math.max(1, Math.floor((PRICE[ITEM[p.id].rarity] * [1, 2, 3][p.lvl - 1]) / 2));
export const price = (o: Offer) => PRICE[ITEM[o.id].rarity] * [1, 2, 3][o.lvl - 1];
export const forgeCost = (p: Placed) => Math.round(PRICE[ITEM[p.id].rarity] * (p.lvl === 1 ? 1.5 : 2.5));
export const mergeTarget = (r: RunState, o: Offer) => r.items.filter((i) => i.id === o.id && i.lvl < 3 && i.lvl >= o.lvl).sort((a, b) => a.lvl - b.lvl)[0];

export function addItem(r: RunState, id: string, lvl = 1): Placed | null {
  const spot = findSpot(r, id);
  if (!spot && stored(r).length >= STORAGE) return null;
  const p: Placed = { uid: r.nextUid++, id, lvl, x: spot?.x ?? -1, y: spot?.y ?? -1 };
  r.items.push(p);
  return p;
}
/** Buy a shop offer. `merge` upgrades an owned copy instead of placing a new item. */
export function buy(r: RunState, idx: number, merge: boolean): { error?: string; uid?: number } {
  const o = r.shop[idx];
  if (!o || o.sold) return { error: 'Sold out.' };
  if (r.gold < price(o)) return { error: 'Not enough gold.' };
  let uid: number;
  const t = merge ? mergeTarget(r, o) : undefined;
  if (t) { t.lvl++; uid = t.uid; }
  else {
    const p = addItem(r, o.id, o.lvl);
    if (!p) return { error: 'No room: sell or move something first.' };
    uid = p.uid;
  }
  r.gold -= price(o);
  o.sold = true;
  return { uid };
}
export function sell(r: RunState, uid: number) {
  const i = r.items.findIndex((x) => x.uid === uid);
  if (i < 0) return;
  r.gold += sellValue(r.items[i]);
  r.items.splice(i, 1);
  dropStoredWires(r);
}
export function forge(r: RunState, uid: number): string | null {
  const p = r.items.find((x) => x.uid === uid);
  if (!p || p.lvl >= 3) return 'Already at maximum level.';
  if (r.gold < forgeCost(p)) return 'Not enough gold.';
  r.gold -= forgeCost(p);
  p.lvl++;
  return null;
}

// ───────────── shop ─────────────
const ODDS: Record<number, Record<Rarity, number>> = {
  1: { common: 62, uncommon: 32, rare: 6, legendary: 0 },
  2: { common: 36, uncommon: 40, rare: 20, legendary: 4 },
  3: { common: 24, uncommon: 36, rare: 30, legendary: 10 },
};
export function rollShop(r: RunState) {
  const rng = new Rng(hashSeed(r.seed, 17, r.shops++));
  const hero = HERO[r.hero];
  const odds = ODDS[act(r.fight)];
  const n = 5;
  const offers: Offer[] = [];
  while (offers.length < n) {
    let roll = rng.next() * 100;
    let rarity: Rarity = 'common';
    for (const k of Object.keys(odds) as Rarity[]) { if (roll < odds[k]) { rarity = k; break; } roll -= odds[k]; }
    const pool: string[] = [];
    for (const d of ITEMS) {
      if (d.rarity !== rarity || offers.some((o) => o.id === d.id)) continue;
      // Gentle weighting: hero leanings and copies you own show up a bit more often.
      const w = 2 + (hero?.leans.includes(d.id) ? 1 : 0) + (r.items.some((i) => i.id === d.id && i.lvl < 3) ? 1 : 0);
      for (let k = 0; k < w; k++) pool.push(d.id);
    }
    if (!pool.length) continue;
    const lvl = act(r.fight) === 3 && rng.next() < 0.18 ? 2 : 1;
    offers.push({ id: rng.pick(pool), lvl });
  }
  r.shop = offers;
}
export const rerollCost = (r: RunState) => (level(r) >= 3 && r.rerolls === 0 ? 0 : r.rerolls + (level(r) >= 3 ? 0 : 1));
export function reroll(r: RunState): boolean {
  const c = rerollCost(r);
  if (r.gold < c) return false;
  r.gold -= c;
  r.rerolls++;
  r.locked = false;
  rollShop(r);
  return true;
}
export const SPOOL_COST = 10;
export function buySpool(r: RunState): boolean {
  if (r.spoolBought >= act(r.fight) || r.gold < SPOOL_COST) return false;
  r.gold -= SPOOL_COST;
  r.spoolBought = act(r.fight);
  r.maxWires++;
  return true;
}

// ───────────── fights ─────────────
export function pickEnemy(r: RunState) {
  if (isBoss(r.fight)) { r.enemyId = BOSSES[act(r.fight) - 1]; r.elite = false; return; }
  const rng = new Rng(hashSeed(r.seed, 29, r.fight));
  const tier = act(r.fight);
  if (r.fight === 1) { r.enemyId = 'goblin'; return; }
  const pool = ENEMIES.filter((e) => !e.boss && (e.tier === tier || (e.tier === tier - 1 && rng.next() < 0.25)) && e.id !== r.enemyId);
  r.enemyId = rng.pick(pool).id;
  r.elite = false;
}

export function setupBattle(r: RunState): BattleSetup {
  return {
    seed: hashSeed(r.seed, 41, r.fight, r.attempt),
    items: r.items.map((i) => ({ ...i })),
    wires: r.wires.map((w) => ({ ...w })),
    maxHp: maxHp(r), gold: r.sandbox ? SANDBOX_GOLD : r.gold, mods: modsOf(r),
    enemy: ENEMY[r.enemyId], fight: r.fight, elite: r.elite,
  };
}

export interface Outcome { win: boolean; gold: number; earned: number; xp: number; heartLost: boolean }

/** Apply a finished battle to the run and move to the next phase. */
export function finishBattle(r: RunState, b: Battle): Outcome {
  const win = b.win;
  const boss = isBoss(r.fight);
  const gold = win ? 6 + Math.floor(r.fight / 2) + (r.elite ? 5 : 0) + (boss ? 5 : 0) + modsOf(r).goldPerWin : 5 + Math.floor(r.fight / 3);
  const xp = win ? (r.elite || boss ? 4 : 3) : 2;
  r.gold += gold + b.goldEarned;
  r.xp += xp;
  r.totals.damage += b.totals.damage;
  r.totals.activations += b.totals.activations;
  r.totals.peakDps = Math.max(r.totals.peakDps, b.peakDps);
  for (const [uid, g] of Object.entries(b.grown)) {
    const it = r.items.find((i) => i.uid === Number(uid));
    if (it) it.grown = (it.grown ?? 0) + g;
  }
  const out: Outcome = { win, gold, earned: b.goldEarned, xp, heartLost: !win };
  if (!win) {
    r.totals.losses++;
    r.hearts--;
    r.attempt++;
    if (r.hearts <= 0) r.phase = 'over';
    else { r.phase = 'shop'; newVisit(r); }
    return out;
  }
  r.totals.wins++;
  if (r.fight >= FIGHTS) { r.phase = 'victory'; return out; }
  if (boss) { r.maxWires++; r.rows = 4; r.hearts = Math.min(HEARTS, r.hearts + 1); }
  r.phase = 'reward';
  r.rewards = rollRewards(r);
  r.fight++;
  r.attempt = 0;
  return out;
}

export function rollRewards(r: RunState): string[] {
  const rng = new Rng(hashSeed(r.seed, 53, r.fight, r.elite ? 1 : 0));
  const pool: string[] = [];
  for (const x of RELICS) {
    if (x.unique && r.relics.includes(x.id)) continue;
    for (let i = 0; i < Math.round((x.weight ?? 1) * 5); i++) pool.push(x.id);
  }
  const out: string[] = [];
  while (out.length < 3) { const id = rng.pick(pool); if (!out.includes(id)) out.push(id); }
  return out;
}

export function takeReward(r: RunState, id: string) {
  const rel = RELIC[id];
  r.relics.push(id);
  if (rel.now?.gold) r.gold += rel.now.gold;
  if (rel.now?.wires) r.maxWires += rel.now.wires;
  if (rel.now?.upgrade) {
    const rng = new Rng(hashSeed(r.seed, 61, r.fight));
    const up = onGrid(r).filter((i) => i.lvl < 3);
    if (up.length) rng.pick(up).lvl++;
  }
  r.rewards = [];
  r.phase = 'shop';
  newVisit(r);
}

function newVisit(r: RunState) {
  r.rerolls = 0;
  if (!r.locked) rollShop(r);
  else {
    // A locked shop keeps unsold offers and refills the sold slots.
    const keep = r.shop.filter((o) => !o.sold);
    rollShop(r);
    r.shop.splice(0, keep.length, ...keep);
    r.locked = false;
  }
  pickEnemy(r);
}

export function newRun(heroId: string, seed: number): RunState {
  const hero = HERO[heroId];
  const r: RunState = {
    v: 1, seed, hero: heroId, fight: 1, attempt: 0, hearts: HEARTS, gold: hero.gold, xp: 0, rows: 3,
    items: [], wires: [], maxWires: 3, relics: [], shop: [], shops: 0, rerolls: 0, locked: false, spoolBought: 0,
    enemyId: 'goblin', elite: false, phase: 'shop', rewards: [], nextUid: 1,
    totals: { damage: 0, wins: 0, losses: 0, peakDps: 0, activations: 0, bestHit: 0 },
  };
  for (const s of hero.start) r.items.push({ uid: r.nextUid++, id: s.id, lvl: 1, x: s.x, y: s.y });
  rollShop(r);
  pickEnemy(r);
  return r;
}
