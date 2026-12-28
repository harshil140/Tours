'use strict';
/* === small gifts of nature === leaves, petals, embers, drops, bubbles, seeds, snow, fireflies and flecks of gold on a canvas over the whole page: a touch of them where a button
   is pressed, a gentle shower when a wave is cleared (each land has its own). Decoration only: nothing here is read by the rules, and the canvas sleeps while nothing flies. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], kept = {};
  const make = (key, f) => kept[key] || (kept[key] = (() => { const v = document.createElement('canvas'); v.width = v.height = 64; const g = v.getContext('2d'); g.translate(32, 32); f(g); return v; })());
  const soft = (g, r, stops) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([a, c]) => q.addColorStop(a, c)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
  const GREEN = [['#d3ec86', '#5c9a34'], ['#a9d868', '#2f7a3a'], ['#eee79a', '#8fa83a']], PINK = [['#ffe3ec', '#ee8fb0'], ['#fff4f8', '#f4b9cd'], ['#ffd0de', '#dc6f99'], ['#efe0ff', '#a87fe0'], ['#fff3c0', '#f2b84a'], ['#ffd9c2', '#ef7d5c']], DRY = [['#d9a45c', '#8a5424'], ['#c98444', '#74401c'], ['#e2bd7a', '#a06c30']], MAPLE = [['#ffb347', '#d9581a'], ['#f0603a', '#a8201c'], ['#ffdc6a', '#dc9a1c'], ['#ff8f3c', '#c23c14'], ['#e8c04a', '#a87a1c']];
  const PIC = {
    leaf: i => make('leaf' + i, g => { const [a, b] = GREEN[i % 3], q = g.createLinearGradient(-12, -20, 12, 24); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.moveTo(0, -27); g.bezierCurveTo(20, -14, 17, 13, 0, 24); g.bezierCurveTo(-17, 13, -20, -14, 0, -27); g.fill();
      g.strokeStyle = 'rgba(255,255,225,.6)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 30); g.lineTo(0, -20); for (const y of [-10, 0, 10]) { g.moveTo(0, y + 5); g.lineTo(9, y - 4); g.moveTo(0, y + 5); g.lineTo(-9, y - 4); } g.stroke(); }),
    petal: i => make('petal' + i, g => { const [a, b] = PINK[i % 6], q = g.createLinearGradient(0, -24, 0, 26); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-26, 10, -20, -24, -5, -25); g.lineTo(0, -18); g.lineTo(5, -25); g.bezierCurveTo(20, -24, 26, 10, 0, 26); g.fill(); }),
    /* curled and brittle, with a torn edge */
    dry: i => make('dry' + i, g => { const [a, b] = DRY[i % 3], q = g.createLinearGradient(-16, -14, 14, 20); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.moveTo(2, -27); g.bezierCurveTo(9, -19, 7, -17, 14, -12); g.lineTo(11, -6); g.bezierCurveTo(19, 0, 12, 13, 1, 22); g.bezierCurveTo(-12, 15, -13, 8, -11, 3); g.lineTo(-16, -3); g.bezierCurveTo(-13, -14, -5, -20, 2, -27); g.fill();
      g.strokeStyle = 'rgba(84,46,16,.6)'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(-3, 30); g.quadraticCurveTo(3, 6, 2, -20); for (const y of [-10, 0, 9]) { g.moveTo(1, y + 5); g.lineTo(8, y - 3); g.moveTo(1, y + 5); g.lineTo(-8, y - 2); } g.stroke(); }),
    /* a maple leaf, five points, in the colours of the wood */
    maple: i => make('maple' + i, g => { const [a, b] = MAPLE[i % 5], q = g.createLinearGradient(-10, -24, 10, 20); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; const P = [[0, 14], [-9, 19], [-8, 12], [-23, 10], [-17, 3], [-28, -8], [-17, -8], [-15, -14], [-6, -6], [-9, -20], [-4, -18], [0, -29]]; g.beginPath(); g.moveTo(0, 14); for (const [x, y] of P.slice(1)) g.lineTo(x, y); for (const [x, y] of P.slice(0, -1).reverse()) g.lineTo(-x, y); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = q; g.lineWidth = 2.5; g.stroke(); g.fill();
      g.strokeStyle = 'rgba(255,240,190,.5)'; g.lineWidth = 1.4; g.beginPath(); for (const [x, y] of [[0, -21], [-20, -5], [20, -5], [-15, 8], [15, 8]]) { g.moveTo(0, 12); g.lineTo(x, y); } g.stroke(); g.strokeStyle = b; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 13); g.quadraticCurveTo(1, 22, 4, 30); g.stroke(); }),
    rain: () => make('rain', g => { const q = g.createLinearGradient(0, -31, 0, 30); q.addColorStop(0, 'rgba(210,238,255,0)'); q.addColorStop(1, 'rgba(226,246,255,.85)'); g.strokeStyle = q; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -30); g.lineTo(0, 29); g.stroke(); }),
    ember: i => make('ember' + i % 2, g => soft(g, 31, i % 2 ? [[0, '#fff3c4'], [.16, '#ffc255'], [.4, 'rgba(255,120,30,.45)'], [1, 'rgba(230,60,10,0)']] : [[0, '#fff0b0'], [.12, '#ff9a3a'], [.36, 'rgba(240,84,24,.45)'], [1, 'rgba(200,40,10,0)']])),
    gold: () => make('gold', g => { soft(g, 30, [[0, 'rgba(255,240,190,.75)'], [.3, 'rgba(255,205,96,.3)'], [1, 'rgba(255,190,60,0)']]); soft(g, 8, [[0, '#fffbe6'], [.6, '#ffe08a'], [1, 'rgba(255,214,110,0)']]); }),
    fly: () => make('fly', g => { soft(g, 31, [[0, 'rgba(226,255,140,.8)'], [.3, 'rgba(180,240,90,.32)'], [1, 'rgba(140,220,60,0)']]); soft(g, 7, [[0, '#fdffe0'], [1, 'rgba(226,255,140,0)']]); }),
    drop: () => make('drop', g => { const q = g.createLinearGradient(-10, -20, 12, 22); q.addColorStop(0, '#e6fbff'); q.addColorStop(.45, '#7fd2f0'); q.addColorStop(1, '#2f8fc8'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -28); g.bezierCurveTo(6, -10, 17, -2, 17, 9); g.arc(0, 9, 17, 0, Math.PI); g.bezierCurveTo(-17, -2, -6, -10, 0, -28); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(-7, 7, 3, 6, .4, 0, TAU); g.fill(); }),
    bubble: () => make('bubble', g => { soft(g, 25, [[0, 'rgba(190,245,255,.05)'], [.7, 'rgba(150,232,246,.18)'], [.92, 'rgba(214,250,255,.75)'], [1, 'rgba(230,255,255,0)']]); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(-9, -10, 5, 3, -.7, 0, TAU); g.fill(); }),
    seed: () => make('seed', g => { g.strokeStyle = 'rgba(255,255,248,.9)'; g.lineWidth = 1.5; g.beginPath(); for (let i = -4; i <= 4; i++) { const a = i * .3; g.moveTo(0, -2); g.lineTo(Math.sin(a) * 22, -2 - Math.cos(a) * 22); } g.moveTo(0, -2); g.lineTo(0, 20); g.stroke(); g.fillStyle = '#b98b52'; g.beginPath(); g.ellipse(0, 22, 2.4, 6, 0, 0, TAU); g.fill(); }),
    snow: () => make('snow', g => { soft(g, 26, [[0, 'rgba(225,245,255,.5)'], [1, 'rgba(200,232,255,0)']]); g.strokeStyle = '#f4fcff'; g.lineWidth = 2.4; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -21); g.moveTo(0, -12); g.lineTo(6, -18); g.moveTo(0, -12); g.lineTo(-6, -18); g.stroke(); } })
  };
  /* w: width in pixels, g: how it falls (minus: rises), drag, sway: how far it swings, life in seconds, turn: does it tumble, glim: does it glimmer */
  const WAY = {
    leaf: { w: 15, g: 60, drag: 1.7, sway: 34, life: 2.3, turn: 1 }, petal: { w: 13, g: 42, drag: 1.7, sway: 38, life: 2.6, turn: 1 }, seed: { w: 17, g: -14, drag: 1.5, sway: 22, life: 2.8, lean: 1 },
    ember: { w: 14, g: -62, drag: 1.4, sway: 15, life: 1.7, glim: 1 }, gold: { w: 15, g: -8, drag: 1.5, sway: 14, life: 2, glim: 1 }, fly: { w: 20, g: -10, drag: 1.4, sway: 34, life: 2.8, glim: 1 },
    dry: { w: 17, g: 26, drag: 1.3, sway: 26, life: 2.6, turn: 1, wind: 120 }, maple: { w: 18, g: 46, drag: 1.6, sway: 40, life: 2.8, turn: 1 }, rain: { w: 30, g: 700, drag: .25, sway: 0, life: 1.1, fall: 1 },
    drop: { w: 9, g: 330, drag: .5, sway: 0, life: 1, fall: 1 }, bubble: { w: 14, g: -46, drag: 1.4, sway: 18, life: 2.3 }, snow: { w: 14, g: 26, drag: 1.6, sway: 24, life: 2.6, spin: 1 }
  };
  const live = [], showers = []; let cv = null, c = null, awake = false, last = 0, k = 1;
  const MOST = 170;
  const add = (kind, x, y, vx, vy, slow) => { if (live.length >= MOST) return; const w = WAY[kind]; live.push({ kind, w, im: PIC[kind](Math.floor(Math.random() * 6)), x, y, vx, vy, t: 0, life: w.life * rand(.75, 1.25) * (slow || 1), slow: slow || 1, r: w.w * rand(.8, 1.35) * k * .6, a: rand(0, TAU), s: rand(-1, 1), p: rand(0, TAU) }); };
  const w0 = (kind, W) => (WAY[kind].wind ? rand(-W * .35, W * .75) : rand(0, W)); /* what the wind carries comes in from the left */
  const wake = () => {
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'nature'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); c = cv.getContext('2d'); }
    if (awake) return; awake = true; last = performance.now(); cv.style.display = 'block'; requestAnimationFrame(frame);
  };
  function frame(now) {
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)), W = window.innerWidth, H = window.innerHeight, z = Math.min(2, window.devicePixelRatio || 1); last = now; k = Math.max(.9, Math.min(1.5, Math.min(W, H) / 390));
    if (cv.width !== Math.round(W * z) || cv.height !== Math.round(H * z)) { cv.width = Math.round(W * z); cv.height = Math.round(H * z); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    for (let i = showers.length; i--;) { const s = showers[i]; s.t += dt; if (s.t >= s.secs) { showers.splice(i, 1); continue; } s.due += dt * s.n / s.secs; while (s.due >= 1) { s.due--; const kind = pick(s.kinds), up = WAY[kind].g < 0; add(kind, w0(kind, W), up ? rand(H * .45, H * .95) : rand(-H * .05, H * .4), rand(-14, 14), up ? rand(-30, 0) : rand(10, 40), 1.5); } }
    let n = 0;
    for (const p of live) {
      p.t += dt; const q = p.t / p.life; if (q >= 1 || p.y > H + 30) continue; live[n++] = p; const w = p.w, d = Math.exp(-w.drag * dt); p.vx = p.vx * d + (w.wind || 0) * k * dt * w.drag; p.vy = p.vy * d + w.g * k * dt * (w.fall ? 1 : w.drag * .9); p.x += p.vx * dt + Math.cos(p.t * 2.1 + p.p) * w.sway * dt; p.y += p.vy * dt;
      const a = Math.min(1, p.t * 7) * Math.min(1, (1 - q) * 2.6) * (w.glim ? .62 + .38 * Math.sin(p.t * 6 + p.p) : 1); if (a <= .01) continue;
      p.a += dt * p.s * (w.turn ? 2.2 : 1); const r = p.r * z, rot = w.fall ? 0 : w.lean ? Math.sin(p.t * 1.6 + p.p) * .35 : w.turn || w.spin ? p.a + Math.sin(p.t * 1.7 + p.p) * .6 : 0, flat = w.turn ? .35 + .65 * Math.abs(Math.cos(p.t * 2 + p.p)) : 1, co = Math.cos(rot), si = Math.sin(rot);
      c.globalAlpha = a; c.setTransform(co * flat, si * flat, -si, co, p.x * z, p.y * z); c.drawImage(p.im, -r, -r, r * 2, r * 2);
    }
    live.length = n; c.globalAlpha = 1;
    if (n || showers.length) requestAnimationFrame(frame); else { awake = false; cv.style.display = 'none'; }
  }
  /* what each button gives off: fire where a battle begins, water for the gems, green where one reads, gold where one pays */
  const OF = { ember: 'new continue map start go restart crest endless train up fuse', drop: 'perks perk learn branch perks-reset', leaf: 'codex tab help build-info place pick dock zoom', gold: 'daily stats shop shopskills buycard buyitem reroll sellcard sell end-win item', petal: 'retry mode menu', seed: 'settings toggle quality close new-back gamemenu', snow: 'diff warroom power' }, BY = {};
  for (const kind in OF) for (const a of OF[kind].split(' ')) BY[a] = kind;
  Art.Nature = {
    kinds: Object.keys(WAY), picture: (kind, i) => PIC[kind](i), of: a => BY[a] || 'leaf', get count() { return live.length; },
    /* the sound that goes with it: the four the player chose; whatever else flies is as light as a leaf */
    voice(a) { const k = /^(place|up|fuse|train|learn|buycard|buyitem|sellcard|reroll)$/.test(a) ? 'leaf' : /* these have a sound of their own on top */ BY[a]; return k === 'drop' || k === 'ember' || k === 'gold' ? k : 'leaf'; },
    /* a few of them leave the pressed button, from all along it */
    touch(kind, box, x, y, few) {
      const n = few ? 5 : 11; wake(); for (let i = 0; i < n; i++) { const wide = Math.min(box.width * .42, 110), px = x + (box.left + box.width / 2 - x) * .4 + rand(-wide, wide), a = rand(-Math.PI * .95, -Math.PI * .05), v = rand(35, 105) * k; add(kind, px, y + rand(-.3, .3) * Math.min(box.height, 50), Math.cos(a) * v, Math.sin(a) * v * (kind === 'drop' ? 1.5 : 1)); }
    },
    shower(kinds, n, secs) { if (showers.length < 3) showers.push({ kinds, n, secs, t: 0, due: 0 }); wake(); },
    clear() { live.length = showers.length = 0; }
  };
  /* how each land is glad when a wave is cleared */
  Art.Nature.GLAD = { blossom: ['petal'], lagoon: ['bubble', 'bubble', 'drop'], monsoon: ['rain', 'rain', 'rain', 'leaf'], desert: ['dry'], autumn: ['maple'], ruins: ['seed', 'seed', 'leaf'] };

  /* ---------- the start page ---------- embers rise from the torches of the marching army, fireflies wander among the trees. A pure function of time, over the picture and under the snow */
  const hash = n => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };
  Art.campfires = function (c, t, W, H, fire, spot, k) {
    if (fire.length) for (let i = 0; i < 34; i++) { const life = 5 + 4 * hash(i), q = (t / life + hash(i + 40)) % 1, turn = Math.floor(t / life + hash(i + 40)), [x, y] = spot(fire[Math.floor(hash(i * 7 + turn) * fire.length)]), r = (5.4 + 4.2 * hash(i + 9)) * k; c.globalAlpha = Math.min(1, q * 6) * (1 - q) * (.65 + .35 * Math.sin(t * 5 + i * 2)); c.drawImage(PIC.ember(i), x + (Math.sin(q * 5 + i) * 16 + q * 26 * (hash(i + 3) - .3)) * k - r, y - q * (90 + 90 * hash(i + 5)) * k - r, r * 2, r * 2); }
    for (let i = 0; i < 22; i++) { const x = (hash(i + 60) * 1.04 - .02 + Math.sin(t * .17 + i * 2.7) * .035) * W, y = (.6 + .37 * hash(i + 81) + Math.sin(t * .23 + i * 1.3) * .018) * H, f = Math.max(0, Math.sin(t * (.5 + .5 * hash(i)) + i * 4)) ** 2, r = (9 + 5 * hash(i + 2)) * k; c.globalAlpha = f * .85; c.drawImage(PIC.fly(), x - r, y - r, r * 2, r * 2); }
    c.globalAlpha = 1;
  };
  /* the fallen city: dandelion seeds drift over it, now and then an ivy leaf. The seeds glow a little in a low sun */
  Art.ruinAir = function (r, ox, oy, T) {
    const c = r.c, s = r.scale, W = r.W + 60, H = r.H + 60, wrap = (v, m) => ((v % m) + m) % m;
    for (let i = 0, n = r.calm ? 6 : 16; i < n; i++) { const leaf = i % 5 === 4, h = hash(i + 6), x = wrap(h * W + ox + T * s * (.14 + .1 * hash(i + 12)) + Math.sin(T * .6 + i * 2) * s * .35, W) - 30, y = wrap(hash(i + 52) * H + oy + T * s * (leaf ? .2 : -.05) + Math.sin(T * .5 + i * 3) * s * .4, H) - 30, z = s * (leaf ? .11 : .13) * (.8 + .5 * hash(i + 71)); c.save(); c.translate(x, y); c.globalAlpha = leaf ? .95 : .8; c.rotate(leaf ? T * (.4 + h) + i : Math.sin(T * .7 + i) * .4); if (leaf) c.scale(.35 + .65 * Math.abs(Math.cos(T * (.9 + h) + i)), 1); c.drawImage(leaf ? PIC.leaf(i) : PIC.seed(), -z, -z, z * 2, z * 2); c.restore(); }
  };
  /* the desert: a dry leaf or two rolling by on the warm wind */
  Art.sandAir = function (r, ox, oy, T) {
    const c = r.c, s = r.scale, W = r.W + 80, H = r.H + 80, wrap = (v, m) => ((v % m) + m) % m, n = r.calm ? 2 : 5;
    for (let i = 0; i < n; i++) { const h = hash(i + 4), x = wrap(h * W + ox + T * s * (.45 + .3 * hash(i + 11)) + Math.sin(T * .8 + i) * s * .3, W) - 40, y = wrap(hash(i + 50) * H + oy + Math.sin(T * .9 + i * 2) * s * .3 + T * s * .06, H) - 40, z = s * (.12 + .04 * hash(i + 70)), a = T * (.9 + h) + i * 2, f = .35 + .65 * Math.abs(Math.cos(T * (1.1 + h) + i)); c.save(); c.translate(x, y); c.rotate(a); c.scale(f, 1); c.drawImage(PIC.dry(i), -z, -z, z * 2, z * 2); c.restore(); }
  };
})();
