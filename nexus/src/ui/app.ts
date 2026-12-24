/* Screens and run flow. */
import type { Battle } from '../engine/combat';
import * as R from '../engine/run';
import type { RunState } from '../engine/run';
import { HEROES } from '../data/heroes';
import { ITEM } from '../data/items';
import { RELIC } from '../data/relics';
import { $, app, closeModal, erase, fmt, load, meta, runAction, save, saveMeta, setActions, toast, validRun, SAVE_KEY, SANDBOX_KEY, modal } from './common';
import { icon } from './icons';
import { sfx, setMuted, unlockAudio } from './audio';
import { playFight, reportHtml, stopFight } from './fight';
import { redrawWires, renderPrep, resetView, type PrepHooks } from './prep';

let run: RunState | null = null;

const persist = () => { if (run) save(run.sandbox ? SANDBOX_KEY : SAVE_KEY, run); };
const hooks: PrepHooks = { persist, fight: () => startFight(), home: () => title(), help: () => help() };

function prep() {
  if (!run) return title();
  renderPrep(run, hooks);
}

function route() {
  if (!run) return title();
  if (run.phase === 'reward') return reward();
  if (run.phase === 'over' || run.phase === 'victory') return end();
  prep();
}

function title() {
  stopFight();
  run = null;
  const saved = load<RunState>(SAVE_KEY);
  const can = validRun(saved) && saved.phase !== 'over' && saved.phase !== 'victory';
  app().className = 'title';
  app().innerHTML = `<div class="logo"><svg viewBox="0 0 200 200" class="sigil" aria-hidden="true">
      <g class="ring"><circle cx="100" cy="100" r="78"/><circle cx="100" cy="100" r="64" stroke-dasharray="4 10"/></g>
      <path d="M100 34L157 133H43z"/><path d="M100 166L43 67h114z"/>
      <circle class="n" cx="100" cy="34" r="9"/><circle class="n" cx="157" cy="133" r="9"/><circle class="n" cx="43" cy="133" r="9"/><circle class="core" cx="100" cy="100" r="17"/></svg>
    <h1>NEXUS</h1><p>THE SYNERGY ENGINE</p></div>
  <div class="menu">
    ${can ? `<button class="btn primary wide" data-act="continue">Continue · Fight ${saved!.fight}</button>` : ''}
    <button class="btn ${can ? '' : 'primary'} wide" data-act="new">New run</button>
    <button class="btn wide" data-act="sandbox">Sandbox</button>
    <button class="btn wide ghost" data-act="help">How to play</button>
    ${meta.runs ? `<p class="meta">${meta.runs} runs · ${meta.wins} wins · best fight ${meta.bestFight} · peak ${fmt(meta.bestDps)} DPS</p>` : ''}
  </div>`;
  setActions({
    close: closeModal,
    continue: () => { run = saved; resetView(); route(); },
    new: () => heroes(),
    sandbox: () => {
      const s = load<RunState>(SANDBOX_KEY);
      if (validRun(s)) run = s;
      else {
        run = R.newRun('chrono', 1);
        Object.assign(run, { sandbox: true, gold: 999999, rows: 4, maxWires: 99, fight: 6, enemyId: 'goblin' });
      }
      resetView();
      prep();
    },
    help,
  });
}

function heroes() {
  app().className = 'heroes';
  app().innerHTML = `<h2>Choose your engineer</h2>${HEROES.map((h) => `<button class="hero" data-act="pick" data-arg="${h.id}" style="--c:${h.color}">
    <span class="badge">${icon(h.icon)}</span><span><b>${h.title}</b><small>${h.name}</small><p>${h.passive}</p>
    <span class="kit">${h.start.map((s) => `<i>${icon(ITEM[s.id].icon)}${ITEM[s.id].name}</i>`).join('')}</span></span></button>`).join('')}
    <button class="btn ghost wide" data-act="home">Back</button>`;
  setActions({
    home: title,
    pick: (id) => {
      run = R.newRun(id, (Date.now() ^ (Math.random() * 2 ** 31)) >>> 0);
      meta.runs++;
      saveMeta();
      persist();
      resetView();
      sfx('buy');
      prep();
      if (meta.runs === 1) help();
    },
  });
}

function help() {
  modal(`<h2>How to play</h2>
    <ol class="help">
      <li><b>Buy items</b> in the shop. Items on the grid fight for you automatically.</li>
      <li><b>Wire them.</b> Tap <b>Wire</b>, then a source, then a destination. A wire carries the source’s events (attacks, crits, healing…) into the destination.</li>
      <li><b>Chain them.</b> Signals keep travelling down the chain. Try <i>Rapid Blade → Blood Crystal → Time Engine</i>, then wire the Engine back to the Blade.</li>
      <li><b>Position matters.</b> Whetstone, Prism and War Drum boost their neighbours.</li>
      <li><b>Upgrade</b> by buying a duplicate or using Forge. Level 3 changes behaviour.</li>
      <li>Win 12 fights. Bosses at 4, 8 and 12. You have 3 lives.</li>
    </ol>`);
}

function startFight() {
  const r = run!;
  persist();
  playFight(R.setupBattle(r), r.rows, (b) => finish(b));
}

function finish(b: Battle) {
  stopFight();
  closeModal();
  const r = run!;
  let outcome: R.Outcome | null = null;
  if (!r.sandbox) {
    const fought = r.fight;
    outcome = R.finishBattle(r, b);
    meta.bestFight = Math.max(meta.bestFight, b.win ? fought : fought - 1);
    meta.bestDps = Math.max(meta.bestDps, b.peakDps);
    if ((r.phase as RunState['phase']) === 'victory') meta.wins++;
    saveMeta();
    persist();
  }
  report(b, outcome, 'summary');
}

function report(b: Battle, o: R.Outcome | null, tab: string) {
  app().className = 'report';
  app().innerHTML = `<h1 class="${b.win ? 'win' : 'lose'}">${b.win ? 'Victory' : 'Defeat'}</h1>
    ${o ? `<p class="rewards">${icon('coin')} +${o.gold}g${o.earned ? ` (+${o.earned} mined)` : ''} · +${o.xp} XP${o.heartLost ? ' · <span class="lose">−1 life</span>' : ''}</p>` : '<p class="rewards">Sandbox battle</p>'}
    <nav class="tabs">${['summary', 'items', 'wires', 'log'].map((t) => `<button class="${t === tab ? 'on' : ''}" data-act="tab" data-arg="${t}">${t}</button>`).join('')}</nav>
    <div class="report-body">${reportHtml(b, tab)}</div>
    <footer class="bar">${!o ? '<button class="btn" data-act="again">Replay</button>' : ''}<button class="btn primary" data-act="next">Continue</button></footer>`;
  setActions({ close: closeModal, tab: (t) => report(b, o, t), next: () => route(), again: () => startFight() });
}

function reward() {
  const r = run!;
  app().className = 'reward';
  app().innerHTML = `<h2>Choose one reward</h2><p class="meta">${r.fight % 4 === 1 && r.fight > 1 ? 'Boss felled: +1 wire, +1 life, and your grid grew a row.' : 'Relics last for the whole run.'}</p>
    ${r.rewards.map((id) => `<button class="choice" data-act="take" data-arg="${id}">${icon(RELIC[id].icon, 'big')}<span><b>${RELIC[id].name}</b><small>${RELIC[id].text}</small></span></button>`).join('')}`;
  setActions({ take: (id) => { R.takeReward(r, id); persist(); sfx('buy'); toast(`${RELIC[id].name} acquired`); resetView(); prep(); } });
}

function end() {
  const r = run!;
  const won = r.phase === 'victory';
  app().className = 'end';
  app().innerHTML = `<h1 class="${won ? 'win' : 'lose'}">${won ? 'The Nexus is yours' : 'The engine falls silent'}</h1>
    <p class="meta">${won ? 'All twelve fights won.' : `Stopped at fight ${r.fight}.`}</p>
    <div class="tiles"><div><b>${fmt(r.totals.damage)}</b><small>total damage</small></div><div><b>${fmt(r.totals.peakDps)}</b><small>peak DPS</small></div><div><b>${r.totals.activations}</b><small>activations</small></div>
    <div><b>${r.totals.wins}</b><small>wins</small></div><div><b>${r.totals.losses}</b><small>losses</small></div><div><b>${r.wires.length}</b><small>wires</small></div></div>
    <h2>Final engine</h2><div class="final">${r.items.filter((i) => i.x >= 0).map((i) => `<span class="r-${ITEM[i.id].rarity}">${icon(ITEM[i.id].icon)} ${ITEM[i.id].name} ${'◆'.repeat(i.lvl)}</span>`).join('')}</div>
    <button class="btn primary wide" data-act="new">Run again</button><button class="btn ghost wide" data-act="home">Title</button>`;
  setActions({ new: () => { erase(SAVE_KEY); heroes(); }, home: title });
}

document.addEventListener('click', (e) => {
  unlockAudio();
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el || (el as HTMLButtonElement).disabled) return;
  runAction(el.dataset.act!, el.dataset.arg ?? '', el);
});
let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = window.setTimeout(() => { if (app().className === 'prep') redrawWires(); }, 150); });
setMuted(meta.muted);
title();
// Exposed for automated tests only.
(window as any).__nexus = { get run() { return run; }, $ };
