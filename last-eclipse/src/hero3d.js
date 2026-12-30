/* The hero drawn live in 3D, with the six weapons solid in the hands. One skeleton, rigid parts, weapons as solid things fixed in the hands, every picture computed anew (no stored frames).
   Own little renderer: into a picture of its own (with depth and smooth edges), then laid into the field where the flat hero used to stand. X forward, Y left, Z up. */
(function (LE) {
  const V = (x, y, z) => [x, y, z], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), TAU = Math.PI * 2;
  /* matrices, column by column as the graphics chip reads them */
  const basis = (x, y, z, t) => [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, t[0], t[1], t[2], 1];
  const mm = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const at = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const dir = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
  const T = (x, y, z) => basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [x, y, z]), Rx = a => basis([1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)], [0, 0, 0]), Ry = a => basis([Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)], [0, 0, 0]), Rz = a => basis([Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1], [0, 0, 0]);
  const frame = (from, along, up = [0, 0, 1]) => { const x = nrm(along); let y = sub(up, mul(x, dot(up, x))); if (len(y) < 1e-3) y = cross(x, [1, 0, 0]); y = nrm(y); return basis(x, y, cross(x, y), from); };
  /* ---------- shapes: points, their facing, their colour (the fourth number: how much it glows) ---------- */
  const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const mesh = () => ({ v: [], i: [] });
  const vert = (m, p, n, c, e = 0) => { m.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], e); return m.v.length / 10 - 1; };
  function grid(m, nu, nv, f, c, e) { const base = m.v.length / 10; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), du = sub(f(Math.min(1, u + 1e-3), v), f(Math.max(0, u - 1e-3), v)), dv = sub(f(u, Math.min(1, v + 1e-3)), f(u, Math.max(0, v - 1e-3))); let n = cross(du, dv); if (len(n) < 1e-9) n = p; vert(m, p, nrm(n), typeof c === 'function' ? c(u, v) : c, e); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1; m.i.push(a, b, d + 1, a, d + 1, d); } return m; }
  const ball = (m, c, r, col, e = 0, M) => grid(m, 16, 11, (u, v) => { const a = u * TAU, b = (v - .5) * Math.PI; let p = [Math.cos(b) * Math.cos(a) * r[0], Math.cos(b) * Math.sin(a) * r[1], Math.sin(b) * r[2]]; if (M) p = dir(M, p); return add(c, p); }, col, e);
  const tube = (m, a, b, r0, r1, col, e = 0, n = 12) => { const ax = sub(b, a), F = frame(a, ax); const y = [F[4], F[5], F[6]], z = [F[8], F[9], F[10]]; return grid(m, n, 1, (u, v) => { const t = u * TAU, r = r0 + (r1 - r0) * v; return add(add(a, mul(ax, v)), add(mul(y, Math.cos(t) * r), mul(z, Math.sin(t) * r))); }, col, e); };
  const lathe = (m, prof, col, e = 0, n = 28, warp) => grid(m, n, prof.length - 1, (u, v) => { const k = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(k)), f = k - i, r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f, z = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f, t = u * TAU, p = [Math.cos(t) * r, Math.sin(t) * r, z]; return warp ? warp(p, t, v) : p; }, col, e);
  const slab = (m, pts, th, col, e = 0) => { /* a flat piece with a ridge: blades, feathers */ const n = pts.length; for (let i = 0; i < n - 1; i++) for (const s of [1, -1]) { const [x0, w0] = pts[i], [x1, w1] = pts[i + 1]; for (const side of [1, -1]) { const q = [[x0, 0, s * th], [x1, 0, s * th], [x1, side * w1, 0], [x0, side * w0, 0]], nn = nrm(cross(sub(q[1], q[0]), sub(q[3], q[0]))), N = dot(nn, [0, 0, s]) < 0 ? mul(nn, -1) : nn, b = q.map(p => vert(m, p, N, col, e)); m.i.push(b[0], b[1], b[2], b[0], b[2], b[3]); } } return m; };
  /* a curved blade: a spine (where each point lies) and how broad it is there, with a ridge along the middle */
  const sickle = (m, spine, broad, col, e, n = 14) => { for (const up of [1, -1]) for (let i = 0; i < n; i++) { const q = [i / n, (i + 1) / n].map(t => { const p = spine(t), w = broad(t); return [[p[0] + w, p[1], p[2]], [p[0], p[1], p[2] + up * (w * .22 + .004)], [p[0] - w, p[1], p[2]]]; }); for (let k = 0; k < 2; k++) { const a = q[0][k], b = q[1][k], c = q[1][k + 1], d = q[0][k + 1]; let nn = nrm(cross(sub(b, a), sub(d, a))); if (nn[2] * up < 0) nn = mul(nn, -1); const v = [a, b, c, d].map(p => vert(m, p, nn, col, e)); m.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); } } return m; };
  const TRAIL = { pole: [.3, 1.38, [.4, .76, 1]], heavy: [.3, 1.24, [1, .7, .24]], scythe: [.45, 1.42, [.18, .9, .72]], dual: [.56, 1.08, [1, .22, .46]] /* the staff thrusts: no sweeping trail */ };
  /* ---------- the hero and what she holds ---------- */
  const COAT = hex('#e3c492'), DARK = hex('#5a3434'), BOOT = hex('#6e3c22'), GLOVE = hex('#7a4426'), GOLD = hex('#f0b038'), HAT = hex('#7c1c2c'), CAPE = hex('#d0262c'), SKIN = hex('#f2bc92'), HAIR = hex('#8e3a1a'), FUR = hex('#f4e8d4'), SLEEVE = hex('#8c2c34'), MITT = hex('#b4713e'), STEEL = hex('#c8d4ee'), NIGHT = hex('#40305e'), ICE = hex('#bfeaff'), WOOD = hex('#7a4a28'), LEAF = hex('#6cae3c');
  function build() {
    const P = {}, M = (n, f) => { const m = mesh(); f(m); P[n] = m; };
    M('trunk', m => { lathe(m, [[.215, -.12], [.19, -.04], [.152, .08], [.168, .22], [.175, .3], [.12, .38], [.02, .41]], COAT); lathe(m, [[.225, -.135], [.222, -.105], [.214, -.085]], GOLD); lathe(m, [[.157, .055], [.172, .085], [.158, .115]], GLOVE); ball(m, [.172, 0, .085], [.02, .04, .036], GOLD, .15); for (const s of [-1, 1]) { ball(m, [0, s * .17, .34], [.095, .085, .07], GLOVE); ball(m, [0, s * .2, .375], [.05, .06, .02], GOLD); } lathe(m, [[.1, .33], [.14, .37], [.11, .43], [.06, .44]], CAPE); /* a strap across the back */ let a = [-.13, .15, .32]; for (const b of [[-.185, .06, .23], [-.19, -.04, .15], [-.16, -.13, .08]]) { tube(m, a, b, .022, .022, GLOVE, 0, 6); a = b; } });
    M('head', m => { ball(m, [0, 0, 0], [.138, .132, .145], SKIN); ball(m, [-.028, 0, .012], [.146, .148, .142], HAIR); for (const s of [-1, 1]) { ball(m, [.125, s * .05, -.005], [.012, .02, .03], hex('#2a1420')); tube(m, [.07, s * .125, .0], [.06, s * .13, -.19], .04, .012, HAIR); } });
    M('hat', m => { lathe(m, [[.13, .052], [.2, .035], [.262, .0], [.285, -.022]], HAT, 0, 40, (p, t) => [p[0] * 1.05, p[1], p[2] - .018 * Math.cos(t * 2)]); lathe(m, [[.285, -.028], [.27, -.04], [.2, -.012], [.12, .02]], mul(HAT, .7), 0, 40, (p, t) => [p[0] * 1.05, p[1], p[2] - .018 * Math.cos(t * 2)]); lathe(m, [[.288, -.03], [.292, -.02], [.284, -.012]], GOLD, .1, 48, (p, t) => [p[0] * 1.05, p[1], p[2] - .018 * Math.cos(t * 2)]); lathe(m, [[.14, .035], [.13, .09], [.108, .145], [.082, .2], [.05, .25], [.02, .29], [.004, .305]], HAT, 0, 28, (p, t, v) => [p[0] - .2 * v * v, p[1], p[2] - .05 * v * v * v]); lathe(m, [[.143, .048], [.136, .092], [.13, .1]], GOLD, .1); ball(m, [-.2, 0, .255], [.03, .03, .03], GOLD, .2); ball(m, [.134, 0, .072], [.014, .03, .028], hex('#ffc247'), .9); for (let i = 0; i < 12; i++) { const t = i / 11, p = [.03 - .34 * t, .12 + .07 * Math.sin(t * 2.4), .09 + .14 * Math.sin(t * 2.6)], w = .055 * Math.sin(Math.PI * (t * .85 + .1)); ball(m, p, [.035, w, .012], i > 9 ? GOLD : FUR, .05); } });
    /* sleeves in the hat's colour, full at the shoulder, and leather bracers: the arms stand out from the coat, so that every gesture reads */
    M('arm', m => { tube(m, [0, 0, 0], [.62, 0, 0], .086, .064, SLEEVE); tube(m, [.62, 0, 0], [1, 0, 0], .064, .054, SLEEVE); tube(m, [.56, 0, 0], [.68, 0, 0], .07, .07, GOLD, .1); });
    M('fore', m => { tube(m, [0, 0, 0], [.34, 0, 0], .056, .05, SLEEVE); tube(m, [.3, 0, 0], [1, 0, 0], .064, .072, GLOVE); tube(m, [.28, 0, 0], [.36, 0, 0], .072, .072, GOLD, .1); tube(m, [.86, 0, 0], [.95, 0, 0], .08, .08, GOLD, .1); });
    M('joint', m => ball(m, [0, 0, 0], [.059, .059, .059], SLEEVE));
    /* the last lantern, at the hip */
    M('lamp', m => { tube(m, [0, 0, .02], [0, 0, -.04], .008, .008, GOLD); tube(m, [0, 0, -.035], [0, 0, -.055], .02, .05, GOLD, .1, 8); ball(m, [0, 0, -.095], [.04, .04, .045], hex('#ffd98a'), 1); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4; tube(m, [Math.cos(a) * .042, Math.sin(a) * .042, -.052], [Math.cos(a) * .036, Math.sin(a) * .036, -.14], .006, .006, GOLD, .1, 5); } tube(m, [0, 0, -.135], [0, 0, -.158], .046, .024, GOLD, .1, 8); });
    M('hand', m => { ball(m, [.01, 0, 0], [.058, .056, .056], MITT); for (let i = 0; i < 4; i++) ball(m, [.045, -.036 + i * .024, -.012], [.026, .014, .022], MITT); });
    /* a fist closed round a haft that runs along X: the palm on the arm's side, the fingers round the far side, the thumb over the top */
    M('fist', m => { ball(m, [0, -.02, 0], [.052, .042, .05], MITT); for (let i = 0; i < 4; i++) ball(m, [-.036 + i * .024, .026, 0], [.0125, .036, .044], MITT); ball(m, [.032, -.006, .042], [.026, .022, .018], MITT); });
    M('cuff', m => tube(m, [0, 0, 0], [1, 0, 0], .05, .042, GOLD, .1, 8));
    M('thigh', m => { tube(m, [0, 0, 0], [1, 0, 0], .082, .064, DARK); }); M('shin', m => { tube(m, [0, 0, 0], [1, 0, 0], .066, .05, BOOT); tube(m, [-.02, 0, 0], [.16, 0, 0], .084, .08, hex('#8a5230')); }); M('knee', m => ball(m, [0, 0, 0], [.066, .066, .066], DARK)); M('foot', m => { ball(m, [.04, 0, .0], [.105, .062, .052], BOOT); ball(m, [-.02, 0, .015], [.058, .055, .055], BOOT); });
    M('braid', m => ball(m, [0, 0, 0], [1, 1, 1], HAIR)); M('tie', m => ball(m, [0, 0, 0], [1, 1, 1], GOLD));
    /* the great sword as its own picture shows it: dark steel with a bright jagged edge, a horned guard, rings of violet light, a ringed pommel */
    M('sword', m => { const DARKS = hex('#453a62'), IRON = hex('#77728c'), EDGE = hex('#cfd2e6'), WRAP = hex('#3a2430'), VIO = hex('#b062ff'), CORE = hex('#f0dcff');
      const ring = (x, r, w, c, e = 0, n = 14) => { for (let k = 0; k < n; k++) { const a = k * TAU / n, b = (k + 1) * TAU / n; tube(m, [x + Math.cos(a) * r, Math.sin(a) * r, 0], [x + Math.cos(b) * r, Math.sin(b) * r, 0], w, w, c, e, 6); } };
      tube(m, [-.2, 0, 0], [.08, 0, 0], .026, .03, WRAP); for (let i = 0; i < 6; i++) tube(m, [-.17 + i * .042, 0, 0], [-.152 + i * .042, 0, 0], .033, .033, IRON);
      ring(-.26, .052, .016, IRON, 0, 10); ball(m, [-.26, 0, 0], [.032, .032, .032], VIO, 1); tube(m, [-.31, 0, 0], [-.37, 0, 0], .018, .002, IRON);
      for (const s of [-1, 1]) { let a = [.12, s * .05, 0]; for (const [x, y, r] of [[.09, .17, .042], [.14, .27, .032], [.25, .31, .02], [.34, .27, .002]]) { const b = [x, s * y, 0]; tube(m, a, b, r + .012, r, IRON); a = b; } tube(m, [.1, s * .14, 0], [.01, s * .23, 0], .028, .002, IRON); }
      slab(m, [[.2, .11], [.33, .13], [.37, .098], [.47, .128], [.52, .096], [.8, .09], [.86, .132], [.94, .088], [1.05, .1], [1.3, 0]], .02, EDGE);
      slab(m, [[.2, .082], [.34, .096], [.5, .07], [.82, .064], [.9, .074], [1.05, .066], [1.22, 0]], .028, DARKS);
      slab(m, [[.24, .016], [.55, .024], [.95, .014], [1.13, 0]], .034, VIO, .95);
      ball(m, [.15, 0, 0], [.085, .085, .05], IRON); ring(.15, .062, .018, VIO, .95); ball(m, [.15, 0, 0], [.04, .04, .056], DARKS);
      ball(m, [.62, 0, 0], [.048, .048, .038], VIO, .9); ball(m, [.62, 0, 0], [.022, .022, .046], CORE, 1); });
    M('hammer', m => { const HAFT = hex('#4a2c4e'), HEAD = hex('#aeb4cc'), DEEP = hex('#5c587a'), STAR = hex('#ffe7a0'), WARM = hex('#ffc44a');
      tube(m, [-.2, 0, 0], [.48, 0, 0], .027, .034, HAFT); ball(m, [-.23, 0, 0], [.045, .045, .045], GOLD, .15); ball(m, [-.28, 0, 0], [.022, .022, .022], STAR, 1); for (let i = 0; i < 5; i++) tube(m, [-.13 + i * .045, 0, 0], [-.105 + i * .045, 0, 0], .034, .034, GOLD, .1); tube(m, [.4, 0, 0], [.48, 0, 0], .044, .062, GOLD, .15);
      const X = .87, first = m.v.length; tube(m, [X, -.1, 0], [X, .1, 0], .09, .09, DEEP, 0, 8); tube(m, [X, -.035, 0], [X, .035, 0], .108, .108, GOLD, .15, 8);
      for (const s of [-1, 1]) { tube(m, [X, s * .09, 0], [X, s * .25, 0], .092, .15, HEAD, 0, 8); tube(m, [X, s * .235, 0], [X, s * .275, 0], .165, .165, GOLD, .15, 8); tube(m, [X, s * .27, 0], [X, s * .305, 0], .15, .11, DEEP, 0, 8); tube(m, [X, s * .3, 0], [X, s * .315, 0], .075, .075, WARM, .75, 8); ball(m, [X, s * .32, 0], [.045, .02, .045], STAR, 1); for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + TAU / 8; tube(m, [X + Math.cos(a) * .05, s * .315, Math.sin(a) * .05], [X + Math.cos(a) * .12, s * .31, Math.sin(a) * .12], .014, .002, STAR, 1, 5); }
        for (const z of [-1, 1]) ball(m, [X, s * .17, z * .118], [.022, .06, .012], STAR, .9); }
      tube(m, [X + .08, 0, 0], [X + .24, 0, 0], .05, .004, GOLD, .25, 8); ball(m, [X + .095, 0, 0], [.04, .055, .055], STAR, .85);
      for (let i = first; i < m.v.length; i += 10) { m.v[i] = .66 + (m.v[i] - X) * 1.34; m.v[i + 1] *= 1.34; m.v[i + 2] *= 1.34; } /* the head: a third larger, on a short handle (the player's wish) */ });
    M('bow', m => { /* lies along Y, bent back at the ends; the grip at the hand */ for (const s of [-1, 1]) { let prev = [0, 0, 0]; for (let i = 1; i <= 14; i++) { const t = i / 14, p = [-.2 * t * t + .05 * Math.max(0, t - .8) * 5 * .3, s * .56 * t, .012 * Math.sin(t * 9)]; tube(m, prev, p, .036 * (1 - t * .7) + .008, .036 * (1 - (i + 1) / 14 * .7) + .006, i % 5 === 0 ? GOLD : WOOD); if (i % 3 === 1) ball(m, add(p, [.03, 0, .02]), [.055, .025, .012], LEAF, .05); prev = p; } ball(m, prev, [.022, .022, .022], GOLD, .2); } tube(m, [0, -.09, 0], [0, .09, 0], .042, .042, GLOVE); ball(m, [.04, 0, 0], [.025, .03, .03], hex('#7dffc0'), 1); });
    M('scythe', m => { const HAFT = hex('#3a3050'), BLADE = hex('#cfeee8'), SPIRIT = hex('#7dffd8');
      tube(m, [-.42, 0, 0], [.96, 0, 0], .024, .028, HAFT); ball(m, [-.45, 0, 0], [.04, .04, .04], STEEL); for (const x of [-.06, .2, .84]) tube(m, [x, 0, 0], [x + .06, 0, 0], .036, .036, STEEL); ball(m, [.93, 0, 0], [.075, .065, .065], HAFT); ball(m, [.93, 0, .06], [.032, .032, .03], SPIRIT, 1);
      sickle(m, t => [.95 + .1 * Math.sin(t * 2.2) - .42 * t * t, .06 + .68 * t, 0], t => .115 * (1 - t) + .004, BLADE, 0); sickle(m, t => [.95 + .1 * Math.sin(t * 2.2) - .42 * t * t - (.115 * (1 - t) + .004), .06 + .68 * t, 0], t => .026 * (1 - t) + .002, SPIRIT, 1); tube(m, [.95, -.03, 0], [.8, -.17, 0], .032, .003, BLADE); });
    /* the chain sickle as its picture shows it: a short blue haft with silver rings, a curved blue blade; the chain ends in a spiked ball */
    M('kama', m => { const HAFT = hex('#1f3c6e'), SILVER = hex('#c4d2ec'), BLADE = hex('#5f9be0'), EDGE = hex('#d8f2ff');
      tube(m, [-.13, 0, 0], [.34, 0, 0], .026, .03, HAFT); for (const x of [-.14, -.02, .12, .3]) tube(m, [x, 0, 0], [x + .045, 0, 0], .038, .038, SILVER);
      ball(m, [.38, 0, 0], [.058, .058, .05], SILVER);
      /* a true crescent, broad at the neck and drawn out to a point, with a bright edge on its inner side */
      const spine = t => [.4 + .17 * Math.sin(t * 2.5) - .36 * t * t, .02 + .47 * t, 0], broad = t => .095 * (1 - t) + .003; sickle(m, spine, broad, BLADE, 0); sickle(m, t => { const p = spine(t); return [p[0] - broad(t), p[1], p[2]]; }, t => .022 * (1 - t) + .002, EDGE, .9); tube(m, [.38, -.03, 0], [.3, -.13, 0], .03, .003, SILVER); ball(m, [.38, 0, .05], [.022, .022, .016], EDGE, 1); });
    M('link', m => tube(m, [0, 0, 0], [1, 0, 0], .3, .3, hex('#b8c6e2'), 0, 6)); M('link2', m => tube(m, [0, 0, 0], [1, 0, 0], .17, .17, hex('#6d7aa0'), 0, 6));
    M('bob', m => { ball(m, [0, 0, 0], [.07, .07, .07], hex('#2c4f8c')); for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) tube(m, mul(d, .05), mul(d, .125), .026, .002, hex('#c4d2ec'), 0, 6); ball(m, [0, 0, .065], [.022, .022, .016], hex('#d8f2ff'), 1); });
    M('dagger', m => { const BLADE = hex('#f3d8e4'), EDGE = hex('#ff5a86'); tube(m, [-.09, 0, 0], [.05, 0, 0], .022, .022, hex('#3a2038')); ball(m, [-.11, 0, 0], [.03, .03, .03], GOLD); tube(m, [.055, -.07, 0], [.055, .07, 0], .018, .018, GOLD);
      sickle(m, t => [.07 + .66 * t, .12 * t * t, 0], t => .062 * (1 - t * t) + .003, BLADE, 0); sickle(m, t => [.07 + .66 * t, .12 * t * t - (.062 * (1 - t * t) + .003), 0], t => .022 * (1 - t) + .002, EDGE, 1); });
    M('staff', m => { const HAFT = hex('#4a2a22'), TRIM = hex('#e8a24a'), ORB = hex('#ff8a2a');
      tube(m, [-.5, 0, 0], [.72, 0, 0], .022, .03, HAFT); ball(m, [-.52, 0, 0], [.035, .035, .035], TRIM, .2); for (const x of [-.1, .08, .62]) tube(m, [x, 0, 0], [x + .05, 0, 0], .037, .037, TRIM, .15);
      for (const s of [-1, 1]) sickle(m, t => [.72 + .34 * Math.sin(t * 1.9), s * (.04 + .17 * Math.sin(t * 3.14) * (1 - .35 * t)), 0], t => .045 * (1 - t) + .004, TRIM, .2);
      ball(m, [.93, 0, 0], [.085, .085, .085], ORB, .9); ball(m, [.93, 0, 0], [.045, .045, .045], hex('#ffe7a8'), 1); });
    M('string', m => tube(m, [0, 0, 0], [1, 0, 0], .0065, .0065, hex('#bfffd8'), .8, 5));
    M('arrow', m => { tube(m, [0, 0, 0], [.72, 0, 0], .012, .012, hex('#e8d8b0'), .2, 6); slab(m, [[.7, .05], [.86, 0]], .012, hex('#d8fff0'), .9); for (let k = 0; k < 3; k++) ball(m, [.06 + k * .03, 0, 0], [.02, .045 - k * .012, .004], hex('#7dffc0'), .7); });
    return P;
  }
  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c; uniform mat4 M; uniform vec4 cam; uniform float fat, flat_; out vec3 vn; out vec4 vc;
  const float CE = .669, SE = .743;
  void main(){ vec3 nn = normalize(mat3(M) * n); vec3 w = (M * vec4(p, 1.)).xyz + nn * fat; if (flat_ > .5) w = vec3(w.x + w.z * .85, w.y - w.z * .12, 0.);
    vn = nn; vc = c; float sx = w.x, sy = w.z * CE + w.y * SE, d = -w.y * CE + w.z * SE; gl_Position = vec4(sx * cam.x + cam.z, -(sy * cam.y + cam.w), -d * .18, 1.); }`;
  const FS = `#version 300 es
  precision mediump float; in vec3 vn; in vec4 vc; uniform vec4 tint; uniform float mode; out vec4 o;
  void main(){ if (mode > 2.5) { /* the trail: flowing strands of light behind the head of the weapon, the brightest along where the tip went; it thins and breaks up towards its end */ float k = vc.r, e = vc.a; float fade = smoothstep(0., .45, k); float body = k * e * e * e * .5; float flow = sin(k * 11. + e * 7.) * 2.2 + sin(k * 23. - e * 3.); float strands = pow(.5 + .5 * sin(e * 31. + flow), 7.) * k * smoothstep(.12, .75, e) * .75; float edge = k * smoothstep(.86, .97, e) * (1. - smoothstep(.97, 1., e) * .7) * .9; float a = (body + strands + edge) * fade; o = vec4(tint.rgb * a * .95 + vec3((edge * .24 + strands * .08) * fade), a); return; } if (mode > 1.5) { o = vec4(.04, .02, .08, .34); return; } if (mode > .5) { o = vec4(.07, .03, .1, 1.); return; }
    vec3 n = normalize(vn); if (!gl_FrontFacing) n = -n; vec3 L = normalize(vec3(-.55, -.45, .72)); float d = dot(n, L); float k = smoothstep(-.12, .06, d) * .45 + smoothstep(.45, .62, d) * .35; vec3 base = vc.rgb; vec3 col = base * (vec3(.42, .42, .66) + k * vec3(1.02, .93, .8));
    float rim = pow(1. - max(0., dot(n, normalize(vec3(0., -.669, .743)))), 2.2) * smoothstep(-.3, .6, dot(n, normalize(vec3(.8, .5, .3)))); col += vec3(.35, .55, 1.) * rim * .55; col = mix(col, base * 1.15, clamp(vc.a, 0., 1.)); col = mix(col, vec3(1.), tint.a * tint.r); o = vec4(col, 1.); }`;
  const QV = `#version 300 es
  layout(location=0) in vec2 p; uniform vec4 box; uniform vec2 s; out vec2 v; void main(){ v = p; vec2 q = box.xy + p * box.zw; gl_Position = vec4(q.x / s.x * 2. - 1., 1. - q.y / s.y * 2., 0., 1.); }`;
  const QF = `#version 300 es
  precision mediump float; in vec2 v; uniform sampler2D t; uniform float a; out vec4 o; void main(){ o = texture(t, v) * a; }`;
  const SIZE = 512 /* she is small on the screen: a finer picture would only cost speed */, TILES = 5.2;
  class Hero3D {
    constructor(gl) { this.host = gl; this.g = gl.g; this.build(); this.yaw = null; this.t = 0; }
    build() {
      const g = this.g; const prog = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(q)); g.attachShader(p, q); } g.linkProgram(p); const u = {}; for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) { const a = g.getActiveUniform(p, i); u[a.name] = g.getUniformLocation(p, a.name); } return { p, u }; };
      this.P = prog(VS, FS); this.Q = prog(QV, QF);
      const buf = (m, use) => { const vao = g.createVertexArray(); g.bindVertexArray(vao); const vb = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, new Float32Array(m.v), use || g.STATIC_DRAW); for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 40, o); } const ib = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), g.STATIC_DRAW); g.bindVertexArray(null); return { vao, vb, n: m.i.length }; };
      this.buf = buf; this.parts = {}; const all = build(); for (const k in all) this.parts[k] = buf(all[k]); this.dyn = {};
      this.qvao = g.createVertexArray(); g.bindVertexArray(this.qvao); const q = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, q); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindVertexArray(null);
      this.tex = g.createTexture(); g.activeTexture(g.TEXTURE12); g.bindTexture(g.TEXTURE_2D, this.tex); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, SIZE, SIZE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      this.ft = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.ft); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.tex, 0);
      const rb = (fmt, att) => { const r = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, r); g.renderbufferStorageMultisample(g.RENDERBUFFER, Math.min(4, g.getParameter(g.MAX_SAMPLES)), fmt, SIZE, SIZE); g.framebufferRenderbuffer(g.FRAMEBUFFER, att, g.RENDERBUFFER, r); };
      this.fm = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.fm); rb(g.RGBA8, g.COLOR_ATTACHMENT0); rb(g.DEPTH_COMPONENT24, g.DEPTH_ATTACHMENT); g.bindFramebuffer(g.FRAMEBUFFER, null);
    }
    /* what she does at this moment: hands, weapon, bearing. q: how far the blow is, 0 to 1 */
    pose(st, mode, q, ph, t) {
      const back = this.back && (st === 'pole' || st === 'scythe' || st === 'chain'); const K = (l0, u) => { const l = back && l0.length === 7 ? [l0[0], l0[5], l0[4], l0[3], l0[2], l0[1], l0[6]] : l0, n = l.length - 1, x = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, p0 = l[Math.max(0, i - 1)], p1 = l[i], p2 = l[i + 1], p3 = l[Math.min(n, i + 2)], c = (a, b, c_, d) => .5 * (2 * b + (-a + c_) * f + (2 * a - 5 * b + 4 * c_ - d) * f * f + (-a + 3 * b - 3 * c_ + d) * f * f * f); return Array.isArray(p1) ? [0, 1, 2].map(k => c(p0[k], p1[k], p2[k], p3[k])) : c(p0, p1, p2, p3); };
      const up = h => [h[0] * 1.22, h[1] * 1.28, (h[2] - .73) * 1.05 + .82]; const o = { lean: .38 + .03 * Math.sin(t * 2.4), roll: .05 * Math.cos(t * 1.7), tw: -.3 + .05 * Math.sin(t * 1.9), drop: 0, pull: 0, nock: 1 };
      o.two = 0; o.spin = 0; const br = .025 * Math.sin(t * 2.4), sw = Math.sin(ph * TAU), cw = Math.cos(ph * TAU);
      if (mode === 'run') { o.lean = .6; o.tw = -.34 * sw; o.roll = .13 * sw; }
      if (st === 'pole') {
        if (mode === 'strike') { o.rh = up(K([[0.066, -0.289, 0.32], [.0, -.3, .86], [-.06, -.34, .86], [.38, -.08, .58], [.26, .24, .68], [.14, .24, .86], [0.066, -0.289, 0.32]], q)); o.d = K([[-0.72, -0.6, -0.27], [-.3, -.85, .72], [-.72, -.74, .56], [1, -.15, .05], [.2, 1.1, .2], [-.35, .9, .6], [-0.72, -0.6, -0.27]], q); o.tw = K([-.3, -.9, -1.2, .35, 1.05, .95, -.2], q); o.lean = K([.38, .2, .14, .62, .58, .34, .4], q); o.drop = .07 * Math.sin(q * Math.PI); o.roll = -o.tw * .25; }
        else if (mode === 'run') { o.rh = [-.08 - .1 * sw, -.36, .42]; o.d = [-.93, -.34 + .06 * sw, -.08 + .06 * cw]; }
        else if (mode === 'rest') { o.rh = [.08, -.37, .39 + br]; o.d = [-.72, -.6, -.27 + .02 * cw]; }
        if (mode === 'strike') { o.two = .17 * clamp(Math.sin(clamp(q, 0, 1) * Math.PI) * 2.4 - .3, 0, 1); o.lh = o.two > .06 ? sub(o.rh, mul(nrm(o.d), o.two)) : [.05, .29, .37]; } else o.lh = mode === 'run' ? [.02 + .3 * sw, .29, .44 + .1 * Math.abs(sw)] : [.05, .29, .37 - br];
      } else if (st === 'heavy') {      // carried on the right shoulder; to strike, both hands take it up and over and bring it down ahead
        
        if (mode === 'strike') { o.rh = up(K([[0.164, -0.195, 0.559], [.08, -.12, .86], [0, -.06, 1.12], [.42, -.03, .46], [.38, -.04, .54], [.3, -.1, .6], [0.164, -0.195, 0.559]], q)); o.d = K([[-.55, -.5, .67], [-.5, -.2, .84], [-.66, -.05, .75], [.9, 0, -.44], [.93, 0, -.3], [.5, -.2, .84], [-.55, -.5, .67]], q); o.tw = K([-.25, -.5, -.35, .16, .1, -.08, -.25], q); o.lean = K([.34, .16, .02, .88, .74, .48, .34], q); o.drop = K([0, .01, -.05, .15, .11, .04, 0], q); o.roll = 0; }
        else if (mode === 'run') { o.rh = [.2, -.26, .64 + .02 * Math.abs(sw)]; o.d = [-.56, -.5 + .04 * cw, .66]; o.tw = -.2 * sw - .1; o.lh = [.02 + .3 * sw, .29, .44 + .1 * Math.abs(sw)]; }
        else { o.lean = .34; o.tw = -.2 + .04 * Math.sin(t * 1.9); o.rh = [.2, -.25, .64 + br]; o.d = [-.55, -.5, .67 + .02 * cw]; o.lh = [.05, .29, .37 - br]; }
        o.two = 0; if (mode === 'strike') { o.two = .2 * clamp(Math.sin(clamp(q, 0, 1) * Math.PI) * 2.4 - .3, 0, 1); o.lh = o.two > .06 ? sub(o.rh, mul(nrm(o.d), o.two)) : [.05, .29, .37]; }
      
      } else if (st === 'scythe') {      // the reaper's carry: the haft rests back over the shoulder, one hand high and one low; to reap it swings wide and flat in both hands
        let grip = .24;
        if (mode === 'strike') { o.rh = up(K([[0.139, -0.297, 0.444], [.04, -.3, .72], [.08, -.3, .68], [.4, -.1, .58], [.32, .1, .6], [.24, .06, .64], [0.139, -0.297, 0.444]], q)); o.d = K([[-0.3, -0.28, 0.91], [-.7, -.64, .32], [-.2, -.97, .14], [.95, -.25, 0], [.4, .91, .1], [-.1, .98, .2], [-0.3, -0.28, 0.91]], q); o.tw = K([-.2, -.75, -.9, .1, .75, .65, -.2], q); o.lean = K([.36, .28, .3, .54, .52, .44, .36], q); o.drop = .06 * Math.sin(q * Math.PI); o.roll = -o.tw * .18; }
        else if (mode === 'run') { grip = 0; o.rh = [-.06 - .08 * sw, -.34, .46]; o.d = [-.9, -.36, .2 + .05 * cw]; o.lh = [.02 + .3 * sw, .29, .44 + .1 * Math.abs(sw)]; }
        else { grip = 0; o.rh = [.17, -.38, .52 + br]; o.d = [-.3, -.28, .91 + .02 * cw]; o.lh = [.05, .29, .37 - br]; }
        if (grip) { o.two = grip * clamp(Math.sin(clamp(q, 0, 1) * Math.PI) * 2.4 - .3, 0, 1); o.lh = o.two > .06 ? sub(o.rh, mul(nrm(o.d), o.two)) : [.05, .29, .37]; }
      } else if (st === 'chain') {      // the sickle in the right hand, the chain gathered in the left; wound back, then thrown wide on its chain and reeled in
        if (mode === 'strike') { o.rh = up(K([[0.098, -0.289, 0.34], [.1, -.2, 1.04], [.0, -.38, .88], [.52, -.06, .74], [.4, .16, .64], [.3, -.04, .66], [0.098, -0.289, 0.34]], q)); o.lh = up(K([[0.057, 0.242, 0.32], [.3, .2, .7], [.32, .2, .72], [.02, .32, .72], [.06, .3, .68], [.16, .27, .6], [0.057, 0.242, 0.32]], q)); o.d = K([[0.7, -0.55, -0.42], [-.35, .75, .55], [-.8, -.5, .35], [1, -.05, .1], [.5, .85, .1], [.6, .3, .7], [0.7, -0.55, -0.42]], q); o.tw = K([-.2, -.6, -.7, .22, .55, .25, -.2], q); o.lean = K([.36, .28, .3, .56, .52, .42, .36], q); o.drop = .06 * Math.sin(q * Math.PI); o.roll = -o.tw * .2; }
        else if (mode === 'run') { o.rh = [-.08 - .12 * sw, -.33, .44]; o.d = [-.8, -.3, .5]; o.lh = [.02 + .3 * sw, .3, .44 + .1 * Math.abs(sw)]; }
        else { o.rh = [.12, -.37, .41 + br]; o.d = [.7, -.55, -.42 + .03 * cw]; o.lh = [.07, .31, .39 - br]; }
      } else if (st === 'dual') {      // low and ready: the right blade forward, the left one turned back along the arm. Two cuts, as the game strikes: the right at the middle of the blow, the left just after
        if (mode === 'strike') { o.rh = up(K([[0.082, -0.289, 0.32], [.04, -.34, .78], [.06, -.3, .82], [.48, .02, .62], [.34, .12, .54], [.28, -.1, .56], [0.082, -0.289, 0.32]], q)); o.lh = up(K([[0.066, 0.289, 0.32], [.1, .34, .8], [.06, .34, .86], [.1, .32, .88], [.46, .06, .7], [.4, -.14, .6], [0.066, 0.289, 0.32]], q)); o.d = K([[0.62, -0.62, -0.48], [-.45, -.85, .32], [-.35, -.9, .36], [.92, -.22, -.15], [.6, .78, -.15], [.9, .1, -.2], [0.62, -0.62, -0.48]], q); o.d2 = K([[-0.62, 0.6, -0.5], [-.82, .5, .28], [-.76, .58, .3], [-.55, .8, .25], [.9, .1, .2], [.6, -.78, -.1], [-0.62, 0.6, -0.5]], q); o.tw = K([-.2, -.35, -.3, .26, -.12, -.26, -.2], q); o.lean = K([.5, .36, .38, .74, .72, .6, .5], q); o.drop = .05 + .07 * Math.sin(q * Math.PI); o.roll = 0; }
        else if (mode === 'run') { o.lean = .72; o.rh = [-.16 - .14 * sw, -.31, .44]; o.lh = [-.16 + .14 * sw, .31, .44]; o.d = [-.96, -.2, -.12]; o.d2 = [-.96, .2, -.12]; }
        else { o.lean = .5; o.drop = .05; o.tw = -.2 + .04 * Math.sin(t * 1.9); o.rh = [.1, -.37, .39 + br]; o.lh = [.08, .37, .39 - br]; o.d = [.62, -.62, -.48]; o.d2 = [-.62, .6, -.5]; }
      } else if (st === 'staff') {      // upright in the right hand; to cast it is thrust forward, the left hand reaching
        if (mode === 'strike') { o.rh = up(K([[0.164, -0.297, 0.444], [.04, -.34, .84], [.08, -.32, .9], [.48, -.12, .74], [.46, -.12, .72], [.34, -.22, .7], [0.164, -0.297, 0.444]], q)); o.lh = up(K([[0.033, 0.227, 0.301], [.3, .2, .86], [.36, .18, .9], [.46, .2, .72], [.42, .22, .7], [.26, .28, .64], [0.033, 0.227, 0.301]], q)); o.d = K([[0.12, -0.16, 0.98], [-.3, -.2, .93], [-.2, -.14, .97], [.86, 0, .5], [.82, -.04, .56], [.4, -.14, .9], [0.12, -0.16, 0.98]], q); o.tw = K([-.2, -.45, -.4, .2, .18, 0, -.2], q); o.lean = K([.34, .2, .18, .6, .56, .42, .34], q); o.drop = .05 * Math.sin(q * Math.PI); o.roll = 0; o.two = .26 * Math.min(1, Math.sin(clamp(q, 0, 1) * Math.PI) * 2.2); if (o.two > .06) o.lh = sub(o.rh, mul(nrm(o.d), o.two)); }
        else if (mode === 'run') { o.rh = [.02 - .08 * sw, -.36, .5]; o.d = [-.45, -.2, .86]; o.lh = [.02 + .3 * sw, .29, .44 + .1 * Math.abs(sw)]; }
        else { o.lean = .26; o.rh = [.2, -.38, .52 + br]; o.lh = [.04, .29, .37 - br]; o.d = [.12, -.16, .98]; }
      } else {      // the bow: side on, the bow arm out, the string to the cheek
        o.d = [1, 0, .02];
        if (mode === 'strike') { o.pull = K([.5, .9, 1, .04, 0, .15, .45], q); const loose = K([0, 0, 0, 1, .85, .45, .1], q); o.lh = [.56, .06, .92]; o.rh = [.42 - .36 * o.pull - .05 * loose, -.04 - .07 * o.pull - .2 * loose, .9 + .05 * loose]; o.tw = -.55; o.lean = .2; o.roll = 0; o.drop = .03; o.nock = q < .47 ? 1 : 0; o.draw = q < .47; }
        else if (mode === 'run') { o.lh = [.04 + .12 * sw, .36, .44]; o.d = [.86, .34, -.38]; o.rh = [.02 - .3 * sw, -.29, .44 + .1 * Math.abs(sw)]; o.nock = 0; }
        else { o.lh = [.14, .38, .43 + br]; o.d = [.84, .3, -.45]; o.rh = [.05, -.29, .37 - br]; o.nock = 0; }
      }
      /* on the run everything in the hands rides the stride: it dips with each footfall and sways against it */
      if (mode === 'run') { const v = [.04 * sw, .015 * cw, .065 * (Math.abs(sw) - .55)]; o.rh = add(o.rh, v); o.lh = add(o.lh, v); o.d = [o.d[0], o.d[1] + .09 * sw, o.d[2] + .08 * cw]; }
      o.d = nrm(o.d); if (o.d2) o.d2 = nrm(o.d2);
      if (mode === 'cast') { o.lean = .04; o.tw = 0; o.roll = 0; o.drop = .02;
        /* a small calling: the weapon is raised */
        o.rh = [.1, -.24, 1.16]; o.d = [.2, -.1, 1]; o.lh = st === 'bow' ? o.lh : [.08, .28, 1.02]; if (st === 'bow') { o.lh = [.34, .12, 1.16]; o.rh = [.02, -.1, 1.02]; o.d = [.7, 0, .7]; o.pull = 1; o.draw = true; o.nock = 1; } if (st === 'dual') { o.rh = [.1, -.34, 1.12]; o.d = [.3, -.5, .8]; o.d2 = [.3, .5, .8]; }
        /* a great art, q from 0 to 1: every weapon its own movement */
        if (q >= 0) { const E = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
          if (st === 'pole') { o.rh = K([[.2, -.2, .7], [.06, -.2, 1.14], [.02, -.18, 1.2], [.36, -.04, .62], [.36, -.04, .56], [.34, -.06, .58]], q); o.d = K([[.6, -.5, .4], [-.3, -.1, 1], [-.45, 0, .9], [.35, 0, -.94], [.3, 0, -.95], [.32, 0, -.95]], q); o.lean = K([.3, 0, -.08, .72, .76, .6], q); o.drop = K([0, 0, 0, .17, .17, .1], q); }
          else if (st === 'heavy') { o.rh = K([[.3, -.16, .66], [.04, -.1, 1.16], [0, -.08, 1.22], [.44, -.04, .48], [.42, -.04, .46], [.34, -.1, .56]], q); o.d = K([[.1, -.4, .9], [-.35, 0, .94], [-.6, 0, .8], [.92, 0, -.4], [.94, 0, -.34], [.7, -.1, .2]], q); o.lean = K([.3, -.06, -.12, .92, .86, .6], q); o.drop = K([0, -.04, -.05, .2, .18, .1], q); }
          else if (st === 'scythe') { o.spin = TAU * E(q * 1.15); o.rh = [.3, -.22, .72]; o.d = [.45, -.88, .12]; o.lean = K([.2, .34, .34, .34, .2], q); o.drop = .05 * Math.sin(q * Math.PI); }
          else if (st === 'dual') { o.rh = K([[.24, -.1, .72], [.3, .1, .76], [.32, .14, .78], [.06, -.44, .94], [.04, -.46, 1], [.1, -.4, .9]], q); o.lh = K([[.24, .1, .72], [.3, -.1, .72], [.32, -.14, .7], [.06, .44, .94], [.04, .46, 1], [.1, .4, .9]], q); o.d = K([[.6, -.2, .4], [.2, .9, .4], [.1, .95, .3], [.1, -.9, .4], [0, -.85, .55], [.2, -.8, .4]], q); o.d2 = K([[.6, .2, .4], [.2, -.9, .4], [.1, -.95, .3], [.1, .9, .4], [0, .85, .55], [.2, .8, .4]], q); o.lean = K([.5, .6, .62, 0, -.04, .2], q); o.drop = K([.08, .14, .15, 0, 0, .04], q); }
          else if (st === 'staff') { const a = TAU * 1.5 * E(q / .62), w = E((q - .55) / .3); o.rh = lerp([.12, -.2, 1.16], [.46, -.08, .74], w); o.d = lerp([Math.cos(a), Math.sin(a), .25], [.9, 0, .34], w); o.lh = lerp([.1, .26, 1.02], [.36, .14, .72], w); o.lean = .04 + .46 * w; o.drop = .02 + .09 * w; }
          else if (st === 'bow') { const w = E((q - .66) / .12); o.pull = 1 - w; o.nock = w > .5 ? 0 : 1; o.lean = .04 - .14 * E(q / .66) + .2 * w; o.rh = lerp(o.rh, [-.06, -.22, 1.02], w); }
          else if (st === 'chain') { const a = TAU * 2 * E(q / .7), w = E((q - .68) / .2); o.rh = lerp([.08 + .16 * Math.cos(a), -.16 + .16 * Math.sin(a), 1.18], [.4, -.14, .56], w); o.d = lerp([-Math.sin(a), Math.cos(a), .2], [.9, -.2, -.3], w); o.lh = lerp([.14, .26, .8], [-.02, .3, .66], w); o.lean = .06 + .52 * w; o.tw = -.3 * (1 - w) + .4 * w; o.drop = .12 * w; } }
        o.d = nrm(o.d); if (o.d2) o.d2 = nrm(o.d2); }
      return o;
    }
    /* the chain sickle away from the hand: the throwing arm and the body go with it, and on the way back both hands haul the chain in, one past the other */
    follow(h, F, caught) {
      if (F) { let a = -this.yaw - F.th; a = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.9, 1.25); const back = clamp((F.u - .45) / .4, 0, 1), w = F.w, pull = Math.sin(F.u * 34) * back, R = .5 - .26 * back + .05 * pull, mix = (p, q) => lerp(p, q, w);
        h.rh = mix(h.rh, [Math.cos(a) * R + .04, -.14 + Math.sin(a) * R * .8, .76 - .08 * back]); h.lh = mix(h.lh, [Math.cos(a) * (.22 + .1 * (1 - back) - .06 * pull), .1 + Math.sin(a) * .18, .66 + .03 * pull]);
        h.tw += (clamp(a * .5, -.7, .6) - h.tw) * w; h.lean += (.54 - .34 * back - h.lean) * w; h.roll += (0 - h.roll) * w; h.two = 0; }
      else { const k = Math.sin(clamp(caught / .18, 0, 1) * Math.PI); h.rh = lerp(h.rh, [.12, -.24, .78], k); h.lean -= .12 * k; h.tw -= .2 * k; }
    }
    /* every bone at this moment; face: where she looks, as the field counts it (y down) */
    skeleton(st, mode, q, ph, t, yaw, moving, legYaw, held, fall = 0) {
      const o = held || this.pose(st, mode, q, ph, t), legMode = moving ? 'run' : mode, LW = mm(Rz(moving ? legYaw : yaw), Ry(fall)), bob = legMode === 'run' ? .06 * Math.abs(Math.sin(ph * TAU)) : .006 * Math.sin(t * 2.4), W = mm(Rz(yaw), Ry(fall)), lunge = mode === 'strike' && st !== 'bow' && !moving ? .11 * Math.sin(Math.PI * clamp((q - .3) / .5, 0, 1)) : 0 /* a step into the blow */, P = [-.04 + lunge, 0, .45 - o.drop - lunge * .25 + bob];
      const body = mm(W, mm(T(P[0], P[1], P[2]), mm(Ry(o.lean), mm(Rx(o.roll + (o.bank || 0)), Rz(o.tw)))));
      const waist = mm(body, T(0, 0, .01)); const S = { W, body: waist, o };
      S.head = mm(body, mm(T(.05, 0, .53), mm(Ry(-o.lean * .42), Rz(-o.tw * .7))));
      const local = p => at(mm(W, T(P[0], P[1], P[2] - .45)), p);      // the hands are given above the ground, ahead of her
      const reach = .53, SH = [-1, 1].map(s => at(waist, [0, s * .17, .35])), H0 = [o.rh, o.lh].map(h0 => local([h0[0] + (o.lean - .38) * .22, h0[1], h0[2] - (o.lean - .38) * .1])), pull = (h, sh) => { const r = sub(h, sh), d = len(r); return d > reach ? add(sh, mul(r, reach / d)) : h; };
      const both = Math.abs(o.two || 0) > .05; H0[0] = pull(H0[0], SH[0]);
      if (both) { const off = mul(dir(W, nrm(o.d)), o.two); for (let i = 0; i < 4; i++) H0[0] = pull(add(pull(sub(H0[0], off), SH[1]), off), SH[0]); H0[1] = sub(H0[0], off); } else H0[1] = pull(H0[1], SH[1]);
      S.both = both; S.arms = [-1, 1].map((s, i) => { const sh = SH[i], h = H0[i]; const u = nrm(sub(h, sh)), l = .275, n = Math.min(len(sub(h, sh)), l * 1.98), hh = Math.sqrt(Math.max(0, l * l - n * n / 4)); let out = dir(W, [-.45, s * .34, -.85]) /* elbows down by the sides: out to the sides they made wings */; out = nrm(sub(out, mul(u, dot(out, u)))); const el = add(add(sh, mul(u, n / 2)), mul(out, hh)); return { s, sh, el, h }; });
      S.legs = [-1, 1].map(s => { let hip = [-.05, s * .085, .46 + bob], foot, toe = 0, yw = 0; if (legMode === 'run') { const p = ph * TAU + (s > 0 ? 0 : Math.PI), u = Math.max(0, Math.cos(p)); foot = [.34 * Math.sin(p) - .04, s * .085, .065 + .24 * Math.pow(u, 1.3)]; toe = Math.sin(p) < .2 ? -.9 * u : .3 * Math.max(0, Math.sin(p)); } else if (legMode === 'strike') { const g = Math.sin(clamp(q, 0, 1) * Math.PI); foot = [s < 0 ? -.3 : .22 + .08 * g, s * .2, .065]; yw = s * .35; foot[0] += s > 0 ? lunge * 1.7 : 0; hip = [hip[0] + .05 * g + lunge, hip[1], hip[2] - o.drop]; } else { foot = [s < 0 ? -.23 : .17, s * .19, .065]; yw = s * .32; hip[2] -= o.drop; } const a = sub(foot, hip), n = Math.min(len(a), .469), u = nrm(a), l = .236, hh = Math.sqrt(Math.max(0, l * l - n * n / 4)); let fw = [1, s * .2, .1]; fw = nrm(sub(fw, mul(u, dot(fw, u)))); const kn = add(add(hip, mul(u, n / 2)), mul(fw, hh)); return { hip: at(LW, hip), knee: at(LW, kn), foot: at(LW, foot), F: mm(LW, mm(T(foot[0], foot[1], foot[2]), mm(Rz(yw), Ry(-toe)))) }; });
      /* the weapon in the hand */
      const d = dir(W, o.d); S.d2 = dir(W, o.d2 || o.d); let e = cross([0, 0, 1], d); if (len(e) < .05) e = dir(W, [0, 1, 0]); e = nrm(e); S.d = d; S.e = e;
      if (st === 'bow') { const g = S.arms[1].h; S.W1 = frame(add(g, mul(d, .02)), d, e); } else { const g = S.arms[0].h; S.W1 = st === 'heavy' ? frame(g, d, cross(e, d)) : frame(g, d, e); }
      if (st === 'dual') { const d2 = dir(W, o.d2 || o.d); let e2 = cross([0, 0, 1], d2); if (len(e2) < .05) e2 = dir(W, [0, 1, 0]); S.W1 = frame(S.arms[0].h, d, mul(e, -1)); S.W2 = frame(S.arms[1].h, d2, nrm(e2)); }
      return S;
    }
    /* the cape and braid: cloth that trails behind */
    cloth(S, mode, t, speed) {
      const f = mode === 'run' ? 1 : mode === 'strike' ? .7 : .2, o = S.o, nu = 12, nv = 10, m = mesh(), w = S.body, back = dir(w, [-1, 0, 0]), side = dir(w, [0, 1, 0]), top = at(w, [-.13, 0, .37]);
      const P = (u, v) => { const s = u * 2 - 1, wv = Math.sin(t * (mode === 'run' ? 11 : 3) - v * 5 + s * 1.3), ww = .12 + .13 * v, fl = .09 + .46 * f; let p = add(top, mul(side, s * ww)); p = add(p, mul(back, .03 + fl * Math.pow(v, 1.1) + (.04 * f + .012) * wv * v - .05 * (1 - s * s) * (v * .4 - .5))); p = add(p, dir(S.W, [0, s * o.tw * -.08 * v * v, 0])); p = add(p, mul(back, .1 * Math.sin(Math.min(1, v * 1.7) * Math.PI / 2) * (1 - .45 * s * s))); /* it lies over the coat, not through it */ p[2] -= (.52 - .22 * f) * v + .022 * Math.sin(u * 17 + v * 2) * v; return p; };
      /* a gold hem and edge, the folds in shade, and a crescent moon stitched on the back */
      grid(m, 24, 22, P, (u, v) => { if (v > .9 || (v > .12 && (u < .06 || u > .94))) return GOLD; const x = (u - .5) * 1.7, y = v - .64; if (Math.hypot(x, y) < .17 && Math.hypot(x - .09, y - .04) > .14) return GOLD; return mul(CAPE, .84 + .2 * Math.cos(u * 17 + v * 2)); }, .04); return m;
    }
    put(part, M) { const g = this.g, p = this.parts[part] || this.dyn[part]; g.uniformMatrix4fv(this.P.u.M, false, M); g.bindVertexArray(p.vao); g.drawElements(g.TRIANGLES, p.n, g.UNSIGNED_SHORT, 0); }
    moving(name, m) { const g = this.g; let d = this.dyn[name]; if (!d) d = this.dyn[name] = this.buf(m, g.DYNAMIC_DRAW); else { g.bindBuffer(g.ARRAY_BUFFER, d.vb); g.bufferSubData(g.ARRAY_BUFFER, 0, new Float32Array(m.v)); } }
    /* the sickle in the hand, the chain to the other hand and on to the ball that circles below it. While the sickle flies only the ball is left */
    links(S) {
      const chain = (a, b, sag) => { const n = Math.max(4, Math.round(len(sub(b, a)) / .05)); let p = a; for (let i = 1; i <= n; i++) { const u = i / n, q = add(add(a, mul(sub(b, a), u)), [0, 0, -sag * Math.sin(u * Math.PI)]), F = frame(p, sub(q, p)), l = len(sub(q, p)) * 1.12; for (let k = 0; k < 11; k++) if (k % 4 !== 3) F[k] *= l; this.put(i % 2 ? 'link' : 'link2', F); p = q; } };
      const L = S.arms[1].h, b = this.t * (S.o.bare ? 15 : 6.5), end = add(L, [Math.cos(b) * .2, Math.sin(b) * .2, -.2]); chain(L, end, 0); this.put('bob', basis([1, 0, 0], [0, 1, 0], [0, 0, 1], end));
      if (S.o.bare) return; this.put('kama', S.W1); chain(at(S.W1, [-.14, 0, 0]), L, .16);
    }
    scene(S, st) {
      const I = basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), seg = (part, a, b) => { const F = frame(a, sub(b, a)), l = len(sub(b, a)); F[0] *= l; F[1] *= l; F[2] *= l; this.put(part, F); }, ballAt = (part, p, r = 1) => this.put(part, basis([r, 0, 0], [0, r, 0], [0, 0, r], p));
      for (const l of S.legs) { seg('thigh', l.hip, l.knee); ballAt('knee', l.knee); seg('shin', l.knee, l.foot); this.put('foot', l.F); }
      this.put('trunk', S.body); this.put('head', S.head); this.put('hat', mm(S.head, mm(T(-.01, 0, .07), Ry(-.06))));
      S.arms.forEach((a, i) => { const u = nrm(sub(a.h, a.el)); seg('arm', a.sh, a.el); ballAt('joint', a.el); seg('fore', a.el, a.h);
        const haft = st === 'dual' ? (i ? S.d2 : S.d) : st === 'bow' ? (i ? [S.W1[4], S.W1[5], S.W1[6]] : null) : i === 0 || S.both ? S.d : null;
        if (!haft) { const F = frame(a.h, u); for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) F[k] *= 1.18; this.put('hand', F); return; }      // an empty hand
        let v = sub(u, mul(haft, dot(u, haft))); if (len(v) < .08) v = cross(haft, [0, 0, 1]); v = nrm(v); const F = frame(a.h, haft, v); for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) F[k] *= 1.18; this.put('fist', F); seg('cuff', sub(a.h, mul(u, .09)), sub(a.h, mul(u, .045))); });
      if (this.dyn.cape) this.put('cape', I);
      { const hip = at(S.body, [-.02, -.25, -.02]), sway = .03 * Math.sin(this.t * 5.3) + (S.o.bank || 0) * .1; this.put('lamp', basis([1.3, 0, 0], [0, 1.3, 0], [0, 0, 1.3], add(hip, [sway, sway * .6, -.02]))); }
      { const o0 = at(S.head, [-.12, 0, -.06]), back = dir(S.body, [-1, 0, 0]); for (let i = 0; i < 8; i++) { const u = i / 7, p = add(o0, add(mul(back, .02 + .26 * u), [0, 0, -.27 * u + .02 * Math.sin(this.t * 7 - i)])); ballAt(i === 6 ? 'tie' : 'braid', p, i === 6 ? .036 : .055 * (1 - u * .6)); } }
      if (st === 'chain') this.links(S); else if (st === 'pole') this.put('sword', S.W1); else if (st === 'heavy') this.put('hammer', S.W1); else if (st === 'scythe') this.put('scythe', S.W1); else if (st === 'dual') { this.put('dagger', S.W1); this.put('dagger', S.W2); } else if (st === 'staff') { this.put('staff', S.W1); const c = at(S.W1, [.93, 0, 0]); for (let i = 0; i < 3; i++) { const b = this.t * 3.4 + i * TAU / 3; ballAt('tie', add(c, [Math.cos(b) * .17, Math.sin(b) * .17, .05 * Math.sin(b * 2)]), .022); } } else {
        this.put('bow', S.W1); const tip = s => at(S.W1, [-.2 + .05 * .3, s * .56, 0]), mid = S.o.draw && S.o.pull > .05 ? S.arms[0].h : at(S.W1, [-.19, 0, 0]); seg('string', tip(-1), mid); seg('string', mid, tip(1)); if (S.o.nock) this.put('arrow', frame(mid, sub(at(S.W1, [.05, 0, .01]), mid)));
      }
    }
    /* x, y: where the feet are on the screen; s: screen pixels a tile; o: face, state of the blow */
    draw(x, y, s, o, alpha = 1) {
      const g = this.g, H = this.host, st = o.st, U = 1.34; this.back = !!o.back;
      H.flush(); const want = -o.face; if (this.yaw === null) this.yaw = want; if (o.dt > 0) { let d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += d * Math.min(1, o.dt * (o.mode === 'strike' ? 24 : 13)); this.t += o.dt; }
      const want_ = this.pose(st, o.mode, o.q, o.ph, this.t), k_ = !this.held || this.was !== st ? 1 : Math.min(1, o.dt * (o.mode === 'strike' ? (o.q > .2 ? 90 : 28) : 14)); this.was = st;
      /* whenever she goes from one kind of movement to another (running into a blow, a great skill into a blow) the arms travel there, they do not jump */
      if (o.mode !== this.mode_ || o.q < this.q_ - .3 /* a new blow before the last has settled */) { this.mode_ = o.mode; this.blend = 0; } this.q_ = o.q; this.blend += (o.dt || 0) / .09; const ease_ = Math.min(k_, Math.max(.24, this.blend));
      if (ease_ >= 1 || !this.held) this.held = want_; else for (const n in want_) { const a = this.held[n], b = want_[n]; this.held[n] = n !== 'spin' && Array.isArray(b) ? lerp(a || b, b, ease_) : n !== 'spin' && typeof b === 'number' && typeof a === 'number' ? a + (b - a) * ease_ : b; } this.held.bare = !!o.bare;
      if (st === 'chain' && o.mode !== 'cast' && (o.reach || o.caught > 0)) this.follow(this.held, o.reach, o.caught || 0); this.held.draw = want_.draw; this.held.nock = want_.nock; this.held.d = nrm(this.held.d); if (this.held.d2) this.held.d2 = nrm(this.held.d2);
      let ly = this.legYaw; const lw = o.legs === null ? this.yaw : -o.legs; if (ly === undefined) ly = lw; ly += Math.atan2(Math.sin(lw - ly), Math.cos(lw - ly)) * Math.min(1, o.dt * 16); this.legYaw = ly;
      /* she leans into a turn while running */
      { let turn = this.yaw - (this.lastYaw === undefined ? this.yaw : this.lastYaw); turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.lastYaw = this.yaw; const want = o.moving && o.dt > 0 ? clamp(turn / o.dt * .07, -.3, .3) : 0; this.bank = (this.bank || 0) + (want - (this.bank || 0)) * Math.min(1, (o.dt || 0) * 8); this.held.bank = this.bank; }
      const S = this.skeleton(st, o.mode, o.q, o.ph, this.t, this.yaw + (this.held.spin || 0), o.moving, ly, this.held, o.fall || 0); this.S = S;
      this.moving('cape', this.cloth(S, o.mode, this.t, 0));
      /* the trail: the very path the blade has just gone, computed, not painted. Each weapon has its own colour and reach */
      const trails = [], TR = TRAIL[st]; if (o.mode === 'strike' && TR && o.q > .2 && o.q < .97) { const [r0, r1] = TR, n = 22, lo = Math.max(.2, o.q - .36), fade = clamp((.95 - o.q) / .22, 0, 1) /* it thins away as the arm eases back, rather than popping out */, ms = [mesh(), mesh()]; for (let j = 0; j <= n; j++) { const qq = o.q - (o.q - lo) * j / n, T = this.skeleton(st, 'strike', qq, o.ph, this.t, this.yaw, o.moving, this.legYaw), k = (1 - j / n) * fade; (st === 'dual' ? [T.W1, T.W2] : [T.W1]).forEach((W, h) => { const m = ms[h]; vert(m, at(W, [r0, 0, 0]), [0, 0, 1], [k, k, k], 0); vert(m, at(W, [r1, 0, 0]), [0, 0, 1], [k, k, k], 1); if (j) { const b = j * 2; m.i.push(b - 2, b - 1, b + 1, b - 2, b + 1, b); } }); } trails.push(ms[0]); if (st === 'dual') trails.push(ms[1]); }
      g.bindFramebuffer(g.FRAMEBUFFER, this.fm); g.viewport(0, 0, SIZE, SIZE); g.clearColor(0, 0, 0, 0); g.clearDepth(1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      const { p, u } = this.P; g.useProgram(p); const k = 2 / TILES * U; g.uniform4f(u.cam, k, k, 0, -.24); g.uniform4f(u.tint, o.white || 0, 0, 0, o.white ? .55 : 0); g.disable(g.BLEND);
      g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.uniform1f(u.fat, 0); g.uniform1f(u.flat_, 1); g.uniform1f(u.mode, 2); this.scene(S, st);      // the shadow on the ground
      g.uniform1f(u.flat_, 0); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL);
      g.enable(g.CULL_FACE); g.frontFace(g.CW); /* the picture is painted upside down, which turns the faces about */ g.cullFace(g.FRONT); g.uniform1f(u.mode, 1); g.uniform1f(u.fat, .013); this.scene(S, st);      // the dark edge
      g.disable(g.CULL_FACE); g.uniform1f(u.mode, 0); g.uniform1f(u.fat, 0); this.scene(S, st);
      if (trails.length) { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); const c = o.tint || TRAIL[st][2]; g.uniform1f(u.mode, 3); g.uniform4f(u.tint, c[0], c[1], c[2], 1); for (const m of trails) { this.moving('trail', m); this.put('trail', basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0])); } g.depthMask(true); }
      g.bindFramebuffer(g.READ_FRAMEBUFFER, this.fm); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, this.ft); g.blitFramebuffer(0, 0, SIZE, SIZE, 0, 0, SIZE, SIZE, g.COLOR_BUFFER_BIT, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, null);
      g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.viewport(0, 0, g.canvas.width, g.canvas.height);
      this.box = [x - TILES * s / 2, y - TILES * s * (1 + .24) / 2, TILES * s, TILES * s]; this.lay(alpha);
      /* where the weapon's head is on the screen, for arrows and sparks */
      const tipW = at(S.W1, [st === 'bow' ? .6 : st === 'heavy' ? .7 : st === 'dual' ? .5 : st === 'staff' ? .93 : st === 'chain' ? .36 : 1.0, 0, 0]), grip = st === 'bow' ? S.arms[1].h : S.arms[0].h, scr = w => [x + w[0] * U * s, y - (w[2] * .669 + w[1] * .743) * U * s]; this.tip = scr(tipW); this.grip = scr(grip);
    }
    /* a still picture of her with one weapon, for the menus */
    portrait(st, face = st === 'heavy' ? -1.65 : -1.1, size = 420, more = null) {
      const g = this.g, H = this.host, was = [this.yaw, this.held, this.was, this.legYaw, this.t, H.w, H.h]; this.yaw = null; this.held = null; this.t = .6; this.legYaw = undefined; H.w = H.h = 64; this.draw(32, 40, 8, { st, mode: 'rest', q: 0, ph: 0, face, legs: null, dt: 0, ...more }, 0);
      const px = new Uint8Array(SIZE * SIZE * 4); g.bindFramebuffer(g.FRAMEBUFFER, this.ft); g.readPixels(0, 0, SIZE, SIZE, g.RGBA, g.UNSIGNED_BYTE, px); g.bindFramebuffer(g.FRAMEBUFFER, null); [this.yaw, this.held, this.was, this.legYaw, this.t, H.w, H.h] = was;
      let x0 = SIZE, y0 = SIZE, x1 = 0, y1 = 0; for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (px[(y * SIZE + x) * 4 + 3] > 120) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 <= x0) return ''; const all = document.createElement('canvas'); all.width = all.height = SIZE; const a = all.getContext('2d'), im = a.createImageData(SIZE, SIZE); for (let i = 0; i < px.length; i += 4) { const al = px[i + 3]; im.data[i] = al ? Math.min(255, px[i] * 255 / al) : 0; im.data[i + 1] = al ? Math.min(255, px[i + 1] * 255 / al) : 0; im.data[i + 2] = al ? Math.min(255, px[i + 2] * 255 / al) : 0; im.data[i + 3] = al; } a.putImageData(im, 0, 0);
      const w = x1 - x0 + 1, h = y1 - y0 + 1, k = (size - 8) / Math.max(w, h), o = document.createElement('canvas'); o.width = o.height = size; o.getContext('2d').drawImage(all, x0, y0, w, h, (size - w * k) / 2, size - 4 - h * k, w * k, h * k); return o.toDataURL('image/png');
    }
    lay(alpha = 1) { const g = this.g, { p, u } = this.Q, b = this.box; this.host.flush(); g.useProgram(p); g.activeTexture(g.TEXTURE12); g.bindTexture(g.TEXTURE_2D, this.tex); g.uniform1i(u.t, 12); g.uniform4f(u.box, b[0], b[1], b[2], b[3]); g.uniform2f(u.s, this.host.w, this.host.h); g.uniform1f(u.a, alpha); g.bindVertexArray(this.qvao); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.bindVertexArray(null); }
  }
  LE.Hero3D = Hero3D;
})(globalThis.LE);
