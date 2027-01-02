'use strict';
/* Screens, HUD, contextual panels, input and the main loop. */
(function () {
  const { TOWERS, MUT, MUTATIONS, RARITY, COMMANDERS, DIFFICULTIES, ENEMIES, FUSIONS, Run, Sim, Art, Audio, MAP, fmt, MODES, PERKS, BRANCHES, Perks, LEVELS } = OMW;
  const $ = sel => document.querySelector(sel);
/* the same note from several neighbours is written once, with a count */
  const once = links => [...links.filter(l => l.text).reduce((m, l) => m.set(l.text, { kind: l.kind, text: l.text, n: (m.get(l.text) || { n: 0 }).n + 1 }), new Map()).values()].map(l => ({ kind: l.kind, text: l.text + (l.n > 1 ? ' ×' + l.n : '') }));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const QUALITY = { best: 'Best', auto: 'Auto', smooth: 'Smooth' };
  const KEY = { run: 'omw.run', settings: 'omw.settings', stats: 'omw.stats', perks: 'omw.perks', day: 'omw.day' };
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* private mode */ } }
  };
  const json = (k, d) => { try { return Object.assign(d, JSON.parse(store.get(k)) || {}); } catch (e) { return d; } };

  const medal = inner => `<svg class="medal" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="bz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0d090"/><stop offset=".5" stop-color="#8a662e"/><stop offset="1" stop-color="#4a3414"/></linearGradient></defs><circle cx="16" cy="16" r="15" fill="url(#bz)"/><circle cx="16" cy="16" r="11.5" fill="#171420"/>${inner}</svg>`;
  const UIG = {
    heart: medal('<path d="M16 23l-8-8 3-6 5 4 5-4 3 6z" fill="#e0404e" stroke="#ffb0b0" stroke-width=".8"/>'),
    coin: medal('<circle cx="16" cy="16" r="7" fill="#ffd24a"/><path d="M16 11.5l3.5 4.5-3.5 4.5-3.5-4.5z" fill="#8a5a08"/>'),
    wave: medal('<path d="M8 14c5-6 8 4 16-2M8 20c5-6 8 4 16-2" fill="none" stroke="#8fc8ff" stroke-width="2" stroke-linecap="round"/>'),
    pause: '<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.8" stroke-linecap="square"/></svg>'
  };
  /* painted icons where the art is there */
  const gem = (name, or) => { const src = (globalThis.OMW_PAINT || {})['u_' + name]; return src ? `<img class="medal gem" alt="" src="${src}">` : or; };
  UIG.gem = gem('rune', medal('<path d="M16 8l6 8-6 9-6-9z" fill="#4ab8ff"/>')); UIG.heart = gem('heart', UIG.heart); UIG.coin = gem('coins', UIG.coin); UIG.wave = gem('swords', UIG.wave);
  const NOTE_COLORS = { Overcharge: '#4ac8ff', 'Overload Discharge': '#d06bff', 'Plague Eruption': '#c8f03a', 'Spore Burst': '#8fb8ff', 'Forked Ice': '#9fb4ff', Rewind: '#6ef2d0', 'Siege Choir Volley': '#ff9a3a' };
  const noteColor = name => { const m = MUTATIONS.find(x => x.name === name); return NOTE_COLORS[name] || (m && Art.TAGCOL[m.tags[0]]) || '#c99c58'; };

  const iconCache = {};
  function sprite(key, size, draw) {
    if (!iconCache[key]) {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const g = c.getContext('2d'); g.translate(size / 2, size / 2); draw(g, size);
      iconCache[key] = c.toDataURL();
    }
    return iconCache[key];
  }
  /* a faction is chosen by its symbol, not by a face */
  const EMBLEM = { alchemist: 'o_vat', engineer: 'o_gear', merchant: 'u_coins', marshal: 'u_swords', sunpriest: 'f_sun', tempest: 'f_wind', necromancer: 'o_soul' };
  /* the crest of a battle mode (tools/make_crests.py): in its colours when chosen or won, dull stone when not yet won */
  const crest = (mode, lit, cls) => `<img class="crest-mode${lit ? ' won' : ''}${cls ? ' ' + cls : ''}" alt="" draggable="false" src="${(globalThis.OMW_PAINT || {})['crest_' + mode + (lit ? '' : '_off')] || ''}">`;
  const emblem = (id, face) => { const P = globalThis.OMW_PAINT || {}, own = face && P['s_' + id] && P['p_' + id]; return `<div class="emblem${own ? ' face' : ''}" style="--c:${COMMANDERS[id].color}"><img alt="" src="${own || P[EMBLEM[id]] || ''}"></div>`; }; /* face: the mystical heroes show themselves */
  const towerImg = type => `<img class="ticon" alt="" style="--c:${TOWERS[type].color}" src="${sprite('t' + type, 160, (g, n) => Art.towerIcon(g, type, n))}">`;
  /* the tower as it stands, or as it would look one upgrade from now */
  const stageImg = (t, p) => { const n = { a: t.a + (p === 0), b: t.b + (p === 1), emp: t.emp + (p === 'emp') }; return sprite(['t', t.type, n.a, n.b, n.emp, p === undefined ? '' : 'up'], 160, (g, z) => { if (!(t.type === 'barracks' && p !== undefined && p !== 'emp' && Art.soldier(g, Object.assign({ type: t.type }, n), z))) Art.towerIcon(g, t.type, z, n); }); };
  const enemyImg = type => `<img class="eicon" alt="" src="${sprite('e' + type, 128, (g, n) => Art.enemyIcon(g, type, n))}">`;
  const dmgName = { physical: 'Physical', fire: 'Fire hits', burn: 'Burn', frost: 'Frost', poison: 'Poison', lightning: 'Lightning', explosion: 'Explosions', blood: 'Drain', gold: 'Coin', light: 'Light' };
  const dmgColor = { physical: '#d9b27c', fire: '#ff9a4a', burn: '#ff6a1f', frost: '#7fd8ff', poison: '#8ee04a', lightning: '#b58cff', explosion: '#ffcf4a', blood: '#e0489c', gold: '#ffe08a', light: '#ffe27a' };

  /* enemies that ask for something new get a word of warning the first time they come */
  /* told while there is still time to build for it */
  const COUNSEL = { colossus: 'Armoured. Explosions crack its plates. It charges when wounded', brood: 'Mites pour out of her. Bring towers that hit many at once', shade: 'It stops to gather power, then shrugs off fire and poison. Freeze it then to break the spell', devourer: 'It learns your strongest damage. Bring two or three kinds' };
  const NEWCOMER = { raven: 'They fly straight to the citadel. Mortars and soldiers cannot reach them', hound: 'Wounded, they roll past your first towers at speed. Guard the road further along', pavise: 'Its shield covers everyone beside it for a while. Explosions crack it', jelly: 'They drift over the road and pass every soldier. Only towers bring them down', watcher: 'Everyone around it wears a shield that grows back. Defeat it first and the shields vanish' };
  const App = {
    run: null, sim: null, r: null, sel: null, placing: null, ghost: null, moving: null,
    speed: 1, paused: false, feed: new Map(), screen: 'menu', dockOpen: false, acc: 0, lastHud: '', modalName: null, confirmSell: false,
    settings: json(KEY.settings, { numbers: true, fx: true, water: true, day: true, speed: 1 }),
    stats: json(KEY.stats, { runs: 0, wins: 0, bestWave: 0, kills: 0, damage: 0, maxChain: 0, fusions: 0, byCommander: {} }),
    perks: null, branch: 'arms', perk: 'edge',

    init() {
      this.r = new OMW.Renderer($('#board'));
      { let a = null; try { a = JSON.parse(store.get(KEY.perks)); } catch (e) { /* unreadable: a new account */ } this.perks = Perks.sound(a, this.stats.wins); store.set(KEY.perks, JSON.stringify(this.perks)); }
      this.applySettings();
      if (document.fonts) document.fonts.load('900 16px "OMW Head"');
      this.speed = this.settings.speed || 1;
      /* a tap that began on the map belongs to the map: the panel that opens under the lifting finger must not receive it */
      document.addEventListener('pointerdown', e => { this.pressed = e.target; }, { capture: true, passive: true });
      document.addEventListener('click', e => { if (e.detail && this.pressed === $('#board') && e.target !== this.pressed) return; this.onClick(e); });
      /* the volume sliders: heard while they move, kept when they are let go */
      document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.vol; if (!k) return; const v = +e.target.value, l = e.target.closest('.vol'); this.settings[k + 'Vol'] = v; Audio.setVolume(k, v); l.style.setProperty('--v', v / 100); l.querySelector('output').textContent = v ? v + '%' : 'Off'; });
      document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.vol; if (!k) return; this.applySettings(); if (k === 'sound') Audio.play('buy'); });
      const board = $('#board');
      /* on a map larger than the screen a finger drags, two fingers pinch, and a tap counts when the finger lifts */
      const at = e => { const b = board.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, fingers = this.fingers = new Map(); let hold = null, pinch = null;
      const lift = (e, tap) => {
        if (!fingers.delete(e.pointerId)) return; const h = hold; if (pinch) { pinch = null; hold = null; this.r.settle(); return; }
        hold = null; if (tap && h && !h.moved) this.onBoard(e); else if (h && h.moved && Math.hypot(h.vx, h.vy) > 90 && performance.now() - h.t < 60) this.r.glide = { x: this.r.cam.x - h.vx * .16 / this.r.scale, y: this.r.cam.y - h.vy * .16 / this.r.scale, scale: this.r.scale };
      };
      /* without this the browser itself holds back the first stretch of every drag */
      board.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
      board.addEventListener('pointerdown', e => {
        const q = at(e);
        if (this.screen === 'game' && !this.modalName && !this.haul && !fingers.size && this.grabs(...q)) { /* the tower in hand is dragged by its own ground, from wherever the finger took hold */
          const g = this.ghost; this.haul = { id: e.pointerId, from: q, p: q, dx: this.r.sx(g.x, g.y) + this.r.pan.x - q[0], dy: this.r.sy(g.x, g.y) + this.r.pan.y - q[1], moved: false }; this.r.stopCam(); try { board.setPointerCapture(e.pointerId); } catch (_) { /* not a live pointer */ } return;
        }
        if (this.haul) return;
        if (!OMW.MAP.big || this.screen !== 'game' || this.modalName || (this.cmd && this.cmd.kind === 'power')) return this.onBoard(e);
        const p = at(e); fingers.set(e.pointerId, p); this.r.stopCam(); try { board.setPointerCapture(e.pointerId); } catch (_) { /* not a live pointer */ }
        if (fingers.size === 1) hold = { p, from: p, moved: false, vx: 0, vy: 0, t: performance.now() };
        else if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, s: this.r.scale, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; }
      });
      board.addEventListener('pointermove', e => {
        const w = this.haul; if (w && w.id === e.pointerId) { w.p = at(e); if (!w.moved && Math.hypot(w.p[0] - w.from[0], w.p[1] - w.from[1]) < 7) return; w.moved = true; this.aimGhost(w.p[0] + w.dx, w.p[1] + w.dy); return; }
        if (!fingers.has(e.pointerId)) return; const p = at(e); fingers.set(e.pointerId, p);
        if (pinch && fingers.size >= 2) { const [a, b] = [...fingers.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; this.r.dragCam(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; this.r.zoomTo(pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, m[0], m[1]); return; }
        if (!hold) return;
        /* the map follows from the very first pixel; whether it was a tap is only asked when the finger lifts */
        const now = performance.now(), dt = Math.max(4, now - hold.t) / 1000, dx = p[0] - hold.p[0], dy = p[1] - hold.p[1]; hold.vx = hold.vx * .5 + dx / dt * .5; hold.vy = hold.vy * .5 + dy / dt * .5; hold.t = now; hold.p = p; if (Math.hypot(p[0] - hold.from[0], p[1] - hold.from[1]) >= 9) hold.moved = true; this.r.dragCam(dx, dy);
      });
      const drop = (e, tap) => { const w = this.haul; if (!w || w.id !== e.pointerId) return lift(e, tap); this.haul = null; if (!tap) return; if (this.moving) { if (w.moved) this.settleMove(); } else if (!w.moved) this.place(); };
      board.addEventListener('pointerup', e => drop(e, true)); board.addEventListener('pointercancel', e => drop(e, false));
      board.addEventListener('wheel', e => { if (!OMW.MAP.big || this.screen !== 'game') return; e.preventDefault(); this.r.zoomTo(this.r.scale * Math.exp(-e.deltaY * .0014), ...at(e)); clearTimeout(this._wheel); this._wheel = setTimeout(() => this.r.settle(), 160); }, { passive: false });
      /* a power is aimed by holding and dragging, and lands where the finger lifts */
      board.addEventListener('pointermove', e => { if (this.cmd && this.cmd.kind === 'power' && (this.cmd.held || e.pointerType === 'mouse')) this.aimAt(e); });
      board.addEventListener('pointerup', e => { if (this.cmd && this.cmd.held) { const at = this.aimAt(e), i = this.cmd.i, item = this.cmd.item; this.cmd = null; if (at) { this.paused = false; if (item) { if (OMW.Items.use(this.sim, item, at.x, at.y)) Audio.play('chain'); } else OMW.Hero.power(this.sim, i, at.x, at.y); } } });
      board.addEventListener('pointercancel', () => { if (this.cmd && this.cmd.held) this.cmd = null; });
      /* music from the first moment. The app may play at once; a browser stays silent until the first touch, and for a finger only its LIFTING counts as one */
      for (const k of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(k, () => Audio.unlock(), { capture: true, passive: true }); Audio.unlock();
      document.addEventListener('keydown', e => this.onKey(e));
      document.addEventListener('visibilitychange', () => { Audio.hush(document.hidden); if (document.hidden && this.sim && this.sim.active) this.openPause(); });
      const relayout = () => { if (this.screen === 'game') this.r.resize(); else if (this.screen === 'commanders') { this.paintHall(); this.paintTree(); } };
      window.addEventListener('resize', relayout);
      window.addEventListener('orientationchange', () => setTimeout(relayout, 200));
      if (window.ResizeObserver) new ResizeObserver(relayout).observe($('#field'));
      $('#turn').addEventListener('click', () => { this.noTurn = true; document.body.classList.remove('wide'); });
      this.showMenu();
      let last = performance.now();
      const frame = now => { requestAnimationFrame(frame); if (!OMW.Pace.beat(now / 1000)) return; const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; const t0 = performance.now(); this.tick(dt); this.work = (this.work || 0) * .95 + (performance.now() - t0) * .05; };
      requestAnimationFrame(frame);
    },
    applySettings() {
      /* older saves only knew on and off */
      for (const k of ['sound', 'music']) { const s = this.settings, v = k + 'Vol'; if (!(s[v] >= 0 && s[v] <= 100)) s[v] = s[k] === false ? 0 : 50; else if (!s.half) s[v] = Math.round(s[v] * 2 / 15) * 5; delete s[k]; Audio.setVolume(k, s[v]); } this.settings.half = true; /* the bars were once drawn so that 75 was normal; now 50 is */
      this.r.opts.numbers = this.settings.numbers; this.r.opts.fx = this.settings.fx; if (this.settings.water === undefined) this.settings.water = true; if (this.settings.day === undefined) this.settings.day = true; this._dial = false; this.r.opts.water = this.settings.water;
      /* the installed app begins at the best picture, a browser finds its own level */
      if (!QUALITY[this.settings.quality]) this.settings.quality = location.hostname.endsWith('.invalid') ? 'best' : 'auto'; if (this.r.quality !== this.settings.quality) { this.r.quality = this.settings.quality; this.r.setQuality(this.settings.quality); }
      store.set(KEY.settings, JSON.stringify(this.settings));
    },

    /* ---------- loop ---------- */
    tick(dt) {
      if (this.screen !== 'game' || !this.sim) { Audio.music(1, 'evening'); Audio.rain(false); this.menuTick(dt); return; }
      const sim = this.sim;
      /* the hours pass whenever the map is up, building or fighting; only a pause or the menu holds them */
      const still = !this.settings.day; if (still && this.run.clock !== OMW.Sky.NOON) { this.run.clock = OMW.Sky.NOON; this._dial = false; } /* no day and night: always noon. Switched on again, the day goes on from there */
      if (!this.paused && this.modalName !== 'pause' && !(still && this._dial)) { const was = Math.floor((this.run.clock || 0) * 2); this.run.clock = (this.run.clock || 0) + (still ? 0 : Math.min(.1, dt)); if (Math.floor(this.run.clock * 2) !== was || !this._dial) { this._dial = true; const k = $('#clock'); OMW.Sky.dial(k.firstChild, this.run.clock); const n = OMW.Sky.label(this.run.clock); if (k.lastChild.textContent !== n) k.lastChild.textContent = n; } }
      const fighting = sim.active && !this.paused && !this.modalName;
      Audio.music(!fighting ? 1 : sim.enemies.some(e => e.boss) ? 4 : sim.wave >= 8 ? 3 : 2, { Night: 'night', Dusk: 'evening', Evening: 'evening', Noon: 'noon', Storm: 'storm' }[OMW.Sky.label(this.run.clock)] || 'morning', this.run.map);
      /* rain, and on it a thunder every twenty seconds */
      const storm = !!OMW.MAP.def.storm; Audio.rain(storm); if (storm) { const n = Math.floor((this.r.time - 3) / 20); if (n >= 0 && n !== this._thunder && Audio.thunder(n)) this._thunder = n; } else this._thunder = undefined;
      let simDt = 0;
      if (sim.active && !this.paused && !this.modalName) {
        if (this.slow > 0) this.slow -= dt;
        this.acc += dt * this.speed; /* never slowed: aiming a power or a boss's fall must not hold up towers and cooldowns */
        const max = 4 * this.speed + 2;
        let n = 0; const t0 = performance.now();
        while (this.acc >= OMW.DT && n < max && sim.active) {
          Art.mark(sim); sim.step(OMW.DT); this.acc -= OMW.DT; n++; simDt += OMW.DT;
          if (performance.now() - t0 > 24) { this.acc = 0; break; } /* slow device: slow the game, keep frames */
        }
        if (this.acc > 0.5) this.acc = 0;
        this.r.consume(sim);
        this.bigMoments();
        if (!sim.active) this.onWaveDone();
      }
      if (!sim.active) { OMW.Hero.idle(sim, dt); this.omens(); }
      this.r.heroLit = this.cmd && this.cmd.kind === 'move' ? COMMANDERS[this.run.commander].color : null;
      this.r.squadLit = this.cmd && this.cmd.kind === 'rally' ? { t: this.cmd.t, r: sim.reach(this.cmd.t), at: OMW.MAP.pos(sim.rally(this.cmd.t), {}), c: TOWERS[this.cmd.t.type].color } : null;
      if (this.haul && this.haul.moved) this.edgeScroll(dt);
      this.r.heroAim = this.cmd && this.cmd.at || null; this.r.simActive = sim.active;
      if (this.readyFor !== this.run.seed + ':' + this.run.wave) { this.readyFor = this.run.seed + ':' + this.run.wave; Art.ready(this.run, this.run.diff || 'normal'); }
      const paint = () => this.r.draw({ run: this.run, sim, cover: this.cover(), selected: this.sel, ghost: this.ghost, moving: this.moving, showGrid: !!(this.placing || this.moving) }, dt, simDt);
      if (sim.active) Art.between(sim, Math.max(0, Math.min(1, this.acc / OMW.DT)), paint); else paint();
      this.hud();
    },
    /* boss entrances, boss kills and huge chain reactions */
    bigMoments() {
      for (const ev of this.r.events.splice(0)) {
        const def = ENEMIES[ev.type];
        if (ev.k === 'boss') this.bossEnters(ev.type);
        else { setTimeout(() => { if (this.screen === 'game' && (!this.modalName || this.modalName === 'wait')) this.card('slain', def.name, 'has fallen'); }, 1500); /* let the death be seen first */ Audio.play('fell'); this.slow = 1.5; /* no jolt of the camera: battles stay calm */ }
      }
      const chain = this.sim.stats.maxChain, marks = [8, 20, 40, 80];
      if (chain >= marks[this.mark || 0]) {
        while (chain >= marks[this.mark || 0]) this.mark = (this.mark || 0) + 1;
        this.card('chain', 'Chain ×' + chain, '');
        Audio.play('chain');
      }
    },
    /* a small plate under the top bar, and the horn. The view stays where it is and nothing slows down: the player is watching the fight (their wish) */
    bossEnters(type) {
      const def = ENEMIES[type]; Audio.play('horn');
      const el = $('#entry'); el.innerHTML = `<div><img alt="" src="${(globalThis.OMW_PAINT || {})[type] || ''}"><p><i>A boss arrives</i><b>${esc(def.name)}</b></p></div>`; el.className = ''; void el.offsetWidth; el.className = 'go';
    },
    card(kind, title, sub) {
      const el = $('#card');
      if (kind === 'chain' && el.classList.contains('go') && !el.classList.contains('chain')) return; /* bosses take priority */
      el.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
      el.className = ''; void el.offsetWidth; el.className = 'go ' + kind;
    },
    clearedBanner(rep) {
      const perfect = !rep.leaks;
      this.card('cleared', `Wave ${rep.wave} cleared`, `${rep.kills} defeated · +${fmt(rep.gold)} gold${perfect ? ' · none got through' : ` · ${rep.leaks} got through`}`);
      Audio.play('cleared');
      if (this.settings.fx) { Art.Nature.shower(Art.Nature.GLAD[OMW.MAP.id] || ['leaf'], (OMW.MAP.id === 'monsoon' ? 90 : 46) * (perfect ? 1.4 : 1), 2.2); }
    },
    /* how much of the battlefield the floating tower panel hides */
    cover() {
      if (!this.sel) return null;
      const d = $('#dock').getBoundingClientRect(), f = $('#field').getBoundingClientRect();
      return { w: Math.max(0, f.right - d.left), h: Math.max(0, f.bottom - d.top) };
    },
    /* the grand picture behind the menus */
    menuTick(dt) {
      const cv = $('#menuBg'); if (!cv || this.screen === 'game') return;
      this.mt = (this.mt || 0) + dt; Art.dawn(cv, this.mt, this.screen === 'menu');
    },

    /* ---------- screens ---------- */
    /* a land made for a phone held sideways: the app turns the phone by itself, a browser may not and shows a hint instead (#turn) */
    lie(playing) { const on = !!(playing && OMW.MAP.def.wide); document.body.classList.toggle('wide', on && !this.noTurn); if (on === !!this.lying) return; this.lying = on; try { globalThis.Phone.turn(on); } catch (_) { /* a browser */ } },
    show(name) { this.lie(name === 'game');
      this.screen = name;
      for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === name);
      $('#menuBg').style.display = name === 'game' ? 'none' : 'block';
    },
    savedRun() { const s = store.get(KEY.run), r = s ? Run.deserialize(s) : null; return r && OMW.LANDS.some(m => m.id === r.map) ? r : null; }, /* a battle on a land that is gone cannot go on; gems, perks and records are kept apart from it */
    save() { if (this.run && this.run.phase !== 'combat' && this.run.phase !== 'over') store.set(KEY.run, Run.serialize(this.run)); },
    /* the run as it stood when each day began, the newest last: what Retry goes back to. While a wave runs, or is lost, that is its own day; between waves it is the day just won */
    keepDays() { store.set(KEY.day, JSON.stringify(this.days)); },
    markDay(fresh) { this.days = (fresh ? [] : this.days || []).concat(Run.serialize(this.run)).slice(-30); this.keepDays(); },
    findDay() {
      const wave = t => { try { const o = JSON.parse(t), r = this.run; return o && o.seed === r.seed && o.commander === r.commander && o.map === r.map ? o.wave : 0; } catch (e) { return 0; } };
      let d = null; try { d = JSON.parse(store.get(KEY.day)); } catch (e) { /* none */ }
      if (d && !Array.isArray(d)) d = [d.last, d.now]; /* as version 3.21 kept it */
      this.days = (d || []).filter(t => { const w = wave(t); return w > 0 && w <= this.run.wave; });
      if (!this.days.length || wave(this.days[this.days.length - 1]) !== this.run.wave) this.days.push(Run.serialize(this.run));
    },
    dayBack() { const n = (this.days || []).length; return this.run.phase === 'build' && n > 1 ? n - 2 : n - 1; },
    retryDay() {
      const i = this.dayBack(), run = i >= 0 && Run.retry(this.days[i], this.run); if (!run) return;
      const cam = this.r.cam && { ...this.r.cam }, scale = this.r.scale; this.run = run; this.days.length = i + 1; this.keepDays();
      this.enterGame(); if (cam) this.r.look(cam.x, cam.y + OMW.MAP.lift(cam.x, cam.y), scale, true);
      this.save(); this.banner('Wave ' + run.wave + ' once more');
    },
    showMenu() {
      this.closeModal(); this.sim = null; this.run = null;
      const s = this.savedRun();
      const st = this.stats, label = (icon, text) => `<span class="lbl">${Art.ui(icon)}${text}</span>`;
      const record = st.runs ? `<div class="record"><span><b>${st.bestWave}</b>Best wave</span><span><b>${st.wins}</b>Victories</span><span><b>${fmt(st.kills)}</b>Defeated</span></div>` : '';
      const round = (a, icon, text) => `<button class="orb" data-a="${a}"><i>${Art.ui(icon)}</i><span>${text}</span></button>`;
      $('#menu').innerHTML = `<div class="title">${(globalThis.OMW_PAINT || {}).logo ? `<h1><img class="logo" alt="Stronghold" src="${globalThis.OMW_PAINT.logo}"></h1>` : '<h1><b>STRONGHOLD</b></h1>'}</div>
        <nav>${s ? `<button class="btn primary resume play" data-a="continue">${emblem(s.commander, true)}<div><b>Continue</b><small>${esc(COMMANDERS[s.commander].name)} · Wave ${s.wave}${s.endless ? ' · Endless' : ''}${s.mode && s.mode !== 'normal' ? ' · ' + MODES[s.mode].name : ''}${OMW.level(s) === LEVELS.pro ? ' · Pro' : ''}</small><s><u style="width:${Math.min(100, s.wave / OMW.WIN_WAVE * 100)}%"></u></s></div>${Art.ui('play')}</button>` : `<button class="btn primary play" data-a="new">${label('play', 'Play')}</button>`}
        <div class="row">${s ? `<button class="btn small" data-a="new">${label('swords', 'New Run')}</button>` : ''}<button class="btn small" data-a="daily">${label('sun', 'Daily Battle')}<small>${this.dailyNote()}</small></button><button class="btn small level" data-a="levels"><span class="lbl">Difficulty</span><small>${LEVELS[this.level()].name}</small></button></div>
        <div class="orbs"><button class="orb gems${Object.keys(PERKS).some(k => Perks.can(this.perks, k)) ? ' new' : ''}" data-a="perks"><i>${UIG.gem}<em>${this.perks.gems}</em></i><span>Perks</span></button>${round('codex', 'book', 'Codex')}${round('stats', 'cup', 'Records')}${round('help', 'help', 'Guide')}${round('settings', 'gear', 'Settings')}</div></nav>${record}`;
      this.show('menu');
    },
    today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
    level() { return LEVELS[this.settings.level] ? this.settings.level : 'beginner'; },
    /* two cards on the front page: who is playing, and what that means */
    openLevels() {
      const on = this.level(), W = OMW.WEALTH, say = L => [
        ['Cards in hand', `Up to ${L.hand}`], ['Card prices', `${L.price.common} to ${L.price.legendary} gold`],
        ['Fusing towers', L.tiers < 4 ? `Both need ${L.tiers} upgrades` : `Both need all ${L.tiers} upgrades`],
        ['Growing rich', L.wealth ? `${W.held} gold held or ${W.earned} earned: enemies get ${W.hp}x health, once` : 'Enemies stay as they are']];
      this.modal('levels', `<header><h2>Difficulty</h2><button class="x" data-a="close" aria-label="Close">${UIG.close}</button></header><div class="scroll"><div class="levels">${Object.entries(LEVELS).map(([id, L]) => `<button data-a="level" data-v="${id}" aria-pressed="${id === on}" class="${id === on ? 'on' : ''}" style="--c:${L.color}">${crest(L.crest, true)}<b>${L.name}</b><em>${L.text}</em><dl>${say(L).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><i>${id === on ? 'Selected' : 'Tap to select'}</i></button>`).join('')}</div>
        <p class="dim">${this.savedRun() ? 'Counts from your next battle. The one you have saved keeps its own rules.' : 'Counts for every new battle. You can change it here at any time.'}</p></div><footer><button class="btn primary wide" data-a="close">Done</button></footer>`);
    },
    dailyNote() {
      const date = this.today(), best = (this.stats.daily || {})[date];
      if (best !== undefined) return 'Today: wave ' + best;
      const run = Run.daily(date);
      return OMW.mapDef(run.map).name;
    },
    showMaps(commander) {
      this.pickedCommander = commander;
      const best = this.stats.byMap || {}, mode = this.mode = MODES[this.settings.mode] ? this.settings.mode : 'normal', M = MODES[mode], won = this.perks.won;
      const at = $('#commanders .maps') ? $('#commanders .maps').scrollTop : 0;
      $('#commanders').innerHTML = `<header class="hallhead"><button class="hbtn back" data-a="new-back" aria-label="Back"></button><h2>Choose your Battlefield</h2></header>
        <div class="modes" style="--c:${M.color}"><nav>${Object.entries(MODES).map(([k, m]) => `<button data-a="mode" data-v="${k}" class="${k === mode ? 'on' : ''}" style="--c:${m.color}">${crest(k, true)}<span>${m.name}</span></button>`).join('')}</nav><p><span>${M.text}</span><b>${UIG.gem}${M.win} for a victory</b></p></div><div class="maps">` +
        OMW.LANDS.map(m => `<button class="mapcard" data-a="map" data-v="${m.id}"><img alt="" src="${Art.mapThumb(m.id)}">${m.wide ? '<em class="side"><i></i>Sideways</em>' : ''}<h3>${m.name}</h3><p>${m.note}</p><span>${best[m.id] ? 'Best: wave ' + best[m.id] : 'Unplayed'}</span><div class="crowns" aria-label="Won in ${Object.keys(MODES).filter(k => won[m.id + ':' + k]).map(k => MODES[k].name).join(', ') || 'no mode yet'}">${Object.entries(MODES).map(([k, q]) => `${crest(k, won[m.id + ':' + k], k === mode ? 'on' : '')}`).join('')}</div></button>`).join('') +
        `<button class="mapcard fate" data-a="map" data-v="random">${Art.ui('dice')}<h3>Random</h3><span>Let fate choose</span></button></div>`;
      this.show('commanders'); $('#commanders .maps').scrollTop = at;
    },
    /* ---------- the perk tree ---------- gems for good: pick a perk to read it, then learn it */
    keepPerks() { store.set(KEY.perks, JSON.stringify(this.perks)); },
    showPerks(branch, perk) {
      this.closeModal(); this.sim = null; this.run = null; const A = this.perks, paint = globalThis.OMW_PAINT || {};
      this.branch = branch || this.branch; const ids = Object.keys(PERKS).filter(k => PERKS[k].branch === this.branch); this.perk = perk || (ids.includes(this.perk) ? this.perk : ids[0]);
      const B = BRANCHES[this.branch], id = this.perk, p = PERKS[id], lv = A.lv[id] || 0, full = lv >= p.max, wait = Perks.waits(A, id), price = Perks.price(id, lv), short = price - A.gems, level = k => A.lv[k] || 0;
      /* a painted emblem of its own (p_<perk>) takes the place of the borrowed picture as soon as it is there */
      const face = k => paint['p_' + k] || paint[PERKS[k].art] || '';
      /* the levels lie round the medal as a broken ring of light, one piece for each */
      const ring = (l, max) => { const gap = max > 1 ? 9 : 0, w = 360 / max, at = d => { const a = (d - 90) * Math.PI / 180; return (50 + 46.5 * Math.cos(a)).toFixed(2) + ' ' + (50 + 46.5 * Math.sin(a)).toFixed(2); }; let h = ''; for (let n = 0; n < max; n++) h += max === 1 ? `<circle cx="50" cy="50" r="46.5" class="${l ? 'lit' : ''}"/>` : `<path d="M${at(n * w + gap / 2)}A46.5 46.5 0 0 1 ${at((n + 1) * w - gap / 2)}" class="${n < l ? 'lit' : ''}"/>`; return `<svg viewBox="0 0 100 100" aria-hidden="true">${h}</svg>`; };
      const medal = (k, l) => `<i>${ring(l, PERKS[k].max)}<span><img alt="" src="${face(k)}"></span></i>`;
      const node = (k, i) => { const q = PERKS[k], l = level(k), shut = Perks.waits(A, k).length; return `<button data-a="perk" data-v="${k}" class="node n${i}${k === id ? ' sel' : ''}${shut ? ' shut' : ''}${l ? ' own' : ''}${l >= q.max ? ' full' : ''}${Perks.can(A, k) ? ' can' : ''}${q.max === 1 ? ' top' : ''}" aria-label="${q.name}, level ${l} of ${q.max}">${medal(k, l)}<b>${q.name}</b></button>`; };
      const sum = b => Object.keys(PERKS).reduce((n, k) => n + (PERKS[k].branch === b ? level(k) : 0), 0);
      $('#commanders').innerHTML = `<header class="hallhead"><button class="hbtn back" data-a="menu" aria-label="Back"></button><h2>Perks</h2><span class="gempurse">${UIG.gem}<b>${A.gems}</b></span></header>
        <nav class="branches">${Object.entries(BRANCHES).map(([k, b]) => `<button data-a="branch" data-v="${k}" class="${k === this.branch ? 'on' : ''}" style="--c:${b.color}"><img alt="" src="${paint[b.art] || ''}"><span>${b.name}</span><small>${sum(k)}</small></button>`).join('')}</nav>
        <div class="hall perks" style="--c:${B.color}"><div class="tree"><img class="crest" alt="" src="${paint[B.art] || ''}"><svg class="vines" aria-hidden="true"></svg>${ids.map(node).join('')}</div>
        <div class="about"><div class="lead ${lv ? 'own' : ''}${full ? ' full' : ''}${wait.length ? ' shut' : ''}">${medal(id, lv)}<div><h3>${p.name}</h3><em>${full ? 'Fully learned' : `Level ${lv} of ${p.max}`}</em></div></div>
          <div class="worth">${lv ? `<p class="now"><small>Now</small>${p.text(Math.round(lv * p.v * 1e4) / 1e4)}</p>` : ''}${full ? '' : `<p class="next"><small>${lv ? 'Next level' : 'First level'}</small>${p.text(Math.round((lv + 1) * p.v * 1e4) / 1e4)}</p>`}</div>
          ${wait.length ? `<p class="bars">Needs ${wait.map(k => PERKS[k].name).join(' and ')}${p.max === 1 ? ', fully learned' : ''} first</p>` : ''}
          <div class="deal">${Perks.spent(A) ? '<button class="btn small" data-a="perks-reset">Reset</button>' : ''}<button class="btn primary choose" data-a="learn" data-v="${id}" ${Perks.can(A, id) ? '' : 'disabled'}>${full ? 'Learned' : wait.length ? 'Locked' : short > 0 ? `${UIG.gem}${price} · ${short} short` : `Learn ${UIG.gem}${price}`}</button></div>
          ${lv ? '' : '<p class="hint">Beat bosses and win battles to earn gems. Perks count from your next battle.</p>'}</div></div>`;
      this.show('commanders'); this.paintTree();
    },
    /* the branches between the perks, drawn to wherever the page has put them */
    paintTree() {
      const box = $('#commanders .tree'); if (!box) return; const o = box.getBoundingClientRect(), wide = box.querySelector('.n5').getBoundingClientRect().left > box.querySelector('.n0').getBoundingClientRect().right; let h = '';
      /* from the edge of one medal to the edge of the next: never through a name */
      const mid = (k, out) => { const e = box.querySelector(`[data-v="${k}"]`), r = e.querySelector('i').getBoundingClientRect(), b = e.querySelector('b').getBoundingClientRect(), g = r.width * .1; return wide ? [(out ? r.right + g : r.left - g) - o.left, r.top + r.height / 2 - o.top] : [r.left + r.width / 2 - o.left, (out ? b.bottom + 2 : r.top - g) - o.top]; };
      for (const k in PERKS) if (PERKS[k].branch === this.branch) for (const n of PERKS[k].need) { const [x, y] = mid(n, true), [X, Y] = mid(k), open = !Perks.waits(this.perks, k).includes(n), d = wide ? `M${x} ${y}C${(x + X) / 2} ${y} ${(x + X) / 2} ${Y} ${X} ${Y}` : `M${x} ${y}C${x} ${(y + Y) / 2} ${X} ${(y + Y) / 2} ${X} ${Y}`; h += `<path d="${d}" class="bark"/><path d="${d}" class="${open ? 'sap' : 'dry'}"/>${open ? `<path d="${d}" class="glint"/>` : ''}`; }
      const v = box.querySelector('.vines'); v.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`); v.innerHTML = h;
    },
    /* one commander at a time on the big panel, all of them as medallions below */
    showCommanders(pick) {
      this.closeModal(); const all = Object.keys(COMMANDERS), id = this.pick = pick || this.pick || 'marshal', c = COMMANDERS[id], paint = globalThis.OMW_PAINT || {}, col = c ? c.color : '#d9b06a', short = n => n.replace('The ', '');
      const [gift, ...rest] = c ? c.passive.split(': ') : [], T = c && TOWERS[c.starter];
      const about = c ? `<h3>${c.name}</h3><em>${c.title}</em><p class="say">${c.style}</p>
          <ul><li class="gift"><i>${emblem(id)}</i><div><b>${gift}</b><span>${rest.join(': ').replace(/^./, q => q.toUpperCase())}</span></div></li>
          ${OMW.HEROES[id].powers.map(p => `<li><i><img alt="" src="${paint[p.art] || ''}"></i><div><b>${p.name}</b><span>${p.desc}</span></div></li>`).join('')}</ul>`
        : `<h3>Random</h3><em>Let fate choose</em><p class="say">A stranger takes command.</p><ul><li><i>${Art.ui('dice')}</i><div><b>One of seven</b><span>You learn who leads you when the gates open. The battlefield is still yours to choose.</span></div></li></ul>`;
      $('#commanders').innerHTML = `<header class="hallhead"><button class="hbtn back" data-a="menu" aria-label="Back"></button><h2>Choose your Commander</h2></header>
        <div class="hall" style="--c:${col}"><div class="stage"><canvas></canvas>${T ? `<span>Starts with <b>${T.name}</b></span>` : ''}</div><div class="about">${about}<button class="btn primary choose${c && c.name.length > 14 ? ' long' : ''}" data-a="start" data-v="${id}">${c ? 'Lead as ' + short(c.name) : 'Roll the dice'}</button></div></div>
        <nav class="crests">${all.map(k => `<button data-a="crest" data-v="${k}" class="${k === id ? 'on' : ''}" style="--c:${COMMANDERS[k].color}">${emblem(k, true)}<small>${COMMANDERS[k].name.split(" ").pop()}</small></button>`).join('')}<button data-a="crest" data-v="random" class="${c ? '' : 'on'}" style="--c:#d9b06a"><div class="emblem">${Art.ui('dice')}</div><small>Random</small></button></nav>`;
      this.show('commanders'); this.paintHall();
    },
    paintHall() {
      const cv = $('#commanders .stage canvas'); if (!cv) return; const r = cv.parentNode.getBoundingClientRect(), z = Math.min(3, devicePixelRatio || 1), c = COMMANDERS[this.pick]; if (r.width < 4) return;
      cv.width = Math.round(r.width * z); cv.height = Math.round(r.height * z); Art.hall(cv, this.pick, c ? c.color : '#d9b06a', c && c.starter, c ? EMBLEM[this.pick] : '');
    },
    startRun(commander, map, daily, mode) {
      store.del(KEY.run);
      this.run = daily ? Run.daily(daily) : Run.create(commander, undefined, map);
      this.run.level = this.level(); Perks.equip(this.run, daily ? 'normal' : mode, this.perks.lv); mode = this.run.mode;
      commander = this.run.commander;
      this.stats.runs++;
      this.stats.byCommander[commander] = (this.stats.byCommander[commander] || 0) + 1;
      store.set(KEY.stats, JSON.stringify(this.stats));
      this.enterGame();
      this.save(); this.markDay(true);
      this.banner((daily ? 'Daily · ' : '') + OMW.mapDef(this.run.map).name + (mode === 'normal' ? '' : ' · ' + MODES[mode].name) + ' · ' + OMW.level(this.run).name);
    },
    enterGame() {
      this.closeModal();
      OMW.useMap(this.run.map);
      this.sim = new Sim(this.run, { visual: true });
      this.sel = this.placing = this.ghost = this.moving = this.cmd = null; this.heroSig = ''; this.paused = false; this.heroPanel = this.dockOpen = false; this.lastHud = '';
      this.show('game');
      this.r.clearFx();
      this.fingers.clear(); document.body.classList.toggle('bigmap', OMW.MAP.big);
      this.r.cam = null; this.r.resize();
      if (OMW.MAP.big) { /* begin at your first tower; a new run opens with a flight from the castle to it */
        const t = this.run.towers[0] || this.sim.hero || { x: 8, y: 6 }, z = this.r.zoomRange();
        if (this.run.wave === 1 && this.run.towers.length < 2 && this.run.phase === 'build') { this.r.look(OMW.MAP.cols - 3, OMW.MAP.way[1][1], z.mid, true); this.r.look(t.x, t.y, z.mid); this.r.glide.slow = 1.7; } else this.r.look(t.x, t.y, z.mid, true);
      }
      this.renderDock();
      if (this.run.phase === 'won') this.openEnd(true);
    },

    /* ---------- HUD & dock ---------- */
    hud() {
      const run = this.run, sim = this.sim;
      const left = sim.active ? sim.enemies.length + sim.queue.length - sim.qi : 0;
      const sig = [Math.ceil(run.hp), run.maxHp, Math.floor(run.gold), run.wave, sim.active, this.paused, this.speed, left, this.dockOpen].join();
      if (sig !== this.lastHud) {
        this.lastHud = sig;
        $('#htitle').innerHTML = `<span>${OMW.mapDef(run.map).name}</span>${run.mode && run.mode !== 'normal' ? `<i style="--c:${MODES[run.mode].color}">${MODES[run.mode].name}</i>` : ''}`;
        $('#hp').innerHTML = `${UIG.heart}<b>${Math.max(0, Math.ceil(run.hp))}</b><i>/${run.maxHp}</i>`;
        $('#gold').innerHTML = `${UIG.coin}<b>${run.gold < 1e4 ? Math.floor(run.gold) : fmt(run.gold)}</b>`;
        $('#wave').innerHTML = `${UIG.wave}<b>${run.wave}</b><i>${run.endless ? ' ∞' : '/' + OMW.WIN_WAVE}</i>${sim.active ? `<i class="left">${left} left</i>` : ''}`;
        $('#speed').textContent = this.speed + 'x'; $('#speed').classList.toggle('quick', this.speed > 1);
        $('#pause').innerHTML = this.paused ? UIG.play : UIG.pause; $('#pause').classList.toggle('go', this.paused);
        $('#pause').disabled = !sim.active;
        $('#pause').classList.toggle('lit', this.paused);
        this.footer();
        /* refresh affordability without rebuilding the panel */
        for (const b of document.querySelectorAll('#dock [data-cost]')) b.classList.toggle('poor', +b.dataset.cost > run.gold);
      }
      Art.hud(); this.newcomers();
      this.heroBar();
      const now = performance.now();
      for (const text of this.r.notes.splice(0)) this.note(text, now);
      if (now - (this.feedAt || 0) > 250) {
        this.feedAt = now;
        this.renderFeed(now);
        if (this.sel && sim.active && !this.modalName) this.liveInspect();
      }
    },
    /* the right end of the footer: the tower shop, the relics, and the next wave */
    footer() {
      const run = this.run, on = this.sim.active, n = Object.keys(run.muts).length, build = $('#buildToggle'), call = $('#call');
      build.classList.toggle('lit', this.dockOpen || !!this.placing);
      build.classList.toggle('able', !on && !this.dockOpen && !this.placing && OMW.BASE_TOWERS.some(t => Run.price(run, t) <= run.gold));
      const open = !on && run.phase === 'build' && run.shop, can = open ? run.shop.filter((r, i) => Run.canBuy(run, i)).length : 0, stall = $('#shop');
      stall.lastChild.textContent = open ? can || '' : n || ''; stall.classList.toggle('new', !!can && this.shopSeen !== run.seed + '/' + run.wave); stall.classList.toggle('shut', !open); stall.setAttribute('aria-label', open ? 'The merchant' : 'Your cards');
      call.hidden = on;
      const key = [run.seed, run.wave].join(); if (!on && call.dataset.key !== key) { call.dataset.key = key; call.innerHTML = `<i class="horn"></i><span>Call Wave ${run.wave}</span><em>${OMW.wavePlan(run.seed, run.wave, 'normal').slice(0, 3).map(g => enemyImg(g.type)).join('')}</em>`; }
    },
    /* ---------- the commander ---------- portrait to march them or, between waves, to train them; two powers during a wave */
    heroBar() {
      const sim = this.sim, h = sim.hero, bar = $('#herobar'), id = this.run.commander, ps = OMW.HEROES[id].powers, art = n => (globalThis.OMW_PAINT || {})[n] || '';
      if (this.heroFor !== id || !bar.firstChild) {
        this.heroFor = id; bar.style.setProperty('--c', COMMANDERS[id].color);
        bar.innerHTML = `<button class="hero" data-a="hero" aria-label="Your commander"><img alt="" src="${Art.portrait(id)}"><u></u><b></b><em></em></button>` + ps.map((p, i) => `<button class="power" data-a="power" data-v="${i}" aria-label="${p.name}"><img alt="" src="${art(p.art)}"><i></i><b></b></button>`).join('');
      }
      const pts = sim.active ? 0 : OMW.Hero.points(this.run);
      const sig = [pts, sim.active, this.heroPanel, h.dead ? Math.ceil(h.respawn) : 'up' + Math.round(h.hp * 20), ...h.ready.map(v => Math.ceil(v * 4)), this.cmd ? this.cmd.kind + this.cmd.i : ''].join();
      if (sig === this.heroSig) return; this.heroSig = sig;
      const [face, ...pw] = bar.children;
      face.classList.toggle('down', h.dead); face.classList.toggle('lit', !!this.cmd && this.cmd.kind === 'move'); face.children[1].style.width = Math.max(0, h.hp) * 100 + '%'; face.children[2].textContent = h.dead ? Math.ceil(h.respawn) : ''; face.children[3].textContent = pts || ''; if (this.heroPanel) face.classList.add('lit');
      pw.forEach((b, i) => { const wait = h.ready[i]; b.classList.toggle('wait', wait > 0 || h.dead); b.classList.toggle('lit', !!this.cmd && this.cmd.kind === 'power' && this.cmd.i === i); b.children[1].style.height = wait / OMW.Hero.cooldown(this.run, i) * 100 + '%'; b.children[2].textContent = wait > 0 ? Math.ceil(wait) : ''; });
    },
    aimAt(e) {
      const box = $('#board').getBoundingClientRect(), px = e.clientX - box.left, py = e.clientY - box.top;
      if (!this.r.tileAt(px, py)) { this.cmd.at = null; return null; }
      const id = this.run.commander; return (this.cmd.at = { ...this.r.worldAt(px, py), r: this.cmd.item ? OMW.ITEMS[this.cmd.item].r : OMW.HEROES[id].powers[this.cmd.i].r, c: COMMANDERS[id].color });
    },
    /* between waves: who the commander is, and where the skill points go */
    heroHtml() {
      const run = this.run, H = OMW.Hero, C = COMMANDERS[run.commander], lv = H.level(run.heroXp), pts = H.points(run), top = lv > 4 * H.MAXR;
      const rows = H.skills(run).map((s, i) => { const inner = `<img alt="" src="${(globalThis.OMW_PAINT || {})[s.art] || ''}"><i>${s.name}</i><span><small>${s.max ? s.desc : s.next}</small></span><b class="pips">${[0, 1, 2].map(n => `<u class="${n < s.rank ? 'on' : ''}"></u>`).join('')}</b>`; return s.max || !pts ? `<div class="up done">${inner}</div>` : `<button class="up" data-a="train" data-v="${i}" aria-label="Improve ${s.name}">${inner}</button>`; }).join('');
      return `<div class="phead" style="--c:${C.color}"><img class="ticon" alt="" src="${Art.portrait(run.commander)}"><div><h3>${C.name.replace('The ', '')}</h3><small class="points ${pts ? 'have' : ''}">Level ${lv} · ${pts ? `${pts} point${pts > 1 ? 's' : ''}` : top ? 'fully trained' : 'no points'}</small><div class="xp"><u style="width:${top ? 100 : Math.round(run.heroXp % 1 * 100)}%"></u></div></div><button class="x" data-a="cancel" aria-label="Close">${UIG.close}</button></div>
        <div class="panel-body hero"><div class="ups">${rows}</div></div>
        <div class="dockfoot actions"><button class="btn small primary" data-a="march">Move</button><p class="hint">or tap them on the map</p></div>`;
    },
    heroOrder() {
      if (this.sim.hero.dead) return;
      if (this.cmd && this.cmd.kind === 'move') { this.cmd = null; return; }
      this.sel = this.placing = this.ghost = this.moving = null; this.cmd = { kind: 'move', i: 0 }; this.heroPanel = this.dockOpen = false; this.dockHtml = null; this.renderDock();
      this.banner('Tap anywhere to send your commander');
    },
    /* choose where a barracks posts its soldiers; the panel steps aside so the whole road can be tapped */
    troopOrder(t) {
      this.sel = this.placing = this.ghost = this.moving = null; this.heroPanel = this.dockOpen = this.confirmSell = false; this.cmd = { kind: 'rally', t, i: t.id }; this.dockHtml = null; this.renderDock();
      if (this.sim.active) this.note('Tap the glowing road to plant their flag'); else this.banner('Tap the glowing road to plant their flag');
    },
    usePower(i) {
      const p = OMW.HEROES[this.run.commander].powers[i], h = this.sim.hero;
      if (!this.sim.active || h.dead || h.ready[i] > 0) return;
      if (this.cmd && this.cmd.kind === 'power' && this.cmd.i === i) { this.cmd = null; return; }
      this.cmd = null;
      if (!p.aim) { this.paused = false; OMW.Hero.power(this.sim, i); return; }
      if (this.sel || this.placing) this.select(null);
      this.cmd = { kind: 'power', i }; this.note(p.name + ': tap or drag to aim');
    },
    /* single-use items: a column of coins beside the map while a wave runs */
    itemBar() {
      const box = $('#items'), s = OMW.Items.stock(this.run), l = Object.entries(OMW.ITEMS).filter(([k, d]) => (s[k] > 0 || OMW.Items.most(k, this.run) > 0) && (this.sim.active || d.calm && this.run.phase === 'build')), sig = l.map(([k]) => k + s[k] + OMW.Items.can(this.sim, k)).join() + (this.cmd && this.cmd.item || ''); if (sig === this.itemSig) return; this.itemSig = sig;
      box.innerHTML = l.map(([k, d]) => `<button data-a="item" data-v="${k}" class="${OMW.Items.can(this.sim, k) ? '' : 'out'} ${this.cmd && this.cmd.item === k ? 'lit' : ''}" aria-label="${d.name}"><img alt="" src="${(globalThis.OMW_PAINT || {})[d.art] || ''}"><b>${s[k]}</b></button>`).join('');
    },
    useItem(id) {
      const d = OMW.ITEMS[id]; if (!OMW.Items.can(this.sim, id)) { this.note(!(OMW.Items.stock(this.run)[id] > 0) ? d.name + (d.price ? ': used up. The merchant sells more' : ': used up') : 'The citadel is unharmed'); return; }
      if (this.cmd && this.cmd.item === id) { this.cmd = null; return; }
      this.cmd = null; if (this.sel || this.placing) this.select(null);
      if (!d.aim) { OMW.Items.use(this.sim, id); this.itemBar(); Audio.play('reward'); if (d.gold) { const p = document.createElement('i'); p.className = 'gain'; p.textContent = '+' + d.gold; p.onanimationend = () => p.remove(); $('#game').append(p); if (!this.sim.active) this.changed(); } return; }
      this.cmd = { kind: 'power', i: -1, item: id }; this.note(d.name + ': tap or drag to aim');
    },
    /* battle notifications live in their own column beside the board */
    note(text, now = performance.now()) {
      const row = this.feed.get(text);
      if (row) row.at = now; else this.feed.set(text, { at: now });
      if (this.feed.size > 6) this.feed.delete([...this.feed].sort((a, b) => a[1].at - b[1].at)[0][0]);
      this.feedAt = 0;
    },
    renderFeed(now) {
      const sim = this.sim;
      let html = '';
      if (sim.active) {
        for (const [text, row] of this.feed) {
          if (this.paused) row.at = now; else if (now - row.at > 4000) { this.feed.delete(text); continue; }
          const n = sim.stats.syn[text];
          html += `<div class="note ${n ? '' : 'alert'}" style="--c:${n ? noteColor(text) : '#ff5a6a'}">${esc(text)}${n ? `<small>×${fmt(n)} this wave</small>` : ''}</div>`;
        }
        if (this.paused) html += '<div class="note" style="--c:#ffd24a">Paused</div>';
        if (sim.stats.maxChain > 3) html += `<div class="chain">Chain<b>${sim.stats.maxChain}</b></div>`;
      }
      if (html !== this.feedHtml) $('#feed').innerHTML = this.feedHtml = html;
    },
    banner(text) {
      if (this.sim && this.sim.active) { this.note(text); return; }
      const b = $('#banner');
      b.textContent = text; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
    },
    clearBanner() { $('#banner').classList.remove('go'); },
    /* every panel floats over the map; nothing is open until it is asked for */
    dockVisible() { return this.dockOpen || !!this.sel || !!this.placing || (this.heroPanel && !this.sim.active); },
    renderDock() {
      const d = $('#dock'), game = $('#game');
      const vis = this.dockVisible();
      game.classList.toggle('collapsed', !vis);
      d.className = this.sel ? 'tower' + (this.more ? ' more' : '') : this.placing ? 'placing' : this.heroPanel && !this.sim.active ? 'chief' : 'shopping';
      game.classList.toggle('fighting', this.sim.active); this.itemBar();
      game.classList.toggle('inspecting', !!this.sel);
      this.lastHud = '';
      if (!vis) { d.innerHTML = ''; this.dockHtml = null; return; }
      const keep = d.querySelector('.panel-body'); const scroll = keep ? keep.scrollTop : 0;
      let html;
      if (this.sel) html = this.inspectHtml(this.sel);
      else if (this.placing) html = this.placingHtml();
      else if (this.heroPanel && !this.sim.active) html = this.heroHtml();
      else html = this.shopHtml();
      if (html !== this.dockHtml || !d.firstChild) {
        d.innerHTML = this.dockHtml = html;
        const body = d.querySelector('.panel-body'); if (body) body.scrollTop = scroll;
      }
    },
    shopHtml() {
      const run = this.run;
      return `<div class="shopgrid">${OMW.BASE_TOWERS.map(t => {
        const cost = Run.price(run, t);
        return `<button class="shop ${cost > run.gold ? 'poor' : ''}" data-a="pick" data-v="${t}" data-cost="${cost}" style="--c:${TOWERS[t].color}">${towerImg(t)}<span>${TOWERS[t].name}</span><b>${cost ? cost : 'Free'}</b></button>`;
      }).join('')}</div>`;
    },
    /* a slim strip in place of the footer, so the whole map stays free to tap */
    placingHtml() {
      const type = this.placing, d = TOWERS[type], run = this.run, g = this.ghost, cost = Run.price(run, type), links = g && g.ok ? once(g.links) : [], notes = Run.comboNotes(run, type), n = g && g.ok ? new Set(g.links.map(l => l.tower).filter(Boolean)).size : 0, count = n ? `<b class="count">${n} link${n > 1 ? 's' : ''}</b> ` : '';
      const high = g && g.ok && OMW.MAP.high(g.x, g.y) ? '<span class="pro">High ground: +18% range</span> ' : '', fog = g && g.ok && OMW.MAP.mist(g.x, g.y, d.range || 1) > 2.5 ? '<span class="con">Rift haze: enemies here take half damage</span> ' : '';
      const text = g && !g.ok ? `<span class="con">${esc(g.why)}</span> Drag it to free ground on the grid.` : count + high + fog + (links.length ? links.slice(0, 3).map(l => `<span class="${l.kind}">${esc(l.text)}</span>`).join(' ') : g ? `<span class="pro">Strong: ${d.good}</span> <span class="con">Weak: ${d.bad}</span>` : 'There is no free ground left on the grid.');
      return `<div class="phead" style="--c:${d.color}">${towerImg(type)}<div><h3>${d.name}</h3><small>${d.tags.join(' · ')}</small></div></div>
        <p class="tell">${text}<i>${notes.length ? esc(notes[0]) : d.desc}</i></p>
        ${g ? `<button class="btn primary ${cost > run.gold ? 'poor' : ''}" data-a="place" data-cost="${cost}" ${g.ok ? '' : 'disabled'}>Place · ${cost || 'Free'}</button>` : ''}<button class="x" data-a="cancel" aria-label="Close">${UIG.close}</button>`;
    },
    inspectHtml(t) {
      const run = this.run, sim = this.sim, d = TOWERS[t.type], s = sim.stats4(t);
      const stat = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
      const stats = d.kind === 'pulse' ? stat('Haste', '+' + Math.round(s.ex.haste * 100) + '%') + stat('Rewind', s.ex.rewind.toFixed(2) + 's') + stat('Pulse', s.cooldown.toFixed(2) + 's')
        : d.kind === 'reactor' ? stat('Energy', s.ex.capacity) + stat('Boost', '+' + Math.round(s.ex.boostRate * 100) + '%') + stat('Arc', fmt(s.damage))
          : stat('Damage', fmt(s.damage)) + stat('Every', s.cooldown.toFixed(2) + 's') + stat(OMW.MAP.high(t.x, t.y) ? 'Range, high' : 'Range', s.range.toFixed(1)) + stat('Crit', Math.round(s.crit * 100) + '%') +
          (s.ex.burnDps ? stat('Burn', s.ex.burn + '×' + fmt(s.ex.burnDps) + '/s') : '') + (s.ex.poisonDps ? stat('Poison', s.ex.poison + '×' + fmt(s.ex.poisonDps) + '/s') : '') +
          (s.ex.chains ? stat('Chains', s.ex.chains) : '') + (s.ex.radius ? stat('Blast', s.ex.radius.toFixed(1)) : '');
      const up = p => {
        const u = Run.upgradeInfo(run, t, p);
        if (!u) return '';
        const pname = p === 'emp' ? 'Mastery' : d.paths[p].name;
        const tier = p === 'emp' ? '' : ' ' + '◆'.repeat(p ? t.b : t.a) + '◇'.repeat(3 - (p ? t.b : t.a));
        if (u.max) return `<div class="up done"><i>${pname}${tier}</i><span>Mastered</span></div>`;
        if (u.locked) return `<div class="up done"><i>${pname}${tier}</i><span>Locked by other path</span></div>`;
        return `<button class="up ${u.cost > run.gold ? 'poor' : ''}" data-a="up" data-v="${p}" data-cost="${u.cost}"><img alt="" src="${stageImg(t, p)}"><i>${pname}${tier}</i><span>${u.name}<small>${u.desc}</small></span><b>${u.cost}</b></button>`;
      };
      const fusions = Run.fusionOptions(run, t).map(f => {
        const res = TOWERS[f.recipe.result];
        const check = (ok, text) => `<li class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'} ${text}</li>`;
        return `<div class="fusion ${f.ready ? 'ready' : ''}" style="--c:${res.color}"><div class="fhead">${towerImg(f.recipe.result)}<div><b>${res.name}</b><small>${TOWERS[f.recipe.a].name} + ${TOWERS[f.recipe.b].name}</small></div></div><p>${res.desc}</p>
          <ul>${check(f.adjacent, TOWERS[f.need].name + ' in range')}${check(f.selfOk, 'This tower ' + (t => t < 4 ? 'has ' + t + ' upgrades' : 'is fully upgraded')(OMW.level(this.run).tiers))}${check(f.partnerOk, 'Its partner ' + (t => t < 4 ? 'has ' + t + ' upgrades' : 'is fully upgraded')(OMW.level(this.run).tiers))}${check(f.gold, OMW.FUSION_COST + ' gold')}</ul></div>`;
      }).join('');
      const links = Run.previewLinks(run, t.type, t.x, t.y, t.id), pairs = Run.fusionOptions(run, t).filter(f => f.selfOk && f.partnerOk);
      const modes = { first: 'First', strong: 'Strongest', last: 'Last', close: 'Closest', healthy: 'Healthy', unmarked: 'Unmarked', uninfected: 'Healthy' };
      return `<div class="phead" style="--c:${d.color}"><img class="ticon" alt="" src="${stageImg(t)}"><div><h3>${d.name}</h3><small>${fmt(t.dealt)} dmg · ${t.kills} kills${sim.stats4(t).range ? ' · range ' + sim.stats4(t).range.toFixed(1) : ''}${t.perm ? ' · grown +' + Math.round(t.perm * 100) + '%' : ''}</small></div><button class="info ${this.more ? 'lit' : ''}" data-a="more" aria-label="Details">i</button><button class="x" data-a="cancel" aria-label="Close">${UIG.close}</button></div>
        <div class="panel-body"><div class="ups">${up(0)}${up(1)}${up('emp')}</div>
        ${pairs.map(f => `<button class="btn primary fuse-now${f.gold ? '' : ' poor'}" data-a="fuse" data-v="${f.recipe.result}" data-cost="${OMW.FUSION_COST}">Fuse into ${TOWERS[f.recipe.result].name} · ${OMW.FUSION_COST}</button>`).join('')}
        ${this.more ? `<div class="stats">${stats}</div>${fusions}` : ''}
        ${this.more && once(links).length ? `<h4>Links</h4><ul>${once(links).map(l => `<li class="${l.kind}">${esc(l.text)}</li>`).join('')}</ul>` : ''}
        ${this.more ? `<p class="dim">${d.desc}</p>` : ''}</div>
        <div class="dockfoot actions">
          <button class="btn small danger" data-a="sell">${this.confirmSell ? 'Confirm?' : 'Sell ' + Run.sellValue(run, t)}</button>
          ${d.kind === 'guard' ? '<button class="btn small primary" data-a="troops">Move troops</button>' : d.dmg && d.kind !== 'reactor' ? `<button class="btn small" data-a="target">Aim: ${modes[t.target] || t.target}</button>` : ''}
          <button class="btn small ${this.moving ? 'lit' : ''}" data-a="move" ${sim.active ? 'disabled' : ''}>${this.moving ? 'Drag or tap' : 'Move'}</button>
</div>`;
    },

    /* during combat only patch the changing numbers, so buttons are never replaced under a finger */
    liveInspect() {
      const t = document.createElement('div');
      t.innerHTML = this.inspectHtml(this.sel);
      for (const q of ['.phead small', '.stats']) { const a = $('#dock ' + q), b = t.querySelector(q); if (a && b && a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML; }
    },
    select(t) { this.sel = t; this.cmd = null; this.heroPanel = this.dockOpen = false; this.placing = this.ghost = this.moving = null; this.confirmSell = false; this.dockHtml = null; this.renderDock(); if (Art.dressing) Art.dressing(t); },
    changed() { this.sim.refresh(); this.dockHtml = null; this.renderDock(); this.save(); },

    /* ---------- board input ---------- */
    onBoard(e) {
      if (this.screen !== 'game' || this.modalName) return;
      const box = $('#board').getBoundingClientRect();
      const tile = this.r.tileAt(e.clientX - box.left, e.clientY - box.top);
      const run = this.run, px = e.clientX - box.left, py = e.clientY - box.top, under = this.r.towerAtPx(run, px, py);
      if (this.cmd) {
        if (this.cmd.kind === 'power') { this.cmd.held = true; this.aimAt(e); try { $('#board').setPointerCapture(e.pointerId); } catch (_) { /* not a live pointer */ } return; }
        const at = this.r.worldAt(px, py), squad = this.cmd.kind === 'rally' && this.cmd.t;
        this.cmd = null;
        if (squad) { if (tile && this.sim.postSquad(squad, at.x, at.y)) { /* a tap anywhere else ends the order and moves nobody (the player's wish) */ Audio.play('tap'); if (!this.sim.active) this.save(); } this.clearBanner(); this.dockHtml = null; this.renderDock(); return; }
        if (tile) { OMW.Hero.order(this.sim, at.x, at.y); Audio.play('tap'); this.clearBanner(); if (!this.sim.active) this.save(); }
        this.dockHtml = null; this.renderDock();
        return;
      }
      if (!this.moving && !this.placing) {
        const far = (this.r.alerts || []).find(a => Math.hypot(a.x - px, a.y - py) < 26); if (far) { Audio.play('tap'); this.r.look(far.e.x, far.e.y); return; }
      }
      /* soldiers often stand before a tower or beside the commander: whoever is nearest to the finger is meant */
      const men = !this.moving && !this.placing && this.r.troopAt(px, py);
      if (men && (!under || this.r.troopNear < Math.max(15, this.r.scale * .32)) && !(this.r.onHero(px, py) && this.r.heroNear(px, py) < this.r.troopNear)) { Audio.play('tap'); this.troopOrder(men); return; }
      if (!this.moving && !this.placing && this.r.onHero(px, py) && !under) { Audio.play('tap'); this.heroOrder(); return; }
      if (!tile) { this.select(null); return; }
      const t = under;
      if (this.moving) {
        if (t && t !== this.moving) { this.select(t); return; }
        this.aimGhost(px, py); this.settleMove(); return;
      }
      if (t && !(this.placing && this.ghost)) { Audio.play('tap'); this.select(t); return; }
      if (this.placing) {
        this.aimGhost(px, py); Audio.play('tap'); return;
      }
      if (!this.sel && this.r.afar && this.r.afar()) { const w = this.r.worldAt(px, py); this.r.look(w.x, w.y, this.r.zoomRange().mid); } /* from far away a tap flies down to that spot */
      this.select(null);
    },
    /* ---------- the tower in hand ---------- */
    grabs(px, py) { const g = this.ghost, r = this.r; if (!g || !(this.placing || this.moving) || this.cmd) return false; const dx = px - r.pan.x - r.sx(g.x, g.y), dy = py - r.pan.y - r.sy(g.x, g.y), q = Math.max(26, r.scale * .7); return Math.abs(dx) < q && dy < q && dy > -Math.max(q, r.scale * 1.05); },
    setGhost(x, y) {
      const run = this.run, M = OMW.MAP, m = this.moving, type = m ? m.type : this.placing, near = Run.crowd(run, x, y, m).sort((a, b) => OMW.apart(a, { x, y }) - OMW.apart(b, { x, y }))[0], ok = M.isOpen(x, y) && !near;
      if (this.ghost && this.ghost.type === type && this.ghost.x === x && this.ghost.y === y) return;
      this.ghost = { type, x, y, ok, why: near ? 'Too close to ' + TOWERS[near.type].name + '.' : 'Not on the grid.', links: Run.previewLinks(run, type, x, y, m ? m.id : undefined) };
      if (!m) { this.dockHtml = null; this.renderDock(); }
    },
    /* follow a finger: a quarter tile at a time, slipping into a free spot just beside it */
    aimGhost(px, py) {
      const M = OMW.MAP, w = this.r.worldAt(px, py), c = (v, n) => Math.max(0, Math.min(n - 1, v)); let x = Math.round(c(w.x, M.cols) * 4) / 4, y = Math.round(c(w.y, M.rows) * 4) / 4;
      if (!Run.canPlace(this.run, x, y, this.moving)) { const n = Run.nearest(this.run, w.x, w.y, .45, this.moving); if (n) { x = n.x; y = n.y; } }
      this.setGhost(x, y);
    },
    settleMove() {
      const m = this.moving, g = this.ghost; if (!m || !g) return;
      if (g.x === m.x && g.y === m.y) { this.moving = this.ghost = null; this.changed(); return; }
      if (!g.ok) { this.banner(g.why); return; }
      if (Run.move(this.run, m, g.x, g.y)) { Audio.play('buy'); this.moving = this.ghost = null; this.changed(); this.select(m); this.clearBanner(); }
    },
    /* the map slides on when the tower is dragged to its edge */
    edgeScroll(dt) {
      const w = this.haul, r = this.r; if (!OMW.MAP.big) return; const push = (v, a, b) => (v < a ? (a - v) / 40 : v > b ? (b - v) / 40 : 0), dx = push(w.p[0], 48, r.W - 48), dy = push(w.p[1], 84, r.H - 96);
      if (dx || dy) { const k = 420 * dt; r.dragCam(Math.max(-1, Math.min(1, dx)) * k, Math.max(-1, Math.min(1, dy)) * k); this.aimGhost(w.p[0] + w.dx, w.p[1] + w.dy); }
    },
    place() {
      const g = this.ghost;
      if (!g) return;
      if (!g.ok) { this.banner(g.why); return; }
      const t = Run.buy(this.run, this.placing, g.x, g.y);
      if (!t) { this.banner('Not enough gold'); return; }
      Audio.play('buy');
      this.r.burst(t.x, t.y, TOWERS[t.type].color, 20, 2, 0.08);
      this.placing = this.ghost = null;
      this.changed();
    },

    /* ---------- waves ---------- */
    startWave(diff) {
      const run = this.run;
      this.closeModal();
      this.save(); /* reload during combat returns here */
      run.diff = diff; run.phase = 'combat';
      this.sel = this.placing = this.ghost = this.moving = this.cmd = null; this.heroSig = ''; this.heroPanel = this.dockOpen = false; this.paused = false; this.acc = 0; this.mark = 0; this.slow = 0;
      $('#card').className = '';
      this.r.clearFx();
      this.feed.clear(); this.clearBanner();
      this.sim.startWave(diff);
      this.dockHtml = null; this.renderDock();
      const boss = OMW.wavePlan(run.seed, run.wave, diff, run.mode).filter(g => g.boss).map(g => ENEMIES[g.type].name);
      const sides = OMW.MAP.sides, rift = sides.length > 1 ? sides.find(s => s.from > 1 && s.from === run.wave) : OMW.MAP.side;
      if (rift && !rift.fork && run.wave === rift.from) { /* show the player where the new road begins, then give the camera back */
        const v = { ...this.r.cam }, s = this.r.scale; this.card('boss', rift.name + ' opens', rift.meet ? 'Enemies now come from one more side' : rift.exit ? 'Two roads, two castles: guard them both' : 'Enemies now come down two roads'); Audio.play('horn'); this.r.look(rift.at[0] + (rift.exit ? -2 : 4), rift.at[1] - 1); const g = this.r.glide;
        setTimeout(() => { if (this.run === run && this.r.cam && (this.r.glide === g || !this.r.glide) && g && Math.hypot(this.r.cam.x - g.x, this.r.cam.y - g.y) < 1) this.r.glide = { ...v, scale: s }; }, 2600);
        return;
      }
      this.banner(boss.length ? boss.join(' and ') + (boss[1] ? ' approach' : ' approaches') : 'Wave ' + run.wave + ' · ' + DIFFICULTIES[diff].name);
    },
    onWaveDone() {
      const run = this.run, sim = this.sim;
      this.r.consume(sim);
      Run.finishWave(run, sim);
      const st = this.stats, rep = run.report;
      rep.gems = Perks.earn(this.perks, run); if (rep.gems) this.keepPerks();
      st.kills += rep.kills; st.damage = OMW.safe(st.damage + rep.total); st.maxChain = Math.max(st.maxChain, rep.maxChain);
      st.bestWave = Math.max(st.bestWave, rep.lost ? rep.wave - 1 : rep.wave);
      const cleared = rep.lost ? rep.wave - 1 : rep.wave;
      st.byMap = st.byMap || {}; st.byMap[run.map] = Math.max(st.byMap[run.map] || 0, cleared);
      if (run.daily) { st.daily = st.daily || {}; st.daily[run.daily] = Math.max(st.daily[run.daily] || 0, cleared); }
      if (run.phase === 'won') st.wins++;
      store.set(KEY.stats, JSON.stringify(st));
      this.sel = this.placing = this.ghost = this.moving = this.cmd = null; this.paused = false; this.dockOpen = false;
      this.dockHtml = null; this.renderDock();
      const lost = run.phase === 'over';
      if (lost) store.del(KEY.run); else { this.save(); if (run.phase === 'build') this.markDay(); }
      let shown = false, sung = false; const show = () => { if (shown || this.run !== run || this.sim !== sim) return; shown = true; if (lost) this.openEnd(false); else { if (!sung) Audio.play('reward'); /* the forest still rings */ this.openReport(); } };
      /* let a falling boss finish its moment before the report slides in */
      if (lost) { show(); return; }
      const boss = this.slow > 0, calm = () => this.run === run && this.sim === sim && !shown; this.slow = 0;
      /* the field is won: a banner first, then the report. A tap skips ahead */
      this.modal('wait', ''); $('#overlay').className = 'on clear'; $('#overlay').innerHTML = ''; $('#overlay').onpointerdown = () => { if (this.modalName === 'wait') { $('#card').className = ''; show(); } };
      setTimeout(() => { if (calm()) { sung = true; this.clearedBanner(rep); } }, boss ? 3300 : 350);
      setTimeout(show, boss ? 6000 : 3000);
    },

    /* ---------- modals ---------- */
    modal(name, html, cls) {
      this.modalName = name;
      const o = $('#overlay');
      o.className = 'on ' + (cls || '');
      o.innerHTML = `<div class="sheet">${html}</div>`;
    },
    closeModal() { this.modalName = null; const o = $('#overlay'); o.className = ''; o.innerHTML = ''; },
    openWarroom(diff) {
      const run = this.run;
      diff = diff || run.diff || 'normal';
      const plan = OMW.wavePlan(run.seed, run.wave, diff, run.mode), mode = MODES[run.mode] || MODES.normal;
      const foes = plan.map(g => { const e = ENEMIES[g.type]; return `<div class="foe ${g.boss ? 'boss' : ''}">${enemyImg(g.type)}<div><b>${e.name}${g.boss ? '' : ' ×' + g.count}</b><small>${e.note}</small></div></div>`; }).join('');
      const bonus = d => OMW.clearBonus(run.wave, d, run.commander);
      const diffs = Object.entries(DIFFICULTIES).map(([id, d]) => `<button class="diff ${id === diff ? 'sel' : ''}" data-a="diff" data-v="${id}" style="--c:${d.color}"><b>${d.name}</b><small>${OMW.diffText(id, run.wave, run.mode)}</small><i>Clear bonus ${bonus(d)} gold</i></button>`).join('');
      const side = OMW.MAP.side, lanes = OMW.lanes(plan, run.wave), lords = lanes.filter(g => g.boss), south = lanes.reduce((n, g) => n + (g.lane ? g.count : 0), 0), all = plan.reduce((n, g) => n + g.count, 0);
      const woken = Run.wealth(run) ? `<p class="roads">Your wealth has woken them: every enemy has <b>${OMW.WEALTH.hp} times the health</b> for the rest of this battle.</p>` : '';
      const learnt = woken + (OMW.mapDef(run.map).learns && run.learn ? `<p class="roads">The rift has learned: <b>${run.learn}</b> damage is ${Math.round(OMW.learnt(run) * 100)}% weaker this wave${run.learnN > 1 ? ', and more each time it leads again' : ''}. Mix your towers.</p>` : '') + (run.grants > 0 ? '<p class="roads">The crown sends builders: <b>your next tower is free</b>.</p>' : '');
      const gates = OMW.MAP.sides.length > 1 && [OMW.MAP.def.gate || 'The left gate', ...OMW.MAP.sides.map(s => s.name)].map(n => n.replace(/^The /, 'the ')), soon = gates && OMW.MAP.sides.find(s => s.from > run.wave && s.from - 2 <= run.wave);
      const roads = gates ? `<p class="roads">${gates.map((n, i) => [lanes.reduce((q, g) => q + (g.lane === i ? g.count : 0), 0), n]).filter(q => q[0]).map(([q, n]) => `<b>${q}</b> from ${n}`).join(' <i></i> ')}${lords.length ? '<br>' + lords.map(g => `<b>${ENEMIES[g.type].name}</b> from ${gates[g.lane]}`).join(', ') : ''}${soon ? `<br>${soon.name} opens at wave ${soon.from}: guard that side in time.` : ''}</p>` : !side || run.wave < side.from - 2 ? '' : run.wave < side.from ? `<p class="roads">The ${side.name.toLowerCase()} opens at wave ${side.from}. ${side.exit ? 'It leads to the second castle: guard it in time.' : 'Guard the lower road in time.'}</p>` : side.exit ? `<p class="roads"><b>${all - south}</b> ${side.fork ? 'go left round the lake' : 'through the left rift'} <i></i> <b>${south}</b> ${side.fork ? 'go right' : 'through the right rift'}${lords.length ? '<br>' + lords.map(g => `<b>${ENEMIES[g.type].name}</b> on the ${g.lane ? 'right' : 'left'}`).join(', ') : ''}</p>` : `<p class="roads"><b>${all - south}</b> by the north road <i></i> <b>${south}</b> by the south road</p>`;
      this.modal('war', `<header><h2>Wave ${run.wave} · ${mode === MODES.normal ? OMW.mapDef(run.map).name : mode.name + ' mode'}</h2><button class="x" data-a="close" aria-label="Close">${UIG.close}</button></header>
        <div class="scroll war"><div class="foes">${roads}${learnt}${foes}</div><div class="diffs">${diffs}</div></div>
        <footer><button class="btn primary wide" data-a="go" data-v="${diff}">Start Wave · ${DIFFICULTIES[diff].name}</button></footer>`);
    },
    reportHtml() {
      const run = this.run, p = run.report;
      const bars = (rows, max) => rows.map(([label, v, color]) => `<div class="bar"><span>${label}</span><i><u style="width:${Math.max(2, v / max * 100)}%;background:${color}"></u></i><b>${fmt(v)}</b></div>`).join('') || '<p class="dim">No damage dealt.</p>';
      const towers = p.towers.slice(0, 6).map(t => [TOWERS[t.type].name, t.dmg, TOWERS[t.type].color]);
      const types = Object.entries(p.types).sort((a, b) => b[1] - a[1]).map(([k, v]) => [dmgName[k] || k, v, dmgColor[k] || '#ccc']);
      if (p.hero && p.hero.dmg) { towers.push([COMMANDERS[run.commander].name, p.hero.dmg, COMMANDERS[run.commander].color]); towers.sort((a, b) => b[1] - a[1]); }
      const mvp = p.towers[0];
      const syn = Object.entries(p.syn).sort((a, b) => b[1] - a[1]).slice(0, 8);
      const tile = (k, v) => `<div><b>${v}</b><span>${k}</span></div>`;
      let advice = '';
      if (p.leaks) advice = p.types.lightning ? 'Enemies broke through. More coverage near the start of the road, or slows, would buy time.' : 'Enemies broke through. Watch the enemy notes: armour wants big hits or poison, shields want lightning, hordes want area damage.';
      else if (!p.synTotal) advice = 'No synergies fired yet. Put towers side by side and take mutations that react to each other.';
      return `<div class="tiles">${tile('Defeated', p.kills)}${tile('Leaked', p.leaks)}${tile('Gold earned', fmt(p.gold))}${tile('Critical hits', fmt(p.crits))}${tile('Synergy triggers', fmt(p.synTotal))}${tile('Longest chain', p.maxChain)}</div>
        ${mvp ? `<div class="mvp">${towerImg(mvp.type)}<div><span>Most valuable tower</span><b>${TOWERS[mvp.type].name}</b><small>${fmt(mvp.dmg)} damage · ${Math.round(mvp.dmg / (p.total || 1) * 100)}% of total</small></div></div>` : ''}
        <div class="cols"><div><h4>Damage by tower</h4>${bars(towers, towers.length ? towers[0][1] : 1)}</div><div><h4>Damage by source</h4>${bars(types, types.length ? types[0][1] : 1)}</div></div>
        ${syn.length ? `<h4>Synergies</h4><div class="chips">${syn.map(([k, v]) => `<span>${esc(k)} <b>×${fmt(v)}</b></span>`).join('')}</div>` : ''}
        ${advice ? `<p class="advice">${advice}</p>` : ''}`;
    },
    openReport() {
      const p = this.run.report;
      this.modal('report', `<header><h2>Wave ${p.wave} cleared</h2><span class="spoils">${p.gems && this.run.phase !== 'won' ? `<b>${UIG.gem}+${p.gems}</b>` : ''}<b>${UIG.coin}+${p.bonus}</b></span></header><div class="scroll">${this.reportHtml()}</div>
        <footer class="pair">${this.run.phase === 'won' ? '<button class="btn primary wide" data-a="end-win">Claim Victory</button>' : '<button class="btn primary" data-a="shop">Visit the shop</button><button class="btn" data-a="close">To the map</button>'}</footer>`);
    },
    /* ---------- the merchant's stall ---------- cards for gold, a new choice after every wave */
    wareText(r) {
      if (r.kind === 'mut') { const m = MUT[r.id]; return { rarity: m.rarity, title: m.name, desc: m.desc, art: Art.card(m.id, m.tags), sub: m.tower ? TOWERS[m.tower].name : 'Relic' }; }
      if (r.kind === 'heal') return { title: 'Mend the Gate', desc: `Restore ${r.amount} health.`, art: Art.card('heal', ['health']), sub: 'Supplies' };
      if (r.kind === 'token') return { title: 'Blueprint: ' + TOWERS[r.type].name, desc: `Your next ${TOWERS[r.type].name} is free.`, art: Art.card('blueprint', ['adjacency']) + towerImg(r.type), sub: 'Supplies' };
      return { title: 'Tempering', desc: 'Your most expensive tower permanently gains +35% damage.', art: Art.card('temper', ['single']), sub: 'Supplies' };
    },
    ware(r, i, still) {
      const run = this.run, w = this.wareText(r), rarity = w.rarity || 'common', R = RARITY[rarity], ok = Run.canBuy(run, i), full = !r.sold && r.kind === 'mut' && Run.full(run);
      return `<div class="ware ${rarity}${r.sold ? ' sold' : ok ? '' : ' poor'}${still ? ' still' : ''}" data-i="${i}" style="--c:${R.color};--n:${i}"><div class="flip"><div class="card ${rarity}"><div class="art">${w.art}</div><em>${R.name}<i> · ${w.sub}</i></em><h3>${w.title}</h3><p>${w.desc}</p></div><div class="cardback"></div></div>${r.sold ? '<strong>Yours</strong>' : ''}
        <button class="tag" data-a="buycard" data-v="${i}" ${r.sold ? 'disabled' : ''} aria-label="Buy ${w.title}">${r.sold ? 'Sold' : full ? `Full · ${r.price ? UIG.coin + r.price : 'Free'}` : r.price ? `${UIG.coin}<b>${r.price}</b>` : '<b>Free</b>'}</button></div>`;
    },
    /* the other half of the stall: battle items for a little gold */
    skillWare(id, d, i, still) {
      const run = this.run, have = OMW.Items.stock(run)[id], left = Run.itemLeft(run, id), full = Run.itemFull(run, id), no = full ? 'Full' : left ? '' : 'Sold out';
      return `<div class="ware skill${no ? ' gone' : Run.canBuyItem(run, id) ? '' : ' poor'}${still ? ' still' : ''}" data-id="${id}" style="--n:${i}"><div class="skillbox"><span class="coinart"><img alt="" src="${(globalThis.OMW_PAINT || {})[d.art] || ''}"></span><div><h3>${d.name}</h3><p>${d.desc}</p><small>You have ${have} of ${OMW.Items.most(id)}</small></div></div>
        <button class="tag" data-a="buyitem" data-v="${id}" ${no ? 'disabled' : ''} aria-label="Buy ${d.name}">${no || `${UIG.coin}<b>${Run.itemPrice(run, id)}</b>`}</button></div>`;
    },
    openShop(still, skills) {
      const run = this.run, shop = run.shop; if (!shop || run.phase !== 'build') { this.openBuild(); return; }
      this.shopSkills = !!skills;
      this.shopSeen = run.seed + '/' + run.wave; const cost = Run.rerollCost(run), own = Run.hand(run), old = $('#overlay .shelf'), at = still && old ? old.scrollTop : 0;
      this.modal('shop', `<header><button class="btn small mine" data-a="build-info" aria-label="Your cards"><i></i>${own.length}/${OMW.level(this.run).hand}</button><nav class="stalltabs"><button data-a="shop" class="${skills ? '' : 'on'}">Cards</button><button data-a="shopskills" class="${skills ? 'on' : ''}">Skills</button></nav><span class="purse">${UIG.coin}<b>${fmt(run.gold)}</b></span></header><div class="awning"></div>
        <div class="scroll shelf">${skills ? `<div class="wares skills">${Object.entries(OMW.ITEMS).filter(([, d]) => d.price).map(([id, d], i) => this.skillWare(id, d, i, still)).join('')}</div>` : `<div class="wares w${shop.length}">${shop.map((r, i) => this.ware(r, i, still)).join('')}</div>`}</div>${skills ? '' : this.handStrip()}
        <footer>${skills ? '' : `<button class="btn small" data-a="reroll" ${run.gold < cost ? 'disabled' : ''}>New cards · ${cost}</button>`}<button class="btn primary" data-a="close">To the map</button></footer>`, 'dim stall');
      if (at) $('#overlay .shelf').scrollTop = at; this.footer();
    },
    /* the places of the hand, small, under the counter */
    handStrip() {
      const run = this.run, own = Run.hand(run);
      return `<button class="handstrip" data-a="build-info" aria-label="Your cards, ${own.length} of ${OMW.level(this.run).hand}"><b>Your cards</b>${Array.from({ length: Math.max(OMW.level(this.run).hand, own.length) }, (_, i) => { const m = MUT[own[i]]; return m ? `<i style="--c:${RARITY[m.rarity].color}">${Art.relic(m.id) || Art.icon(m.tags[0])}</i>` : '<i class="free"></i>'; }).join('')}</button>`;
    },
    /* the cards in the hand. Between waves each can be sold for what it cost */
    openBuild() {
      const run = this.run, own = Run.hand(run), inShop = run.shop && run.phase === 'build' && this.modalWas === 'shop', trade = run.phase === 'build', old = $('#overlay .hand'), at = old ? old.scrollTop : 0;
      const row = id => { const m = MUT[id], R = RARITY[m.rarity], pay = Run.cardWorth(run, id);
        return `<div class="held ${m.rarity}" style="--c:${R.color}"><span class="gem7">${Art.relic(m.id) || Art.icon(m.tags[0])}</span><div><em>${R.name}${m.tower ? ' · ' + TOWERS[m.tower].name : ''}</em><b>${m.name}</b><small>${m.desc}</small></div>${trade ? `<button class="btn small" data-a="sellcard" data-v="${id}" aria-label="Sell ${m.name} for ${pay} gold">Sell<span>${UIG.coin}${pay}</span></button>` : ''}</div>`; };
      const c = COMMANDERS[run.commander], free = OMW.level(this.run).hand - own.length;
      this.modal('build', `<header><h2>Your Cards <span class="count">${own.length}/${OMW.level(this.run).hand}</span></h2>${trade ? `<span class="purse">${UIG.coin}<b>${fmt(run.gold)}</b></span>` : ''}<button class="x" data-a="${inShop ? 'shop' : 'close'}" aria-label="Close">${UIG.close}</button></header><div class="scroll hand">
        <div class="mrow" style="--c:${c.color}">${Art.icon(c.tags[0])}<div><b>${c.name}</b><small>${c.passive}</small></div></div>
        <div class="heldlist">${own.map(row).join('')}</div>${free > 0 ? `<p class="freeslots">${Array.from({ length: free }, () => '<i></i>').join('')}<span>${own.length ? `Room for ${free} more` : run.wave > 1 ? 'No cards yet. Buy them from the merchant between waves' : 'No cards yet. The merchant opens after the first wave'}</span></p>` : ''}
        <p class="dim">You can hold ${OMW.level(this.run).hand} cards. ${trade ? 'With a full hand, sell one to make room: you get exactly what you paid.' : 'Between waves each can be sold for exactly what you paid.'}</p></div>`, inShop ? 'dim stall' : '');
      if (at) $('#overlay .hand').scrollTop = at;
    },
    openPause() {
      if (this.modalName) return;
      this.modal('pause', `<header><h2>Paused</h2></header><div class="scroll menuCol">
        <button class="btn primary" data-a="close"><span class="lbl">${Art.ui('play')}Resume</span></button>
        <button class="btn" data-a="retry"><span class="lbl">${Art.ui('again')}Retry Wave ${this.run.wave - (this.run.phase === 'build' && (this.days || []).length > 1 ? 1 : 0)}</span><small>Gold, towers and cards as that day began</small></button>
        <button class="btn" data-a="build-info"><span class="lbl">${Art.ui('swords')}Your Build</span></button>
        <button class="btn" data-a="settings"><span class="lbl">${Art.ui('gear')}Settings</span></button>
        <button class="btn" data-a="help"><span class="lbl">${Art.ui('help')}How to Play</span></button>
        <button class="btn danger" data-a="restart"><span class="lbl">${Art.ui('again')}Restart Run</span></button>
        <button class="btn" data-a="menu"><span class="lbl">${Art.ui('exit')}Save and Quit</span></button>
        ${this.sim && this.sim.active ? '<p class="dim">Quitting mid-wave resumes from the start of this wave.</p>' : ''}</div>`, 'dim');
    },
    openSettings() {
      const s = this.settings, on = k => (k === 'noon' ? !s.day : s[k]), row = (k, label) => `<button class="toggle ${on(k) ? 'on' : ''}" role="switch" aria-checked="${!!on(k)}" data-a="toggle" data-v="${k}"><span>${label}</span><i></i></button>`,
        bar = (k, label) => { const v = s[k + 'Vol']; return `<label class="vol" style="--v:${v / 100}"><span>${label}</span><output>${v ? v + '%' : 'Off'}</output><input type="range" min="0" max="100" step="5" value="${v}" data-vol="${k}" aria-label="${label} volume"></label>`; };
      this.modal('settings', `<header><h2>Settings</h2><button class="x" data-a="close" aria-label="Close">${UIG.close}</button></header><div class="scroll menuCol">
        ${bar('music', 'Music')}${bar('sound', 'Sound effects')}${row('numbers', 'Damage numbers')}${row('fx', 'Big effects')}${row('water', 'Moving water')}${row('noon', 'Always noon<small>On: the day stands still, it never gets dark</small>')}
        <button class="toggle pick" data-a="quality"><span>Picture<small id="pace"></small></span><b>${QUALITY[s.quality]}</b></button></div>`);
      /* how the phone is doing, for whoever wants to choose */
      const tell = () => { const e = $('#pace'), r = this.r; if (!e) return clearInterval(this.paceAt); e.textContent = this.run && r.pace && r.warm > 60 ? `${Math.min(120, Math.round(1 / r.pace))} frames a second, ${Math.round(100 * r.dpr / Math.min(OMW.SHARP, window.devicePixelRatio || 1))}% sharp, ${(this.work || 0).toFixed(1)} ms` : 'Best, Auto or Smooth'; }; clearInterval(this.paceAt); this.paceAt = setInterval(tell, 500); tell();
    },
    openHelp() {
      this.modal('help', `<header><h2>How to Play</h2><button class="x" data-a="close" aria-label="Close">${UIG.close}</button></header><div class="scroll prose">
        <p><b>Build.</b> Tap a tower in the shop, then drag it over the grid and press Place. The circle under a tower is the ground it needs: circles may touch but never overlap, so pack towers carefully. Neighbours close enough to help each other are joined by a line. Tap any tower to upgrade, move, fuse or sell it. Every upgrade also widens its circle by 5%. Moving is free between waves.</p>
        <p><b>Battle items.</b> The coins beside the map help in a fight: freeze every enemy for 5 seconds (five to start with on Normal, fewer in harder modes), call reinforcements, lay a landmine, drop a meteor or heal the citadel. The Royal Purse gives 2500 gold at once, also between waves: you start every battle with twenty-five, in every mode. Every boss you beat brings one more of each but the purse, and the merchant sells all but the purse cheaply under Skills.</p>
        <p><b>Beginner or Professional.</b> Choose under Difficulty on the front page. A Beginner holds ${LEVELS.beginner.hand} cards at lower prices and may fuse two towers with ${LEVELS.beginner.tiers} upgrades each. A Professional holds ${LEVELS.pro.hand} cards at higher prices, fuses only fully upgraded towers, and wealth wakes the enemy. A battle keeps the choice it began with.</p>
        <p><b>Wealth wakes them (Professional).</b> Once you hold ${OMW.WEALTH.held} gold, or have earned ${OMW.WEALTH.earned} since the start, every enemy has ${OMW.WEALTH.hp} times the health from the next wave on. It happens once in a battle and lasts to its end. Gold from a Royal Purse does not count.</p>
        <p><b>Use the land.</b> Enemies hurry where nothing guards the road. Enemies fresh out of a rift are wrapped in purple haze and take half damage, so fight them further along. If one damage type does about half the work, the rift learns it: that damage is much weaker next wave, and weaker again each time it leads. The harder the mode, the sooner and the more, so mix your towers. After waves 6, 9, 12, 15 and 18 the crown pays for a tower.</p>
        <p><b>Bosses.</b> One comes at wave 5; at waves 10, 15 and 20 there are two, one in the middle and one at the end. A wave called on Nightmare always brings one more. You are warned a wave ahead. The more you wear it down, the less it costs if it reaches the citadel. The Hollow Shade stops to gather power before it shrugs off your fire and poison: freeze it in that moment to break the spell.</p>
        <p><b>Fused towers</b> inspire the plain towers inside their circle, which then hit much harder. Build around them.</p>
        <p><b>Retry a wave.</b> Lost, or not happy with how it went? Retry, in the pause menu and on the screen after a defeat, brings a day back as it began: what you bought since is gone and its gold is yours again, and so are the hearts you lost. While a wave is running it goes back to the start of that wave's day; once the wave is cleared, to the day you have just won. The wave itself stays the same, and a boss pays its gems only once.</p>
        <p><b>Battlefields.</b> Four lands, each with its own road. The Daily Challenge gives everyone the same map, commander and seed for the day.</p>
        <p><b>Your commander.</b> Fights beside your towers and blocks the road. Tap the commander, then tap anywhere to send them there: they walk straight across country and use the bridges. During a wave the buttons at the bottom left use two powers: tap one, then tap or drag to aim if it asks for a target. Enemies that fall nearby raise the commander's level; each level gives a skill point to spend between waves. A fallen commander returns after a short rest.</p>
        <p><b>Four modes.</b> Normal, Reinforced, Elite and Nightmare toughen the whole battle; you choose one with the map. The risk you may take on each wave comes on top.</p>
        <p><b>Gems and perks.</b> Bosses pay a few gems, a victory pays many: more in a harder mode, double the first time you win a map in that mode, and up to double again for calling its waves at a risk. Spend them under Perks in the main menu. Perks stay for good, count from your next battle, and can be taken back at any time for all their gems.</p>
        <p><b>Call the wave.</b> See who is coming and pick a risk level. Risk grows with the run. Above Normal, burn and poison bite harder, and chilled, frozen or infected enemies take extra damage. Harder waves pay more gold and bring better cards to the shop.</p>
        <p><b>The merchant.</b> After every wave the stall at the bottom of the screen has new cards. They change how towers interact: poison that spreads, crits that power reactors, frozen enemies that explode. The rarer the card, the higher its price. A card you leave may come back; one you buy is yours for the run.</p>
        <p><b>Cards.</b> You can hold seven as a Beginner and five as a Professional, so choose what suits your towers. With a full hand you cannot buy another; sell one between waves, for exactly what you paid, and its place is free again. Epic cards are rare and legendary ones very rare; both come a little more often in later waves, at a higher risk and with the Good Fortune perk.</p>
        <p><b>Move your soldiers.</b> Tap a barracks soldier, or Move troops on the barracks, then tap the road inside the circle to plant their flag. It works in the middle of a wave too.</p>
        <p><b>Know the enemy.</b> Storm Ravens fly straight to the citadel, over every bend, and mortars and soldiers cannot reach them. Crystal Urchins roll off at speed when wounded, so guard the road further along as well. Pavise Bearers hold a golden shield over everyone beside them for a few seconds; explosions crack it sooner. Lantern Jellies drift past soldiers and your commander, so towers must bring them down. Watchers give everyone around them a shield that grows back: defeat the Watcher and the shields vanish. Lightning breaks shields fastest.</p>
        <p><b>Links.</b> A tower links with every tower inside its range circle. Chronos hastes them, Reactors feed on their attacks, and matching pairs can fuse.</p>
        <p><b>Fusion.</b> Place two partner towers side by side and upgrade both fully: one path to its third step, the other to its first. Then open either one and fuse. Empower is not needed.</p>
        <p><b>Survive 20 waves</b>, with a boss every fifth. Then keep going in Endless.</p></div>`);
    },
    openCodex(tab) {
      tab = tab || 'towers';
      let body = '';
      if (tab === 'towers') body = OMW.BASE_TOWERS.map(t => { const d = TOWERS[t]; return `<div class="mrow" style="--c:${d.color}">${towerImg(t)}<div><b>${d.name} · ${d.cost}g</b><small>${d.desc} <span class="pro">${d.good}.</span> <span class="con">${d.bad}.</span><br>${d.paths.map(p => p.name + ': ' + p.tiers.map(x => x.name).join(', ')).join(' | ')}</small></div></div>`; }).join('');
      else if (tab === 'fusions') body = FUSIONS.map(f => { const d = TOWERS[f.result]; return `<div class="mrow" style="--c:${d.color}">${towerImg(f.result)}<div><b>${d.name}</b><small><u>${TOWERS[f.a].name} + ${TOWERS[f.b].name}</u> · ${d.desc}</small></div></div>`; }).join('');
      else if (tab === 'mutations') body = '<div class="cards codex">' + MUTATIONS.map(m => `<div class="card ${m.rarity}" style="--c:${RARITY[m.rarity].color}"><div class="art">${Art.card(m.id, m.tags)}</div><em>${RARITY[m.rarity].name}</em><h3>${m.name}</h3><p>${m.desc}</p></div>`).join('') + '</div>';
      else body = Object.entries(ENEMIES).map(([id, e]) => `<div class="mrow" style="--c:${e.color}">${enemyImg(id)}<div><b>${e.name}</b><small>${e.note}</small></div></div>`).join('');
      const tabs = ['towers', 'fusions', 'mutations', 'enemies'].map(t => `<button class="btn small ${t === tab ? 'lit' : ''}" data-a="tab" data-v="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('');
      this.modal('codex', `<header><h2>Codex</h2><button class="x" data-a="close" aria-label="Close">${UIG.close}</button></header><div class="tabs">${tabs}</div><div class="scroll">${body}</div>`, 'tall');
    },
    openStats() {
      const s = this.stats, tile = (k, v) => `<div><b>${v}</b><span>${k}</span></div>`;
      this.modal('stats', `<header><h2>Records</h2><button class="x" data-a="close" aria-label="Close">${UIG.close}</button></header><div class="scroll"><div class="tiles">
        ${tile('Runs', s.runs)}${tile('Victories', s.wins)}${tile('Best wave', s.bestWave)}${tile('Enemies defeated', fmt(s.kills))}${tile('Total damage', fmt(s.damage))}${tile('Longest chain', s.maxChain)}${tile('Fusions forged', s.fusions)}
        </div></div>`);
    },
    /* what the battle brought for the perk tree */
    prizeHtml(win) {
      const run = this.run, z = run.prize, m = MODES[run.mode] || MODES.normal, li = (n, t) => (n ? `<span>${t} <b>+${n}</b></span>` : ''); if (!(run.gems > 0) && win) return '';
      return `<div class="prize">${UIG.gem}<div><b>${run.gems > 0 ? '+' + run.gems + ' gems' : 'No gems this time'}</b><p>${win && z ? li(z.win, m.name + ' victory') + li(z.first, 'First on this map') + li(z.risk, 'Risky waves') + li(z.bosses, 'Bosses') : run.gems > 0 ? 'For the bosses you beat.' : 'The first boss comes at wave 5 and pays some.'}</p></div><button class="btn small" data-a="perks">Perks</button></div>`;
    },
    openEnd(win) {
      const run = this.run, T = run.totals;
      const tile = (k, v) => `<div><b>${v}</b><span>${k}</span></div>`;
      const towers = run.towers.slice().sort((a, b) => b.dealt - a.dealt).slice(0, 8).map(t => `<span>${towerImg(t.type)}<small>${fmt(t.dealt)}</small></span>`).join('');
      this.modal('end', `<header class="${win ? 'win' : 'loss'}"><h2>${win ? 'Victory' : 'The Gate Has Fallen'}</h2><span>Wave ${win ? run.report.wave : run.wave} · ${COMMANDERS[run.commander].name}${run.mode && run.mode !== 'normal' ? ' · ' + MODES[run.mode].name : ''}</span></header><div class="scroll">
        <img class="endart" alt="" src="${Art.endScene(win)}">
        ${this.prizeHtml(win)}
        <div class="tiles">${tile('Total damage', fmt(T.dmg))}${tile('Defeated', T.kills)}${tile('Gold earned', fmt(T.gold))}${tile('Synergy triggers', fmt(T.syn))}${tile('Longest chain', T.maxChain)}${tile('Leaked', T.leaks)}</div>
        ${towers ? `<h4 class="sub">Your towers · damage dealt</h4><div class="roster">${towers}</div>` : ''}
        <div class="chips">${Object.keys(run.muts).map(id => `<span style="border-color:${RARITY[MUT[id].rarity].color}">${MUT[id].name}</span>`).join('')}</div>
        ${!win && run.report ? '<h4>Final wave</h4>' + this.reportHtml() : ''}</div>
        <footer>${win ? '<button class="btn primary" data-a="endless">Continue · Endless</button>' : `<button class="btn primary" data-a="retry">Retry Wave ${run.wave}</button><button class="btn" data-a="restart">Restart</button>`}<button class="btn" data-a="new">New Run</button><button class="btn" data-a="quit-end">Menu</button></footer>`, win ? 'end won' : 'end lost');
      $('#overlay').style.setProperty('--end', `url(${Art.endScene(win)})`);
      if (this.settings.fx) Art.Nature.shower(win ? (Art.Nature.GLAD[OMW.MAP.id] || ['leaf']).concat('petal', 'leaf', 'seed') : ['ember'], win ? 90 : 26, win ? 4.5 : 4);
    },

    /* ---------- actions ---------- */
    onClick(ev) {
      const b = ev.target.closest('[data-a]');
      if (!b || b.disabled) return;
      const a = b.dataset.a, v = b.dataset.v, run = this.run;
      if (a !== 'go') Audio.play(Art.Nature.voice(a));
      switch (a) {
        case 'continue': this.run = this.savedRun(); if (this.run) { this.findDay(); this.enterGame(); } else this.showMenu(); break;
        case 'new': if (this.savedRun() && !this.armed && !(run && (run.phase === 'won' || run.phase === 'over'))) { this.armed = true; b.innerHTML = 'Abandon saved run?<small>Tap again to confirm</small>'; setTimeout(() => (this.armed = false), 3000); return; } this.armed = false; this.showCommanders(); break;
        case 'start': { const ids = Object.keys(COMMANDERS); this.showMaps(v === 'random' ? ids[Math.floor(Math.random() * ids.length)] : v); break; }
        case 'crest': this.showCommanders(v); break;
        case 'new-back': this.showCommanders(); break;
        case 'zoom': this.r.wholeMap(); break;
        case 'map': this.startRun(this.pickedCommander, v === 'random' ? OMW.LANDS[Math.floor(Math.random() * OMW.LANDS.length)].id : v, null, this.mode); break;
        case 'mode': this.settings.mode = v; store.set(KEY.settings, JSON.stringify(this.settings)); this.showMaps(this.pickedCommander); break;
        case 'perks': this.showPerks(); break;
        case 'branch': this.showPerks(v); break;
        case 'perk': this.showPerks(this.branch, v); break;
        case 'learn': if (Perks.learn(this.perks, v)) { this.keepPerks(); Audio.play('reward'); this.showPerks(this.branch, v); const n = $(`#commanders .node[data-v="${v}"]`); if (n) n.classList.add('grown'); } break;
        case 'perks-reset': if (!this.armed) { this.armed = true; b.textContent = 'Sure?'; setTimeout(() => (this.armed = false), 3000); return; } this.armed = false; Perks.reset(this.perks); this.keepPerks(); this.showPerks(); break;
        case 'levels': this.openLevels(); break;
        case 'level': if (LEVELS[v]) { this.settings.level = v; store.set(KEY.settings, JSON.stringify(this.settings)); const n = $('#menu .level small'); if (n) n.textContent = LEVELS[v].name; } this.openLevels(); break;
        case 'daily':
          if (this.savedRun() && !this.armed) { this.armed = true; b.innerHTML = 'Abandon saved run?<small>Tap again to confirm</small>'; setTimeout(() => (this.armed = false), 3000); return; }
          this.armed = false; this.startRun(null, null, this.today()); break;
        case 'menu': this.showMenu(); break;
        case 'quit-end': if (run && run.phase === 'won') store.del(KEY.run); this.showMenu(); break;
        case 'codex': this.openCodex(); break;
        case 'tab': this.openCodex(v); break;
        case 'stats': this.openStats(); break;
        case 'settings': this.openSettings(); break;
        case 'help': this.openHelp(); break;
        case 'quality': { const k = Object.keys(QUALITY); this.settings.quality = k[(k.indexOf(this.settings.quality) + 1) % k.length]; this.applySettings(); this.openSettings(); break; }
        case 'toggle': { const k = v === 'noon' ? 'day' : v, now = performance.now(); if (now - (this.flicked || -999) < 250) break; this.flicked = now; /* one tap is one switch */ this.settings[k] = !this.settings[k]; } this.applySettings(); this.openSettings(); break;
        case 'close': {
          const was = this.modalName;
          this.closeModal();
          if (run && this.screen === 'game') {
            if (run.phase === 'won') this.openEnd(true); else if (was === 'report') this.banner('Wave ' + run.wave + ' awaits');
            else if (this.sim.active && was !== 'pause') this.openPause();
          }
          break;
        }
        case 'hero': if (this.sim.active) this.heroOrder(); else { const open = !this.heroPanel; this.select(null); this.clearBanner(); this.heroPanel = open; this.renderDock(); } break;
        case 'march': this.heroOrder(); break;
        case 'train': if (OMW.Hero.train(run, +v)) { Audio.play('buy'); this.r.burst(this.sim.hero.x, this.sim.hero.y, '#ffd86b', 20, 2.4, 0.08); this.save(); this.dockHtml = null; this.renderDock(); } break;
        case 'power': this.usePower(+v); break;
        case 'item': this.useItem(v); break;
        case 'shop': this.openShop(); break;
        case 'shopskills': this.openShop(false, true); break;
        case 'buyitem': if (Run.buyItem(this.run, v)) { Audio.play('reward'); this.changed(); this.openShop(true, true); const w = $(`#overlay .ware[data-id="${v}"]`); if (w) w.classList.add('bought'); } else { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); } break;
        case 'buycard': this.buyWare(+v, b); break;
        case 'more': this.more = !this.more; this.dockHtml = null; this.renderDock(); break;
        case 'pick': this.cmd = null; this.heroPanel = this.dockOpen = false; this.placing = v; this.ghost = this.sel = this.moving = null; { const mid = this.r.worldAt(this.r.W / 2, this.r.H * .5), free = Run.nearest(run, mid.x, mid.y); if (free) { this.setGhost(free.x, free.y); if (this.r.afar && this.r.afar()) this.r.look(free.x, free.y, this.r.zoomRange().mid); else if (OMW.MAP.big && OMW.apart(free, mid) > (this.r.H / this.r.scale) * .3) this.r.look(free.x, free.y); } } this.dockHtml = null; this.renderDock(); break;
        case 'cancel': this.select(null); break;
        case 'place': this.place(); break;
        case 'up': if (Run.upgrade(run, this.sel, v === 'emp' ? 'emp' : +v)) { Audio.play('buy'); this.r.burst(this.sel.x, this.sel.y, '#ffd86b', 16, 2, 0.07); this.changed(); } else this.banner('Not enough gold'); break;
        case 'fuse': {
          const old = this.sel, n = Run.fuse(run, old, v); if (!n) { this.banner('Not enough gold'); break; }
          this.sim.pending = this.sim.pending.filter(p => run.towers.includes(p.tower) || !p.tower || !p.tower.type);
          if (n) { this.stats.fusions++; store.set(KEY.stats, JSON.stringify(this.stats)); Audio.play('reward'); this.r.burst(n.x, n.y, TOWERS[n.type].color, 60, 3.5, 0.12); this.changed(); this.select(n); this.banner(TOWERS[n.type].name + ' forged'); }
          break;
        }
        case 'target': {
          const modes = ['first', 'strong', 'last', 'close', TOWERS[this.sel.type].target];
          const uniq = [...new Set(modes)];
          this.sel.target = uniq[(uniq.indexOf(this.sel.target) + 1) % uniq.length];
          this.dockHtml = null; this.renderDock(); this.save(); break;
        }
        case 'troops': this.troopOrder(this.sel); break;
        case 'move': this.moving = this.moving ? null : this.sel; this.ghost = null; if (this.moving) this.setGhost(this.sel.x, this.sel.y); this.dockHtml = null; this.renderDock(); if (this.moving) this.banner('Drag the tower, or tap free ground'); break;
        case 'sell':
          if (!this.confirmSell) { this.confirmSell = true; this.dockHtml = null; this.renderDock(); break; }
          this.sim.pending = this.sim.pending.filter(p => p.tower !== this.sel);
          Run.sell(run, this.sel); Audio.play('coin'); this.sel = null; this.confirmSell = false; this.changed(); break;
        case 'warroom': this.openWarroom(); break;
        case 'diff': this.openWarroom(v); break;
        case 'go': this.startWave(v); break;
        case 'build-info': this.modalWas = this.modalName; this.closeModal(); this.openBuild(); break;
        case 'sellcard': if (Run.sellCard(run, v)) { Audio.play('buy'); this.changed(); this.openBuild(); } break;
        case 'reroll': if (Run.reroll(run)) { Audio.play('reward'); this.save(); this.openShop(); } break;
        case 'retry': this.retryDay(); break;
        case 'end-win': this.openEnd(true); break;
        case 'endless': Run.goEndless(run); this.changed(); this.markDay(); this.openShop(); break;
        case 'restart': {
          if (run.phase !== 'over' && !this.armed) { this.armed = true; b.textContent = 'Tap again to restart'; setTimeout(() => (this.armed = false), 3000); return; }
          this.armed = false; this.startRun(run.commander, run.map, run.daily, run.mode); break;
        }
        case 'pause': if (this.sim.active) { this.paused = !this.paused; this.feedAt = 0; } break;
        case 'speed': this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 4 : 1; this.settings.speed = this.speed; store.set(KEY.settings, JSON.stringify(this.settings)); break;
        case 'gamemenu': this.openPause(); break;
        case 'dock': { const open = !this.dockOpen; this.select(null); this.clearBanner(); this.dockOpen = open; this.dockHtml = null; this.renderDock(); break; }
      }
    },
    buyWare(i, b) {
      const run = this.run, r = run.shop && run.shop[i]; if (!r || r.sold) return;
      if (!Run.buyCard(run, i)) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); if (r.kind === 'mut' && Run.full(run)) { const h = $('#overlay .handstrip'), m = $('#overlay .mine'); for (const e of [h, m]) if (e) { e.classList.remove('nudge'); void e.offsetWidth; e.classList.add('nudge'); } this.banner('Your hand is full. Sell a card first'); } if (r.kind === 'temper' && !run.towers.length) this.banner('Build a tower first'); return; }
      Audio.play('reward'); this.changed(); this.openShop(true); const w = $(`#overlay .ware[data-i="${i}"]`); if (w) w.classList.add('bought');
    },
    /* a boss is foretold one wave ahead, and again right before it comes */
    omens() {
      const run = this.run; if (run.phase !== 'build' || this.modalName || this.placing) return;
      if (Run.wealth(run) && !run.told) { run.told = true; this.save(); this.card('boss', 'Your wealth has woken them', `Every enemy now has ${OMW.WEALTH.hp} times the health`); Audio.play('horn'); return; }
      if (run.omen === run.wave || $('#card').className) return; run.omen = run.wave;
      for (const n of [0, 1]) { const l = OMW.wavePlan(run.seed, run.wave + n, 'normal').filter(g => g.boss), b = l[l.length - 1]; if (b) { this.card('boss', (n ? 'In two waves: ' : 'Next: ') + l.map(g => ENEMIES[g.type].name).join(' and '), COUNSEL[b.type]); Audio.play('horn'); return; } }
    },
    /* the first of a new kind of enemy is announced */
    newcomers() {
      const run = this.run;
      for (const e of this.sim.enemies) if (NEWCOMER[e.type] && !e.dead && !(run.met || (run.met = {}))[e.type]) { run.met[e.type] = 1; this.card('boss', ENEMIES[e.type].name, NEWCOMER[e.type]); Audio.play('horn'); }
    },
    /* the phone's back button (android/): one step back, false when there is nowhere left to go */
    back() {
      const x = $('#overlay [data-a=close]'); if (this.modalName === 'pause') { this.closeModal(); return true; } if (this.modalName && x) { x.click(); return true; } if (this.modalName) return true;
      if (this.screen === 'game') { if (this.dockOpen || this.heroPanel) this.select(null); else this.onKey({ key: 'Escape' }); return true; }
      const b = document.querySelector('.screen.on [data-a=menu],.screen.on [data-a=new-back]'); if (b) { b.click(); return true; } return false;
    },
    onKey(e) {
      if (this.screen !== 'game') return;
      if (e.key === 'Escape') { if (this.modalName === 'pause' || this.modalName === 'war' || this.modalName === 'build' || this.modalName === 'shop') this.closeModal(); else if (!this.modalName) { if (this.cmd) this.cmd = null; else if (this.sel || this.placing) this.select(null); else this.openPause(); } }
      else if (e.key === ' ' && this.sim.active && !this.modalName) { e.preventDefault(); this.paused = !this.paused; this.feedAt = 0; }
      else if (!this.modalName && /^[hqw]$/i.test(e.key)) { const q = e.key.toLowerCase(); if (q === 'h') this.heroOrder(); else this.usePower(q === 'q' ? 0 : 1); }
      else if (e.key === '1' || e.key === '2' || e.key === '3') { this.speed = [1, 2, 4][+e.key - 1]; }
    }
  };
  OMW.App = App;
  /* src/loader.js calls App.init() once the pictures are here */
})();
