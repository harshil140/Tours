import { CARDS, CARD_BY_ID } from '../data/cards';
import { CAMPAIGN_WAVES, RARITY_COLOR, RARITY_ORDER, SIM_DT } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { TOWERS, TROOPS } from '../data/units';
import type { Card, TowerKind, TroopKind } from '../core/types';
import { audio } from '../audio/audio';
import { store, type Settings } from '../save/save';
import { findCombos, top } from '../sim/runStats';
import { World } from '../sim/world';
import type { BattleScene, SceneHost } from '../render/battleScene';
import { cardArt, glyph } from './icons';

type Screen = 'menu' | 'game';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const num = (v: number) => v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e4 ? `${(v / 1e3).toFixed(1)}k` : `${Math.round(v)}`;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class App implements SceneHost {
  world: World | null = null;
  settings: Settings = store.settings();
  private scene!: BattleScene;
  private screen: Screen = 'menu';
  private paused = false;
  private speed = 1;
  private acc = 0;
  private freeze = 0;
  private lastPhase = '';
  private modal: HTMLElement;
  private hud: HTMLElement;
  private banner: HTMLElement;
  private hudCache: Record<string, string> = {};
  private recorded = false;
  private picked = '';
  /** command bar: chosen squad, and how many to send (0 means all of them) */
  selection: TroopKind | 'all' | null = null;
  private sendCount = 0;

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <div id="hud" hidden>
        <div class="bar top">
          <div class="toprow">
            <div class="panel wave"><b data-h="wave"></b><span data-h="phase"></span></div>
            <div class="pills">
              <div class="panel">${glyph('skull', '#CBC3AE', 16)}<b data-h="enemies"></b></div>
              <div class="panel">${glyph('shield', '#4E84C4', 16)}<b data-h="troops"></b></div>
            </div>
            <button class="icon" data-act="pause" aria-label="Pause">❚❚</button>
          </div>
          <div class="health">
            <div class="label"><span>Outpost</span><span data-h="hp"></span></div>
            <div class="track"><div class="hpfill"></div></div>
          </div>
          <div class="perks" data-act="perks"></div>
        </div>
        <div class="side">
          <button class="round" data-act="map" aria-label="Whole map or close up"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M2 5l6-3 6 3 6-3v15l-6 3-6-3-6 3z" fill="#F2E7CB"/><path d="M8 2v15l6 3V5z" fill="#BCA577"/></svg></button>
          <button class="round" data-act="speed" aria-label="Game speed">1×</button>
        </div>
        <div class="bar bottom">
          <button class="btn build" data-act="perks">Build</button>
          <button class="btn primary" data-act="start">Start wave</button>
          <div class="command" hidden>
            <div class="cmdhint"></div>
            <div class="counter">
              <button class="chip" data-act="less" aria-label="Fewer troops">−</button>
              <b></b>
              <button class="chip" data-act="more" aria-label="More troops">+</button>
              <button class="chip" data-act="half">Half</button>
              <button class="chip" data-act="every">All</button>
              <button class="chip" data-act="recall">Recall</button>
            </div>
            <div class="squads"></div>
          </div>
        </div>
        <div class="hint" hidden></div>
      </div>
      <div id="banner"></div>
      <div id="modal"></div>`;
    this.hud = $('#hud', root);
    this.modal = $('#modal', root);
    this.banner = $('#banner', root);
    root.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (!el) return;
      audio.unlock();
      this.act(el.dataset.act!, el.dataset.arg, el);
    });
    root.addEventListener('input', (e) => this.onSetting(e.target as HTMLInputElement));
    document.addEventListener('keydown', (e) => {
      if (this.screen !== 'game') return;
      if (e.code === 'Space') { e.preventDefault(); this.act(this.world?.phase === 'prep' ? 'start' : 'pause'); }
      if (e.key === 'Escape') this.act(this.paused ? 'resume' : 'pause');
      if (e.key === 'f') this.act('speed');
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.world?.phase === 'battle' && !this.paused) this.act('pause'); });
    audio.setVolumes(this.settings.music, this.settings.sfx);
  }

  // ------------------------------------------------------------ scene host
  insets() {
    if (this.screen !== 'game') return { top: 0, bottom: 0 };
    const top = $('.bar.top', this.hud).getBoundingClientRect().bottom;
    const bottom = window.innerHeight - $('.bar.bottom', this.hud).getBoundingClientRect().top;
    return { top: top || 90, bottom: bottom || 100 };
  }
  onReady(scene: BattleScene) { this.scene = scene; this.showMenu(); }
  hitStop(s: number) { if (this.settings.shake) this.freeze = Math.max(this.freeze, s); }

  tick(dt: number) {
    const w = this.world;
    const live = !this.paused && !document.hidden;
    if (!w || this.screen !== 'game') return { alpha: 1, live: true };
    if (live && w.phase === 'battle') {
      if (this.freeze > 0) this.freeze -= dt;
      else {
        this.acc += dt * this.speed;
        let steps = 0;
        while (this.acc >= SIM_DT && steps++ < 6 && w.phase === 'battle') { w.step(); this.acc -= SIM_DT; }
        if (w.fx.length > 500) w.fx.splice(0, w.fx.length - 500);
      }
    }
    if (w.phase !== this.lastPhase) this.onPhase();
    this.updateHud();
    return { alpha: w.phase === 'battle' ? Math.min(1, this.acc / SIM_DT) : 1, live };
  }

  onPrepChanged() { this.persist(); }
  onSlotTap(slot: number) {
    const w = this.world!, scene = this.scene;
    if (w.pendingTower) {
      const action = w.placementAction(slot);
      if (!action) { this.toast('That tower is already at maximum level.'); return; }
      // Replacing is destructive, so it takes a second tap.
      if (action === 'replace' && scene.armedSlot !== slot) { scene.armedSlot = slot; audio.play('click'); return; }
      w.placeTower(slot);
      scene.armedSlot = null;
      audio.play('cannon');
    } else if (scene.selectedSlot !== null && scene.selectedSlot !== slot) {
      w.moveTower(scene.selectedSlot, slot);
      scene.selectedSlot = null;
      audio.play('click');
    } else {
      const t = w.towerAt(slot);
      scene.selectedSlot = t && scene.selectedSlot !== slot ? slot : null;
      if (scene.selectedSlot !== null && t) this.toast(`${TOWERS[t.kind].name}, level ${t.level}. ${TOWERS[t.kind].desc} Tap another slot to move it.`);
      audio.play('click');
    }
    this.persist();
  }

  private available(kind: TroopKind | 'all') {
    return this.world!.troops.filter((t) => t.alive && (kind === 'all' || t.kind === kind)).length;
  }
  private get sending() {
    const max = this.selection ? this.available(this.selection) : 0;
    return this.sendCount ? Math.min(this.sendCount, max) : max;
  }
  onGroundTap(x: number, y: number) {
    const w = this.world;
    if (!w || this.paused || !this.selection) return;
    if (w.command(this.selection, this.sending, x, y)) audio.play('horn');
    else this.toast('Troops cannot stand there.');
  }

  onTroopTap(kind: TroopKind, x: number, y: number) {
    if (this.paused) return;
    // With a squad already chosen, a tap is a destination, even if soldiers stand there.
    if (this.selection) { this.onGroundTap(x, y); return; }
    this.selection = kind;
    this.sendCount = 0;
    audio.play('click');
  }
  onSquadDrop(kind: TroopKind, x: number, y: number) {
    const w = this.world;
    if (!w || this.paused) return;
    const count = this.selection === kind ? this.sending : this.available(kind);
    if (w.command(kind, count, x, y)) audio.play('horn');
    else if (w.phase === 'battle') this.toast('Troops cannot stand there.');
  }

  private persist() {
    const w = this.world;
    // A run that has been written to history is finished and must not come back.
    if (!w || this.recorded) return;
    if (w.phase === 'over') store.clearRun();
    else if (w.phase !== 'battle') store.saveRun(w.save());
  }

  // ------------------------------------------------------------ actions
  private act(name: string, arg?: string, el?: HTMLElement) {
    const w = this.world;
    switch (name) {
      case 'new': {
        if (store.run() && arg !== 'sure') { this.confirmNew(); return; }
        this.startRun(new World((Math.random() * 2 ** 32) >>> 0));
        break;
      }
      case 'continue': { const d = store.run(); if (d) this.startRun(World.load(d)); break; }
      case 'menu': this.persist(); this.showMenu(); break;
      case 'abandon': if (w) { this.finishRecord(); store.clearRun(); this.showResults(false); } break;
      case 'collection': this.showCollection(); break;
      case 'history': this.showHistory(); break;
      case 'settings': this.showSettings(arg === 'pause'); break;
      case 'close': if (this.screen === 'menu') this.showMenu(); else this.closeModal(); break;
      case 'pause': if (w && (w.phase === 'battle' || w.phase === 'prep')) this.showPause(); break;
      case 'resume': this.closeModal(); break;
      case 'perks': if (w && w.phase !== 'over') this.showPerks(); break;
      case 'squad':
        this.selection = this.selection === arg ? null : (arg as TroopKind | 'all');
        this.sendCount = 0; audio.play('click'); break;
      case 'less': this.sendCount = Math.max(1, this.sending - 1); audio.play('click'); break;
      case 'more': this.sendCount = this.sending + 1; audio.play('click'); break;
      case 'half': if (this.selection) this.sendCount = Math.ceil(this.available(this.selection) / 2); audio.play('click'); break;
      case 'every': this.sendCount = 0; audio.play('click'); break;
      case 'recall': w?.recall(); audio.play('click'); break;
      case 'map': this.scene.toggleOverview(); audio.play('click'); break;
      case 'speed': this.speed = this.speed === 1 ? 2 : 1; audio.play('click'); break;
      case 'start':
        if (!w || this.paused) return;
        if (w.pendingTower) { this.toast('Place your new tower first.'); return; }
        this.persist();
        if (w.startWave()) { this.scene.selectedSlot = null; audio.play('horn'); }
        break;
      case 'pick': {
        if (!w || !el || el.closest('.cards')?.classList.contains('locked')) return;
        if (this.picked === arg) { this.claim(); return; }
        this.picked = arg!;
        this.modal.querySelectorAll('.card').forEach((c) => c.classList.toggle('sel', c === el));
        const b = $<HTMLButtonElement>('[data-act="claim"]', this.modal);
        b.disabled = false; b.textContent = `Claim ${CARD_BY_ID[arg!].name}`;
        audio.play('click');
        break;
      }
      case 'claim': this.claim(); break;
      case 'reroll': if (w?.reroll()) { this.persist(); this.showCards(); } break;
      case 'peek': this.modal.classList.toggle('peek'); break;
      case 'endless': w?.continueEndless(); this.closeModal(); break;
      case 'finish': if (w) { this.finishRecord(); store.clearRun(); this.showResults(true); } break;
      case 'again': this.startRun(new World((Math.random() * 2 ** 32) >>> 0)); break;
      case 'fullscreen': void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {})); break;
    }
  }

  private claim() {
    if (!this.world?.chooseCard(this.picked)) return;
    this.picked = '';
    this.closeModal();
    this.persist();
  }

  private startRun(world: World) {
    this.world = world;
    this.screen = 'game';
    this.recorded = false;
    this.lastPhase = '';
    this.acc = 0; this.freeze = 0; this.hudCache = {};
    this.selection = null; this.sendCount = 0;
    this.scene.reset();
    this.closeModal();
    this.hud.hidden = false;
    this.scene.recentre();
    this.persist();
  }

  // ------------------------------------------------------------ phases & HUD
  private onPhase() {
    const w = this.world!;
    const from = this.lastPhase;
    this.lastPhase = w.phase;
    if (w.phase === 'prep') {
      this.announce(w.plan.boss ? `Wave ${w.wave} — ${ENEMIES[w.plan.boss].name}` : `Wave ${w.wave}`, w.plan.boss ? 'A great foe approaches' : 'Prepare your defence');
    } else if (w.phase === 'reward') {
      if (from === 'battle') { audio.play('wave'); this.announce('Wave survived', 'Choose your reward'); }
      this.persist();
      this.showCards(from === 'battle' ? 700 : 0);
    } else if (w.phase === 'victory') {
      this.persist();
      audio.play('victory');
      this.showVictory();
    } else if (w.phase === 'over') {
      this.finishRecord();
      store.clearRun();
      audio.play('defeat');
      this.announce('The outpost has fallen', '');
      setTimeout(() => { if (this.world === w) this.showResults(w.endless); }, 1400);
    }
  }

  private set(key: string, value: string, apply?: (v: string) => void) {
    if (this.hudCache[key] === value) return;
    this.hudCache[key] = value;
    if (apply) apply(value);
    else $(`[data-h="${key}"]`, this.hud).textContent = value;
  }

  private updateHud() {
    const w = this.world!;
    this.set('wave', w.endless ? `Wave ${w.wave} · Endless` : `Wave ${w.wave}/${CAMPAIGN_WAVES}`);
    this.set('phase', w.phase === 'battle' ? (this.paused ? 'Paused' : 'Battle') : w.phase === 'prep' ? 'Preparation' : '');
    this.set('hp', `${Math.ceil(w.baseHp)} / ${Math.round(w.baseMaxHp)}`);
    this.set('hpw', `${Math.round((w.baseHp / w.baseMaxHp) * 100)}%`, (v) => ($('.hpfill', this.hud).style.width = v));
    this.set('enemies', `${w.totalEnemiesLeft} left`);
    let alive = 0;
    for (const t of w.troops) if (t.alive) alive++;
    this.set('troops', `${alive}`);
    this.set('speed', `${this.speed}×`, (v) => ($('[data-act="speed"]', this.hud).textContent = v));
    // The bottom bar is Build / Start wave between waves and the troop commands during one.
    this.set('mode', w.phase === 'battle' ? 'battle' : 'prep', (v) => {
      const battle = v === 'battle';
      $('.command', this.hud).hidden = !battle;
      for (const b of this.hud.querySelectorAll<HTMLElement>('.bar.bottom > .btn')) b.hidden = battle;
      this.hud.classList.toggle('fighting', battle);
      this.selection = null; this.sendCount = 0;
      delete this.hudCache.squads; delete this.hudCache.send; delete this.hudCache.counter;
    });
    if (w.phase === 'battle') this.updateCommand();
    this.set('startd', String(!!w.pendingTower), (v) => $('[data-act="start"]', this.hud).classList.toggle('off', v === 'true'));
    this.set('perkbar', Object.entries(w.build.owned).map((e) => e.join(':')).join(), () => {
      $('.perks', this.hud).innerHTML = w.build.cards().map(([c, n]) => `<i style="--r:${RARITY_COLOR[c.rarity]}">${glyph(c.icon, '#f4e8c8', 18)}${n > 1 ? `<em>${n}</em>` : ''}</i>`).join('');
    });
    const hint = w.phase !== 'prep' ? '' : w.pendingTower ? `Place your ${TOWERS[w.pendingTower].name}: tap a glowing slot`
      : w.wave === 1 ? 'Drag the ground to look around · tap a banner, then where it should stand' : w.wave === 2 ? 'Red markers show where the enemy will come from' : '';
    this.set('hint', hint, (v) => { const h = $('.hint', this.hud); h.hidden = !v; h.textContent = v; });
  }

  private updateCommand() {
    const w = this.world!;
    // Buttons are only rebuilt when a new kind appears: replacing one mid-tap would swallow the tap.
    const kinds = (Object.keys(TROOPS) as TroopKind[]).filter((k) => w.roster.some((r) => r.kind === k) || this.available(k));
    const chips: (TroopKind | 'all')[] = ['all', ...kinds];
    this.set('squads', chips.join(), () => {
      $('.squads', this.hud).innerHTML = chips.map((k) =>
        `<button class="chip" data-act="squad" data-arg="${k}"><b></b><span>${k === 'all' ? 'All' : TROOPS[k].name}</span></button>`).join('');
      for (const k of chips) { delete this.hudCache[`n-${k}`]; delete this.hudCache[`on-${k}`]; }
    });
    for (const k of chips) {
      const chip = () => $(`.squads [data-arg="${k}"]`, this.hud);
      this.set(`n-${k}`, `${this.available(k)}`, (v) => ($('b', chip()).textContent = v));
      this.set(`on-${k}`, String(this.selection === k), (v) => { chip().classList.toggle('on', v === 'true'); chip().setAttribute('aria-pressed', v); });
    }
    // The count controls need a chosen squad; Recall is there whenever someone is away, however they were sent.
    const away = w.troops.some((t) => t.alive && t.order);
    this.set('counter', `${!!this.selection}|${away}`, () => {
      $('.counter', this.hud).hidden = !this.selection && !away;
      for (const el of this.hud.querySelectorAll<HTMLElement>('.counter > :not([data-act="recall"])')) el.hidden = !this.selection;
    });
    this.set('send', `${this.selection}|${this.sending}`, () => {
      $('.counter b', this.hud).textContent = `${this.sending}`;
      $('.cmdhint', this.hud).textContent = this.selection
        ? `Tap the ground to send ${this.sending}` : 'Drag your soldiers, or pick a squad';
    });
  }

  private announce(title: string, sub: string) {
    this.banner.innerHTML = `<div class="announce"><h2>${title}</h2><p>${sub}</p></div>`;
  }
  private toastTimer = 0;
  private toast(text: string) {
    this.banner.innerHTML = `<div class="toast">${text}</div>`;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.banner.innerHTML = ''), 2600);
  }

  // ------------------------------------------------------------ modals
  private open(html: string, cls = '') {
    this.modal.className = `show ${cls}`;
    this.modal.innerHTML = html;
  }
  private closeModal() {
    this.modal.className = '';
    this.modal.innerHTML = '';
    this.paused = false;
    const w = this.world;
    if (this.screen !== 'game' || !w) return;
    if (w.phase === 'reward') this.showCards();
    else if (w.phase === 'victory') this.showVictory();
    else if (w.phase === 'over') this.showResults(w.endless);
  }

  private showMenu() {
    this.screen = 'menu';
    this.world = null;
    this.paused = false;
    this.hud.hidden = true;
    this.banner.innerHTML = '';
    this.scene.reset();
    this.scene.recentre(true);
    const save = store.run();
    const best = store.bests();
    this.open(`
      <div class="menu">
        <header><h1><small>The Last</small>Outpost</h1><p>Hold the line. Forge something unstoppable.</p></header>
        <nav>
          ${save ? `<button class="btn primary" data-act="continue">Continue · Wave ${save.wave}</button>` : ''}
          <button class="btn ${save ? '' : 'primary'}" data-act="new">Start Run</button>
          <button class="btn" data-act="collection">Card Collection</button>
          <button class="btn" data-act="history">Run History</button>
          <button class="btn" data-act="settings">Settings</button>
        </nav>
        ${best.runs ? `<footer>Best wave ${best.wave} · ${best.wins} ${best.wins === 1 ? 'victory' : 'victories'} in ${best.runs} runs</footer>` : ''}
      </div>`, 'menuwrap');
  }

  private confirmNew() {
    this.open(`<div class="box narrow"><h3>Abandon your saved run?</h3><p>Starting again discards it.</p>
      <div class="row"><button class="btn" data-act="close">Keep it</button><button class="btn danger" data-act="new" data-arg="sure">Start fresh</button></div></div>`);
  }

  private cardHtml(c: Card, extra = '', attrs = '') {
    const owned = this.world?.build.owned[c.id];
    return `<button class="card ${c.rarity} ${extra}" style="--r:${RARITY_COLOR[c.rarity]}" ${attrs}>
      <div class="frame">${cardArt(c)}
        <div class="rarity">${c.rarity}</div>
        <h4>${c.name}</h4>
        <p>${c.text}</p>
        <div class="cat">${c.category}${owned ? ` · owned ×${owned}` : ''}</div>
      </div>${c.rarity === 'legendary' ? '<span class="motes">' + '<i></i>'.repeat(8) + '</span>' : ''}</button>`;
  }

  private showCards(delay = 0) {
    const w = this.world!;
    this.picked = '';
    store.discover(w.offer);
    const render = () => {
      if (this.world !== w || w.phase !== 'reward') return;
      const cards = w.offer.map((id) => CARD_BY_ID[id]);
      this.open(`<div class="reward">
        <h3>Choose your reward <small>before wave ${w.wave + 1}</small></h3>
        <div class="cards locked">${cards.map((c, i) => this.cardHtml(c, '', `data-act="pick" data-arg="${c.id}" data-i="${i}"`)).join('')}</div>
        <div class="row">
          <button class="btn primary claim" data-act="claim" disabled>Tap a card</button>
          <button class="btn small" data-act="reroll" ${w.rerolls ? '' : 'disabled'}>Reroll (${w.rerolls})</button>
          <button class="btn small" data-act="perks">My build</button>
          <button class="btn small peekbtn" data-act="peek">Look</button>
        </div></div>`, 'rewardwrap');
      // A short lock stops a mid-battle tap from claiming a card by accident.
      setTimeout(() => this.modal.querySelector('.cards')?.classList.remove('locked'), 450);
      audio.play(cards.some((c) => c.rarity === 'legendary') ? 'legendary' : 'card');
    };
    if (delay) setTimeout(() => { if (!this.modal.classList.contains('show')) render(); }, delay); else render();
  }

  private showPause() {
    this.paused = true;
    this.open(`<div class="box narrow"><h3>Paused</h3>
      <div class="col"><button class="btn primary" data-act="resume">Resume</button>
      <button class="btn" data-act="settings" data-arg="pause">Settings</button>
      <button class="btn" data-act="menu">Save &amp; Main Menu</button>
      <button class="btn danger" data-act="abandon">Abandon Run</button></div>
      <p class="fine">Leaving mid-battle resumes from this wave's preparation.</p></div>`);
  }

  private showPerks() {
    const w = this.world!;
    this.paused = true;
    const army = (Object.keys(TROOPS) as TroopKind[]).map((k) => [k, w.roster.filter((r) => r.kind === k && !r.champion).length] as const).filter(([, n]) => n);
    this.open(`<div class="box wide"><h3>Your build</h3>
      <p class="chips">${army.map(([k, n]) => `<span>${glyph(k, '#a8c8f0', 14)} ${n} ${TROOPS[k].name}</span>`).join('')}
        ${w.roster.some((r) => r.champion) ? `<span>${glyph('crown', '#f2b63c', 14)} Champion</span>` : ''}
        ${w.towers.map((t) => `<span>${glyph(`tower_${t.kind}`, '#e8d0a0', 14)} ${TOWERS[t.kind].name} ${t.level}</span>`).join('')}</p>
      <div class="list">${w.build.cards().map(([c, n]) => this.rowHtml(c, n)).join('') || '<p>No cards yet. Survive a wave to earn one.</p>'}</div>
      <button class="btn primary" data-act="resume">Close</button></div>`);
  }
  private rowHtml(c: Card, n = 1) {
    return `<div class="perk" style="--r:${RARITY_COLOR[c.rarity]}"><i>${glyph(c.icon)}</i><div><b>${c.name}${n > 1 ? ` ×${n}` : ''}</b><span>${c.text}</span></div></div>`;
  }

  private showCollection() {
    const seen = new Set(store.discovered());
    const sorted = [...CARDS].sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity));
    this.open(`<div class="box full"><h3>Card Collection <small>${seen.size}/${CARDS.length} discovered</small></h3>
      <div class="grid">${sorted.map((c) => seen.has(c.id) ? this.cardHtml(c, 'mini', 'tabindex="-1"')
        : `<div class="card mini unknown" style="--r:${RARITY_COLOR[c.rarity]}"><div class="frame"><b>?</b><div class="rarity">${c.rarity}</div></div></div>`).join('')}</div>
      <button class="btn primary" data-act="close">Back</button></div>`);
  }

  private showHistory() {
    const h = store.history(), b = store.bests();
    this.open(`<div class="box wide"><h3>Run History</h3>
      <p class="chips"><span>Best wave ${b.wave}</span><span>Most kills ${num(b.kills)}</span><span>Most damage ${num(b.damage)}</span><span>Biggest crit ${num(b.crit)}</span><span>Longest chain ${b.chain}</span></p>
      <div class="list">${h.map((r) => `<div class="perk" style="--r:${r.won ? '#f2b63c' : '#8a5048'}"><i>${glyph(r.won ? 'crown' : 'skull')}</i><div>
        <b>${r.won ? 'Victory' : 'Defeat'} · wave ${r.wave}${r.endless ? ' (endless)' : ''}</b>
        <span>${new Date(r.date).toLocaleDateString()} · ${num(r.kills)} kills · ${num(r.damage)} damage · ${r.cards.length} cards${r.topPerk ? ` · best: ${CARD_BY_ID[r.topPerk]?.name}` : ''}</span></div></div>`).join('') || '<p>No runs yet.</p>'}</div>
      <button class="btn primary" data-act="close">Back</button></div>`);
  }

  private showSettings(fromPause: boolean) {
    const s = this.settings;
    const range = (k: keyof Settings, label: string, max = 1) => `<label><span>${label}</span><input type="range" min="0" max="${max}" step="0.05" value="${s[k]}" data-set="${k}"></label>`;
    const check = (k: keyof Settings, label: string) => `<label><span>${label}</span><input type="checkbox" ${s[k] ? 'checked' : ''} data-set="${k}"></label>`;
    this.open(`<div class="box wide"><h3>Settings</h3><div class="settings">
      ${range('music', 'Music volume')}${range('sfx', 'Sound effects')}${range('particles', 'Particle density')}
      ${check('shake', 'Screen shake & hit-stop')}${check('flashes', 'Flashing effects')}${check('numbers', 'Damage numbers')}</div>
      <div class="row"><button class="btn" data-act="fullscreen">Toggle fullscreen</button>
      <button class="btn primary" data-act="${fromPause ? 'pause' : 'close'}">Done</button></div></div>`);
  }
  private onSetting(el: HTMLInputElement) {
    const key = el.dataset.set as keyof Settings | undefined;
    if (!key) return;
    (this.settings as any)[key] = el.type === 'checkbox' ? el.checked : Number(el.value);
    store.saveSettings(this.settings);
    audio.setVolumes(this.settings.music, this.settings.sfx);
  }

  private showVictory() {
    const w = this.world!;
    this.open(`<div class="box narrow victory">${glyph('crown', '#f2b63c', 48)}<h2>Victory</h2>
      <p>The Hollow King is broken. The outpost stands with ${Math.round((w.baseHp / w.baseMaxHp) * 100)}% strength.</p>
      <div class="col"><button class="btn primary" data-act="finish">Finish &amp; view results</button>
      <button class="btn" data-act="endless">Continue into Endless</button></div></div>`);
  }

  private finishRecord() {
    const w = this.world;
    if (!w || this.recorded) return;
    this.recorded = true;
    const s = w.stats;
    store.record({
      date: Date.now(), won: w.endless || w.phase === 'victory', endless: w.endless, wave: w.wave, kills: s.kills,
      damage: Math.round(s.damage), seed: w.seed, cards: s.cards, topPerk: top(s.byPerk)[0]?.[0], chain: s.largestChain, crit: s.largestCrit, time: s.time,
    });
  }

  private showResults(won: boolean) {
    const w = this.world!;
    const s = w.stats;
    const survived = w.phase === 'victory' ? w.wave : w.wave - 1;
    const name = <T extends string>(e: [string, number][], table: Record<T, { name: string }>) => e[0] ? `${table[e[0][0] as T].name} · ${num(e[0][1])}` : '—';
    const perks = top(s.byPerk, 5).filter(([id, v]) => v > 0 && CARD_BY_ID[id]);
    const max = perks[0]?.[1] ?? 1;
    const heals = top(s.perkHeal, 1)[0];
    const combos = findCombos(s, w.build.owned);
    const stat = (label: string, value: string) => `<div><span>${label}</span><b>${value}</b></div>`;
    this.open(`<div class="box full results">
      <div class="scroll">
      <h2 class="${won ? 'won' : 'lost'}">${won ? 'Victory' : 'Defeat'}</h2>
      ${w.endless ? `<p class="fine center">Campaign complete. Endless mode ended on wave ${w.wave}.</p>` : ''}
      <div class="statgrid">
        ${stat('Waves survived', `${survived}`)}${stat('Enemies defeated', num(s.kills))}${stat('Total damage', num(s.damage))}
        ${stat('Best troop type', name(top(s.byTroop), TROOPS))}${stat('Best tower', name(top(s.byTower), TOWERS))}${stat('Largest critical', num(s.largestCrit))}
        ${stat('Largest chain reaction', `${s.largestChain}`)}${stat('Resurrected / summoned', `${s.resurrections} / ${s.summons}`)}${stat('Battle time', clock(s.time))}
      </div>
      <div class="cols">
        <section><h4>Strongest perks <small>damage they added</small></h4>
          ${perks.map(([id, v]) => `<div class="meter" style="--r:${RARITY_COLOR[CARD_BY_ID[id].rarity]}"><span>${CARD_BY_ID[id].name}</span><i style="width:${(v / max) * 100}%"></i><b>${num(v)}</b></div>`).join('') || '<p>No damage perks this run.</p>'}
          ${heals ? `<p class="fine">${CARD_BY_ID[heals[0]].name} healed ${num(heals[1])} health.</p>` : ''}
          ${combos.length ? `<h4>Combinations</h4><p class="chips">${combos.map((c) => `<span>${c.name} · ${num(c.damage)}</span>`).join('')}</p>` : ''}
        </section>
        <section><h4>Final build <small>${s.cards.length} cards · seed ${w.seed}</small></h4>
          <p class="chips">${w.build.cards().map(([c, n]) => `<span style="border-color:${RARITY_COLOR[c.rarity]}">${glyph(c.icon, RARITY_COLOR[c.rarity], 14)} ${c.name}${n > 1 ? ` ×${n}` : ''}</span>`).join('') || '—'}</p>
          <p class="chips">${(Object.keys(TROOPS) as TroopKind[]).map((k) => [k, w.roster.filter((r) => r.kind === k).length] as const).filter(([, n]) => n).map(([k, n]) => `<span>${n} ${TROOPS[k].name}</span>`).join('')}
          ${w.towers.map((t) => `<span>${TOWERS[t.kind as TowerKind].name} ${t.level}</span>`).join('')}</p>
        </section>
      </div></div>
      <div class="row"><button class="btn" data-act="menu">Main Menu</button><button class="btn primary" data-act="again">Play Again</button></div></div>`);
  }
}
