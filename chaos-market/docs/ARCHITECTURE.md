# Architecture

```
src/core   rules: no DOM, no clock, no global state
src/ai     agents, search, evolution, network, RL environment, worker
src/ui     Preact screens, vector art, canvas effects, synthesised audio
tools      tournaments, balance, difficulty and rollout programs (Node, multi-threaded)
training   PPO trainer (PyTorch)
```

## Rules

**Effect language** (`core/types.ts`). An item is a list of abilities: trigger, optional condition, cost and chance,
then effects whose amounts are expression trees. It is plain JSON. `validate.ts` checks every definition,
`describe.ts` turns it into text, `combat.ts` compiles it to closures. Text is always derived, never written per item.
World laws and character traits are the same abilities attached to a side instead of a slot.

**Generator** (`core/generator.ts`). Category, element and rarity set a power budget. The budget is spent on triggers
(with an expected rate) and effects (with a price per unit), sometimes scaled by gold, missing health, empty slots and
so on. The id is a hash of the mechanics. Fusion moves abilities between items; mutation re-rolls part of one.

**Combat** (`core/combat.ts`). Fixed 0.1s steps and a first-in first-out event queue. Same inputs and seed, same fight.
Loops are allowed but bounded:

| Limit | Value |
|---|---|
| One ability, or one item's activations | 4 per second |
| Trigger chain depth | 12 |
| Events per step | 600 |
| Value ceiling | 10^15 |
| Opening ward | damage rises from 2% to 100% on a squared curve, over 12s in rounds 1 and 2 and up to 26s later |
| Arena damage | from 30s |
| Hard stop | 60s, decided on health percentage |

**Run** (`core/run.ts`). `legalActions`, `check` and `applyAction` are the only way to change a run, for people and
agents alike. Shops, events and dice come from streams hashed from the run seed.

## Rivals

Seven rivals each play a real run beside the player: same wages, odds, prices and laws. They shop in Web Workers while
the player shops and fight each other between rounds. They do not leave the table when they run out of lives.

`observe()` gives an agent a copy of its run with the seed replaced. Anything it imagines about future shops or dice is
therefore a sample, not a peek. A test asserts this.

| Agent | Method |
|---|---|
| random, greedy | baselines |
| utility | one step ahead on `model.ts`, a flow model that propagates trigger rates through the item graph |
| search | beam search; positions are scored by simulated fights now and two rounds ahead; sampled rerolls |
| evo | genetic search over whole shopping plans, Pareto selection on strength, reliability and economy |
| rl | the trained policy alone |
| hybrid | search with the network's value at the leaves, plus evolved plans. This is what rivals use |

Difficulty changes only computation (`BUDGETS` in `agents.ts`): beam width and depth, fights per evaluation, reroll
samples, evolution, layout search, and whether the network is used. Personalities shift preferences slightly.

## Learning

**Observation** (`encode.ts`). One token per item describing what it does, never which item it is, plus run features.

**Policy.** Each legal action is encoded as the state it leads to, and the network scores that state. A softmax over
those scores is the policy, so shops and action lists can be any size and illegal actions never appear.

**Network** (`net.ts`). Shared token MLP, pooling per zone, two dense layers, policy and value heads. About 36,000
parameters. A set encoder was chosen over attention because it runs inside a phone's search loop.

**Training** (`training/train.py`, `env.ts`). PPO in eight-seat lobbies against greedy and utility players and older
copies of itself, with the mix getting harder over time. Reward is fights won and lost, plus finishing the run. Gold is
not rewarded.

## Interface

The market and the arena share one table so the player's board never moves. Fights are simulated in full before the
first frame; `fight.tsx` replays the log. `analysis.ts` writes the explanation from the same log.
