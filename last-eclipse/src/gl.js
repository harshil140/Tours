'use strict';
/* The painter's hand: thousands of small pictures in one go. Colours are multiplied with alpha beforehand, so one and the same pass can lay paint (add 0) and light (add 1). */
(function (LE) {
  const VS = `#version 300 es
  layout(location=0) in vec2 p; layout(location=1) in vec2 u; layout(location=2) in vec4 c; layout(location=3) in vec4 m; uniform vec2 s; out vec2 vu; out vec4 vc; out vec4 vm;
  void main(){ gl_Position = vec4(p.x / s.x * 2. - 1., 1. - p.y / s.y * 2., 0., 1.); vu = u; vc = c; vm = m; }`;
  /* m: which sheet, how much light instead of paint, how white (a blow), spare */
  const FS = `#version 300 es
  precision mediump float; in vec2 vu; in vec4 vc; in vec4 vm; uniform sampler2D a, b, g, h, z; uniform vec3 pal[30]; out vec4 o;
  void main(){ float k = vm.x * 255.;
    if (k > 4.5) { /* magic: the picture holds heat, the palette makes colour of it: dark edge, rich colour, glowing core */ vec4 q = texture(z, vu); int i = int(vm.w * 255. + .5) * 3; float e = q.r / max(q.a, .004); vec3 c = e < .5 ? mix(pal[i], pal[i + 1], e * 2.) : mix(pal[i + 1], pal[i + 2], e * 2. - 1.); q.a *= vc.a; o = vec4(c * vc.rgb * q.a, q.a * (1. - vm.y)); return; }
    vec4 t = k < .5 ? texture(a, vu) : k < 1.5 ? texture(b, vu) : k < 2.5 ? texture(g, vu) : texture(h, vu); t.rgb = mix(t.rgb * vc.rgb, vec3(t.a), vm.z); t *= vc.a; o = vec4(t.rgb, t.a * (1. - vm.y)); }`;
  const GV = `#version 300 es
  layout(location=0) in vec2 p; out vec2 v; void main(){ v = p * .5 + .5; v.y = 1. - v.y; gl_Position = vec4(p, 0., 1.); }`;
  /* the ground: the same square again and again, but the light on it never repeats; a pool of lantern light round the hero; the edge of the field sinks into the dusk */
  const GF = `#version 300 es
  precision highp float; in vec2 v; uniform sampler2D t; uniform vec2 cam, view, hero; uniform vec3 tone, warm; uniform float time, lamp; out vec4 o;
  float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main(){ vec2 w = cam + (v - .5) * view; vec3 c = texture(t, w / 14.).rgb; float a = n(w * .19) * .65 + n(w * .47 + 9.) * .35; c *= .74 + .5 * a; c = mix(c, c * vec3(.72, .92, 1.25), smoothstep(.45, .85, n(w * .13 + 40.)) * .55);
    c *= tone; float d = length((w - hero) * vec2(1., 1.12)); c += c * warm * lamp * exp(-d * d * .13); vec2 q = (v - .5) * 2.; c *= 1. - .38 * smoothstep(.55, 1.45, length(q * vec2(.72, .95))); float mist = n(w * .33 + vec2(time * .07, time * .03)) * n(w * .21 - vec2(time * .05, 0.)); c = mix(c, tone * vec3(.42, .52, .66), smoothstep(.3, .75, mist) * .2); o = vec4(c, 1.); }`;
  class GL {
    constructor(cv) {
      this.cv = cv; const g = this.g = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', desynchronized: false }); if (!g) throw new Error('no webgl2'); this.max = 8000; this.f = new Float32Array(this.max * 4 * 6); this.b = new Uint8Array(this.f.buffer); this.i = new Uint32Array(this.f.buffer); this.n = 0; this.tex = {}; this.build(); this.color(1, 1, 1); this.pal = 0; this.sq = 1; /* which palette the magic takes; how flat a turned picture lies on the ground */
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); cv.addEventListener('webglcontextrestored', () => { this.lost = false; this.old = {}; this.build(); for (const k in this.src) this.load(+k, this.src[k], k === '3'); });
    }
    prog(v, f) { const g = this.g, p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(q)); g.attachShader(p, q); } g.linkProgram(p); const u = {}; for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = g.getActiveUniform(p, i); u[a.name] = g.getUniformLocation(p, a.name); } return { p, u }; }
    build() {
      const g = this.g; this.P = this.prog(VS, FS); this.G = this.prog(GV, GF); this.vao = g.createVertexArray(); g.bindVertexArray(this.vao); this.vb = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.vb); g.bufferData(g.ARRAY_BUFFER, this.f.byteLength, g.DYNAMIC_DRAW);
      g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 24, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 24, 8); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 4, g.UNSIGNED_BYTE, true, 24, 16); g.enableVertexAttribArray(3); g.vertexAttribPointer(3, 4, g.UNSIGNED_BYTE, true, 24, 20);
      const ix = new Uint16Array(this.max * 6); for (let i = 0; i < this.max; i++) ix.set([0, 1, 2, 0, 2, 3].map(k => i * 4 + k), i * 6); const ib = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW);
      this.gvao = g.createVertexArray(); g.bindVertexArray(this.gvao); const q = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, q); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); this.src = this.src || {};
    }
    /* unit 0, 1: sheets, 2: letters, 3: ground, 4: the hero who plays, 5: magic */
    load(unit, im, repeat) { const g = this.g, t = g.createTexture(); if (this.old && this.old[unit]) g.deleteTexture(this.old[unit]); (this.old = this.old || {})[unit] = t; this.src[unit] = im; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !repeat); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); const w = repeat ? g.REPEAT : g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w); this.tex[unit] = [1 / (im.width || 1), 1 / (im.height || 1)]; }
    size(w, h, dpr) { this.w = w; this.h = h; const W = Math.round(w * dpr), H = Math.round(h * dpr); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } }
    ground(o) { const g = this.g, { p, u } = this.G; g.viewport(0, 0, this.cv.width, this.cv.height); g.useProgram(p); g.bindVertexArray(this.gvao); g.uniform1i(u.t, 3); g.uniform2f(u.cam, o.x % 14 + Math.floor(o.x / 14) * 14, o.y); g.uniform2f(u.view, o.vw, o.vh); g.uniform2f(u.hero, o.hx, o.hy); g.uniform3fv(u.tone, o.tone); g.uniform3fv(u.warm, o.warm); g.uniform1f(u.time, o.time); g.uniform1f(u.lamp, o.lamp); g.disable(g.BLEND); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.BLEND); }
    color(r, g, b) { this.c = (Math.min(255, r * 255) | 0) | (Math.min(255, g * 255) | 0) << 8 | (Math.min(255, b * 255) | 0) << 16; }
    /* q: [x, y, w, h, foot x, foot y] on its sheet; sx, sy: screen pixels per picture pixel; add: light instead of paint; white: a blow */
    pic(sheet, q, x, y, sx, sy, a, alpha, add, white) {
      if (alpha <= .004) return; if (this.n >= this.max) this.flush(); const T = this.tex[sheet], x0 = -q[4] * sx, y0 = -q[5] * sy, x1 = x0 + q[2] * sx, y1 = y0 + q[3] * sy, u0 = q[0] * T[0], v0 = q[1] * T[1], u1 = (q[0] + q[2]) * T[0], v1 = (q[1] + q[3]) * T[1], f = this.f, I = this.i, col = (this.c | (Math.min(255, alpha * 255) | 0) << 24) >>> 0, ex = (sheet | ((add || 0) * 255 | 0) << 8 | (Math.min(1, white || 0) * 255 | 0) << 16 | this.pal << 24) >>> 0, Q = this.sq; let k = this.n++ * 24;
      if (a) { const c = Math.cos(a), s = Math.sin(a); f[k] = x + x0 * c - y0 * s; f[k + 1] = y + (x0 * s + y0 * c) * Q; f[k + 6] = x + x1 * c - y0 * s; f[k + 7] = y + (x1 * s + y0 * c) * Q; f[k + 12] = x + x1 * c - y1 * s; f[k + 13] = y + (x1 * s + y1 * c) * Q; f[k + 18] = x + x0 * c - y1 * s; f[k + 19] = y + (x0 * s + y1 * c) * Q; }
      else { f[k] = f[k + 18] = x + x0; f[k + 1] = f[k + 7] = y + y0; f[k + 6] = f[k + 12] = x + x1; f[k + 13] = f[k + 19] = y + y1; }
      f[k + 2] = f[k + 20] = u0; f[k + 3] = f[k + 9] = v0; f[k + 8] = f[k + 14] = u1; f[k + 15] = f[k + 21] = v1; for (let i = 4; i < 24; i += 6) { I[k + i] = col; I[k + i + 1] = ex; }
    }
    flush() { if (!this.n) return; const g = this.g, { p, u } = this.P; g.useProgram(p); g.bindVertexArray(this.vao); g.bindBuffer(g.ARRAY_BUFFER, this.vb); g.bufferSubData(g.ARRAY_BUFFER, 0, this.f, 0, this.n * 24); g.uniform2f(u.s, this.w, this.h); g.uniform1i(u.a, 0); g.uniform1i(u.b, 1); g.uniform1i(u.g, 2); g.uniform1i(u.h, 4); g.uniform1i(u.z, 5); g.uniform3fv(u['pal[0]'], LE.PALS); g.drawElements(g.TRIANGLES, this.n * 6, g.UNSIGNED_SHORT, 0); this.n = 0; }
  }
  LE.GL = GL;
})(globalThis.LE);
