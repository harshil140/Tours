# Measured results

All numbers come from the tools in this repository. Raw output: `benchmark.json`, `balance.json`, `training-log.jsonl`.

## Training

70 minutes of PPO on four CPU cores: 102 iterations, 19,680 learner runs, 35,810 parameters. Runs cleared rose from 0%
to about 30% in training lobbies while the opponents got harder. It was still improving slowly at the end, so more
training would probably help. A few effect limits (gold stealing and conversion amounts) were lowered in the game about
15 minutes into training, so the network learned on slightly looser versions of those effects.

## Agents

`npm run tournament -- --seed 900000 --lobbies 60 --budget nightmare`. Seeds were not used in training or tuning. Everyone
has the same character and laws in a lobby and shops from their own seed. Every pair fights every round for 14 rounds.
Intervals are 95%, bootstrapped over lobbies.

| Agent | Rating | Fights won | Runs cleared (of 60) |
|---|---|---|---|
| hybrid | 1776 (1745 to 1809) | 77% | 78% |
| search | 1748 (1725 to 1772) | 74% | 82% |
| evo | 1652 (1611 to 1697) | 63% | 37% |
| rl (network, no search) | 1630 (1588 to 1672) | 60% | 43% |
| utility | 1573 (1540 to 1618) | 53% | 20% |
| greedy | 1202 (1148 to 1247) | 19% | 0% |
| random | 919 (855 to 959) | 4% | 0% |

What this does and does not show:

- Search, evolution and the network all beat the simple baselines clearly.
- The network alone beats the hand-written utility agent at about the same computing cost.
- Hybrid against search is close. In this table their intervals overlap, though hybrid won 55% of their 840 direct
  fights. A separate 70-lobby comparison (seed 520000) gave hybrid 1519 (1495 to 1548) and search 1468 (1435 to 1495).
  The advantage is real but modest, roughly 50 points.
- That gain comes from the network. Removing evolved plans from hybrid changed its rating by 3 points, which is noise.
- With a smaller search budget the network matters more: hybrid led search by about 130 points in 12 lobbies.

## Difficulty

`dist-tools/difficulty.js --seed 88000`. Three scripted players take the human seat for full runs. Runs cleared, and mean wins:

| Setting | Buys whatever is priciest | Plans one step | Plans with simulated fights |
|---|---|---|---|
| Easy | 1 of 20, 4.1 | 17 of 20, 9.3 | 20 of 20, 10.0 |
| Normal | 0 of 20, 1.3 | 10 of 20, 7.3 | 17 of 20, 8.9 |
| Hard | 0 of 20, 0.9 | 2 of 20, 4.3 | 9 of 20, 7.5 |
| Nightmare | 0 of 10, 0.4 | 0 of 10, 2.6 | 2 of 10, 3.8 |

These are scripts, not people. Expect to adjust `BUDGETS` once real players have tried it.

## Balance

`npm run balance -- --n 32`: 9,600 items, none invalid, all 26 categories. Neither side of the table has an advantage
(48% to 51%). Draws are under 1%. Median fight length falls from 13s in round 2 to 9s in round 10. A third of common
items add more per slot than the median legendary does. The biggest single-fight damage seen was about 4 × 10^11.

## Known limitations

- Late fights can be short: a tenth of round 10 fights end within 4.5s. Playback is slowed for these; the rules are not.
- At round 10, 86% of fights reach the four-per-second trigger limit somewhere, so late builds often run into it.
- Freeze and disable are the strongest effects per unit of budget; power theft and gold theft are the weakest.
- Frame rate, battery use and rival thinking time have not been measured on a physical phone, only in a desktop browser
  emulating one. The game trims rival search automatically when it is slow.
- Seeds reproduce fights exactly within one browser engine, which tests cover. Matching across different engines is
  expected from the arithmetic used, but has not been tested.
- The network was trained on standard ten-win runs. Endless play past round 22 is outside what it has seen.
- The policy uses pooled item encodings, not attention or a graph network. Those were not tried.
- No language model is used anywhere, by design.
