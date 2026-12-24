/* Shared app state, persistence and HTML helpers. */
import { ENEMY } from '../data/enemies';
import { HERO } from '../data/heroes';
import { ITEM, itemText } from '../data/items';
import { RELIC } from '../data/relics';
import { COLS, type RunState } from '../engine/run';
import type { Placed, Wire } from '../engine/types';
import { analyzeWires } from '../engine/wiring';
import { icon } from './icons';

export const SAVE_KEY = 'nexus-save-v1';
export const SANDBOX_KEY = 'nexus-sandbox-v1';
export const META_KEY = 'nexus-meta-v1';

export interface Meta { runs: number; wins: number; bestFight: number; bestDps: number; muted: boolean }

const memory = new Map<string, string>();
export function load<T>(key: string): T | null {
  try {
    const s = localStorage.getItem(key) ?? memory.get(key);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    const s = memory.get(key);
    return s ? (JSON.parse(s) as T) : null;
  }
}
export function save(key: string, value: unknown) {
  const s = JSON.stringify(value);
  memory.set(key, s);
  try { localStorage.setItem(key, s); } catch { /* private mode: keep in memory */ }
}
export function erase(key: string) {
  memory.delete(key);
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}
/** A save is only usable if every id in it still exists. */
export function validRun(r: RunState | null): r is RunState {
  return !!r && r.v === 1 && !!HERO[r.hero] && !!ENEMY[r.enemyId] && r.relics.every((x) => RELIC[x]) && Array.isArray(r.items) && r.items.every((i) => ITEM[i.id]) && r.shop.every((o) => ITEM[o.id]);
}

export const meta: Meta = { runs: 0, wins: 0, bestFight: 0, bestDps: 0, muted: false, ...load<Meta>(META_KEY) };
export const saveMeta = () => save(META_KEY, meta);

export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
export const app = () => $('#app');
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const fmt = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n)));

/** Delegated click handling: elements carry data-act (and optional data-arg). */
export type Handler = (arg: string, el: HTMLElement) => void;
let actions: Record<string, Handler> = {};
export const setActions = (a: Record<string, Handler>) => { actions = a; };
export const runAction = (name: string, arg: string, el: HTMLElement) => actions[name]?.(arg, el);

let toastTimer = 0;
export function toast(msg: string) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('show'), 2200);
}

export function modal(html: string) {
  closeModal();
  const m = document.createElement('div');
  m.id = 'modal';
  m.innerHTML = `<div class="sheet">${html}<button class="btn wide ghost" data-act="close">Close</button></div>`;
  m.addEventListener('click', (e) => { if (e.target === m) closeModal(); });
  document.body.appendChild(m);
}
export const closeModal = () => $('#modal')?.remove();

export const cdText = (cd: number) => (cd ? `${cd}s` : 'passive');
export function itemCard(id: string, lvl: number, extra = ''): string {
  const d = ITEM[id];
  return `<div class="card r-${d.rarity}"><div class="card-head">${icon(d.icon, 'big t-' + d.tags[0])}
    <div><b>${d.name}</b><small><span class="rar">${d.rarity}</span> · ${d.tags.join(', ')} · ${d.w}×${d.h} · ${cdText(d.cd)}${d.crit ? ` · ${d.crit}% crit` : ''}</small>
    <span class="pips">${'◆'.repeat(lvl)}${'◇'.repeat(3 - lvl)}</span></div></div>
    <p>${esc(itemText(d, lvl))}</p>${d.up3 && lvl < 3 ? `<p class="up">◆◆◆ ${esc(d.up3)}</p>` : ''}${extra}</div>`;
}

export interface BoardOpts { items: Placed[]; wires: Wire[]; rows: number; selected?: number; wireFrom?: number; hints?: Set<number>; live?: boolean }
const pct = (v: number, of: number) => `${(v / of) * 100}%`;

export function boardHtml(o: BoardOpts): string {
  const cells = Array.from({ length: o.rows * COLS }, (_, i) =>
    `<div class="cell" data-act="cell" data-arg="${i % COLS},${Math.floor(i / COLS)}" style="grid-column:${(i % COLS) + 1};grid-row:${Math.floor(i / COLS) + 1}"></div>`).join('');
  const items = o.items.filter((p) => p.x >= 0).map((p) => {
    const d = ITEM[p.id];
    const cls = [`item r-${d.rarity}`, o.selected === p.uid ? 'sel' : '', o.wireFrom === p.uid ? 'src' : '', o.hints?.has(p.uid) ? 'hint' : ''].join(' ');
    return `<button class="${cls}" data-act="item" data-arg="${p.uid}" data-uid="${p.uid}" aria-label="${d.name} level ${p.lvl}"
      style="left:${pct(p.x, COLS)};top:${pct(p.y, o.rows)};width:${pct(d.w, COLS)};height:${pct(d.h, o.rows)}">
      <span class="face">${o.live && d.cd ? '<i class="cdfill"></i>' : ''}${icon(d.icon, 't-' + d.tags[0])}
      <span class="lv">${'◆'.repeat(p.lvl)}</span>${d.cd ? `<span class="cd">${d.cd}s</span>` : ''}${d.w + d.h > 2 ? `<span class="nm">${d.name}</span>` : ''}</span></button>`;
  }).join('');
  return `<div class="board" style="--rows:${o.rows}"><div class="cells">${cells}</div>${items}<svg class="wires" aria-hidden="true"></svg></div>`;
}

/** Draw wires over a rendered board (needs layout, so call after insertion). */
export function drawWires(board: HTMLElement, items: Placed[], wires: Wire[], selected?: number, hops = 3) {
  const svg = $<SVGSVGElement>('.wires', board);
  if (!svg) return;
  const box = board.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  const info = analyzeWires(items.filter((i) => i.x >= 0), wires, hops);
  const center = (uid: number) => {
    const el = $(`.item[data-uid="${uid}"]`, board);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, r: Math.min(r.width, r.height) / 2 };
  };
  svg.innerHTML = wires.map((w) => {
    const a = center(w.from), b = center(w.to);
    if (!a || !b) return '';
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const bend = Math.min(22, len * 0.18);
    const cx = (a.x + b.x) / 2 - (dy / len) * bend, cy = (a.y + b.y) / 2 + (dx / len) * bend;
    const trim = (p: { x: number; y: number }, d: number) => {
      const l = Math.hypot(cx - p.x, cy - p.y) || 1;
      return { x: p.x + ((cx - p.x) / l) * d, y: p.y + ((cy - p.y) / l) * d };
    };
    const s = trim(a, a.r * 0.45), e = trim(b, b.r * 0.6);
    const ang = Math.atan2(e.y - cy, e.x - cx);
    const head = [[0, 0], [-9, 5], [-9, -5]].map(([x, y]) => `${e.x + x * Math.cos(ang) - y * Math.sin(ang)},${e.y + x * Math.sin(ang) + y * Math.cos(ang)}`).join(' ');
    const on = info.get(`${w.from}>${w.to}`)?.active;
    const hi = selected !== undefined && (w.from === selected || w.to === selected);
    return `<g class="${on ? 'on' : 'off'}${hi ? ' hi' : ''}" data-wire="${w.from}>${w.to}"><path class="under" d="M${s.x} ${s.y}Q${cx} ${cy} ${e.x} ${e.y}"/><path class="line" d="M${s.x} ${s.y}Q${cx} ${cy} ${e.x} ${e.y}"/><polygon points="${head}"/></g>`;
  }).join('');
}
