// Procedural skeletal rig. Joints live in local 3D space [forward, right, up],
// are rotated by facing and projected to the 3/4 view. Legs and arms use
// two-bone IK; weapons are drawn from the hand bone, so they cannot detach.
import { Graphics, Container, Sprite } from 'pixi.js';
import { paintPuppet } from './puppet.js';
import { paintFlipbook } from './flipbook.js';
import { shade } from './art.js';
import { SQUASH } from './ik.js';
import { paintHumanoid } from './body.js';
import { paintBeast } from './gear.js';
import { TAU, clamp, lerp, smooth, angDiff, angApproach, damp } from './core.js';

export { SQUASH, shade };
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

// A painted body seen dead side-on is a flat profile, so it is drawn turned a
// little toward the camera. Purely visual: aim and hits use the true facing.
const shownYaw = (yaw, style) => (style.paint && !style.frames ? yaw + 0.55 * Math.cos(yaw) : yaw);

export class Rig {
  constructor(style, weapon) {
    this.g = new Container();
    this.g.sortableChildren = true;
    this.gfx = this.g.addChild(new Graphics());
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
    this.land = 0;
    this.reel = { f: 0, r: 0 };
    this.rolling = false;
    this.trail = { x: 0, y: 0 };
    this.sockets = { r: { x: 0, y: 0 }, l: { x: 0, y: 0 }, tipR: { x: 0, y: 0 }, tipL: { x: 0, y: 0 } };
    this.blade = { r: 0, l: 0 };
    this.arms = clonePose(this.stance);
    this.from = null;
    this.moveRef = null;
  }

  destroy() {
    this.g.destroy({ children: true, context: true });
  }

  // a frozen copy of the current pose, for afterimages
  snapshot() {
    const copy = new Container();
    copy.sortableChildren = true;
    for (const child of this.g.children) {
      if (!child.visible) continue;
      let c;
      if (child instanceof Sprite) {
        c = new Sprite(child.texture);
        c.anchor.copyFrom(child.anchor);
        c.position.copyFrom(child.position);
        c.scale.copyFrom(child.scale);
        c.rotation = child.rotation;
      } else c = new Graphics(child.context.clone());
      c.zIndex = child.zIndex;
      copy.addChild(c);
    }
    return copy;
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

  // the body gives way in the direction the blow travels
  flinch(a, k = 1) {
    const rel = a - this.facing;
    this.reel.f = Math.cos(rel) * k;
    this.reel.r = Math.sin(rel) * k;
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
      // the modelled hero has measured gaits: world pixels covered per cycle
      const gait = this.style.gait;
      const want = gait ? (this.crouch > 0.5 ? gait.creep : this.run > 0.5 ? gait.run : gait.walk)
        : lerp(lerp(40, 62, this.run), 30, this.crouch) * (this.style.stride ?? 1) * scale;
      this.stride += (want - this.stride) * damp(10, dt);
      this.phase = (this.phase + (speed * dt) / this.stride) % 1;
    } else {
      const rest = this.phase < 0.5 ? 0.25 : 0.75;
      this.phase += (rest - this.phase) * damp(6, dt);
    }
    this.accel += (clamp((speed - this.speedPrev) / Math.max(dt, 0.001) / 900, -1, 1) - this.accel) * damp(9, dt);
    this.speedPrev = speed;
    // knees take the weight coming out of a roll
    if (this.rolling && !(s.roll >= 0)) this.land = 1;
    this.rolling = s.roll >= 0;
    this.land = Math.max(0, this.land - dt * 5);
    const settle = Math.exp(-9 * dt);
    this.reel.f *= settle;
    this.reel.r *= settle;
    this.trail.x += (-s.vx * 0.11 - this.trail.x) * damp(7, dt);
    this.trail.y += (-s.vy * 0.11 - this.trail.y) * damp(7, dt);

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
    // whole painted frames where they exist for the weapon in hand
    const sheet = this.style.sheet ?? (this.weapon?.blade === 'dagger' ? this.style.frames : null);
    if (sheet) return paintFlipbook(this, sheet);
    if (this.style.paint) return this.drawHumanoid();
    this.gfx.clear();
    if (this.style.beast) paintBeast(this);
    else this.drawHumanoid();
  }

  drawHumanoid() {
    const st = this.style;
    const s = this.state;
    const a = this.arms;
    const S = st.scale ?? 1;
    const bulk = st.bulk ?? 1;
    const yaw = shownYaw(this.facing + a.spin * D2R, this.style);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const tw = a.tw * D2R;
    const ct = Math.cos(tw);
    const stw = Math.sin(tw);

    const roll = s.roll ?? -1;
    const dead = s.dead ?? -1;
    const bob = Math.abs(Math.cos(this.phase * TAU)) * this.move * lerp(1, 2.6, this.run) + Math.sin(this.time * 2.2) * 0.5 * (1 - this.move);
    const drop = a.drop + this.crouch * 8.5 + this.run * 1.5 * this.move + Math.sin(this.land * Math.PI) * 6 + (dead >= 0 && s.knees ? smooth(clamp(dead / 0.4, 0, 1)) * 11 : 0);
    const hipZ = 23 - drop + bob - 1 + (st.lift ?? 0);
    const lean = a.lean + this.crouch * 0.32 + this.run * 0.32 * this.move + this.accel * 0.16 + this.reel.f * 0.55;

    // whole-body transforms for rolling and falling
    // falling: speeds up like a real topple, with a small bounce at the end.
    // fall 1 goes over backwards, -1 pitches onto the face
    const down = dead < 0 ? 0 : clamp(s.knees ? (dead - 0.4) / 0.6 : dead, 0, 1);
    const bounce = Math.sin(clamp((down - 0.78) / 0.22, 0, 1) * Math.PI) * 0.09;
    const tumble = roll >= 0 ? smooth(roll) * TAU : dead >= 0 ? -(s.fall ?? 1) * (down * down - bounce) * 1.45 : 0;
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
      return [f + lean * h, r + this.reel.r * h * 0.35, hipZ + (p[2] - 23) - lean * lean * h * 0.35];
    };

    // feet: stance half moves opposite travel exactly, swing half lifts
    const rel = angDiff(yaw, this.moveDir);
    const df = Math.cos(rel);
    const dr = Math.sin(rel);
    const foot = (side, ph) => {
      const half = this.stride / (this.style.scale ?? 1) / 4;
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

    (st.paint ? paintPuppet : paintHumanoid)(this, { s, a, P, upper, foot, cos, sin, yaw, tw, hipZ, lean, S, roll, bulk });
  }

  // Projected blade segment for an arbitrary pose (used for smooth trails).
  // Mirrors the hand/weapon transform in drawHumanoid.
  bladePoints(pose, key) {
    const S = this.style.scale ?? 1;
    const yaw = shownYaw(this.facing + pose.spin * D2R, this.style);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const tw = pose.tw * D2R;
    const hipZ = 22 - pose.drop - this.crouch * 8.5 + (this.style.lift ?? 0);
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
}
