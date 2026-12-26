# One More Wave — design

## Pillar
The fun is discovering that pieces feed each other. Towers, mutations and relics are event listeners on one bus, so combinations work without being written one by one.

## Loop
Commander → starter tower, 150 gold, 20 health → build → pick difficulty → automatic combat → report → pick 1 of 3 rewards → repeat. 20 waves, boss every 5th, then Endless.

## Board
12×7 tiles, one winding road per map. Adjacency = the 8 surrounding tiles. Portrait transposes the drawing only.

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
| Barracks | soldiers march onto the road, block enemies and fight; they take damage, fall and return after 8s | bosses (cannot be blocked), reach, crowds |
| Sun Mirror | beam that heats up on the same target | armour, crowds |
| Gale Spire | blows enemies back; each enemy resists more every time | damage |
| Bone Shrine | souls from nearby deaths (or boss hits) raise exploding skeletons | lone bosses early |

Two upgrade paths of 3 tiers; after one passes tier 1 with the other at 2, it locks. At 4 tiers (or fused) a repeatable Mastery upgrade (+35%, max 8) opens.

**Fusions** (adjacent, 2+ upgrades each, 120g): Plaguefire (poison multiplies burn; eruptions), Thunderstorm (multi-strike; frozen targets fork), Golden Cannon (coin ammo; damage from treasury; loot), Overload Engine (field-wide discharge; permanent growth), Frozen Infection (spore bursts that re-infect), Royal Guard (Barracks + Midas), Prism (Sun Mirror + Frost), Fire Cyclone (Gale + Inferno), Plague Crypt (Bone + Venom), and the four bows, each with an arrow of its own (`R.arrow`) and three arrows a shot: Fire Bow (`dragonbow`, Ballista + Inferno, burns), Frost Bow (`winterbow`, + Frost, freezes; double damage to the frozen), Storm Bow (`stormlance`, + Tesla, leaps), Venom Bow (`serpentbow`, + Venom, poison that spills over). The Ballista's Rapid path splits its shot into 3, then 5 arrows.

## Commanders
- **Alchemist** (Venom): burn/poison +20%; two ailments → +20% damage taken.
- **Engineer** (Tesla): +8% speed per neighbour (max 48%); +50% energy.
- **Merchant** (Midas): damage from held gold (max +60%); +20% wave bounty.
- **Marshal** (Barracks): physical +20%; held enemies and bosses take +25%.
- **Sunpriest** (Sun Mirror): +0.4 range; one extra beam that heats faster.
- **Tempest** (Gale): stronger gusts; blown-back enemies take +30%.
- **Necromancer** (Bone Shrine): cheaper, stronger skeletons; damage grows with kills.

## Synergy events
onAttack, onHit, onCriticalHit, onKill, onBurn, onPoison, onFreeze, onExplosion, onTowerActivation, onGoldEarned, onEnergyGenerated, onWaveStart, onWaveEnd.

A mutation is data plus optional `mod` (stats), `taken` (damage multiplier), `on` (event hooks), `take` (one-off). Additive bonuses go in `s.add`, multiplicative in `s.mul`.

## Signature builds
- **Infinite Infection:** Venom + Frost, Cold Rot, Necrotic Bloom, Contagion, Pathogen Clock.
- **Machine Gun:** Tesla + Reactor, Static Harvest, Critical Evolution, Seer's Lens.
- **Economic Empire:** Midas, Compound Interest, War Chest, Investment Portfolio → Golden Cannon.
- **One Punch:** Mortar ringed by support, Siege Choir, Aftershock, Apex.
- **Permafrost:** Frost, Brittle Ice, Shatter, Glacial Clock → Thunderstorm.
- **Iron Line:** Barracks, Drill Sergeant, Hammer and Anvil → Royal Guard.
- **Noon:** Sun Mirror, Polished Bronze, Sunflare → Prism.
- **Whirlwind:** Gale, Inferno, Jet Stream, Wildfire → Fire Cyclone.
- **Grave Tide:** Bone Shrine, Venom, Deep Ossuary → Plague Crypt.

## Risk
Risk levels climb with the run (`OMW.diffAt`): gentle at wave 1, full around wave 10, then compounding.

| | HP at w10 | extra per wave after 9 | Speed | Count | Gold | Rewards |
|---|---|---|---|---|---|---|
| Normal | 1× | – | 1× | 1× | 1× | base odds |
| Reinforced | 1.35× | – | 1.05× | 1× | 1.35× | better odds |
| Elite | 1.8× | ×1.13 | 1.1× | 1.2× | 1.45× | one Epic+ |
| Nightmare | 2.6× + 25% shield | ×1.22 | 1.18× | 1.3× | 1.8× | all Epic+, two picks after bosses |

Explosions that deal a share of health use health before the risk multiplier, and poison and burn are scaled up by `riskHp^0.85` so ailment builds keep pace. Direct hits on chilled, frozen or infected enemies are scaled by `riskHp^0.2` (`OMW.RISK_AILING`) for Frost and Parasite builds. Normal is unaffected.

## Maps
Seven roads on the same 12×7 board (`OMW.MAPS` in `src/core.js`): Citadel Walk, The Serpent, The Long March, Crossroads, The Gorge, Broken Teeth, The Breach. `hp` scales enemy health per map (Gorge 0.9, Breach 0.83, Teeth 1.04).

**Daily challenge:** the date picks seed, commander and map; the best wave per date is kept in records.

## Enemies
Puffcap (`grunt`), Ember Ball (`runner`), Bulwark (armour), Mite (swarm), Troll (regen), Warden (`shield`), Crystal Urchin (`hound`, bolts), Pavise Bearer (shelters others), Mitosis (splits), Lantern Jelly (`jelly`: `free`, no soldier or commander can stop it), Watcher (`watcher`: `lend`, everyone around it wears a regrowing shield, `OMW.LENT`, until it falls; lightning breaks it fastest), Hierophant (support aura). Bosses: Iron Colossus (armour, guards), Broodmother (spawns), Hollow Shade (cleanses, reshields), Aeon Devourer (40% resistance to your top damage type, stuns). No immunities.

## Balance
Health scale: `1.1^(w-1) · (1+0.16(w-1)) · 1.11^max(0,w-10)` (×1.12 per wave past 20). Gentle while the engine is assembled, steep once it should be running. Tower price rises 22% per copy owned.

Bot results, 48 seeds on Citadel Walk, win % (Normal / Reinforced / Elite / Nightmare): Infection 75/79/67/54, Machine Gun 52/65/90/85, Economy 92/94/88/100, One Punch 54/75/98/88, Permafrost 52/60/56/44, Parasite 67/67/48/63. No-mutation play never wins; single-tower spam rarely does (Parasite and Mortar sometimes). New commanders, 24 seeds (Normal / Nightmare): Marshal 46/54, Sunpriest 83/79, Tempest 88/75, Necromancer 46/83. Economy, One Punch and Machine Gun are now the strongest on high risk. Bots are crude, so treat these as relative signals. `node tools/maps.js` compares maps (means 60–77% on Normal; Permafrost is weak on The Gorge).

## Safeguards
Event depth 6 and 900 events per step; explosions queued (24 per step, queue 160, chain 80); enemy cap 320; cooldown-reduction bank and 0.08s attack lockout; 0.1s cooldown floor; numbers clamped to 1e15; capped particles and labels; a wave is force-ended after 600s.
