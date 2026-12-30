// Frame-animated painted characters (atlases from tools/prepare-sprites.py).
// Sheets face right and are mirrored to face left.
import { Sprite, Texture, Rectangle } from 'pixi.js';
import { ART } from './assets.js';
import sheets from './art/sprites.json';

const cache = {};

function frames(name) {
  if (cache[name]) return cache[name];
  const info = sheets[name];
  const cut = (key) => {
    const source = Texture.from(ART[key]).source;
    const count = Math.max(...['walk', 'attack', 'fall', 'crouch', 'dodge', 'down', 'up'].map((k) => (info[k] ? info[k][0] + info[k][1] : 0)));
    return Array.from({ length: count }, (_, i) => new Texture({
      source,
      frame: new Rectangle((i % info.cols) * info.w, Math.floor(i / info.cols) * info.h, info.w, info.h),
    }));
  };
  return (cache[name] = { info, body: cut(name), rim: cut(`${name}Rim`) });
}

export function paintFlipbook(rig, sheet) {
  const st = rig.style;
  const s = rig.state;
  const { info, body, rim } = frames(sheet);
  if (!rig.sprites) {
    rig.sprites = [rig.g.addChild(new Sprite()), rig.g.addChild(new Sprite())];
    rig.flip = Math.cos(rig.facing) < 0 ? -1 : 1;
  }
  const cos = Math.cos(rig.facing);
  if (Math.abs(cos) > 0.2) rig.flip = Math.sign(cos);
  // heading up or down the screen shows the back or the front; the margin
  // between entering and leaving stops it flickering on the diagonals
  const sin = Math.sin(rig.facing);
  if (Math.abs(sin) > 0.83) rig.turn = sin > 0 ? 'down' : 'up';
  else if (Math.abs(sin) < 0.72 || (rig.turn === 'down') !== sin > 0) rig.turn = null;
  let mirror = rig.flip;

  const [walkAt, walkN] = info.walk;
  const [hitAt, hitN] = info.attack;
  let frame;
  let tilt = rig.reel.f * 0.16 * rig.flip;
  let squash = 1;
  rig.walking = false;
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
  } else if (rig.turn && info[rig.turn] && rig.crouch <= 0.5) {
    const [at, n] = info[rig.turn];
    mirror = 1; // front and back are not mirrored: the gear stays put
    rig.walking = rig.move > 0.4;
    if (rig.walking) frame = at + (Math.floor(rig.phase * n) % n);
    else {
      frame = at;
      squash = 1 + Math.sin(rig.time * 2.2) * 0.012;
    }
  } else if (rig.move > 0.4) {
    rig.walking = walkN === 4; // other figures' walk sheets carry their own bob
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
  // the four painted walk poses share a ground line: add the step's rise and fall
  if (rig.walking) lift = Math.abs(Math.sin(rig.phase * Math.PI * 2)) * height * 0.025;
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
    sprite.scale.set(k * mirror, k * squash);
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
