'use strict';
/* === attack animations === the tower moves and flares when it attacks. Visual only. */
(function () {
  const TAU = Math.PI * 2, R = OMW.Renderer.prototype, Art = OMW.Art;
  /* height of each weapon above the middle of its tile, in board units */
  const MUZZLE = { ballista: 13, inferno: 16, frost: 19, venom: 14, tesla: 23, mortar: 20, chronos: 17, midas: 19, parasite: 16, reactor: 17, mirror: 19, gale: 18, bone: 18,
    plaguefire: 17, thunderstorm: 23, goldcannon: 21, frostmortar: 20, volcano: 20, plaguemortar: 20, blizzard: 18, sunlens: 20, eternity: 20, overload: 18, frozeninfection: 17, prism: 20, cyclone: 18, plaguecrypt: 18, dragonbow: 13, winterbow: 13, stormlance: 13, serpentbow: 13 };
  Art.muzzle = type => -((Art.muzzleOf && Art.muzzleOf(type)) || MUZZLE[type] || 14);
  /* how long one attack reads, in seconds */
  const DUR = 0.36;

  /* drawn around the weapon; p runs 0..1 through the attack, a is the screen angle to the target */
  const spark = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) { const q = i * TAU / 8, d = i % 2 ? r * .28 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * d, y + Math.sin(q) * d); } c.fill(); };
  const ring = (c, x, y, rx, ry, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.stroke(); };
  const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
  const FX = {
    ballista(R, c, p, a) {
      /* the string snaps and the bolt leaves a streak */
      c.strokeStyle = '#fff1d0'; c.lineCap = 'round';
      c.save(); c.rotate(a); c.lineWidth = 1.6;
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-2, s * (11 - p * 3)); c.quadraticCurveTo(4 + Math.sin(p * 30) * 3 * (1 - p), s * 4, 4, 0); c.stroke(); }
      c.lineWidth = 2.5 * (1 - p); c.beginPath(); c.moveTo(8, 0); c.lineTo(8 + 18 * p, 0); c.stroke(); c.restore();
    },
    inferno(R, c, p) {
      const h = 22 * Math.sin(Math.PI * Math.min(1, p * 1.2));
      for (const [col, w, k] of [['#e8381a', 8, 1], ['#ff9a1f', 5.5, .75], ['#ffe9a0', 3, .5]]) { c.fillStyle = col; c.beginPath(); c.moveTo(-w, 2); c.quadraticCurveTo(-w * 1.1, -h * k * .5, Math.sin(p * 25) * 2, -h * k); c.quadraticCurveTo(w * 1.1, -h * k * .5, w, 2); c.fill(); }
      for (let i = 0; i < 5; i++) dot(c, Math.sin(i * 7.3) * 9 * p, -h * .6 - i * 3 * p, 1.4 * (1 - p), '#ffd24a');
    },
    frost(R, c, p, a) { if (R.coldPuff) R.coldPuff(c, p, a); },
    venom(R, c, p) {
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 4.5, up = 4 * p * (1 - p) * (16 - Math.abs(i - 2) * 3); dot(c, x * (.4 + p), 2 - up, (2.8 - Math.abs(i - 2) * .5) * (1 - p * .5), i % 2 ? '#b8f86a' : '#6fbf3a'); }
      ring(c, 0, 3, 7 + 6 * p, 3 + 2 * p, '#b8f86a', 1.8 * (1 - p));
    },
    tesla(R, c, p) {
      c.strokeStyle = '#e6d6ff'; c.lineWidth = 1.3; c.beginPath();
      for (let i = 0; i < 4; i++) { let q = i * TAU / 4 + p * 9, x = Math.cos(q) * 6, y = Math.sin(q) * 6; c.moveTo(x, y); for (let j = 0; j < 2; j++) { q += (Math.random() - .5) * 1.4; const d = 10 + j * 5; c.lineTo(Math.cos(q) * d, Math.sin(q) * d); } }
      c.stroke(); dot(c, 0, 0, 5 * (1 - p), '#ffffff');
    },
    mortar(R, c, p, a, gold) {
      /* muzzle fireball, then a rolling ring of smoke */
      if (p < .4) { spark(c, 0, -4, 17 * (1 - p), gold ? '#ffe48a' : '#ff9a3a'); dot(c, 0, -4, 7 * (1 - p * 2), '#fff6d8'); }
      for (let i = 0; i < 7; i++) { const q = i * TAU / 7; Art.smoke(c, Math.cos(q) * (5 + 13 * p), -8 - 12 * p + Math.sin(q) * (3 + 5 * p), 5.5 * (1 - p * .5), gold ? '#d8c490' : '#9a94a8', 1 - p, q); }
    },
    frostmortar(R, c, p, a) { if (R.coldPuff) R.coldPuff(c, p, a); },
    goldcannon(R, c, p, a) { FX.mortar(R, c, p, a, true); for (let i = 0; i < 4; i++) dot(c, (i - 1.5) * 9 * p, -6 - 4 * p * (1 - p) * 24 + i * 2, 2, '#ffd24a'); },
    chronos(R, c, p) {
      const r = 9 + 9 * p; c.globalAlpha *= 1 - p; ring(c, 0, 0, r, r, '#6ef2d0', 1.8);
      c.beginPath(); for (let i = 0; i < 12; i++) { const q = i * TAU / 12; c.moveTo(Math.cos(q) * r * .78, Math.sin(q) * r * .78); c.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
      c.moveTo(0, 0); c.lineTo(Math.sin(-p * 8) * r * .7, -Math.cos(-p * 8) * r * .7); c.stroke();
    },
    midas(R, c, p) {
      for (let i = 0; i < 5; i++) { const q = -Math.PI * (.15 + i * .175), d = 6 + 13 * p; spark(c, Math.cos(q) * d, Math.sin(q) * d + 10 * p * p, 3.4 * (1 - p), '#ffe48a'); }
      spark(c, 0, 0, 9 * (1 - p), '#fff8d0');
    },
    parasite(R, c, p, a, ice) {
      /* feelers whip out towards the prey */
      const reach = 17 * Math.sin(Math.PI * p);
      c.lineCap = 'round';
      for (const s of [-1, 0, 1]) { const q = a + s * .55, x = Math.cos(q) * reach, y = Math.sin(q) * reach; c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(x * .4 - Math.sin(q) * s * 7, y * .4 + Math.cos(q) * s * 7, x, y); c.strokeStyle = ice ? '#1c2c5e' : '#4a1234'; c.lineWidth = 3.6; c.stroke(); c.strokeStyle = ice ? '#9fc0ff' : '#e0489c'; c.lineWidth = 1.8; c.stroke(); dot(c, x, y, 1.8, '#ffe0f0'); }
    },
    frozeninfection(R, c, p, a) { FX.parasite(R, c, p, a, true); ring(c, 0, 0, 4 + 14 * p, 4 + 14 * p, '#bfeeff', 1.8 * (1 - p)); },
    reactor(R, c, p) { for (let i = 0; i < 3; i++) { const q = Math.min(1, p + i * .18); ring(c, 0, 0, 7 + 13 * q, 3 + 6 * q, '#8fe0ff', 2.4 * (1 - q)); } dot(c, 0, 0, 6 * (1 - p), '#ffffff'); },
    overload(R, c, p) { FX.reactor(R, c, p); FX.tesla(R, c, p); },
    mirror(R, c, p, a, col) {
      const r = 20 * (1 - p); spark(c, 0, 0, r * .7, col || '#fff3b8');
      c.strokeStyle = col || '#ffd24a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.stroke(); dot(c, 0, 0, 3.5 * (1 - p), '#ffffff');
    },
    prism(R, c, p) { const r = 22 * (1 - p); ['#ff6a7a', '#ffd24a', '#8effa0', '#6ab8ff', '#c48aff'].forEach((col, i) => { const q = -Math.PI * (.1 + i * .2); c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(q) * r, Math.sin(q) * r); c.stroke(); }); spark(c, 0, 0, 8 * (1 - p), '#ffffff'); },
    gale(R, c, p, a, col) {
      c.strokeStyle = col || '#c8fff2'; c.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const q = p * 11 + i * TAU / 3, r = 9 + 9 * p; c.lineWidth = 2.4 * (1 - p); c.beginPath(); c.ellipse(0, 3 + i * 4, r, r * .35, 0, q, q + 2.2); c.stroke(); }
    },
    cyclone(R, c, p, a) { FX.gale(R, c, p, a, '#ffb05a'); FX.inferno(R, c, p); },
    bone(R, c, p, a, col) {
      /* a wisp of soul-light rises as it casts */
      const y = -4 - 14 * p, tone = col || '#d8ccff';
      c.globalAlpha *= 1 - p; for (let i = 5; i >= 0; i--) R.blob(i ? tone : '#ffffff', Math.sin(p * 9 - i * .8) * 2.4, y + i * 3.4, i ? 7 - i * .8 : 4, i ? .8 - i * .1 : 1);
      ring(c, 0, 4, 6 + 10 * p, 2.5 + 4 * p, tone, 1.8);
    },
    plaguecrypt(R, c, p, a) { FX.bone(R, c, p, a, '#b8f86a'); },
    plaguefire(R, c, p) { FX.venom(R, c, p); c.globalAlpha *= .85; const h = 18 * Math.sin(Math.PI * p); c.fillStyle = '#a8e82a'; c.beginPath(); c.moveTo(-6, 2); c.quadraticCurveTo(-5, -h * .6, 0, -h); c.quadraticCurveTo(5, -h * .6, 6, 2); c.fill(); },
    thunderstorm(R, c, p) {
      if (!(Art.img && Art.img('thunderstorm'))) for (const [x, y, r] of [[-7, -6, 5], [0, -9, 6.5], [7, -6, 5]]) dot(c, x, y, r * (1 - p * .5), '#56608a');
      if (p < .55) { c.strokeStyle = '#ffffff'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-2, -5); c.lineTo(3, 1); c.lineTo(-1, 2); c.lineTo(3, 10); c.stroke(); }
    }
  };
  /* weapon: [sheet, width in board units, how far below the muzzle it stands, light] */
  const SOFT = { inferno: ['burn', 34, 7, '#ff8a2a'], plaguefire: ['poison', 40, 8, '#8ad040'], venom: ['acid', 30, 2, '#4a9a30'], tesla: ['zap', 34, 0, '#b58cff'], overload: ['zap', 42, 0, '#d06bff'], thunderstorm: ['zap', 40, 0, '#9fb4ff'], mortar: ['chip', 46, -6, '#ff9a4a'], goldcannon: ['chip', 50, -6, '#ffc84a'],
    midas: ['gold', 34, 4, '#ffd24a'], mirror: ['sun', 26, 3, '#ffe27a'], prism: ['zap', 30, 0, '#bff4ff'], bone: ['magic', 26, 5, '#8a70d8'], parasite: ['magic', 28, 4, '#c0407c'], frozeninfection: ['magic', 28, 4, '#6a90e0'], plaguecrypt: ['poison', 40, 8, '#8ad040'] };
  /* casters swell, gunners kick back against their aim */
  const RECOIL = { ballista: 3.2, dragonbow: 3.2, winterbow: 3.2, stormlance: 3.2, serpentbow: 3.2, mortar: 2, goldcannon: 2.4, frostmortar: 2.2, volcano: 2.4, plaguemortar: 2.2 };
  const SPIN = { gale: 1, cyclone: 1, blizzard: 1 }, JET = { inferno: 1, plaguefire: 1, cyclone: 1, blizzard: 1 };

  const drawTowerAt = R.drawTowerAt;
  R.drawTowerAt = function (t, type, angle, anim, time, tier) {
    if (t.id === undefined) return drawTowerAt.call(this, t, type, angle, anim, time, tier);
    const map = this.attackAnim || (this.attackAnim = new Map());
    let s = map.get(t);
    if (!s) map.set(t, s = { anim: 0, at: -9, angle });
    /* the sim restarts its short timer on every attack */
    if (anim > s.anim + .001) { s.at = this.time; s.angle = angle; }
    s.anim = anim;
    const p = (this.time - s.at) / DUR, live = p >= 0 && p < 1;
    const c = this.c, k = this.scale / Art.TILE, px = this.sx(t.x, t.y), py = this.sy(t.x, t.y);
    const kick = live ? Math.sin(Math.PI * Math.min(1, p * 2.2)) * (p < .45 ? 1 : 0) : 0;
    let dx = 0, dy = 0, sx = 1, sy = 1;
    /* a painted weapon kicks back on its own; the building stays put */
    this._kick = kick;
    if (Art.hasGun && Art.hasGun(type)) { /* still */ }
    else if (live && RECOIL[type]) { dx = -Math.cos(s.angle) * RECOIL[type] * kick; dy = -Math.sin(s.angle) * RECOIL[type] * kick * .5; sy = 1 - kick * .08; sx = 1 + kick * .06; }
    else if (R.jets && JET[type]) { /* a steady jet: the brazier does not jump with every hit */ }
    else if (live && !SPIN[type]) { sy = 1 + kick * .06; sx = 1 - kick * .025; }
    else if (live && type !== 'gale') sx = 1 + Math.sin(p * 18) * .05 * (1 - p);
    c.save(); c.translate(px + dx * k, py + dy * k + 16 * k); c.scale(sx, sy); c.translate(-px, -py - 16 * k);
    drawTowerAt.call(this, t, type, angle, 0, time, tier);
    this._kick = 0;
    c.restore();
    const fx = live && !(R.jets && JET[type]) && type !== 'chronos' && type !== 'eternity' && !(type === 'ballista' && Art.hasGun && Art.hasGun(type)) && !(OMW.TOWERS[type].kind === 'mortar' && Art.tubes(type)) && !(type === 'gale' && Art.img && Art.img('k1_gale')) && FX[type];
    if (!fx) return;
    c.save(); c.translate(px + dx * k, py + (Art.muzzle(type) + dy) * k); c.scale(k, k);
    c.globalAlpha = Math.min(1, (1 - p) * 2.5);
    const soft = SOFT[type];
    if (soft && Art.sheet && Art.img('z_' + soft[0])) { /* light and vapour instead of drawn strokes */
      c.globalCompositeOperation = 'lighter'; this.blob(soft[3], 0, 0, 13 * (1 - p * .5), .5 * (1 - p)); c.globalCompositeOperation = 'source-over';
      Art.sheet(c, soft[0], Math.min(6, 1 + Math.floor(p * 6)), 0, soft[2], soft[1] / 512, .85);
    } else fx(this, c, p, s.angle);
    c.restore();
  };

  const clearFx = R.clearFx;
  R.clearFx = function () { this.attackAnim = new Map(); return clearFx.apply(this, arguments); };
})();
