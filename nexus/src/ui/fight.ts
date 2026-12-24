/* Combat playback and post-battle report. The simulation lives in engine/combat. */
import { Battle, TICK, UNITS, type Fx } from '../engine/combat';
import { TRAITS } from '../data/enemies';
import { ITEM } from '../data/items';
import type { BattleSetup } from '../engine/types';
import { $, app, boardHtml, closeModal, drawWires, esc, fmt, setActions, modal } from './common';
import { enemyArt, icon } from './icons';
import { sfx } from './audio';

let speed = 1;
let raf = 0;
export const stopFight = () => cancelAnimationFrame(raf);

export function playFight(setup: BattleSetup, rows: number, onDone: (b: Battle) => void) {
  stopFight();
  const b = new Battle(setup);
  const e = setup.enemy;
  let paused = false;
  let acc = 0;
  let prev = performance.now();
  let endedAt = 0;
  const pulses: { path: SVGPathElement; t: number; dot: SVGCircleElement }[] = [];
  const pulsing = new Set<string>();

  app().className = 'fight';
  app().innerHTML = `
  <header class="hud foe-hud">
    <div class="hud-row"><b>${e.name}${setup.elite ? ' <em class="elite">ELITE</em>' : ''}</b><span class="traits">${e.traits.map((t) => `<em>${TRAITS[t].name}</em>`).join('')}</span></div>
    <div class="hp enemy"><i></i><u></u><span></span></div>
    <div class="chips" id="echips"></div>
    <div class="atks">${e.attacks.map((a) => `<div class="atk"><i></i><span>${a.name}</span></div>`).join('')}</div>
  </header>
  <section class="arena">
    <div class="monster">${enemyArt(e.art.body, e.art.hue, e.art.eye)}</div>
    <div class="floats" id="floats"></div>
    <div class="summons" id="summons"></div>
    <div class="banner" id="banner"></div>
  </section>
  <section class="hud me-hud">
    <div class="hp player"><i></i><u></u><span></span></div>
    <div class="chips" id="pchips"></div>
  </section>
  <section class="bench">${boardHtml({ items: setup.items, wires: setup.wires, rows, live: true })}</section>
  <div class="live" id="live"></div>
  <footer class="bar">
    <button class="btn" id="pause" data-act="pause" aria-label="Pause">${icon('pause')}</button>
    ${[1, 2, 4].map((s) => `<button class="btn speed ${speed === s ? 'on' : ''}" data-act="speed" data-arg="${s}">${s}×</button>`).join('')}
    <button class="btn ghost" data-act="skip">Skip</button>
  </footer>`;

  const board = $('.board');
  const items = new Map([...board.querySelectorAll<HTMLElement>('.item')].map((el) => [Number(el.dataset.uid), el]));
  const floats = $('#floats');
  const monster = $('.monster');
  let svg: SVGSVGElement;
  requestAnimationFrame(() => { drawWires(board, setup.items, setup.wires, undefined, 3 + setup.mods.hops); svg = $<SVGSVGElement>('.wires', board); });

  setActions({
    close: () => closeModal(),
    pause: () => { paused = !paused; $('#pause').innerHTML = icon(paused ? 'play' : 'pause'); },
    speed: (s) => {
      speed = Number(s);
      paused = false;
      $('#pause').innerHTML = icon('pause');
      app().querySelectorAll('.speed').forEach((x) => x.classList.toggle('on', (x as HTMLElement).dataset.arg === s));
    },
    skip: () => { stopFight(); b.fx.length = 0; while (!b.done) { b.step(); b.fx.length = 0; } onDone(b); },
    item: (a) => {
      const it = b.items.find((i) => i.uid === Number(a));
      if (!it) return;
      const s = b.stats.get(it.uid)!;
      paused = true;
      $('#pause').innerHTML = icon('play');
      modal(`<h2>${it.def.name}</h2><p class="meta">Live: +${Math.round(it.inc)}% power · ${Math.round(it.crit)}% crit · +${Math.round(it.flat)} dmg · +${Math.round(it.haste)}% haste</p>
        <p>${s.acts} activations · ${fmt(s.damage)} damage · ${fmt(s.heal)} healing · ${fmt(s.shield)} shield · ${s.crits} crits</p>`);
    },
  });

  let floatCount = 0;
  const float = (where: 'enemy' | 'player' | 'item', text: string, cls: string, uid?: number) => {
    if (floatCount > 28) return;
    const el = document.createElement('span');
    el.className = `float ${cls}`;
    el.textContent = text;
    if (where === 'enemy') { el.style.left = `${28 + Math.random() * 44}%`; el.style.top = `${18 + Math.random() * 40}%`; }
    else { el.style.left = `${8 + Math.random() * 76}%`; el.style.top = '78%'; }
    if (where === 'item' && uid !== undefined) el.style.left = '50%';
    floatCount++;
    floats.appendChild(el);
    setTimeout(() => { el.remove(); floatCount--; }, 900);
  };

  const restart = (el: Element, cls: string) => { el.classList.remove(cls); void (el as HTMLElement).offsetWidth; el.classList.add(cls); };

  function consume(fx: Fx[]) {
    // Merge identical damage types within a frame so numbers stay readable.
    const sums = new Map<string, { who: 'enemy' | 'player'; type: string; v: number }>();
    for (const f of fx) {
      if (f.k === 'num') {
        if (f.type === 'gold') { float('player', `+${f.v}g`, 'gold'); continue; }
        const key = f.who + f.type;
        const s = sums.get(key) ?? { who: f.who === 'enemy' ? 'enemy' as const : 'player' as const, type: f.type, v: 0 };
        s.v += f.v;
        sums.set(key, s);
      } else if (f.k === 'act') {
        const el = items.get(f.uid);
        if (el) restart(el, 'fire');
      } else if (f.k === 'pulse') {
        const key = `${f.from}>${f.to}`;
        const g = svg?.querySelector(`[data-wire="${key}"]`);
        if (g && !pulsing.has(key) && pulses.length < 24) {
          pulsing.add(key);
          const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          dot.setAttribute('r', '4.5');
          dot.setAttribute('class', 'pulse');
          dot.dataset.key = key;
          svg.appendChild(dot);
          pulses.push({ path: g.querySelector('.line') as SVGPathElement, t: 0, dot });
          restart(g, 'lit');
        }
      } else if (f.k === 'enemyAtk') restart(monster, 'lunge');
      else if (f.k === 'tag') { const bn = $('#banner'); bn.textContent = `${f.who === 'enemy' ? '' : 'You: '}${f.text}!`; restart(bn, 'show'); }
    }
    for (const s of sums.values()) {
      if (s.v < 0.5) continue;
      const n = fmt(s.v);
      if (s.who === 'enemy') {
        float('enemy', s.type === 'crit' ? `${n}!` : n, s.type);
        if (s.type === 'crit') { restart(monster, 'crit'); sfx('crit'); }
        else if (s.type === 'hit') { restart(monster, 'shake'); sfx('hit'); }
        else if (s.type === 'lightning') { restart($('.arena'), 'zap'); sfx('zap'); }
      } else {
        float('player', (s.type === 'heal' ? '+' : s.type === 'shield' ? '🛡' : '−') + n, s.type === 'heal' || s.type === 'shield' ? s.type : 'hurt');
        if (s.type === 'hit') restart($('.me-hud'), 'shake');
      }
    }
  }

  const bar = (sel: string, hp: number, max: number, shield: number) => {
    const el = $(sel);
    (el.children[0] as HTMLElement).style.width = `${(Math.max(0, hp) / max) * 100}%`;
    (el.children[1] as HTMLElement).style.width = `${Math.min(1, shield / max) * 100}%`;
    el.children[2].textContent = `${fmt(Math.ceil(hp))} / ${fmt(max)}${shield >= 1 ? `  🛡 ${fmt(shield)}` : ''}`;
  };

  let lastSlow = 0;
  function paint(now: number) {
    const E = b.enemy, P = b.player;
    bar('.hp.enemy', E.hp, E.maxHp, E.shield);
    bar('.hp.player', P.hp, P.maxHp, P.shield);
    for (const it of b.items) {
      const fill = items.get(it.uid)?.querySelector<HTMLElement>('.cdfill');
      if (fill) fill.style.transform = `scaleY(${Math.min(1, it.progress / it.def.cd)})`;
    }
    app().querySelectorAll<HTMLElement>('.atk i').forEach((el, i) => { el.style.width = `${Math.min(100, (E.timers[i] / e.attacks[i].cd) * 100)}%`; });
    monster.classList.toggle('frozen', E.freezeT > 0);
    if (now - lastSlow < 120) return;
    lastSlow = now;
    const chip = (cls: string, ic: string, v: string) => `<span class="st ${cls}">${icon(ic)}${v}</span>`;
    $('#echips').innerHTML = [E.poison >= 0.5 && chip('poison', 'drop', fmt(E.poison)), E.burn >= 0.5 && chip('burn', 'flame', fmt(E.burn)),
      E.freezeT > 0 && chip('freeze', 'snow', E.freezeT.toFixed(1)), E.slowT > 0 && chip('slow', 'hourglass', E.slowT.toFixed(1))].filter(Boolean).join('');
    $('#pchips').innerHTML = [P.burn >= 0.5 && chip('burn', 'flame', fmt(P.burn)), P.slowT > 0 && chip('slow', 'hourglass', 'slowed'),
      b.souls > 0 && chip('soul', 'lantern', String(b.souls)), chip('gold', 'coin', String(b.gold))].filter(Boolean).join('');
    $('#summons').innerHTML = b.summons.map((u) => `<span class="unit u-${u.type}" title="${UNITS[u.type].name}">${icon(u.type === 'serpent' ? 'snake' : u.type === 'imp' ? 'imp' : u.type === 'wraith' ? 'lantern' : 'skull')}<i style="width:${(u.hp / u.maxHp) * 100}%"></i></span>`).join('');
    const t = Math.max(b.t, 1);
    $('#live').innerHTML = `<span><b>${fmt(b.totals.damage / t)}</b> DPS</span><span><b>${fmt(b.totals.damage)}</b> dmg</span><span><b>${fmt(b.totals.heal)}</b> healed</span><span><b>${fmt(b.totals.shield)}</b> shield</span><span class="${b.t >= 30 ? 'storm' : ''}">${b.t.toFixed(0)}s</span>`;
  }

  function frame(now: number) {
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    if (!paused && !b.done) {
      acc += dt * speed;
      while (acc >= TICK && !b.done) { b.step(); acc -= TICK; }
    }
    consume(b.fx.splice(0));
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      if (!paused) p.t += (dt * (1 + speed / 2)) / 0.3;
      if (p.t >= 1 || !p.path.isConnected) { pulsing.delete(p.dot.dataset.key!); p.dot.remove(); pulses.splice(i, 1); continue; }
      const pt = p.path.getPointAtLength(p.path.getTotalLength() * p.t);
      p.dot.setAttribute('cx', String(pt.x));
      p.dot.setAttribute('cy', String(pt.y));
    }
    paint(now);
    if (b.done) {
      if (!endedAt) {
        endedAt = now;
        const bn = $('#banner');
        bn.textContent = b.win ? 'VICTORY' : 'DEFEAT';
        bn.className = `banner end ${b.win ? 'win' : 'lose'}`;
        sfx(b.win ? 'win' : 'lose');
        monster.classList.toggle('dead', b.win);
      } else if (now - endedAt > 1100) return onDone(b);
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
}

export function reportHtml(b: Battle, tab: string): string {
  const name = (uid: number) => ITEM[b.stats.get(uid)!.id].name;
  if (tab === 'log') return `<pre class="log">${esc(b.log.join('\n'))}</pre>`;
  if (tab === 'items') {
    const rows = [...b.stats.values()].sort((a, c) => c.damage + c.heal + c.shield - (a.damage + a.heal + a.shield));
    const max = Math.max(1, ...rows.map((s) => s.damage));
    return `<ul class="statlist">${rows.map((s) => `<li>${icon(ITEM[s.id].icon)}<span><b>${ITEM[s.id].name}</b><i style="width:${(s.damage / max) * 100}%"></i>
      <small>${[s.damage && `${fmt(s.damage)} dmg`, s.status && `${fmt(s.status)} from status`, s.heal && `${fmt(s.heal)} heal`, s.shield && `${fmt(s.shield)} shield`, s.acts && `${s.acts}× active`, s.crits && `${s.crits} crits`, s.gold && `${s.gold} gold`].filter(Boolean).join(' · ') || 'passive support'}</small></span></li>`).join('')}</ul>`;
  }
  if (tab === 'wires') {
    const score = (l: { damage: number; heal: number; charge: number; repeats: number; crit: number; buff: number; gold: number }) =>
      l.damage + l.heal + l.charge * 25 + l.repeats * 30 + l.crit + l.buff + l.gold * 10;
    const rows = [...b.links.values()].sort((a, c) => score(c) - score(a));
    if (!rows.length) return '<p class="meta">No wire did anything this fight. Wire an item into something that glows.</p>';
    return `<ul class="statlist">${rows.map((l) => `<li>${icon('wire')}<span><b>${name(l.from)} → ${name(l.to)}</b>
      <small>${[`${l.fires} triggers`, l.charge && `${l.charge.toFixed(1)}s charge`, l.crit && `+${Math.round(l.crit)}% crit`, l.buff && `+${Math.round(l.buff)} power`, l.repeats && `${l.repeats} echoes`, l.damage && `${fmt(l.damage)} dmg`, l.heal && `${fmt(l.heal)} heal`, l.gold && `${l.gold} gold`].filter(Boolean).join(' · ')}</small></span></li>`).join('')}</ul>`;
  }
  const t = b.totals;
  const best = [...b.stats.values()].sort((a, c) => c.damage - a.damage)[0];
  return `<div class="tiles">
    <div><b>${fmt(b.peakDps)}</b><small>peak DPS</small></div><div><b>${fmt(t.damage)}</b><small>damage</small></div><div><b>${b.t.toFixed(1)}s</b><small>duration</small></div>
    <div><b>${fmt(t.heal)}</b><small>healed</small></div><div><b>${fmt(t.shield)}</b><small>shielded</small></div><div><b>${t.activations}</b><small>activations</small></div>
    <div><b>${t.crits}</b><small>critical hits</small></div><div><b>${fmt(t.statusDamage)}</b><small>status damage</small></div><div><b>${t.summonDeaths}</b><small>summons fallen</small></div></div>
    ${best && best.damage > 0 ? `<p class="mvp">${icon(ITEM[best.id].icon)} <b>${ITEM[best.id].name}</b> did ${Math.round((best.damage / Math.max(1, t.damage)) * 100)}% of your damage.</p>` : ''}
    ${!b.win ? `<p class="meta">Enemy had ${Math.round((b.enemy.hp / b.enemy.maxHp) * 100)}% health left. ${b.t > 30 ? 'The fight ran long: you need more damage scaling.' : 'You fell fast: add shield, healing or burst.'}</p>` : ''}`;
}
