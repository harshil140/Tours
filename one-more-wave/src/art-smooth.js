'use strict';
/* === smooth play === the rules move everything 30 times a second; a phone shows 60 to 120 pictures. Here the pictures in between are found,
   the paintings a wave will need are unpacked before it begins, and frames are kept at an even pace. Nothing here changes the rules. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype;

  /* ---------- between two steps ---------- */
  const movers = (sim, f) => { for (const l of [sim.enemies, sim.shots, sim.minions]) for (const m of l) f(m); if (sim.hero) f(sim.hero); for (const r of sim.rts.values()) for (const m of r.squad) f(m); };
  /* just before a step: where everyone stands */
  Art.mark = sim => movers(sim, m => { m._ix = m.x; m._iy = m.y; m._id = m.d; m._it = m.t; });
  /* run `paint` with everyone k (0..1) of the way from there to where they are now, then put them back exactly */
  Art.between = (sim, k, paint) => {
    const back = [];
    movers(sim, m => {
      if (m._ix === undefined || (m._ix === m.x && m._iy === m.y && m._it === m.t)) return; const dx = m.x - m._ix, dy = m.y - m._iy; if (dx * dx + dy * dy > 2) return; /* carried off, not walking */
      back.push(m, m.x, m.y, m.d, m.t); m.x = m._ix + dx * k; m.y = m._iy + dy * k; if (m.d !== undefined && m._id !== undefined) m.d = m._id + (m.d - m._id) * k; if (m.t !== undefined && m._it !== undefined && m.t > m._it) m.t = m._it + (m.t - m._it) * k;
    });
    try { return paint(); } finally { for (let i = 0; i < back.length; i += 5) { const m = back[i]; m.x = back[i + 1]; m.y = back[i + 2]; if (back[i + 3] !== undefined) m.d = back[i + 3]; if (back[i + 4] !== undefined) m.t = back[i + 4]; } }
  };

  /* ---------- unpacked before they are needed ---------- a picture is unpacked off the main thread and kept, so that nobody's first step holds up the fight */
  const held = new Map(), jobs = []; let want = new Set();
  const hold = (name, after) => {
    const im = Art.store[name]; if (held.has(name) || !im || !im.src) return; held.set(name, null);
    fetch(im.src).then(r => r.blob()).then(b => createImageBitmap(b)).then(b => {
      if (!want.has(name)) { b.close(); held.delete(name); return; }
      b.naturalWidth = b.width; b.naturalHeight = b.height; b.complete = true; held.set(name, im); jobs.push(() => { if (held.get(name) !== im) return; if (after) after(b); Art.store[name] = b; if (name.endsWith('_splitter')) Art.store[name.replace('splitter', 'shard')] = b; });
    }).catch(() => held.delete(name));
  };
  /* the foes of this wave and the next, those they break into, the hero and the soldiers */
  Art.ready = (run, diff) => {
    const kinds = new Set(['swarm']); for (const n of [0, 1]) for (const g of OMW.wavePlan(run.seed, run.wave + n, diff, run.mode)) kinds.add(g.type);
    const h = 'h_' + run.commander, list = [...['a_', 'x_', 'd_'].flatMap(p => [...kinds, 'guard'].map(k => p + k)), h, h + '_atk', h + '_fall']; want = new Set(list);
    for (const [name, im] of held) if (im && !want.has(name)) { Art.store[name] = im; if (name.endsWith('_splitter')) Art.store[name.replace('splitter', 'shard')] = im; held.delete(name); } /* the browser frees what nobody holds */
    for (const n of list) hold(n, n.startsWith('h_') ? b => Art.finished(b) : n.startsWith('a_') ? b => Art.measured(b, n.slice(2)) : null);
  };
  Art.waiting = () => jobs.length + [...held.values()].filter(v => !v).length;

  /* ---------- an even pace ---------- a screen of 90 or 120 pictures a second looks restless when every third one comes late: then every second one, always on time, is smoother.
     Tried again after a while, more rarely each time. */
  const Pace = OMW.Pace = {
    gaps: [], every: 1, last: 0, done: 0, hold: 0, wait: 40, base: 1 / 60, bad: 0, busy: false,
    /* told of every beat of the screen (seconds); answers whether to draw on this one */
    beat(now) {
      const gap = now - this.last; this.last = now; if (gap > .25) { this.gaps.length = 0; this.done = now; return true; }
      this.gaps.push(gap);
      if (this.gaps.length >= 60) {
        const l = this.gaps.sort((a, b) => a - b), base = l[6], late = l.filter(g => g > base * 1.5).length / l.length; this.gaps = []; if (this.every === 1) this.base = base;
        if (this.every === 1 && base < .0125) { this.bad = late > .12 ? this.bad + 1 : 0; if (this.bad >= 2 || late > .25) { this.every = 2; this.bad = 0; this.hold = now + this.wait; this.wait = Math.min(600, this.wait * 2); } }
        else if (this.every === 2 && now > this.hold && !this.busy) this.every = 1; /* never in the middle of a fight */
      }
      if (this.every === 1 || now - this.done > this.base * 1.5) { this.done = now; return true; } return false;
    }
  };

  /* one waiting piece of work now and then, never two in one picture */
  const draw = R.draw; let n = 0; R.draw = function (view) { const out = draw.apply(this, arguments); if (jobs.length && ++n % 4 === 0 && !(this.roams && this.roams())) jobs.shift()(); return out; };
})();
