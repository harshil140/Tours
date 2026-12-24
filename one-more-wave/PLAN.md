# Plan and status

| # | Milestone | Status | Validated by |
|---|---|---|---|
| 1 | Battlefield, movement, combat | done | unit tests, bot runs |
| 2 | Placement, economy, waves | done | unit + browser tests |
| 3 | Event-driven synergy engine | done | chain, fusion and safety tests |
| 4 | Rewards, mutations, commanders | done | reward tests, bot runs |
| 5 | Fusions and bosses | done | fusion test, bot runs to wave 20+ |
| 6 | Mobile UI and visuals | done | touch E2E at 844×390, 390×844, 640×360, desktop |
| 7 | Art direction "Carved Bastion" with energy links | done | screenshots and touch E2E at the same sizes |
| 7 | Balance and bug fixing | first pass done | `tools/balance.js`, `tools/mutcheck.js` |

## Next
- Playtest on real Android hardware (only emulated Chromium so far), including sound.
- Human balance pass: run length, Infection strength, difficulty of the Devourer, Nightmare.
- Ideas: more maps, more tower-specific mutations (Chronos, Parasite, Reactor, Inferno), daily seed, PWA offline install.
