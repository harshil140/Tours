/* Test of option A: the hero drawn live in 3D. One skeleton, rigid parts, weapons as solid things fixed in the hands, every picture computed anew (no stored frames).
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
  /* ---------- the hero and what she holds ---------- */
  const COAT = hex('#e3c492'), DARK = hex('#5a3434'), BOOT = hex('#6e3c22'), GLOVE = hex('#7a4426'), GOLD = hex('#f0b038'), HAT = hex('#7c1c2c'), CAPE = hex('#d0262c'), SKIN = hex('#f2bc92'), HAIR = hex('#8e3a1a'), FUR = hex('#f4e8d4'), STEEL = hex('#c8d4ee'), NIGHT = hex('#40305e'), ICE = hex('#bfeaff'), WOOD = hex('#7a4a28'), LEAF = hex('#6cae3c');
  function build() {
    const P = {}, M = (n, f) => { const m = mesh(); f(m); P[n] = m; };
    M('trunk', m => { lathe(m, [[.215, -.12], [.19, -.04], [.152, .08], [.168, .22], [.175, .3], [.12, .38], [.02, .41]], COAT); lathe(m, [[.225, -.135], [.222, -.105], [.214, -.085]], GOLD); lathe(m, [[.157, .055], [.172, .085], [.158, .115]], GLOVE); ball(m, [.172, 0, .085], [.02, .04, .036], GOLD, .15); for (const s of [-1, 1]) { ball(m, [0, s * .17, .34], [.095, .085, .07], GLOVE); ball(m, [0, s * .2, .375], [.05, .06, .02], GOLD); } lathe(m, [[.1, .33], [.14, .37], [.11, .43], [.06, .44]], CAPE); });
    M('head', m => { ball(m, [0, 0, 0], [.138, .132, .145], SKIN); ball(m, [-.028, 0, .012], [.146, .148, .142], HAIR); for (const s of [-1, 1]) { ball(m, [.125, s * .05, -.005], [.012, .02, .03], hex('#2a1420')); tube(m, [.07, s * .125, .0], [.06, s * .13, -.19], .04, .012, HAIR); } });
    M('hat', m => { lathe(m, [[.13, .052], [.2, .035], [.262, .0], [.285, -.022]], HAT, 0, 40, (p, t) => [p[0] * 1.05, p[1], p[2] - .018 * Math.cos(t * 2)]); lathe(m, [[.285, -.028], [.27, -.04], [.2, -.012], [.12, .02]], mul(HAT, .7), 0, 40, (p, t) => [p[0] * 1.05, p[1], p[2] - .018 * Math.cos(t * 2)]); lathe(m, [[.288, -.03], [.292, -.02], [.284, -.012]], GOLD, .1, 48, (p, t) => [p[0] * 1.05, p[1], p[2] - .018 * Math.cos(t * 2)]); lathe(m, [[.14, .035], [.13, .09], [.108, .145], [.082, .2], [.05, .25], [.02, .29], [.004, .305]], HAT, 0, 28, (p, t, v) => [p[0] - .2 * v * v, p[1], p[2] - .05 * v * v * v]); lathe(m, [[.143, .048], [.136, .092], [.13, .1]], GOLD, .1); ball(m, [-.2, 0, .255], [.03, .03, .03], GOLD, .2); ball(m, [.134, 0, .072], [.014, .03, .028], hex('#ffc247'), .9); for (let i = 0; i < 12; i++) { const t = i / 11, p = [.03 - .34 * t, .12 + .07 * Math.sin(t * 2.4), .09 + .14 * Math.sin(t * 2.6)], w = .055 * Math.sin(Math.PI * (t * .85 + .1)); ball(m, p, [.035, w, .012], i > 9 ? GOLD : FUR, .05); } });
    M('arm', m => { tube(m, [0, 0, 0], [1, 0, 0], .062, .054, COAT); });
    M('fore', m => { tube(m, [0, 0, 0], [.72, 0, 0], .056, .05, COAT); tube(m, [.62, 0, 0], [1, 0, 0], .06, .076, GLOVE); tube(m, [.6, 0, 0], [.67, 0, 0], .082, .082, GOLD, .1); });
    M('joint', m => ball(m, [0, 0, 0], [.058, .058, .058], COAT));
    M('hand', m => { ball(m, [.01, 0, 0], [.058, .056, .056], GLOVE); for (let i = 0; i < 4; i++) ball(m, [.045, -.036 + i * .024, -.012], [.026, .014, .022], GLOVE); });
    M('thigh', m => { tube(m, [0, 0, 0], [1, 0, 0], .082, .064, DARK); }); M('shin', m => { tube(m, [0, 0, 0], [1, 0, 0], .066, .05, BOOT); tube(m, [-.02, 0, 0], [.16, 0, 0], .084, .08, hex('#8a5230')); }); M('knee', m => ball(m, [0, 0, 0], [.066, .066, .066], DARK)); M('foot', m => { ball(m, [.04, 0, .0], [.105, .062, .052], BOOT); ball(m, [-.02, 0, .015], [.058, .055, .055], BOOT); });
    M('braid', m => ball(m, [0, 0, 0], [1, 1, 1], HAIR)); M('tie', m => ball(m, [0, 0, 0], [1, 1, 1], GOLD));
    M('sword', m => { tube(m, [-.17, 0, 0], [.07, 0, 0], .028, .028, NIGHT); ball(m, [-.19, 0, 0], [.045, .045, .045], STEEL); ball(m, [-.19, 0, .03], [.02, .02, .02], ICE, 1); tube(m, [.08, -.17, 0], [.08, .17, 0], .032, .032, STEEL); for (const s of [-1, 1]) { tube(m, [.08, s * .16, 0], [.19, s * .23, 0], .03, .004, STEEL); ball(m, [.08, s * .09, 0], [.035, .03, .05], NIGHT); } slab(m, [[.1, .07], [.2, .105], [.3, .082], [.92, .074], [1.06, .1], [1.2, 0]], .022, STEEL); slab(m, [[.12, .022], [.3, .03], [.9, .022], [1.08, 0]], .03, ICE, .9); ball(m, [.14, 0, 0], [.055, .055, .045], ICE, 1); });
    M('hammer', m => { const HAFT = hex('#4a2c4e'), HEAD = hex('#aeb4cc'), DEEP = hex('#5c587a'), STAR = hex('#ffe7a0'), WARM = hex('#ffc44a');
      tube(m, [-.22, 0, 0], [.74, 0, 0], .024, .03, HAFT); ball(m, [-.25, 0, 0], [.045, .045, .045], GOLD, .15); ball(m, [-.3, 0, 0], [.022, .022, .022], STAR, 1); for (let i = 0; i < 5; i++) tube(m, [-.14 + i * .045, 0, 0], [-.115 + i * .045, 0, 0], .034, .034, GOLD, .1); tube(m, [.66, 0, 0], [.74, 0, 0], .04, .055, GOLD, .15);
      const X = .87; tube(m, [X, -.1, 0], [X, .1, 0], .09, .09, DEEP, 0, 8); tube(m, [X, -.035, 0], [X, .035, 0], .108, .108, GOLD, .15, 8);
      for (const s of [-1, 1]) { tube(m, [X, s * .09, 0], [X, s * .25, 0], .092, .15, HEAD, 0, 8); tube(m, [X, s * .235, 0], [X, s * .275, 0], .165, .165, GOLD, .15, 8); tube(m, [X, s * .27, 0], [X, s * .305, 0], .15, .11, DEEP, 0, 8); tube(m, [X, s * .3, 0], [X, s * .315, 0], .075, .075, WARM, .75, 8); ball(m, [X, s * .32, 0], [.045, .02, .045], STAR, 1); for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + TAU / 8; tube(m, [X + Math.cos(a) * .05, s * .315, Math.sin(a) * .05], [X + Math.cos(a) * .12, s * .31, Math.sin(a) * .12], .014, .002, STAR, 1, 5); }
        for (const z of [-1, 1]) ball(m, [X, s * .17, z * .118], [.022, .06, .012], STAR, .9); }
      tube(m, [X + .08, 0, 0], [X + .24, 0, 0], .05, .004, GOLD, .25, 8); ball(m, [X + .095, 0, 0], [.04, .055, .055], STAR, .85); });
    M('bow', m => { /* lies along Y, bent back at the ends; the grip at the hand */ for (const s of [-1, 1]) { let prev = [0, 0, 0]; for (let i = 1; i <= 14; i++) { const t = i / 14, p = [-.2 * t * t + .05 * Math.max(0, t - .8) * 5 * .3, s * .56 * t, .012 * Math.sin(t * 9)]; tube(m, prev, p, .036 * (1 - t * .7) + .008, .036 * (1 - (i + 1) / 14 * .7) + .006, i % 5 === 0 ? GOLD : WOOD); if (i % 3 === 1) ball(m, add(p, [.03, 0, .02]), [.055, .025, .012], LEAF, .05); prev = p; } ball(m, prev, [.022, .022, .022], GOLD, .2); } tube(m, [0, -.09, 0], [0, .09, 0], .042, .042, GLOVE); ball(m, [.04, 0, 0], [.025, .03, .03], hex('#7dffc0'), 1); });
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
  void main(){ if (mode > 2.5) { /* the trail: a thin bright edge where the tip went, a soft fading body behind it */ float k = vc.r, e = vc.a; float body = k * (.4 + .6 * k) * (.2 + .8 * e) * e * .9, edge = k * smoothstep(.8, .97, e) * (1. - smoothstep(.97, 1., e) * .6) * .75; o = vec4(tint.rgb * (body + edge) + vec3(edge * .22), body + edge); return; } if (mode > 1.5) { o = vec4(.04, .02, .08, .34); return; } if (mode > .5) { o = vec4(.07, .03, .1, 1.); return; }
    vec3 n = normalize(vn); if (!gl_FrontFacing) n = -n; vec3 L = normalize(vec3(-.55, -.45, .72)); float d = dot(n, L); float k = smoothstep(-.12, .06, d) * .45 + smoothstep(.45, .62, d) * .35; vec3 base = vc.rgb; vec3 col = base * (vec3(.42, .42, .66) + k * vec3(1.02, .93, .8));
    float rim = pow(1. - max(0., dot(n, normalize(vec3(0., -.669, .743)))), 2.2) * smoothstep(-.3, .6, dot(n, normalize(vec3(.8, .5, .3)))); col += vec3(.35, .55, 1.) * rim * .55; col = mix(col, base * 1.15, clamp(vc.a, 0., 1.)); col = mix(col, vec3(1.), tint.a * tint.r); o = vec4(col, 1.); }`;
  const QV = `#version 300 es
  layout(location=0) in vec2 p; uniform vec4 box; uniform vec2 s; out vec2 v; void main(){ v = p; vec2 q = box.xy + p * box.zw; gl_Position = vec4(q.x / s.x * 2. - 1., 1. - q.y / s.y * 2., 0., 1.); }`;
  const QF = `#version 300 es
  precision mediump float; in vec2 v; uniform sampler2D t; uniform float a; out vec4 o; void main(){ o = texture(t, v) * a; }`;
  const SIZE = 768, TILES = 5.2;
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
      const K = (l, u) => { const n = l.length - 1, x = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, p0 = l[Math.max(0, i - 1)], p1 = l[i], p2 = l[i + 1], p3 = l[Math.min(n, i + 2)], c = (a, b, c_, d) => .5 * (2 * b + (-a + c_) * f + (2 * a - 5 * b + 4 * c_ - d) * f * f + (-a + 3 * b - 3 * c_ + d) * f * f * f); return Array.isArray(p1) ? [0, 1, 2].map(k => c(p0[k], p1[k], p2[k], p3[k])) : c(p0, p1, p2, p3); };
      const up = h => [h[0] * 1.22, h[1] * 1.28, (h[2] - .73) * 1.05 + .82]; const o = { lean: .38 + .03 * Math.sin(t * 2.4), roll: .05 * Math.cos(t * 1.7), tw: -.3 + .05 * Math.sin(t * 1.9), drop: 0, pull: 0, nock: 1 };
      const br = .025 * Math.sin(t * 2.4), sw = Math.sin(ph * TAU), cw = Math.cos(ph * TAU);
      if (mode === 'run') { o.lean = .6; o.tw = -.34 * sw; o.roll = .13 * sw; }
      if (st === 'pole') {
        if (mode === 'strike') { o.rh = up(K([[.2, -.25, .56], [0, -.34, .7], [-.04, -.36, .66], [.38, -.08, .58], [.26, .24, .6], [.16, .26, .62], [.2, -.2, .57]], q)); o.d = K([[.5, -.7, .25], [-.45, -1, .45], [-.75, -.85, .2], [1, -.15, .05], [.2, 1.1, .1], [-.25, 1, .28], [.5, -.6, .25]], q); o.tw = K([-.3, -.9, -1.2, .35, 1.05, .95, -.2], q); o.lean = K([.38, .34, .32, .58, .6, .55, .4], q); o.drop = .07 * Math.sin(q * Math.PI); o.roll = -o.tw * .25; }
        else if (mode === 'run') { o.rh = [-.12 - .05 * sw, -.36, .62]; o.d = [-.8, -.6 + .1 * sw, .18 + .08 * cw]; }
        else { o.rh = [.26, -.36, .58 + br]; o.d = [.66, -.74, .16 + .06 * cw]; }
        o.lh = sub(o.rh, mul(nrm(o.d), .17)); if (mode === 'run') o.lh = [.06 + .32 * sw, .32, .66 + .06 * Math.abs(sw)];
      } else if (st === 'heavy') {
        if (mode === 'strike') { o.rh = up(K([[.16, -.3, .66], [-.04, -.26, .94], [0, -.08, 1.18], [.42, -.03, .46], [.38, -.04, .54], [.26, -.2, .62], [.16, -.32, .68]], q)); o.d = K([[-.75, -.5, .45], [-.9, -.3, .3], [-.5, -.05, .87], [.9, 0, -.44], [.93, 0, -.3], [.3, -.5, .65], [-.75, -.55, .4]], q); o.tw = K([-.3, -.8, -.5, .16, .1, -.1, -.3], q); o.lean = K([.38, .14, -.02, .88, .74, .5, .38], q); o.drop = K([0, .01, -.05, .15, .11, .04, 0], q); o.roll = 0; o.lh = add(sub(o.rh, mul(nrm(o.d), .2)), [0, .06, 0]); }
        else { o.rh = mode === 'run' ? [.1 - .05 * sw, -.3, .74] : [.16, -.33, .7 + br]; o.d = mode === 'run' ? [-.85, -.4, .3 + .08 * cw] : [-.8, -.55, .3 + .04 * cw]; o.lh = mode === 'run' ? [.04 + .32 * sw, .33, .66] : [.16, .34, .62 - br]; }
      } else {      // the bow: side on, the bow arm out, the string to the cheek
        o.d = [1, 0, .02];
        if (mode === 'strike') { o.pull = K([.5, .9, 1, .04, 0, .15, .45], q); const loose = K([0, 0, 0, 1, .85, .45, .1], q); o.lh = [.56, .06, .92]; o.rh = [.42 - .36 * o.pull - .05 * loose, -.04 - .07 * o.pull - .2 * loose, .9 + .05 * loose]; o.tw = -.55; o.lean = .2; o.roll = 0; o.drop = .03; o.nock = q < .47 ? 1 : 0; o.draw = q < .47; }
        else if (mode === 'run') { o.lh = [.2 + .06 * sw, .36, .64]; o.d = [.85, .45, -.1]; o.rh = [-.04 - .32 * sw, -.32, .68]; o.nock = 0; }
        else { o.lh = [.42, .2, .7 + br]; o.d = [.85, .42, -.08]; o.rh = [.06, -.3, .68 - br]; o.nock = 0; }
      }
      o.d = nrm(o.d); return o;
    }
    /* every bone at this moment; face: where she looks, as the field counts it (y down) */
    skeleton(st, mode, q, ph, t, yaw, moving, legYaw, held) {
      const o = held || this.pose(st, mode, q, ph, t), legMode = moving ? 'run' : mode, LW = Rz(moving ? legYaw : yaw), bob = legMode === 'run' ? .06 * Math.abs(Math.sin(ph * TAU)) : .006 * Math.sin(t * 2.4), W = Rz(yaw), P = [-.04, 0, .45 - o.drop + bob];
      const body = mm(W, mm(T(P[0], P[1], P[2]), mm(Ry(o.lean), mm(Rx(o.roll), Rz(o.tw)))));
      const waist = mm(body, T(0, 0, .01)); const S = { W, body: waist, o };
      S.head = mm(body, mm(T(.05, 0, .53), mm(Ry(-o.lean * .42), Rz(-o.tw * .7))));
      const local = p => at(mm(W, T(P[0], P[1], P[2] - .45)), p);      // the hands are given above the ground, ahead of her
      S.arms = [[-1, o.rh], [1, o.lh]].map(([s, h0]) => { const sh = at(waist, [0, s * .17, .35]); let h = local([h0[0] + (o.lean - .38) * .22, h0[1], h0[2] - (o.lean - .38) * .1]); const r = sub(h, sh), d = len(r), reach = .53; if (d > reach) h = add(sh, mul(r, reach / d)); const u = nrm(sub(h, sh)), l = .275, n = Math.min(len(sub(h, sh)), l * 1.98), hh = Math.sqrt(Math.max(0, l * l - n * n / 4)); let out = dir(W, [-.6, s * .9, -.35]); out = nrm(sub(out, mul(u, dot(out, u)))); const el = add(add(sh, mul(u, n / 2)), mul(out, hh)); return { s, sh, el, h }; });
      S.legs = [-1, 1].map(s => { let hip = [-.05, s * .085, .46 + bob], foot, toe = 0, yw = 0; if (legMode === 'run') { const p = ph * TAU + (s > 0 ? 0 : Math.PI), u = Math.max(0, Math.cos(p)); foot = [.34 * Math.sin(p) - .04, s * .085, .065 + .24 * Math.pow(u, 1.3)]; toe = Math.sin(p) < .2 ? -.9 * u : .3 * Math.max(0, Math.sin(p)); } else if (legMode === 'strike') { const g = Math.sin(clamp(q, 0, 1) * Math.PI); foot = [s < 0 ? -.3 : .22 + .08 * g, s * .2, .065]; yw = s * .35; hip = [hip[0] + .05 * g, hip[1], hip[2] - o.drop]; } else { foot = [s < 0 ? -.23 : .17, s * .19, .065]; yw = s * .32; hip[2] -= o.drop; } const a = sub(foot, hip), n = Math.min(len(a), .469), u = nrm(a), l = .236, hh = Math.sqrt(Math.max(0, l * l - n * n / 4)); let fw = [1, s * .2, .1]; fw = nrm(sub(fw, mul(u, dot(fw, u)))); const kn = add(add(hip, mul(u, n / 2)), mul(fw, hh)); return { hip: at(LW, hip), knee: at(LW, kn), foot: at(LW, foot), F: mm(LW, mm(T(foot[0], foot[1], foot[2]), mm(Rz(yw), Ry(-toe)))) }; });
      /* the weapon in the hand */
      const d = dir(W, o.d); let e = cross([0, 0, 1], d); if (len(e) < .05) e = dir(W, [0, 1, 0]); e = nrm(e); S.d = d; S.e = e;
      if (st === 'bow') { const g = S.arms[1].h; S.W1 = frame(add(g, mul(d, .02)), d, e); } else { const g = S.arms[0].h; S.W1 = st === 'heavy' ? frame(g, d, cross(e, d)) : frame(g, d, e); }
      return S;
    }
    /* the cape and braid: cloth that trails behind */
    cloth(S, mode, t, speed) {
      const f = mode === 'run' ? 1 : mode === 'strike' ? .7 : .2, o = S.o, nu = 12, nv = 10, m = mesh(), w = S.body, back = dir(w, [-1, 0, 0]), side = dir(w, [0, 1, 0]), top = at(w, [-.13, 0, .37]);
      const P = (u, v) => { const s = u * 2 - 1, wv = Math.sin(t * (mode === 'run' ? 11 : 3) - v * 5 + s * 1.3), ww = .12 + .13 * v, fl = .09 + .46 * f; let p = add(top, mul(side, s * ww)); p = add(p, mul(back, .03 + fl * Math.pow(v, 1.1) + (.04 * f + .012) * wv * v - .05 * (1 - s * s) * (v * .4 - .5))); p = add(p, dir(S.W, [0, s * o.tw * -.08 * v * v, 0])); p[2] -= (.5 - .24 * f) * v + .022 * Math.sin(u * 17 + v * 2) * v; return p; };
      grid(m, nu, nv, P, (u, v) => v > .94 ? GOLD : CAPE, .04); return m;
    }
    put(part, M) { const g = this.g, p = this.parts[part] || this.dyn[part]; g.uniformMatrix4fv(this.P.u.M, false, M); g.bindVertexArray(p.vao); g.drawElements(g.TRIANGLES, p.n, g.UNSIGNED_SHORT, 0); }
    moving(name, m) { const g = this.g; let d = this.dyn[name]; if (!d) d = this.dyn[name] = this.buf(m, g.DYNAMIC_DRAW); else { g.bindBuffer(g.ARRAY_BUFFER, d.vb); g.bufferSubData(g.ARRAY_BUFFER, 0, new Float32Array(m.v)); } }
    scene(S, st) {
      const I = basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), seg = (part, a, b) => { const F = frame(a, sub(b, a)), l = len(sub(b, a)); F[0] *= l; F[1] *= l; F[2] *= l; this.put(part, F); }, ballAt = (part, p, r = 1) => this.put(part, basis([r, 0, 0], [0, r, 0], [0, 0, r], p));
      for (const l of S.legs) { seg('thigh', l.hip, l.knee); ballAt('knee', l.knee); seg('shin', l.knee, l.foot); this.put('foot', l.F); }
      this.put('trunk', S.body); this.put('head', S.head); this.put('hat', mm(S.head, mm(T(-.01, 0, .07), Ry(-.06))));
      for (const a of S.arms) { seg('arm', a.sh, a.el); ballAt('joint', a.el); seg('fore', a.el, a.h); this.put('hand', frame(a.h, sub(a.h, a.el))); }
      if (this.dyn.cape) this.put('cape', I);
      { const o0 = at(S.head, [-.12, 0, -.06]), back = dir(S.body, [-1, 0, 0]); for (let i = 0; i < 8; i++) { const u = i / 7, p = add(o0, add(mul(back, .02 + .26 * u), [0, 0, -.27 * u + .02 * Math.sin(this.t * 7 - i)])); ballAt(i === 6 ? 'tie' : 'braid', p, i === 6 ? .036 : .055 * (1 - u * .6)); } }
      if (st === 'pole') this.put('sword', S.W1); else if (st === 'heavy') this.put('hammer', S.W1); else {
        this.put('bow', S.W1); const tip = s => at(S.W1, [-.2 + .05 * .3, s * .56, 0]), mid = S.o.draw && S.o.pull > .05 ? S.arms[0].h : at(S.W1, [-.19, 0, 0]); seg('string', tip(-1), mid); seg('string', mid, tip(1)); if (S.o.nock) this.put('arrow', frame(mid, sub(at(S.W1, [.05, 0, .01]), mid)));
      }
    }
    /* x, y: where the feet are on the screen; s: screen pixels a tile; o: face, state of the blow */
    draw(x, y, s, o, alpha = 1) {
      const g = this.g, H = this.host, st = o.st, U = 1.34;
      H.flush(); const want = -o.face; if (this.yaw === null) this.yaw = want; if (o.dt > 0) { let d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += d * Math.min(1, o.dt * (o.mode === 'strike' ? 24 : 13)); this.t += o.dt; }
      const want_ = this.pose(st, o.mode, o.q, o.ph, this.t), k_ = !this.held || this.was !== st ? 1 : Math.min(1, o.dt * (o.mode === 'strike' ? (o.q > .2 ? 90 : 28) : 14)); this.was = st;
      if (k_ >= 1) this.held = want_; else for (const n in want_) { const a = this.held[n], b = want_[n]; this.held[n] = Array.isArray(b) ? lerp(a || b, b, k_) : typeof b === 'number' && typeof a === 'number' ? a + (b - a) * k_ : b; } this.held.draw = want_.draw; this.held.nock = want_.nock; this.held.d = nrm(this.held.d);
      let ly = this.legYaw; const lw = o.legs === null ? this.yaw : -o.legs; if (ly === undefined) ly = lw; ly += Math.atan2(Math.sin(lw - ly), Math.cos(lw - ly)) * Math.min(1, o.dt * 16); this.legYaw = ly;
      const S = this.skeleton(st, o.mode, o.q, o.ph, this.t, this.yaw, o.moving, ly, this.held); this.S = S;
      this.moving('cape', this.cloth(S, o.mode, this.t, 0));
      /* the trail: the very path the blade has just gone, computed, not painted */
      this.path = []; if (o.mode === 'strike' && st === 'pole' && o.q > .18 && o.q < .92) { const lo = Math.max(.14, o.q - .34); for (let j = 0; j <= 30; j++) { const qq = lo + (o.q - lo) * j / 30, W = this.skeleton(st, 'strike', qq, o.ph, this.t, this.yaw, o.moving, this.legYaw).W1, w = at(W, [.9, 0, 0]); this.path.push([x + w[0] * U * s, y - (w[2] * .669 + w[1] * .743) * U * s]); } }
      let trail = null; if (o.mode === 'strike' && st === 'heavy' && o.q > .22 && o.q < .97) { const m = mesh(), n = 22, lo = Math.max(.24, o.q - .34); for (let j = 0; j <= n; j++) { const qq = o.q - (o.q - lo) * j / n, W = this.skeleton(st, 'strike', qq, o.ph, this.t, this.yaw, o.moving, this.legYaw).W1, k = 1 - j / n; vert(m, at(W, [.5, 0, 0]), [0, 0, 1], [k, k, k], 0); vert(m, at(W, [1.14, 0, 0]), [0, 0, 1], [k, k, k], 1); if (j) { const b = j * 2; m.i.push(b - 2, b - 1, b + 1, b - 2, b + 1, b); } } trail = m; }
      g.bindFramebuffer(g.FRAMEBUFFER, this.fm); g.viewport(0, 0, SIZE, SIZE); g.clearColor(0, 0, 0, 0); g.clearDepth(1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      const { p, u } = this.P; g.useProgram(p); const k = 2 / TILES * U; g.uniform4f(u.cam, k, k, 0, -.24); g.uniform4f(u.tint, o.white || 0, 0, 0, o.white ? .55 : 0); g.disable(g.BLEND);
      g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.uniform1f(u.fat, 0); g.uniform1f(u.flat_, 1); g.uniform1f(u.mode, 2); this.scene(S, st);      // the shadow on the ground
      g.uniform1f(u.flat_, 0); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL);
      g.enable(g.CULL_FACE); g.frontFace(g.CW); /* the picture is painted upside down, which turns the faces about */ g.cullFace(g.FRONT); g.uniform1f(u.mode, 1); g.uniform1f(u.fat, .013); this.scene(S, st);      // the dark edge
      g.disable(g.CULL_FACE); g.uniform1f(u.mode, 0); g.uniform1f(u.fat, 0); this.scene(S, st);
      if (trail) { this.moving('trail', trail); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); const c = [1, .72, .26]; g.uniform1f(u.mode, 3); g.uniform4f(u.tint, c[0], c[1], c[2], 1); this.put('trail', basis([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0])); g.depthMask(true); }
      g.bindFramebuffer(g.READ_FRAMEBUFFER, this.fm); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, this.ft); g.blitFramebuffer(0, 0, SIZE, SIZE, 0, 0, SIZE, SIZE, g.COLOR_BUFFER_BIT, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, null);
      g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.viewport(0, 0, g.canvas.width, g.canvas.height);
      this.box = [x - TILES * s / 2, y - TILES * s * (1 + .24) / 2, TILES * s, TILES * s]; this.lay(alpha);
      /* where the weapon's head is on the screen, for arrows and sparks */
      const tipW = at(S.W1, [st === 'bow' ? .6 : st === 'heavy' ? .9 : 1.0, 0, 0]), grip = st === 'bow' ? S.arms[1].h : S.arms[0].h, scr = w => [x + w[0] * U * s, y - (w[2] * .669 + w[1] * .743) * U * s]; this.tip = scr(tipW); this.grip = scr(grip);
    }
    lay(alpha = 1) { const g = this.g, { p, u } = this.Q, b = this.box; this.host.flush(); g.useProgram(p); g.activeTexture(g.TEXTURE12); g.bindTexture(g.TEXTURE_2D, this.tex); g.uniform1i(u.t, 12); g.uniform4f(u.box, b[0], b[1], b[2], b[3]); g.uniform2f(u.s, this.host.w, this.host.h); g.uniform1f(u.a, alpha); g.bindVertexArray(this.qvao); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.bindVertexArray(null); }
  }
  LE.Hero3D = Hero3D;
})(globalThis.LE);
