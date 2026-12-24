# One More Wave

A mobile-first strategy roguelike: place towers, link them, mutate them, and build a combat engine that survives twenty waves (then keep going).

## Play
Open `index.html` in any modern browser (Android Chrome or desktop). It is one self-contained file: no server, no downloads, no accounts. Progress is saved in the browser. Pick one of seven commanders and seven battlefields, or take the Daily Challenge (same map, commander and seed for everyone that day).

Phone tip: landscape gives the biggest board; portrait works too (the battlefield rotates). "Add to Home screen" gives a near-fullscreen app.

## Controls
- Tap a shop tower, tap a stone tile to preview, tap again (or **Place**) to build.
- Tap a tower to upgrade, re-aim, move (between waves), fuse or sell.
- **Call Wave** shows who is coming and lets you choose the risk level.
- HUD: build panel, speed 1x/2x/4x, pause, menu. Keyboard: Space pause, 1/2/3 speed, Esc back.

## Deploy with GitHub Pages
1. Merge this folder into `main` (or pick the branch that holds it).
2. Repository **Settings → Pages → Build and deployment → Deploy from a branch**, choose the branch and `/ (root)`, then **Save**.
3. The game is served at `https://<user>.github.io/<repository>/one-more-wave/`.

It can also be hosted anywhere static: upload `index.html` alone.

## Develop
Sources are in `src/`; `index.html` is generated. Node 18+ and no packages needed for build, unit tests or balance runs.

```bash
node build.js                 # regenerate index.html
node --test test/unit.test.js # engine, synergy, save/load, safety tests
node tools/balance.js 16      # scripted-bot win rates (add: elite | nightmare)
node tools/mutcheck.js 10     # single-tower spam and endless checks
node tools/maps.js 16         # win rates per map
node test/browser.js shots/   # touch E2E in Chromium (needs Playwright installed)
```

See `GAME_DESIGN.md` (rules and balance), `PLAN.md` (milestones and status) and `AGENTS.md` (conventions for contributors).
