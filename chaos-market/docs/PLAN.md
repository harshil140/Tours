# Chaos Market: build plan

Constraints: free to run, no API keys, no LLM or chatbot at runtime or at build time.
Names, item text, world laws and opponents all come from local code. "AI" here means
search, evolution and a small neural network trained on this machine.

| Stage | What gets built | Where |
|---|---|---|
| A. Simulation | Seeded RNG, typed effect language, validator, tooltip renderer, item generator, combat engine, economy | `src/core` |
| B. Playable run | Characters, laws, shop, events, 10 wins / 5 lives, save/load, mobile UI | `src/core/run.ts`, `src/ui` |
| C. Opponent AI | Interaction graph, beam search on simulated fights, evolutionary layout, personalities, difficulty budgets | `src/ai` |
| D. Learning | RL environment, league self-play rollouts (Node), PPO trainer (PyTorch), weight export, TypeScript inference | `src/ai/env.ts`, `tools`, `training` |
| E. Integration | Benchmark random / greedy / utility / search / evolution / RL / hybrid; ship what measures best | `tools/tournament.ts` |
| F. Presentation | Vector item art, arena effects, synthesised audio, PWA | `src/ui` |
| G. QA | Unit, property and fuzz tests, balance report, browser playthrough on a phone viewport | `tests`, `tools/balance.ts` |

Key decisions

1. **One rules engine.** Player fights, rival fights, training, replays and tournaments call the same `simulate()`.
2. **Items are data.** Mechanics are expression trees; text is rendered from the tree, so it cannot disagree with the rules.
3. **Rivals play real runs.** They shop with the same gold, odds and actions as the player, in a Web Worker while the player shops.
4. **No peeking.** Agents receive a copy of their run whose seed is replaced, so any future they imagine is a sample.
5. **Learned policy scores afterstates.** Each legal action is encoded as the state it leads to, so shops and action lists can vary in size and no item ID is ever an input.
