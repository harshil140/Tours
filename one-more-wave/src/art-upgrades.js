'use strict';
/* === tower upgrades === every level can be seen. The first path dresses a tower in ivory and gold, the second in dark
   steel and glowing trim; ornaments are painted pieces cut by tools/slice_walks.py. art-painted.js draws the result. */
(function () {
  const OMW = globalThis.OMW, Art = OMW.Art, TAU = Math.PI * 2, { Pen, TOWERS } = OMW;

  /* [from tier, picture, height, x, foot y, options]; x and y in board units from the middle of the tile.
     both: mirrored pair; back: behind the tower; hue: degrees to turn the colour; frame: from a walk strip */
  /* two flags on their poles, both flown by the same wind */
  const flags = (tier, h, x, y) => [[tier, 'o_flag', h, h * .5 - x, y], [tier, 'o_flag', h, h * .5 + x, y]];
  const both = { both: 1 }, backs = { both: 1, back: 1 }, back = { back: 1 };
  const KIT = {
    ballista: [[[1, 'u_shield', 12, 0, 17], [2, 'o_post', 24, 19, 10, both], ...flags(3, 14, 15, -25)], [[1, 'a_archer', 22, -16, 20, { frame: 1 }], [2, 'a_archer', 22, 17, 20, { frame: 1 }], [3, 'o_brazier', 11, 15, -21, both]]],
    inferno: [[[1, 'o_brazier', 12, -18, 17], [2, 'o_brazier', 12, 18, 17], [3, 'o_halo', 25, 0, -18, back]], [[1, 'o_post', 21, -19, 13], [2, 'o_post', 21, 19, 13], [3, 'o_pillar', 27, 20, 6, backs], [3, 'o_brazier', 12, 20, -17, both]]],
    frost: [[[1, 'o_shard', 15, -18, 17], [2, 'o_ice', 21, 19, 17], [3, 'o_ice', 30, 13, -4, backs]], [[1, 'u_rune', 11, 0, 17], [2, 'o_shard', 18, 19, 16, both], [3, 'o_orb', 13, 18, -10, { both: 1, hue: -75 }]]],
    venom: [[[1, 'o_skull', 11, 0, 17], [2, 'o_fang', 16, 18, 17, both], [3, 'o_horn', 34, 15, 4, backs]], [[1, 'o_vat', 17, -19, 17], [2, 'o_vat', 17, 19, 17], [3, 'f_gas', 20, 20, 0, backs]]],
    tesla: [[[1, 'o_orb', 11, -18, 16], [2, 'o_orb', 11, 18, 16], [3, 'o_halo', 27, 0, -14, back]], [[1, 'u_crystal', 15, -18, 17], [2, 'u_crystal', 15, 18, 17], [3, 'o_orb', 11, 20, -8, both]]],
    mortar: [[[1, 'u_shield', 12, 0, 16], [2, 'o_brazier', 12, 19, 15, both], [3, 'o_pillar', 27, 21, 8, backs]], [[1, 's_crate', 13, -19, 18], [2, 's_crates', 15, 19, 18], ...flags(3, 14, 16, -10)]],
    chronos: [[[1, 'o_gear', 14, -17, 17], [2, 'o_gear', 14, 17, 17], [3, 'o_halo', 30, 0, -12, back]], [[1, 'u_clock', 14, 0, 18], [2, 'o_orb', 12, 18, 15, { both: 1, hue: -100 }], [3, 'o_gear', 22, 17, -6, backs]]],
    midas: [[[1, 'u_coins', 13, -17, 18], [2, 'u_chest', 14, 17, 18], [3, 'u_crown', 13, 0, -21]], [[1, 'u_shield', 12, 0, 17], [2, 'u_coins', 14, 18, 18, both], [3, 'o_pillar', 27, 20, 4, backs]]],
    parasite: [[[1, 'o_fang', 15, -17, 18], [2, 'o_fang', 15, 17, 18, { flip: 1 }], [3, 'o_horn', 38, 15, 6, backs]], [[1, 'o_egg', 12, 17, 18], [2, 'o_egg', 14, -17, 18], [3, 'o_egg', 13, 17, -4, both]]],
    reactor: [[[1, 'o_cell', 19, 19, 16], [2, 'o_cell', 19, -20, 16], [3, 'o_halo', 30, 0, -10, back]], [[1, 'u_rune', 12, 0, 18], [2, 'o_orb', 12, 19, 15, { both: 1, hue: -75 }], [3, 'u_crystal', 18, 18, -6, { both: 1, back: 1, hue: -80 }]]],
    barracks: [[[1, 'u_swords', 14, 0, 0], [2, 'o_brazier', 12, 19, 16, both], [3, 'u_crown', 13, 0, -19]], [[1, 'o_flag', 15, 22, -15], [2, 'o_flag', 15, -8, -15], [3, 'o_statue', 21, 18, 18, both]]],
    mirror: [[[1, 'o_brazier', 12, -18, 17], [2, 'o_brazier', 12, 18, 17], [3, 'o_halo', 34, 0, -14, back]], [[1, 'u_rune', 11, 0, 17], [2, 'o_shard', 18, 18, 16, both], [3, 'o_shard', 21, 17, -10, backs]]],
    gale: [[[1, 'f_wind', 15, 17, 16], [2, 'o_post', 24, 19, 12, both], ...flags(3, 14, 11, -8)], [[1, 'u_rune', 12, 0, 18], [2, 'o_orb', 12, 18, 15, { both: 1, hue: -100 }], [3, 'u_crystal', 17, 14, -10, { both: 1, back: 1, hue: -95 }]]],
    bone: [[[1, 'o_skull', 12, -17, 18], [2, 'o_skull', 12, 17, 18], [3, 'o_horn', 42, 16, 8, backs]], [[1, 'o_candle', 14, 17, 18], [2, 'o_candle', 14, -17, 18], [3, 'u_crystal', 17, 18, -4, { both: 1, back: 1 }]]]
  };
  /* fused towers have no paths; mastery gilds them */
  const MASTER = [[1, 'o_brazier', 12, 21, 17, both], [2, 'o_post', 25, 23, 8, backs], [3, 'u_crown', 12, 0, 20]];

  /* a and b are the two path tiers; mastery counts for towers that have none */
  const stageOf = (type, a, b, emp) => {
    if (TOWERS[type].fused) { const s = emp >= 6 ? 3 : emp >= 3 ? 2 : emp >= 1 ? 1 : 0; return { a: s, b: 0, dark: false, stage: s }; }
    return { a: a || 0, b: b || 0, dark: (b || 0) > (a || 0), stage: Math.max(a || 0, b || 0) };
  };

  /* repaint stone, timber and trim, leaving the outlines and the glowing parts alone */
  const skins = {}, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function skin(name, type, dark, stage) {
    const im = Art.img(name); if (!im || stage < 2) return im;
    const key = name + dark + stage; if (skins[key]) return skins[key];
    const v = document.createElement('canvas'), w = v.width = v.naturalWidth = im.naturalWidth, h = v.height = v.naturalHeight = im.naturalHeight, g = v.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    let px; try { px = g.getImageData(0, 0, w, h); } catch (e) { return im; }
    const d = px.data, full = stage >= 3, tone = rgb(TOWERS[type].color), mix = (i, r, gg, b, q) => { d[i] += (r - d[i]) * q; d[i + 1] += (gg - d[i + 1]) * q; d[i + 2] += (b - d[i + 2]) * q; };
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      const r = d[i], e = d[i + 1], b = d[i + 2], hi = Math.max(r, e, b), lo = Math.min(r, e, b), s = hi ? (hi - lo) / hi : 0, l = (r * .35 + e * .5 + b * .15) / 255;
      if (hi < 38) continue;
      const lift = Math.min(1, (hi - 38) / 40), warm = r >= e && e >= b && (e - b) / (hi - lo + 1) > .28;
      if (s < .36) { /* stone */
        if (dark) { const m = Math.pow(l, .8) * (full ? .86 : .92), z = full ? .34 : .18; mix(i, 255 * m * (.8 * (1 - z)) + tone[0] * m * z * 1.4, 255 * m * (.86 * (1 - z)) + tone[1] * m * z * 1.4, 255 * m * (1.06 * (1 - z)) + tone[2] * m * z * 1.4, lift * (full ? .95 : .7)); }
        else { const m = Math.pow(l, full ? .62 : .8) * 1.04; mix(i, 255 * m, 244 * m, 218 * m, lift * (full ? .92 : .65)); }
      } else if (warm && s < .86 && hi < 236) { /* timber, bronze and gold */
        if (dark) { const m = Math.pow(l, .8) * 1.15; mix(i, 214 * m, 232 * m, 268 * m, lift * (full ? .85 : .5)); }
        else { const m = Math.pow(l, .72) * 1.25; mix(i, Math.min(255, 290 * m), 214 * m, 84 * m * (.6 + l), lift * (full ? .8 : .5)); }
      } else if (full) { const k = 1.14; d[i] = Math.min(255, r * k); d[i + 1] = Math.min(255, e * k); d[i + 2] = Math.min(255, b * k); }
    }
    g.putImageData(px, 0, 0); return (skins[key] = v);
  }

  const hued = {};
  function turned(im, name, hue) {
    if (!hue) return im; if (hued[name + hue]) return hued[name + hue];
    const v = document.createElement('canvas'); v.width = v.naturalWidth = im.naturalWidth; v.height = v.naturalHeight = im.naturalHeight; const g = v.getContext('2d');
    /* 'hue' blending instead of a filter: older phone browsers lack canvas filters */
    g.drawImage(im, 0, 0); g.globalCompositeOperation = 'hue'; g.fillStyle = `hsl(${(275 + hue + 360) % 360} 90% 55%)`; g.fillRect(0, 0, v.width, v.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0);
    return (hued[name + hue] = v);
  }
  function piece(g, [, name, h, x, y, o], side) {
    let im = Art.img(name); if (!im) return; o = o || {}; im = turned(im, name, o.hue);
    const cells = o.frame === undefined ? 1 : 8, iw = im.naturalWidth / cells, ih = im.naturalHeight, w = h * iw / ih;
    g.save(); g.translate(x * side, y); if ((side < 0) !== !!o.flip) g.scale(-1, 1);
    if (y > 8) Pen(g).ell(0, -.5, Math.min(w * .5, 9), 2, '#0007');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, iw * (o.frame || 0), 0, iw, ih, -w / 2, -h, w, h); g.restore();
  }
  function dress(g, type, st, behind) {
    const kit = KIT[type] || [MASTER, []];
    [st.a, st.b].forEach((tier, p) => { for (const it of kit[p]) if (it[0] <= tier && !!(it[5] && it[5].back) === behind) { piece(g, it, 1); if (it[5] && it[5].both) piece(g, it, -1); } });
  }
  /* the footing grows from bare earth to a ringed dais */
  function dais(g, w, st, color) {
    if (!st.stage) return; const n = st.stage, p = Pen(g), rx = Math.min(20.4 + n * .5, w * (.5 + n * .025)), ry = rx * .42, y = 11;
    const [top, side, trim] = st.dark ? ['#76809c', '#363d56', '#cfe2ff'] : ['#cdbb98', '#7a6648', '#ffd257'];
    g.fillStyle = '#0b0a10'; g.beginPath(); g.ellipse(0, y + 3, rx + .8, ry + .9, 0, 0, TAU); g.fill();
    p.ell(0, y + 2.4, rx, ry, side); p.ell(0, y, rx, ry, top);
    if (n > 1) { g.strokeStyle = trim; g.lineWidth = n > 2 ? 1.6 : 1; g.beginPath(); g.ellipse(0, y, rx - 1.2, ry - .8, 0, 0, TAU); g.stroke(); }
    if (n > 2) for (let i = 0; i < 9; i++) { const q = i / 8 * Math.PI, x = Math.cos(q) * (rx - .2), z = y + 1.6 + Math.sin(q) * ry; p.ell(x, z, 1.5, 1.5, '#0b0a10'); p.ell(x, z, 1, 1, color); }
  }
  Art.stage = { of: stageOf, skin, dress, dais };
})();
