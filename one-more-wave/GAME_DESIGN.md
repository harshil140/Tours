# One More Wave — design

## Pillar
The fun is discovering that pieces feed each other. Towers, mutations and relics are event listeners on one bus, so combinations work without being written one by one.

## Loop
Commander → starter tower, 150 gold, 20 health → build → pick difficulty → automatic combat → report → pick 1 of 3 rewards → repeat. 20 waves, boss every 5th, then Endless.

## Board
12×7 tiles, one winding road. Adjacency = the 8 surrounding tiles. Portrait transposes the drawing only.

## Towers (`src/towers.js`)
| Tower | Role | Weakness |
|---|---|---|
| Ballista | ramping single target | swarms |
| Inferno | stacking burn that leaps | fast enemies |
| Frost | slow, freeze | low damage |
| Venom | stacking poison, curbs regen | slow to kill |
| Tesla | continuous beam that chains; damage streams over each attack cycle; crits chain further | lone armour |
| Mortar | long-range blast, cracks boss armour | runners, point-blank |
| Chronos | haste aura, cooldown rewind | no damage |
| Midas | marks for gold | weak fighter |
| Parasite | % current health drain, permanent growth | small targets |
| Reactor | energy from neighbours → overcharge | useless alone |

Two upgrade paths of 3 tiers; after one passes tier 1 with the other at 2, it locks. At 4 tiers (or fused) a repeatable Mastery upgrade (+35%, max 8) opens.

**Fusions** (adjacent, 2+ upgrades each, 120g): Plaguefire (poison multiplies burn; eruptions), Thunderstorm (multi-strike; frozen targets fork), Golden Cannon (coin ammo; damage from treasury; loot), Overload Engine (field-wide discharge; permanent growth), Frozen Infection (spore bursts that re-infect).

## Commanders
- **Alchemist** (Venom): burn/poison +20%; two ailments → +20% damage taken.
- **Engineer** (Tesla): +8% speed per neighbour (max 48%); +50% energy.
- **Merchant** (Midas): damage from held gold (max +60%); +20% wave bounty.

## Synergy events
onAttack, onHit, onCriticalHit, onKill, onBurn, onPoison, onFreeze, onExplosion, onTowerActivation, onGoldEarned, onEnergyGenerated, onWaveStart, onWaveEnd.

A mutation is data plus optional `mod` (stats), `taken` (damage multiplier), `on` (event hooks), `take` (one-off). Additive bonuses go in `s.add`, multiplicative in `s.mul`.

## Signature builds
- **Infinite Infection:** Venom + Frost, Cold Rot, Necrotic Bloom, Contagion, Pathogen Clock.
- **Machine Gun:** Tesla + Reactor, Static Harvest, Critical Evolution, Seer's Lens.
- **Economic Empire:** Midas, Compound Interest, War Chest, Investment Portfolio → Golden Cannon.
- **One Punch:** Mortar ringed by support, Siege Choir, Aftershock, Apex.
- **Permafrost:** Frost, Brittle Ice, Shatter, Glacial Clock → Thunderstorm.

## Risk
| | HP | Speed | Count | Gold | Rewards |
|---|---|---|---|---|---|
| Normal | 1× | 1× | 1× | 1× | base odds |
| Reinforced | 1.35× | 1.05× | 1× | 1.35× | better odds |
| Elite | 1.8× | 1.1× | 1.2× | 1.55× | one Epic+ |
| Nightmare | 2.6× + 25% shield | 1.18× | 1.3× | 2.1× | all Epic+, pick two |

## Enemies
Husk, Skitter, Bulwark (armour), Mite (swarm), Troll (regen), Warden (shield), Mitosis (splits), Hierophant (support aura). Bosses: Iron Colossus (armour, guards), Broodmother (spawns), Hollow Shade (cleanses, reshields), Aeon Devourer (40% resistance to your top damage type, stuns). No immunities.

## Balance
Health scale: `1.1^(w-1) · (1+0.16(w-1)) · 1.11^max(0,w-10)` (×1.12 per wave past 20). Gentle while the engine is assembled, steep once it should be running. Tower price rises 22% per copy owned.

Bot results (normal, 12–16 seeds): synergy strategies win about 45–100%; single-tower spam and no-mutation play mostly die around waves 8–16. Bots are crude, so treat these as relative signals; human playtesting is still needed. Infection was a guaranteed win (100%) until Plaguefire was toned down (burn 6→4, poison 3→2, poison-fuel divisor 25→50, eruption 0.8→0.5); it now wins about three quarters of normal runs.

## Safeguards
Event depth 6 and 900 events per step; explosions queued (24 per step, queue 160, chain 80); enemy cap 320; cooldown-reduction bank and 0.08s attack lockout; 0.1s cooldown floor; numbers clamped to 1e15; capped particles and labels; a wave is force-ended after 600s.
