// World rendering: baked floor and walls, raycast lightmap, particles,
// telegraphs, camera and screen effects. Also answers "how lit is this point",
// so what you see is what enemies see.
import { Application, Container, Graphics, Sprite, Texture, Text, TilingSprite } from 'pixi.js';
import { TILE, T, THEMES, walkable } from './gen.js';
import { SQUASH } from './rig.js';
import { clamp, damp, TAU, makeRng } from './core.js';

const WALL_H = 34;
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
    const { w, h, tiles, seed } = this.level;
    const th = this.theme;
    const rng = makeRng(seed + 99);
    const c = canvas(w * TILE, h * TH + 2);
    const g = c.getContext('2d');
    g.fillStyle = '#07060d';
    g.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = tiles[y * w + x];
        if (!walkable(t) && t !== T.PILLAR) continue;
        const px = x * TILE;
        const py = y * TH;
        g.fillStyle = hex(mul(rng.chance(0.5) ? th.floor : th.alt, rng.range(0.9, 1.1)));
        g.fillRect(px, py, TILE + 1, TH + 1);
        // stone seams with bevel highlight
        const off = y % 2 ? TILE / 2 : 0;
        g.fillStyle = 'rgba(0,0,0,0.38)';
        g.fillRect(px, py, TILE, 1.4);
        g.fillRect(px + off, py, 1.4, TH);
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.fillRect(px, py + 1.4, TILE, 1);
        for (let i = 0; i < 9; i++) {
          g.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
          g.fillRect(px + rng.range(2, TILE - 4), py + rng.range(2, TH - 4), rng.range(1, 4), rng.range(1, 2.5));
        }
        if (rng.chance(0.09)) {
          g.strokeStyle = 'rgba(0,0,0,0.45)';
          g.lineWidth = 1;
          g.beginPath();
          let cx = px + rng.range(8, 40);
          let cy = py + rng.range(6, 28);
          g.moveTo(cx, cy);
          for (let i = 0; i < 4; i++) g.lineTo((cx += rng.range(-9, 9)), (cy += rng.range(-6, 9)));
          g.stroke();
        }
        if (rng.chance(0.14)) {
          g.fillStyle = hex(th.grass, 0.55);
          for (let i = 0; i < 14; i++) g.fillRect(px + rng.range(0, TILE), py + rng.range(0, TH), 2, 2);
        }
        if (t === T.WATER) {
          g.fillStyle = hex(th.water, 0.92);
          g.fillRect(px, py, TILE + 1, TH + 1);
          g.fillStyle = 'rgba(170,200,255,0.18)';
          for (let i = 0; i < 3; i++) g.fillRect(px + rng.range(0, 30), py + rng.range(2, TH - 3), rng.range(8, 20), 1);
        }
        if (t === T.BONES) {
          g.strokeStyle = 'rgba(214,206,184,0.75)';
          g.lineWidth = 2;
          for (let i = 0; i < 6; i++) {
            const bx = px + rng.range(6, TILE - 10);
            const by = py + rng.range(5, TH - 8);
            g.beginPath();
            g.moveTo(bx, by);
            g.lineTo(bx + rng.range(-9, 9), by + rng.range(-5, 5));
            g.stroke();
          }
        }
        if (t === T.GRASS) {
          g.fillStyle = hex(th.grass, 0.6);
          g.fillRect(px, py, TILE + 1, TH + 1);
        }
        // contact shadow under walls
        if (tiles[(y - 1) * w + x] === T.WALL) {
          const gr = g.createLinearGradient(0, py, 0, py + 16);
          gr.addColorStop(0, 'rgba(0,0,0,0.6)');
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr;
          g.fillRect(px, py, TILE, 16);
        }
      }
    }
    // rune circles at objective spots
    for (const room of this.level.rooms) {
      if (!rng.chance(0.45)) continue;
      g.save();
      g.translate(room.spot.x, room.spot.y * SQUASH);
      g.scale(1, SQUASH);
      g.strokeStyle = hex(th.mote, 0.13);
      g.lineWidth = 2;
      for (const r of [34, 52, 58]) {
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
        g.stroke();
      }
      g.beginPath();
      for (let i = 0; i <= 5; i++) {
        const a = (i * 2 * TAU) / 5;
        g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 52, Math.sin(a) * 52);
      }
      g.stroke();
      g.restore();
    }
    this.ground.addChild(new Sprite(this.tex(c)));
  }

  wallTexture(kind, v) {
    const th = this.theme;
    const rng = makeRng(31 * v + kind.length);
    const c = canvas(TILE, TH + WALL_H);
    const g = c.getContext('2d');
    if (kind === 'pillar') {
      const cx = TILE / 2;
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.beginPath();
      g.ellipse(cx, c.height - 14, 22, 12, 0, 0, TAU);
      g.fill();
      const gr = g.createLinearGradient(cx - 16, 0, cx + 16, 0);
      gr.addColorStop(0, hex(mul(th.wallFace, 1.35)));
      gr.addColorStop(1, hex(mul(th.wallFace, 0.55)));
      g.fillStyle = gr;
      g.fillRect(cx - 14, 10, 28, c.height - 26);
      g.fillRect(cx - 19, c.height - 26, 38, 11);
      g.fillStyle = hex(mul(th.wallFace, 1.5));
      g.fillRect(cx - 19, 4, 38, 10);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      for (let i = 0; i < 4; i++) g.fillRect(cx - 14, 22 + i * 11 + rng.range(-3, 3), 28, 1.5);
      return this.tex(c);
    }
    g.fillStyle = hex(mul(th.wallFace, rng.range(0.92, 1.08)));
    g.fillRect(0, TH, TILE, WALL_H);
    g.fillStyle = 'rgba(0,0,0,0.42)';
    for (let row = 0; row < 3; row++) {
      const yy = TH + row * 12;
      g.fillRect(0, yy + 11, TILE, 1.5);
      const off = (row % 2 ? 12 : 30) + rng.range(-4, 4);
      g.fillRect(off, yy, 1.5, 12);
    }
    const gr = g.createLinearGradient(0, TH, 0, c.height);
    gr.addColorStop(0, 'rgba(255,255,255,0.08)');
    gr.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = gr;
    g.fillRect(0, TH, TILE, WALL_H);
    g.fillStyle = hex(th.wallTop);
    g.fillRect(0, 0, TILE, TH);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(0, TH - 2, TILE, 2);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.25)';
      g.fillRect(rng.range(0, 44), rng.range(0, TH - 4), rng.range(2, 7), 2);
    }
    if (rng.chance(0.3)) {
      g.fillStyle = hex(th.grass, 0.85);
      for (let i = 0; i < 26; i++) g.fillRect(rng.range(0, 46), TH - 2 + Math.pow(rng(), 2) * 22, 2, 3);
    }
    if (kind === 'secret') {
      g.strokeStyle = 'rgba(190,150,255,0.55)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(18, TH + 2);
      g.lineTo(26, TH + 12);
      g.lineTo(20, TH + 22);
      g.lineTo(28, TH + 33);
      g.stroke();
    }
    return this.tex(c);
  }

  grassTexture(v) {
    const rng = makeRng(77 + v);
    const c = canvas(TILE, 34);
    const g = c.getContext('2d');
    for (let i = 0; i < 46; i++) {
      const x = rng.range(3, TILE - 3);
      const base = rng.range(24, 34);
      g.strokeStyle = hex(mul(this.theme.grass, rng.range(1.1, 2.1)), 0.93);
      g.lineWidth = rng.range(1.2, 2.6);
      g.beginPath();
      g.moveTo(x, base);
      g.quadraticCurveTo(x + rng.range(-4, 4), base - 12, x + rng.range(-9, 9), base - rng.range(13, 23));
      g.stroke();
    }
    return this.tex(c);
  }

  buildWalls() {
    const { w, h, tiles } = this.level;
    const walls = [0, 1, 2, 3].map((v) => this.wallTexture('wall', v));
    const pillar = this.wallTexture('pillar', 1);
    const secret = this.wallTexture('secret', 2);
    const grass = [0, 1, 2].map((v) => this.grassTexture(v));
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
          if (edge) tex = walls[(x * 7 + y * 13) % 4];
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
    g.fillStyle = `rgb(${th.moon.join(',')})`;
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
        size: (o.size ?? 2.6) * (0.6 + Math.random() * 0.8), color, grav: o.grav ?? 90,
      });
    }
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
    return clamp(Math.min(height / 405, width / 715), 0.55, 2.2);
  }

  follow(dt, x, y, ax, ay) {
    const c = this.cam;
    c.x += (x + ax - c.x) * damp(6, dt);
    c.y += (y * SQUASH + ay - 18 - c.y) * damp(6, dt);
  }

  snap(x, y) {
    this.cam.x = x;
    this.cam.y = y * SQUASH - 18;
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
      const base = t.brazier ? 14 : 30;
      this.over.rect(t.x - 2, t.y * SQUASH - base, 4, base).fill(0x2b2028);
      this.over.ellipse(t.x, t.y * SQUASH - base, t.brazier ? 10 : 5, 3).fill(0x5a4650);
      if (!t.lit) continue;
      const col = this.level.theme === 'crypt' ? 0x9a7bff : 0xff9a3c;
      const f = 1 + Math.sin(this.time * 13 + t.x) * 0.12 + Math.sin(this.time * 7.3 + t.y) * 0.1;
      this.glow(t.x, t.y, 64 * f, col, 0.3, base + 6);
      this.glow(t.x, t.y, 130 * f, col, 0.1);
      const y = t.y * SQUASH - base - 2;
      this.fx.poly([t.x - 5 * f, y, t.x + Math.sin(this.time * 9 + t.x) * 3, y - 17 * f, t.x + 5 * f, y]).fill({ color: col, alpha: 0.9 });
      this.fx.circle(t.x, y - 3, 3.4 * f).fill({ color: 0xfff0c0, alpha: 0.95 });
      if (Math.random() < realDt * 4) this.burst(t.x, t.y, col, 1, { z: base + 8, speed: 12, grav: -30, life: 1.1, size: 1.4 });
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
      this.fx.circle(p.x, p.y * SQUASH - p.z, p.size * k).fill({ color: p.color, alpha: 0.35 + 0.6 * k });
    }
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
