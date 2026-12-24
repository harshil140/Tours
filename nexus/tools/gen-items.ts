/* Writes ITEMS.md from the game data, so the reference can't drift from the game. */
import { writeFileSync } from 'node:fs';
import { ITEMS, PRICE, itemText } from '../src/data/items';
import { ENEMIES, TRAITS } from '../src/data/enemies';
import { HEROES } from '../src/data/heroes';
import { RELICS } from '../src/data/relics';

const L: string[] = ['# Item and synergy reference', '', '_Generated from `src/data` by `npm run docs`. Numbers in text are for level 1._', ''];
L.push('## How wires work', '',
  '- A wire goes from a **source** to a **destination**. When the source activates, deals damage, crits, heals, shields, inflicts a status, summons or gains stats, that event travels down the wire.',
  '- Events keep travelling to further wired items (3 wires deep; more with Long Conduit). Each item reacts once per chain.',
  '- Each item has one output (Splitter has 2–3). Any number of wires can go in. You start with 3 wires.',
  '- Some items also act **on** the item they are wired to (Time Engine, Hourglass, Grave Bell, Battery, Accumulator, Lodestone).', '');
L.push('## Loops to try (spoilers)', '',
  '| Build | Wiring | Why it snowballs |', '|---|---|---|',
  '| Perpetual Edge | Rapid Blade → Blood Crystal → Time Engine → Rapid Blade | Each strike adds crit; crits recharge the blade |',
  '| Echo Chamber | Needle Swarm → Splitter → Mirror, Vampire Fang | Fast attacks feed echoes and healing at once |',
  '| Red Ledger | Fang + Retribution Orb + World Tree | Damage → healing → more damage and max health |',
  '| Funeral Engine | Necromancer Staff, Death Bomb, Soul Harvester, Lich Crown, Sacrifice Altar | Deaths feed Souls, Souls feed Wraiths |',
  '| Tempest | Needle Swarm, Frost Crystal, Thunder Heart, Volcano Core, Ancient Tome | Hits → Freeze → Lightning → Burn → new-status power |',
  '| Iron Tide | Guardian Shield, Spiked Aegis, Bulwark Ram, Overflow Chalice | Shield is both armour and damage |',
  '| Black Market | Venom Daggers, Toxic Merchant, Golden Idol, Gilded Pistol, Serpent Shrine | Poison → gold → damage |', '');
for (const rarity of Object.keys(PRICE) as (keyof typeof PRICE)[]) {
  L.push(`## ${rarity[0].toUpperCase() + rarity.slice(1)} items (${PRICE[rarity]} gold)`, '', '| Item | Size | Cooldown | Effect | Level 3 |', '|---|---|---|---|---|');
  for (const i of ITEMS.filter((x) => x.rarity === rarity)) L.push(`| ${i.name} | ${i.w}×${i.h} | ${i.cd ? i.cd + 's' : 'passive'} | ${itemText(i, 1)} | ${i.up3 ?? '—'} |`);
  L.push('');
}
L.push('## Heroes', '', ...HEROES.map((h) => `- **${h.title} (${h.name})** — ${h.passive}`), '');
L.push('## Relics', '', ...RELICS.map((r) => `- **${r.name}** — ${r.text}`), '');
L.push('## Enemies', '', '| Enemy | Traits |', '|---|---|',
  ...ENEMIES.map((e) => `| ${e.name}${e.boss ? ' (boss)' : ''} | ${e.traits.map((t) => `**${TRAITS[t].name}**: ${TRAITS[t].text}`).join(' ') || '—'} |`), '');
writeFileSync('ITEMS.md', L.join('\n'));
console.log('ITEMS.md written');
