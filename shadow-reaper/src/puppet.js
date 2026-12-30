// Painted characters: body parts cut from the turnaround paintings, hung on the
// joints solved by rig.js. Which painting is used follows the facing direction.
import { Sprite, Graphics, Texture, Rectangle } from 'pixi.js';
import { ART } from './assets.js';
import { ik } from './ik.js';
import { paintWeapon } from './gear.js';
import { Pen } from './art.js';
import { paintCloak } from './body.js';
import { mix } from './art.js';
import heroFrames from './art/hero.json';
import kingFrames from './art/king.json';
import weaponFrames from './art/weapons.json';

const D2R = Math.PI / 180;
const FRAMES = { hero: heroFrames, king: kingFrames, weapons: weaponFrames };
// how long a painted weapon looks, as a multiple of its reach from the grip
const SHOW = { bow: 1, scythe: 1.1, hammer: 1.1, spear: 1.2, chain: 1.15 };
// world units per atlas pixel
const SIZE = { hero: 0.222, king: 0.173 };
const ownWeapon = { hero: 'dagger', king: 'scythe' };
const cache = {};

function atlas(name) {
  if (cache[name]) return cache[name];
  const source = Texture.from(ART[name]).source;
  const parts = {};
  for (const [key, [x, y, w, h, ax, ay, len, side]] of Object.entries(FRAMES[name])) {
    parts[key] = { texture: new Texture({ source, frame: new Rectangle(x, y, w, h) }), ax: ax / w, ay: ay / h, len, side };
  }
  for (const [key, part] of Object.entries(parts)) part.rim = parts[`${key}.rim`];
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

  // ---------- painted weapons ----------
  const painted = atlas('weapons');
  // grip at the hand, striking end toward the tip. `reach` is the true grip-to-tip
  // distance, so the art shortens only as much as the view foreshortens it.
  const wield = (d, part, A, B, size, mirror, reach) => {
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const dist = Math.hypot(dx, dy);
    items.push({
      d, part, x: A.x, y: A.y,
      rot: dist > 0.5 ? Math.atan2(dy, dx) - Math.PI / 2 : 0,
      sx: size * mirror,
      sy: Math.min(1.1, Math.max(0.65, dist / reach)) * size,
      tint: dye,
    });
  };
  const chain = (from, to) => {
    const pen = new Pen(rig.gfx, S, 0, 0);
    pen.pass = 1;
    pen.line([from, to], 2.6, 0x15121c);
    const links = Math.max(2, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / (4 * S)));
    for (let i = 0; i < links; i++) {
      const t = (i + 0.5) / links;
      pen.glow({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, 0.9, 0x8a84a0);
    }
  };
  // held upright, string toward the archer, with an arrow while being drawn
  const holdBow = (d, w, at, pull) => {
    const part = painted.bow;
    const size = (w.len * SHOW.bow * S) / part.len;
    const facing = cos > 0 ? -1 : 1;
    items.push({ d, part, x: at.x, y: at.y, rot: 0, sx: size * facing * Math.max(0.4, Math.abs(cos)), sy: size, tint: dye });
    if (s.move) {
      add(d + 0.05, () => {
        const pen = new Pen(rig.gfx, S, 0, 0);
        pen.pass = 1;
        const tip = { x: at.x + (at.x - pull.x) * 0.35, y: at.y + (at.y - pull.y) * 0.35 };
        pen.line([pull, tip], 1.3, 0xdfe8f0);
        pen.glow(tip, 1.4, w.color);
      });
    }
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
  // side-on, the chest painting turned slightly reads rounder than the profile
  bone(chest.d, `${view === 'side' ? 'front' : view}.torso`, waist, neck, { wide: bulk * (view === 'side' ? 0.84 : 1), min: 0.75 });
  const sway = Math.sin(rig.time * 2.2) * 0.25 * (1 - rig.move);
  bone(chest.d + 1.5, `${view}.head`, U(0.6, 0, 41), U(1 + lean * 2 + sway, 0, 51.5), { min: 0.85, wide: st.head ?? 1 });

  // a long cape would hide the King's painted back, which has its own mantle
  if (st.cloak != null && !(view === 'back' && st.paint === 'king')) paintCloak(rig, c, add);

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
    const curved = cos < 0 ? -1 : 1;
    if (w.blade === ownWeapon[st.paint]) bone(front, 'weapon', Ha, tip, w.blade === 'scythe' ? { min: 0.75, wide: curved } : { min: 0.5, wide: limb.side });
    else if (w.blade === 'bow') holdBow(front, w, Ha, P(handR));
    else if (painted[w.blade]) {
      // thrown out on its chain, the blade flies ahead of the hand
      const flung = w.blade === 'chain' && len > w.len * 1.15;
      const grip = flung ? at(len - w.len) : Ha;
      if (flung) add(front - 0.05, () => chain(Ha, grip));
      wield(front, painted[w.blade], grip, tip, (w.len * (SHOW[w.blade] ?? 1.15) * S) / painted[w.blade].len, w.hands === 'dual' ? limb.side : curved, w.len * S);
    } else add(front, () => paintWeapon(rig, w, at, len, S, s));
  }

  compose(rig, items.sort((p, q) => p.d - q.d));
}

// Lay the sorted parts out as sprites, reusing them from frame to frame. A
// white copy of every part, tinted, makes one continuous rim underneath.
function compose(rig, items) {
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
  let z = 0;
  // light from the upper left catches one edge of the whole silhouette
  const edge = rig.style.edge;
  if (edge != null) {
    for (const item of items) if (item.part) place({ ...item, x: item.x - 0.6, y: item.y - 0.55 }, item.part.rim, edge, z++);
  }
  for (const item of items) if (item.part) place(item, item.part.rim, rim, z++);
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
