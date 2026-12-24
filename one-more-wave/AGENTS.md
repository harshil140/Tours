# Notes for agents and contributors

- Vanilla JS, no runtime dependencies. `index.html` is generated: edit `src/`, then `node build.js` and commit both.
- Simulation (`core, towers, mutations, content, sim, run`) must stay DOM-free and deterministic: use `sim.rng` or `Run.rnd`, never `Math.random`, there.
- New synergy = new entry in `mutations.js` using events and `sim` helpers. Do not special-case tower pairs in `sim.js`.
- A new tower needs a definition in `towers.js`, art in `art.js`, and an existing `kind` or a new branch in `Sim.attack`/`Sim.land`.
- Effects go through `sim.fx` / `sim.synergy` so headless runs stay silent.
- Respect the limits in `OMW.LIMIT`. Explosions must be queued with `sim.explode`, passing `ev.chain` on.
- Touch first: no hover-only behaviour, targets about 40px or larger, no horizontal overflow.
- Bump `OMW.VERSION` if the saved run format changes (old saves are discarded).
- Before committing: `node --test test/unit.test.js`, `node tools/balance.js`, and the browser test if UI changed.
- The React app at the repository root is unrelated; leave it alone.
