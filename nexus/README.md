# Nexus — The Synergy Engine

A mobile-first roguelike auto-battler. Buy items, place them on a grid, wire them into feedback loops and watch them fight.

**Play:** open `dist/nexus.html` in any phone or desktop browser. It is one self-contained file, works offline and saves to `localStorage`.

## Commands

```bash
npm install
npm run build      # -> dist/nexus.html
npm run typecheck
npm test           # engine tests
npm run balance    # auto-players run full games (N=8 runs per hero; V=1 for fight-by-fight)
npm run e2e        # touch tests at 360/390/430px (needs Playwright; set PLAYWRIGHT to its path)
npm run docs       # regenerate ITEMS.md
```

## Architecture

```
src/data/     items, enemies, heroes, relics — plain data
src/engine/   combat.ts (deterministic simulation), run.ts (shop, inventory, wires, progression),
              wiring.ts (which wires do anything), rng.ts, types.ts — no DOM
src/ui/       app.ts (screens), prep.ts (shop/grid/sandbox), fight.ts (playback, report), icons, audio
tools/        bot.ts + balance.ts (auto-play), gen-items.ts
```

- **Data-driven items.** An item is a list of abilities: a *trigger* (`use`, `link:crit`, `summonDeath`, `overheal`…), optional conditions (`every`, `chance`, `icd`, `min` level, `once`) and *effects* with a target and optional scaling (`per: gold | shield | souls | amount …`). A new item is one entry in `data/items.ts` plus an icon.
- **Deterministic.** Fixed 0.05s tick, seeded RNG, items processed in grid order. The UI only reads engine state and a queue of visual events, so the same engine runs headless for tests, the sandbox and balancing.
- **Loop safety.** Reactions are queued rather than recursive; an item reacts once per chain; abilities have internal cooldowns; items have a minimum activation interval; each tick has an event budget; repeated freezes weaken; an Aether Storm ends long fights. Loops that run through time (charge → attack → crit → charge) are allowed on purpose.

## Sandbox

Title → **Sandbox**: add any item at any level, wire freely, pick hero, relics, enemy and fight scaling, watch the fight or **Simulate** 25 seeded battles and read the log. Gold-scaling items see 30 gold there.

## Known limitations

- Balance comes from auto-players, not people. Their win rate (roughly 25–100% depending on hero and skill of the bot) is a starting point only.
- Level 2 raises numbers; only level 3 changes behaviour. Items cannot be rotated.
- A run is saved between fights. Reloading mid-fight returns you to the shop, and the same build replays the same fight.
- Saves live in one browser and do not sync between devices.
- Sound is a few synthesized effects; there is no music.
- Tested in Chromium with touch emulation, not on physical iOS or Android devices.

## Ideas for later

Item rotation, a run seed you can share, daily challenge, item codex with discovered combos, more bosses and hero-specific items, per-wire replay highlighting, haptics.
