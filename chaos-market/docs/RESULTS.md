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
| hybrid | 1798 (1773 to 1827) | 79% | 82% |
| search | 1728 (1699 to 1765) | 71% | 65% |
| evo | 1686 (1655 to 1723) | 66% | 42% |
| rl (network, no search) | 1640 (1607 to 1677) | 60% | 35% |
| utility | 1560 (1528 to 1597) | 51% | 17% |
| greedy | 1193 (1142 to 1232) | 19% | 0% |
| random | 895 (831 to 933) | 4% | 0% |

These are the results after fights were lengthened. The network was trained before that change and not retrained.

What this does and does not show:

- Search, evolution and the network all beat the simple baselines clearly.
- The network alone beats the hand-written utility agent at about the same computing cost.
- Hybrid is the strongest, about 70 points ahead of search with intervals that do not overlap. With the earlier, shorter
  fights the gap was nearer 30 to 50 points.
- Most of that gain comes from the network. In a 70-lobby test under the earlier rules, removing evolved plans from
  hybrid changed its rating by 3 points, which is noise. This was not repeated after the change.

## Difficulty

`dist-tools/difficulty.js --seed 88000`. Three scripted players take the human seat for full runs. Runs cleared, and mean wins:

| Setting | Buys whatever is priciest | Plans one step | Plans with simulated fights |
|---|---|---|---|
| Easy | 0 of 16, 3.6 | 16 of 16, 10.0 | 16 of 16, 10.0 |
| Normal | 0 of 16, 1.6 | 6 of 16, 6.9 | 13 of 16, 9.0 |
| Hard | 0 of 16, 1.0 | 3 of 16, 4.4 | 7 of 16, 7.1 |
| Nightmare | 0 of 10, 0.4 | 1 of 10, 1.9 | 1 of 10, 3.8 |

These are scripts, not people. Expect to adjust `BUDGETS` once real players have tried it.

## Balance

`npm run balance -- --n 32`: 9,600 items, none invalid, all 26 categories. Neither side of the table has an advantage
(49% to 50%). Draws are under 1%. Median fight length is 14.5s in round 2 and 13s in round 10. A third of common
items add more per slot than the median legendary does. The biggest single-fight damage seen was about 1 × 10^11.

## Known limitations

- Some late fights are still short: a tenth of round 10 fights end within 6s. Playback is slowed for these; the rules are not.
- At round 10, 87% of fights reach the four-per-second trigger limit somewhere, so late builds often run into it.
- Freeze and disable are the strongest effects per unit of budget; power theft and resource conversion are the weakest.
- Frame rate, battery use and rival thinking time have not been measured on a physical phone, only in a desktop browser
  emulating one. The game trims rival search automatically when it is slow.
- Seeds reproduce fights exactly within one browser engine, which tests cover. Matching across different engines is
  expected from the arithmetic used, but has not been tested.
- The network was trained on standard ten-win runs. Endless play past round 22 is outside what it has seen.
- The policy uses pooled item encodings, not attention or a graph network. Those were not tried.
- No language model is used anywhere, by design.
