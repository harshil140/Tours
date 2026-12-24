# Item and synergy reference

_Generated from `src/data` by `npm run docs`. Numbers in text are for level 1._

## How wires work

- A wire goes from a **source** to a **destination**. When the source activates, deals damage, crits, heals, shields, inflicts a status, summons or gains stats, that event travels down the wire.
- Events keep travelling to further wired items (3 wires deep; more with Long Conduit). Each item reacts once per chain.
- Each item has one output (Splitter has 2–3). Any number of wires can go in. You start with 3 wires.
- Some items also act **on** the item they are wired to (Time Engine, Hourglass, Grave Bell, Battery, Accumulator, Lodestone).

## Loops to try (spoilers)

| Build | Wiring | Why it snowballs |
|---|---|---|
| Perpetual Edge | Rapid Blade → Blood Crystal → Time Engine → Rapid Blade | Each strike adds crit; crits recharge the blade |
| Echo Chamber | Needle Swarm → Splitter → Mirror, Vampire Fang | Fast attacks feed echoes and healing at once |
| Red Ledger | Fang + Retribution Orb + World Tree | Damage → healing → more damage and max health |
| Funeral Engine | Necromancer Staff, Death Bomb, Soul Harvester, Lich Crown, Sacrifice Altar | Deaths feed Souls, Souls feed Wraiths |
| Tempest | Needle Swarm, Frost Crystal, Thunder Heart, Volcano Core, Ancient Tome | Hits → Freeze → Lightning → Burn → new-status power |
| Iron Tide | Guardian Shield, Spiked Aegis, Bulwark Ram, Overflow Chalice | Shield is both armour and damage |
| Black Market | Venom Daggers, Toxic Merchant, Golden Idol, Gilded Pistol, Serpent Shrine | Poison → gold → damage |

## Common items (4 gold)

| Item | Size | Cooldown | Effect | Level 3 |
|---|---|---|---|---|
| Rapid Blade | 1×1 | 2s | Deals 7 damage. | Every 4th strike hits again. |
| Venom Dagger | 1×1 | 2.4s | Deals 3 damage and applies 2 Poison. | Also adds 5% of current Poison. |
| Needle Swarm | 1×1 | 1.2s | Rapid needles: 3 damage. 20% crit. | Each volley applies 1 Poison. |
| Blood Crystal | 1×1 | passive | WIRE IN: each time the source activates, it gains +6% crit chance. | Also +8% crit damage per activation. |
| Whetstone | 1×1 | passive | Adjacent items deal +3 damage per hit. | And +20% damage. |
| Fortune Prism | 1×1 | passive | Adjacent items gain +12% crit chance. | And +30% crit damage. |
| Mending Salve | 1×1 | 2.8s | Heals 11. | Also removes 2 Burn from you. |
| Guardian Shield | 1×2 | 3.5s | Grants 15 Shield. | Grows 10% stronger every time. |
| Lucky Coin | 1×1 | 6s | Mints 1 gold. WIRE IN: crits mint gold. | Mints 2 gold. |
| Death Bomb | 1×1 | passive | Your summons explode on death for 14. | Explosions apply 3 Burn. |
| Grave Bell | 1×1 | passive | Each summon charges the item this is wired to by 0.5s. | Summon deaths heal 6. |

## Uncommon items (6 gold)

| Item | Size | Cooldown | Effect | Level 3 |
|---|---|---|---|---|
| Berserker Axe | 1×2 | 3.2s | Deals 15 damage. Gains +6% damage each attack. | Permanently gains +1 damage per battle. |
| Cinder Brand | 1×2 | 3s | Deals 9 damage and applies 3 Burn. | Also strikes for 2× current Burn. |
| Rimebow | 2×1 | 3.4s | Deals 12 damage and Slows 1.2s. | Every 3rd shot Freezes 0.7s. |
| Gilded Pistol | 1×1 | 2.8s | Deals 5 damage, +0.4 per gold you hold. | Every 5th shot mints 1 gold. |
| Bulwark Ram | 2×1 | 3.5s | Deals 8 + 30% of your Shield as damage. | Also grants 15 Shield. |
| Bloodthorn Whip | 1×2 | 2.6s | Deals 7 damage, more the lower your health. | Also heals based on missing health. |
| Vampire Fang | 1×1 | passive | WIRE IN: heals you for 20% of the source’s damage. | Adjacent items gain +10% crit. |
| Chaos Dice | 1×1 | passive | WIRE IN: 25% chance to double the source’s next activation. | May also charge the source. |
| Amplifier | 1×1 | passive | Signals passing through are 1.6× stronger. Wire: source → Amplifier → effect. | Also adds a small charge. |
| Splitter | 1×1 | passive | Has 2 output wires and relays every signal to all of them. | Also charges its targets 0.2s. |
| Aether Battery | 1×2 | passive | Stores 0.4s per activation wired in, plus wasted charge. At 2.5s it discharges into its output. | Adjacent items gain 10% haste. |
| War Drum | 2×1 | 5s | Adjacent items gain +12% haste (stacks). | Also +8% damage. |
| Phoenix Feather | 1×1 | passive | Below 50% health, all items gain +35% haste. | Also restores 30% health. |
| Overflow Chalice | 1×1 | 5s | Heals 8. Overhealing becomes Shield (60%). | 130% of overheal becomes Shield. |
| Heartwood Club | 1×2 | 3.8s | Deals 4 + 8% of your max health. | Each swing adds 8 max health. |
| Plague Censer | 1×2 | 4s | Applies 4 Poison and Slows 1s. | Also applies 4 Burn. |
| Toxic Merchant | 1×1 | passive | Every 4th Poison tick pays 1 gold. | Gold also charges its output. |
| Alembic | 1×1 | 3.2s | Transmutes venom: heals 3 + 60% of the enemy’s Poison. | Also shields from Poison. |
| Frost Crystal | 1×1 | passive | Every 8th hit Freezes the enemy for 1s. | Freezes every 5th hit. |
| Storm Rod | 1×2 | 4.2s | Calls Lightning for 20. | Strikes twice. |
| Imp Totem | 1×1 | passive | Every 5th status you inflict summons a fiery Imp. | Summons every 3rd status. |
| Ancient Tome | 1×1 | 3.5s | Deals 9 damage, +8 per unique status inflicted. Each new status: +30% power. | +70% per new status. |
| Necromancer Staff | 1×2 | 4s | Raises a Skeleton. | Raises two. |
| Soul Harvester | 1×1 | passive | Summon deaths yield a Soul; each Soul gives weapons +1 damage. | +3 damage per Soul. |
| Sacrifice Altar | 2×1 | 3.5s | Sacrifices a summon: weapons gain +18% damage and adjacent items charge 1s. | +42% damage per sacrifice. |

## Rare items (9 gold)

| Item | Size | Cooldown | Effect | Level 3 |
|---|---|---|---|---|
| Colossus Maul | 2×2 | 5.5s | A crushing blow for 48 damage. | Each swing grants shield from max health. |
| Soul Scythe | 1×2 | 3.6s | Deals 14 damage, +6 per Soul. | Every 3rd swing harvests a Soul. |
| Time Engine | 1×1 | passive | WIRE IN: critical hits charge the item this is wired to by 0.7s (the source if unwired). | Charged items also gain +3% damage. |
| Accumulator | 2×1 | passive | WIRE IN: stores triggers. Every 6th, the item it is wired to activates twice. | Needs only 4 triggers. |
| Lodestone | 1×1 | passive | WIRE IN: copies 40% of the source’s stat gains to the item this is wired to. | Adjacent items gain +15% power. |
| Hourglass | 1×2 | passive | Every 5th item activation charges the item this is wired to by 1s. | Triggers every 4th activation. |
| Spiked Aegis | 2×2 | 6s | Grants 18 Shield. Whenever you gain Shield, deals 35% of it as damage. | Retaliates for 80%. |
| Retribution Orb | 1×1 | passive | Effective healing also deals 80% of it as damage. | Deals 180% of healing. |
| Golden Idol | 1×2 | passive | Weapons gain +1.5% damage per gold held, and +8% per gold earned in battle. | +3% per gold held. |
| Serpent Shrine | 2×2 | 4.5s | Mints gold. Every 3rd gold earned summons a venomous Serpent; starts with 1 per 25 gold held. | Every gold summons a Serpent. |
| Thunder Heart | 1×1 | passive | Freezing an enemy calls Lightning for 35. | Also charges adjacent items. |
| Volcano Core | 2×1 | passive | Lightning strikes apply 6 Burn. | Applies 16 Burn. |

## Legendary items (14 gold)

| Item | Size | Cooldown | Effect | Level 3 |
|---|---|---|---|---|
| Mirror of Echoes | 1×2 | passive | WIRE IN: every 5th activation received is repeated. | Echoes every 3rd activation. |
| World Tree | 2×2 | 4s | Heals 14 and grows max health by 6. 15% of all healing becomes max health. | A third of healing becomes max health. |
| Lich Crown | 2×1 | passive | Every 3rd Soul raises a mighty Wraith. | Each summon empowers weapons by 4%. |

## Heroes

- **Chronomancer (Vesper)** — Borrowed Time: every 7th item activation charges all your items by 0.6s.
- **Alchemist (Morrow)** — Catalyst: statuses are 25% stronger. +3 gold per victory.
- **Necromancer (Ilse)** — Undying Court: start each battle with a Skeleton. Fallen summons may rise again (35%).
- **Juggernaut (Brannoc)** — Iron Vigil: +25% max health, start shielded (12%). Half of overhealing becomes Shield.

## Relics

- **Spare Filament** — +1 wire connection.
- **Titan Marrow** — +25% max health.
- **Honed Edges** — Weapons deal +25% damage.
- **Loaded Fate** — All items +10% crit chance.
- **Cruel Geometry** — +60% critical damage.
- **Deep Purse** — Gain 14 gold now.
- **Victory Tithe** — +3 gold after every victory.
- **Bone Standard** — Summons have +60% health and damage.
- **Black Venom** — Poison is 40% stronger.
- **Everflame** — Burn is 50% stronger.
- **Bastion Seal** — Shields are 35% stronger.
- **Saint’s Phial** — Healing is 35% stronger.
- **Wound Spring** — Items start battle 50% charged.
- **Deep Winter** — Freezes last 50% longer.
- **Long Conduit** — Signals travel 2 wires further and every relay adds +25% power.
- **Braided Wire** — Every item gets a second output wire. +1 wire.
- **Opening Echo** — Each item’s first activation repeats.
- **Overclock** — Items can activate far more often (min interval 0.2s).
- **Red Thirst** — Heal for 8% of all hit damage.
- **Master’s Forge** — Upgrade a random item on your grid.

## Enemies

| Enemy | Traits |
|---|---|
| Scrap Goblin | — |
| Ashen Raider | **Ambush**: Deals +80% damage for the first 7s. Punishes slow builds. |
| Stone Sentinel | **Adamant**: Takes 40% less of the bonus damage from critical hits. |
| Plague Doctor | **Cleanse**: Every 5s removes 40% of its Poison and Burn. |
| Rot Priest | **Rot**: Your healing is halved. |
| Grave Warden | **Cleave**: Every 4s damages all your summons. |
| Void Stalker | **Pierce**: Half of its damage ignores Shield. |
| Iron Carapace | **Iron Skin**: Each hit is reduced by a flat amount. Punishes tiny frequent hits. |
| Ember Fiend | **Ember Touch**: Its attacks set you Burning. |
| Bloodmoon Wolf | **Bloodfrenzy**: Gains +8% damage every 3s. |
| Clockwork Duelist | **Overwind**: Attacks faster the longer the battle lasts. |
| Frost Revenant | **Chill**: Every 6s slows your items for 2s. |
| Mirror Shade | **Barrier**: Raises a Shield every 6s. |
| Bog Troll | **Regrowth**: Recovers 2% health every second. |
| The Brass Tyrant (boss) | **Iron Skin**: Each hit is reduced by a flat amount. Punishes tiny frequent hits. **Barrier**: Raises a Shield every 6s. |
| Hollow Matriarch (boss) | **Leech**: Heals for half the health damage it deals. **Cleave**: Every 4s damages all your summons. **Cleanse**: Every 5s removes 40% of its Poison and Burn. |
| The Null Architect (boss) | **Entropy**: Every 9s cleanses all statuses and halves the damage bonuses your items gained this battle. **Pierce**: Half of its damage ignores Shield. **Bloodfrenzy**: Gains +8% damage every 3s. |
