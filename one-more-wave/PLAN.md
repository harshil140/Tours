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
| 8 | Signature attacks, boss moments, chain punch, music | done | screenshots and browser tests; sound not yet checked by ear |
| 9 | Hard-difficulty balance, seven maps, daily challenge | done | unit tests, `tools/maps.js` |

## Next
- Playtest on real Android hardware (only emulated Chromium so far), including sound.
- Human balance pass: run length, Economy on high risk, Permafrost and Parasite on Elite/Nightmare, Infection on Crossroads.
- Ideas: guided first wave, more tower-specific mutations (Chronos, Parasite, Reactor, Inferno), PWA offline install, GitHub Pages hosting.
