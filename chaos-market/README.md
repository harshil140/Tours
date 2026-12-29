# Chaos Market

A single-player strategy roguelike for the browser. Buy procedurally generated items, arrange them on a board,
and watch them fight a rival who shopped under the same rules. Landscape first, playable upright, works offline.

It costs nothing to run. There are no API keys, no language models and no network calls during play. The rivals are
search, evolution and a small neural network that was trained in this repository and runs on the player's device.

## Run it

```bash
cd chaos-market
npm install
npm run dev            # http://localhost:5173
npm run build          # dist/: static site and installable PWA, host it anywhere
npm run build:single   # dist-single/index.html: one file, opens by double-clicking
npm run preview        # serve dist/ locally
```

Node 20 or newer. `npm audit` findings, if any, concern build tools and not the shipped game.

## Check it

```bash
npm test                                   # unit, property, fuzz and full-run tests
npm run build && npm run e2e               # plays the built game in a phone-sized browser (needs Playwright)
npm run balance -- --n 48                  # item power, pacing, side bias, loops
npm run tournament -- --lobbies 40         # AI comparison with bootstrap intervals
npm run tools && node dist-tools/difficulty.js --n 6
```

## Train the rivals

```bash
pip install torch numpy
npm run tools
python training/train.py --minutes 70      # writes src/ai/weights.json
python training/train.py --resume training/runs/main/last.pt --minutes 30
```

If `src/ai/weights.json` is missing or does not match the observation layout, the game still works and rivals use
search alone. After changing `src/ai/encode.ts`, retrain.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the design, [docs/RESULTS.md](docs/RESULTS.md) for measured
results and known limitations, and [docs/PLAN.md](docs/PLAN.md) for the build plan.
