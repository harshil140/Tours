// Frame-animated characters. Painted sheets (tools/prepare-sprites.py) face
// right and are mirrored; the painted hero and soldiers (tools/prepare-figures.py) have eight facings.
import { Sprite, Texture, Rectangle } from 'pixi.js';
import { ART } from './assets.js';
import sheets from './art/sprites.json';

const cache = {};

export function frames(name) {
  if (cache[name]) return cache[name];
  const info = sheets[name];
  const cut = (key, shrink = 1) => {
    const source = Texture.from(ART[key]).source;
    const count = info.views ? info.views.length * info.per : Math.max(...['walk', 'attack', 'fall', 'crouch', 'dodge'].map((k) => (info[k] ? info[k][0] + info[k][1] : 0)));
    return Array.from({ length: count }, (_, i) => new Texture({
      source,
      frame: new Rectangle(((i % info.cols) * info.w) / shrink, (Math.floor(i / info.cols) * info.h) / shrink, info.w / shrink, info.h / shrink),
    }));
  };
  return (cache[name] = { info, body: cut(name), rim: cut(`${name}Rim`, info.views ? 2 : 1) });
}

// Figures rendered from the 3D model: eight facings, each with its own frames,
// so nothing is mirrored and legs, arms and cape are right from every side.
function paintTurnaround(rig, info, body, rim) {
  const st = rig.style;
  const s = rig.state;
  if (!rig.sprites) rig.sprites = [rig.g.addChild(new Sprite()), rig.g.addChild(new Sprite())];
  // keep the current facing until the heading is clearly in the next one
  const step = Math.PI / 4;
  const off = (d) => Math.abs(Math.atan2(Math.sin(rig.facing - d * step), Math.cos(rig.facing - d * step)));
  if (rig.dir === undefined || off(rig.dir) > step * 0.62) rig.dir = ((Math.round(rig.facing / step) % 8) + 8) % 8;
  // headings without their own frames are the mirror image of one that has
  const mirrored = !info.views.includes(rig.dir);
  const view = info.views.indexOf(mirrored ? (12 - rig.dir) % 8 : rig.dir);

  const pick = (kind, t) => info[kind][0] + Math.max(0, Math.min(info[kind][1] - 1, Math.floor(t * info[kind][1])));
  // soldiers have no run, sneak or dodge of their own: they walk
  const loop = (kind, t) => pick(info[kind] ? kind : 'walk', ((t % 1) + 1) % 1);
  const reeling = info.hit && (s.stunned || Math.hypot(rig.reel.f, rig.reel.r) > 0.3);
  let frame;
  if (s.dead >= 0) frame = pick('fall', s.dead * 1.3);
  else if (reeling) frame = info.hit[0];
  else if (s.roll >= 0 && info.roll) frame = pick('roll', s.roll);
  else if (s.move && s.move === rig.moveRef && info.attack) {
    // the pose is held back through the wind-up, then lands with the hit window
    const [h0, h1] = s.move.hit;
    const t = Math.min(0.999, s.t);
    const f = t < h0 ? (t / h0) * 4 : t < h1 ? 4 + ((t - h0) / (h1 - h0)) * 2 : 6 + ((t - h1) / (1 - h1)) * 4;
    frame = info.attack[0] + Math.min(info.attack[1] - 1, Math.floor(f));
  } else if (s.move && s.move === rig.moveRef) {
    // hands take turns; the cut (frames 2-5) lands inside the hit window
    if (s.move !== rig.swingMove || s.t < rig.swingT) rig.swing = !rig.swing;
    rig.swingMove = s.move;
    rig.swingT = s.t;
    const kind = rig.swing ? 'slashA' : 'slashB';
    const [h0, h1] = s.move.hit;
    const t = Math.min(0.999, s.t);
    const f = t < h0 ? (t / h0) * 2 : t < h1 ? 2 + ((t - h0) / (h1 - h0)) * 3 : 5 + ((t - h1) / (1 - h1)) * 3;
    frame = info[kind][0] + Math.min(info[kind][1] - 1, Math.floor(f));
  } else if (rig.crouch > 0.5) frame = rig.move > 0.3 ? loop('creep', rig.phase) : loop('crouch', rig.time * 0.45);
  else if (rig.move > 0.4) frame = loop(rig.run > 0.5 ? 'run' : 'walk', rig.phase);
  else frame = loop('idle', rig.time * 0.5);
  if (!(s.move && s.move === rig.moveRef)) rig.swingMove = null;
  rig.dirShown = view;

  const k = (st.height ?? st.frameHeight) / info.tall;
  const tilt = s.dead < 0 ? rig.reel.f * 0.16 * (Math.cos(rig.facing) < 0 ? -1 : 1) : 0;
  const [under, over] = rig.sprites;
  for (const [sprite, set, tint] of [[under, rim, st.frameOutline ?? st.outline ?? 0x07060c], [over, body, st.frameTint ?? st.tint ?? 0xffffff]]) {
    sprite.texture = set[view * info.per + frame];
    sprite.anchor.set(info.ax / info.w, info.ay / info.h);
    const size = set === rim ? k * 2 : k;
    sprite.scale.set(mirrored ? -size : size, size);
    sprite.rotation = tilt;
    sprite.tint = tint;
  }
}

export function paintFlipbook(rig, sheet) {
  const st = rig.style;
  const s = rig.state;
  const { info, body, rim } = frames(sheet);
  if (info.views) return paintTurnaround(rig, info, body, rim);
  if (!rig.sprites) {
    rig.sprites = [rig.g.addChild(new Sprite()), rig.g.addChild(new Sprite())];
    rig.flip = Math.cos(rig.facing) < 0 ? -1 : 1;
  }
  const cos = Math.cos(rig.facing);
  if (Math.abs(cos) > 0.2) rig.flip = Math.sign(cos);

  const [walkAt, walkN] = info.walk;
  const [hitAt, hitN] = info.attack;
  let frame;
  let tilt = rig.reel.f * 0.16 * rig.flip;
  let squash = 1;
  if (s.dead >= 0) {
    if (info.fall) frame = info.fall[0] + Math.min(info.fall[1] - 1, Math.floor(s.dead * info.fall[1] * 1.3));
    else {
      // no painted fall: topple away from the blow and lie there
      frame = hitAt;
      const down = Math.min(1, s.dead * 1.7);
      if (st.sprawl) {
        // four legs give way: the body drops flat rather than tipping over
        tilt = (s.fall ?? 1) * down * 0.16;
        squash = 1 - down * 0.5;
      } else {
        tilt = -(s.fall ?? 1) * rig.flip * down ** 2 * 1.45;
        squash = 1 - down * 0.25;
      }
    }
  } else if (s.roll >= 0 && info.dodge) {
    frame = info.dodge[0] + Math.min(info.dodge[1] - 1, Math.floor(s.roll * info.dodge[1]));
  } else if (s.move && s.move === rig.moveRef) {
    // the painted strike (frames 6-8) lands exactly inside the move's hit window
    const [h0, h1] = s.move.hit;
    const [from, to] = info.strike ?? [6, 8];
    const t = Math.min(0.999, s.t);
    const f = t < h0 ? (t / h0) * from : t < h1 ? from + ((t - h0) / (h1 - h0)) * (to - from) : to + ((t - h1) / (1 - h1)) * (hitN - to);
    frame = hitAt + Math.min(hitN - 1, Math.floor(f));
  } else if (rig.crouch > 0.5 && info.crouch) {
    // the last three frames hold still; the ones before them creep
    const still = info.crouch[1] - 3;
    frame = info.crouch[0] + (rig.move > 0.3 ? Math.floor(rig.phase * still) % still : still + (Math.floor(rig.time * 2) % 3));
  } else if (rig.move > 0.4) {
    frame = walkAt + (Math.floor(rig.phase * walkN) % walkN);
  } else {
    frame = hitAt; // the rest stance
    squash = 1 + Math.sin(rig.time * 2.2) * 0.012;
  }

  const height = st.height ?? st.frameHeight;
  const k = height / info.tall;
  // without painted frames the figure ducks, and a dodge rolls it over
  let lift = 0;
  let pivot = info.ay;
  if (s.dead < 0) {
    if (!info.crouch) squash *= 1 - rig.crouch * 0.14;
    if (s.roll >= 0 && !info.dodge) {
      tilt = s.roll * Math.PI * 2 * rig.flip;
      lift = height * 0.36;
      pivot = info.ay - info.tall * 0.42;
      squash *= 0.82;
    }
  }
  const [under, over] = rig.sprites;
  for (const [sprite, set, tint] of [[under, rim, st.frameOutline ?? st.outline ?? 0x07060c], [over, body, st.frameTint ?? st.tint ?? 0xffffff]]) {
    sprite.texture = set[frame];
    sprite.anchor.set(info.ax / info.w, pivot / info.h);
    sprite.position.set(0, -lift);
    sprite.scale.set(k * rig.flip, k * squash);
    sprite.rotation = tilt;
    sprite.tint = tint;
  }
  under.zIndex = 0;
  over.zIndex = 1;

  const h = height;
  for (const [key, side] of [['r', 1], ['l', -1]]) {
    rig.sockets[key].x = rig.flip * h * 0.25 * side;
    rig.sockets[key].y = -h * 0.55;
  }
  for (const tip of [rig.sockets.tipR, rig.sockets.tipL]) {
    tip.x = rig.flip * h * 0.5;
    tip.y = -h * 0.55;
  }
  rig.blade.r = rig.blade.l = rig.facing;
}
