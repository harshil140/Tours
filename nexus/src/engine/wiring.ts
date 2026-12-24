/* Which wires actually do something: used by the UI to explain links and by the balance bot. */
import { ITEM } from '../data/items';
import type { ItemDef, SignalKind } from './types';

/** Signals an item can produce on its own. */
export function emits(def: ItemDef): Set<SignalKind> {
  const s = new Set<SignalKind>();
  if (def.cd > 0) s.add('use');
  for (const a of def.abilities) {
    if (a.on.startsWith('link:')) continue;
    for (const e of a.do) {
      if (e.k === 'damage' || e.k === 'lightning') { s.add('hit'); s.add('crit'); }
      if (e.k === 'heal') { s.add('heal'); s.add('crit'); }
      if (e.k === 'shield') { s.add('shield'); s.add('crit'); }
      if (e.k === 'status') s.add('status');
      if (e.k === 'summon') s.add('summon');
    }
  }
  if (def.tags.includes('weapon')) s.add('grow');
  return s;
}
export const listensTo = (def: ItemDef): SignalKind[] =>
  [...new Set(def.abilities.filter((a) => a.on.startsWith('link:')).map((a) => a.on.slice(5) as SignalKind))];

/** True when wiring from → to can matter, either directly or by relaying onward. */
export function wireUseful(from: ItemDef, to: ItemDef): boolean {
  const out = emits(from);
  if (listensTo(to).some((k) => out.has(k))) return true;
  if (to.relay || to.outputs) return true;
  // Engines that push to their output are meaningful targets for a wire from them.
  return from.abilities.some((a) => a.do.some((e) => e.t === 'out'));
}
export const ITEM_IDS = Object.keys(ITEM);

export interface WireInfo { active: boolean; notes: string[] }
const VERB: Record<SignalKind, string> = {
  use: 'activates', hit: 'deals damage', crit: 'crits', heal: 'heals', shield: 'shields', status: 'inflicts a status', summon: 'summons', grow: 'gains stats',
};
const usesOutput = (d: ItemDef) => d.abilities.some((a) => a.do.some((e) => e.t === 'out' || (e.k === 'store')));

/** Explain every wire in a board: which signals reach which listeners, including relays. */
export function analyzeWires(
  items: { uid: number; id: string }[], wires: { from: number; to: number }[], maxHops = 3,
): Map<string, WireInfo> {
  const def = new Map(items.map((i) => [i.uid, ITEM[i.id]]));
  const info = new Map<string, WireInfo>(wires.map((w) => [`${w.from}>${w.to}`, { active: false, notes: [] }]));
  const note = (key: string, text: string) => {
    const x = info.get(key);
    if (!x) return;
    x.active = true;
    if (!x.notes.includes(text)) x.notes.push(text);
  };
  for (const origin of items) {
    const od = def.get(origin.uid)!;
    const out = emits(od);
    const seen = new Set([origin.uid]);
    let frontier = wires.filter((w) => w.from === origin.uid).map((w) => ({ node: w.to, path: [`${w.from}>${w.to}`] }));
    for (let hop = 0; hop < maxHops && frontier.length; hop++) {
      const next: typeof frontier = [];
      for (const f of frontier) {
        if (seen.has(f.node)) continue;
        seen.add(f.node);
        const nd = def.get(f.node);
        if (!nd) continue;
        const heard = listensTo(nd).filter((k) => out.has(k));
        if (heard.length) for (const key of f.path) note(key, `${nd.name} reacts when ${od.name} ${heard.map((k) => VERB[k]).join(' or ')}`);
        for (const w of wires) if (w.from === f.node) next.push({ node: w.to, path: [...f.path, `${w.from}>${w.to}`] });
      }
      frontier = next;
    }
  }
  for (const w of wires) {
    const a = def.get(w.from), b = def.get(w.to);
    if (a && b && usesOutput(a)) note(`${w.from}>${w.to}`, `${b.name} is the target of ${a.name}`);
  }
  return info;
}
