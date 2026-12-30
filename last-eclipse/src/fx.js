'use strict';
/* The living effects: slashes, shock rings, seals, black suns and bursts of light, each computed point by point while it lives, so that they flow instead of repeating a picture.
   Light, not paint (the player plays at night: nothing here grows white and hard), and no rays from above */
(function (LE) {
  const VS = `#version 300 es
  layout(location=0) in vec2 p; uniform vec4 box; uniform vec2 s, turn; uniform float sq; out vec2 v; void main(){ v = p; vec2 d = p * box.zw; vec2 q = box.xy + vec2(d.x * turn.x - d.y * turn.y, d.x * turn.y + d.y * turn.x) * vec2(1., sq); gl_Position = vec4(q.x / s.x * 2. - 1., 1. - q.y / s.y * 2., 0., 1.); }`;
  const FS = `#version 300 es
  precision highp float; in vec2 v; uniform int kind; uniform vec4 A, B; uniform vec3 c0, c1, c2; out vec4 o;
  const float TAU = 6.2831853;
  float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1.)), f.x), f.y); }
  float fbm(vec2 p){ return n(p) * .55 + n(p * 2.13 + 7.) * .3 + n(p * 4.7 + 3.) * .15; }
  vec3 ramp(float e){ e = clamp(e, 0., 1.); return e < .5 ? mix(c0, c1, e * 2.) : mix(c1, c2, e * 2. - 1.); }
  float line(float d, float w){ return smoothstep(w, 0., abs(d)); }
  float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
  void main(){
    float r = length(v), th = atan(v.y, v.x), t = B.x, q = B.y /* age 0..1 */, seed = B.z, al = B.w; float e = 0., a = 0., paint = 0.;
    if (kind == 0) {      /* a slash: A = start angle, sweep (signed), width, how far behind the tail runs */
      float u = mod((th - A.x) * sign(A.y), TAU); if (u > abs(A.y) + .02) { float u2 = u - TAU; if (u2 < -.02) discard; u = u2; } u /= abs(A.y);
      float head = 1. - pow(1. - clamp(q / .45, 0., 1.), 2.4), tail = clamp(head - A.w - .0, -.1, 1.) + smoothstep(.45, 1., q) * A.w * .9; float s = (u - tail) / max(.001, head - tail); if (s < 0. || s > 1.) discard;
      float w = A.z * pow(s, .65) * (1. - .85 * smoothstep(.9, 1., s)), outer = .93 + .018 * sin(u * 9. + seed), d = outer - r; if (d < -.035 || d > w + .06) discard;
      float flow = fbm(vec2(u * 7. * abs(A.y) - t * 7. + seed, d * 30.)), body = smoothstep(w, w * .2, d) * smoothstep(-.01, .015, d), edge = line(d - .012, .026) * s, haze = smoothstep(-.035, 0., d) * (1. - smoothstep(0., .02, d));
      float strands = smoothstep(.42, .8, fbm(vec2(u * 3.2 - t * 2.4 + seed * 3., d * 48. / max(.12, A.z * 2.)))) * body;
      a = body * (.24 + .5 * flow) * s + strands * .55 * s + edge * .95 + haze * .25 * s; e = .12 + .42 * flow * s + edge * .8 + strands * .3;
      float fade = 1. - smoothstep(.5, 1., q); a *= fade * smoothstep(q * 1.15 - .75, q * 1.15 - .35, n(vec2(u * 22. + seed, d * 26.)) * .6 + .4); paint = .25;
    } else if (kind == 1) {      /* a shock ring running outwards: A = width, filaments */
      float R = .12 + .82 * (1. - pow(1. - q, 2.6)), wob = (fbm(vec2(th * A.y + seed, t * 2.)) - .5) * .07, d = r - R - wob; float w = A.x * (1. - q * .5);
      float front = line(d, w * .35), wake = smoothstep(-w * 3., 0., d) * (1. - smoothstep(0., w * .4, d)); float fil = fbm(vec2(th * 14. + seed, r * 11. - t * 5.));
      a = (front * .85 + wake * smoothstep(.35, .75, fil) * .6) * pow(1. - q, 1.3); e = front * .8 + wake * .25 + fil * .15; if (abs(th) > 3.05) a *= .9;
    } else if (kind == 2) {      /* a seal drawn in light: A = how many points, turning speed */
      float open = smoothstep(0., .28, q), fade = 1. - smoothstep(.6, 1., q), rot = t * A.y, ang = th + rot; float R = r / (.4 + .6 * (1. - pow(1. - open, 3.)));
      float d = line(R - .93, .016) + line(R - .84, .008) * .8 + line(R - .5, .009) * .8 + line(R - .22, .008) * .6;
      float ticks = step(.55, h(vec2(floor((ang + 3.1416) * 22. / TAU * 2.), 3. + seed))) * step(.855, R) * step(R, .915) * step(.35, fract((ang + 3.1416) * 44. / TAU));
      float N = A.x, k = TAU / N; vec2 p = vec2(cos(ang), sin(ang)) * R; float star = 9.; for (float i = 0.; i < 8.; i += 1.) { if (i >= N) break; float a0 = i * k, a1 = (i + 2.) * k; star = min(star, seg(p, vec2(cos(a0), sin(a0)) * .84, vec2(cos(a1), sin(a1)) * .84)); }
      float runes = line(fract((th - rot * .6) * N / TAU) - .5, .09) * line(R - .68, .09) * step(.45, n(vec2((th - rot * .6) * 30., R * 34.)));
      a = (d + ticks * .8 + line(star, .01) * .7 + runes) * fade * step(mod(th + 3.1416 + 1.5708, TAU) / TAU, open * 1.05); a += smoothstep(1., .2, R) * .1 * fade; e = .45 + .35 * d;
    } else if (kind == 3) {      /* a black sun: a dark heart, a burning rim, arms that wind into it: A = arms */
      float grow = smoothstep(0., .12, q) * (1. - smoothstep(.9, 1., q)); float R = r / max(.05, grow); if (R > 1.) discard;
      float sw = th * A.x + 9. / (R + .22) + t * 5.; float arm = pow(.5 + .5 * sin(sw), 3.); float f = fbm(vec2(sw * .6, R * 7. - t * 1.5));
      float heart = smoothstep(.34, .26, R), rim = line(R - .34 - (f - .5) * .05, .05), arms = arm * smoothstep(1., .42, R) * smoothstep(.3, .46, R) * (.35 + f);
      vec3 c = mix(vec3(.015, 0., .05), ramp(rim * .9 + arms * .55 + f * .12), 1. - heart); float aa = clamp(heart * .86 + rim * .9 + arms * .75 + smoothstep(1., .4, R) * .12, 0., 1.) * al; o = vec4(c * aa * .92, aa * (heart * .95 + .2 * (1. - heart))); return;
    } else if (kind == 4) {      /* a burst: a ball of living light that swells and breaks apart */
      float R = .25 + .7 * (1. - pow(1. - q, 3.)); float f = fbm(vec2(v.x * 4.2 + seed, v.y * 4.2 - t * 3.)), d = r - R * (.82 + .36 * fbm(vec2(th * 2.6 + seed, t * 2.5)));
      float body = smoothstep(.06, -.3, d) * smoothstep(q * 1.1 - .2, q * 1.1 + .15, f), rim = line(d + .02, .07) * (1. - q);
      a = (body * .7 + rim * .7) * (1. - smoothstep(.55, 1., q)); e = body * (.35 + .5 * (1. - r)) + rim * .6; paint = .2;
    } else if (kind == 5) {      /* a cut: a long thin lens of light along x: A = curve */
      float head = 1. - pow(1. - clamp(q / .35, 0., 1.), 3.), u = v.x * .5 + .5, tail = smoothstep(.3, 1., q); if (u > head || u < tail * .9) discard;
      float y = v.y - A.x * (1. - v.x * v.x), w = .3 * sin(3.14159 * clamp((u - tail * .9) / max(.01, head - tail * .9), 0., 1.)) * (1. - q * .5); if (w < .002) discard;
      float core = line(y, w * .45), glow = line(y, w * 1.6); a = (core + glow * .45) * (1. - smoothstep(.6, 1., q)); e = .25 + core * .75; paint = .15;
    }
    else if (kind == 6) {      /* a halo of moonlight: A = its turning, how many crescent moons ride it, the width of its line, how strong the runes within */
      float grow = .55 + .45 * smoothstep(0., .25, q), R = r / grow, d = R - .8, u = fract((th - A.x) / TAU), k = TAU / max(1., A.y);
      float core = line(d, A.z), soft = line(d, A.z * 5.), comet = pow(u, 4.) * line(d, A.z * 2.6);
      float m = mod(th - A.x + k * .5, k) - k * .5; vec2 p = vec2(cos(m), sin(m)) * R - vec2(.8, 0.); float ms = clamp(A.z * 2.5, .045, .18); float moon = smoothstep(ms * 1.08, ms * .86, length(p)) * smoothstep(ms * .66, ms * .92, length(p - vec2(ms * .47, ms * .22)));
      float rot = th + A.x * .6, runes = (line(R - .58, .008) + line(R - .66, .006) + step(.5, h(vec2(floor(rot * 5.), 2.))) * step(.58, R) * step(R, .66) * step(.45, fract(rot * 15.))) * A.w;
      float mist = smoothstep(.82, .3, R) * smoothstep(.1, .5, R) * fbm(vec2(th * 2. + t * 1.3, R * 5. - t)) * .22;
      a = (core * .72 + soft * .24 + comet * .7 + moon * .95 + runes * .55 + mist) * (1. - smoothstep(.7, 1., q)); e = .3 + core * .32 + moon * .65 + comet * .42; paint = .12;
    }
    else if (kind == 7) {      /* a throwing star, a solid thing and not a light: four hooked blades of dark steel, a violet edge, a small cold heart. A = its turning */
      float phi = th - A.x + r * 1.9, k = pow(abs(cos(phi * 2.)), 5.), edge = .2 + .62 * k, body = smoothstep(edge + .03, edge - .03, r), rim = line(r - edge + .045, .035) * smoothstep(edge + .08, edge, r), halo = smoothstep(edge + .2, edge, r) * (1. - body) * .3, heart = smoothstep(.13, .08, r), hole = line(r - .17, .03);
      a = max(body, max(rim, halo)); e = clamp(body * .13 + rim * .6 + halo * .45 + hole * .45 + heart * .8 + body * k * .08, 0., 1.); paint = body * (1. - rim * .5) * .96;
    }
    a = clamp(a * al, 0., 1.) * (kind == 4 ? .74 : kind == 2 ? .82 : .94); if (a < .004) discard; /* the broad ones are held down: the player plays at night */ vec3 c = ramp(min(e, kind == 4 ? .72 : .9)); o = vec4(c * a, a * paint); }`;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255), KIND = { slash: 0, ring: 1, seal: 2, hole: 3, burst: 4, cut: 5, halo: 6 };
  /* the colours of each weapon: deep, rich, bright */
  const HUE = { frost: ['#12489e', '#59c4ff', '#e6fbff'], sun: ['#8a3400', '#ffab1e', '#fff1c0'], void: ['#22046a', '#a748ff', '#ffd2ff'], leaf: ['#02583a', '#2fe094', '#e2ffd8'], blood: ['#62052e', '#ff3a72', '#ffd6dc'], soul: ['#043c4e', '#2fe0bd', '#e4fff4'], ember: ['#5c0d04', '#ff5c14', '#ffd580'], crimson: ['#3a0214', '#e0143c', '#ffb4a8'], orchid: ['#2c0a56', '#c566f2', '#ffe6fb'], rose: ['#3c0832', '#ff6fb8', '#fff0f8'] };
  const COL = {}; for (const k in HUE) COL[k] = HUE[k].map(rgb);
  class FX {
    constructor(gl) { this.host = gl; this.g = gl.g; this.list = []; this.time = 0; this.build(); }
    build() {
      const g = this.g, p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(q)); g.attachShader(p, q); } g.linkProgram(p); const u = {}; for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = g.getActiveUniform(p, i); u[a.name] = g.getUniformLocation(p, a.name); } this.P = { p, u };
      this.vao = g.createVertexArray(); g.bindVertexArray(this.vao); const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindVertexArray(null);
    }
    /* one effect. x, y: the field (tiles); h: above the ground; r: how far it reaches (tiles); hue; life in seconds; o: A (four numbers of its kind), sq, a (turn of a cut), wait, low (under the figures), al */
    add(kind, x, y, r, hue, life, o = {}) { if (this.list.length < 90) this.list.push({ kind: KIND[kind], x, y, r, c: COL[hue], life, t: -(o.wait || 0), seed: Math.random() * 40, sq: kind === 'slash' ? .84 : kind === 'cut' ? 1 : .78, ...o }); }
    step(dt) { this.time += dt; let j = 0; for (const e of this.list) { e.t += dt; if (e.t < e.life) this.list[j++] = e; } this.list.length = j; }
    /* draws those below or above the figures. v: the view (world to screen) */
    draw(v, low) { let any = false; for (const e of this.list) if (e.t >= 0 && !!e.low === low) { if (!any) { this.begin(); any = true; } this.one(v, e); } if (any) this.end(); }
    now(v, e) { this.begin(); this.one(v, e); this.end(); }
    begin() { const g = this.g, H = this.host; H.flush(); g.useProgram(this.P.p); g.bindVertexArray(this.vao); g.uniform2f(this.P.u.s, H.w, H.h); }
    end() { this.g.bindVertexArray(null); }
    one(v, e) {
      const g = this.g, u = this.P.u, s = v.s, q = e.q !== undefined ? e.q : Math.max(0, e.t / e.life), x = v.X(e.x), y = v.Y(e.y) - (e.fall ? e.fall * (1 - q * q) : e.h || 0) * s, R = e.r * s; if (x < -R * 2 || x > v.W + R * 2 || y < -R * 2 || y > v.H + R * 2) return;
      g.uniform1i(u.kind, e.kind); const A = e.A || [0, 0, 0, 0]; g.uniform4f(u.A, A[0], A[1], A[2], A[3]); g.uniform4f(u.B, this.time, q, e.seed || 0, e.al === undefined ? 1 : e.al); g.uniform3fv(u.c0, e.c[0]); g.uniform3fv(u.c1, e.c[1]); g.uniform3fv(u.c2, e.c[2]);
      if (e.kind === 5) { const a = e.a || 0, c = Math.cos(a), n = Math.sin(a); /* a cut is turned: four corners by hand */ g.uniform4f(u.box, x, y, R, R * .3); g.uniform1f(u.sq, 1); g.uniform2f(u.turn, c, n); } else { g.uniform4f(u.box, x, y, R, R); g.uniform1f(u.sq, e.sq || 1); g.uniform2f(u.turn, 1, 0); }
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    }
  }
  LE.FX = FX; LE.FXC = COL;
})(globalThis.LE);
