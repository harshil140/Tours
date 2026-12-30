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
    const count = Math.max(...['walk', 'attack', 'fall'].map((k) => (info[k] ? info[k][0] + info[k][1] : 0)));
    return Array.from({ length: count }, (_, i) => new Texture({
      source,
      frame: new Rectangle((i % info.cols) * info.w, Math.floor(i / info.cols) * info.h, info.w, info.h),
    }));
  };
  return (cache[name] = { info, body: cut(name), rim: cut(`${name}Rim`) });
}

export function paintFlipbook(rig) {
  const st = rig.style;
  const s = rig.state;
  const { info, body, rim } = frames(st.sheet);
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
  } else if (s.move && s.move === rig.moveRef) {
    // the painted strike (frames 6-8) lands exactly inside the move's hit window
    const [h0, h1] = s.move.hit;
    const t = Math.min(0.999, s.t);
    const f = t < h0 ? (t / h0) * 6 : t < h1 ? 6 + ((t - h0) / (h1 - h0)) * 2 : 8 + ((t - h1) / (1 - h1)) * (hitN - 8);
    frame = hitAt + Math.min(hitN - 1, Math.floor(f));
  } else if (rig.move > 0.4) {
    frame = walkAt + (Math.floor(rig.phase * walkN) % walkN);
  } else {
    frame = hitAt; // the rest stance
    squash = 1 + Math.sin(rig.time * 2.2) * 0.012;
  }

  const k = st.height / info.tall;
  const [under, over] = rig.sprites;
  for (const [sprite, set, tint] of [[under, rim, st.outline ?? 0x07060c], [over, body, st.tint ?? 0xffffff]]) {
    sprite.texture = set[frame];
    sprite.anchor.set(info.ax / info.w, info.ay / info.h);
    sprite.scale.set(k * rig.flip, k * squash);
    sprite.rotation = tilt;
    sprite.tint = tint;
  }
  under.zIndex = 0;
  over.zIndex = 1;

  const h = st.height;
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
