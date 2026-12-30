// World rendering: baked floor and walls, raycast lightmap, particles,
// telegraphs, camera and screen effects. Also answers "how lit is this point",
// so what you see is what enemies see.
import { Application, Container, Graphics, Sprite, Texture, Text, TilingSprite } from 'pixi.js';
import { TILE, T, THEMES, walkable } from './gen.js';
import { SQUASH } from './rig.js';
import { Impacts } from './impacts.js';
import { paintFloor, paintWall, paintGrass, drawTorch, WALL_H } from './scenery.js';
import { clamp, damp, TAU, makeRng } from './core.js';

const TH = TILE * SQUASH;
const LS = 4; // lightmap downscale
export const LIGHT_R = 230;

const hex = (c, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const mul = (c, k) => (clamp(((c >> 16) & 255) * k, 0, 255) << 16) | (clamp(((c >> 8) & 255) * k, 0, 255) << 8) | clamp((c & 255) * k, 0, 255);

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

function radialTexture(size, stops) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return Texture.from(c);
}

export class Scene {
  async init(parent, settings) {
    this.settings = settings;
    const app = (this.app = new Application());
    await app.init({
      resizeTo: parent,
      background: 0x07060d,
      antialias: settings.quality !== 'low',
      resolution: settings.quality === 'high' ? Math.min(2, devicePixelRatio || 1) : 1,
      autoDensity: true,
      preference: 'webgl',
      autoStart: false,
    });
    parent.appendChild(app.canvas);
    this.glowTex = radialTexture(128, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
    this.darkTex = radialTexture(128, [[0, 'rgba(3,0,10,0.96)'], [0.65, 'rgba(8,2,22,0.82)'], [1, 'rgba(8,2,22,0)']]);

    this.world = new Container();
    this.ground = new Container();
    this.decals = new Graphics();
    this.actors = new Container();
    this.actors.sortableChildren = true;
    this.lightLayer = new Container();
    this.veils = new Container();
    this.glows = new Container();
    this.fx = new Graphics();
    this.fx.blendMode = 'add';
    this.over = new Graphics();
    this.texts = new Container();
    this.world.addChild(this.ground, this.decals, this.actors, this.lightLayer, this.veils, this.glows, this.fx, this.over, this.texts);
    app.stage.addChild(this.world);

    // drifting fog
    const fc = canvas(256, 256);
    const fg = fc.getContext('2d');
    const rng = makeRng(7);
    for (let i = 0; i < 70; i++) {
      const x = rng.range(0, 256);
      const y = rng.range(0, 256);
      const r = rng.range(18, 56);
      for (const ox of [-256, 0, 256]) {
        for (const oy of [-256, 0, 256]) {
          const gr = fg.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
          gr.addColorStop(0, 'rgba(255,255,255,0.09)');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          fg.fillStyle = gr;
          fg.fillRect(0, 0, 256, 256);
        }
      }
    }
    this.fog = new TilingSprite({ texture: Texture.from(fc), width: 100, height: 100 });
    this.fog.tileScale.set(2.4);
    this.fog.alpha = 0.3;
    this.fog.blendMode = 'screen';
    this.vignette = new Sprite(radialTexture(256, [[0, 'rgba(0,0,0,0)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(2,0,8,0.7)']]));
    this.flashSprite = new Sprite(Texture.WHITE);
    this.flashSprite.alpha = 0;
    app.stage.addChild(this.fog, this.vignette, this.flashSprite);

    this.particles = [];
    this.ghosts = [];
    this.impacts = new Impacts();
    this.rings = [];
    this.bolts = [];
    this.numbers = [];
    this.textPool = [];
    this.glowPool = [];
    this.glowUsed = 0;
    this.cam = { x: 0, y: 0, zoom: 1, punch: 0, sx: 0, sy: 0 };
    this.shakeAmt = 0;
    this.time = 0;
    this.level = null;
    this.wallSprites = new Map();
  }

  get maxParticles() {
    return this.settings.quality === 'low' ? 140 : this.settings.quality === 'medium' ? 320 : 600;
  }

  load(level, nav) {
    this.clear();
    this.level = level;
    this.nav = nav;
    this.theme = THEMES[level.theme];
    this.darkness = 0; // global override (eclipse)
    this.ambient = 0.14;
    this.darkZones = [];
    this.bakeFloor();
    this.buildWalls();
    this.bakeLight();
    this.motes = [];
    const rng = makeRng(level.seed + 5);
    for (let i = 0; i < 60; i++) this.motes.push({ x: rng() * 900, y: rng() * 600, s: rng.range(0.6, 2), p: rng() * TAU });
  }

  clear() {
    this.impacts.clear();
    for (const q of this.ghosts) q.g.destroy({ context: true });
    this.ghosts.length = 0;
    for (const layer of [this.ground, this.actors, this.lightLayer, this.veils]) {
      for (const child of layer.removeChildren()) {
        if (child.isRig) continue;
        child.destroy(child.ownTexture ? { texture: true, textureSource: true } : undefined);
      }
    }
    for (const t of this.textures ?? []) t.destroy(true);
    this.textures = [];
    this.wallSprites.clear();
    this.particles.length = this.rings.length = this.bolts.length = 0;
    for (const n of this.numbers) n.text.visible = false;
    this.textPool.push(...this.numbers.map((n) => n.text));
    this.numbers.length = 0;
    this.darkZones = [];
    for (const g of [this.decals, this.fx, this.over]) g.clear();
  }

  tex(c) {
    const t = Texture.from(c, true);
    this.textures.push(t);
    return t;
  }

  bakeFloor() {
    this.ground.addChild(new Sprite(this.tex(paintFloor(this.level, this.theme))));
  }

  buildWalls() {
    const { w, h, tiles } = this.level;
    const paint = (kind, v) => this.tex(paintWall(kind, v, this.theme));
    const walls = [0, 1, 2, 3].map((v) => paint('wall', v));
    const banner = paint('banner', 5);
    const pillar = paint('pillar', 1);
    const secret = paint('secret', 2);
    const grass = [0, 1, 2].map((v) => this.tex(paintGrass(v, this.theme)));
    this.grass = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = tiles[y * w + x];
        let tex = null;
        if (t === T.PILLAR) tex = pillar;
        else if (t === T.SECRET) tex = secret;
        else if (t === T.WALL) {
          let edge = false;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const n = tiles[(y + dy) * w + x + dx];
              if (n !== undefined && n !== T.WALL) edge = true;
            }
          }
          // banners only where the wall faces the room, spaced out
          if (edge) tex = y + 1 < h && walkable(tiles[(y + 1) * w + x]) && (x * 5 + y) % 9 === 0 ? banner : walls[(x * 7 + y * 13) % 4];
        }
        if (tex) {
          const s = new Sprite(tex);
          s.position.set(x * TILE, y * TH - WALL_H);
          s.zIndex = (y + 1) * TH - 1;
          if (t === T.PILLAR) s.zIndex = y * TH + TH * 0.7;
          this.actors.addChild(s);
          this.wallSprites.set(y * w + x, s);
        }
        if (t === T.GRASS) {
          for (const half of [0.35, 0.92]) {
            const s = new Sprite(grass[(x * 5 + y * 3 + (half > 0.5 ? 1 : 0)) % 3]);
            s.anchor.set(0, 1);
            s.position.set(x * TILE, (y + half) * TH);
            s.zIndex = (y + half) * TH;
            this.actors.addChild(s);
            this.grass.push({ s, phase: x * 0.7 + y * 0.4 });
          }
        }
      }
    }
  }

  // ---------- lighting ----------
  bakeLight() {
    const { w, h, torches } = this.level;
    const th = this.theme;
    const c = this.lightCanvas ?? canvas(1, 1);
    this.lightCanvas = c;
    c.width = Math.ceil((w * TILE) / LS);
    c.height = Math.ceil((h * TH) / LS);
    const g = c.getContext('2d');
    g.fillStyle = `rgb(${th.moon.map((v) => Math.min(255, Math.round(v * 1.14))).join(',')})`;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'lighter';
    // moonlight pools
    const rng = makeRng(this.level.seed + 3);
    for (const room of this.level.rooms) {
      const x = (room.x + rng.range(2, 11)) * TILE / LS;
      const y = (room.y + rng.range(2, 8)) * TH / LS;
      const r = rng.range(90, 170) / LS;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(52,70,120,0.55)');
      gr.addColorStop(1, 'rgba(52,70,120,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (const t of torches) {
      if (!t.lit) continue;
      const R = t.brazier ? LIGHT_R * 1.15 : LIGHT_R;
      g.save();
      g.beginPath();
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * TAU;
        const d = Math.min(R, this.nav.ray(t.x, t.y, a, R) + 26);
        const px = (t.x + Math.cos(a) * d) / LS;
        const py = ((t.y + Math.sin(a) * d) * SQUASH - 8) / LS;
        g[i ? 'lineTo' : 'moveTo'](px, py);
      }
      g.closePath();
      g.clip();
      const x = t.x / LS;
      const y = (t.y * SQUASH) / LS;
      const gr = g.createRadialGradient(x, y, 0, x, y, R / LS);
      const [r, gg, b] = th.torch;
      gr.addColorStop(0, `rgba(${r},${gg},${b},0.95)`);
      gr.addColorStop(0.45, `rgba(${r},${gg},${b},0.5)`);
      gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      g.fillStyle = gr;
      g.fillRect(x - R / LS, y - R / LS, (R * 2) / LS, (R * 2) / LS);
      g.restore();
    }
    g.globalCompositeOperation = 'source-over';
    if (this.lightSprite) {
      if (!this.lightSprite.destroyed) this.lightSprite.destroy({ texture: true, textureSource: true });
    }
    const tex = Texture.from(c, true);
    const s = new Sprite(tex);
    s.ownTexture = true;
    s.scale.set(LS);
    s.blendMode = 'multiply';
    this.lightSprite = s;
    this.lightLayer.removeChildren();
    this.lightLayer.addChild(s);
  }

  // 0 = pitch dark, 1 = fully lit (gameplay value)
  lightAt(x, y) {
    let v = this.ambient;
    for (const t of this.level.torches) {
      if (!t.lit) continue;
      const R = t.brazier ? LIGHT_R * 1.15 : LIGHT_R;
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < R && this.nav.los(t.x, t.y, x, y)) v += Math.pow(1 - d / R, 0.8) * 1.15;
    }
    if (this.nav.tile(x, y) === T.WATER) v *= 1.15;
    for (const z of this.darkZones) if (Math.hypot(z.x - x, z.y - y) < z.r) v *= 0.08;
    return clamp(v * (1 - this.darkness * 0.85), 0, 1);
  }

  addDarkZone(x, y, r) {
    const s = new Sprite(this.darkTex);
    s.anchor.set(0.5);
    s.position.set(x, y * SQUASH);
    s.width = r * 2.5;
    s.height = r * 2.5 * SQUASH;
    this.veils.addChild(s);
    const zone = { x, y, r, sprite: s };
    this.darkZones.push(zone);
    return zone;
  }

  removeDarkZone(zone) {
    const i = this.darkZones.indexOf(zone);
    if (i >= 0) this.darkZones.splice(i, 1);
    zone.sprite.destroy();
  }

  // ---------- effects ----------
  burst(x, y, color, n = 10, o = {}) {
    const room = this.maxParticles - this.particles.length;
    n = Math.min(n, room);
    for (let i = 0; i < n; i++) {
      const a = o.dir !== undefined ? o.dir + (Math.random() - 0.5) * (o.spread ?? 1) : Math.random() * TAU;
      const sp = (o.speed ?? 110) * (0.3 + Math.random());
      this.particles.push({
        x, y, z: o.z ?? 26,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: (Math.random() - 0.3) * (o.up ?? 70),
        life: (o.life ?? 0.45) * (0.6 + Math.random() * 0.8), t: 0,
        size: (o.size ?? 2.6) * (0.6 + Math.random() * 0.8), color, grav: o.grav ?? 90, soft: o.soft,
      });
    }
  }

  dust(x, y, n = 3, dir) {
    this.burst(x, y, 0x9c93a8, n, { z: 2, up: 26, speed: 34, grav: -6, size: 3.2, life: 0.45, soft: true, dir, spread: 1.4 });
  }

  // a fading copy of a character's current pose
  ghost(rig, color, life = 0.24, alpha = 0.5) {
    if (this.settings.quality === 'low' || this.ghosts.length >= 14) return;
    const g = new Graphics(rig.g.context.clone());
    g.position.copyFrom(rig.g.position);
    g.zIndex = rig.g.zIndex - 1;
    g.tint = color;
    g.alpha = alpha;
    g.isRig = true;
    this.actors.addChild(g);
    this.ghosts.push({ g, t: 0, life, alpha });
  }

  ring(x, y, r, color, life = 0.35, width = 4) {
    this.rings.push({ x, y, r, color, life, t: 0, width });
  }

  bolt(a, b, color) {
    const pts = [];
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const j = i === 0 || i === n ? 0 : 11;
      pts.push({ x: a.x + (b.x - a.x) * k + (Math.random() - 0.5) * j * 2, y: (a.y + (b.y - a.y) * k) * SQUASH - 26 + (Math.random() - 0.5) * j * 2 });
    }
    this.bolts.push({ pts, color, t: 0, life: 0.18 });
  }

  number(x, y, text, color = 0xffffff, big = false) {
    if (!this.settings.damageNumbers && typeof text === 'number') return;
    if (this.numbers.length >= 24) return;
    let t = this.textPool.pop();
    if (!t) {
      t = new Text({ text: '', style: { fontFamily: 'Georgia, serif', fontSize: 14, fontWeight: 'bold', fill: 0xffffff, stroke: { color: 0x07040d, width: 3 } } });
      t.anchor.set(0.5);
      this.texts.addChild(t);
    }
    t.text = String(text);
    t.tint = color;
    t.visible = true;
    t.alpha = 1;
    t.scale.set(big ? 1.45 : 1);
    this.numbers.push({ text: t, x: x + (Math.random() - 0.5) * 16, y: y * SQUASH - 62, t: 0 });
  }

  glow(x, y, radius, color, alpha = 0.6, z = 0) {
    let s = this.glowPool[this.glowUsed];
    if (!s) {
      s = new Sprite(this.glowTex);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      this.glows.addChild(s);
      this.glowPool.push(s);
    }
    this.glowUsed++;
    s.visible = true;
    s.position.set(x, y * SQUASH - z);
    s.width = radius * 2;
    s.height = radius * 2 * (z ? 1 : SQUASH);
    s.tint = color;
    s.alpha = alpha;
  }

  shake(a) {
    this.shakeAmt = Math.min(14, Math.max(this.shakeAmt, a * this.settings.shake));
  }

  flash(color, a = 0.25) {
    if (!this.settings.flashes) return;
    this.flashSprite.tint = color;
    this.flashSprite.alpha = Math.max(this.flashSprite.alpha, a);
  }

  punch(k = 0.16) {
    this.cam.punch = Math.max(this.cam.punch, k);
  }

  // ---------- per-frame ----------
  get baseZoom() {
    const { width, height } = this.app.screen;
    return clamp(Math.min(height / 362, width / 660), 0.55, 2.2);
  }

  follow(dt, x, y, ax, ay) {
    const c = this.cam;
    // the look-ahead eases in separately, so turning never snaps the view
    c.ax = (c.ax ?? 0) + (ax - (c.ax ?? 0)) * damp(3.2, dt);
    c.ay = (c.ay ?? 0) + (ay - (c.ay ?? 0)) * damp(3.2, dt);
    c.x += (x + c.ax - c.x) * damp(9, dt);
    c.y += (y * SQUASH + c.ay - 18 - c.y) * damp(9, dt);
  }

  snap(x, y) {
    this.cam.x = x;
    this.cam.y = y * SQUASH - 18;
    this.cam.ax = this.cam.ay = 0;
  }

  begin() {
    this.fx.clear();
    this.over.clear();
    this.decals.clear();
    for (let i = 0; i < this.glowUsed; i++) this.glowPool[i].visible = false;
    this.glowUsed = 0;
  }

  update(dt, realDt, focus) {
    this.time += realDt;
    const { width, height } = this.app.screen;
    const c = this.cam;
    c.punch *= 1 - damp(3.2, realDt);
    const zoom = this.baseZoom * (1 + c.punch);
    this.shakeAmt *= 1 - damp(11, realDt);
    const sx = (Math.random() - 0.5) * this.shakeAmt * 2;
    const sy = (Math.random() - 0.5) * this.shakeAmt * 2;
    this.world.scale.set(zoom);
    this.world.position.set(width / 2 - c.x * zoom + sx, height / 2 - c.y * zoom + sy);
    this.flashSprite.width = this.fog.width = this.vignette.width = width;
    this.flashSprite.height = this.fog.height = this.vignette.height = height;
    this.flashSprite.alpha *= 1 - damp(10, realDt);
    this.fog.tilePosition.set(-c.x * zoom * 1.12 + this.time * 9, -c.y * zoom * 1.12 + this.time * 3);
    this.fog.tint = this.theme?.fog ?? 0x6a76a8;
    this.fog.visible = this.settings.quality !== 'low';
    if (!this.level) return;

    // torches: flame, flicker glow and embers
    const vw = width / zoom / 2 + 260;
    const vh = height / zoom / 2 + 260;
    for (const t of this.level.torches) {
      if (Math.abs(t.x - c.x) > vw || Math.abs(t.y * SQUASH - c.y) > vh) continue;
      const col = this.level.theme === 'crypt' ? 0x9a7bff : 0xff9a3c;
      const base = drawTorch(this.over, this.fx, t, this.time, col);
      if (!t.lit) continue;
      const height = t.y * SQUASH - base;
      const f = 1 + Math.sin(this.time * 13 + t.x) * 0.1 + Math.sin(this.time * 7.3 + t.y) * 0.08;
      this.glow(t.x, t.y, 46 * f, col, 0.34, height + 8);
      this.glow(t.x, t.y, 120 * f, col, 0.13);
      if (Math.random() < realDt * 4) this.burst(t.x, t.y, col, 1, { z: height + 8, speed: 12, grav: -30, life: 1.1, size: 1.4 });
    }

    // drifting spirit motes around the camera
    for (const m of this.motes) {
      const px = c.x - 450 + ((((m.x + this.time * 8 * m.s - c.x) % 900) + 900) % 900);
      const py = c.y - 300 + ((((m.y + Math.sin(this.time * 0.6 + m.p) * 30 - c.y) % 600) + 600) % 600);
      this.fx.circle(px, py, m.s * 0.9).fill({ color: this.theme.mote, alpha: 0.2 + 0.2 * Math.sin(this.time * 1.7 + m.p) });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.t += dt;
      if (p.t >= p.life) {
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vz -= p.grav * dt;
      p.vx *= 1 - 2.5 * dt;
      p.vy *= 1 - 2.5 * dt;
      const k = 1 - p.t / p.life;
      if (p.soft) this.fx.circle(p.x, p.y * SQUASH - p.z, p.size * (1.8 - k)).fill({ color: p.color, alpha: 0.2 * k });
      else this.fx.circle(p.x, p.y * SQUASH - p.z, p.size * k).fill({ color: p.color, alpha: 0.35 + 0.6 * k });
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const q = this.ghosts[i];
      q.t += dt;
      q.g.alpha = q.alpha * Math.max(0, 1 - q.t / q.life);
      if (q.t >= q.life) {
        q.g.destroy({ context: true });
        this.ghosts.splice(i, 1);
      }
    }
    this.impacts.update(dt, this.decals, this.fx, (d) => this.dust(d.x, d.y, 2));
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      const k = r.t / r.life;
      if (k >= 1) { this.rings.splice(i, 1); continue; }
      const rr = r.r * (1 - (1 - k) * (1 - k));
      this.fx.ellipse(r.x, r.y * SQUASH, rr, rr * SQUASH).stroke({ width: r.width * (1 - k) + 0.5, color: r.color, alpha: 1 - k });
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t += dt;
      if (b.t >= b.life) { this.bolts.splice(i, 1); continue; }
      const a = 1 - b.t / b.life;
      for (const [wd, col] of [[6, b.color], [2, 0xffffff]]) {
        this.fx.moveTo(b.pts[0].x, b.pts[0].y);
        for (const p of b.pts) this.fx.lineTo(p.x, p.y);
        this.fx.stroke({ width: wd, color: col, alpha: a * (wd > 3 ? 0.5 : 1) });
      }
    }
    for (let i = this.numbers.length - 1; i >= 0; i--) {
      const n = this.numbers[i];
      n.t += realDt;
      n.text.position.set(n.x, n.y - n.t * 34);
      n.text.alpha = clamp((0.8 - n.t) * 3, 0, 1);
      if (n.t > 0.8) {
        n.text.visible = false;
        this.textPool.push(n.text);
        this.numbers.splice(i, 1);
      }
    }
    for (const gr of this.grass) gr.s.skew.x = Math.sin(this.time * 1.4 + gr.phase) * 0.07;

    // fade walls and pillars standing in front of the player
    if (focus) {
      const fx = Math.floor(focus.x / TILE);
      const fy = Math.floor(focus.y / TILE);
      const faded = new Set();
      for (let dy = 0; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const key = (fy + dy) * this.level.w + fx + dx;
          const s = this.wallSprites.get(key);
          if (s && s.zIndex > focus.y * SQUASH && Math.abs((fx + dx + 0.5) * TILE - focus.x) < 46) faded.add(s);
        }
      }
      for (const s of this.fadedPrev ?? []) if (!faded.has(s) && !s.destroyed) s.alpha = 1;
      for (const s of faded) s.alpha = 0.34;
      this.fadedPrev = faded;
    }
  }

  render() {
    this.app.render();
  }
}
