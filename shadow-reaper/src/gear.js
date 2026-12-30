// Weapons and beasts.
import { Pen, hull, shade, mix, between, EDGE } from './art.js';
import { clamp, TAU } from './core.js';
import { SQUASH } from './ik.js';

export function paintWeapon(rig, w, at, len, S, s) {
  const pen = new Pen(rig.gfx, S, 0, 0);
  pen.pass = 1;
  const glow = w.color;
  const steel = 0xc4cee4;
  const dark = 0x2a2233;
  const gold = 0xb89a5c;
  const shaft = (from, to, width, color) => {
    pen.line([at(from), at(to)], width + 1.2, EDGE);
    pen.line([at(from), at(to)], width, color);
    pen.line([at(from, -width * 0.2), at(to, -width * 0.2)], width * 0.25, shade(color, 1.8), 0.8);
  };
  const wraps = (from, to, width, color, n = 4) => {
    for (let i = 0; i < n; i++) {
      const d = from + ((to - from) * (i + 0.5)) / n;
      pen.line([at(d - 0.5, -width / 2), at(d + 0.5, width / 2)], 0.6, color, 0.95);
    }
  };
  // a two-bevel blade: lit and shaded halves around a glowing ridge
  const blade = (edgeA, spine, edgeB, color) => {
    const outline = [...edgeA, ...edgeB.slice().reverse()];
    pen.solid(outline, shade(color, 0.72), EDGE, 0.8);
    pen.flat([...edgeA, ...spine.slice().reverse()], color);
    pen.line(edgeA, 0.55, 0xffffff, 0.9);
    pen.line(spine, 0.75, glow, 0.95);
  };

  switch (w.blade) {
    case 'dagger':
    case 'frost':
    case 'mirror':
    case 'sword':
    case 'katana': {
      const kind = w.blade;
      const wide = kind === 'katana' ? 1.5 : kind === 'mirror' ? 2.2 : kind === 'sword' ? 2.1 : 1.9;
      const curve = kind === 'katana' ? 3 : kind === 'dagger' ? 1.2 : 0;
      const bend = (t) => curve * t * t;
      const col = kind === 'frost' ? 0xd8f6ff : kind === 'mirror' ? 0xf3eeff : steel;
      const p = (t, off) => at(3 + (len - 3) * t, off + bend(t));
      pen.line([at(4), at(len * 0.6, bend(0.6)), at(len, bend(1))], wide * 2 + 3, glow, 0.2);
      const barb = kind === 'frost' ? 1.5 : 1;
      blade([p(0, -wide), p(0.34, -wide * barb), p(0.46, -wide * 0.8), p(0.78, -wide * 0.95), p(1, 0)],
        [p(0, 0), p(0.5, 0), p(1, 0)],
        [p(0, wide), p(0.55, wide), p(0.86, wide * 0.6), p(1, 0)], col);
      // crescent guard, wrapped grip, gem pommel
      const g1 = kind === 'katana' ? 2.4 : 4.2;
      pen.solid([at(5, -g1), at(2.6, -g1 * 0.45), at(2.8, 0), at(2.6, g1 * 0.45), at(5, g1), at(1.2, g1 * 0.5), at(0.8, 0), at(1.2, -g1 * 0.5)], kind === 'sword' ? gold : mix(glow, dark, 0.45));
      shaft(-4.6, 1.2, 2, dark);
      wraps(-4.6, 1.2, 2, mix(glow, dark, 0.3));
      pen.glow(at(-5.4), 1.05, glow);
      break;
    }
    case 'spear': {
      shaft(-w.grip - 6, len * 0.64, 2.2, 0x4d3a30);
      wraps(-w.grip * 0.7, 2, 2.2, gold, 5);
      pen.dot(at(-w.grip - 6), 1.5, gold);
      pen.line([at(len * 0.56), at(len * 0.94)], 8, glow, 0.2);
      blade([at(len * 0.63, -1.2), at(len * 0.72, -4), at(len * 0.95)], [at(len * 0.63), at(len * 0.95)], [at(len * 0.63, 1.2), at(len * 0.72, 4), at(len * 0.95)], steel);
      for (const side of [-1, 1]) pen.solid([at(len * 0.6, side), at(len * 0.66, side * 5.5), at(len * 0.6, side * 2.4), at(len * 0.57, side)], gold);
      const sway = Math.sin(rig.time * 7) * 2;
      pen.line([at(len * 0.57), at(len * 0.46, 3 + sway), at(len * 0.38, 2 + sway * 1.6)], 1.3, glow, 0.8);
      pen.glow(at(len * 0.6), 1.1, glow);
      break;
    }
    case 'scythe': {
      shaft(-w.grip - 5, len * 0.82, 2.4, 0x3d2f42);
      wraps(-w.grip * 0.8, 3, 2.4, mix(glow, dark, 0.4), 5);
      const outer = [at(len * 0.82, -3), at(len * 0.98, 4), at(len * 0.96, 12), at(len * 0.82, 19), at(len * 0.56, 24)];
      const spine = [at(len * 0.82, 0), at(len * 0.9, 6), at(len * 0.85, 13), at(len * 0.72, 19), at(len * 0.56, 24)];
      const inner = [at(len * 0.78, 2), at(len * 0.8, 7), at(len * 0.75, 12), at(len * 0.68, 17), at(len * 0.56, 24)];
      pen.line(spine, 7, glow, 0.16);
      blade(inner, spine, outer, 0xc3d4cf);
      pen.solid([at(len * 0.82, -2), at(len * 0.9, -8), at(len * 0.77, -4)], 0x9fb0ab);
      pen.solid([at(len * 0.76, -2.6), at(len * 0.86, -2.6), at(len * 0.86, 2.6), at(len * 0.76, 2.6)], 0x55465e);
      pen.glow(at(len * 0.81), 1.4, glow);
      pen.glow(at(-w.grip - 6), 0.9, glow);
      break;
    }
    case 'hammer': {
      shaft(-w.grip - 3, len - 5, 2.8, 0x52413b);
      wraps(-w.grip * 0.8, 3, 2.8, gold, 5);
      const face = (u) => [at(len - 6, -9, u), at(len + 7, -9, u), at(len + 8, -6, u), at(len + 8, 6, u), at(len + 7, 9, u), at(len - 6, 9, u), at(len - 7, 6, u), at(len - 7, -6, u)];
      const low = face(-2);
      const top = face(6);
      pen.solid(hull([...low, ...top]), 0x4c4656);
      pen.solid(top, 0x948c9e);
      pen.flat([top[0], top[1], top[2], between(top[2], top[7], 0.5), top[7]], 0xb4adbd, 0.8);
      for (const side of [-6.4, 6.4]) pen.line([at(len - 6, side, 6), at(len + 7, side, 6)], 1.6, gold);
      pen.line([at(len - 3, 0, 6.4), at(len + 1, -3.4, 6.4), at(len + 4, 0, 6.4), at(len + 1, 3.4, 6.4), at(len - 3, 0, 6.4)], 0.9, glow);
      pen.glow(at(len + 1, 0, 6.6), 1.5, glow);
      pen.dot(at(-w.grip - 4), 1.8, gold);
      break;
    }
    case 'chain': {
      const n = Math.max(4, Math.round(len / 4.4));
      for (let i = 1; i <= n; i++) {
        const p = at((len * i) / n, Math.sin(i * 0.9 + rig.time * 9) * 2 * (i / n));
        rig.gfx.ellipse(p.x, p.y, (i % 2 ? 2.2 : 1.2) * S, (i % 2 ? 1.3 : 2) * S).stroke({ width: 1.3 * S, color: i % 2 ? 0xaaa4bc : 0x6c667c });
      }
      shaft(-4, 3, 2.6, dark);
      wraps(-4, 3, 2.6, glow);
      pen.line([at(len), at(len + 12)], 8, glow, 0.2);
      blade([at(len, -2), at(len + 4, -5.4), at(len + 5, -2.4), at(len + 15)], [at(len), at(len + 15)], [at(len, 2), at(len + 4, 5.4), at(len + 5, 2.4), at(len + 15)], steel);
      pen.glow(at(len), 1.2, glow);
      break;
    }
    case 'bow': {
      // limbs are vertical from the bow hand; the string follows the draw hand
      const limb = (u) => [at(5, 0, u * 2), at(4, 0, u * 7), at(1, 0, u * 12.5), at(-2.6, 0, u * 16), at(-2, 0, u * 19)];
      const top = limb(1);
      const bot = limb(-1);
      for (const arm of [top, bot]) {
        pen.line(arm, 3.8, EDGE);
        pen.line(arm, 2.4, 0x4e4470);
        pen.line(arm.slice(1), 0.7, glow, 0.85);
      }
      pen.line([bot[0], at(5), top[0]], 3.4, dark);
      const drawing = s.move && s.t < s.move.hit[0];
      const pull = drawing && s.t > 0.2 ? rig.sockets.r : at(-3);
      pen.line([top[3], pull, bot[3]], 0.7, glow, 0.95);
      if (drawing && s.t > 0.2) {
        const front = at(15);
        pen.line([pull, front], 1.3, 0xe8fffb);
        pen.solid([at(14, -2.2), at(19), at(14, 2.2)], glow);
        pen.glow(front, 1.4, glow);
      }
      pen.glow(top[4], 0.9, glow);
      pen.glow(bot[4], 0.9, glow);
      break;
    }
    case 'staff': {
      shaft(-11, len - 3, 2.2, 0x40303c);
      wraps(-3, 4, 2.2, gold, 4);
      for (const side of [-1, 1]) {
        pen.line([at(len - 4), at(len - 1, side * 4.6), at(len + 4, side * 4), at(len + 6, side * 1.6)], 2.4, EDGE);
        pen.line([at(len - 4), at(len - 1, side * 4.6), at(len + 4, side * 4), at(len + 6, side * 1.6)], 1.3, gold);
      }
      const orb = at(len + 1.4);
      pen.glow(orb, 2.8, glow);
      pen.dot({ x: orb.x - S, y: orb.y - S }, 1, 0xffffff, 0.9);
      break;
    }
  }
}

export function paintBeast(rig) {
  const st = rig.style;
  const s = rig.state;
  const S = st.scale ?? 1;
  const pen = new Pen(rig.gfx, S, st.outline ?? 0x07060c, 2.2);
  const cos = Math.cos(rig.facing);
  const sin = Math.sin(rig.facing);
  const dead = s.dead >= 0 ? clamp(s.dead, 0, 1) : 0;
  const P = (f, r, u) => {
    u = Math.max(1, u * (1 - dead * 0.65));
    const x = f * cos - r * sin;
    const y = f * sin + r * cos;
    return { x: x * S, y: (y * SQUASH - u) * S, d: y + u * 0.12 };
  };
  const lunge = s.move ? Math.sin(clamp((s.t - 0.45) / 0.4, 0, 1) * Math.PI) : 0;
  const crouch = s.move && s.t < 0.5 ? s.t * 2 : 0;
  const bz = 17 - crouch * 6 + lunge * 8 + Math.sin(rig.time * 3) * 0.6;
  const parts = [];
  const add = (d, fn) => parts.push({ d, fn });

  for (const [f, r, off] of [[11, 6, 0], [11, -6, 0.5], [-11, 6, 0.5], [-11, -6, 0]]) {
    const ph = (rig.phase + off) % 1;
    const half = rig.stride / 4;
    const along = ph < 0.5 ? half - ph * 4 * half : -half + (ph - 0.5) * 4 * half;
    const lift = ph < 0.5 ? 0 : Math.sin((ph - 0.5) * TAU) * 6;
    const hip = P(f, r, bz);
    const fx = f + along * rig.move + lunge * (f > 0 ? 8 : -3);
    const lz = lift * rig.move;
    const knee = P(f + along * rig.move * 0.5 + (f > 0 ? 2 : -5), r * 1.15, bz * 0.52 + lz * 0.5);
    const hock = P(fx - (f > 0 ? 1 : 3), r * 1.2, lz + 4);
    const paw = P(fx + 1, r * 1.2, lz + 1);
    add(paw.d, () => {
      pen.limb(hip, knee, 8, 7.4, 4, st.body);
      pen.limb(knee, hock, 4.2, 3.6, 2.6, st.legs);
      pen.limb(hock, paw, 3, 3.4, 4, st.legs, 0.7);
      for (const t of [-1.7, 0, 1.7]) pen.line([P(fx + 2.4, r * 1.2 + t, lz + 1), P(fx + 5, r * 1.2 + t * 1.25, lz)], 0.8, 0xd8d0c4);
    });
  }

  const ring = (f, w, h, z) => [P(f, -w, z), P(f, w, z), P(f, 0, z + h), P(f, 0, z - h * 0.8), P(f, -w * 0.75, z + h * 0.7), P(f, w * 0.75, z + h * 0.7)];
  add(P(0, 0, bz).d + 1, () => {
    pen.limb(P(-12, 0, bz + 4), P(-21, Math.sin(rig.time * 5) * 3, bz + 8), 4, 3, 1.6, st.legs);
    pen.limb(P(-21, Math.sin(rig.time * 5) * 3, bz + 8), P(-29, Math.sin(rig.time * 5 - 1) * 5, bz + 5), 1.8, 2.6, 0.6, st.legs);
    pen.volume([...ring(-12, 5.4, 5.4, bz + 1), ...ring(-2, 4.6, 4.6, bz), ...ring(8, 7.6, 7.4, bz + 1.4), ...ring(14, 4.6, 5, bz + 3)], st.body);
    for (let i = 0; i < 6; i++) {
      const f = -11 + i * 4.6;
      const top = bz + (i > 2 ? 7.6 : 5.6);
      pen.solid([P(f - 1.6, 0, top - 1), P(f - 4.6, 0, top + 4 + i * 0.9), P(f + 2.2, 0, top - 0.6)], st.trim);
    }
    for (const r of [-1, 1]) for (let i = 0; i < 3; i++) pen.line([P(1 + i * 3, r * 7, bz + 5), P(i * 3 - 1, r * 7.6, bz - 2)], 0.8, shade(st.trim, 0.8), 0.6);
  });

  const hx = 18 + lunge * 6;
  const H = (f, r, u) => P(hx + f, r, bz + u);
  add(H(0, 0, 5).d + 2, () => {
    pen.limb(P(11, 0, bz + 3), H(0, 0, 5), 10, 8.4, 7, st.body);
    pen.volume([H(-3, -5.6, 5), H(-3, 5.6, 5), H(-1, 0, 10.6), H(4, -4, 7), H(4, 4, 7), H(11.6, -1.8, 4), H(11.6, 1.8, 4), H(12.4, 0, 5.4), H(2, -4, 1), H(2, 4, 1)], st.hood);
    const gape = 1.5 + lunge * 4;
    pen.volume([H(1, -3.4, 1.4), H(1, 3.4, 1.4), H(10, -1.4, 2 - gape), H(10, 1.4, 2 - gape), H(3, 0, -1.6)], shade(st.hood, 0.7));
    for (const side of [-1, 1]) {
      pen.solid([H(-2, side * 3, 8.6), H(-7, side * 7.4, 17), H(1, side * 5.6, 9)], st.hood);
      pen.line([H(-2, side * 4.4, 9.6), H(-5.4, side * 6.6, 14.6)], 0.9, st.trim, 0.9);
      pen.solid([H(9, side * 1.8, 3.4), H(9.6, side * 1.6, -0.4), H(10.6, side * 1.4, 3.4)], 0xe8e2d6);
      const e = H(6.4, side * 3, 7.4);
      if (sin > -0.4) pen.glow(e, 1.2, st.eye);
    }
    pen.dot(H(12.2, 0, 5.2), 1.3, EDGE);
  });
  parts.sort((a, b) => a.d - b.d);
  for (pen.pass = 0; pen.pass < 2; pen.pass++) for (const p of parts) p.fn();
}
