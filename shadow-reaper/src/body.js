// Humanoid costume: cloak, coat, armour, hood or helm, limbs and hands, all
// hung on the skeleton solved in rig.js.
import { Pen, hull, shade, mix, between, EDGE } from './art.js';
import { ik } from './ik.js';
import { clamp, lerp, TAU } from './core.js';
import { paintWeapon } from './gear.js';

const D2R = Math.PI / 180;

// Cloth simulated as a small grid. Without a shared pen it draws itself in full
// (rim, then paint) into the rig's current layer.
export function paintCloak(rig, c, add, shared) {
  const st = rig.style;
  const { P, upper, cos, sin, hipZ, S, bulk: b } = c;
  const U = (f, r, u) => P(upper([f, r, u]));
  const tl = rig.trail.x * cos + rig.trail.y * sin;
    const tf = tl - 6.4 - rig.crouch * 3;
    const tr = -rig.trail.x * sin + rig.trail.y * cos;
    const hemZ = Math.max(2.5, hipZ - 17) + rig.run * 10;
    const ROWS = 5;
    const COLS = 5;
    const grid = [];
    for (let row = 0; row <= ROWS; row++) {
      const v = row / ROWS;
      const line = [];
      for (let col = 0; col < COLS; col++) {
        const k = col / (COLS - 1) - 0.5;
        const wave = Math.sin(rig.time * 4.2 - v * 4 + col * 1.9) * (0.7 + rig.move * 1.4) * v;
        const fold = (col % 2 ? -1.5 : 0.6) * v;
        const rr = k * lerp(14.5, 19, v) * b * (st.paint ? (st.cape ?? 0.74) : 1) + tr * v + wave * 0.5;
        const f = -4.6 + (tf + 4) * Math.pow(v, 1.35) + wave + fold;
        const uu = lerp(41.5, hemZ + (col % 2 ? 3.2 : 0) + (col === 0 || col === COLS - 1 ? 2 : 0), v);
        line.push(v < 0.3 ? U(f, rr, lerp(41.5, 36, v / 0.3)) : P([f, rr, uu]));
      }
      grid.push(line);
    }
    const hemPts = [];
    for (let col = COLS - 1; col >= 0; col--) {
      hemPts.push(grid[ROWS][col]);
      if (col > 0) {
        const m = between(grid[ROWS][col], grid[ROWS][col - 1], 0.5);
        hemPts.push({ x: m.x, y: m.y - (st.paint ? 3.4 + col * 1.3 : 3.4) * S });
      }
    }
    const outline = [...grid[0], ...grid.slice(1, ROWS).map((r) => r[COLS - 1]), ...hemPts, ...grid.slice(1, ROWS).reverse().map((r) => r[0])];
    // facing the camera we see the lining, from behind the outer cloth
    const inside = sin > 0.15;
    const cloth = inside ? mix(st.cloak, st.trim, st.paint ? 0.05 : 0.14) : st.cloak;
    const stitch = st.paint ? mix(st.cloak, st.trim, 0.3) : st.trim;
    add(P([-9, 0, hipZ + 8]).d, () => {
      const pen = shared ?? new Pen(rig.gfx, S, st.outline ?? 0x07060c, 1.9);
      if (!shared) {
        pen.solid(outline, cloth);
        pen.pass = 1;
      }
      if (!pen.solid(outline, cloth)) return;
      for (let col = 0; col < COLS - 1; col++) {
        const strip = [...grid.map((r) => r[col]), ...grid.map((r) => r[col + 1]).reverse()];
        pen.flat(strip, shade(cloth, [1.22, 0.7, 1.08, 0.6][col] * (inside ? 0.8 : 1)), st.paint ? 0.6 : 0.9);
      }
      for (const col of [1, 3]) pen.line(grid.map((r) => r[col]), 0.7, shade(cloth, 1.7), 0.45);
      pen.line(hemPts, 0.9, stitch, 0.7);
      pen.line(grid.map((r) => r[0]), 0.8, stitch, 0.55);
      pen.line(grid.map((r) => r[COLS - 1]), 0.8, stitch, 0.55);
      if (!inside && !st.paint) {
        // emblem stitched on the back
        const m = grid[2][2];
        pen.line([{ x: m.x, y: m.y - 4 * S }, { x: m.x + 2.6 * S, y: m.y }, { x: m.x, y: m.y + 5 * S }, { x: m.x - 2.6 * S, y: m.y }, { x: m.x, y: m.y - 4 * S }], 0.8, st.trim, 0.75);
        pen.dot(m, 0.9, st.eye, 0.9);
      }
    });
}

export function paintHumanoid(rig, c) {
  const g = rig.gfx;
  const st = rig.style;
  const { s, a, P, upper, foot, cos, sin, yaw, tw, hipZ, lean, S, roll, bulk } = c;
  const pen = new Pen(g, S, st.outline ?? 0x07060c, st.outline ? 1.9 : 1.8);
  const plated = st.head_style === 'helm' || st.head_style === 'crown' || bulk > 1.2;
  const metal = st.metal ?? mix(st.pauldron, 0xaab0c8, plated ? 0.3 : 0.14);
  const leather = st.leather ?? mix(st.boots, 0x6a4a3a, 0.28);
  const parts = [];
  const add = (d, fn) => parts.push({ d, fn });
  const U = (f, r, u) => P(upper([f, r, u]));
  const chest = U(0, 0, 36);

  // ---------- legs ----------
  for (const side of [-1, 1]) {
    const hip = [-lean, side * 3.8 * bulk, hipZ];
    const ft = foot(side, side > 0 ? rig.phase : (rig.phase + 0.5) % 1);
    const ankle = [ft[0], ft[1], ft[2] + 2.4];
    const knee = ik(hip, ankle, 12, 12, [1, side * 0.2, 0]);
    const H = P(hip);
    const K = P(knee);
    const F = P(ankle);
    const foot3 = (f, r, u) => P([ft[0] + f, ft[1] + r, ft[2] + u]);
    add((H.d + F.d) / 2 - 1, () => {
      pen.limb(H, K, 6.4 * bulk, 7.2 * bulk, 4.4 * bulk, st.legs);
      pen.limb(K, F, 4.6 * bulk, 5.4 * bulk, 3 * bulk, shade(st.legs, 0.86), 0.28);
      // tall boot with a turned cuff, shaped sole and toe
      const top = between(K, F, 0.34);
      pen.limb(top, F, 5.6 * bulk, 5.2 * bulk, 4 * bulk, leather, 0.3);
      pen.volume([foot3(-2.4, -2.1, 0.4), foot3(-2.4, 2.1, 0.4), foot3(3.6, -1.9, 0.4), foot3(3.6, 1.9, 0.4), foot3(6.6, 0, 0.6), foot3(0, -1.9, 3.6), foot3(0, 1.9, 3.6), foot3(3, 0, 2.6)], leather);
      if (!pen.pass) return;
      pen.line([between(top, K, 0.02), between(top, F, 0.14)], 4.6 * bulk, shade(leather, 1.3), 0.5);
      pen.line([between(top, F, 0.4), between(top, F, 0.5)], 4.6 * bulk, shade(leather, 0.6), 0.8);
      // knee guard
      const kn = [knee[0] + 2.2, knee[1], knee[2]];
      pen.volume([P([kn[0], kn[1], kn[2] + 3.2]), P([kn[0], kn[1] - 2.4 * bulk, kn[2]]), P([kn[0] + 0.8, kn[1], kn[2] - 3.4]), P([kn[0], kn[1] + 2.4 * bulk, kn[2]])], metal);
      pen.dot(P([kn[0] + 1, kn[1], kn[2]]), 0.7, st.trim);
      if (plated) pen.line([between(K, F, 0.14), between(K, F, 0.9)], 1.4, shade(metal, 1.3), 0.8);
    });
  }

  // ---------- torso ----------
  const b = bulk;
  const front = sin > -0.3;
  const sway = Math.sin(rig.phase * TAU) * rig.move * 2.4;
  const tl = rig.trail.x * cos + rig.trail.y * sin;
  add(chest.d, () => {
    const waistline = hipZ + 4;
    const low = (f, r, u) => P([f - lean * 0.4, r, u]);
    const torso = [
      U(0, -8.2 * b, 40), U(0, 8.2 * b, 40), U(0, -3 * b, 43.6), U(0, 3 * b, 43.6),
      U(4.6 * b, -5 * b, 36.5), U(4.6 * b, 5 * b, 36.5), U(5 * b, 0, 37), U(-4 * b, -5.4 * b, 37), U(-4 * b, 5.4 * b, 37),
      U(3 * b, -3.6 * b, 28), U(3 * b, 3.6 * b, 28), U(-2.6 * b, -3.6 * b, 28), U(-2.6 * b, 3.6 * b, 28),
    ];
    // waist and hips first so the chest overlaps them
    pen.volume([U(3 * b, -3.6 * b, 30), U(3 * b, 3.6 * b, 30), U(-2.6 * b, -3.6 * b, 30), U(-2.6 * b, 3.6 * b, 30),
      low(3.4, -5 * b, waistline - 4), low(3.4, 5 * b, waistline - 4), low(-3.4, -5 * b, waistline - 4), low(-3.4, 5 * b, waistline - 4)], shade(st.body, 0.8));
    pen.volume(torso, st.body);
    if (pen.pass) {
      if (front) {
        // moulded breastplate, leather harness and a lit core
        pen.volume([U(4.4 * b, -5.6 * b, 39.6), U(5.6 * b, 0, 40.6), U(4.4 * b, 5.6 * b, 39.6), U(5.4 * b, 4.2 * b, 34.6), U(5.8 * b, 0, 31.4), U(5.4 * b, -4.2 * b, 34.6)], plated ? metal : mix(st.body, metal, 0.42));
        pen.line([U(5.9 * b, 0, 39.6), U(6.1 * b, 0, 32.2)], 0.7, EDGE, 0.8);
        pen.line([U(4.6 * b, -5.4 * b, 39.4), U(5.9 * b, -2 * b, 35.6), U(6 * b, 0, 36.4), U(5.9 * b, 2 * b, 35.6), U(4.6 * b, 5.4 * b, 39.4)], 0.8, st.trim, 0.9);
        pen.line([U(4 * b, -7 * b, 41), U(5.4 * b, 0.6, 32), U(4 * b, 4.4 * b, 27.6)], 2, leather);
        pen.line([U(4 * b, -7 * b, 41), U(5.4 * b, 0.6, 32), U(4 * b, 4.4 * b, 27.6)], 0.5, shade(leather, 1.7), 0.8);
        pen.glow(U(6.2 * b, 0, 34), 1.15, st.eye);
        for (const u of [30.4, 28.6]) pen.line([U(4.4 * b, -2.8 * b, u), U(5 * b, 0, u - 0.8), U(4.4 * b, 2.8 * b, u)], 0.6, shade(st.body, 1.6), 0.6);
      } else {
        pen.line([U(-5 * b, 0, 42), U(-4.4 * b, 0, 29)], 0.8, shade(st.body, 1.5), 0.6);
        pen.line([U(-5 * b, -6 * b, 39), U(-4.6 * b, 3 * b, 29)], 1.8, leather);
      }
    }
    // coat skirts: split panels that swing with the stride
    const hemZ = Math.max(3, hipZ - (st.cloak != null ? 10 : 8));
    const panel = (side, back) => {
      const f = back ? -3.4 : 3.6;
      const sw = sway * side * (back ? -1 : 1);
      const hemF = f + tl * 0.45 + sw;
      const pts = [
        low(f, side * 0.6, waistline - 1), low(f * 0.5, side * 5.6 * b, waistline - 1),
        P([hemF * 0.7, side * 7.8 * b, hemZ + 2.4]), P([hemF, side * 5.2 * b, hemZ - 1.4]), P([hemF, side * 3.4 * b, hemZ + 1.6]), P([hemF * 1.1, side * 1.2 * b, hemZ]),
      ];
      if (!pen.solid(pts, shade(st.body, back ? 0.62 : 0.9))) return;
      pen.flat([pts[0], pts[5], pts[4], between(pts[0], pts[1], 0.45)], shade(st.body, back ? 0.48 : 0.66), 0.85);
      pen.line([between(pts[0], pts[1], 0.75), pts[3]], 0.7, shade(st.body, 1.55), 0.55);
      pen.line([pts[2], pts[3], pts[4], pts[5]], 0.75, st.trim, 0.85);
    };
    for (const back of sin > 0 ? [true, false] : [false, true]) for (const side of [-1, 1]) panel(side, back);
    if (!pen.pass) return;
    // belt, buckle and pouches
    const belt = front
      ? [low(1, -5.4 * b, waistline + 0.6), low(4.2 * b, -2.6 * b, waistline), low(4.6 * b, 0, waistline - 0.4), low(4.2 * b, 2.6 * b, waistline), low(1, 5.4 * b, waistline + 0.6)]
      : [low(-1, -5.4 * b, waistline + 0.6), low(-4 * b, 0, waistline), low(-1, 5.4 * b, waistline + 0.6)];
    pen.line(belt, 2.6, EDGE);
    pen.line(belt, 1.7, leather);
    if (front) {
      const k = low(5 * b, 0, waistline - 0.4);
      pen.solid([{ x: k.x, y: k.y - 2.2 * S }, { x: k.x + 2 * S, y: k.y }, { x: k.x, y: k.y + 2.2 * S }, { x: k.x - 2 * S, y: k.y }], st.trim);
      pen.dot(k, 0.7, st.eye);
    }
    const bag = (r) => pen.volume([low(0.6, r, waistline - 0.4), low(3, r, waistline - 0.4), low(0.6, r * 1.25, waistline - 4.6), low(3, r * 1.25, waistline - 4.6)], shade(leather, 1.15));
    bag(4.6 * b);
  });

  // quiver for archers
  if (rig.weapon?.blade === 'bow' && roll < 0) {
    const q = U(-6.5, 1, 36);
    add(q.d + 0.6, () => {
      pen.limb(U(-6.5, -3, 27), U(-6.5, 3.5, 43), 3.6, 4.2, 4.4, leather);
      for (const o of [-1.4, 0.2, 1.8]) {
        const tip = U(-7, 4.4 + o, 49 - Math.abs(o));
        pen.line([U(-6.5, 3.2 + o * 0.6, 43), tip], 0.7, 0xc9c2b0);
        pen.dot(tip, 1.1, rig.weapon.color);
      }
    });
  }

  if (st.cloak != null) paintCloak(rig, c, add, pen);

  paintHead(rig, c, pen, { add, U, metal, leather });

  // ---------- arms, hands, weapons ----------
  const two = rig.weapon?.hands === 'two';
  const handR = upper(a.r);
  let handL = upper(a.l);
  const dirOf = (yawDeg, pitchDeg) => {
    const y = yawDeg * D2R + tw;
    const p = pitchDeg * D2R;
    return [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)];
  };
  const dr1 = dirOf(a.ry, a.rp);
  if (two) {
    const grip = rig.weapon.grip * 0.62;
    handL = [handR[0] - dr1[0] * grip, handR[1] - dr1[1] * grip, handR[2] - dr1[2] * grip];
  }
  const dl1 = dirOf(a.ly, a.lp);
  rig.blade.r = yaw + tw + a.ry * D2R;
  rig.blade.l = yaw + tw + a.ly * D2R;

  const limbs = [
    { sh: upper([0, 7.6 * b, 39.4]), hand: handR, side: 1, key: 'r', dir: dr1 },
    { sh: upper([0, -7.6 * b, 39.4]), hand: handL, side: -1, key: 'l', dir: dl1 },
  ];
  for (const limb of limbs) {
    const elbow = ik(limb.sh, limb.hand, 11.5, 11.5, [-0.6, limb.side * 0.9, -0.5]);
    const Sh = P(limb.sh);
    const El = P(elbow);
    const Ha = P(limb.hand);
    rig.sockets[limb.key].x = Ha.x;
    rig.sockets[limb.key].y = Ha.y;
    const [x, y, z] = limb.sh;
    const side = limb.side;
    add((Sh.d + Ha.d) / 2 + 0.3, () => {
      pen.limb(Sh, El, 4.8 * b, 5.6 * b, 3.4 * b, shade(st.body, 1.1));
      pen.limb(El, Ha, 3.6 * b, 4 * b, 2.4 * b, st.arms, 0.26);
      // flared bracer
      const wrist = between(El, Ha, 0.36);
      const cuff = between(El, Ha, 0.9);
      pen.limb(wrist, cuff, 4.8 * b, 4.4 * b, 3.4 * b, plated ? metal : leather, 0.25);
      const ax = cuff.x - wrist.x;
      const ay = cuff.y - wrist.y;
      const al = Math.hypot(ax, ay) || 1;
      const half = 2.2 * b * S;
      pen.line([{ x: wrist.x - (ay / al) * half, y: wrist.y + (ax / al) * half }, { x: wrist.x + (ay / al) * half, y: wrist.y - (ax / al) * half }], 1.1, st.trim, 0.9);
      pen.line([between(wrist, cuff, 0.3), between(wrist, cuff, 0.85)], 0.7, st.trim, 0.8);
      // layered pauldron: lame below, domed cap above
      const k = plated ? 1.3 : 1;
      const o = (f, r, u) => P([x + f * k, y + side * r * k * b, z + u * k]);
      pen.volume([o(3.4, 1, -1.6), o(-3.4, 1, -1.6), o(0, 4, -3.6), o(2.6, 3.2, -2.4), o(-2.6, 3.2, -2.4), o(0, -0.6, 0.4)], shade(metal, 0.72));
      pen.volume([o(3.8, 0.4, 0), o(-3.8, 0.4, 0), o(0, -1.4, 3), o(0, 2, 3), o(2.4, 3.6, 0.2), o(-2.4, 3.6, 0.2), o(0, 4.2, -0.6)], metal);
      pen.line([o(3.8, 0.4, 0), o(2.4, 3.6, 0.2), o(0, 4.2, -0.6), o(-2.4, 3.6, 0.2), o(-3.8, 0.4, 0)], 0.75, st.trim);
      pen.dot(o(0, 2, 2.4), 0.8, st.trim);
      if (st.spikes) pen.solid([o(-1.2, 1.6, 2.6), o(0, 4.6, 8), o(1.4, 2, 2.4)], st.trim);
      // gloved fist with knuckle ridge
      const h = (f, r, u) => P([limb.hand[0] + f, limb.hand[1] + r, limb.hand[2] + u]);
      pen.volume([h(2.2, -1.8, 0.8), h(2.2, 1.8, 0.8), h(-1.8, -1.6, 1.4), h(-1.8, 1.6, 1.4), h(1.6, -1.6, -1.8), h(1.6, 1.6, -1.8), h(-1.4, 0, -1.8)], st.hands);
      pen.line([h(2.4, -1.4, 0.6), h(2.4, 1.4, 0.6)], 0.7, shade(st.hands, 1.7), 0.8);
    });
    const w = rig.weapon;
    // no weapon mid-roll, or once a dying hand has let go
    if (!w || (roll >= 0.05 && roll <= 0.95) || s.dead > 0.15) continue;
    const carries = limb.key === 'r' ? w.hands !== 'bow' : w.hands === 'dual' || w.hands === 'bow';
    if (!carries) continue;
    const at = (dist, sd = 0, up = 0) => P([
      limb.hand[0] + limb.dir[0] * dist - limb.dir[1] * sd,
      limb.hand[1] + limb.dir[1] * dist + limb.dir[0] * sd,
      limb.hand[2] + limb.dir[2] * dist + up,
    ]);
    const len = w.len * (a.ext ?? 1);
    const tip = at(w.blade === 'spear' ? len * 0.85 : len);
    const sock = limb.key === 'r' ? rig.sockets.tipR : rig.sockets.tipL;
    sock.x = tip.x;
    sock.y = tip.y;
    add(Math.max(Ha.d, tip.d) + 0.1, () => pen.pass && paintWeapon(rig, w, at, len, S, s));
  }

  if (st.shield) {
    const o = [handL[0] + 3.4, handL[1] + 2, handL[2] + 1];
    const Q = (f, r, u) => P([o[0] + f, o[1] + r, o[2] + u]);
    const rimPts = [Q(0, -7.6, 11), Q(1.2, 0, 13), Q(0, 7.6, 11), Q(0, 7.8, -3), Q(1, 0, -15), Q(0, -7.8, -3)];
    add(Q(0, 0, 0).d + 2, () => {
      if (!pen.solid(rimPts, st.trim)) return;
      const inner = [Q(0.6, -5.8, 9), Q(1.8, 0, 10.8), Q(0.6, 5.8, 9), Q(0.6, 6, -2.6), Q(1.6, 0, -11.8), Q(0.6, -6, -2.6)];
      pen.solid(inner, st.pauldron);
      pen.flat([inner[1], inner[2], inner[3], inner[4]], shade(st.pauldron, 0.68), 0.9);
      pen.line([Q(2, 0, 9), Q(2, 0, -9.6)], 1.3, st.trim);
      pen.line([Q(1.4, -5, 2), Q(1.4, 5, 2)], 1.3, st.trim);
      pen.glow(Q(2.6, 0, 2), 1.6, st.eye);
      for (const p of rimPts) pen.dot(p, 0.8, shade(st.trim, 1.4));
    });
  }

  parts.sort((p, q) => p.d - q.d);
  for (pen.pass = 0; pen.pass < 2; pen.pass++) for (const p of parts) p.fn();
}

// ---------- head ----------
function paintHead(rig, c, pen, { add, U, metal, leather }) {
  const st = rig.style;
  const { P, upper, sin, lean, S } = c;
  const base = upper([1, 0, 49]);
  base[0] += lean * 2;
  const k = st.head ?? 1;
  const H = (f, r, u) => P([base[0] + f * k, base[1] + r * k, base[2] + u * k]);
  const head = H(0, 0, 0);
  const seen = sin > -0.3;
  const style = st.head_style ?? 'hood';

  add(head.d + 1.5, () => {
    // neck and gorget
    pen.limb(U(0.6, 0, 40), H(0, 0, -3), 4.6, 4.2, 4, shade(st.face === 0x0a0712 ? leather : st.face, 1.2));

    const skull = [H(-2.6, -3.4, 6), H(-2.6, 3.4, 6), H(2.6, -3, 5.8), H(2.6, 3, 5.8), H(0, 0, 6.6), H(0, -5.4, 2.6), H(0, 5.4, 2.6), H(4.4, -3.6, 3.6), H(4.4, 3.6, 3.6), H(5, 0, 4.4), H(-5.6, 0, 2.4), H(-4.4, -4, 3.6), H(-4.4, 4, 3.6),
      H(3.8, -3.8, -3.4), H(3.8, 3.8, -3.4), H(-3.6, -4.4, -3), H(-3.6, 4.4, -3), H(4.6, 0, -5), H(-4.6, 0, -3.4)];

    if (style === 'hood') {
      // mantle over the shoulders, then a peaked cowl
      pen.volume([U(5.2, 0, 37.6), U(2.6, -6.8, 42), U(2.6, 6.8, 42), U(-5.4, 0, 36), U(-3, -7.4, 41), U(-3, 7.4, 41), H(0, -4, -3), H(0, 4, -3)], shade(st.hood, 0.82));
      pen.line([U(2.8, -6.8, 41.8), U(5.4, 0, 37.6), U(2.8, 6.8, 41.8)], 0.8, st.trim, 0.8);
      pen.volume([...skull, H(-7, 0, 6.6), H(-4.6, 0, 7.8), H(-1.2, 0, 7.9), H(-5, -3, 6), H(-5, 3, 6), H(2, -5.8, -1), H(2, 5.8, -1)], st.hood);
      pen.line([H(-6.6, 0, 6.4), H(-1.2, 0, 7.4), H(4.8, 0, 5)], 0.8, shade(st.hood, 1.7), 0.7);
    } else if (style === 'hat') {
      pen.volume(skull, shade(st.hood, 0.9));
    } else {
      pen.volume(skull, style === 'crown' ? shade(metal, 1.15) : metal);
    }

    if (pen.pass && seen) {
      const open = [H(4.6, -3.5, 2.6), H(5.6, 0, 3.8), H(4.6, 3.5, 2.6), H(5, 3.2, -2), H(5, 0, -4.4), H(5, -3.2, -2)];
      const eyes = () => {
        for (const side of [-1, 1]) {
          const e = H(6, side * 2.4, 0.5);
          if (sin <= 0.25 && e.d <= head.d) continue;
          pen.line([H(6, side * 3.2, 1), H(6.2, side * 1, -0.1)], 2.8, st.eye, 0.22);
          pen.line([H(6, side * 3, 0.9), H(6.2, side * 1.1, 0.1)], 1.1, mix(st.eye, 0xffffff, 0.3));
        }
      };
      if (style === 'helm') {
        // faceplate: brow ridge, visor slit, breathing vents
        pen.solid(hull(open), shade(metal, 0.82));
        pen.flat(hull([H(5.4, -3.4, 1.8), H(5.8, 0, 2), H(5.4, 3.4, 1.8), H(5.6, 0, -0.9)]), EDGE);
        eyes();
        pen.line([H(5.2, -3.8, 2.4), H(6.2, 0, 2.8), H(5.2, 3.8, 2.4)], 1.1, st.trim);
        pen.line([H(6.2, 0, 2.6), H(6.2, 0, -4)], 0.9, st.trim);
        for (const r of [-1.8, 1.8]) pen.line([H(5.8, r, -2), H(5.6, r * 0.8, -3.6)], 0.6, EDGE);
      } else {
        pen.solid(hull(open), st.face);
        // cloth mask over nose and mouth
        const cloth = mix(st.cloak ?? st.body, st.trim, 0.12);
        pen.solid(hull([H(5.2, -3.3, -0.7), H(6.3, 0, -0.2), H(5.2, 3.3, -0.7), H(5.2, 2.6, -3), H(5.4, 0, -4.6), H(5.2, -2.6, -3)]), cloth);
        pen.line([H(5.4, -2.8, -1.4), H(6.4, 0, -1.2), H(5.4, 2.8, -1.4)], 0.6, shade(cloth, 1.7), 0.8);
        eyes();
        pen.line([H(3.6, -4.8, -2.6), H(4.8, -4, 3), H(5.8, 0, 4.8), H(4.8, 4, 3), H(3.6, 4.8, -2.6)], 0.9, st.trim, 0.9);
      }
    } else if (pen.pass) {
      pen.line([H(-2, 0, 7), H(-5.8, 0, 2), H(-4.8, 0, -3)], 0.8, shade(st.hood, 1.6), 0.6);
    }

    if (style === 'helm') {
      pen.solid([H(3.4, 0, 6.2), H(1, 0, 10.6), H(-3, 0, 11.6), H(-8.4, 0, 7), H(-10, 0, 1.6), H(-6, 0, 5), H(-3, 0, 6.6)], st.plume ?? shade(st.trim, 0.75));
      pen.line([H(1, 0, 9.4), H(-4, 0, 10), H(-8.6, 0, 4)], 0.8, shade(st.trim, 1.35), 0.8);
    } else if (style === 'horns') {
      for (const side of [-1, 1]) {
        pen.solid([H(1, side * 3.6, 4.4), H(-0.6, side * 8.4, 6.2), H(1, side * 10.6, 10), H(4.2, side * 9.2, 14.4), H(1.4, side * 8, 10.2), H(-0.2, side * 6.4, 8), H(0, side * 3, 6.6)], st.trim);
        pen.line([H(-0.4, side * 7, 6.6), H(1, side * 9.4, 9.8), H(3.4, side * 9, 12.8)], 0.6, shade(st.trim, 1.5), 0.9);
      }
    } else if (style === 'crown') {
      const band = [H(4.8, -4, 4.2), H(5.6, 0, 4.8), H(4.8, 4, 4.2)];
      for (let i = -2; i <= 2; i++) {
        const r = i * 2.5;
        const tall = i % 2 ? 10.4 : 13.6 - Math.abs(i) * 0.6;
        pen.solid([H(4.4, r - 1.3, 4.6), H(4.6, r * 1.15, tall), H(4.4, r + 1.3, 4.6)], 0xd8b45a);
      }
      pen.line(band, 1.8, 0xa8843a);
      pen.glow(H(6, 0, 5.2), 0.95, st.eye);
    } else if (style === 'hat') {
      const brim = [];
      for (let i = 0; i < 12; i++) brim.push(H(Math.cos((i / 12) * TAU) * 9.4, Math.sin((i / 12) * TAU) * 9.4, 4 - Math.cos((i / 12) * TAU) * 0.8));
      pen.volume(brim, shade(st.hood, 0.9), st.trim);
      pen.volume([H(3.6, 0, 5), H(0, -4.4, 5), H(0, 4.4, 5), H(-3.6, 0, 5), H(-1.4, -1.6, 13), H(-1.4, 1.6, 13)], st.hood);
      pen.solid([H(-0.4, -2, 12), H(-6.6, 0, 18), H(-3, 1.6, 12)], st.hood);
      pen.line([H(1, -4.4, 5.6), H(3.8, 0, 6), H(1, 4.4, 5.6)], 1.5, st.trim);
      pen.glow(H(4.2, 0, 6), 0.8, st.eye);
    }
  });
}
