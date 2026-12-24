# The Last Outpost

A mobile-first roguelike base-defence game. Hold a medieval outpost against 15 waves of undead,
pick one of three cards after each wave, and combine them into something unreasonable.

## Run it

```sh
npm install
npm run dev        # development server
npm run build      # type-check and build into dist/
npm run preview    # serve the production build
```

`dist/` is a static site: put it on any static host. Over HTTPS it installs as an app and plays offline.

## How to play

- Built for a phone held upright; it also works sideways and on desktop.
- **Preparation:** tap a squad banner then tap the ground, or drag it. Tap a tower, then another slot, to move it.
- **New tower cards:** tap a glowing slot. The same type upgrades; a different type replaces (tap twice) and keeps the level.
- **Battle:** fighting is automatic. Pause and 2x speed are in the HUD (keys: Space, F, Esc).
- **Waves 5, 10 and 15** bring bosses. Red rings show where their attacks will land.

## Checks

```sh
npm test               # combat maths, cards, rarity odds, proc safeguards, save/restore
npm run simulate -- 24 # balance: autoplayer win rates per build style (a few minutes)
npm run e2e            # build first; drives the game on an emulated phone (needs Playwright + Chromium)
```

`e2e` uses a globally available Playwright; it is not a project dependency.

## Layout

| Path | Contents |
| --- | --- |
| `src/data/` | Cards, units, towers, enemies, waves, map and balance numbers |
| `src/sim/` | Deterministic, seeded simulation with no rendering: combat, synergy engine, rewards, bosses, autoplayer |
| `src/render/` | Phaser scene, vector art (from the design style frame) and pooled effects |
| `src/audio/` | Synthesised sound and music (no audio files) |
| `src/ui/` | HUD, card selection, menus and results (DOM) |
| `src/save/` | localStorage settings, run save, history |

**Adding a card:** add one entry to `src/data/cards.ts`. Cards are built from `grants`, stat `mods`,
live `scaling`, event `triggers` (with reusable effects) and named `flags`.

**Proc safeguards** (`LIMITS` in `src/data/balance.ts`): depth limit, chance falloff per depth,
per-tick budgets, internal cooldowns and caps on units, enemies, projectiles and particles.

## Commanding troops
During a wave, pick a squad in the bottom bar, set how many to send (−, +, Half, All), then tap the
ground. You can also drag any soldier to move that squad. They break off fighting, march there and hold until the wave ends. **Recall** sends everyone back to their banners.
