// Data-driven upgrade cards. Stat cards edit `stats`; behaviour cards set flags
// or subscribe to the event bus, so effects chain into each other naturally.

export const RARITY = {
  common: { name: 'Common', color: '#9aa0ad', weight: 46, grow: -5 },
  uncommon: { name: 'Uncommon', color: '#4fd67a', weight: 30, grow: -1 },
  rare: { name: 'Rare', color: '#4d9bff', weight: 15, grow: 2.5 },
  epic: { name: 'Epic', color: '#b86bff', weight: 6.5, grow: 2.2 },
  legendary: { name: 'Legendary', color: '#ffc93c', weight: 2, grow: 1.2 },
  mythic: { name: 'Mythic', color: '#ff4668', weight: 0.6, grow: 0.7 },
};

const u = (id, name, rarity, icon, desc, extra = {}) => ({ id, name, rarity, icon, desc, max: 1, ...extra });
const stat = (fn) => ({ apply: fn });

export const UPGRADES = [
  u('vitality', 'Vitality', 'common', '♥', '+25 maximum health.', { max: 4, ...stat((s) => (s.maxHp += 25)) }),
  u('reservoir', 'Deep Shadow', 'common', '◆', '+25 maximum shadow energy and +1.5 regeneration per second.', { max: 3, ...stat((s) => { s.maxEnergy += 25; s.energyRegen += 1.5; }) }),
  u('edge', 'Honed Edge', 'common', '†', '+15% damage.', { max: 5, ...stat((s) => (s.dmg += 0.15)) }),
  u('swift', 'Swift Soles', 'common', '»', '+8% movement speed.', { max: 3, ...stat((s) => (s.speed += 0.08)) }),
  u('siphon', 'Soul Siphon', 'common', '✧', 'Each soul restores 7 more shadow energy.', { max: 3, ...stat((s) => (s.killEnergy += 7)) }),
  u('hush', 'Hushed Steps', 'common', '〰', 'Your noise carries 35% less.', { max: 2, ...stat((s) => (s.noise *= 0.65)) }),
  u('quickreturn', 'Quick Return', 'common', '↻', 'Spectral Dagger cooldown -35%.', { max: 2, ...stat((s) => (s.daggerCd *= 0.65)) }),
  u('charge', 'Umbral Reserve', 'uncommon', '☾', 'Shadow Step gains an additional charge.', { max: 2, ...stat((s) => (s.stepCharges += 1)) }),
  u('shortcut', 'Short Road', 'uncommon', '⇢', 'Shadow Step costs 35% less and reaches 20% farther.', { ...stat((s) => { s.stepCost *= 0.65; s.stepRange *= 1.2; }) }),
  u('critflow', 'Critical Flow', 'uncommon', '✦', '+12% critical chance. Critical hits restore 8 energy.', { max: 2, ...stat((s) => (s.critChance += 0.12)), on: { crit: (g) => g.restoreEnergy(8) } }),
  u('nightblade', 'Nightblade', 'uncommon', '☠', 'Strikes against unaware foes deal 40% more.', { max: 2, ...stat((s) => (s.stealth *= 1.4)) }),
  u('rhythm', 'Execution Rhythm', 'uncommon', '⏱', 'Assassinations cut all ability cooldowns by 4 seconds.', { on: { assassinate: (g) => g.abilities.reduceCooldowns(4) } }),
  u('hide', 'Second Skin', 'uncommon', '⛨', 'Take 15% less damage.', { max: 2, ...stat((s) => (s.resist += 0.15)) }),
  u('linger', 'Lingering Dark', 'uncommon', '⌛', 'Clones, veils and time fractures last 50% longer.', { flag: 'linger' }),
  u('bloodpact', 'Blood Pact', 'rare', '❣', 'Kills heal 4 health.', { max: 2, on: { kill: (g) => g.heal(4) } }),
  u('triple', 'Triple Fang', 'rare', '⋔', 'Spectral Dagger splits into three.', { ...stat((s) => (s.daggers = 3)), syn: ['detonate', 'stormdagger'] }),
  u('bounce', 'Hungry Steel', 'rare', '⤳', 'Spectral daggers chain to 2 more enemies.', { max: 2, ...stat((s) => (s.daggerBounce += 2)) }),
  u('marker', 'Mark of Return', 'rare', '⌖', 'While a dagger is out, Shadow Step teleports to it.', { flag: 'marker', syn: ['echostep'] }),
  u('echostep', 'Echo Step', 'rare', '♊', 'Shadow Step leaves a shadow clone behind.', { flag: 'echostep', syn: ['mimic', 'cloneknives'], on: { step: (g, d) => g.abilities.spawnClone(d.from.x, d.from.y, 3) } }),
  u('mimic', 'Mimicry', 'rare', '⧉', 'Shadow clones repeat your attacks at half damage.', { flag: 'mimic', syn: ['echostep', 'thousand'] }),
  u('shatter', 'Rime Burst', 'rare', '❄', 'Critical hits freeze. Slain frozen foes release a frost wave.', { flag: 'shatter', on: {
    crit: (g, d) => d.target?.alive && g.freeze(d.target, 2),
    kill: (g, d) => d.frozen && g.frostWave(d.x, d.y),
  } }),
  u('storm', 'Stormbrand', 'rare', 'ϟ', '25% of hits unleash chain lightning.', { syn: ['battery'], on: { hit: (g, d) => g.rng.chance(0.25) && g.lightning(d.target, 14, 2) } }),
  u('perfect', 'Stolen Instant', 'rare', '◷', 'Perfect dodges slow time.', { on: { perfectDodge: (g) => g.slowWorld(0.3, 1.6) } }),
  u('orbit', 'Orbiting Blades', 'epic', '✺', 'Two spectral blades circle you and cut nearby foes.', { max: 2, flag: 'orbit' }),
  u('detonate', 'Detonating Return', 'epic', '✹', 'Returning daggers explode.', { flag: 'detonate', on: { daggerReturn: (g, d) => g.explode(d.x, d.y, 70, 22, 0xb46bff) } }),
  u('stormdagger', 'Storm Daggers', 'epic', '↯', 'Returning daggers strike lightning into nearby foes.', { syn: ['battery', 'cloneknives'], on: { daggerReturn: (g, d) => g.lightning(d, 18, 3) } }),
  u('battery', 'Storm Battery', 'epic', '⚡', 'Lightning restores 9 shadow energy and refunds a Step charge now and then.', { syn: ['stormdagger', 'storm'], on: { lightning: (g) => { g.restoreEnergy(9); if (g.player.stepUsed && g.rng.chance(0.35)) g.player.stepUsed--; } } }),
  u('cloneknives', 'Phantom Volley', 'epic', '✣', 'New shadow clones throw spectral daggers.', { flag: 'cloneknives', syn: ['echostep', 'stormdagger'], on: { cloneSpawn: (g, d) => g.abilities.cloneVolley(d.clone) } }),
  u('living', 'Living Illusions', 'epic', '♟', 'Clones hunt on their own and burst when they fade.', { flag: 'living', syn: ['echostep'] }),
  u('passage', 'Umbral Passage', 'epic', '▥', 'Shadow Step passes through walls.', { flag: 'passage' }),
  u('deathecho', 'Death Echo', 'legendary', '◎', 'Assassinations echo: the blast repeats twice around the victim.', { on: { assassinate: (g, d) => g.deathEcho(d.x, d.y) } }),
  u('monarch', 'Void Monarch', 'legendary', '⊛', 'Each Shadow Step opens a gravity well that drags and crushes foes.', { syn: ['storm'], on: { step: (g, d) => g.gravityWell(d.to.x, d.to.y) } }),
  u('eternal', 'Eternal Night', 'legendary', '●', 'In darkness: +35% damage, double energy regeneration. Kills in darkness refund a Step charge.', { flag: 'eternal', on: { kill: (g, d) => { if (g.player.lightV < 0.35 && g.player.stepUsed) g.player.stepUsed--; } } }),
  u('soulstorm', 'Soul Storm', 'legendary', '҉', 'Every 5 souls collected erupt as homing spectral projectiles.', { flag: 'soulstorm' }),
  u('thousand', 'Thousand Shadows', 'mythic', '♾', 'Clone ability summons three clones, and all clones repeat your attacks.', { flag: 'thousand', syn: ['mimic'], grant: 'clone' }),
  u('eclipse', 'Eclipse', 'mythic', '◉', 'New skill, replaces yours: smother every light. Shadow costs vanish and damage rises.', { grant: 'eclipse' }),
  u('phantom', 'Phantom Army', 'mythic', '♜', 'New skill, replaces yours: raise spectral warriors to fight beside you.', { grant: 'phantom' }),
  // active abilities found during a run
  u('learn_blossom', 'Death Blossom', 'uncommon', '✺', 'New skill, replaces yours: cut everything around you.', { grant: 'blossom' }),
  u('learn_nova', 'Soul Freeze', 'rare', '❄', 'New skill, replaces yours: freeze nearby foes.', { grant: 'nova' }),
  u('learn_clone', 'Shadow Clone', 'uncommon', '♊', 'New skill, replaces yours: an illusion that lures enemies.', { grant: 'clone' }),
  u('learn_veil', 'Dark Veil', 'uncommon', '▓', 'New skill, replaces yours: a region of magical darkness.', { grant: 'veil' }),
  u('learn_time', 'Time Fracture', 'rare', '⧗', 'New skill, replaces yours: the world slows, you do not.', { grant: 'time' }),
  u('learn_possess', 'Possession', 'rare', '☽', 'New skill, replaces yours: seize control of a lesser enemy.', { grant: 'possess' }),
  u('learn_chain', 'Shadow Chain', 'epic', '⛓', 'New skill, replaces yours: dash through several foes in sequence.', { grant: 'chain' }),
  // weapon mastery (offered only for the equipped weapon)
  u('mastery', 'Weapon Mastery', 'epic', '⚔', '', { flag: 'mastery' }),
  u('keen', 'Weapon Attunement', 'uncommon', '✴', 'Your weapon strikes 12% faster and reaches 8% farther.', { max: 2, flag: 'keen' }),
];

export const BY_ID = Object.fromEntries(UPGRADES.map((x) => [x.id, x]));

export function rollCards(rng, owned, abilities, depth, minRank = 0) {
  const ranks = Object.keys(RARITY);
  const pool = UPGRADES.filter((c) => (owned[c.id] ?? 0) < c.max && !(c.id.startsWith('learn_') && abilities.includes(c.grant)));
  const cards = [];
  for (let n = 0; n < 3; n++) {
    const avail = pool.filter((c) => !cards.includes(c));
    const weights = ranks.map((r, i) => (i >= minRank && avail.some((c) => c.rarity === r) ? Math.max(0.5, RARITY[r].weight + RARITY[r].grow * depth) : 0));
    let roll = rng() * weights.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < weights.length - 1 && (roll -= weights[i]) > 0) i++;
    const choices = avail.filter((c) => c.rarity === ranks[i]);
    if (choices.length) cards.push(rng.pick(choices));
    else if (avail.length) cards.push(rng.pick(avail));
  }
  return cards;
}

export function synergies(card, owned) {
  const names = new Set();
  for (const id of card.syn ?? []) if (owned[id]) names.add(BY_ID[id].name);
  for (const id of Object.keys(owned)) if (BY_ID[id]?.syn?.includes(card.id)) names.add(BY_ID[id].name);
  return [...names];
}
