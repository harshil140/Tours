'use strict';
/* === attacks made of light === beams, flying shots and gusts from see-through sheets (tools/slice_attacks.py).
   Each one stands in for the older drawing of the same attack; the hits themselves are played by art-sheets.js. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, R = OMW.Renderer.prototype, rand = (a, b) => a + Math.random() * (b - a);
  /* name: [cell width, height (of 512), frames] */
  const SHOT = { fire: [415, 160, 6], gas: [415, 160, 6], frost: [328, 199, 5], soul: [410, 186, 5], wind: [433, 211, 7] };
  const img = n => Art.img(n);

  /* a stretch of beam laid from one point to another. `wide`: height of the painted row in pixels; the row (and the piece of it) changes `rate` times a second, or slides along by `flow` */
  R.strip = function (name, x1, y1, x2, y2, wide, T, o = {}) {
    const im = img('b_' + name); if (!im) return false;
    const c = this.c, len = Math.hypot(x2 - x1, y2 - y1); if (len < 1) return true;
    const W = im.naturalWidth, h = im.naturalHeight / 6, seed = o.seed || 0, n = Math.floor(T * (o.rate || 12) + seed * 7.3), need = Math.min(W, Math.max(24, len / wide * h)), room = W - need;
    const from = o.flow ? ((T * o.flow * h + seed * 131) % Math.max(1, room) + room) % Math.max(1, room) : Math.abs(Math.sin(n * 12.9898 + seed * 4.1) * 43758.5453) % 1 * room;
    c.save(); c.translate(x1, y1); c.rotate(Math.atan2(y2 - y1, x2 - x1)); if (n % 2 && !o.flow) c.scale(1, -1); c.globalAlpha *= o.a === undefined ? 1 : o.a;
    c.drawImage(im, from, (n % 6) * h, need, h, 0, -wide / 2, len, wide); c.restore(); return true;
  };

  /* ---------- lightning ---------- one unbroken beam of light: it leaps out of the coil, runs from foe to foe, and pulses of charge keep racing down it */
  const beams = R.drawBeams, HOP = .075;
  R.drawBeams = function (sim, run, X, Y, T) {
    if (!img('b_tesla')) return beams.apply(this, arguments);
    const c = this.c, s = this.scale, k = s / Art.TILE, latest = new Map(), clock = sim.active ? sim.time : T, lit = this._lit || (this._lit = new Map()), was = c.globalAlpha;
    for (const b of sim.beams) if (run.towers.includes(b.tower)) latest.set(b.tower, b);
    for (const b of latest.values()) {
      const t = b.tower; let on = lit.get(t.id); if (!on || clock - on.seen > .12 || clock < on.seen) lit.set(t.id, on = { from: clock }); on.seen = clock;
      const pts = [[X(t.x, t.y), Y(t.x, t.y) + Art.muzzle(t.type) * k]], nodes = b.nodes.filter(n => !n.e.dead); for (const n of nodes) pts.push([X(n.e.x, n.e.y), Y(n.e.x, n.e.y) - (n.e.def.fly ? 0 : 4 * k)]);
      const reach = (clock - on.from) / HOP, run_ = ((clock * 2.2 + t.id * .37) % 1) * (nodes.length + .6), big = t.type === 'overload' ? 1.25 : 1;
      c.save(); c.lineCap = 'round'; c.globalCompositeOperation = 'lighter'; this.blob(b.c, pts[0][0], pts[0][1], 11 * k * big, .45);
      nodes.forEach((n, i) => {
        const part = Math.min(1, reach - i); if (part <= 0) return; const [x, y] = pts[i], [ex, ey] = pts[i + 1], x2 = x + (ex - x) * part, y2 = y + (ey - y) * part, thin = Math.max(.55, 1 - i * .1) * big, beat = .88 + .12 * Math.sin(clock * 23 + i * 2 + t.id);
        /* the beam itself: a wide soft halo, the colour, a white heart */
        c.globalCompositeOperation = 'lighter'; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2);
        for (const [w, col, al] of [[.24, b.c, .09], [.12, b.c, .2], [.05, b.c, .6], [.018, '#ffffff', .8]]) { c.globalAlpha = was * al * beat; c.strokeStyle = col; c.lineWidth = s * w * thin; c.stroke(); }
        c.globalAlpha = was;
        /* and fine lightning crawling along it */
        this.strip('tesla', x, y, x2, y2, s * .8 * thin, clock, { rate: 14, seed: t.id + i, a: .95 });
        const u = run_ - i; if (part === 1 && u > 0 && u < 1) { const px = x + (ex - x) * u, py = y + (ey - y) * u, back = Math.max(0, u - .22), g = c.createLinearGradient(x + (ex - x) * back, y + (ey - y) * back, px, py + .01); g.addColorStop(0, '#ffffff00'); g.addColorStop(1, '#ffffff'); c.globalCompositeOperation = 'lighter'; c.strokeStyle = g; c.lineWidth = s * .055 * thin; c.beginPath(); c.moveTo(x + (ex - x) * back, y + (ey - y) * back); c.lineTo(px, py); c.stroke(); this.blob('#ffffff', px, py, s * .11 * thin, .75); }
        if (part === 1) { this.blob(b.c, ex, ey, (n.crit ? 15 : 10) * k, .32); const at = this._zap || (this._zap = new WeakMap()); if (!(this.time - at.get(n.e) < .42) && this.playSheet) { at.set(n.e, this.time); this.playSheet('zap', n.e.x, n.e.y, n.crit ? 1.5 : 1.1, .42, { dy: .2 }); } }
        else this.blob('#ffffff', x2, y2, s * .16, .9);
      });
      c.restore();
    }
  };

  /* ---------- sunbeams and gusts ---------- */
  const strike = R.strikeFx;
  R.strikeFx = function (f) {
    if (f.k === 'ray' && img('b_sun')) {
      const l = this.rays || (this.rays = []); if (l.length < 60) l.push({ x: f.x, y: f.y, x2: f.x2, y2: f.y2, w: f.w, cold: f.c === '#bff4ff', hot: f.c === '#ffa632', mz: f.mz === undefined ? -19 : f.mz, life: f.life + .05, t: 0 });
      if (Math.random() < .3) this.playSheet('sun', f.x2, f.y2, .8 + f.w * .7, .6, { dy: .2 }); return;
    }
    if (f.k === 'storm' && img('b_tesla')) { const l = this.forks || (this.forks = []); if (l.length < 16) l.push({ x: f.x, y: f.y, t: 0, life: .42, a: Math.random() * 9 }); return; }
    return strike.apply(this, arguments);
  };
  const tendril = R.drawTendril;
  R.drawTendril = function (x1, y1, x2, y2, color, k, T) {
    const c = this.c; if (!img('b_drain')) return tendril.apply(this, arguments);
    c.save(); this.strip('drain', x1, y1, x2, y2, this.scale * .95, T, { rate: 8, flow: 9, a: Math.min(1, k * 1.7) }); c.globalCompositeOperation = 'lighter'; this.strip('drain', x1, y1, x2, y2, this.scale * .7, T, { rate: 7, flow: 13, seed: 3, a: Math.min(1, k * 1.7) * .6 }); c.restore();
  };

  /* ---------- in flight ---------- how each tower strikes decides what is drawn:
       lobbed    Mortar, Golden Cannon             a round shot on a high curve, its shadow below, smoke behind
       straight  Ballista, Venom, Bone, Crypt      an arrow of its own kind (R.arrow) or a shard (CUT) on a flat line from the muzzle
       breath    Frost                             a burst of cold that pours out along the line
       jet       Inferno, Plaguefire, Cyclone         one unbroken stream of fire from the first foe to the last (R.drawJets)
       coin      Midas                             a coin turning over in the air
       beam      Tesla, Overload (drawBeams), Sun Mirror, Prism (rays), Parasite (tendril)
       around    Gale, Chronos, Thunderstorm       gusts, rings and bolts from above, drawn elsewhere
     CUT: [facets from light to deep, length and width in tiles, sheet round it, its length, its strength] */
  const CUT = {
    venom: [['#c9f58a', '#4fae3a', '#1f7030', '#0b3a1c'], 1.05, .27],
    plaguecrypt: [['#eefac0', '#9cc85c', '#4a7434', '#1e3a1e'], .8, .2, 'soul', 1.2, .4],
    bone: [['#fffbec', '#d9cda8', '#94845f', '#4d4260'], .8, .2, 'soul', 1.2, .6]
  }, cut = {};
  /* a long crystal with its tip to the right: four facets, light from above, a bright ridge, and the rear melting away */
  const gem = name => {
    if (cut[name]) return cut[name]; const v = document.createElement('canvas'), g = v.getContext('2d'), [hi, mid, low, deep] = CUT[name][0]; v.width = 256; v.height = 80;
    const face = (pts, from, to, a) => { const q = g.createLinearGradient(0, 0, 256, 0); q.addColorStop(0, from + '00'); q.addColorStop(.3, from + 'b0'); q.addColorStop(.62, to + a); q.addColorStop(1, to + a); g.fillStyle = q; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); };
    const T = [252, 40], U = [176, 8], D = [160, 72], B = [2, 44], M = [150, 36];
    face([B, U, T, D], deep, deep, 'f0');                              /* a dark body keeps it readable on snow and sand */
    face([[14, 42], [174, 13], [244, 39], M], low, mid, 'ec'); face([[90, 29], [174, 13], [212, 27], M], mid, hi, 'c8');
    face([[14, 45], M, [244, 41], [161, 66]], deep, low, 'ec'); face([[110, 57], M, [196, 40], [161, 66]], low, mid, '90');
    const e = g.createLinearGradient(20, 0, 250, 0); e.addColorStop(0, hi + '00'); e.addColorStop(.6, hi + 'd0'); e.addColorStop(1, hi); g.strokeStyle = e; g.lineWidth = 2.2; g.lineJoin = 'round'; g.beginPath(); g.moveTo(20, 42); g.lineTo(150, 36); g.lineTo(247, 40); g.stroke(); g.lineWidth = 1.6; g.beginPath(); g.moveTo(40, 38); g.lineTo(175, 12); g.lineTo(247, 39); g.stroke();
    return (cut[name] = v);
  };
  R.shard = function (name, x, y, a, T, seed, grow) {
    const d = CUT[name], im = gem(name), c = this.c, s = this.scale, L = d[1] * s, H = d[2] * s, base = c.globalAlpha, col = d[0][1];
    if (d[3]) this.dart(d[3], x, y, a, d[4] * s, T * 15 + seed, .93, d[5], grow);
    c.save(); c.translate(x, y); c.rotate(a);
    /* its wake: a straight, fading streak and a few splinters */
    c.save(); c.globalCompositeOperation = 'lighter'; this.blob(col, -L * .3, 0, H * 1.5, .3); c.restore();
    const w = c.createLinearGradient(-L * 2 * grow, 0, -L * .4, 0); w.addColorStop(0, col + '00'); w.addColorStop(1, col + '78'); c.fillStyle = w; c.beginPath(); c.moveTo(-L * 2 * grow, 0); c.lineTo(-L * .4, -H * .3); c.lineTo(-L * .4, H * .3); c.closePath(); c.fill();
    for (let i = 0; i < 3; i++) { const q = (T * 3.1 + i / 3 + seed * .37) % 1, z = 1 - q * .7; c.globalAlpha = base * (1 - q) * .8; c.drawImage(im, -L * (.75 + q * .95), (i - 1) * H * (.34 + q * .5) - H * .14 * z, L * .3 * z, H * .28 * z); }
    c.globalAlpha = base; c.drawImage(im, -L, -H / 2, L, H); c.restore();
  };
  /* ---------- the ballista's arrows ---------- every one is a thing of its own, not one arrow in five colours:
     plain   a slender ash shaft, a narrow steel leaf, brass bands, low swept feathers
     fire    a charred shaft, the head wrapped in burning cloth, flames streaming back
     frost   one long lance of ice with splinters for feathers, powder snow behind it
     storm   a dark rod wound with coils, a two-pronged fork for a head, a spark running along it
     venom   a barbed snake-green head with a glass bulb of poison behind it, dripping */
  const quiver = {}, LONG = { ballista: 1.02, dragonbow: 1.05, winterbow: 1.12, stormlance: 1.08, serpentbow: 1.05 };
  const arrowOf = type => {
    if (quiver[type]) return quiver[type]; const v = document.createElement('canvas'), g = v.getContext('2d'), Y0 = 40; v.width = 512; v.height = 80; g.lineCap = 'round'; g.lineJoin = 'round';
    const bar = (x0, x1, y, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); };
    const poly = (pts, col, line) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); if (line) { g.strokeStyle = line; g.lineWidth = 5; g.stroke(); } g.fillStyle = col; g.fill(); };
    const vane = (m, col, out) => { g.fillStyle = col; g.beginPath(); g.moveTo(128, Y0); g.quadraticCurveTo(84, Y0 + m * 9, 46, Y0 + m * out); g.lineTo(18, Y0 + m * (out - 2)); g.lineTo(34, Y0); g.closePath(); g.fill(); g.strokeStyle = '#1a121088'; g.lineWidth = 1.6; g.stroke(); };
    const shaft = (to, wood, lit, f1, f2, out = 19) => { bar(22, to, Y0, 13, '#120c0a'); if (f1) { vane(-1, f1, out); vane(1, f2, out); } bar(22, to, Y0, 8.5, wood); bar(30, to - 2, Y0 - 2, 3, lit); if (f1) bar(30, 126, Y0, 3.2, f1); };
    if (type === 'dragonbow') {
      shaft(400, '#3a2018', '#8a4a2c', '#e0542a', '#8a1f16', 21); bar(404, 470, Y0, 27, '#1c0c08'); bar(404, 468, Y0, 21, '#a83a14'); bar(410, 470, Y0 - 1, 13, '#ff8a24'); bar(424, 474, Y0 - 1, 6, '#ffe79a');
      for (const x of [398, 418, 438]) { g.strokeStyle = '#3a140a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, Y0 - 12); g.lineTo(x + 9, Y0 + 12); g.stroke(); } poly([[470, Y0 - 10], [510, Y0], [470, Y0 + 10]], '#ffd27a', '#4a1a0a');
    } else if (type === 'winterbow') {
      poly([[20, Y0], [150, Y0 - 9], [380, Y0 - 13], [430, Y0 - 21], [510, Y0], [420, Y0 + 19], [360, Y0 + 11], [150, Y0 + 8]], '#5aa8d8', '#163a5a'); poly([[20, Y0], [150, Y0 - 9], [380, Y0 - 13], [430, Y0 - 21], [510, Y0], [380, Y0 - 1]], '#c4ecff'); poly([[160, Y0 - 7], [380, Y0 - 11], [428, Y0 - 17], [470, Y0 - 8], [360, Y0 - 5]], '#ffffff');
      for (const [x, m, l] of [[40, -1, 74], [84, -1, 60], [54, 1, 70], [100, 1, 52]]) poly([[x + 44, Y0 + m * 5], [x + 26, Y0 + m * 15], [x + 44 - l, Y0 + m * 29], [x + 12, Y0 + m * 6]], m < 0 ? '#e4f8ff' : '#84c4ea', '#1c4a6e');
      for (const x of [210, 268, 322]) { g.strokeStyle = '#ffffffb0'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, Y0 - 10); g.lineTo(x + 18, Y0 + 9); g.stroke(); }
    } else if (type === 'stormlance') {
      shaft(420, '#2a2648', '#7a6cc0'); for (const m of [-1, 1]) { poly([[60, Y0 + m * 4], [34, Y0 + m * 22], [6, Y0 + m * 22], [28, Y0 + m * 4]], m < 0 ? '#e0a83a' : '#9a6a1c', '#1a1024'); }
      for (let x = 230; x < 400; x += 17) { bar(x, x + 7, Y0, 25, '#241a10'); bar(x + 1, x + 6, Y0, 20, '#d89a4a'); bar(x + 2, x + 5, Y0 - 5, 6, '#ffe0a0'); }
      for (const m of [-1, 1]) { poly([[404, Y0], [420, Y0 + m * 22], [462, Y0 + m * 20], [510, Y0 + m * 11], [456, Y0 + m * 9], [436, Y0 + m * 2]], m < 0 ? '#e8e0ff' : '#8f7ad8', '#17122c'); } bar(420, 436, Y0, 12, '#c8b4ff');
    } else if (type === 'serpentbow') {
      shaft(438, '#33401e', '#8aa04a', '#a8c84a', '#4a6a22', 22); g.fillStyle = '#10200c'; g.beginPath(); g.ellipse(372, Y0, 38, 21, 0, 0, 7); g.fill(); let q = g.createRadialGradient(364, Y0 - 7, 2, 372, Y0, 34); q.addColorStop(0, '#f2ffb0'); q.addColorStop(.35, '#a8f03a'); q.addColorStop(1, '#2c7a1c'); g.fillStyle = q; g.beginPath(); g.ellipse(372, Y0, 33, 16, 0, 0, 7); g.fill(); for (const x of [334, 410]) bar(x, x, Y0 - 9, 8, '#c89a3a'), bar(x, x, Y0 + 9, 8, '#8a641c');
      for (const m of [-1, 1]) poly([[510, Y0], [452, Y0 + m * 13], [404, Y0 + m * 31], [432, Y0 + m * 11], [420, Y0]], m < 0 ? '#e4ecc0' : '#7e9a4a', '#142010'); bar(436, 490, Y0 - 1, 3, '#fbffe0');
    } else {
      shaft(430, '#6b4426', '#c99a63', '#f2ead6', '#b9ab8c'); for (const x of [136, 412]) bar(x, x + 9, Y0, 11, '#d8a93c');
      poly([[414, Y0], [446, Y0 - 15], [511, Y0], [446, Y0 + 15]], '#12151a'); poly([[420, Y0], [447, Y0 - 11.5], [505, Y0]], '#b8c2cc'); poly([[420, Y0], [447, Y0 + 11.5], [505, Y0]], '#55606c'); poly([[430, Y0 - 1.5], [448, Y0 - 9.5], [496, Y0 - 1]], '#ffffff');
    }
    return (quiver[type] = v);
  };
  const TRAIL = { ballista: ['#efe6d2', 1.6, '38'], dragonbow: ['#ff7a1f', 1.9, '60'], winterbow: ['#bfeaff', 2, '70'], stormlance: ['#a88cff', 2, '58'], serpentbow: ['#8fd83a', 1.8, '50'] };
  R.arrow = function (type, x, y, a, T, seed, grow, side) {
    const c = this.c, s = this.scale, L = LONG[type] * s * (side ? .86 : 1), H = L * 80 / 512, base = c.globalAlpha, [col, far, faint] = TRAIL[type], blob = (col, x, y, r, a) => { this.blob(col, x, y, r, a); };
    c.save(); c.translate(x, y); c.rotate(a);
    const from = -L * far * grow, w = c.createLinearGradient(from, 0, -L * .5, 0); w.addColorStop(0, col + '00'); w.addColorStop(.7, col + faint); w.addColorStop(1, col + '00'); c.fillStyle = w; c.beginPath(); c.moveTo(from, 0); c.lineTo(-L * .5, -H * .16); c.lineTo(-L * .5, H * .16); c.closePath(); c.fill();
    if (type === 'winterbow') { /* powder snow that hangs back and sinks */
      for (let i = 0; i < 6; i++) { const q = (T * 2.2 + i / 6 + seed * .17) % 1; c.fillStyle = `rgba(240,250,255,${base * (1 - q) * .85})`; c.beginPath(); c.arc(-L * (.7 + q * .9), Math.sin(i * 2.4) * H * (.15 + q * .45), s * .022 * (1.3 - q), 0, 7); c.fill(); } }
    if (type === 'serpentbow') /* drops that fall off, whichever way it flies */
      for (let i = 0; i < 4; i++) { const q = (T * 1.9 + i / 4 + seed * .21) % 1, d = q * q * s * .22; c.fillStyle = i % 2 ? `rgba(168,240,58,${base * (1 - q)})` : `rgba(70,150,40,${base * (1 - q)})`; c.beginPath(); c.arc(-L * (.32 + q * .8) + Math.sin(a) * d, Math.cos(a) * d, s * .026 * (1.2 - q * .6), 0, 7); c.fill(); }
    c.imageSmoothingQuality = 'high'; c.globalAlpha = base; c.drawImage(arrowOf(type), -L, -H / 2, L, H);
    if (type === 'dragonbow') { /* flames licking back from the head */
      c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const q = (T * 4 + i / 6 + seed * .13) % 1; blob(q < .3 ? '#ffd86a' : q < .65 ? '#ff8a24' : '#d83a10', -L * (.06 + q * .62), Math.sin(T * 17 + i * 2.1) * H * .16 * (.4 + q), H * (.62 - q * .34), .62 * (1 - q)); } }
    else if (type === 'stormlance') { /* one thin spark along the rod */
      c.globalCompositeOperation = 'lighter'; const n = Math.floor(T * 14) + seed; c.strokeStyle = '#d8ccff'; c.lineWidth = Math.max(.6, s * .014); c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= 9; i++) { const q = i / 9, z = i && i < 9 ? Math.sin(n * 12.9898 + i * 78.233) * H * .42 : 0; c[i ? 'lineTo' : 'moveTo'](-L * (.02 + q * .86), z); } c.stroke(); blob('#a88cff', -L * .06, 0, H * .8, .4); }
    else if (type !== 'ballista') { c.globalCompositeOperation = 'lighter'; blob(col, -L * (type === 'serpentbow' ? .27 : .1), 0, H * .7, .34); }
    c.restore(); c.globalAlpha = base;
  };
  R.dart = function (name, x, y, a, wide, f, head, alpha, stretch) {
    const im = img('q_' + name), m = SHOT[name]; if (!im || !m) return; const c = this.c, iw = im.naturalWidth / m[2], h = wide * m[1] / m[0];
    c.save(); c.translate(x, y); c.rotate(a); c.scale(stretch || 1, Math.cos(a) < 0 ? -1 : 1); c.globalAlpha *= alpha; c.drawImage(im, iw * (Math.floor(f) % m[2]), 0, iw, im.naturalHeight, -wide * head, -h / 2, wide, h); c.restore();
  };
  const THROWN = { mortar: 1, midas: 1, frost: 1, flame: 1, plaguefire: 1 }, BREATH = { flame: ['fire', '#ff7a2a'], plaguefire: ['gas', '#3f9a34'], cyclone: ['fire', '#ff9a4a'], blizzard: ['cold', '#9fe0ff'] }, SHEET = { blizzard: 'frost' };
  /* a cannonball: up, over and down, growing a little as it nears the eye at the top; the shadow keeps to the ground and tightens where it will land */
  R.lob = function (x0, y0, tx, ty, q, whole, gold, gx, gy, T, seed) {
    const c = this.c, s = this.scale, high = s * (.85 + whole * .26), at = u => [x0 + (tx - x0) * u, y0 + (ty - y0) * u - 4 * u * (1 - u) * high], up = 4 * q * (1 - q), [x, y] = at(q), r = s * (gold ? .17 : .145) * (1 + up * .28), base = c.globalAlpha;
    c.fillStyle = `rgba(10,8,14,${.42 - up * .2})`; c.beginPath(); c.ellipse(gx, gy, s * (.13 + up * .09), s * (.065 + up * .045), 0, 0, Math.PI * 2); c.fill();
    for (let i = 7; i > 0; i--) { const u = q - i * .042; if (u <= .01) continue; const [px, py] = at(u); if (gold) { c.save(); c.globalCompositeOperation = 'lighter'; this.blob('#ffc040', px, py, s * (.17 - i * .015), .42 - i * .05); c.restore(); } else Art.smoke(c, px, py - i * s * .012, s * (.09 + i * .017), i < 3 ? '#8a6a58' : '#6e6864', .66 - i * .075, i * 1.7 + seed); }
    c.save(); c.globalCompositeOperation = 'lighter'; this.blob(gold ? '#ffd970' : '#ff7a2a', x, y, r * 1.9, .4); c.restore(); c.globalAlpha = base; Art.shot(c, x, y, r, gold);
  };
  /* a mortar shell: straight up out of its own tube, high over the land on a true parabola, and steeply down. A tongue of flame and slow smoke stay behind at the mouth */
  R.mortar = function (p, X, Y, T, seed) {
    const c = this.c, s = this.scale, k = s / Art.TILE, t = p.tower, tubes = Art.tubes(t.type, Art.stage.of(t.type, t.a, t.b, t.emp)), n = p.tube % tubes.at.length, o = tubes.at[tubes.at.length - 1 - n], cx = X(t.x, t.y), cy = Y(t.x, t.y);
    if (p._at === undefined) { p._at = T; const m = this._tubes || (this._tubes = new Map()); let l = m.get(t.id); if (!l) m.set(t.id, l = []); l[tubes.at.length - 1 - n] = T; }
    const x0 = cx + o.x * k, y0 = cy + o.mouth * k, tx = X(p.tx, p.ty), ty = Y(p.tx, p.ty), q = Math.min(1, p.t / p.flight), far = Math.hypot(p.tx - t.x, p.ty - t.y), high = s * (1.35 + far * .3), up = 4 * q * (1 - q), at = u => [x0 + (tx - x0) * u, y0 + (ty - y0) * u - 4 * u * (1 - u) * high], base = c.globalAlpha, age = p.t, gold = t.type === 'goldcannon', ammo = Art.AMMO[(OMW.TOWERS[t.type].ex || {}).ground], cold = ammo === Art.AMMO.frost;
    if (this.seen(x0, y0, s * 2)) {
      if (age < .13) { const f = 1 - age / .13; c.save(); c.globalCompositeOperation = 'lighter'; this.blob(ammo ? ammo.flash[0] : '#ff9a3a', x0, y0 - s * .1, s * .3 * (.6 + f * .4), .55 * f); this.blob(ammo ? ammo.flash[1] : '#fff0c8', x0, y0 - s * .05, s * .13, .8 * f); c.restore(); }
      for (let i = 0, few = this.crowd > .5 ? 2 : 4; i < few; i++) { const g = age - i * .05; if (g <= 0) continue; const f = g / (.95 - i * .05); if (f >= 1) continue; Art.smoke(c, x0 + Math.sin(i * 2.4 + seed + n) * s * (.03 + f * .15), y0 - s * (.06 + .5 * Math.sqrt(f) * (1 - i * .13)), s * (.07 + f * .13), ammo ? ammo.smoke[i % 2] : i % 2 ? '#d8d2c8' : '#c0b8ac', .5 * (1 - f) * (1 - f), i * 1.7 + seed + f * .6); }
    }
    const [x, y] = at(q), r = Math.min(s * (p.side ? .08 : .096) * (gold ? 1.15 : 1), k * tubes.w * .3 + s * q * .4) * (1 + up * .22), gx = X(t.x + (p.tx - t.x) * q, t.y + (p.ty - t.y) * q), gy = Y(t.x + (p.tx - t.x) * q, t.y + (p.ty - t.y) * q);
    if (q > .12) { c.fillStyle = `rgba(10,8,14,${(.4 - up * .22) * Math.min(1, (q - .12) * 6)})`; c.beginPath(); c.ellipse(gx, gy, s * (.1 + up * .06), s * (.05 + up * .03), 0, 0, Math.PI * 2); c.fill(); }
    for (let i = this.crowd > .5 ? 4 : 7; i > 0; i--) { const u = q - i * .026; if (u <= .02) continue; const [px, py] = at(u); if (gold) { c.save(); c.globalCompositeOperation = 'lighter'; this.blob('#ffc040', px, py, s * (.13 - i * .012), .4 - i * .045); c.restore(); } else Art.smoke(c, px, py, s * (.05 + i * .011), ammo ? ammo.trail[i < 3 ? 0 : 1] : i < 3 ? '#8a7a6c' : '#8c8680', .5 - i * .06, i * 1.7 + seed); }
    c.save(); c.globalCompositeOperation = 'lighter'; if (ammo && ammo.glow) for (let i = 4; i > 0; i--) { const u = q - i * .02; if (u > .02) { const [px, py] = at(u); this.blob(ammo.glow, px, py, r * (1.8 - i * .25), .4 - i * .07); } } this.blob(ammo ? ammo.halo : gold ? '#ffd970' : '#ff7a2a', x, y, r * (ammo ? ammo.wide : 1.7), ammo ? ammo.a : .3); c.restore(); c.globalAlpha = base; if (ammo) ammo.draw(c, x, y, r, T * 5 + seed); else Art.shot(c, x, y, r, gold);
    if (cold && !this.calm && Math.random() < .35) this.snow('flake', t.x + (p.tx - t.x) * q, t.y + (p.ty - t.y) * q, { z: Math.max(0, (gy - y) / s), vz: -.2, g: .8, s: .09, life: .7, a: .9 });
  };
  /* fire poured along the line: small and tight at the muzzle, broad at the end */
  R.breath = function (kind, x0, y0, tx, ty, a, q, whole, T, seed) {
    const c = this.c, s = this.scale, [sheet, glow] = BREATH[kind], far = Math.hypot(tx - x0, ty - y0) / s;
    for (let i = 4; i >= 0; i--) { const u = q - i * .17; if (u <= 0) continue; const x = x0 + (tx - x0) * u, y = y0 + (ty - y0) * u, wide = s * Math.min(.8 + u * .95, .5 + far * u); c.save(); c.globalCompositeOperation = 'lighter'; this.blob(glow, x, y, s * (.14 + u * .2), .3); c.restore(); this.dart(sheet, x, y, a + Math.sin(T * 13 + i * 2 + seed) * .05, wide, T * 18 + i * 2 + seed, .9, 1 - i * .1, 1.05); }
  };
  /* the jet of fire: lit as long as the tower finds something to burn. It leaps out, follows its foe, swings over to the next one, and when all is done lets go of the brazier and burns out.
     Sheets: tools/make_jets.py, 16 pictures that loop. The rules know nothing of it: they deal their hits as before and only note whom the tower is after (`_aim`, `_shot`, `_pause` in sim.rt) */
  R.jets = true; const JW = 512, JH = 192;
  R.drawJets = function (sim, run, X, Y) {
    const c = this.c, s = this.scale, k = s / Art.TILE, now = this.time, jets = this._jets || (this._jets = new Map()), dt = Math.max(0, Math.min(.05, now - (this._jetAt === undefined ? now : this._jetAt))); this._jetAt = now;
    for (const t of run.towers) {
      const kind = t.type === 'cyclone' || t.type === 'blizzard' ? t.type : (OMW.TOWERS[t.type] || {}).kind, im = BREATH[kind] && img('j_' + (SHEET[kind] || kind)); if (!im) continue;
      const r = sim.rt(t), e = r._aim, since = sim.time - r._shot; let j = jets.get(t.id);
      const lit = sim.active && e && since >= 0 && since < r._pause * 1.25 + .12 && !(e.dead && since > r._pause + .05);
      if (!j) { if (!lit) continue; jets.set(t.id, j = { grow: 0, gone: 0, a: null, d: 1, n: (t.id * 5) % 16 }); }
      if (e && !(e.dead && j.a !== null)) { const dx = e.x - t.x, dy = e.y - t.y, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy); if (j.a === null) { j.a = a; j.d = d; } const turn = ((a - j.a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI, q = 1 - Math.exp(-dt * 10); j.a += turn * q; j.d += (d - j.d) * q; }
      if (lit) { if (j.gone > 0) { j.gone = 0; j.grow = .35; } j.grow = Math.min(1, j.grow + dt / .24); } else { j.gone += dt / .3; if (j.gone >= 1) { jets.delete(t.id); continue; } }
      if (kind === 'blizzard' && !this.calm && Math.random() < .5) { const a = Math.random() * 6.28, d = .4 + Math.random() * 1.8; this.snow(Math.random() < .3 ? 'puff' : 'flake', t.x + Math.cos(a) * d, t.y + Math.sin(a) * d * .8, { vx: -Math.sin(a) * 1.9, vy: Math.cos(a) * 1.3, z: .15 + Math.random() * .7, vz: .1, s: .1 + Math.random() * .12, life: .9, a: .85 }); }
      if (kind === 'cyclone' || kind === 'blizzard') { /* no aim: three tongues of burning wind wheel slowly round the tower */
        const x0 = X(t.x, t.y), y0 = Y(t.x, t.y) - 4 * k; if (!this.seen(x0, y0, s * 3)) continue; const keep = (1 - j.gone) * j.grow, len = s * 1.95 * (.4 + .6 * keep), wide = s * 1.4;
        c.save(); c.translate(x0, y0); c.scale(1, .68); c.globalAlpha = .72 * keep; for (let i = 0; i < 3; i++) { const f = (Math.floor(now * 22) + i * 5 + j.n) % 16; c.save(); c.rotate(now * 1.5 + i * Math.PI * 2 / 3); c.translate(s * .3, 0); c.rotate(.55); c.drawImage(im, (f % 4) * JW, (f >> 2) * JH, JW, JH, 0, -wide / 2, len, wide); c.restore(); } c.restore(); continue;
      }
      const ex = t.x + Math.cos(j.a) * j.d, ey = t.y + Math.sin(j.a) * j.d, x0 = X(t.x, t.y), y0 = Y(t.x, t.y) + Art.muzzle(t.type) * k, x1 = X(ex, ey), y1 = Y(ex, ey) - 3 * k; if (Math.max(x0, x1) < -s || Math.min(x0, x1) > this.W + s || Math.max(y0, y1) < -s || Math.min(y0, y1) > this.H + s) continue;
      const a = Math.atan2(y1 - y0, x1 - x0), whole = Math.hypot(x1 - x0, y1 - y0) + s * .42, len = whole * (.25 + .75 * j.grow), wide = Math.min(s * 1.5, s * .62 + len * .3) * (kind === 'plaguefire' ? 1.1 : 1), f = (Math.floor(now * 26) + j.n) % 16, out = j.gone, keep = 1 - out * out, glow = BREATH[kind][1];
      c.save(); c.globalCompositeOperation = 'lighter'; this.blob(glow, x1, y1 + s * .1, s * .6, .16 * keep * j.grow); this.blob(glow, x0, y0, s * .24, .3 * keep); c.globalCompositeOperation = 'source-over';
      c.translate(x0, y0); c.rotate(a); c.globalAlpha = keep * .95; /* dying: the near end lets go first */ const cut = out * .7;
      c.drawImage(im, (f % 4) * JW + cut * JW, (f >> 2) * JH, JW * (1 - cut), JH, len * cut, -wide / 2, len * (1 - cut), wide); c.restore();
    }
    if (jets.size) for (const id of jets.keys()) if (!run.towers.some(t => t.id === id)) jets.delete(id);
  };
  R.coin = function (x, y, a, T, seed) {
    const c = this.c, s = this.scale, r = s * .135, turn = Math.cos(T * 15 + seed), w = Math.max(.16, Math.abs(turn)), dx = Math.cos(a), dy = Math.sin(a), g = c.createLinearGradient(x - dx * s * .9, y - dy * s * .9, x, y);
    g.addColorStop(0, '#ffd24a00'); g.addColorStop(1, '#ffd24a88'); c.fillStyle = g; c.beginPath(); c.moveTo(x - dx * s * .9, y - dy * s * .9); c.lineTo(x - dy * r * .55, y + dx * r * .55); c.lineTo(x + dy * r * .55, y - dx * r * .55); c.closePath(); c.fill();
    c.save(); c.translate(x, y); c.rotate(.35); c.fillStyle = '#6a4206'; c.beginPath(); c.ellipse(r * .16, 0, r * w, r, 0, 0, Math.PI * 2); c.fill();
    const f = c.createLinearGradient(-r * w, -r, r * w, r); f.addColorStop(0, '#fff4b8'); f.addColorStop(.45, '#f2be34'); f.addColorStop(1, '#a8700e'); c.fillStyle = f; c.beginPath(); c.ellipse(0, 0, r * w, r, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#8a5a0a'; c.lineWidth = Math.max(.7, r * .1); c.beginPath(); c.ellipse(0, 0, r * w * .7, r * .7, 0, 0, Math.PI * 2); c.stroke(); c.restore();
    if (w > .9) { c.save(); c.globalCompositeOperation = 'lighter'; this.blob('#fff2b0', x - r * .3, y - r * .3, r * 1.2, .7); c.restore(); }
  };
  const shots = R.drawShots;
  R.drawShots = function (sim, X, Y, T) {
    const rest = Object.create(sim), mine = []; rest.shots = sim.shots.filter(p => { if (p.kind === 'bolt' || CUT[p.kind] || THROWN[p.kind]) { mine.push(p); return false; } return true; });
    const c = this.c, s = this.scale, dt = Math.max(0, Math.min(.05, T - (this._attAt === undefined ? T : this._attAt))); this._attAt = T;
    for (const p of this.rays || []) {
      p.t += dt; const q = p.t / p.life; if (q >= 1) continue; const x = X(p.x, p.y), y = Y(p.x, p.y) + p.mz * s / Art.TILE, tx = X(p.x2, p.y2), ty = Y(p.x2, p.y2), a = Math.min(1, (1 - q) * 3) * (.5 + .4 * p.w), n = p.cold ? 'prism' : 'sun';
      c.save(); this.strip(n, x, y, tx, ty, s * (.42 + .5 * p.w), T, { rate: 9, flow: 1.4, seed: p.x + p.x2, a: a * .8 }); c.globalCompositeOperation = 'lighter'; this.strip(n, x, y, tx, ty, s * (.24 + .3 * p.w), T, { rate: 9, flow: 2.2, a: a * .6 }); this.blob(p.cold ? '#bff4ff' : p.hot ? '#ff7a1f' : '#ffdf8a', tx, ty, s * (.2 + .2 * p.w) * (p.hot ? 1.5 : 1), (p.hot ? .55 : .35) * a); if (p.hot) for (let i = 1; i < 6; i++) this.blob('#ff6a1a', x + (tx - x) * i / 6, y + (ty - y) * i / 6, s * (.2 + .22 * p.w), .22 * a); this.blob('#fff3cc', x, y, s * .16, .5 * a); c.restore();
    }
    if (this.rays) this.rays = this.rays.filter(p => p.t < p.life);
    for (const b of this.forks || []) { /* a dark wisp of cloud, and lightning straight down out of it */
      b.t += dt; const q = b.t / b.life; if (q >= 1) continue; const x = X(b.x, b.y), y = Y(b.x, b.y), up = s * 1.75;
      c.save(); c.globalAlpha = Math.min(1, q * 8) * (1 - q * q) * .55; for (const [dx, dy, r] of [[-.24, .04, .2], [0, -.06, .27], [.25, .03, .19]]) Art.smoke(c, x + dx * s, y - up + dy * s, r * s, '#4a5478', .8, b.a + dx * 9);
      c.globalAlpha = q < .7 ? 1 : (1 - q) / .3; this.strip('tesla', x, y - up, x, y, s * .8, T, { rate: 16, seed: b.a }); c.globalCompositeOperation = 'lighter'; this.strip('tesla', x + s * .06, y - up, x, y, s * .6, T, { rate: 13, seed: b.a + 3 }); this.blob('#b8c8ff', x, y - up, s * .3, .5 * (1 - q)); c.restore();
    }
    if (this.forks) this.forks = this.forks.filter(b => b.t < b.life);
    for (const p of mine) {
      const type = p.tower.type, x0 = X(p.tower.x, p.tower.y), y0 = Y(p.tower.x, p.tower.y) + Art.muzzle(type) * s / Art.TILE, tx = X(p.tx, p.ty), ty = Y(p.tx, p.ty);
      const whole = Math.hypot(p.tx - p.tower.x, p.ty - p.tower.y) || 1, q = 1 - Math.min(1, Math.hypot(p.tx - p.x, p.ty - p.y) / whole), x = x0 + (tx - x0) * q, y = y0 + (ty - y0) * q, a = Math.atan2(ty - y0, tx - x0), seed = p.tower.id * 3;
      if (p.kind === 'mortar' && Art.tubes(type)) { if (p.t >= 0) this.mortar(p, X, Y, T, seed); }
      else if (p.kind === 'mortar') this.lob(x0, y0, tx, ty, q, whole, type === 'goldcannon', X(p.x, p.y), Y(p.x, p.y), T, seed);
      else if (BREATH[p.kind]) { if (!img('j_' + p.kind)) this.breath(p.kind, x0, y0, tx, ty, a, q, whole, T, seed); }
      else if (p.kind === 'midas') this.coin(x, y, a, T, seed);
      else if (p.kind === 'frost') this.dart('frost', x, y, a, 1.35 * s, T * 12 + seed, .92, 1, Math.min(1, .35 + q * whole * 1.3)); /* the user prefers the painted ice and breath as it is */
      else if (p.kind === 'bolt') this.arrow(LONG[type] ? type : 'ballista', x, y, a, T, seed, Math.min(1, .3 + q * whole * 1.3), p.side);
      else this.shard(CUT[type] ? type : p.kind, x, y, a, T, seed, Math.min(1, .3 + q * whole * 1.3));
    }
    return shots.call(this, rest, X, Y, T);
  };
  const clear = R.clearFx; R.clearFx = function () { this._jets = this._tubes = null; this.rays = []; this.forks = []; this._lit = null; return clear.apply(this, arguments); };
})();
