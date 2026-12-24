import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { LIMITS, RARITY_ORDER } from '../src/data/balance';
import { CARDS, CARD_BY_ID } from '../src/data/cards';
import { ENEMIES } from '../src/data/enemies';
import { generateWave } from '../src/data/waves';
import { HUT, SPAWNS } from '../src/data/map';
import { flowDir } from '../src/sim/flow';
import { playRun, playStep, type Strategy } from '../src/sim/bot';
import type { Source } from '../src/sim/model';
import { rarityWeights, rollOffer, rollRarity, type OfferContext } from '../src/sim/rewards';
import { World } from '../src/sim/world';

const source = (w: World, key: Source['key'] = 'infantry'): Source =>
  ({ key, tags: ['all', 'troop', 'infantry', 'melee'], depth: 0, chain: { n: 1 }, stats: w.statsOf(w.troops[0]).stats, shares: [] });

/** A world mid-battle with no scheduled spawns, so tests control every enemy. */
function arena(seed = 1, cards: string[] = []) {
  const w = new World(seed);
  for (const c of cards) w.takeCard(c);
  w.pendingTower = null;
  w.startWave();
  w.plan.spawns = [{ time: 1e9, kind: 'undead', lane: 'north' }];
  return w;
}
const enemy = (w: World, kind: keyof typeof ENEMIES = 'undead', x = 360, y = 100, hp = 1) =>
  w.spawnEnemy(kind, 'north', hp, { x, y })!;

describe('combat', () => {
  it('applies resistances and armour, with a floor', () => {
    const w = arena();
    const a = enemy(w, 'armoured');
    // 40 physical: 30% resisted = 28, minus 4 armour = 24
    expect(w.damage(a, 40, 'physical', source(w), false)).toBeCloseTo(24);
    // lightning is a weakness and ignores armour
    expect(w.damage(a, 40, 'lightning', source(w), false)).toBeCloseTo(52);
    // armour can never remove more than 70%
    expect(w.damage(a, 2, 'physical', source(w), false)).toBeCloseTo(Math.max(1.4 * 0.3, 1.4 - 4));
  });

  it('rejects invalid damage values', () => {
    const w = arena();
    const e = enemy(w);
    for (const bad of [NaN, Infinity, -5, 0]) expect(w.damage(e, bad, 'physical', source(w), false)).toBe(0);
    expect(e.hp).toBe(e.maxHp);
  });

  it('credits bonus damage to the card that caused it', () => {
    const w = arena(1, ['shatter']);
    const e = enemy(w, 'brute');
    e.frozenUntil = w.time + 5;
    const dealt = w.damage(e, 100, 'fire', source(w), false);
    expect(dealt).toBeCloseTo(160);
    expect(w.stats.byPerk.shatter).toBeCloseTo(60);
  });

  it('scales with living troops', () => {
    const w = arena();
    const base = w.statsOf(w.troops[0]).stats.damage;
    w.takeCard('shared_strength');
    const n = w.troops.length;
    expect(w.statsOf(w.troops[0]).stats.damage).toBeCloseTo(base * (1 + 0.02 * n));
  });

  it('enemies always find a route to the outpost around terrain', () => {
    for (const s of Object.values(SPAWNS)) for (const [sx, sy] of [[s.x1, s.y1], [s.x2, s.y2]]) {
      let x = sx, y = sy;
      const d = { x: 0, y: 0 };
      for (let i = 0; i < 2000 && Math.hypot(x - HUT.x, y - HUT.y) > 80; i++) { flowDir(x, y, d); x += d.x * 4; y += d.y * 4; }
      expect(Math.hypot(x - HUT.x, y - HUT.y), `from ${sx},${sy}`).toBeLessThanOrEqual(80);
    }
  });
});

describe('cards', () => {
  it('has 60-80 uniquely named cards', () => {
    expect(CARDS.length).toBeGreaterThanOrEqual(60);
    expect(CARDS.length).toBeLessThanOrEqual(80);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length);
    expect(new Set(CARDS.map((c) => c.name)).size).toBe(CARDS.length);
  });

  it('every card changes something mechanical', () => {
    for (const c of CARDS) {
      expect(!!(c.grants?.length || c.mods?.length || c.scaling?.length || c.triggers?.length || c.flags), c.id).toBe(true);
      const w = new World(3);
      const hurt = w.baseMaxHp / 2;
      w.baseHp = hurt;
      w.takeCard(c.id);
      expect(w.build.owned[c.id]).toBe(1);
      for (const t of w.troops) for (const v of Object.values(w.statsOf(t).stats)) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('applies stat, recruit, tower and base effects', () => {
    const w = new World(5);
    const infantry = () => w.troops.find((t) => t.kind === 'infantry' && !t.champion)!;
    const before = w.statsOf(infantry()).stats.damage;
    w.takeCard('sharpened');
    expect(w.statsOf(infantry()).stats.damage).toBeCloseTo(before * 1.25);
    const n = w.roster.length;
    w.takeCard('reinforcements');
    expect(w.roster.length).toBe(n + 3);
    w.takeCard('walls');
    expect(w.baseMaxHp).toBe(1500);
    w.takeCard('tower_frost');
    expect(w.pendingTower).toBe('frost');
    expect(w.startWave()).toBe(false); // must place first
    expect(w.placementAction(7)).toBe('replace');
    expect(w.placeTower(0)).toBe(true);
    w.takeCard('tower_frost');
    expect(w.placementAction(0)).toBe('upgrade');
    w.placeTower(0);
    expect(w.towerAt(0)!.level).toBe(2);
    w.takeCard('tower_cannon');
    w.placeTower(0);
    expect(w.towerAt(0)).toMatchObject({ kind: 'cannon', level: 2 }); // replacement keeps the level
    w.takeCard('chosen');
    expect(w.troops.some((t) => t.champion && t.maxHp > 500)).toBe(true);
  });

  it('frost, lightning, explosion, resurrection and summon triggers fire', () => {
    const kill = (w: World, e: ReturnType<typeof enemy>) => w.damage(e, 1e6, 'fire', source(w), false);
    const run = (w: World, s = 1) => { for (let i = 0; i < s * 30; i++) w.step(); };

    const frost = arena(2, ['frozen_grave']);
    const a = enemy(frost, 'undead', 100, 100), b = enemy(frost, 'brute', 120, 100);
    frost.freeze(a, 1, source(frost));
    kill(frost, a);
    run(frost, 0.3);
    expect(b.hp).toBeLessThan(b.maxHp);
    expect(b.frozenUntil).toBeGreaterThan(0);

    const boom = arena(2, ['death_burst']);
    const near = enemy(boom, 'brute', boom.troops[0].x + 40, boom.troops[0].y);
    boom.hurtTroop(boom.troops[0], 1e6);
    run(boom, 0.2);
    expect(boom.stats.byPerk.death_burst).toBeGreaterThan(0);
    expect(near.hp).toBeLessThan(near.maxHp);

    const rez = arena(4, ['undying', 'second_wind', 'undying']);
    for (const t of rez.troops.slice()) rez.hurtTroop(t, 1e6);
    enemy(rez, 'brute', 100, 50);
    run(rez, 1.2);
    expect(rez.stats.resurrections).toBeGreaterThan(0);

    const legion = arena(2, ['legion']);
    for (let i = 0; i < 8; i++) kill(legion, enemy(legion, 'undead', 100 + i * 50, 80));
    run(legion, 0.2);
    expect(legion.stats.summons).toBe(1);
  });
});

describe('rarity and offers', () => {
  it('matches the specified probability table', () => {
    for (const wave of [1, 4, 7, 10, 13]) {
      const rng = new Rng(wave * 99);
      const counts = Object.fromEntries(RARITY_ORDER.map((r) => [r, 0]));
      const N = 40000;
      for (let i = 0; i < N; i++) counts[rollRarity(wave, rng)]++;
      rarityWeights(wave).forEach((pct, i) => expect(Math.abs(counts[RARITY_ORDER[i]] / N - pct / 100)).toBeLessThan(0.01));
    }
    expect(rarityWeights(1)).toEqual([45, 35, 15, 4, 1]);
    expect(rarityWeights(14)).toEqual([5, 15, 30, 32, 18]);
  });

  it('offers three distinct, usable cards', () => {
    const ctx: OfferContext = { wave: 9, owned: { undying: 1 }, troops: new Set(['infantry']), towers: new Set(['arrow']), baseHurt: false };
    const rng = new Rng(11);
    for (let i = 0; i < 2000; i++) {
      const offer = rollOffer(ctx, rng);
      expect(new Set(offer).size).toBe(3);
      for (const id of offer) {
        expect(id).not.toBe('undying'); // at max stacks
        expect(id).not.toBe('repairs');
        const needs = CARD_BY_ID[id].needs as string[] | undefined;
        if (needs) expect(needs.some((n) => n === 'infantry' || n === 'arrow'), id).toBe(true);
      }
    }
  });

  it('allows exactly one reroll per run', () => {
    const w = new World(8);
    w.phase = 'reward'; w.offer = rollOffer(w.offerContext(), w.rng);
    expect(w.reroll()).toBe(true);
    expect(w.reroll()).toBe(false);
  });
});

describe('safeguards', () => {
  const EVERYTHING = ['eternal_storm', 'conductive', 'chain_reaction', 'frozen_grave', 'absolute_zero', 'wildfire', 'explosive_ammo',
    'mirror', 'death_burst', 'undying', 'phoenix', 'legion', 'grave_call', 'overload', 'storm_arrows', 'living_fortress', 'horde', 'static', 'medic', 'bloodlust'];

  it('keeps an extreme synergy build bounded and finite', () => {
    const w = arena(13, [...EVERYTHING, ...EVERYTHING, 'warband', 'warband', 'warband', 'warband', 'arcane_circle', 'arcane_circle']);
    let spawned = 0;
    for (let i = 0; i < 900; i++) {
      while (spawned < 500 && w.enemies.length < 150) enemy(w, (['undead', 'swarm', 'brute'] as const)[spawned++ % 3], 100 + (spawned * 37) % 520, 100 + (spawned * 53) % 1000, 3);
      w.step();
      expect(w.procs).toBeLessThanOrEqual(LIMITS.procsPerTick);
      expect(w.queue.length).toBeLessThan(600);
      expect(w.projectiles.length).toBeLessThanOrEqual(LIMITS.projectiles + 10);
      expect(w.enemies.length).toBeLessThanOrEqual(LIMITS.enemies);
      expect(w.troops.filter((t) => t.summonUntil).length).toBeLessThanOrEqual(LIMITS.summons);
      expect(Number.isFinite(w.baseHp)).toBe(true);
      w.fx.length = 0;
      if (w.phase !== 'battle') break;
    }
    expect(w.stats.kills).toBeGreaterThan(300);
    expect(Number.isFinite(w.stats.damage)).toBe(true);
    expect(w.stats.largestChain).toBeGreaterThan(3);
  }, 30000);

  it('proc chains stop at the depth limit', () => {
    const w = arena(1, ['eternal_storm', 'eternal_storm']);
    const e = enemy(w, 'brute', 300, 300, 1e6);
    w.damage(e, 10, 'lightning', { ...source(w), depth: LIMITS.procDepth }, false);
    expect(w.procs).toBe(0);
  });
});

describe('runs', () => {
  it('is reproducible from a seed', () => {
    const a = playRun(new World(77), 'balanced', 6), b = playRun(new World(77), 'balanced', 6);
    expect(a.baseHp).toBe(b.baseHp);
    expect(a.stats).toEqual(b.stats);
    expect(generateWave(8, new Rng(5))).toEqual(generateWave(8, new Rng(5)));
  });

  it('saves and restores between waves with identical continuation', () => {
    const a = playRun(new World(21), 'balanced', 4);
    const b = World.load(JSON.parse(JSON.stringify(a.save())));
    expect(b.wave).toBe(a.wave);
    expect(b.build.owned).toEqual(a.build.owned);
    expect(b.roster).toEqual(a.roster);
    expect(b.rng.state).toBe(a.rng.state);
    playRun(a, 'balanced', 7); playRun(b, 'balanced', 7);
    expect(b.wave).toBe(a.wave);
    expect(b.stats.cards).toEqual(a.stats.cards);
  });

  it('can be lost', () => {
    const w = new World(4);
    w.towers = []; w.roster = [];
    for (let i = 0; i < 20000 && w.phase !== 'over'; i++) {
      if (w.phase === 'prep') w.startWave();
      else if (w.phase === 'reward') { w.pendingTower = null; w.chooseCard(w.offer[0]); w.towers = []; w.roster = []; w.pendingTower = null; }
      else w.step();
    }
    expect(w.phase).toBe('over');
    expect(w.baseHp).toBe(0);
  });

  it('completes all 15 waves and continues into endless', () => {
    let won: World | undefined;
    const strategies: Strategy[] = ['balanced', 'summon', 'frost', 'horde'];
    for (let seed = 1; seed < 60 && !won; seed++) {
      const w = playRun(new World(seed * 31), strategies[seed % 4]);
      if (w.phase === 'victory') won = w;
    }
    expect(won).toBeDefined();
    expect(won!.wave).toBe(15);
    expect(won!.stats.cards.length).toBe(14); // one card after each wave but the last
    won!.continueEndless();
    expect(won!.phase).toBe('reward');
    won!.chooseCard(won!.offer[0]);
    expect(won!.wave).toBe(16);
    playStep(won!, 'balanced');
    expect(won!.phase).toBe('battle');
  }, 60000);
});

describe('troop commands', () => {
  const posted = (w: World) => w.troops.filter((t) => t.order);

  it('sends only the number asked, prefers unordered troops, and holds the post', () => {
    const w = new World(7);
    expect(w.command('infantry', 2, 360, 500)).toBe(0); // only during battle
    w.startWave();
    expect(w.command('infantry', 2, 200, 500)).toBe(2);
    const first = posted(w).map((t) => t.id);
    expect(w.command('infantry', 2, 520, 700)).toBe(2);
    expect(posted(w).length).toBe(4);
    expect(posted(w).filter((t) => first.includes(t.id)).every((t) => t.order!.gx === 200)).toBe(true);
    for (let i = 0; i < 150; i++) w.step();
    for (const t of posted(w).filter((t) => first.includes(t.id) && t.alive))
      expect(Math.hypot(t.x - 200, t.y - 500)).toBeLessThan(200);
    w.recall();
    expect(posted(w).length).toBe(0);
  });

  it('pulls troops out of a fight', () => {
    const w = new World(7);
    w.startWave();
    const engaged = () => w.troops.some((t) => t.alive && w.enemies.some((e) => Math.hypot(e.x - t.x, e.y - t.y) < 40));
    for (let i = 0; i < 1800 && !engaged(); i++) w.step();
    for (let i = 0; i < 30; i++) w.step();
    expect(engaged()).toBe(true);
    const start = new Map(w.troops.filter((t) => t.alive).map((t) => [t.id, Math.hypot(t.x - 360, t.y - 900)]));
    w.command('all', 99, 360, 900);
    for (let i = 0; i < 45; i++) w.step();
    for (const t of w.troops.filter((t) => t.alive && start.get(t.id)! > 150))
      expect(start.get(t.id)! - Math.hypot(t.x - 360, t.y - 900)).toBeGreaterThan(50);
  });
});
