'use strict';
/* "Carved Bastion" art. Everything is procedural: canvas sprites for the battlefield, SVG for icons and cards.
   Drawing units: one board tile is Art.TILE (41.5) units, matching the design mock. */
(function () {
  const TAU = Math.PI * 2;
  const TILE = 41.5;

  /* drawing kit bound to one context */
  function kit(c) {
    const k = {
      path(p, close = true) { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); if (close) c.closePath(); },
      F(col) { c.fillStyle = col; c.fill(); },
      S(col, w) { c.strokeStyle = col; c.lineWidth = w; c.stroke(); },
      rect(x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); },
      circ(x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); },
      ell(x, y, rx, ry, a) { c.beginPath(); c.ellipse(x, y, rx, ry, a || 0, 0, TAU); },
      rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); },
      lg(x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(s => g.addColorStop(s[0], s[1])); return g; },
      glow(x, y, r, col, a = 1) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col + '00'); c.save(); c.globalAlpha *= a; c.globalCompositeOperation = 'lighter'; k.circ(x, y, r); k.F(g); c.restore(); }
    };
    return k;
  }

  function plinth(K, col, tier, fused) {
    const { ell, F, S, path } = K;
    ell(0, 14, 19, 7); F('#0008');
    path([[-17, 7], [-10, 3], [10, 3], [17, 7], [17, 11], [10, 16], [-10, 16], [-17, 11]]); F('#3b3847'); S('#0c0b12', 1.5);
    path([[-17, 7], [-10, 3], [10, 3], [17, 7], [10, 11], [-10, 11]]); F(tier >= 3 || fused ? '#8a7a5e' : '#6a657a'); S(fused ? '#ffd87a' : tier >= 2 ? '#c99c58' : '#0c0b12', 1);
    if (fused) { path([[-17, 11], [-10, 16], [10, 16], [17, 11]], false); S('#ffd87a', 1.6); }
    /* veteran towers gain bronze finials */
    if (tier >= 3 || fused) for (const s of [-1, 1]) { path([[s * 18, 9], [s * 15.5, -1], [s * 13, 8]]); F('#d9b06a'); S('#2a1c0a', 1); K.circ(s * 15.5, -2, 1.8); F(col); }
    const n = Math.min(4, tier);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 6; path([[x, 10.5], [x + 2.4, 13], [x, 15.5], [x - 2.4, 13]]); F(col); S('#fff8', .6); }
  }

  /* a = aim angle (screen space), t = animation phase in 0..1 (loops) */
  function towerBody(c, K, type, a, t) {
    const { path, F, S, rect, circ, ell, rr, lg, glow } = K;
    const w = Math.sin(t * TAU), w2 = Math.cos(t * TAU);
    const metal = (x0, x1, p, q, r) => lg(x0, 0, x1, 0, [[0, p], [.45, q], [1, r]]);
    const bronze = () => metal(-12, 12, '#8a5f2e', '#f0c988', '#5e3d1c');
    const orbit = list => list.forEach(([rx, ry, an]) => { ell(0, -17, rx, ry, an); S('#3a2a10', 3.4); ell(0, -17, rx, ry, an); S('#e8c27a', 1.6); });
    const flame = (main, core, h) => {
      path([[-8, -12], [-9, -23 - h], [-3, -18], [1 + w * 1.5, -31 - h * 1.6], [5, -20], [10, -24 + h], [8, -12]]); F(main); path([[-3, -12], [1 + w, -24 - h], [4, -12]]); F(core);
    };
    const pylons = light => [-1, 1].forEach(s => { path([[s * 8, 8], [s * 17, 2], [s * 17, -18], [s * 11, -25], [s * 13, -16], [s * 11, 0]]); F('#4b475c'); S('#12101a', 1.2); rect(s * 15 - 1, -15, 2, 13, light); });
    const worm = (dark, light) => [[-13, 8, -23, -2, -18, -14], [13, 8, 23, -1, 17, -18], [-6, 2, -16, -14, -7, -26], [6, 2, 14, -20, 5, -28]].forEach((q, i) => {
      const s = Math.sin(t * TAU + i * 1.7) * 2.5;
      c.beginPath(); c.moveTo(q[0], q[1]); c.quadraticCurveTo(q[2], q[3], q[4] + s, q[5]); S(dark, 4.5); S(light, 2);
    });

    switch (type) {
      case 'barracks': case 'royalguard': {
        const gold = type === 'royalguard';
        path([[-15, 9], [-15, -12], [15, -12], [15, 9]]); F(metal(-15, 15, '#4a4658', '#8a86a0', '#2c2a38')); S('#100e17', 1.5);
        for (let x = -15; x < 12; x += 8) { rect(x, -18, 6, 7, '#8a86a0'); c.strokeStyle = '#100e17'; c.lineWidth = 1; c.strokeRect(x, -18, 6, 7); }
        path([[-5, 9], [-5, -1], [0, -6], [5, -1], [5, 9]]); F('#14100e'); S(gold ? '#ffd86b' : '#8a5f2e', 1.4);
        path([[0, -17], [0, -37]], false); S('#3a2a1a', 2); path([[1, -37], [15 + w * 2, -33], [1, -27]]); F(gold ? '#ffd24a' : '#b3202e'); S('#1c0a0a', 1);
        for (const s of [-1, 1]) { ell(s * 10, -1, 4.5, 6); F(gold ? '#ffe48a' : '#c8d2e2'); S('#100e17', 1.2); path([[s * 10, -5], [s * 10, 3]], false); S(gold ? '#8a5a08' : '#b3202e', 1.6); }
        break;
      }
      case 'mirror': case 'prism': {
        const ice = type === 'prism';
        glow(0, -18, 27, ice ? '#bff4ff' : '#ffd24a', .7 + w * .12);
        path([[-9, 8], [-3, -8], [3, -8], [9, 8]]); F(bronze()); S('#2a1c0a', 1);
        if (ice) { const sh = [[0, -36], [13, -13], [0, -5], [-13, -13]]; path(sh); F(lg(-12, -34, 12, -6, [[0, '#ffffff'], [.5, '#bff4ff'], [1, '#6a8ae0']])); S('#2a4a80', 1.2); path([[0, -36], [0, -5]], false); S('#ffffffaa', 1); [['#ff8a8a', -19], ['#ffe27a', -14], ['#8affb0', -9]].forEach(([col, y], i) => { path([[9, y], [19 + w * 2, y - 3 + i * 2]], false); S(col, 1.6); }); }
        else { c.save(); c.translate(0, -20); c.rotate(a + Math.PI / 2); ell(0, 0, 14, 11); F(lg(-12, -10, 12, 10, [[0, '#ffffff'], [.45, '#ffe27a'], [1, '#b87010']])); S('#5a3a04', 1.8); ell(0, 0, 9, 6.5); S('#fff9', 1); c.restore();
          for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + t * TAU / 8; path([[Math.cos(q) * 16, -20 + Math.sin(q) * 14], [Math.cos(q) * 20, -20 + Math.sin(q) * 18]], false); S('#ffd24a', 1.4); } }
        break;
      }
      case 'gale': case 'cyclone': {
        const fire = type === 'cyclone', blade = fire ? '#ffb05a' : '#c8fff2';
        glow(0, -22, 25, fire ? '#ff7a2f' : '#8fe8d8', .65);
        path([[-10, 8], [-4, -20], [4, -20], [10, 8]]); F('#38404a'); S('#10141a', 1.5); [2, -8].forEach(y => rect(-7, y, 14, 2.4, '#d9b06a'));
        for (let i = 0; i < 4; i++) { const q = t * TAU / 4 * (fire ? 2 : 1) + i * TAU / 4; c.save(); c.translate(0, -23); c.rotate(q); path([[2, -2], [17, -6], [13, 3], [2, 2]]); F(blade); S('#1c3a3a', 1); c.restore(); }
        circ(0, -23, 4.5); F(bronze()); S('#2a1c0a', 1);
        for (const [y, r] of [[-6, 15], [1, 18]]) { c.beginPath(); c.ellipse(0, y, r, 4, 0, t * TAU + y, t * TAU + y + 3.6); S(fire ? '#ff8a1fcc' : '#c8fff2aa', 1.6); }
        break;
      }
      case 'bone': case 'plaguecrypt': {
        const rot = type === 'plaguecrypt';
        glow(0, -14, 26, rot ? '#a8d86a' : '#b8a8ff', .7 + w * .1);
        path([[-15, 9], [-13, -4], [13, -4], [15, 9]]); F('#3a3644'); S('#100e17', 1.5);
        for (const s of [-1, 1]) { path([[s * 12, -2], [s * 21, -14], [s * 17, -29], [s * 14, -17], [s * 8, -6]]); F('#e8e0c8'); S('#4a4430', 1.2); }
        ell(0, -17 - w, 10, 10); F(rot ? '#d8e8a8' : '#f4ecd4'); S('#4a4430', 1.4); rect(-5, -10 - w, 10, 5, rot ? '#d8e8a8' : '#f4ecd4');
        for (const s of [-1, 1]) { ell(s * 4, -17 - w, 2.8, 3.2); F('#14100e'); circ(s * 4, -17 - w, 1.3); F(rot ? '#a8ff4a' : '#b8a8ff'); }
        path([[-3, -9 - w], [-3, -5 - w]], false); S('#4a4430', 1); path([[2, -9 - w], [2, -5 - w]], false); S('#4a4430', 1);
        for (let i = 0; i < 3; i++) { const p = (t + i / 3) % 1; circ(-12 + i * 12, -4 - p * 26, 2.2 * (1 - p)); F(rot ? '#a8ff4a' : '#d8ccff'); }
        break;
      }
      case 'ballista':
        path([[-9, 7], [-5, -6], [5, -6], [9, 7]]); F('#6b472a'); S('#1d120a', 1.5);
        c.save(); c.translate(0, -6); c.rotate(a + Math.PI / 2); c.translate(0, 6);
        for (const [col, wd] of [['#1d120a', 6.5], ['#d9b27c', 4]]) { c.beginPath(); c.moveTo(-20, -2); c.quadraticCurveTo(-16, -17, 0, -15); c.quadraticCurveTo(16, -17, 20, -2); S(col, wd); }
        path([[-20, -2], [0, 1], [20, -2]], false); S('#fff1d0', 1); rect(-2.5, -23, 5, 28, '#4a2f1a'); path([[-5.5, -19], [0, -29], [5.5, -19]]); F('#eef3fa'); S('#333333', .8);
        c.restore(); circ(0, -6, 3); F(bronze()); break;
      case 'inferno':
        glow(0, -12, 24, '#ff7a2f', .7 + w * .1); path([[-13, 7], [-15, -6], [-9, -12], [9, -12], [15, -6], [13, 7]]); F('#3a2224'); S('#10080a', 1.5);
        path([[-15, -6], [-20, -17], [-10, -11]]); F('#8a3a22'); path([[15, -6], [20, -17], [10, -11]]); F('#8a3a22');
        path([[-9, 2], [-7, -5], [-3, -1], [0, -6], [3, -1], [7, -5], [9, 2]]); F('#ffb13b'); flame('#ff6a1f', '#ffe9a0', w2 * 2); break;
      case 'frost': {
        glow(0, -12, 24, '#7fd8ff', .65);
        const sh = (p, x, y) => { path(p); F(lg(-10, -28, 10, 8, [[0, x], [1, y]])); S('#d8f6ff', .8); };
        sh([[-17, 5], [-14, -13], [-8, -4], [-7, 7]], '#c8f2ff', '#2a6a9a'); sh([[7, 7], [9, -7], [15, -17], [18, 5]], '#c8f2ff', '#2a6a9a');
        sh([[-9, 8], [-8, -13], [0, -30], [8, -13], [9, 8]], '#f4fdff', '#3b86b8'); path([[0, -30], [0, 7]], false); S('#fff9', 1);
        path([[-4, -33 - w], [0, -38 - w], [4, -33 - w], [0, -29 - w]]); F('#ffffff'); break;
      }
      case 'venom':
        glow(0, -10, 22, '#8ee04a', .55); path([[-14, -8], [-15, 2], [-9, 8], [9, 8], [15, 2], [14, -8]]); F(metal(-15, 15, '#283a22', '#5f7a48', '#1a2616')); S('#0a1006', 1.5);
        ell(0, -9, 14, 4.5); F('#b8f86a'); S('#4a3a22', 3);
        [[-4, -16, 3, 0], [4, -21, 2.2, .35], [-1, -26, 1.5, .7]].forEach(b => { const p = (t + b[3]) % 1; circ(b[0], -11 - p * 17, b[2] * (1.2 - p * .6)); F('#b8f86acc'); });
        [-1, 1].forEach(s => { path([[s * 14, -5], [s * 21, -14], [s * 18, -23], [s * 15, -15], [s * 10, -9]]); F('#d8d0b0'); S('#4a4430', 1); }); circ(0, -1, 3.2); F('#d8ff9a'); break;
      case 'tesla':
        glow(0, -25, 20, '#b58cff', .75 + w * .2); path([[-7, 8], [-4, -18], [4, -18], [7, 8]]); F('#38304e'); S('#110c20', 1.5);
        [3, -4, -11, -17].forEach((y, i) => { ell(0, y, 12 - i * 2, 3.4); S('#5e3d1c', 3.4); S('#f0b878', 1.6); });
        circ(0, -27, 8); F(lg(-6, -34, 6, -20, [[0, '#ffffff'], [1, '#8a5cf0']])); S('#2a1850', 1);
        path([[-7, -27], [-15, -24 - w * 3], [-12, -19], [-19, -13 + w2 * 3]], false); S('#e6d6ff', 1.2); path([[7, -28], [15, -32 + w2 * 3], [14, -26], [20, -23 - w * 3]], false); S('#e6d6ff', 1.2); break;
      case 'mortar': case 'goldcannon': {
        const gold = type === 'goldcannon';
        path([[-15, 8], [-14, -3], [-6, -3], [-6, 8]]); F('#4a3326'); path([[15, 8], [14, -3], [6, -3], [6, 8]]); F('#4a3326');
        c.save(); c.translate(0, -5); c.rotate(Math.cos(a) * .5); if (gold) c.scale(1.12, 1.12);
        rr(-10, -19, 20, 26, 6); F(gold ? metal(-10, 10, '#8a5f10', '#ffe48a', '#5a3a04') : metal(-10, 10, '#3a3a48', '#a7a8bc', '#20202a')); S('#0a0a10', 1.5);
        [-13, -2].forEach(y => rect(-11, y, 22, 3.5, gold ? '#fff3b8' : '#c4534c')); ell(0, -19, 10, 4); F('#14080a'); S(gold ? '#ffe48a' : '#e8a070', 2); glow(0, -20, 10, gold ? '#ffd24a' : '#ff6a40', .9);
        c.restore(); circ(0, 0, 4); F(bronze());
        if (gold) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { ell(s * 16, 7 - i * 3, 5, 2.4); F('#ffd24a'); S('#5a3a04', .8); }
        break;
      }
      case 'chronos':
        glow(0, -16, 24, '#6ef2d0', .55); path([[-9, 8], [-4, -2], [4, -2], [9, 8]]); F(bronze()); S('#2a1c0a', 1);
        orbit([[14, 14, 0], [15, 3 + Math.abs(w) * 9, .5], [3 + Math.abs(w2) * 9, 15, .2]]);
        circ(0, -17, 5); F('#d8fff4'); path([[0, -17], [Math.sin(t * TAU) * 9, -17 - Math.cos(t * TAU) * 9]], false); S('#6ef2d0', 1.4); path([[0, -17], [7, -14]], false); S('#6ef2d0', 1.4); break;
      case 'midas': {
        glow(0, -18, 20, '#ffd24a', .5); path([[-12, 8], [-9, -6], [9, -6], [12, 8]]); F(bronze()); S('#3a2a08', 1.5);
        rect(-13, -9, 26, 4, '#ffe48a'); const y = -20 - w * 1.5;
        circ(0, y, 11); F(lg(-10, y - 10, 10, y + 10, [[0, '#fff3b8'], [1, '#c88a10']])); S('#5a3a04', 1.6); circ(0, y, 7.5); S('#8a5a08', 1);
        path([[0, y - 6], [4, y], [0, y + 6], [-4, y]]); F('#8a5a08'); [[-15, 2], [15, 0]].forEach(([x, q]) => { ell(x, q, 4, 2.4); F('#ffd24a'); S('#5a3a04', .8); }); break;
      }
      case 'parasite': case 'frozeninfection': {
        const ice = type === 'frozeninfection';
        glow(0, -10, 22, ice ? '#8fb8ff' : '#e0489c', .6); worm(ice ? '#1c2c5e' : '#4a1234', ice ? '#7f9ee8' : '#b8387c');
        ell(0, -6, 11 + w * .6, 13 - w * .6); F(lg(-9, -18, 9, 6, [[0, ice ? '#d8ecff' : '#ff86c4'], [1, ice ? '#2a3f86' : '#6a1444']])); S(ice ? '#0c1434' : '#2a0618', 1.5);
        path([[-7, -8], [-3, -4], [0, -9], [3, -4], [7, -8], [3, 1], [-3, 1]]); F(ice ? '#0a1030' : '#1c0410'); circ(0, -13, 2.4); F('#ffe0f0');
        if (ice) for (const [x, y, h] of [[0, -22, 14], [-11, -15, 9], [11, -15, 9]]) { path([[x - 3, y], [x, y - h], [x + 3, y]]); F('#e8fbff'); S('#3b86b8', .8); }
        break;
      }
      case 'reactor':
        glow(0, -13, 27, '#4ac8ff', .7 + w * .15); pylons('#4ac8ff');
        circ(0, -13, 10.5); F(lg(-8, -22, 8, -4, [[0, '#ffffff'], [.4, '#8fe0ff'], [1, '#1668a8']])); S('#0a2a44', 1.4); ell(0, -13, 15, 3 + Math.abs(w) * 3); S('#e8c27a', 1.5); break;
      case 'overload':
        glow(0, -16, 32, '#d06bff', .8 + w * .15); pylons('#e29bff');
        circ(0, -16, 11.5); F(lg(-9, -27, 9, -5, [[0, '#ffffff'], [.4, '#e9b8ff'], [1, '#6a1ea8']])); S('#2a0a44', 1.4);
        orbit([[17, 4 + Math.abs(w) * 3, .35], [17, 4 + Math.abs(w2) * 3, -.35]]);
        path([[-6, -28], [-2, -36 - w * 2], [0, -31], [5, -39 + w2 * 2]], false); S('#ffffff', 1.6); break;
      case 'thunderstorm':
        glow(0, -20, 30, '#9fb4ff', .75); [-1, 1].forEach(s => { path([[s * 7, 8], [s * 16, 6], [s * 14, -22], [s * 10, -30], [s * 8, -20]]); F('#3c4468'); S('#ffd87a', 1.1); });
        [[-7, -27, 7], [3, -31, 9], [11, -25, 6]].forEach(([x, y, r], i) => { circ(x, y + Math.sin(t * TAU + i * 2), r); F('#c4d0ff'); }); ell(1, -23, 17, 5); F('#8d9ce0');
        path([[2, -21], [-5, -9], [1, -10], [-3, 2], [8, -14], [2, -13], [7, -21]]); F('#ffffff'); S('#6a7cff', 1); break;
      case 'plaguefire':
        glow(0, -14, 28, '#c8f03a', .75);
        path([[-16, -8], [-17, 2], [-10, 9], [10, 9], [17, 2], [16, -8]]); F(metal(-17, 17, '#3a2a1a', '#a2783c', '#23180c')); S('#0e0a06', 1.5);
        ell(0, -9, 16, 5); F('#d8ff6a'); S('#c99c58', 2.4);
        flame('#8ed02a', '#fbffd0', w2 * 2.5);
        [-1, 1].forEach(s => { path([[s * 16, -5], [s * 24, -16], [s * 20, -28], [s * 17, -17], [s * 11, -9]]); F('#e8dfc0'); S('#4a4430', 1); });
        circ(0, 0, 3.4); F('#ff7a2f'); break;
    }
  }

  /* draws a tower centred on its tile; angle = screen aim, time in seconds */
  function drawTower(c, type, angle, time, tier, noBase) {
    const d = OMW.TOWERS[type], K = kit(c);
    c.lineJoin = 'round'; c.lineCap = 'round';
    if (!noBase) { K.glow(0, 8, d.fused ? 34 : 28, d.color, d.fused ? .45 : .26); plinth(K, d.color, tier || 0, d.fused); }
    towerBody(c, K, type, angle, (time % 1 + 1) % 1);
  }

  /* ---------- enemies ---------- */
  const EYE = { swarm: '#ffb0e8', shield: '#cfe0ff', tank: '#8fe8ff', runner: '#ffffff', support: '#fff6c0' };
  function drawEnemy(c, type, time) {
    const K = kit(c), { path, F, S, rect, circ, ell, rr, lg, glow } = K;
    c.lineJoin = 'round'; c.lineCap = 'round';
    const eye = (x, y, col) => { col = col || EYE[type] || '#ffe27a'; circ(x - 2.4, y, 1.2); F(col); circ(x + 2.4, y, 1.2); F(col); };
    const shadow = r => { ell(0, r * .8, r, r * .35); F('#0007'); };
    switch (type) {
      case 'grunt': shadow(9); path([[-8, 7], [-9, -3], [-3, -11], [5, -9], [9, -1], [7, 7], [2, 3], [-2, 8]]); F('#4a3830'); S('#0d0806', 1.8); path([[-5, -5], [1, -9], [7, -4], [5, 1], [-1, 1]]); F('#14100e'); eye(2, -3); break;
      case 'swarm': shadow(5); for (const s of [-1, 1]) for (let i = -1; i < 2; i++) { path([[0, i * 2], [s * 7, i * 4 - 1], [s * 8, i * 5 + 2]], false); S('#22101e', 1.1); } ell(0, 0, 4.6, 5); F('#7a3a70'); S('#160812', 1.4); eye(0, -1); break;
      case 'runner': shadow(8); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { path([[(i - 1) * 3, 0], [(i - 1) * 7, s * 9], [(i - 1) * 9 + 2, s * 11]], false); S('#2a1a06', 1.6); } path([[-9, 0], [-2, -6], [9, 0], [-2, 6]]); F('#b87820'); S('#1c1002', 1.5); eye(3, -1); break;
      case 'tank': shadow(13); rr(-11, -12, 18, 20, 5); F('#596476'); S('#0b0e14', 2); path([[0, -13], [13, -9], [12, 6], [6, 12], [-1, 5]]); F(lg(0, -12, 13, 12, [[0, '#c8d2e2'], [1, '#4a5466']])); S('#0b0e14', 1.8); path([[6, -9], [6, 8]], false); S('#2a3040', 1.6); eye(-4, -7); break;
      case 'shield': shadow(9); path([[-7, 9], [-6, -6], [0, -12], [6, -6], [7, 9]]); F('#35467a'); S('#080c1a', 1.8); eye(0, -4); c.beginPath(); c.arc(0, -2, 14, -1.1, 1.1); S('#8fb4ff', 2.4); glow(12, -2, 9, '#6f9cff', .8); break;
      case 'support': shadow(9); path([[-9, 10], [-4, -8], [0, -17], [4, -8], [9, 10]]); F('#8a7430'); S('#1c1604', 1.8); circ(0, -8, 3.4); F('#120e02'); eye(0, -8); ell(0, -19, 8, 2.6); S('#ffe88a', 1.5); break;
      case 'regen': shadow(12); for (const s of [-1, 1]) { circ(s * 10, 2, 4.5); F('#3e7a4c'); S('#0c1a10', 1.6); } path([[-9, 10], [-11, -4], [-5, -12], [5, -12], [11, -4], [9, 10]]); F('#4f9a62'); S('#0c1a10', 1.8); for (const s of [-1, 1]) { path([[s * 5, -11], [s * 12, -16], [s * 9, -7]]); F('#d8d0b0'); S('#4a4430', 1); } eye(0, -5); path([[-4, 2], [4, 2]], false); S('#b9ffc4', 1.6); break;
      case 'splitter': shadow(12); for (const s of [-1, 1]) { circ(s * 4.5, -1, 8.5); F('#8c3434'); S('#1a0606', 1.8); eye(s * 5.5, -3); } path([[0, -8], [-1.5, -2], [1.5, 2], [0, 8]], false); S('#ffb0a0', 1.4); break;
      case 'shard': shadow(7); path([[-7, 4], [-3, -8], [4, -6], [8, 3], [1, 7]]); F('#b85050'); S('#1a0606', 1.6); eye(0, -1); break;
      case 'colossus': shadow(24); for (const s of [-1, 1]) { rr(s * 22 - 8, -9, 16, 24, 5); F('#4a5466'); S('#0b0e14', 2.4); } rr(-17, -18, 34, 38, 7); F(lg(-17, -18, 17, 20, [[0, '#c8d2e2'], [1, '#3a4254']])); S('#0b0e14', 2.6); path([[-17, -2], [17, -2]], false); S('#2a3040', 2.5); path([[0, -2], [0, 20]], false); S('#2a3040', 2.5); rr(-9, -27, 18, 13, 3); F('#596476'); S('#0b0e14', 2); rect(-6, -22, 12, 2.6, '#ff7a4a'); glow(0, -21, 12, '#ff7a4a', .8); path([[-9, -27], [-14, -36], [-4, -28]]); F('#d9b06a'); path([[9, -27], [14, -36], [4, -28]]); F('#d9b06a'); break;
      case 'brood': shadow(26); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = -12 + i * 8, m = Math.sin(time * 8 + i * 1.6 + s) * 3; path([[s * 8, y * .5], [s * 24, y - 7 + m], [s * 30, y + 6 + m]], false); S('#3a0e2a', 3.4); } ell(0, 4, 20, 19); F(lg(-16, -12, 16, 22, [[0, '#d0609c'], [1, '#4a1234']])); S('#1c0414', 2.6); ell(0, -16, 10, 9); F('#8a2a62'); S('#1c0414', 2); for (let i = 0; i < 6; i++) { circ(Math.cos(i * 1.1) * 10, 8 + Math.sin(i * 1.1) * 9, 3); F('#ffd0ea'); } eye(0, -18, '#ffe27a'); eye(0, -13, '#ffe27a'); break;
      case 'shade': glow(0, -4, 36, '#8a7bff', .45); shadow(16); c.beginPath(); c.arc(0, -8, 17, Math.PI, 0); for (let i = 0; i <= 6; i++) c.lineTo(17 - i * 17 / 3, (i % 2 ? 9 : 19) + Math.sin(time * 5 + i) * 2); c.closePath(); F(lg(-12, -24, 12, 18, [[0, '#8a7bff'], [1, '#1c1244']])); S('#d8d0ff', 1.4); ell(0, -10, 9, 10); F('#0a0620'); eye(0, -11, '#ffffff'); path([[-9, -27], [-5, -21], [0, -30], [5, -21], [9, -27]], false); S('#d9b06a', 2); break;
      case 'devourer': glow(0, 0, 44, '#ff2a4a', .45); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + time * .5; path([[Math.cos(a - .24) * 20, Math.sin(a - .24) * 20], [Math.cos(a) * 33, Math.sin(a) * 33], [Math.cos(a + .24) * 20, Math.sin(a + .24) * 20]]); F('#4a0a18'); S('#d9b06a', 1); } circ(0, 0, 22); F(lg(-16, -16, 16, 16, [[0, '#e8506a'], [1, '#6a0a1e']])); S('#180206', 2.6); circ(0, 0, 13); F('#140106'); circ(0, 0, 7.5 + Math.sin(time * 4)); F('#ffd24a'); ell(0, 0, 1.8, 7); F('#000000'); break;
    }
  }

  /* ---------- scenery ---------- */
  function brazier(c, x, y, flicker) {
    const { path, F, S, glow } = kit(c);
    c.save(); c.translate(x, y);
    glow(0, -4, 58, '#ff8a2a', .42 + flicker * .05);
    path([[-8, 0], [8, 0], [4, 9], [-4, 9]]); F('#6e5230'); S('#d6a85c', 1);
    path([[-6, 0], [-4, -9], [-1, -4], [1 + flicker, -14 - flicker * 2], [4, -5], [6, -8], [6, 0]]); F('#ff7a1f');
    path([[-3, 0], [flicker, -8], [3, 0]]); F('#ffe08a');
    c.restore();
  }

  /* ---------- SVG ---------- */
  const G = {
    control: 'M20 20L80 20L80 50Q80 76 50 92Q20 76 20 50ZM36 46H64',
    light: 'M50 30a20 20 0 1 0 .1 0ZM50 6V18M50 82V94M6 50H18M82 50H94M19 19L28 28M72 72L81 81M19 81L28 72M72 28L81 19',
    wind: 'M8 34H62a13 13 0 1 0-13-13M8 52H80a13 13 0 1 1-13 13M8 70H44a10 10 0 1 1-10 10',
    death: 'M50 8C24 8 14 28 18 48C20 58 28 60 30 66V80H70V66C72 60 80 58 82 48C86 28 76 8 50 8ZM36 40v8M64 40v8M42 80V70M58 80V70',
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
  const TAGCOL = { control: '#c9ced8', light: '#ffe27a', wind: '#8fe8d8', death: '#b8a8ff', fire: '#ff7a2f', frost: '#7fd8ff', poison: '#8ee04a', lightning: '#b58cff', explosive: '#ff9a3a', gold: '#ffd24a', time: '#6ef2d0', energy: '#4ac8ff', physical: '#d9b27c', blood: '#e0489c', crit: '#ffe36b', adjacency: '#9aa8ff', duplicate: '#c9d6ff', status: '#b6f08a', economy: '#ffd24a', health: '#ff6b7a', support: '#6ef2d0', infect: '#e0489c', single: '#ffb02e', tempo: '#ffa25c', skull: '#e8e2d4' };

  function glyph(tag, color, x, y, s, extra) {
    const f = FILLED[tag];
    return `<path transform="translate(${x} ${y}) scale(${s / 100})" d="${G[tag] || G.crit}" fill="${f ? color : 'none'}" stroke="${color}" stroke-width="${f ? 2 : 7}" stroke-linecap="round" stroke-linejoin="round" ${extra || ''}/>`;
  }
  function icon(tag, color) { return `<svg viewBox="-4 -4 108 108" aria-hidden="true">${glyph(tag, color || TAGCOL[tag] || '#fff', 0, 0, 100)}</svg>`; }

  /* Illustrated card: a carved niche lit by braziers, with the relic's sigil floating inside an arch. */
  function card(id, tags) {
    const rng = new OMW.Rng(OMW.hash(id));
    const a = TAGCOL[tags[0]] || '#cccccc', b = TAGCOL[tags[1]] || a, uid = 'g' + OMW.hash(id).toString(36);
    let s = `<svg viewBox="0 0 200 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="${uid}" cx="50%" cy="48%" r="50%"><stop offset="0" stop-color="${a}" stop-opacity=".75"/><stop offset=".6" stop-color="${b}" stop-opacity=".16"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient><radialGradient id="f${uid}"><stop offset="0" stop-color="#ff8a2a" stop-opacity=".6"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient></defs><rect width="200" height="130" fill="#15131c"/>`;
    for (let row = 0; row < 9; row++) for (let x = -(row % 2) * 16; x < 200; x += 32) s += `<rect x="${x + 1}" y="${row * 15 + 1}" width="30" height="13" rx="1.5" fill="hsl(245 11% ${13 + rng.int(8)}%)"/>`;
    s += '<path d="M56 124V56a44 44 0 0 1 88 0v68Z" fill="#0c0b11" stroke="#a9844c" stroke-width="2.5"/>';
    s += `<path d="M62 121V57a38 38 0 0 1 76 0v64Z" fill="url(#${uid})" stroke="${a}" stroke-opacity=".6"/>`;
    const n = 6 + rng.int(6);
    for (let i = 0; i < n; i++) { const an = i / n * 6.283 + rng.next() * .3; s += `<path d="M100 62L${100 + Math.cos(an) * 46} ${62 + Math.sin(an) * 46}L${100 + Math.cos(an + .13) * 46} ${62 + Math.sin(an + .13) * 46}Z" fill="${a}" opacity=".14"/>`; }
    s += `<circle cx="100" cy="62" r="29" fill="none" stroke="#e8c27a" stroke-opacity=".7" stroke-width="1.4" stroke-dasharray="${3 + rng.int(10)} ${3 + rng.int(6)}"/>`;
    for (let i = 0; i < 12; i++) s += `<circle cx="${66 + rng.int(68)}" cy="${30 + rng.int(84)}" r="${(.5 + rng.next() * 1.6).toFixed(1)}" fill="${rng.chance(.5) ? a : '#ffffff'}" opacity="${(.3 + rng.next() * .6).toFixed(2)}"/>`;
    s += glyph(tags[0], '#0c0b11', 77, 40, 48) + glyph(tags[0], a, 76, 38, 48) + glyph(tags[0], '#ffffff', 85, 47, 30, 'opacity=".22"');
    for (const x of [28, 172]) s += `<circle cx="${x}" cy="66" r="30" fill="url(#f${uid})"/><path d="M${x - 8} 78h16l-4 9h-8Z" fill="#6e5230" stroke="#d6a85c"/><path d="M${x - 6} 78l2-10 3 5 2-12 3 9 2-4v12Z" fill="#ff7a1f"/><path d="M${x - 3} 78l3-9 3 9Z" fill="#ffe08a"/>`;
    s += '<path d="M46 124h108v6H46Z" fill="#3b3847"/>';
    if (tags[1]) s += `<circle cx="140" cy="104" r="17" fill="#1b1924" stroke="#d9b06a" stroke-width="2"/>` + glyph(tags[1], b, 129, 93, 22);
    return s + '</svg>';
  }

  OMW.Art = { TILE, kit, drawTower, drawEnemy, brazier, icon, card, glyph, TAGCOL };
})();
