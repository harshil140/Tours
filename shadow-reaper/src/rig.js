// Procedural skeletal rig. Joints live in local 3D space [forward, right, up],
// are rotated by facing and projected to the 3/4 view. Legs and arms use
// two-bone IK; weapons are drawn from the hand bone, so they cannot detach.
import { Graphics } from 'pixi.js';
import { TAU, clamp, lerp, smooth, angDiff, angApproach, damp } from './core.js';

export const SQUASH = 0.74;
const D2R = Math.PI / 180;
const OUT = 0x07060c;
const ARM_KEYS = ['ry', 'rp', 'ly', 'lp', 'tw', 'spin', 'lean', 'drop', 'ext'];

export function clonePose(p) {
  const o = { r: p.r.slice(), l: p.l.slice() };
  for (const k of ARM_KEYS) o[k] = p[k];
  return o;
}

// Sample a move at time t (0..1). Keys inherit unspecified fields from the
// stance; t=0 is the pose we were in, t=1 returns to the stance.
export function sampleMove(move, t, from, stance) {
  const keys = move.keys;
  let prevT = 0;
  let prev = from;
  let i = 0;
  let prevKey = null;
  for (; i < keys.length && keys[i].t <= t; i++) {
    prevKey = keys[i];
    prevT = prevKey.t;
  }
  const full = (key) => {
    const o = { r: key.r ?? stance.r, l: key.l ?? stance.l };
    for (const k of ARM_KEYS) o[k] = key[k] ?? stance[k];
    return o;
  };
  if (prevKey) prev = full(prevKey);
  let next;
  let nextT;
  if (i < keys.length) {
    next = full(keys[i]);
    nextT = keys[i].t;
  } else {
    // return to stance, unwinding spins to the nearest full turn
    next = clonePose(stance);
    next.spin = Math.round(prev.spin / 360) * 360;
    nextT = 1;
  }
  const k = smooth(clamp((t - prevT) / Math.max(0.001, nextT - prevT), 0, 1));
  const o = { r: [0, 0, 0], l: [0, 0, 0] };
  for (let n = 0; n < 3; n++) {
    o.r[n] = lerp(prev.r[n], next.r[n], k);
    o.l[n] = lerp(prev.l[n], next.l[n], k);
  }
  for (const key of ARM_KEYS) o[key] = lerp(prev[key], next[key], k);
  return o;
}

// two-bone IK in 3D: returns the middle joint, bending toward `pole`
function ik(a, b, l1, l2, pole) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  let len = Math.hypot(d[0], d[1], d[2]) || 0.001;
  const u = [d[0] / len, d[1] / len, d[2] / len];
  len = Math.min(len, l1 + l2 - 0.01);
  const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const dot = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2];
  const p = [pole[0] - u[0] * dot, pole[1] - u[1] * dot, pole[2] - u[2] * dot];
  const pl = Math.hypot(p[0], p[1], p[2]) || 1;
  return [
    a[0] + u[0] * x + (p[0] / pl) * h,
    a[1] + u[1] * x + (p[1] / pl) * h,
    a[2] + u[2] * x + (p[2] / pl) * h,
  ];
}

export function shade(c, k) {
  const r = clamp(((c >> 16) & 255) * k, 0, 255) | 0;
  const g = clamp(((c >> 8) & 255) * k, 0, 255) | 0;
  const b = clamp((c & 255) * k, 0, 255) | 0;
  return (r << 16) | (g << 8) | b;
}

export class Rig {
  constructor(style, weapon) {
    this.g = new Graphics();
    this.style = style;
    this.setWeapon(weapon);
    this.facing = Math.PI / 2;
    this.phase = 0;
    this.stride = 40;
    this.moveDir = 0;
    this.move = 0; // 0 idle .. 1 moving
    this.run = 0;
    this.crouch = 0;
    this.alert = 0;
    this.time = Math.random() * 10;
    this.speedPrev = 0;
    this.accel = 0;
    this.trail = { x: 0, y: 0 };
    this.sockets = { r: { x: 0, y: 0 }, l: { x: 0, y: 0 }, tipR: { x: 0, y: 0 }, tipL: { x: 0, y: 0 } };
    this.blade = { r: 0, l: 0 };
    this.arms = clonePose(this.stance);
    this.from = null;
    this.moveRef = null;
  }

  setWeapon(weapon) {
    this.weapon = weapon;
    this.stance = weapon?.stance ?? { r: [3, 9, 24], ry: 0, rp: -50, l: [3, -9, 24], ly: 0, lp: -50, tw: 0, spin: 0, lean: 0.04, drop: 0, ext: 1 };
    this.arms = clonePose(this.stance);
  }

  startMove(move) {
    this.from = clonePose(this.arms);
    this.from.spin = this.from.spin % 360;
    this.moveRef = move;
  }

  // s: {facing, vx, vy, crouch, alert, move, t, roll, hurt, dead, turnRate}
  update(dt, s) {
    this.time += dt;
    const speed = Math.hypot(s.vx, s.vy);
    this.facing = angApproach(this.facing, s.facing, (s.turnRate ?? 14) * dt);
    const moving = speed > 8;
    this.move += ((moving ? 1 : 0) - this.move) * damp(14, dt);
    this.run += ((speed > 125 ? 1 : 0) - this.run) * damp(8, dt);
    this.crouch += ((s.crouch ? 1 : 0) - this.crouch) * damp(14, dt);
    this.alert += ((s.alert ? 1 : 0) - this.alert) * damp(6, dt);
    const scale = this.style.scale ?? 1;
    if (moving) {
      this.moveDir = Math.atan2(s.vy, s.vx);
      // gait length follows speed; phase advances by distance, so planted
      // feet stay planted
      const want = lerp(lerp(40, 62, this.run), 30, this.crouch);
      this.stride += (want - this.stride) * damp(10, dt);
      this.phase = (this.phase + (speed * dt) / (this.stride * scale)) % 1;
    } else {
      const rest = this.phase < 0.5 ? 0.25 : 0.75;
      this.phase += (rest - this.phase) * damp(6, dt);
    }
    this.accel += (clamp((speed - this.speedPrev) / Math.max(dt, 0.001) / 900, -1, 1) - this.accel) * damp(9, dt);
    this.speedPrev = speed;
    this.trail.x += (-s.vx * 0.075 - this.trail.x) * damp(7, dt);
    this.trail.y += (-s.vy * 0.075 - this.trail.y) * damp(7, dt);

    const stance = this.stance;
    let target;
    if (s.move && s.move === this.moveRef) {
      this.arms = sampleMove(s.move, s.t, this.from, stance);
    } else {
      target = clonePose(stance);
      const sw = Math.sin(this.phase * TAU) * this.move * (1 - this.crouch * 0.5);
      const amp = lerp(3.5, 7, this.run);
      if (this.weapon?.hands !== 'two') {
        target.r[0] -= sw * amp;
        target.l[0] += sw * amp;
      }
      // running drags blades back, alert raises them
      target.r[0] -= this.run * 7 * this.move;
      target.l[0] -= this.run * 7 * this.move;
      if (this.weapon && this.weapon.hands !== 'two' && this.weapon.hands !== 'bow') {
        target.ry += this.run * 120 * this.move;
        target.ly -= this.run * 120 * this.move;
      }
      target.r[2] += this.alert * 4 + Math.sin(this.time * 2.1) * 0.6;
      target.l[2] += this.alert * 4 + Math.sin(this.time * 2.1 + 0.6) * 0.6;
      target.rp += this.alert * 18;
      target.tw += Math.sin(this.phase * TAU) * 7 * this.move;
      if (s.hurt > 0) {
        target.lean -= 0.5 * s.hurt;
        target.r[1] += 6 * s.hurt;
        target.l[1] -= 6 * s.hurt;
        target.r[2] += 8 * s.hurt;
        target.l[2] += 8 * s.hurt;
        target.tw += 30 * s.hurt;
      }
      const k = damp(20, dt);
      const a = this.arms;
      a.spin = ((a.spin + 540) % 360) - 180;
      for (let n = 0; n < 3; n++) {
        a.r[n] += (target.r[n] - a.r[n]) * k;
        a.l[n] += (target.l[n] - a.l[n]) * k;
      }
      for (const key of ARM_KEYS) a[key] += (target[key] - a[key]) * k;
      this.moveRef = null;
    }
    this.state = s;
    this.draw();
  }

  draw() {
    const g = this.g;
    g.clear();
    if (this.style.beast) this.drawBeast();
    else this.drawHumanoid();
  }

  drawHumanoid() {
    const g = this.g;
    const st = this.style;
    const OUT = st.outline ?? 0x07060c;
    const s = this.state;
    const a = this.arms;
    const S = st.scale ?? 1;
    const bulk = st.bulk ?? 1;
    const yaw = this.facing + a.spin * D2R;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const tw = a.tw * D2R;
    const ct = Math.cos(tw);
    const stw = Math.sin(tw);

    const roll = s.roll ?? -1;
    const dead = s.dead ?? -1;
    const bob = Math.abs(Math.cos(this.phase * TAU)) * this.move * lerp(1, 2.6, this.run) + Math.sin(this.time * 2.2) * 0.5 * (1 - this.move);
    const drop = a.drop + this.crouch * 8.5 + this.run * 1.5 * this.move;
    const hipZ = 23 - drop + bob - 1;
    const lean = a.lean + this.crouch * 0.32 + this.run * 0.24 * this.move + this.accel * 0.16;

    // whole-body transforms for rolling and falling
    const tumble = roll >= 0 ? smooth(roll) * TAU : dead >= 0 ? -smooth(clamp(dead, 0, 1)) * 1.45 : 0;
    const pivot = roll >= 0 ? 16 : 0;
    const tc = Math.cos(tumble);
    const ts = Math.sin(tumble);
    const xf = (p) => {
      if (!tumble) return p;
      const f = p[0];
      let u = p[2] - pivot;
      if (roll >= 0) u *= 0.8;
      return [f * tc + u * ts, p[1], Math.max(1, -f * ts + u * tc + pivot * (roll >= 0 ? 0.75 : 1))];
    };
    const P = (p) => {
      const q = xf(p);
      const x = q[0] * cos - q[1] * sin;
      const y = q[0] * sin + q[1] * cos;
      return { x: x * S, y: (y * SQUASH - q[2]) * S, d: y + q[2] * 0.12 };
    };
    // upper body: twist about the spine then lean forward
    const upper = (p) => {
      const f = p[0] * ct - p[1] * stw;
      const r = p[0] * stw + p[1] * ct;
      const h = Math.max(0, p[2] - 23);
      return [f + lean * h, r, hipZ + (p[2] - 23) - lean * lean * h * 0.35];
    };

    // feet: stance half moves opposite travel exactly, swing half lifts
    const rel = angDiff(yaw, this.moveDir);
    const df = Math.cos(rel);
    const dr = Math.sin(rel);
    const foot = (side, ph) => {
      const half = this.stride / 4;
      let along;
      let lift = 0;
      if (ph < 0.5) along = half - ph * 4 * half;
      else {
        const k = (ph - 0.5) * 2;
        along = -half + smooth(k) * half * 2;
        lift = Math.sin(k * Math.PI) * lerp(4, 9, this.run);
      }
      const restF = side * (this.crouch * 4 + (s.move ? 6 : 1.5));
      const fr = [lerp(restF, df * along, this.move), lerp(side * (5 + this.crouch * 2), side * 4 + dr * along, this.move), lift * this.move];
      if (roll >= 0) return [side * 3 - 2, side * 4, hipZ - 13];
      if (dead >= 0) return [side * 4, side * 6, 0];
      return fr;
    };

    const parts = [];
    const add = (d, fn) => parts.push({ d, fn });
    const rim = st.outline ? 3.4 : 2.6;
    const EDGE = 0x0b0813;
    let pass = 0; // 0 silhouette, 1 colour
    const seg = (p1, p2, w, color) => {
      g.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
      if (!pass) return g.stroke({ width: (w + rim) * S, color: OUT, cap: 'round' });
      g.stroke({ width: (w + 1) * S, color: EDGE, cap: 'round' });
      g.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y).stroke({ width: w * S, color, cap: 'round' });
    };
    const shape = (pts, color) => {
      const flat = pts.flatMap((p) => [p.x, p.y]);
      if (!pass) g.poly(flat).fill(OUT).stroke({ width: rim * S, color: OUT, join: 'round' });
      else g.poly(flat).fill(color).stroke({ width: 0.8, color: EDGE, join: 'round' });
    };
    const disc = (p, r, color) => {
      if (!pass) g.circle(p.x, p.y, r + (rim * S) / 2).fill(OUT);
      else g.circle(p.x, p.y, r).fill(color).stroke({ width: 0.8, color: EDGE });
    };
    const lit = (p1, p2, w, color) => pass && g.moveTo(p1.x - 0.8, p1.y - 1).lineTo(p2.x - 0.8, p2.y - 1).stroke({ width: w * S * 0.3, color: shade(color, 1.5), cap: 'round', alpha: 0.7 });

    const hipBase = [lean * -1, 0, hipZ];
    for (const side of [-1, 1]) {
      const hip = [hipBase[0], side * 4 * bulk, hipZ];
      const ft = foot(side, side > 0 ? this.phase : (this.phase + 0.5) % 1);
      const knee = ik(hip, [ft[0], ft[1], ft[2] + 2], 12, 12, [1, side * 0.2, 0]);
      const H = P(hip);
      const K = P(knee);
      const F = P([ft[0], ft[1], ft[2] + 2]);
      const toe = P([ft[0] + 4, ft[1], ft[2] + 1]);
      add((H.d + F.d) / 2 - 1, () => {
        seg(H, K, 6 * bulk, st.legs);
        seg(K, F, 4.4 * bulk, shade(st.legs, 0.8));
        const shin = { x: lerp(K.x, F.x, 0.45), y: lerp(K.y, F.y, 0.45) };
        seg(shin, F, 5 * bulk, st.boots);
        seg(F, toe, 4 * bulk, st.boots);
        lit(H, K, 6, st.legs);
        if (pass) g.circle(K.x, K.y, 2 * S * bulk).fill(st.pauldron);
      });
    }

    const pelvis = P(hipBase);
    const chest = P(upper([0, 0, 38]));
    const shR = upper([0, 7.5 * bulk, 39]);
    const shL = upper([0, -7.5 * bulk, 39]);
    const ShR = P(shR);
    const ShL = P(shL);
    const sway = Math.sin(this.phase * TAU) * this.move * 2.2;
    const tl = this.trail.x * cos + this.trail.y * sin;
    const hemZ = Math.max(4, hipZ - (st.cloak != null ? 8 : 6));
    const ring = [
      upper([0, -8 * bulk, 40]), upper([0, 0, 43]), upper([0, 8 * bulk, 40]),
      upper([0, 4.6 * bulk, 27]), upper([0, -4.6 * bulk, 27]),
    ].map(P);
    const front = P(upper([4.5 * bulk, 0, 37]));
    const backPt = P(upper([-4.5 * bulk, 0, 37]));
    add(chest.d, () => {
      seg(pelvis, chest, 10.5 * bulk, st.body);
      shape([ring[0], ring[1], ring[2], ring[3], ring[4]], st.body);
      shape([sin > 0 ? front : backPt, ring[2], ring[3], ring[4], ring[0]], st.body);
      // hem panels
      const waistR = P([0, 5 * bulk, hipZ + 3]);
      const waistL = P([0, -5 * bulk, hipZ + 3]);
      const hemR = P([tl * 0.5 + sway, 7.5 * bulk, hemZ]);
      const hemL = P([tl * 0.5 - sway, -7.5 * bulk, hemZ]);
      const midF = P([4.5 * bulk, 0, hipZ - 1]);
      const midB = P([-4.5 * bulk + tl * 0.4, 0, hemZ + 2]);
      shape([waistL, waistR, hemR, sin > 0 ? midF : midB, hemL], shade(st.body, 0.78));
      if (!pass) return;
      lit(pelvis, ring[0], 9, st.body);
      const b1 = P([2, -5.5 * bulk, hipZ + 3]);
      const b2 = P([2, 5.5 * bulk, hipZ + 3]);
      g.moveTo(b1.x, b1.y).lineTo(b2.x, b2.y).stroke({ width: 2.4 * S, color: shade(st.trim, 0.65) });
      g.moveTo(hemL.x, hemL.y).lineTo((sin > 0 ? midF : midB).x, (sin > 0 ? midF : midB).y).lineTo(hemR.x, hemR.y).stroke({ width: 1.1, color: st.trim, alpha: 0.8 });
      if (sin > -0.35) {
        const c1 = P(upper([5 * bulk, -4.5 * bulk, 40]));
        const c2 = P(upper([6 * bulk, 0, 31]));
        const c3 = P(upper([5 * bulk, 4.5 * bulk, 40]));
        g.moveTo(c1.x, c1.y).lineTo(c2.x, c2.y).lineTo(c3.x, c3.y).stroke({ width: 1.5 * S, color: st.trim, alpha: 0.9 });
        g.circle(c2.x, c2.y, 1.8 * S).fill(st.eye);
      }
    });

    if (st.cloak != null) {
      const wind = Math.sin(this.time * 3.1) * 1.4;
      // trail vector in local space
      const tf = (this.trail.x * cos + this.trail.y * sin) - 7 - this.crouch * 3;
      const tr = -this.trail.x * sin + this.trail.y * cos;
      const top1 = P(upper([-3, -8 * bulk, 40]));
      const top2 = P(upper([-3, 8 * bulk, 40]));
      const mid1 = P([tf * 0.5 - 2, -9 * bulk + tr * 0.5 + wind * 0.5, hipZ]);
      const mid2 = P([tf * 0.5 - 2, 9 * bulk + tr * 0.5 + wind * 0.5, hipZ]);
      const end1 = P([tf - 3, -6 + tr + wind, Math.max(3, hipZ - 15) + this.run * 9]);
      const end2 = P([tf - 3, 6 + tr + wind, Math.max(3, hipZ - 15) + this.run * 9]);
      const notch = P([tf * 0.85 - 2, tr * 0.85 + wind, Math.max(6, hipZ - 9) + this.run * 7]);
      const back = P([-9, 0, hipZ + 8]);
      add(back.d, () => {
        shape([top1, top2, mid2, end2, notch, end1, mid1], st.cloak);
        if (!pass) return;
        g.moveTo(top1.x, top1.y).lineTo(mid1.x, mid1.y).lineTo(end1.x, end1.y).stroke({ width: 1, color: shade(st.cloak, 1.7), alpha: 0.7 });
      });
    }

    // head
    const headLocal = upper([1, 0, 49]);
    headLocal[0] += lean * 2;
    const head = P(headLocal);
    add(head.d + 1.5, () => {
      const R = 6.4 * S * (st.head ?? 1);
      const local = (f, r, u) => P([headLocal[0] + f, headLocal[1] + r, headLocal[2] + u]);
      const hooded = !st.head_style || st.head_style === 'hat';
      const peak = local(-3.5, 0, 10);
      const drapeL = local(-3, -7.5, -7);
      const drapeR = local(-3, 7.5, -7);
      if (hooded) {
        shape([{ x: head.x - R, y: head.y }, { x: head.x - R * 0.6, y: head.y - R * 0.8 }, peak, { x: head.x + R * 0.6, y: head.y - R * 0.8 }, { x: head.x + R, y: head.y }, drapeR, local(-4, 0, -9), drapeL], st.hood);
      }
      disc(head, R, st.hood);
      if (!pass) return;
      g.circle(head.x - 1.6, head.y - 2, R * 0.42).fill({ color: shade(st.hood, 1.45), alpha: 0.55 });
      if (sin > -0.3) {
        const face = local(3.6, 0, -1);
        g.ellipse(face.x, face.y, 4.4 * S * (0.4 + 0.6 * Math.max(0, sin)), 4.2 * S).fill(st.face);
        for (const side of [-1, 1]) {
          const e = local(5.6, side * 2.3, 0);
          const e2 = local(5.6, side * 0.9, -0.6);
          if (sin > 0.25 || e.d > head.d) g.moveTo(e.x, e.y).lineTo(e2.x, e2.y).stroke({ width: 1.5 * S, color: st.eye, cap: 'round' });
        }
        const lipL = local(3, -4.6, 2);
        const lipT = local(5, 0, 5.4);
        const lipR = local(3, 4.6, 2);
        g.moveTo(lipL.x, lipL.y).quadraticCurveTo(lipT.x, lipT.y, lipR.x, lipR.y).stroke({ width: 1.1, color: st.trim, alpha: 0.75 });
      }
      if (st.head_style === 'helm') {
        const t1 = local(-1, 0, 8);
        const t2 = local(4, 0, 6);
        g.moveTo(t1.x, t1.y).lineTo(t2.x, t2.y).stroke({ width: 2.4 * S, color: st.trim });
      } else if (st.head_style === 'horns') {
        for (const side of [-1, 1]) {
          const h1 = local(0, side * 5, 3);
          const h2 = local(-1, side * 10, 8);
          const h3 = local(3, side * 9, 13);
          g.moveTo(h1.x, h1.y).lineTo(h2.x, h2.y).lineTo(h3.x, h3.y).stroke({ width: 2.2 * S, color: st.trim, cap: 'round', join: 'round' });
        }
      } else if (st.head_style === 'crown') {
        for (let i = -2; i <= 2; i++) {
          const c1 = local(2, i * 2.6, 6);
          const c2 = local(2, i * 3, i % 2 ? 10 : 13);
          g.moveTo(c1.x, c1.y).lineTo(c2.x, c2.y).stroke({ width: 2 * S, color: 0xd8b45a, cap: 'round' });
        }
      } else if (st.head_style === 'hat') {
        const c1 = local(0, -8, 4);
        const c2 = local(0, 8, 4);
        const c3 = local(-3, 0, 17);
        g.poly([c1.x, c1.y, c3.x, c3.y, c2.x, c2.y]).fill(st.hood).stroke({ width: 1.2, color: EDGE });
        g.moveTo(c1.x, c1.y).lineTo(c2.x, c2.y).stroke({ width: 1.6 * S, color: st.trim });
      }
    });

    // arms, hands and weapons
    const two = this.weapon?.hands === 'two';
    const handRLocal = upper(a.r);
    let handLLocal = upper(a.l);
    const dirOf = (yawDeg, pitchDeg) => {
      const y = yawDeg * D2R + tw;
      const p = pitchDeg * D2R;
      return [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)];
    };
    const dr1 = dirOf(a.ry, a.rp);
    if (two) {
      const grip = this.weapon.grip * 0.62;
      handLLocal = [handRLocal[0] - dr1[0] * grip, handRLocal[1] - dr1[1] * grip, handRLocal[2] - dr1[2] * grip];
    }
    const dl1 = dirOf(a.ly, a.lp);
    this.blade.r = yaw + tw + a.ry * D2R;
    this.blade.l = yaw + tw + a.ly * D2R;

    const limbs = [
      { sh: shR, hand: handRLocal, side: 1, key: 'r', dir: dr1 },
      { sh: shL, hand: handLLocal, side: -1, key: 'l', dir: dl1 },
    ];
    for (const limb of limbs) {
      const elbow = ik(limb.sh, limb.hand, 11.5, 11.5, [-0.6, limb.side * 0.9, -0.5]);
      const Sh = P(limb.sh);
      const El = P(elbow);
      const Ha = P(limb.hand);
      this.sockets[limb.key].x = Ha.x;
      this.sockets[limb.key].y = Ha.y;
      add((Sh.d + Ha.d) / 2 + 0.3, () => {
        seg(Sh, El, 4.6 * bulk, shade(st.body, 1.12));
        seg(El, Ha, 3.4 * bulk, st.arms);
        const wrist = { x: lerp(El.x, Ha.x, 0.4), y: lerp(El.y, Ha.y, 0.4) };
        seg(wrist, Ha, 4.2 * bulk, st.boots);
        lit(Sh, El, 5, st.body);
        disc(Sh, 3.5 * bulk * S, st.pauldron);
        disc(Ha, 2.2 * S, st.hands);
        if (pass) g.moveTo(wrist.x, wrist.y).lineTo(Ha.x, Ha.y).stroke({ width: 1, color: st.trim, alpha: 0.7 });
      });
      const w = this.weapon;
      if (!w || (roll >= 0.05 && roll <= 0.95)) continue;
      const at = (dist, side = 0, up = 0) => P([
        limb.hand[0] + limb.dir[0] * dist - limb.dir[1] * side,
        limb.hand[1] + limb.dir[1] * dist + limb.dir[0] * side,
        limb.hand[2] + limb.dir[2] * dist + up,
      ]);
      const carries = limb.key === 'r' ? w.hands !== 'bow' : w.hands === 'dual' || w.hands === 'bow';
      if (!carries) continue;
      const len = w.len * (a.ext ?? 1);
      const tipDist = w.blade === 'spear' ? len * 0.85 : w.blade === 'chain' ? len : len;
      const tip = at(tipDist);
      const sock = limb.key === 'r' ? this.sockets.tipR : this.sockets.tipL;
      sock.x = tip.x;
      sock.y = tip.y;
      add(Math.max(Ha.d, tip.d) + 0.1, () => pass && this.drawWeapon(w, at, Ha, tip, len, S, s));
    }

    if (st.shield) {
      const c = [handLLocal[0] + 3, handLLocal[1] + 2, handLLocal[2] + 1];
      const pts = [[0, -7, 10], [0, 7, 10], [0, 7, -6], [0, 0, -13], [0, -7, -6]].map((o) => P([c[0] + o[0], c[1] + o[1], c[2] + o[2]]));
      const mid = P(c);
      add(mid.d + 2, () => {
        shape(pts, st.pauldron);
        if (!pass) return;
        g.poly(pts.flatMap((p) => [p.x, p.y])).stroke({ width: 2, color: st.trim, join: 'round' });
        g.circle(mid.x, mid.y, 2.5 * S).fill(st.trim);
      });
    }

    parts.sort((p, q) => p.d - q.d);
    for (pass = 0; pass < 2; pass++) for (const p of parts) p.fn();
  }

  // Projected blade segment for an arbitrary pose (used for smooth trails).
  // Mirrors the hand/weapon transform in drawHumanoid.
  bladePoints(pose, key) {
    const S = this.style.scale ?? 1;
    const yaw = this.facing + pose.spin * D2R;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const tw = pose.tw * D2R;
    const hipZ = 22 - pose.drop - this.crouch * 8.5;
    const h = pose[key];
    const hu = Math.max(0, h[2] - 23);
    const f = h[0] * Math.cos(tw) - h[1] * Math.sin(tw) + pose.lean * hu;
    const r = h[0] * Math.sin(tw) + h[1] * Math.cos(tw);
    const u = hipZ + h[2] - 23 - pose.lean * pose.lean * hu * 0.35;
    const wy = (key === 'r' ? pose.ry : pose.ly) * D2R + tw;
    const wp = (key === 'r' ? pose.rp : pose.lp) * D2R;
    const len = this.weapon.len * (pose.ext ?? 1);
    const at = (d) => {
      const pf = f + Math.cos(wp) * Math.cos(wy) * d;
      const pr = r + Math.cos(wp) * Math.sin(wy) * d;
      const x = pf * cos - pr * sin;
      const y = pf * sin + pr * cos;
      return { x: x * S, y: (y * SQUASH - u - Math.sin(wp) * d) * S };
    };
    return { a: at(len * 0.35), b: at(this.weapon.blade === 'chain' ? len + 12 : len) };
  }

  drawWeapon(w, at, hand, tip, len, S, s) {
    const g = this.g;
    const line = (p, q, width, color, alpha = 1) => g.moveTo(p.x, p.y).lineTo(q.x, q.y).stroke({ width: width * S, color, cap: 'round', alpha });
    const poly = (pts, color, alpha = 1) => g.poly(pts.flatMap((p) => [p.x, p.y])).fill({ color, alpha }).stroke({ width: 0.8, color: OUT, alpha });
    const glow = w.color;
    const steel = 0xc9d2e6;
    switch (w.blade) {
      case 'dagger':
      case 'frost':
      case 'mirror':
      case 'sword':
      case 'katana': {
        const wide = w.blade === 'katana' ? 2 : w.blade === 'mirror' ? 2.8 : 2.4;
        line(at(-4), at(2), 3, 0x2a2233);
        line(at(2, -3.5), at(2, 3.5), 2, w.blade === 'sword' ? 0x8a7a58 : shade(glow, 0.7));
        line(at(3), at(len), wide + 4, glow, 0.22);
        const curve = w.blade === 'katana' ? 2.2 : 0;
        poly([at(3, -wide / 2), at(len * 0.6, -wide / 2 + curve * 0.4), at(len, curve), at(len * 0.6, wide / 2 + curve * 0.4), at(3, wide / 2)],
          w.blade === 'frost' ? 0xd5f4ff : w.blade === 'mirror' ? 0xf1ecff : steel);
        line(at(4), at(len * 0.92, curve * 0.8), 0.8, glow);
        break;
      }
      case 'spear':
        line(at(-w.grip - 6), at(len * 0.66), 2.6, 0x4a3b30);
        line(at(len * 0.6), at(len * 0.9), 7, glow, 0.25);
        poly([at(len * 0.62, -3.6), at(len * 0.85), at(len * 0.62, 3.6), at(len * 0.66)], steel);
        line(at(len * 0.6, -3), at(len * 0.6, 3), 2, glow);
        break;
      case 'scythe':
        line(at(-w.grip - 5), at(len * 0.82), 3, 0x3b2f3f);
        poly([at(len * 0.82, -2), at(len * 0.95, 6), at(len * 0.86, 15), at(len * 0.6, 22), at(len * 0.7, 12), at(len * 0.72, 4)], 0xb9c9c4);
        line(at(len * 0.7, 12), at(len * 0.6, 22), 2.2, glow, 0.8);
        line(at(len * 0.82), at(len * 0.82, -5), 3, glow);
        break;
      case 'hammer':
        line(at(-w.grip - 3), at(len), 3.4, 0x50403a);
        poly([at(len - 5, -10), at(len + 7, -10), at(len + 7, 10), at(len - 5, 10)], 0x6b6470);
        poly([at(len - 5, -10, 5), at(len + 7, -10, 5), at(len + 7, 10, 5), at(len - 5, 10, 5)], 0x8d8594);
        line(at(len + 1, -9, 5), at(len + 1, 9, 5), 2, glow);
        g.circle(at(len + 1, 0, 5).x, at(len + 1, 0, 5).y, 5 * S).fill({ color: glow, alpha: 0.28 });
        break;
      case 'chain': {
        const n = Math.max(3, Math.round(len / 7));
        for (let i = 1; i <= n; i++) {
          const p = at((len * i) / n, Math.sin(i * 0.9 + this.time * 9) * 2 * (i / n));
          g.circle(p.x, p.y, 1.9 * S).fill(0x8c8598).stroke({ width: 0.8, color: OUT });
        }
        line(at(-3), at(3), 3.5, 0x2a2233);
        poly([at(len, -4), at(len + 13), at(len, 4), at(len + 3)], steel);
        line(at(len), at(len + 12), 5, glow, 0.3);
        break;
      }
      case 'bow': {
        // limbs are vertical from the bow hand; the string follows the draw hand
        const top = at(-3, 0, 17);
        const bot = at(-3, 0, -17);
        const mid = at(5);
        line(bot, at(2, 0, -9), 2.6, 0x3b3350);
        line(at(2, 0, -9), mid, 3, 0x4c4266);
        line(mid, at(2, 0, 9), 3, 0x4c4266);
        line(at(2, 0, 9), top, 2.6, 0x3b3350);
        const drawing = s.move && s.t < s.move.hit[0];
        const pull = drawing && s.t > 0.2 ? this.sockets.r : at(-3);
        g.moveTo(top.x, top.y).lineTo(pull.x, pull.y).lineTo(bot.x, bot.y).stroke({ width: 0.9, color: glow, alpha: 0.95 });
        if (drawing && s.t > 0.2) {
          const front = at(14);
          line(pull, front, 1.6, 0xe8fffb);
          g.circle(front.x, front.y, 2.4 * S).fill(glow);
        }
        g.circle(top.x, top.y, 1.6).fill(glow);
        g.circle(bot.x, bot.y, 1.6).fill(glow);
        break;
      }
      case 'staff':
        line(at(-10), at(len), 2.8, 0x3c2f3a);
        g.circle(tip.x, tip.y, 6 * S).fill({ color: glow, alpha: 0.28 });
        g.circle(tip.x, tip.y, 3 * S).fill(glow);
        break;
    }
  }

  drawBeast() {
    const g = this.g;
    const st = this.style;
    const s = this.state;
    const S = st.scale ?? 1;
    const cos = Math.cos(this.facing);
    const sin = Math.sin(this.facing);
    const dead = s.dead >= 0 ? clamp(s.dead, 0, 1) : 0;
    const P = (f, r, u) => {
      u = Math.max(1, u * (1 - dead * 0.65));
      const x = f * cos - r * sin;
      const y = f * sin + r * cos;
      return { x: x * S, y: (y * SQUASH - u) * S, d: y + u * 0.12 };
    };
    const lunge = s.move ? Math.sin(clamp((s.t - 0.45) / 0.4, 0, 1) * Math.PI) : 0;
    const crouch = s.move && s.t < 0.5 ? s.t * 2 : 0;
    const bz = 17 - crouch * 6 + lunge * 8 + Math.sin(this.time * 3) * 0.6;
    const parts = [];
    const seg = (a, b, w, c) => {
      g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: (w + 2.2) * S, color: OUT, cap: 'round' });
      g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: w * S, color: c, cap: 'round' });
    };
    [[11, 6, 0], [11, -6, 0.5], [-11, 6, 0.5], [-11, -6, 0]].forEach(([f, r, off]) => {
      const ph = (this.phase * 1 + off) % 1;
      const half = this.stride / 4;
      const along = ph < 0.5 ? half - ph * 4 * half : -half + (ph - 0.5) * 4 * half;
      const lift = ph < 0.5 ? 0 : Math.sin((ph - 0.5) * TAU) * 6;
      const hip = P(f, r, bz);
      const knee = P(f + along * this.move * 0.5 - 3, r * 1.15, bz * 0.5 + lift * 0.5);
      const paw = P(f + along * this.move + lunge * (f > 0 ? 8 : -3), r * 1.2, lift * this.move);
      parts.push({ d: paw.d, fn: () => { seg(hip, knee, 5.5, st.body); seg(knee, paw, 4, st.legs); } });
    });
    const rear = P(-11, 0, bz);
    const front = P(10, 0, bz + 2);
    parts.push({ d: (rear.d + front.d) / 2 + 1, fn: () => {
      seg(rear, front, 15, st.body);
      for (let i = 0; i < 4; i++) {
        const a = P(-9 + i * 6, 0, bz + 6);
        const b = P(-13 + i * 6, 0, bz + 14);
        g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 2, color: st.trim, cap: 'round' });
      }
      const t = P(-22, Math.sin(this.time * 5) * 4, bz + 6);
      seg(rear, t, 3, st.legs);
    } });
    const head = P(18 + lunge * 6, 0, bz + 5);
    parts.push({ d: head.d + 2, fn: () => {
      g.circle(head.x, head.y, 8 * S).fill(st.hood).stroke({ width: 1.5, color: OUT });
      seg(head, P(27 + lunge * 6, 0, bz + 2), 6, st.hood);
      for (const side of [-1, 1]) {
        const e = P(23 + lunge * 6, side * 3.5, bz + 8);
        if (sin > -0.4) g.circle(e.x, e.y, 1.4 * S).fill(st.eye);
        seg(P(16, side * 5, bz + 10), P(13, side * 7, bz + 18), 2.5, st.trim);
      }
    } });
    parts.sort((a, b) => a.d - b.d);
    for (const p of parts) p.fn();
  }
}
