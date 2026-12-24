'use strict';
/* All artwork is procedural: canvas sprites for the battlefield, SVG for icons and reward cards. */
(function () {
  const TAU = Math.PI * 2;
  const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
  const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
  const fill = (c, col) => { c.fillStyle = col; c.fill(); };
  const stroke = (c, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(); };

  function glow(c, color, r, alpha) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.globalAlpha = alpha; circ(c, 0, 0, r); fill(c, g); c.restore();
  }

  /* Draws a tower centred on the origin in a unit where one tile = 100. */
  function drawTower(c, type, angle, anim, time) {
    const d = OMW.TOWERS[type], col = d.color, kick = anim > 0 ? anim * 40 : 0;
    c.lineJoin = 'round'; c.lineCap = 'round';
    /* plinth */
    const fused = d.fused;
    poly(c, [[-38, 24], [-30, 40], [30, 40], [38, 24], [28, 14], [-28, 14]]); fill(c, '#23262f'); stroke(c, fused ? '#f4d27a' : '#4b5162', 3);
    c.beginPath(); c.moveTo(-26, 30); c.lineTo(26, 30); stroke(c, col, 3);
    if (fused) { glow(c, col, 56, 0.45); for (let i = 0; i < 3; i++) { const a = time * 1.4 + i * TAU / 3; circ(c, Math.cos(a) * 40, Math.sin(a) * 16 - 2, 4); fill(c, col); } }
    else glow(c, col, 34, 0.28);

    switch (type) {
      case 'ballista': {
        c.save(); c.translate(0, -4); c.rotate(angle); c.translate(-kick, 0);
        poly(c, [[-24, -7], [28, -5], [28, 5], [-24, 7]]); fill(c, '#6b4a2e'); stroke(c, '#2a1c10', 3);
        c.beginPath(); c.moveTo(4, -30); c.quadraticCurveTo(30, 0, 4, 30); stroke(c, col, 7);
        c.beginPath(); c.moveTo(4, -30); c.lineTo(-14 + kick, 0); c.lineTo(4, 30); stroke(c, '#e9e2d0', 2);
        poly(c, [[24, -6], [44, 0], [24, 6]]); fill(c, '#e9eef7');
        c.restore(); break;
      }
      case 'inferno': case 'plaguefire': {
        const hot = type === 'inferno' ? ['#ff5a1f', '#ffb13b', '#fff0a8'] : ['#4f9a1f', '#c8f03a', '#fbffd0'];
        poly(c, [[-26, 16], [-20, -8], [20, -8], [26, 16]]); fill(c, '#3b2a2a'); stroke(c, col, 3);
        poly(c, [[-30, -6], [30, -6], [22, -16], [-22, -16]]); fill(c, '#5a3a30');
        for (let i = 0; i < 3; i++) {
          const w = 20 - i * 6, h = 38 - i * 9 + Math.sin(time * 9 + i * 2) * 4 + kick;
          c.beginPath(); c.moveTo(-w, -15); c.quadraticCurveTo(-w, -15 - h * 0.55, Math.sin(time * 6 + i) * 6, -15 - h); c.quadraticCurveTo(w, -15 - h * 0.45, w, -15); c.closePath(); fill(c, hot[i]);
        }
        break;
      }
      case 'frost': {
        const shard = (x, y, w, h) => { poly(c, [[x, y - h], [x + w, y - h * 0.3], [x + w * 0.6, y], [x - w * 0.6, y], [x - w, y - h * 0.3]]); fill(c, '#bfeeff'); stroke(c, '#3b9ad0', 3); };
        shard(-20, 18, 10, 32); shard(20, 18, 10, 36); shard(0, 16, 15, 60 + kick * 0.3);
        c.beginPath(); c.moveTo(0, -38); c.lineTo(0, 8); stroke(c, '#fff', 2);
        circ(c, 0, -54 + Math.sin(time * 2) * 3, 5); fill(c, '#e8fbff'); break;
      }
      case 'venom': {
        c.beginPath(); c.moveTo(-26, -6); c.quadraticCurveTo(-34, 24, 0, 24); c.quadraticCurveTo(34, 24, 26, -6); c.closePath(); fill(c, '#2f3d28'); stroke(c, col, 4);
        c.beginPath(); c.ellipse(0, -8, 27, 10, 0, 0, TAU); fill(c, col); stroke(c, '#2f3d28', 3);
        for (let i = 0; i < 3; i++) { const k = (time * 0.8 + i / 3) % 1; circ(c, -12 + i * 12, -12 - k * 34, 5 * (1 - k) + 2); fill(c, 'rgba(160,240,90,' + (1 - k) + ')'); }
        poly(c, [[-30, -12], [-36, -36], [-20, -18]]); fill(c, '#d8e8c0'); poly(c, [[30, -12], [36, -36], [20, -18]]); fill(c, '#d8e8c0');
        break;
      }
      case 'tesla': {
        poly(c, [[-12, 16], [-6, -30], [6, -30], [12, 16]]); fill(c, '#3a3550'); stroke(c, '#1d1a2b', 2);
        for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(0, 6 - i * 13, 19 - i * 3, 6, 0, 0, TAU); stroke(c, col, 5); }
        circ(c, 0, -40, 13 + kick * 0.4); fill(c, '#e9dcff'); stroke(c, col, 4);
        if (Math.sin(time * 13) > 0.4) { c.beginPath(); c.moveTo(12, -40); c.lineTo(22, -48); c.lineTo(24, -38); c.lineTo(34, -44); stroke(c, '#fff', 2); }
        break;
      }
      case 'mortar': case 'goldcannon': {
        const metal = type === 'goldcannon' ? ['#b8841e', '#ffd75e'] : ['#4a4f5c', '#8a91a3'];
        circ(c, -22, 14, 13); fill(c, '#3a2a20'); stroke(c, metal[1], 3); circ(c, 22, 14, 13); fill(c, '#3a2a20'); stroke(c, metal[1], 3);
        c.save(); c.translate(0, 4); c.rotate(Math.cos(angle) * 0.6); c.translate(0, kick);
        poly(c, [[-18, 10], [-15, -34], [15, -34], [18, 10]]); fill(c, metal[0]); stroke(c, '#15171d', 3);
        c.beginPath(); c.ellipse(0, -34, 17, 8, 0, 0, TAU); fill(c, '#14151a'); stroke(c, metal[1], 4);
        c.beginPath(); c.moveTo(-16, -8); c.lineTo(16, -8); stroke(c, type === 'goldcannon' ? '#fff0b0' : col, 5);
        if (type === 'goldcannon') { circ(c, 0, 0, 7); fill(c, '#fff3b0'); }
        c.restore(); break;
      }
      case 'chronos': {
        circ(c, 0, -14, 28); fill(c, '#14302e'); stroke(c, col, 5);
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + time * 0.6; poly(c, [[Math.cos(a) * 29, -14 + Math.sin(a) * 29], [Math.cos(a + 0.18) * 39, -14 + Math.sin(a + 0.18) * 39], [Math.cos(a + 0.36) * 29, -14 + Math.sin(a + 0.36) * 29]]); fill(c, col); }
        c.beginPath(); c.moveTo(0, -14); c.lineTo(Math.cos(time * 3) * 20, -14 + Math.sin(time * 3) * 20); stroke(c, '#eafffa', 4);
        c.beginPath(); c.moveTo(0, -14); c.lineTo(Math.cos(time * 0.4) * 13, -14 + Math.sin(time * 0.4) * 13); stroke(c, '#eafffa', 5);
        break;
      }
      case 'midas': {
        poly(c, [[-24, 16], [-18, 0], [18, 0], [24, 16]]); fill(c, '#7a5a16');
        const bob = Math.sin(time * 2.5) * 4 - kick * 0.4;
        c.save(); c.translate(0, -24 + bob); c.scale(Math.max(0.25, Math.abs(Math.cos(time * 1.2))), 1);
        circ(c, 0, 0, 24); fill(c, col); stroke(c, '#a87412', 5); circ(c, 0, 0, 14); stroke(c, '#fff2b0', 3);
        poly(c, [[0, -9], [7, 0], [0, 9], [-7, 0]]); fill(c, '#8a5c0a'); c.restore();
        break;
      }
      case 'parasite': case 'frozeninfection': {
        const ice = type === 'frozeninfection';
        const p = 1 + Math.sin(time * 4) * 0.06;
        for (let i = -2; i <= 2; i++) if (i) { c.beginPath(); c.moveTo(i * 6, 8); c.quadraticCurveTo(i * 22, -4 + Math.sin(time * 5 + i) * 8, i * 18, -34 - Math.abs(i) * 2); stroke(c, ice ? '#6f8fe0' : '#8a2a60', 7); circ(c, i * 18, -34 - Math.abs(i) * 2, 5); fill(c, col); }
        c.beginPath(); c.ellipse(0, -6, 20 * p, 24 / p, 0, 0, TAU); fill(c, ice ? '#35508f' : '#5c1c42'); stroke(c, col, 4);
        circ(c, 0, -10, 9); fill(c, '#ffe9f5'); circ(c, Math.cos(angle) * 3, -10 + Math.sin(angle) * 3, 4); fill(c, '#2a0a1c');
        if (ice) { poly(c, [[0, -52], [7, -38], [0, -30], [-7, -38]]); fill(c, '#dff4ff'); }
        break;
      }
      case 'reactor': case 'overload': {
        const hex = r => [0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * TAU / 6) * r, -12 + Math.sin(i * TAU / 6) * r]);
        poly(c, hex(30)); fill(c, type === 'overload' ? '#2b1840' : '#10283a'); stroke(c, col, 4);
        c.save(); c.translate(0, -12); c.rotate(time * (type === 'overload' ? 3 : 1.4));
        for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.arc(0, 0, 20, 0, 1.3); stroke(c, '#dff6ff', 4); }
        c.restore();
        circ(c, 0, -12, 10 + kick * 0.5 + Math.sin(time * 5) * 1.5); fill(c, type === 'overload' ? '#f0c8ff' : '#bdeeff');
        if (type === 'overload') { c.beginPath(); c.moveTo(-6, -40); c.lineTo(4, -52); c.lineTo(0, -44); c.lineTo(8, -56); stroke(c, '#fff', 3); }
        break;
      }
      case 'thunderstorm': {
        const bob = Math.sin(time * 2) * 3;
        poly(c, [[-9, 16], [-4, -14], [4, -14], [9, 16]]); fill(c, '#33406a');
        c.save(); c.translate(0, -34 + bob);
        for (const [x, y, r] of [[-18, 4, 15], [0, -5, 21], [19, 4, 14], [0, 8, 17]]) { circ(c, x, y, r); fill(c, '#6b7ab8'); }
        for (const [x, y, r] of [[-12, -2, 9], [4, -10, 11]]) { circ(c, x, y, r); fill(c, '#aab8ee'); }
        poly(c, [[2, 10], [-10, 30], [0, 28], [-4, 46], [14, 20], [4, 22], [12, 10]]); fill(c, anim > 0 ? '#fff' : '#ffe96b');
        c.restore(); break;
      }
    }
  }

  function drawEnemy(c, e, time) {
    const d = e.def, r = d.size * 100, col = d.color;
    c.lineJoin = 'round';
    const bob = Math.sin(time * 9 + e.id) * 3;
    c.beginPath(); c.ellipse(0, r * 0.75, r * 0.9, r * 0.32, 0, 0, TAU); fill(c, 'rgba(0,0,0,.4)');
    c.translate(0, bob);
    const eyes = (y, sp, col2) => { circ(c, -sp, y, r * 0.14); fill(c, col2 || '#ffe9a0'); circ(c, sp, y, r * 0.14); fill(c, col2 || '#ffe9a0'); };
    const type = e.type;
    if (type === 'runner') { poly(c, [[r * 1.4, 0], [-r, -r * 0.9], [-r * 0.4, 0], [-r, r * 0.9]]); fill(c, col); stroke(c, '#20140a', 4); eyes(-r * 0.1, r * 0.3); }
    else if (type === 'tank' || type === 'colossus') { poly(c, [[-r, -r * 0.6], [-r * 0.6, -r], [r * 0.6, -r], [r, -r * 0.6], [r * 0.85, r * 0.8], [-r * 0.85, r * 0.8]]); fill(c, col); stroke(c, '#1a1d25', 6); c.beginPath(); c.moveTo(-r, -r * 0.1); c.lineTo(r, -r * 0.1); c.moveTo(0, -r * 0.1); c.lineTo(0, r * 0.8); stroke(c, '#414a5c', 5); eyes(-r * 0.45, r * 0.3, '#ff7a4a'); }
    else if (type === 'swarm') { c.beginPath(); c.ellipse(0, 0, r, r * 0.75, 0, 0, TAU); fill(c, col); for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * r * 0.5, 0); c.lineTo(i * r, r * 1.2 + bob * 0.5); stroke(c, col, 3); } eyes(-r * 0.2, r * 0.35); }
    else if (type === 'regen') { circ(c, 0, 0, r); fill(c, col); stroke(c, '#15301c', 5); circ(c, -r * 0.8, -r * 0.6, r * 0.35); fill(c, col); circ(c, r * 0.8, -r * 0.6, r * 0.35); fill(c, col); eyes(-r * 0.2, r * 0.35); c.beginPath(); c.moveTo(-r * 0.3, r * 0.35); c.lineTo(r * 0.3, r * 0.35); c.moveTo(0, r * 0.1); c.lineTo(0, r * 0.6); stroke(c, '#b9ffc4', 4); }
    else if (type === 'support') { poly(c, [[0, -r * 1.3], [r, r], [-r, r]]); fill(c, col); stroke(c, '#5a4a10', 5); circ(c, 0, -r * 0.35, r * 0.45); fill(c, '#3a2f0a'); eyes(-r * 0.35, r * 0.18); circ(c, 0, -r * 1.5, r * 0.22); fill(c, '#fff6c0'); }
    else if (type === 'splitter' || type === 'shard') { circ(c, -r * 0.35, 0, r * 0.75); fill(c, col); circ(c, r * 0.35, 0, r * 0.75); fill(c, col); if (type === 'splitter') { c.beginPath(); c.moveTo(0, -r * 0.7); c.lineTo(0, r * 0.7); stroke(c, '#3a0c0c', 4); } eyes(-r * 0.15, r * 0.45); }
    else if (type === 'brood') { for (let i = 0; i < 4; i++) { const s = i < 2 ? -1 : 1, y = (i % 2) * r * 0.6 - r * 0.2; c.beginPath(); c.moveTo(s * r * 0.5, y); c.lineTo(s * r * 1.2, y - r * 0.5 + bob); c.lineTo(s * r * 1.45, y + r * 0.5); stroke(c, '#5c2048', 7); } c.beginPath(); c.ellipse(0, 0, r, r * 0.85, 0, 0, TAU); fill(c, col); stroke(c, '#350f28', 6); for (let i = 0; i < 5; i++) { circ(c, Math.cos(i * 1.3) * r * 0.5, Math.sin(i * 1.3) * r * 0.45 + r * 0.15, r * 0.14); fill(c, '#f0a8d4'); } eyes(-r * 0.45, r * 0.25); }
    else if (type === 'shade') { c.beginPath(); c.arc(0, -r * 0.2, r, Math.PI, 0); for (let i = 0; i <= 6; i++) c.lineTo(r - i * r / 3, r * (i % 2 ? 0.6 : 1) + Math.sin(time * 5 + i) * 4); c.closePath(); fill(c, col); stroke(c, '#bdb2ff', 4); eyes(-r * 0.3, r * 0.35, '#fff'); }
    else if (type === 'devourer') { for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + time * 0.5; poly(c, [[Math.cos(a - 0.2) * r, Math.sin(a - 0.2) * r], [Math.cos(a) * r * 1.4, Math.sin(a) * r * 1.4], [Math.cos(a + 0.2) * r, Math.sin(a + 0.2) * r]]); fill(c, '#7a1024'); } circ(c, 0, 0, r); fill(c, col); circ(c, 0, 0, r * 0.62); fill(c, '#1a0208'); circ(c, 0, 0, r * 0.3 + Math.sin(time * 4) * 3); fill(c, '#ffd24a'); c.beginPath(); c.ellipse(0, 0, r * 0.06, r * 0.26, 0, 0, TAU); fill(c, '#000'); }
    else if (type === 'shield') { poly(c, [[0, -r], [r * 0.85, -r * 0.4], [r * 0.6, r * 0.7], [0, r], [-r * 0.6, r * 0.7], [-r * 0.85, -r * 0.4]]); fill(c, col); stroke(c, '#1c2a55', 5); eyes(-r * 0.2, r * 0.3); }
    else { circ(c, 0, -r * 0.35, r * 0.6); fill(c, col); poly(c, [[-r * 0.8, r], [-r * 0.45, 0], [r * 0.45, 0], [r * 0.8, r]]); fill(c, col); stroke(c, '#2a2018', 3); eyes(-r * 0.4, r * 0.22); }
    c.translate(0, -bob);
  }

  /* ---------- SVG ---------- */
  const G = {
    fire: 'M50 8C62 30 80 40 74 66C70 86 30 90 26 66C23 48 38 40 40 26C50 36 46 46 54 50C62 40 56 24 50 8Z',
    frost: 'M50 8V92M14 29L86 71M86 29L14 71M38 14L50 26L62 14M38 86L50 74L62 86M14 44L30 38L26 22M86 56L70 62L74 78M14 56L30 62L26 78M86 44L70 38L74 22',
    poison: 'M50 8C60 30 78 46 78 64C78 80 65 92 50 92C35 92 22 80 22 64C22 46 40 30 50 8ZM38 64a12 12 0 0 0 12 12',
    lightning: 'M58 6L24 56H46L38 94L78 40H54Z',
    explosive: 'M50 6L60 32L86 18L72 44L96 54L70 62L80 90L54 72L40 94L36 68L8 74L28 52L6 34L36 36L34 10Z',
    gold: 'M50 10a40 40 0 1 0 .1 0ZM50 28L66 50L50 72L34 50Z',
    time: 'M26 10H74M26 90H74M32 10C32 34 68 66 68 90M68 10C68 34 32 66 32 90M50 50v1',
    energy: 'M50 8L86 29V71L50 92L14 71V29ZM50 32a18 18 0 1 0 .1 0Z',
    physical: 'M16 84L70 30M58 16L84 16L84 42L70 30ZM22 62L38 78M14 70L30 86',
    blood: 'M8 50Q50 6 92 50Q50 94 8 50ZM50 36a14 14 0 1 0 .1 0Z',
    crit: 'M50 6L58 42L94 50L58 58L50 94L42 58L6 50L42 42Z',
    adjacency: 'M14 14H44V44H14ZM56 56H86V86H56ZM44 44L56 56M56 14H86V44H56Z',
    duplicate: 'M18 30H62V74H18ZM38 18H82V62H70',
    status: 'M50 10a18 18 0 1 0 .1 0ZM26 58a18 18 0 1 0 .1 0ZM74 58a18 18 0 1 0 .1 0Z',
    economy: 'M20 86V60M40 86V46M60 86V56M80 86V24M20 40L40 24L58 34L84 10',
    health: 'M50 88C20 68 8 52 12 34C16 14 42 12 50 32C58 12 84 14 88 34C92 52 80 68 50 88Z',
    support: 'M50 14a36 36 0 1 0 .1 0ZM50 34a16 16 0 1 0 .1 0ZM50 2V14M50 86V98M2 50H14M86 50H98',
    infect: 'M50 34a16 16 0 1 0 .1 0ZM50 34V8M64 42L86 26M66 56L90 68M50 66V92M34 56L10 68M36 42L14 26',
    single: 'M14 78L10 30L32 48L50 14L68 48L90 30L86 78Z',
    tempo: 'M16 20L50 50L16 80ZM50 20L84 50L50 80Z',
    skull: 'M50 8C24 8 14 28 18 48C20 58 28 60 30 66V80H70V66C72 60 80 58 82 48C86 28 76 8 50 8ZM36 40v8M64 40v8M42 80V70M58 80V70'
  };
  const FILLED = { fire: 1, lightning: 1, explosive: 1, crit: 1, health: 1, single: 1, tempo: 1 };
  const TAGCOL = { fire: '#ff7a2f', frost: '#7fd8ff', poison: '#8ee04a', lightning: '#b58cff', explosive: '#ff9a3a', gold: '#ffd24a', time: '#6ef2d0', energy: '#4ac8ff', physical: '#d9b27c', blood: '#e0489c', crit: '#ffe36b', adjacency: '#9aa8ff', duplicate: '#c9d6ff', status: '#b6f08a', economy: '#ffd24a', health: '#ff6b7a', support: '#6ef2d0', infect: '#e0489c', single: '#ffb02e', tempo: '#ffa25c', skull: '#e8e2d4' };

  function glyph(tag, color, x, y, s, extra) {
    const f = FILLED[tag];
    return `<path transform="translate(${x} ${y}) scale(${s / 100})" d="${G[tag] || G.crit}" fill="${f ? color : 'none'}" stroke="${color}" stroke-width="${f ? 2 : 7}" stroke-linecap="round" stroke-linejoin="round" ${extra || ''}/>`;
  }
  function icon(tag, color) { return `<svg viewBox="-4 -4 108 108" aria-hidden="true">${glyph(tag, color || TAGCOL[tag] || '#fff', 0, 0, 100)}</svg>`; }

  /* Illustrated card scene: layered sky, runic ring, silhouette and a focal glyph, seeded by id. */
  function card(id, tags) {
    const rng = new OMW.Rng(OMW.hash(id));
    const a = TAGCOL[tags[0]] || '#ccc', b = TAGCOL[tags[1]] || a, uid = 'g' + OMW.hash(id).toString(36);
    let s = `<svg viewBox="0 0 200 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="${uid}" cx="50%" cy="46%" r="65%"><stop offset="0" stop-color="${a}" stop-opacity=".55"/><stop offset=".55" stop-color="${b}" stop-opacity=".12"/><stop offset="1" stop-color="#07080d"/></radialGradient></defs><rect width="200" height="130" fill="#0b0d14"/><rect width="200" height="130" fill="url(#${uid})"/>`;
    const n = 7 + rng.int(6);
    for (let i = 0; i < n; i++) { const an = i / n * 6.283 + rng.next() * 0.2; s += `<path d="M100 60L${100 + Math.cos(an) * 150} ${60 + Math.sin(an) * 150}L${100 + Math.cos(an + 0.08) * 150} ${60 + Math.sin(an + 0.08) * 150}Z" fill="${a}" opacity=".09"/>`; }
    s += `<circle cx="100" cy="60" r="46" fill="none" stroke="${a}" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="${3 + rng.int(9)} ${4 + rng.int(6)}"/><circle cx="100" cy="60" r="38" fill="none" stroke="${b}" stroke-opacity=".35"/>`;
    /* mountains */
    let m = 'M0 130L0 104';
    for (let x = 20; x <= 200; x += 20) m += `L${x} ${90 + rng.int(28)}`;
    s += `<path d="${m}L200 130Z" fill="#05060a" opacity=".9"/>`;
    for (let i = 0; i < 14; i++) s += `<circle cx="${rng.int(200)}" cy="${rng.int(100)}" r="${(0.6 + rng.next() * 1.8).toFixed(1)}" fill="${rng.chance(0.5) ? a : b}" opacity="${(0.3 + rng.next() * 0.6).toFixed(2)}"/>`;
    s += glyph(tags[0], a, 66, 26, 68, 'opacity=".25" style="filter:blur(5px)"');
    s += glyph(tags[0], '#fff', 72, 32, 56, 'opacity=".25"') + glyph(tags[0], a, 70, 30, 60);
    if (tags[1]) s += `<circle cx="146" cy="92" r="19" fill="#0b0d14" stroke="${b}" stroke-width="2"/>` + glyph(tags[1], b, 134, 80, 24);
    return s + '</svg>';
  }

  OMW.Art = { drawTower, drawEnemy, icon, card, glyph, TAGCOL };
})();
