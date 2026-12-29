import { Ability, Cat, Element, ItemDef } from './types'
import { Rng } from './rng'

/** Names and flavour are chosen from what the item does, so a name is always an honest hint. */
type Core = Omit<ItemDef, 'id' | 'name' | 'flavor' | 'art'>
const NOUN: Record<Cat, string[]> = {
  sword: ['Blade', 'Longsword', 'Sabre', 'Falchion', 'Greatsword', 'Edge'], dagger: ['Dagger', 'Stiletto', 'Fang', 'Shiv', 'Needle', 'Kris'], bow: ['Bow', 'Longbow', 'Recurve', 'Arbalest'], hammer: ['Hammer', 'Maul', 'Mallet', 'Gavel'],
  spear: ['Spear', 'Lance', 'Pike', 'Glaive'], scythe: ['Scythe', 'Reaper', 'Sickle'], shield: ['Shield', 'Aegis', 'Bulwark', 'Buckler', 'Rampart'], staff: ['Staff', 'Rod', 'Sceptre', 'Wand'], chakram: ['Chakram', 'Ring-blade', 'Discus', 'Halo'],
  claw: ['Claw', 'Talon', 'Gauntlet', 'Katar'], spellbook: ['Ledger', 'Grimoire', 'Codex', 'Almanac', 'Tome'], potion: ['Tonic', 'Philtre', 'Draught', 'Elixir', 'Brew'], scroll: ['Scroll', 'Writ', 'Contract', 'Edict', 'Chart'], crystal: ['Crystal', 'Prism', 'Shard', 'Geode', 'Lens'],
  relic: ['Relic', 'Reliquary', 'Bone', 'Icon', 'Urn'], talisman: ['Talisman', 'Charm', 'Amulet', 'Knot', 'Eye'], ring: ['Ring', 'Band', 'Signet', 'Loop'], crown: ['Crown', 'Circlet', 'Diadem', 'Coronet'], artifact: ['Mirror', 'Hourglass', 'Orrery', 'Clock', 'Mask', 'Sundial'],
  totem: ['Totem', 'Idol', 'Standing Stone', 'Pillar'], machine: ['Engine', 'Automaton', 'Bellows', 'Loom', 'Gearbox', 'Press'], familiar: ['Raven', 'Moth', 'Toad', 'Cat', 'Newt', 'Owl'], container: ['Satchel', 'Coffer', 'Egg', 'Jar', 'Lantern', 'Chest'], asset: ['Coin', 'Bond', 'Purse', 'Deed', 'Abacus', 'Ingot'],
  cursed: ['Effect', 'Nail', 'Doll', 'Thorn', 'Tooth', 'Heart'], effigy: ['Effigy', 'Puppet', 'Bell', 'Totentanz', 'Cairn'],
}
const ADJ: Record<Element, string[]> = {
  fire: ['Cinder', 'Ember', 'Smouldering', 'Kiln-fired', 'Scorched'], frost: ['Frost', 'Rime', 'Glacial', 'Winterbound', 'Hoar'], poison: ['Venom', 'Blighted', 'Toadstool', 'Verdigris', 'Septic'], lightning: ['Storm', 'Galvanic', 'Crackling', 'Tempest', 'Static'],
  shadow: ['Dusk', 'Umbral', 'Midnight', 'Lampless', 'Grave'], arcane: ['Runed', 'Sigil', 'Astral', 'Learned', 'Glyph'], holy: ['Hallowed', 'Votive', 'Dawn', 'Gilt', 'Oathbound'], blood: ['Blood', 'Crimson', 'Butcher\'s', 'Sanguine', 'Leech'],
  nature: ['Bramble', 'Mossy', 'Antler', 'Wildwood', 'Rootbound'], time: ['Ticking', 'Belated', 'Clockwork', 'Yesterday\'s', 'Patient'], void: ['Null', 'Hollow', 'Unmade', 'Starless', 'Absent'],
}
const OF: [((a: Ability) => boolean), string[]][] = [
  [a => a.do.some(f => (f.op === 'gain' || f.op === 'steal') && f.res === 'gold'), ['Greed', 'Interest', 'the Tithe', 'Small Change']],
  [a => a.do.some(f => f.op === 'repeat' || f.op === 'copy'), ['Echoes', 'Madness', 'the Understudy', 'Second Thoughts']],
  [a => a.do.some(f => f.op === 'destroy'), ['Sacrifice', 'the Pyre', 'Hunger']],
  [a => a.do.some(f => f.op === 'summon'), ['the Procession', 'Many Hands', 'the Unburied']],
  [a => a.do.some(f => f.op === 'freeze' || f.op === 'slow' || f.op === 'silence'), ['Stillness', 'Hush', 'the Long Pause']],
  [a => a.do.some(f => f.op === 'haste' || f.op === 'charge'), ['Haste', 'Borrowed Minutes', 'the Rush']],
  [a => a.do.some(f => f.op === 'convert'), ['Exchange', 'the Barter', 'Transmutation']],
  [a => a.do.some(f => f.op === 'grow'), ['Patience', 'Growth', 'the Apprentice']],
  [a => a.do.some(f => f.op === 'ward'), ['Reprisal', 'Thorns']],
  [a => a.do.some(f => f.op === 'buff'), ['Command', 'the Conductor', 'Leverage']],
  [a => a.on.on === 'lowHp' || !!a.cost && a.cost.res === 'hp', ['Desperation', 'the Last Bid']],
  [a => a.on.on === 'activate' && (a.on.scope === 'adj' || a.on.scope === 'left' || a.on.scope === 'right'), ['Neighbours', 'Good Company']],
  [a => a.do.some(f => f.op === 'heal'), ['Mending', 'the Physician']],
  [a => a.do.some(f => f.op === 'shield'), ['the Rampart', 'Shelter']],
  [a => a.on.on === 'activate' && a.on.scope === 'foe', ['Spite', 'the Eavesdropper']],
]
export function nameFor(rng: Rng, d: Core): string {
  const noun = rng.pick(NOUN[d.cat]), adj = rng.pick(ADJ[d.element])
  const main = d.abilities.filter(a => !(d.curse && a === d.abilities[0]))
  const of = OF.filter(([t]) => main.some(t))
  const style = rng.int(10)
  const pre = d.curse && d.cat !== 'cursed' ? 'Cursed ' : ''
  if (of.length && (style < 4 || d.rarity >= 4)) return `${pre}${d.rarity >= 3 && style % 2 ? adj + ' ' : ''}${noun} of ${rng.pick(of[0][1].filter(x => !x.includes(noun)))}`
  if (style === 9 && d.size === 1 && /^[A-Z][a-z]+$/.test(adj)) return pre + adj + noun.toLowerCase()
  return `${pre}${adj} ${noun}`
}
const LINES: Record<Element, string[]> = {
  fire: ['Still warm from its last owner.', 'The smith quit the day after making it.', 'Do not store near receipts.'], frost: ['It has never once been hurried.', 'Breath fogs around the price tag.', 'Winter sold it to pay a debt.'],
  poison: ['The seller wears gloves. You should wonder.', 'Smells faintly of almonds and regret.', 'Tested on kings.'], lightning: ['It hums when you lie near it.', 'Handle with one hand only.', 'It struck the same buyer twice.'],
  shadow: ['It casts a shadow that arrives late.', 'Paid for in names.', 'The candle leans away from it.'], arcane: ['The footnotes argue with each other.', 'Each rune has been crossed out once.', 'It corrects your arithmetic.'],
  holy: ['Blessed by someone who meant it.', 'It forgives, but it keeps count.', 'Bells ring when it is haggled over.'], blood: ['It knows your resting pulse.', 'The stain is part of the design.', 'A fair trade, says the blade.'],
  nature: ['Water it, or do not. It remembers.', 'Something inside is hibernating.', 'Grown, not made.'], time: ['Purchased tomorrow, delivered last week.', 'It is always almost noon.', 'The warranty has always just expired.'],
  void: ['There used to be more of it.', 'The catalogue has a blank page here.', 'Weighs less the longer you hold it.'],
}
const CURSED = ['No refunds, says the sign. No returns, says the thing.', 'The last owner paid you to take it.', 'It was cheaper yesterday. It was also quieter.']
export const flavorFor = (rng: Rng, d: Core): string => rng.pick(d.curse ? CURSED : LINES[d.element])
