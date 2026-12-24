/* Preparation screen: shop (or sandbox catalog), item details, grid, wires, storage. */
import { Battle } from '../engine/combat';
import * as R from '../engine/run';
import type { RunState } from '../engine/run';
import { listensTo, analyzeWires, wireUseful } from '../engine/wiring';
import { ENEMIES, ENEMY, TRAITS } from '../data/enemies';
import { HERO, HEROES } from '../data/heroes';
import { ITEM, ITEMS } from '../data/items';
import { RELIC, RELICS } from '../data/relics';
import type { Tag } from '../engine/types';
import { $, app, boardHtml, closeModal, drawWires, esc, fmt, itemCard, modal, setActions, toast, META_KEY, meta, save, saveMeta } from './common';
import { enemyArt, icon } from './icons';
import { sfx, setMuted } from './audio';

export interface PrepHooks {
  persist: () => void;
  fight: () => void;
  home: () => void;
  help: () => void;
}

interface View { selected?: number; offer?: number; wireMode: boolean; wireFrom?: number; filter: string; level: number; simText: string }
const view: View = { wireMode: false, filter: 'all', level: 1, simText: '' };
export const resetView = () => { Object.assign(view, { selected: undefined, offer: undefined, wireMode: false, wireFrom: undefined, simText: '' }); };

let run: RunState;
let hooks: PrepHooks;

export function renderPrep(r: RunState, h: PrepHooks) {
  run = r;
  hooks = h;
  if (view.selected !== undefined && !run.items.some((i) => i.uid === view.selected)) view.selected = undefined;
  const sb = !!run.sandbox;
  const hero = HERO[run.hero];
  const enemy = ENEMY[run.enemyId];
  const eb = new Battle(R.setupBattle(run), true);
  const wireHints = view.wireFrom !== undefined ? hintsFor(view.wireFrom) : undefined;
  const scroll = $('.panel')?.scrollTop ?? 0;
  app().className = 'prep';
  app().innerHTML = `
  <header class="top">
    ${sb ? '<b class="sbx">SANDBOX</b>' : `<span class="hearts" aria-label="${run.hearts} lives">${'♥'.repeat(run.hearts)}<i>${'♥'.repeat(R.HEARTS - run.hearts)}</i></span>`}
    <span>Fight <b>${run.fight}</b>/${R.FIGHTS}</span>
    <button class="chip" data-act="hero" style="--c:${hero.color}">${icon(hero.icon)} ${sb ? hero.title : 'Lv ' + R.level(run)}</button>
    <span class="gold">${icon('coin')} <b>${sb ? '∞' : run.gold}</b></span>
    <button class="icbtn" data-act="menu" aria-label="Menu">${icon('menu')}</button>
  </header>
  <button class="foe ${enemy.boss ? 'boss' : ''}" data-act="foe">
    <span class="portrait">${enemyArt(enemy.art.body, enemy.art.hue, enemy.art.eye)}</span>
    <span class="who"><b>${enemy.name}</b><small>${eb.enemy.maxHp} HP ${enemy.traits.map((t) => `<em>${TRAITS[t].name}</em>`).join('')}</small></span>
    <span class="more">${run.elite ? '<em class="elite">ELITE</em>' : sb ? 'change' : 'details'} ›</span>
  </button>
  <section class="panel">${view.selected !== undefined ? detailHtml() : view.offer !== undefined ? offerHtml() : sb ? catalogHtml() : shopHtml()}</section>
  <section class="bench">
    <div class="bench-head">
      <span class="wirecount">${icon('wire')} Wires <b>${run.wires.length}</b>/${sb ? '∞' : run.maxWires}</span>
      <span class="hint">${view.wireMode ? (view.wireFrom === undefined ? 'Tap a source item' : 'Now tap the destination') : ''}</span>
      <button class="btn small ${view.wireMode ? 'on' : ''}" data-act="wiremode">${view.wireMode ? 'Done' : 'Wire'}</button>
    </div>
    ${boardHtml({ items: run.items, wires: run.wires, rows: run.rows, selected: view.selected, wireFrom: view.wireFrom, hints: wireHints })}
    <div class="stash" data-act="stashzone"><span>Storage</span>${Array.from({ length: R.STORAGE }, (_, i) => {
      const p = R.stored(run)[i];
      return p ? `<button class="item r-${ITEM[p.id].rarity} ${view.selected === p.uid ? 'sel' : ''}" data-act="item" data-arg="${p.uid}" data-uid="${p.uid}" aria-label="${ITEM[p.id].name} in storage"><span class="face">${icon(ITEM[p.id].icon, 't-' + ITEM[p.id].tags[0])}<span class="lv">${'◆'.repeat(p.lvl)}</span></span></button>`
        : '<button class="slot" data-act="store" aria-label="Empty storage slot"></button>';
    }).join('')}</div>
  </section>
  <footer class="bar">
    <button class="btn ghost" data-act="relics">${icon('gem')} ${sb ? 'Setup' : `Relics ${run.relics.length}`}</button>
    ${sb ? `<button class="btn ghost" data-act="simulate">${icon('dice2')} Simulate</button>` : `<button class="btn ghost" data-act="foe">${icon('skull')} Enemy</button>`}
    <button class="btn primary" data-act="fight">${icon('sword')} Fight</button>
  </footer>`;
  const panel = $('.panel');
  panel.scrollTop = scroll;
  requestAnimationFrame(redrawWires);
  bindActions();
  bindDrag();
}

export function redrawWires() {
  const b = $('.prep .board');
  if (b) drawWires(b, run.items, run.wires, view.selected, 3 + R.modsOf(run).hops);
}

function hintsFor(from: number): Set<number> {
  const a = run.items.find((i) => i.uid === from)!;
  return new Set(R.onGrid(run).filter((b) => b.uid !== from && wireUseful(ITEM[a.id], ITEM[b.id])).map((b) => b.uid));
}

function shopHtml(): string {
  const spool = run.spoolBought < R.act(run.fight);
  const cost = R.rerollCost(run);
  return `<div class="shop">${run.shop.map((o, i) => {
    const d = ITEM[o.id];
    if (o.sold) return '<div class="offer sold">Sold</div>';
    const up = R.mergeTarget(run, o);
    return `<button class="offer r-${d.rarity}" data-act="offer" data-arg="${i}">
      ${up ? '<em class="upbadge">▲</em>' : ''}${icon(d.icon, 't-' + d.tags[0])}<span class="nm">${d.name}</span>
      <span class="lv">${'◆'.repeat(o.lvl)}</span><span class="price ${run.gold < R.price(o) ? 'no' : ''}">${R.price(o)}g</span></button>`;
  }).join('')}</div>
  <div class="row">
    <button class="btn small" data-act="reroll" ${run.gold < cost ? 'disabled' : ''}>${icon('dice')} Reroll ${cost ? cost + 'g' : 'free'}</button>
    <button class="btn small ${run.locked ? 'on' : ''}" data-act="lock">${icon(run.locked ? 'lock' : 'unlock')} ${run.locked ? 'Held' : 'Hold'}</button>
    <button class="btn small" data-act="spool" ${spool && run.gold >= R.SPOOL_COST ? '' : 'disabled'}>${icon('wire')} ${spool ? `+1 wire ${R.SPOOL_COST}g` : 'Wire sold'}</button>
  </div>
  <p class="tip">${tip()}</p>`;
}

function tip(): string {
  if (!run.wires.length) return 'Tap <b>Wire</b>, then a source and a destination. Glowing items react to the source.';
  const info = analyzeWires(R.onGrid(run), run.wires, 3 + R.modsOf(run).hops);
  const dead = run.wires.filter((w) => !info.get(`${w.from}>${w.to}`)?.active).length;
  if (dead) return `${dead} grey wire${dead > 1 ? 's do' : ' does'} nothing yet. Tap an item to see why.`;
  return 'Buy a duplicate to upgrade an item. Level 3 changes how it behaves.';
}

function offerHtml(): string {
  const o = run.shop[view.offer!];
  if (!o || o.sold) { view.offer = undefined; return shopHtml(); }
  const up = R.mergeTarget(run, o);
  const poor = run.gold < R.price(o);
  return `<div class="detail">${itemCard(o.id, o.lvl, wirePreview(o.id))}
    <div class="row">
      <button class="btn ghost" data-act="back">Back</button>
      ${up ? `<button class="btn primary" data-act="buy" data-arg="merge" ${poor ? 'disabled' : ''}>Upgrade ▲ ${R.price(o)}g</button>` : ''}
      <button class="btn ${up ? '' : 'primary'}" data-act="buy" data-arg="new" ${poor ? 'disabled' : ''}>Buy ${up ? 'copy' : ''} ${R.price(o)}g</button>
    </div></div>`;
}

/** Which owned items would react to this one, and which it would react to. */
function wirePreview(id: string): string {
  const d = ITEM[id];
  const owned = [...new Set(run.items.filter((i) => i.id !== id).map((i) => i.id))].map((i) => ITEM[i]);
  const into = owned.filter((o) => listensTo(d).length && wireUseful(o, d)).slice(0, 4);
  const from = owned.filter((o) => listensTo(o).length && wireUseful(d, o)).slice(0, 4);
  const line = (label: string, l: typeof owned) => (l.length ? `<div class="syn">${label} ${l.map((o) => `<span>${icon(o.icon)} ${o.name}</span>`).join('')}</div>` : '');
  return line('Wire in from', into) + line('Wire out to', from);
}

function detailHtml(): string {
  const p = run.items.find((i) => i.uid === view.selected)!;
  const d = ITEM[p.id];
  const info = analyzeWires(R.onGrid(run), run.wires, 3 + R.modsOf(run).hops);
  const name = (uid: number) => ITEM[run.items.find((i) => i.uid === uid)!.id].name;
  const wires = run.wires.filter((w) => w.from === p.uid || w.to === p.uid).map((w) => {
    const i = info.get(`${w.from}>${w.to}`)!;
    return `<li class="${i.active ? 'on' : 'off'}"><span><b>${name(w.from)} → ${name(w.to)}</b><small>${i.active ? esc(i.notes.join('. ')) : 'Inactive: nothing here reacts yet.'}</small></span>
      <button class="icbtn" data-act="unwire" data-arg="${w.from},${w.to}" aria-label="Remove wire">✕</button></li>`;
  }).join('');
  const grown = p.grown ? `<p class="up">Permanent growth: +${p.grown} damage</p>` : '';
  return `<div class="detail">
    <div class="row">
      ${p.x >= 0 ? `<button class="btn primary" data-act="wirefrom">${icon('wire')} Wire</button><button class="btn" data-act="store">Store</button>` : '<button class="btn primary" data-act="equip">Equip</button>'}
      ${p.lvl < 3 ? `<button class="btn" data-act="forge" ${!run.sandbox && run.gold < R.forgeCost(p) ? 'disabled' : ''}>Forge ${run.sandbox ? '' : R.forgeCost(p) + 'g'}</button>` : ''}
      <button class="btn danger" data-act="sell">${run.sandbox ? 'Remove' : `Sell ${R.sellValue(p)}g`}</button>
      <button class="icbtn" data-act="back" aria-label="Close details">✕</button>
    </div>
    ${itemCard(p.id, p.lvl, grown + `<p class="meta">Outputs ${run.wires.filter((w) => w.from === p.uid).length}/${R.outputsOf(run, p)}${d.cd ? '' : ' · passive'}</p>`)}
    ${wires ? `<ul class="wirelist">${wires}</ul>` : ''}
    <p class="tip">Tap an empty cell (or drag) to move this item.</p></div>`;
}

const FILTERS: (Tag | 'all')[] = ['all', 'weapon', 'crystal', 'engine', 'relic', 'totem', 'tonic', 'armor'];
function catalogHtml(): string {
  const list = ITEMS.filter((d) => view.filter === 'all' || d.tags.includes(view.filter as Tag));
  return `<div class="row scrollx">${FILTERS.map((f) => `<button class="btn tiny ${view.filter === f ? 'on' : ''}" data-act="filter" data-arg="${f}">${f}</button>`).join('')}
    <button class="btn tiny" data-act="level">◆×${view.level}</button><button class="btn tiny danger" data-act="clear">Clear</button></div>
    ${view.simText ? `<div class="sim">${view.simText}</div>` : ''}
    <div class="catalog">${list.map((d) => `<button class="offer r-${d.rarity}" data-act="add" data-arg="${d.id}">${icon(d.icon, 't-' + d.tags[0])}<span class="nm">${d.name}</span></button>`).join('')}</div>`;
}

// ───────────── interaction ─────────────
function commit(sound?: Parameters<typeof sfx>[0]) {
  if (sound) sfx(sound);
  hooks.persist();
  renderPrep(run, hooks);
}

function doConnect(from: number, to: number) {
  if (run.sandbox) run.maxWires = 99;
  const had = run.wires.length;
  const err = R.connect(run, from, to);
  if (err) toast(err);
  else {
    const i = analyzeWires(R.onGrid(run), run.wires, 3 + R.modsOf(run).hops).get(`${from}>${to}`);
    if (i) toast(i.active ? i.notes[0] : 'Wired, but nothing reacts to this yet.');
    else if (run.wires.length < had) toast('Wire removed.');
  }
}

function tapItem(uid: number) {
  const p = run.items.find((i) => i.uid === uid)!;
  if (view.wireMode) {
    if (p.x < 0) return toast('Stored items cannot be wired.');
    if (view.wireFrom === undefined) view.wireFrom = uid;
    else if (view.wireFrom === uid) view.wireFrom = undefined;
    else { doConnect(view.wireFrom, uid); view.wireFrom = undefined; view.selected = undefined; return commit('wire'); }
    return commit('tap');
  }
  view.offer = undefined;
  view.selected = view.selected === uid ? undefined : uid;
  commit('tap');
}

function place(uid: number, x: number, y: number) {
  if (!R.moveItem(run, uid, x, y)) toast('It does not fit there.');
  commit('tap');
}

function bindActions() {
  setActions({
    close: () => closeModal(),
    item: (a) => tapItem(Number(a)),
    cell: (a) => {
      if (view.selected === undefined || view.wireMode) return;
      const [x, y] = a.split(',').map(Number);
      const p = run.items.find((i) => i.uid === view.selected)!;
      place(p.uid, x, y);
    },
    offer: (a) => { view.offer = Number(a); view.selected = undefined; commit('tap'); },
    back: () => { view.offer = undefined; view.selected = undefined; commit('tap'); },
    buy: (a) => {
      const res = R.buy(run, view.offer!, a === 'merge');
      if (res.error) return toast(res.error);
      view.offer = undefined;
      if (a === 'merge') { view.selected = res.uid; toast('Upgraded!'); }
      commit('buy');
    },
    reroll: () => { if (R.reroll(run)) commit('buy'); },
    lock: () => { run.locked = !run.locked; toast(run.locked ? 'Unsold offers will stay after the fight.' : 'Shop released.'); commit('tap'); },
    spool: () => { if (R.buySpool(run)) commit('wire'); },
    wiremode: () => { view.wireMode = !view.wireMode; view.wireFrom = undefined; view.selected = undefined; view.offer = undefined; commit('tap'); },
    wirefrom: () => { view.wireMode = true; view.wireFrom = view.selected; view.selected = undefined; commit('tap'); },
    unwire: (a) => { const [f, t] = a.split(',').map(Number); run.wires = run.wires.filter((w) => w.from !== f || w.to !== t); commit('tap'); },
    store: () => {
      if (view.selected === undefined) return;
      if (!R.toStorage(run, view.selected)) toast('Storage is full or item is already stored.');
      commit('tap');
    },
    stashzone: () => { /* slots handle taps */ },
    equip: () => {
      const p = run.items.find((i) => i.uid === view.selected)!;
      const s = R.findSpot(run, p.id);
      if (!s) return toast('No room: tap a grid cell to swap it in.');
      place(p.uid, s.x, s.y);
    },
    forge: () => {
      if (run.sandbox) { const p = run.items.find((i) => i.uid === view.selected)!; p.lvl = Math.min(3, p.lvl + 1); return commit('buy'); }
      const err = R.forge(run, view.selected!);
      if (err) return toast(err);
      commit('buy');
    },
    sell: () => { R.sell(run, view.selected!); if (run.sandbox) run.gold = 999999; view.selected = undefined; commit('buy'); },
    fight: () => {
      if (!R.onGrid(run).length) return toast('Put at least one item on the grid.');
      resetView();
      hooks.fight();
    },
    foe: () => (run.sandbox ? sandboxFoes() : foeModal()),
    elite: () => { run.elite = !run.elite; closeModal(); commit('tap'); },
    hero: () => { const h = HERO[run.hero]; modal(`<h2 style="color:${h.color}">${h.name}, ${h.title}</h2><p>${h.passive}</p>${run.sandbox ? '' : `<p class="meta">Level ${R.level(run)} · ${R.maxHp(run)} max health · XP ${run.xp % 3}/3<br>Each level adds health. From level 3 the first reroll in every shop is free.</p>`}`); },
    relics: () => (run.sandbox ? sandboxSetup() : modal(`<h2>Relics</h2>${run.relics.length ? run.relics.map((id) => `<div class="relic">${icon(RELIC[id].icon)}<span><b>${RELIC[id].name}</b><small>${RELIC[id].text}</small></span></div>`).join('') : '<p>Win fights to choose relics.</p>'}`)),
    menu: () => modal(`<h2>Menu</h2>
      <button class="btn wide" data-act="help">How to play</button>
      <button class="btn wide" data-act="mute">Sound: ${meta.muted ? 'off' : 'on'}</button>
      <button class="btn wide" data-act="home">Save & return to title</button>`),
    help: () => { closeModal(); hooks.help(); },
    mute: () => { meta.muted = !meta.muted; setMuted(meta.muted); saveMeta(); save(META_KEY, meta); closeModal(); },
    home: () => { closeModal(); resetView(); hooks.home(); },
    // sandbox
    filter: (a) => { view.filter = a; commit(); },
    level: () => { view.level = (view.level % 3) + 1; commit(); },
    clear: () => { run.items = []; run.wires = []; view.simText = ''; commit(); },
    add: (a) => { if (!R.addItem(run, a, view.level)) toast('Grid and storage are full.'); commit('buy'); },
    pickfoe: (a) => { run.enemyId = a; closeModal(); commit(); },
    fightnum: (a) => { run.fight = Math.max(1, Math.min(R.FIGHTS, run.fight + Number(a))); commit(); sandboxFoes(); },
    pickhero: (a) => { run.hero = a; commit(); sandboxSetup(); },
    togglerelic: (a) => { run.relics = run.relics.includes(a) ? run.relics.filter((x) => x !== a) : [...run.relics, a]; commit(); sandboxSetup(); },
    simulate: () => simulate(),
  });
}

function foeModal() {
  const e = ENEMY[run.enemyId];
  const b = new Battle(R.setupBattle(run), true);
  modal(`<div class="foe-big">${enemyArt(e.art.body, e.art.hue, e.art.eye)}</div><h2>${e.name}${e.boss ? ' — Boss' : ''}</h2>
    <p class="meta">${b.enemy.maxHp} HP · ${e.attacks.map((a) => `${a.name} every ${a.cd}s`).join(' · ')}</p>
    ${e.traits.length ? e.traits.map((t) => `<div class="relic">${icon('skull')}<span><b>${TRAITS[t].name}</b><small>${TRAITS[t].text}</small></span></div>`).join('') : '<p>No special tricks.</p>'}
    ${e.boss ? '' : `<button class="btn wide ${run.elite ? 'on' : ''}" data-act="elite">${run.elite ? 'Elite chosen: tap to back down' : 'Challenge Elite: tougher foe, +5 gold, +1 XP'}</button>`}
    <p class="meta">After ${30}s the Aether Storm damages both sides.</p>`);
}

function sandboxFoes() {
  modal(`<h2>Enemy</h2><div class="row"><button class="btn" data-act="fightnum" data-arg="-1">−</button><b>Fight ${run.fight} scaling</b><button class="btn" data-act="fightnum" data-arg="1">+</button>
    <button class="btn ${run.elite ? 'on' : ''}" data-act="elite">Elite</button></div>
    <div class="list">${ENEMIES.map((e) => `<button class="btn wide ${run.enemyId === e.id ? 'on' : ''}" data-act="pickfoe" data-arg="${e.id}">${e.name}<small>${e.traits.map((t) => TRAITS[t].name).join(', ') || 'no traits'}</small></button>`).join('')}</div>`);
}

function sandboxSetup() {
  modal(`<h2>Hero</h2><div class="row wrap">${HEROES.map((h) => `<button class="btn small ${run.hero === h.id ? 'on' : ''}" data-act="pickhero" data-arg="${h.id}">${h.title}</button>`).join('')}</div>
    <h2>Relics</h2><div class="list">${RELICS.filter((r) => r.mods).map((r) => `<button class="btn wide ${run.relics.includes(r.id) ? 'on' : ''}" data-act="togglerelic" data-arg="${r.id}">${r.name}<small>${r.text}</small></button>`).join('')}</div>`);
}

/** Run 25 seeded battles instantly and report averages. */
function simulate() {
  if (!R.onGrid(run).length) return toast('Add items first.');
  const N = 25;
  let wins = 0, time = 0, dps = 0, hp = 0, dropped = 0;
  const by = new Map<string, number>();
  const t0 = performance.now();
  let last!: Battle;
  for (let i = 0; i < N; i++) {
    const setup = R.setupBattle(run);
    setup.seed = 5000 + i;
    const b = new Battle(setup, i > 0).run();
    if (i === 0) last = b;
    wins += b.win ? 1 : 0; time += b.t; dps += b.totals.damage / b.t; hp += Math.max(0, b.player.hp / b.player.maxHp); dropped += b.totals.dropped;
    for (const s of b.stats.values()) by.set(s.id, (by.get(s.id) ?? 0) + s.damage / N);
  }
  const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 4);
  view.selected = undefined; view.offer = undefined;
  view.simText = `<b>${Math.round((wins / N) * 100)}% wins</b> · ${(time / N).toFixed(1)}s · ${fmt(dps / N)} DPS · ${Math.round((hp / N) * 100)}% HP left
    <small>${N} battles in ${Math.round(performance.now() - t0)}ms${dropped ? ` · ${dropped} events over budget` : ''}<br>${top.map(([id, d]) => `${ITEM[id].name} ${fmt(d)}`).join(' · ')}</small>
    <details><summary>Combat log (battle 1)</summary><pre>${esc(last.log.join('\n'))}</pre></details>`;
  commit();
}

// ───────────── drag and drop (optional; tapping always works) ─────────────
function bindDrag() {
  for (const el of app().querySelectorAll<HTMLElement>('.bench .item')) {
    el.addEventListener('pointerdown', (ev) => {
      if (view.wireMode || !ev.isPrimary) return;
      const uid = Number(el.dataset.uid);
      const sx = ev.clientX, sy = ev.clientY;
      const box = el.getBoundingClientRect();
      let ghost: HTMLElement | null = null;
      const move = (m: PointerEvent) => {
        if (!ghost) {
          if (Math.hypot(m.clientX - sx, m.clientY - sy) < 10) return;
          ghost = el.cloneNode(true) as HTMLElement;
          ghost.classList.add('ghost');
          ghost.style.width = `${box.width}px`;
          ghost.style.height = `${box.height}px`;
          document.body.appendChild(ghost);
          el.classList.add('dragging');
        }
        ghost.style.left = `${m.clientX - (sx - box.left)}px`;
        ghost.style.top = `${m.clientY - (sy - box.top)}px`;
      };
      const up = (u: PointerEvent) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (!ghost) return;
        const g = ghost.getBoundingClientRect();
        ghost.remove();
        // Swallow the click that follows a drag.
        window.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', swallow, true), 50);
        if (u.type === 'pointercancel') return renderPrep(run, hooks);
        const board = $('.bench .board').getBoundingClientRect();
        const stash = $('.stash').getBoundingClientRect();
        view.selected = undefined;
        if (u.clientY >= stash.top && u.clientY <= stash.bottom) {
          R.toStorage(run, uid);
          return commit('tap');
        }
        const cw = board.width / R.COLS, ch = board.height / run.rows;
        if (u.clientX < board.left || u.clientX > board.right || u.clientY < board.top || u.clientY > board.bottom) return renderPrep(run, hooks);
        place(uid, Math.round((g.left - board.left) / cw), Math.round((g.top - board.top) / ch));
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  }
}
const swallow = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
