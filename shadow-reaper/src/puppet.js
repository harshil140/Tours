// Painted characters: body parts cut from the turnaround paintings, hung on the
// joints solved by rig.js. Which painting is used follows the facing direction.
import { Sprite, Graphics, Texture, Rectangle } from 'pixi.js';
import { ART } from './assets.js';
import { ik } from './ik.js';
import { paintWeapon } from './gear.js';
import { paintCloak } from './body.js';
import { mix } from './art.js';
import heroFrames from './art/hero.json';
import guardFrames from './art/guard.json';

const D2R = Math.PI / 180;
const FRAMES = { hero: heroFrames, guard: guardFrames };
// world units per atlas pixel
const SIZE = { hero: 0.222, guard: 0.224 };
const ownWeapon = { hero: 'dagger', guard: 'sword' };
const cache = {};

function atlas(name) {
  if (cache[name]) return cache[name];
  const source = Texture.from(ART[name]).source;
  const parts = {};
  for (const [key, [x, y, w, h, ax, ay, len, side]] of Object.entries(FRAMES[name])) {
    parts[key] = { texture: new Texture({ source, frame: new Rectangle(x, y, w, h) }), ax: ax / w, ay: ay / h, len, side };
  }
  return (cache[name] = parts);
}

export function paintPuppet(rig, c) {
  const st = rig.style;
  const { s, a, P, upper, foot, cos, sin, yaw, tw, hipZ, lean, S, roll, bulk } = c;
  const parts = atlas(st.paint);
  const k = SIZE[st.paint] * S;
  const view = Math.abs(cos) > 0.72 ? 'side' : sin > 0 ? 'front' : 'back';
  const flipped = view === 'side' && cos < 0;
  const U = (f, r, u) => P(upper([f, r, u]));
  const chest = U(0, 0, 36);
  const items = [];
  const dye = st.tint ?? 0xffffff;
  // the far side of the body sits a shade back
  const behind = mix(dye, 0x1c1830, 0.34);
  const add = (d, fn) => items.push({ d, fn });

  // a part stretched between two joints; `screen` is which side of the body it is on
  const bone = (d, name, A, B, o = {}) => {
    const part = parts[name];
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const dist = Math.hypot(dx, dy);
    const mirror = view === 'side' ? flipped : part.side !== 0 && o.screen !== undefined && o.screen !== part.side;
    items.push({
      d, part, x: A.x, y: A.y,
      rot: dist > 0.5 ? Math.atan2(dy, dx) - Math.PI / 2 : 0,
      sx: (o.wide ?? 1) * k * (mirror ? -1 : 1),
      sy: o.rigid ? k : Math.min(1.45, Math.max(o.min ?? 0.62, dist / (part.len * k))) * k,
      tint: o.tint ?? dye,
    });
  };

  // ---------- legs ----------
  for (const side of [-1, 1]) {
    const hip = [-lean, side * 3.4 * bulk, hipZ];
    const ft = foot(side, side > 0 ? rig.phase : (rig.phase + 0.5) % 1);
    const ankle = [ft[0], ft[1], ft[2] + 2.4];
    const knee = ik(hip, ankle, 12, 14, [1, side * 0.15, 0]);
    const H = P(hip);
    const K = P(knee);
    const F = P(ankle);
    const depth = (H.d + F.d) / 2 - 1;
    const far = view === 'side' && H.d < chest.d;
    const screen = Math.sign(H.x - P([-lean, 0, hipZ]).x) || side;
    const o = { screen, tint: far ? behind : dye, wide: bulk };
    bone(depth, `${view}.thigh`, H, K, o);
    // the boot reaches a little past the ankle to the ground
    bone(depth + 0.05, `${view}.shin`, K, F, o);
  }

  // ---------- body ----------
  const waist = U(0, 0, 28);
  const neck = U(0, 0, 42);
  bone(chest.d - 0.4, `${view === 'back' ? 'back' : 'front'}.pelvis`, waist, P([-lean, 0, hipZ - 7]), { wide: bulk * (view === 'side' ? 0.74 : 1), min: 0.8 });
  bone(chest.d, `${view}.torso`, waist, neck, { wide: bulk, min: 0.75 });
  const sway = Math.sin(rig.time * 2.2) * 0.25 * (1 - rig.move);
  bone(chest.d + 1.5, `${view}.head`, U(0.6, 0, 41), U(1 + lean * 2 + sway, 0, 51.5), { min: 0.85, wide: st.head ?? 1 });

  if (st.cloak != null) paintCloak(rig, c, add);

  // ---------- arms, hands, weapons ----------
  const two = rig.weapon?.hands === 'two';
  const handR = upper(a.r);
  let handL = upper(a.l);
  const dirOf = (yawDeg, pitchDeg) => {
    const y = yawDeg * D2R + tw;
    const p = pitchDeg * D2R;
    return [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)];
  };
  const dirR = dirOf(a.ry, a.rp);
  if (two) {
    const grip = rig.weapon.grip * 0.62;
    handL = [handR[0] - dirR[0] * grip, handR[1] - dirR[1] * grip, handR[2] - dirR[2] * grip];
  }
  rig.blade.r = yaw + tw + a.ry * D2R;
  rig.blade.l = yaw + tw + a.ly * D2R;

  const limbs = [
    { sh: upper([0, 7.6 * bulk, 39.4]), hand: handR, side: 1, key: 'r', dir: dirR },
    { sh: upper([0, -7.6 * bulk, 39.4]), hand: handL, side: -1, key: 'l', dir: dirOf(a.ly, a.lp) },
  ];
  for (const limb of limbs) {
    const elbow = ik(limb.sh, limb.hand, 11.5, 11.5, [-0.6, limb.side * 0.9, -0.5]);
    const Sh = P(limb.sh);
    const El = P(elbow);
    const Ha = P(limb.hand);
    rig.sockets[limb.key].x = Ha.x;
    rig.sockets[limb.key].y = Ha.y;
    const depth = (Sh.d + Ha.d) / 2 + 0.3;
    const far = view === 'side' && Sh.d < chest.d;
    const screen = Math.sign(Sh.x - chest.x) || limb.side;
    const o = { screen, tint: far ? behind : dye, wide: bulk };
    bone(depth + 0.02, `${view}.uarm`, Sh, El, o);
    // forearm art carries the hand, so it runs a little past the wrist
    bone(depth + 0.04, `${view}.farm`, El, { x: Ha.x + (Ha.x - El.x) * 0.16, y: Ha.y + (Ha.y - El.y) * 0.16 }, o);

    const w = rig.weapon;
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
    const front = Math.max(Ha.d, tip.d) + 0.1;
    if (w.blade === ownWeapon[st.paint]) bone(front, 'weapon', Ha, tip, { min: 0.5, wide: limb.side });
    else add(front, () => paintWeapon(rig, w, at, len, S, s));
  }

  if (st.shield && parts.shield) {
    const centre = P([handL[0] + 3.4, handL[1] + 1.5, handL[2]]);
    const part = parts.shield;
    items.push({
      d: centre.d + 2, part, x: centre.x, y: centre.y, rot: 0,
      sx: k * (view === 'side' ? 0.55 : 1), sy: k, tint: view === 'back' ? behind : dye,
    });
  }

  compose(rig, items.sort((p, q) => p.d - q.d), parts);
}

// Lay the sorted parts out as sprites, reusing them from frame to frame. A
// white copy of every part, tinted, makes one continuous rim underneath.
function compose(rig, items, parts) {
  const sprites = (rig.sprites ??= []);
  const layers = (rig.layers ??= []);
  let used = 0;
  let drawn = 0;
  const sprite = () => {
    let sp = sprites[used];
    if (!sp) sp = sprites[used] = rig.g.addChild(new Sprite());
    used++;
    sp.visible = true;
    return sp;
  };
  const place = (item, part, tint, z) => {
    const sp = sprite();
    sp.texture = part.texture;
    sp.anchor.set(part.ax, part.ay);
    sp.position.set(item.x, item.y);
    sp.rotation = item.rot;
    sp.scale.set(item.sx, item.sy);
    sp.tint = tint;
    sp.zIndex = z;
  };
  const rim = rig.style.outline ?? 0x07060c;
  const names = new Map(Object.entries(parts).map(([n, p]) => [p, n]));
  let z = 0;
  for (const item of items) if (item.part) place(item, parts[`${names.get(item.part)}.rim`], rim, z++);
  for (const item of items) {
    if (item.part) {
      place(item, item.part, item.tint, z++);
      continue;
    }
    let layer = layers[drawn];
    if (!layer) layer = layers[drawn] = rig.g.addChild(new Graphics());
    drawn++;
    layer.clear();
    layer.visible = true;
    layer.zIndex = z++;
    rig.gfx = layer;
    item.fn();
  }
  for (let i = used; i < sprites.length; i++) sprites[i].visible = false;
  for (let i = drawn; i < layers.length; i++) layers[i].visible = false;
}
