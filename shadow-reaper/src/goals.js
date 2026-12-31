// Three small goals at a time: finish one, take the essence, get the next.
export const GOALS = [
  { id: 'dash10', text: 'Dash-kill 10 foes', event: 'stealth', need: 10, reward: 25 },
  { id: 'grass3', text: 'Kill 3 foes from grass or bushes', event: 'grass', need: 3, reward: 30 },
  { id: 'streak3', text: 'Reach a triple kill', event: 'streak', need: 3, max: true, reward: 20 },
  { id: 'slash1', text: 'Unleash a Chain Slash', event: 'chainslash', need: 1, reward: 25 },
  { id: 'rush3k', text: 'Score 3,000 in Reaper’s Rush', event: 'rush', need: 3000, max: true, reward: 40 },
  { id: 'unseen1', text: 'Finish a mission unseen', event: 'ghost', need: 1, reward: 40 },
  { id: 'streak5', text: 'Reach a rampage of 5', event: 'streak', need: 5, max: true, reward: 40 },
  { id: 'daily1', text: 'Play the Daily Rush', event: 'daily', need: 1, reward: 20 },
  { id: 'dash50', text: 'Dash-kill 50 foes', event: 'stealth', need: 50, reward: 80 },
  { id: 'rush8k', text: 'Score 8,000 in Reaper’s Rush', event: 'rush', need: 8000, max: true, reward: 90 },
  { id: 'boss1', text: 'Slay a guardian', event: 'boss', need: 1, reward: 60 },
];
export const goalDef = (id) => GOALS.find((g) => g.id === id);

// the three in play, topped up from the pool in order
export function activeGoals(save) {
  save.goals = (save.goals ?? []).filter((g) => goalDef(g.id));
  save.goalNext ??= 0;
  while (save.goals.length < 3) {
    const def = GOALS[save.goalNext++ % GOALS.length];
    if (!save.goals.some((g) => g.id === def.id)) save.goals.push({ id: def.id, have: 0 });
  }
  return save.goals;
}

// returns the goals this event completed
export function progress(save, event, n = 1) {
  const done = [];
  for (const g of activeGoals(save)) {
    const def = goalDef(g.id);
    if (def.event !== event) continue;
    g.have = def.max ? Math.max(g.have, n) : g.have + n;
    if (g.have >= def.need) done.push(def);
  }
  for (const def of done) {
    save.goals = save.goals.filter((g) => g.id !== def.id);
    save.essence += def.reward;
  }
  activeGoals(save);
  return done;
}
