import { needFor, SKILLS, FUSIONS, ULTIMATES } from './siege.js';
// DOM interface: menus, HUD, upgrade cards, minimap and settings.
import { icon, paintedIcon, cardArt } from './icons.js';
import { WEAPONS } from './weapons.js';
import { SKINS } from './player.js';
import { ABILITIES } from './abilities.js';
import { RARITY, BY_ID, UPGRADES, synergies } from './upgrades.js';
import { MODES, today } from './game.js';
import { activeGoals, goalDef } from './goals.js';
import { TRAILS } from './juice.js';
import { TILE, T, walkable } from './gen.js';
import { SQUASH } from './rig.js';
import { ART } from './assets.js';
import sheets from './art/sprites.json';
import weaponFrames from './art/weapons.json';
import { writeSave, defaultSave } from './core.js';

const $ = (s) => document.querySelector(s);
const MODE_ICON = { siege: 'storm', rush: 'time', standard: 'step', wild: 'swap', endless: 'eclipse', daily: 'star', ghost: 'phantom', speed: 'time', random: 'swap', risk: 'skull' };

// a painted weapon cut out of its atlas, laid at a slant for the arsenal
function weaponArt(id, color) {
  const f = weaponFrames[id];
  if (!f) return `<div class="weapon-art">${paintedIcon('attack')}</div>`;
  const [x, y, w, h] = f;
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 150;
  const g = c.getContext('2d');
  g.translate(110, 75);
  g.rotate(1.05);
  const k = Math.min(1, 220 / h);
  g.drawImage(ART.weapons, x, y, w, h, (-w * k) / 2, (-h * k) / 2, w * k, h * k);
  return `<img class="weapon-art" style="--c:${color}" alt="" src="${c.toDataURL()}">`;
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const UNLOCKS = {
  blossom: { test: () => true, how: 'Known from the start' },
  nova: { test: () => true, how: 'Known from the start' },
  clone: { test: () => true, how: 'Known from the start' },
  veil: { test: (s) => s.stats.missions >= 2, how: 'Complete 2 missions' },
  time: { test: (s) => s.stats.bosses >= 1, how: 'Defeat a guardian' },
  possess: { test: (s) => s.stats.ghosts >= 3, how: 'Complete 3 missions unseen' },
  chain: { test: (s) => s.stats.assassinations >= 25, how: 'Perform 25 assassinations' },
};

const ACHIEVEMENTS = [
  ['First Blood', 'Perform an assassination', (s) => s.stats.assassinations >= 1],
  ['Unseen', 'Complete a mission without detection', (s) => s.stats.ghosts >= 1],
  ['Kingslayer', 'Defeat a guardian', (s) => s.stats.bosses >= 1],
  ['Armoury', 'Own four weapons', (s) => s.weapons.length >= 4],
  ['Harvester', 'Defeat 200 foes', (s) => s.stats.kills >= 200],
  ['Sovereign of Shadow', 'Win a full descent', (s) => s.stats.wins >= 1],
];

export class UI {
  constructor({ save, audio, input }) {
    Object.assign(this, { save, audio, input });
    this.screen = $('#screen');
    this.hudEl = $('#hud');
    this.els = {};
    for (const el of document.querySelectorAll('[id]')) this.els[el.id] = el;
    for (const el of document.querySelectorAll('[data-icon]')) el.insertAdjacentHTML('afterbegin', (el.classList.contains('act') ? paintedIcon : icon)(el.dataset.icon));
    this.mini = this.els.minimap.getContext('2d');
    this.cache = {};
    this.screen.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled) return;
      this.audio.unlock();
      this.audio.sfx('ui');
      this.actions?.[b.dataset.act]?.(b.dataset.arg, b);
    });
    this.els.pauseBtn.addEventListener('click', () => this.game.pause());
    this.els.minimap.addEventListener('click', () => this.showMap());
    addEventListener('keydown', (e) => {
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.paused && !e.repeat) {
        e.stopImmediatePropagation();
        this.unpause();
      } else if (e.code === 'KeyM' && !e.repeat && this.game.state === 'play') {
        this.showMap();
      } else if (this.cardKeys && /^Digit[123]$/.test(e.code)) this.cardKeys(+e.code.slice(5) - 1);
    }, true);
    this.applySettings();
  }

  persist() {
    writeSave(this.save);
  }

  applySettings() {
    const s = this.save.settings;
    this.audio.setVolumes({ music: s.music, sfx: s.sfx });
    this.input.sens = s.joy;
    document.documentElement.style.setProperty('--btn', s.btnScale);
    document.documentElement.style.setProperty('--lift', s.btnLift + 'px');
  }

  open(html, actions, cls = '') {
    this.cardKeys = null;
    this.paused = false;
    this.actions = actions;
    this.screen.className = 'on ' + cls;
    this.screen.innerHTML = html;
  }

  close() {
    this.screen.className = '';
    this.screen.innerHTML = '';
    this.paused = false;
    this.cardKeys = null;
  }

  btn(label, act, arg = '', cls = '', disabled = false) {
    return `<button class="btn ${cls}" data-act="${act}" data-arg="${arg}" ${disabled ? 'disabled' : ''}>${label}</button>`;
  }

  page(title, body, extra = '') {
    return `<div class="panel"><header><h2>${title}</h2><div>${extra}${this.btn('Back', 'menu')}</div></header><div class="scroll">${body}</div></div>`;
  }

  // ---------- menus ----------
  menu() {
    const s = this.save;
    const g = this.game;
    const embers = Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 61) % 100}%;animation-duration:${7 + (i % 5) * 2}s;animation-delay:-${(i * 1.7) % 11}s"></i>`).join('');
    const dock = [['Daily', 'daily', 'time'], ['Arsenal', 'weapons', 'blade'], ['Abilities', 'abilities', 'eclipse'], ['Records', 'stats', 'star'], ['Settings', 'settings', 'swap'], ['Guide', 'tutorial', 'hand']];
    this.open(`
      <div class="embers">${embers}</div>
      <div class="title"><h1>SHADOW REAPER</h1><div class="rule">&#9670;</div><p>The dark remembers its master</p></div>
      <nav class="menu home">
        ${this.btn('Play', 'play', '', 'primary')}
        ${this.btn(`Reaper’s Rush${s.records.rush ? ` · best ${s.records.rush.toLocaleString('en-US')}` : ' · 60s'}`, 'rush', '', 'wide')}
        ${s.run ? this.btn(`Continue · mission ${s.run.depth + 1}`, 'cont', '', 'wide') : ''}
        ${this.btn(`Sandstorm Siege · 6 min`, 'siege', '', 'wide')}
        <div class="dock">${dock.map(([name, act, ic]) => this.btn(`${icon(ic)}<span>${name}</span>`, act)).join('')}</div>
      </nav>
      <div class="essence"><span>${icon('drop')} ${s.essence} essence</span><span>${WEAPONS[s.weapon].name}</span></div>`, {
      menu: () => this.menu(),
      play: () => (s.tutorialSeen ? this.modes() : this.tutorial(true)),
      cont: () => { this.close(); g.continueRun(); },
      rush: () => { this.close(); g.startRun('rush'); },
      siege: () => { this.close(); g.startRun('siege'); },
      weapons: () => this.weapons(),
      daily: () => this.daily(),
      abilities: () => this.abilities(),
      stats: () => this.statistics(),
      settings: () => this.settingsPage(() => this.menu()),
      tutorial: () => this.tutorial(false),
    }, 'main');
  }

  // today's hunt, the three goals and the blade trails they pay for
  daily() {
    const s = this.save;
    const n = (v) => v.toLocaleString('en-US');
    const best = s.records['rush-' + today()];
    const goals = activeGoals(s).map((g) => {
      const d = goalDef(g.id);
      return `<div class="row"><span>${d.text}</span><b>${n(Math.min(g.have, d.need))} / ${n(d.need)} · +${d.reward}</b></div>`;
    }).join('');
    const trails = Object.entries(TRAILS).map(([id, t]) => {
      const owned = s.trails.includes(id);
      return `<div class="tile small ${s.trail === id ? 'sel' : ''}" style="--c:#${t.color.toString(16).padStart(6, '0')}"><b style="color:var(--c)">${t.name}</b>
        ${owned ? this.btn(s.trail === id ? 'In use' : 'Use', 'use', id) : this.btn(`Unlock · ${t.cost}`, 'trail', id, '', s.essence < t.cost)}</div>`;
    }).join('');
    const redraw = () => { this.persist(); this.daily(); };
    this.open(this.page('Daily', `<h3>Daily Rush</h3><p class="note">The same streets for everyone today. ${best === undefined ? '+30 essence for your first run.' : `Your best today: <b>${n(best)}</b>`}</p>
      <div class="menu inline">${this.btn('Play Daily Rush', 'go', '', 'primary')}</div>
      <h3>Goals</h3><div class="list goals">${goals}</div><h3>Blade trails</h3><div class="grid">${trails}</div>`, `<span class="chip">${icon('drop')} ${s.essence}</span>`), {
      menu: () => this.menu(),
      go: () => { this.close(); this.game.startRun('rush', { daily: true }); },
      use: (id) => { s.trail = id; redraw(); },
      trail: (id) => { s.essence -= TRAILS[id].cost; s.trails.push(id); s.trail = id; redraw(); },
    });
  }

  modes() {
    const s = this.save;
    const rec = (k) => k === 'siege' && s.records.siege ? `Best: ${s.records.siege.toLocaleString('en-US')}`
      : k === 'rush' && s.records.rush ? `Best: ${s.records.rush.toLocaleString('en-US')}`
      : k === 'daily' && s.records['daily-' + today()] ? `Best today: ${s.records['daily-' + today()]} missions`
      : k === 'speed' && s.records.speed ? `Record ${fmt(s.records.speed)}`
      : k === 'wild' && s.stats.bestWild ? `Highest level: ${s.stats.bestWild}`
      : k === 'endless' && s.stats.bestEndless ? `Deepest: ${s.stats.bestEndless}`
      : k === 'ghost' && s.records.ghost ? `Completed ${s.records.ghost}×` : '';
    this.open(this.page('Choose your hunt', `<div class="grid">${Object.entries(MODES).map(([k, m]) => `
      <button class="tile mode" data-act="go" data-arg="${k}">${icon(MODE_ICON[k] ?? 'star')}<div><b>${m.name}</b><span>${m.desc}</span><em>${rec(k)}</em></div></button>`).join('')}</div>
      <p class="note">Weapon: <b>${WEAPONS[s.weapon].name}</b> · Starting ability: <b>${ABILITIES[s.ability].name}</b></p>`), {
      menu: () => this.menu(),
      go: (mode) => { this.close(); this.game.startRun(mode); },
    });
  }

  weapons() {
    const s = this.save;
    const cards = Object.entries(WEAPONS).map(([id, w]) => {
      const owned = s.weapons.includes(id);
      const sel = s.weapon === id;
      const col = '#' + w.color.toString(16).padStart(6, '0');
      return `<div class="tile ${sel ? 'sel' : ''}" style="--c:${col}">${weaponArt(id, col)}<b>${w.name}</b><span>${w.desc}</span>
        <span class="bars">Damage ${this.bar(w.moves[0].dmg / 40)} Speed ${this.bar(0.25 / w.moves[0].dur * w.speed)} Reach ${this.bar(w.ranged ? 1 : w.reach / 118)} Stealth ${this.bar(w.stealth / 5)}</span>
        <span><i>+ ${w.strength}</i><i>− ${w.weakness}</i></span><span>${w.special}</span><span>Mastery: ${w.upgrade.name} — ${w.upgrade.desc}</span>
        ${owned ? this.btn(sel ? 'Equipped' : 'Equip', 'equip', id, sel ? 'primary' : '') : this.btn(`Unlock · ${w.cost}`, 'buy', id, '', s.essence < w.cost)}</div>`;
    }).join('');
    const skins = Object.entries(SKINS).map(([id, k]) => {
      const owned = s.skins.includes(id);
      return `<div class="tile small ${s.skin === id ? 'sel' : ''}" style="--c:#${k.trim.toString(16).padStart(6, '0')}"><b>${k.name}</b>
        ${owned ? this.btn(s.skin === id ? 'Worn' : 'Wear', 'wear', id) : this.btn(`Unlock · ${k.cost}`, 'skin', id, '', s.essence < k.cost)}</div>`;
    }).join('');
    const redraw = () => { const y = $('.scroll').scrollTop; this.persist(); this.weapons(); $('.scroll').scrollTop = y; };
    this.open(this.page('Arsenal', `<div class="grid">${cards}</div><h3>Appearance</h3><div class="grid">${skins}</div>`, `<span class="chip">${icon('drop')} ${s.essence}</span>`), {
      menu: () => this.menu(),
      equip: (id) => { s.weapon = id; redraw(); },
      buy: (id) => { s.essence -= WEAPONS[id].cost; s.weapons.push(id); s.weapon = id; redraw(); },
      wear: (id) => { s.skin = id; redraw(); },
      skin: (id) => { s.essence -= SKINS[id].cost; s.skins.push(id); s.skin = id; redraw(); },
    });
  }

  bar(k) {
    const n = Math.max(1, Math.min(5, Math.round(k * 5)));
    return `<u>${'◆'.repeat(n)}${'◇'.repeat(5 - n)}</u>`;
  }

  abilities() {
    const s = this.save;
    const start = Object.entries(UNLOCKS).map(([id, u]) => {
      const a = ABILITIES[id];
      const ok = u.test(s);
      return `<div class="tile ${s.ability === id ? 'sel' : ''}">${icon(id)}<b>${a.name}</b><span>${a.desc}</span><span>${a.cost} energy · ${a.cd}s</span>
        ${ok ? this.btn(s.ability === id ? 'Starting ability' : 'Start with this', 'pick', id) : `<em>Locked: ${u.how}</em>`}</div>`;
    }).join('');
    const codex = UPGRADES.filter((c) => c.id !== 'mastery').map((c) => `<div class="row"><b style="color:${RARITY[c.rarity].color}">${c.name}</b><span>${c.desc}</span></div>`).join('');
    this.open(this.page('Abilities', `<p class="note">Always yours: <b>Shadow Step</b> (teleport between shadows), the <b>Spectral Dagger</b> (Attack throws it at distant foes), <b>Soul Harvest</b> (souls restore energy) and <b>Shadow Execution</b> (finish wounded, stunned or frozen foes).</p>
      <div class="grid">${start}</div><h3>Upgrade codex</h3><div class="list">${codex}</div>`), {
      menu: () => this.menu(),
      pick: (id) => { s.ability = id; this.persist(); this.abilities(); },
    });
  }

  statistics() {
    const s = this.save;
    const st = s.stats;
    const rows = [['Runs', st.runs], ['Victories', st.wins], ['Deaths', st.deaths], ['Missions', st.missions], ['Unseen missions', st.ghosts], ['Foes defeated', st.kills], ['Assassinations', st.assassinations], ['Guardians slain', st.bosses], ['Deepest mission', st.bestDepth], ['Endless record', st.bestEndless], ['Fastest mission', st.fastestMission ? fmt(st.fastestMission) : '—'], ['Speedrun record', s.records.speed ? fmt(s.records.speed) : '—'], ['Time played', fmt(st.playTime)]];
    const ach = ACHIEVEMENTS.map(([n, d, t]) => `<div class="tile small ${t(s) ? 'sel' : 'locked'}"><b>${n}</b><span>${d}</span></div>`).join('');
    this.open(this.page('Statistics', `<div class="list two">${rows.map(([a, b]) => `<div class="row"><span>${a}</span><b>${b}</b></div>`).join('')}</div><h3>Achievements</h3><div class="grid">${ach}</div>`), { menu: () => this.menu() });
  }

  settingsPage(back) {
    const s = this.save.settings;
    const range = (k, label, min, max, step) => `<label><span>${label}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}"></label>`;
    const check = (k, label) => `<label><span>${label}</span><input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}></label>`;
    this.open(this.page('Settings', `<div class="settings">
      ${range('music', 'Music volume', 0, 1, 0.05)}${range('sfx', 'Effects volume', 0, 1, 0.05)}
      ${range('shake', 'Screen shake', 0, 1.5, 0.1)}${check('flashes', 'Screen flashes')}${check('vibrate', 'Vibration')}
      ${check('damageNumbers', 'Damage numbers')}${check('assist', 'Aim assist (touch)')}
      ${range('joy', 'Joystick sensitivity', 0.6, 1.8, 0.1)}${range('btnScale', 'Button size', 0.75, 1.35, 0.05)}${range('btnLift', 'Button height', 0, 90, 5)}
      <label><span>Graphics (full effect after reload)</span><select data-k="quality">${['low', 'medium', 'high'].map((q) => `<option ${s.quality === q ? 'selected' : ''}>${q}</option>`).join('')}</select></label>
      <label><span>Debug overlay (\` key)</span><input type="checkbox" id="dbg" ${this.game.debug ? 'checked' : ''}></label>
      ${this.btn('Erase all progress', 'erase', '', 'danger')}</div>`), {
      menu: () => { this.persist(); back(); },
      erase: (_, b) => {
        if (b.dataset.sure) {
          const d = defaultSave();
          d.settings = s;
          for (const k of Object.keys(this.save)) delete this.save[k];
          Object.assign(this.save, d);
          this.persist();
          location.reload();
        } else { b.dataset.sure = 1; b.textContent = 'Tap again to erase everything'; }
      },
    });
    this.screen.querySelector('.settings').addEventListener('input', (e) => {
      const el = e.target;
      if (el.id === 'dbg') this.game.debug = el.checked;
      else if (el.dataset.k) {
        s[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
        this.applySettings();
        this.persist();
      }
    });
  }

  tutorial(thenPlay) {
    const rows = [
      ['Move', 'Left thumb joystick', 'WASD / arrows'], ['Dash kill (unseen only)', 'Attack with a foe in your circle', 'Left click / J'], ['Attack (hold to charge)', 'Blade button', 'Left click / J'],
      ['Assassinate · Open · Snuff', 'Hand button (appears when possible)', 'E / F'], ['Dodge', 'Arrows button', 'Space'],
      ['Shadow Step (hold to aim)', 'Step button, drag to aim', 'Right click / Q / Shift'], ['Spectral Dagger', 'Attack with the foe out of reach', 'Attack, or aim with K'],
      ['Your skill', 'Skill button', 'R'], ['Sneak', 'Sneak button', 'C'],
    ];
    this.open(this.page('The way of the Reaper', `<div class="list">${rows.map((r) => `<div class="row three"><b>${r[0]}</b><span>${r[1]}</span><span>${r[2]}</span></div>`).join('')}</div>
      <ul class="tips">
        <li><b>Light betrays you.</b> Stay in shade or darkness, crouch, and hide in tall grass, bushes or under market awnings. The ring under you dims when you are concealed.</li>
        <li><b>Read them.</b> Cones show where foes look. A filling yellow disc is suspicion; a red mark means combat.</li>
        <li><b>Strike from behind</b> to assassinate. Unaware foes take massive damage from any attack.</li>
        <li><b>Noise travels:</b> running, water, pottery shards, broken urns and fighting draw attention. So does seeing a comrade vanish. Assassinations return a Shadow Step charge.</li>
        <li><b>Shadow Step only reaches shadow.</b> Snuff torches to make your own.</li>
        <li>Red ground warnings show enemy strikes. Dodge as they flash white.</li>
      </ul>`, thenPlay ? this.btn('Begin', 'begin', '', 'primary') : ''), {
      menu: () => this.menu(),
      begin: () => { this.save.tutorialSeen = true; this.persist(); this.hintStep = 0; this.modes(); },
    });
  }

  showPause() {
    const run = this.game.run;
    const siege = this.game.siege;
    if (siege) return this.pauseSiege(siege);
    const ups = Object.entries(run.upgrades).map(([id, n]) => `<span class="chip" style="color:${RARITY[BY_ID[id].rarity].color}">${id === 'mastery' ? WEAPONS[run.weapon].upgrade.name : BY_ID[id].name}${n > 1 ? ' ×' + n : ''}</span>`).join('') || '<span class="note">No upgrades yet</span>';
    this.open(`<div class="panel narrow"><header><h2>Paused</h2></header><div class="scroll">
      <p class="note">Mission ${run.depth + 1} · ${MODES[run.mode].name} · seed ${this.game.level.seed}<br>${this.game.mission.text}</p><div class="chips">${ups}</div>
      <div class="menu inline">${this.btn('Resume', 'resume', '', 'primary')}${this.btn('Settings', 'settings')}${this.btn('Restart mission', 'restart')}${this.btn('Save & quit', 'quit')}</div></div></div>`, {
      resume: () => this.unpause(),
      settings: () => this.settingsPage(() => this.showPause()),
      restart: () => { this.close(); this.game.startMission(); },
      quit: () => this.game.quitToMenu(),
      menu: () => this.showPause(),
    });
    this.paused = true;
  }

  pauseSiege(s) {
    const chips = Object.entries(s.skills).map(([id, n]) => `<span class="chip">${SKILLS[id].name} ×${n}</span>`)
      .concat(s.ults.map((u) => `<span class="chip" style="color:#ffb040">${ULTIMATES[u.id].name}</span>`), [...s.fused].map((id) => `<span class="chip" style="color:#ff6a8a">${FUSIONS[id].name}</span>`)).join('') || '<span class="note">No powers yet</span>';
    this.open(`<div class="panel narrow"><header><h2>Paused</h2></header><div class="scroll">
      <p class="note">Sandstorm Siege · level ${s.level} · ${s.kills} kills</p><div class="chips">${chips}</div>
      <div class="menu inline">${this.btn('Resume', 'resume', '', 'primary')}${this.btn('Settings', 'settings')}${this.btn('Restart', 'restart')}${this.btn('Quit', 'quit')}</div></div></div>`, {
      resume: () => this.unpause(),
      settings: () => this.settingsPage(() => this.showPause()),
      restart: () => { this.close(); this.game.startRun('siege'); },
      quit: () => this.game.quitToMenu(),
      menu: () => this.showPause(),
    });
    this.paused = true;
  }

  unpause() {
    this.close();
    this.game.resume();
  }

  showCards(cards, summary, run, pick, reroll) {
    const weapon = WEAPONS[run.weapon];
    this.open(`<div class="result"><h2>Mission ${summary.depth} complete</h2>
      <p>${summary.kills} defeated · ${summary.assassinations} assassinations · ${summary.ghost ? 'never seen' : summary.detections + (summary.detections === 1 ? ' alarm' : ' alarms')} · ${fmt(summary.time)} · +${summary.gain} essence</p></div>
      <div class="cards">${cards.map((c, i) => {
      const r = RARITY[c.rarity];
      const syn = synergies(c, run.upgrades);
      return `<button class="card ${c.rarity}" style="--c:${r.color};animation-delay:${i * 0.12}s" data-act="pick" data-arg="${i}">
        <small>${r.name}</small>${cardArt(c.id, r.color)}<b>${c.name}</b><span>${c.desc}</span>
        ${syn.length ? `<em>Synergy: ${syn.join(', ')}</em>` : ''}${c.id === 'mastery' ? `<em>${weapon.name}</em>` : ''}</button>`;
    }).join('')}</div>
      <div class="menu inline">${reroll ? this.btn('Redraw (once per run)', 'reroll') : ''}${this.btn('Save & quit', 'quit')}</div>`, {
      pick: (i) => { this.close(); pick(cards[+i]); },
      reroll: () => reroll(),
      quit: () => this.game.quitToMenu(),
    }, 'cardscreen');
    const born = performance.now();
    this.cardKeys = (i) => cards[i] && performance.now() - born > 500 && (this.close(), pick(cards[i]));
    // ignore taps that were meant for the combat buttons
    this.screen.style.pointerEvents = 'none';
    setTimeout(() => (this.screen.style.pointerEvents = ''), 550);
  }

  showEnd(won, run, again) {
    this.open(`<div class="result big"><h2>${won ? 'The night is yours' : 'The Reaper falls'}</h2>
      <p>${MODES[run.mode].name} · reached mission ${run.depth + 1}<br>${run.kills} defeated · ${run.assassinations} assassinations · ${fmt(run.time)} · ${run.essence} essence gathered</p>
      <div class="menu inline">${this.btn('Hunt again', 'again', '', 'primary')}${this.btn('Main menu', 'menu')}</div></div>`, {
      again: () => { this.close(); again(); },
      menu: () => this.game.quitToMenu(),
    });
  }

  showRush(r, again) {
    const n = (v) => v.toLocaleString('en-US');
    const top = r.score > r.best;
    this.open(`<div class="result big"><h2>${top ? 'New best!' : r.rank}</h2>
      <p class="score">${n(r.score)}</p>
      <p>${top ? r.rank : `Best ${n(r.best)} · ${n(r.best - r.score)} short`}<br>${r.kills} kills · longest streak ${r.streak} · +${r.gain} essence${r.next ? `<br>${n(r.next[0] - r.score)} more for ${r.next[1]}` : ''}</p>
      <div class="menu inline">${this.btn('Again', 'again', '', 'primary')}${this.btn('Main menu', 'menu')}</div></div>`, {
      again: () => { this.close(); again(); },
      menu: () => this.game.quitToMenu(),
    });
  }

  showLevel(level, cards, pick) {
    this.open(`<div class="result"><h2>Level ${level}</h2><p>Choose your power</p></div>
      <div class="cards">${cards.map((c, i) => `<button class="card" style="--c:${c.color};animation-delay:${i * 0.07}s" data-act="pick" data-arg="${i}">
        <small>${c.tag}</small><span class="glyph">${c.art}</span><b>${c.name}</b><span>${c.desc}</span>${c.hint ? `<em>${c.hint}</em>` : ''}</button>`).join('')}</div>`, {
      pick: (i) => { this.close(); pick(cards[+i]); },
    }, 'cardscreen');
    const born = performance.now();
    this.cardKeys = (i) => cards[i] && performance.now() - born > 350 && (this.close(), pick(cards[i]));
    // a thumb already on the attack button must not choose for you
    this.screen.style.pointerEvents = 'none';
    setTimeout(() => (this.screen.style.pointerEvents = ''), 450);
  }

  showSiege(r, again) {
    const n = (v) => v.toLocaleString('en-US');
    this.showHud(false);
    this.open(`<div class="result big"><h2>${r.won ? 'The city stands' : 'The sands take you'}</h2>
      <p class="score">${n(r.kills)}</p>
      <p>kills · level ${r.level} · ${fmt(r.time)} · +${r.gain} essence<br>${r.score > r.best ? 'New best!' : `Best ${n(r.best)}`}</p>
      <div class="menu inline">${this.btn('Again', 'again', '', 'primary')}${this.btn('Main menu', 'menu')}</div></div>`, {
      again: () => { this.close(); again(); },
      menu: () => this.game.quitToMenu(),
    });
  }

  siegeHud(s, p) {
    const e = this.els;
    const left = Math.max(0, Math.ceil(360 - s.time));
    this.set('hp', Math.ceil(p.hp) + '/' + p.stats.maxHp, (v) => { e.hpText.textContent = v; e.hpFill.style.width = (p.hp / p.stats.maxHp) * 100 + '%'; });
    this.set('obj', `${fmt(left)}  ·  ${s.kills} kills`, (v) => (e.objective.textContent = v));
    this.set('info', '', (v) => (e.info.textContent = v));
    this.set('xp', `${s.level}:${s.xp}`, () => { e.xpFill.style.width = (s.xp / needFor(s.level)) * 100 + '%'; e.xpText.textContent = `LV ${s.level}`; });
    [e.bChain, document.getElementById('bUlt2'), document.getElementById('bUlt3')].forEach((b, i) => {
      const u = s.ults[i];
      const ready = !!u && u.charge >= u.need;
      this.set(`ult${i}`, u?.id ?? '', (id) => {
        b.classList.toggle('on', !!id);
        b.querySelector('.ult').innerHTML = id ? icon(ULTIMATES[id].icon) : '';
      });
      this.set(`ultReady${i}`, ready, (v) => b.classList.toggle('dim', !v));
      this.set(`ultText${i}`, u ? (ready ? 'READY!' : `${Math.floor((u.charge / u.need) * 100)}%`) : '', (v) => (b.querySelector('small').textContent = v));
    });
  }

  // ---------- HUD ----------
  showHud(on) {
    this.hudEl.classList.toggle('on', on);
    this.els.debug.textContent = '';
    this.els.boss.classList.remove('on');
    this.els.compass.classList.remove('on');
    this.cache = {};
    this.seen = null;
    const siege = on && !!this.game?.siege;
    document.body.classList.toggle('siege', siege);
    if (!siege) { this.els.bChain.classList.remove('dim'); this.els.bChain.querySelector('small').textContent = 'CHAIN SLASH'; this.els.bChain.querySelector('.ult').innerHTML = ''; }
    if (on) this.portrait();
  }

  // the hero's head and shoulders, cut from the first walk frame
  portrait() {
    const g = this.els.portrait.getContext('2d');
    const { ax, ay, tall } = sheets.reaper;
    g.clearRect(0, 0, 96, 96);
    g.save();
    g.beginPath();
    g.arc(48, 48, 48, 0, 7);
    g.clip();
    g.drawImage(ART.reaper, ax - 26, ay - tall - 4, 72, 72, 0, 0, 96, 96);
    g.restore();
  }

  // an arrow at the screen's edge toward whatever the mission wants next
  compass(g) {
    const el = this.els.compass;
    const p = g.player;
    const m = g.mission;
    let goals = [];
    if (m.done) goals = [g.level.exit];
    else goals = [...m.items.filter((i) => !i.taken && i.alive !== false), ...g.enemies.filter((e) => e.alive && e.target)];
    let best = null;
    for (const o of goals) if (!best || Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y)) best = o;
    const { world, app } = g.scene;
    const { width, height } = app.screen;
    const k = world.scale.x;
    const sx = best && world.position.x + best.x * k;
    const sy = best && world.position.y + best.y * SQUASH * k;
    const away = best && (sx < 30 || sx > width - 30 || sy < 30 || sy > height - 30);
    el.classList.toggle('on', !!away);
    if (!away) return;
    const a = Math.atan2(sy - height / 2, sx - width / 2);
    el.style.color = m.done ? '#63ffc8' : '#ffd060';
    el.style.transform = `translate(${width / 2 + Math.cos(a) * width * 0.3}px, ${height / 2 + Math.sin(a) * height * 0.3}px) rotate(${a}rad)`;
  }

  showMap() {
    const g = this.game;
    if (g.state !== 'play') return;
    g.state = 'paused';
    this.audio.target = 0;
    const { level } = g;
    const k = Math.floor(Math.min(1800 / level.w, 1100 / level.h));
    const key = (c, name) => `<span><i style="background:${c}"></i>${name}</span>`;
    this.open(`<div class="mapbox"><canvas width="${level.w * k}" height="${level.h * k}"></canvas>
      <div class="legend">${key('#fff', 'You')}${key('#ffcc40', 'Objective')}${key('#ff5060', 'Foe')}${key('#50ffc0', 'Rift')}${key('#4a7ac0', 'Water')}${key('#3f9060', 'Tall grass')}${this.btn('Close', 'resume')}</div></div>`, {
      resume: () => this.unpause(),
    });
    this.paused = true;
    this.drawMap(this.screen.querySelector('canvas').getContext('2d'), g);
  }

  toast(text) {
    const el = this.els.toast;
    el.textContent = text;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
  }

  banner(title, sub = '') {
    const el = this.els.banner;
    el.innerHTML = `<b>${title}</b><span>${sub}</span>`;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
  }

  debug(lines) {
    this.els.debug.textContent = lines.join('\n');
  }

  set(key, value, fn) {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    fn(value);
  }

  hud(g) {
    const p = g.player;
    const e = this.els;
    const s = p.stats;
    this.set('hp', Math.ceil(p.hp) + '/' + s.maxHp, (v) => { e.hpText.textContent = v; e.hpFill.style.width = (p.hp / s.maxHp) * 100 + '%'; });
    this.set('en', Math.floor(p.energy) + '/' + s.maxEnergy, (v) => { e.enText.textContent = v; e.enFill.style.width = (p.energy / s.maxEnergy) * 100 + '%'; });
    this.set('obj', g.mission.text, (v) => (e.objective.textContent = v));
    this.set('info', g.run.mode === 'rush' ? `Streak ${g.mission.best} · Best ${(g.save.records.rush ?? 0).toLocaleString('en-US')}` : `${g.run.mode === 'wild' ? `Level ${g.run.depth + 1} · ${g.mission.band}` : `Mission ${g.run.depth + 1}${g.run.mode === 'endless' ? '' : '/6'}`} · ${p.weapon.name}${g.modifierNames.length ? ' · ' + g.modifierNames.join(', ') : ''}`, (v) => (e.info.textContent = v));
    this.set('debugOff', g.debug, (v) => !v && (e.debug.textContent = ''));

    const state = g.enemies.some((x) => x.alive && x.ally <= 0 && x.state === 'combat') ? 'combat'
      : g.enemies.some((x) => x.alive && (x.state === 'search' || x.state === 'alert' || x.state === 'investigate')) ? 'search'
      : g.enemies.some((x) => x.alive && x.detect > 0.12) ? 'curious' : p.vis < 0.22 ? 'hidden' : p.vis < 0.6 ? 'shadow' : 'exposed';
    this.set('aware', state, (v) => {
      e.aware.className = v;
      e.awareText.textContent = { combat: 'IN COMBAT', search: 'SEARCHING', curious: 'SUSPICION', hidden: 'HIDDEN', shadow: 'IN SHADOW', exposed: 'IN THE LIGHT' }[v];
    });
    this.set('vis', Math.round(p.vis * 20), () => (e.visFill.style.width = p.vis * 100 + '%'));

    const ab = g.abilities;
    const def = ABILITIES[ab.current];
    this.set('abIcon', ab.current, (v) => { e.bAbility.querySelector('.ic').innerHTML = paintedIcon(v); e.bAbility.title = def.name; e.abName.textContent = def.name; });
    this.set('swap', ab.owned.length > 1, (v) => (e.bCycle.style.display = v ? '' : 'none'));
    const cool = (el, k, text) => {
      const q = Math.max(0, Math.min(1, k));
      this.set(el.id, Math.round(q * 40) + text, () => { el.style.setProperty('--cd', q); el.querySelector('.n').textContent = text; });
    };
    cool(e.bAbility, (ab.cooldowns[ab.current] ?? 0) / def.cd, ab.cooldowns[ab.current] > 0 ? String(Math.ceil(ab.cooldowns[ab.current])) : p.energy < ab.cost(def.cost) ? '·' : '');
    cool(e.bStep, p.charges > 0 ? 0 : p.stepTimer / 3.5, String(p.charges));
    cool(e.bDagger, p.daggerCd / s.daggerCd, '');
    this.set('chainOn', g.chainSlash.ready || !!g.chainSlash.aim, (v) => e.bChain.classList.toggle('on', v));
    this.set('ctx', g.context?.label ?? '', (v) => { e.bInteract.classList.toggle('on', !!v); e.ctxLabel.textContent = v; });
    this.set('attackLabel', g.context?.kind === 'assassinate' || (p.dashCd <= 0 && !p.spotted() && p.inCircle()) ? 'kill' : '', (v) => e.bAttack.classList.toggle('lethal', !!v));

    const boss = g.mission.boss;
    const showBoss = boss?.alive && (boss.state === 'combat' || boss.hp < boss.maxHp);
    this.set('boss', showBoss ? Math.ceil(boss.hp) : 0, () => {
      e.boss.classList.toggle('on', !!showBoss);
      if (showBoss) {
        e.bossName.textContent = `${boss.def.name} — ${boss.def.title}`;
        e.bossFill.style.width = (boss.hp / boss.maxHp) * 100 + '%';
      }
    });
    this.set('ups', Object.entries(g.run.upgrades).join(), () => {
      e.upgrades.innerHTML = Object.entries(g.run.upgrades).map(([id, n]) => `<i style="color:${RARITY[BY_ID[id].rarity].color}" title="${BY_ID[id].name}">●${n > 1 ? n : ''}</i>`).join('');
    });
    this.hints(g);
    this.compass(g);
    this.mapTick = (this.mapTick ?? 0) + 1;
    if (this.mapTick % 6 === 0 || !this.seen) this.minimap(g);
  }

  hints(g) {
    const touch = this.input.touch;
    const list = [
      [touch ? 'Drag the left side to move. Shade and darkness hide you.' : 'WASD to move. Shade and darkness hide you.', () => g.stats.time > 5],
      [touch ? 'Press Crouch, creep behind a guard, then tap Assassinate.' : 'Press C to crouch, creep behind a guard, then press E.', () => g.stats.assassinations > 0 || g.stats.time > 30],
      [touch ? 'Hold Step, drag to aim into a shadow, release.' : 'Hold right mouse (or Q) to aim Shadow Step, release to go.', () => g.run.usage.step],
      [touch ? 'Tap Attack at a distant foe to throw your dagger.' : 'Attack a distant foe to throw your dagger.', () => g.run.usage.dagger],
    ];
    const active = g.run.depth === 0 && this.hintStep !== undefined && this.hintStep < list.length;
    if (active && list[this.hintStep][1]()) this.hintStep++;
    this.set('hint', active && this.hintStep < list.length ? list[this.hintStep][0] : '', (v) => { this.els.hint.textContent = v; this.els.hint.classList.toggle('on', !!v); });
  }

  minimap(g) {
    const { level, player: p } = g;
    const c = this.mini;
    const cv = c.canvas;
    if (!this.seen || this.seen.seed !== level.seed) this.seen = Object.assign(new Uint8Array(level.w * level.h), { seed: level.seed });
    const px = Math.floor(p.x / TILE);
    const py = Math.floor(p.y / TILE);
    for (let y = -6; y <= 6; y++) {
      for (let x = -8; x <= 8; x++) {
        const i = (py + y) * level.w + px + x;
        if (i >= 0 && i < this.seen.length) this.seen[i] = 1;
      }
    }
    this.drawMap(c, g);
  }

  // rooms with drawn walls, what has been explored, and who is known to be there
  drawMap(c, g) {
    const { level, player: p } = g;
    const cv = c.canvas;
    const k = Math.min(cv.width / level.w, cv.height / level.h);
    const ox = (cv.width - level.w * k) / 2;
    const oy = (cv.height - level.h * k) / 2;
    const open = (x, y) => x >= 0 && y >= 0 && x < level.w && y < level.h && walkable(level.tiles[y * level.w + x]);
    c.clearRect(0, 0, cv.width, cv.height);
    const walls = [new Path2D(), new Path2D()];
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        if (!open(x, y)) continue;
        const i = y * level.w + x;
        const t = level.tiles[i];
        const seen = this.seen?.[i];
        c.fillStyle = !seen ? '#3a2a1c' : t === T.BUSH ? '#4f9a58' : t === T.GRASS ? '#2f6e4c' : t === T.WATER ? '#2f8a94' : (x + y) % 2 ? '#8a7a66' : '#927f6a';
        const px = ox + x * k;
        const py = oy + y * k;
        c.fillRect(px, py, k + 0.6, k + 0.6);
        const path = walls[seen ? 1 : 0];
        for (const [dx, dy, ax, ay, bx, by] of [[0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1]]) {
          if (open(x + dx, y + dy)) continue;
          path.moveTo(px + ax * k, py + ay * k);
          path.lineTo(px + bx * k, py + by * k);
        }
      }
    }
    c.lineCap = 'round';
    c.lineWidth = Math.max(1.5, k * 0.22);
    c.strokeStyle = '#8a6c46';
    c.stroke(walls[0]);
    c.strokeStyle = '#f0d596';
    c.stroke(walls[1]);
    const r = Math.max(4, k * 0.55);
    const dot = (o, color, size = 1) => {
      c.fillStyle = color;
      c.strokeStyle = '#140c06';
      c.lineWidth = r * 0.35;
      c.beginPath();
      c.arc(ox + (o.x / TILE) * k, oy + (o.y / TILE) * k, r * size, 0, 7);
      c.stroke();
      c.fill();
    };
    for (const e of g.enemies) {
      if (!e.alive) continue;
      const known = this.seen?.[Math.floor(e.y / TILE) * level.w + Math.floor(e.x / TILE)];
      if (e.target) dot(e, '#ffcc40', 1.4);
      else if (known) dot(e, e.state === 'combat' ? '#ff3048' : '#ff7080', 0.8);
    }
    for (const i of g.mission.items) if (!i.taken && i.alive !== false) dot(i, '#ffcc40', 1.4);
    dot(level.exit, g.mission.done ? '#50ffc0' : '#a89880', 1.3);
    dot(p, '#ffffff', 1.2);
  }
}
