// World rendering: baked floor and walls, raycast lightmap, particles,
// telegraphs, camera and screen effects. Also answers "how lit is this point",
// so what you see is what enemies see.
import { Application, Container, Graphics, Sprite, Texture, Text, TilingSprite, CanvasSource } from 'pixi.js';
import { TILE, T, THEMES, walkable, inShade, SUN } from './gen.js';
import { CITY_H, PAVING_SPAN, paintPaving, paintCityFloor, paintPiece, paintBlock, paintAwning, setCityDetail, cityScale } from './city.js';
import { SQUASH } from './rig.js';
import { ART } from './assets.js';
import { Impacts } from './impacts.js';
import { Life } from './life.js';
import { paintFloor, floorScale, paintWall, paintGrass, drawTorch, WALL_SCALE } from './scenery.js';
import { paintWildFloor, paintTree, paintThicket, paintBush, paintBoulder, paintTallGrass } from './wilds.js';
import { clamp, damp, TAU, makeRng } from './core.js';

const TH = TILE * SQUASH;
const LS = 4; // lightmap downscale
// sunlight, shade, roofs, house fronts
const HOURS = [
  ['#fffcee', '#8a8cb8', '#fff2d8', '#e6d8d0'],
  ['#ffe4ba', '#8578a6', '#ffd9a2', '#ecc6a4'],
  ['#e8c4c0', '#6c6ca6', '#f2bea0', '#c8a0b0'],
];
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

// a lumpy soft blob, so smoke reads as cloud rather than as discs
function cloudTexture(size) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const rng = makeRng(31);
  for (let i = 0; i < 16; i++) {
    const a = rng.range(0, TAU);
    const d = rng.range(0, size * 0.24);
    const x = size / 2 + Math.cos(a) * d;
    const y = size / 2 + Math.sin(a) * d;
    const r = rng.range(size * 0.12, size * 0.26);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.6)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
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
      resolution: settings.quality === 'high' ? Math.min(2.6, devicePixelRatio || 1) : 1,
      autoDensity: true,
      preference: 'webgl',
      autoStart: false,
    });
    parent.appendChild(app.canvas);
    this.glowTex = radialTexture(128, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
    this.cloudTex = cloudTexture(128);
    this.smokes = [];
    this.smokePool = [];
    this.darkTex = radialTexture(128, [[0, 'rgba(3,0,10,0.96)'], [0.65, 'rgba(8,2,22,0.82)'], [1, 'rgba(8,2,22,0)']]);

    this.world = new Container();
    this.ground = new Container();
    this.decals = new Graphics();
    this.actors = new Container();
    this.actors.sortableChildren = true;
    this.lightLayer = new Container();
    this.veils = new Container();
    this.smokeLayer = new Container();
    this.glows = new Container();
    this.auras = new Container(); // glows that sit behind the characters
    this.fx = new Graphics();
    this.fx.blendMode = 'add';
    this.over = new Graphics();
    this.texts = new Container();
    this.world.addChild(this.ground, this.decals, this.auras, this.actors, this.lightLayer, this.veils, this.smokeLayer, this.glows, this.fx, this.over, this.texts);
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
    this.life = new Life((name, k) => this.sound?.(name, k));
    this.rings = [];
    this.bolts = [];
    this.arcs = [];
    this.stars = [];
    this.streaks = [];
    this.numbers = [];
    this.textPool = [];
    this.glowPool = [];
    this.shaftPool = [];
    this.shaftUsed = 0;
    this.shafts = [];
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
    this.life.load(level, this.theme);
    this.sway = [];
    this.nextDrip = 0;
    this.waterTiles = [];
    level.tiles.forEach((tile, i) => tile === T.WATER && this.waterTiles.push(i));
    this.placeShafts();
    this.buildWalls();
    this.bakeLight();
    this.motes = [];
    const rng = makeRng(level.seed + 5);
    for (let i = 0; i < 60; i++) this.motes.push({ x: rng() * 900, y: rng() * 600, s: rng.range(0.6, 2), p: rng() * TAU });
  }

  clear() {
    this.impacts.clear();
    if (this.smokes) this.smokes.length = 0;
    for (const s of this.smokePool ?? []) s.visible = false;
    for (const q of this.ghosts) q.g.destroy({ children: true, context: true });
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
    this.arcs.length = this.stars.length = this.streaks.length = 0;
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

  // city art is painted finer than the rest; the texture says so, and every sprite keeps one scale
  cityTex(c) {
    const t = new Texture({ source: new CanvasSource({ resource: c, resolution: WALL_SCALE / cityScale() }) });
    this.textures.push(t);
    return t;
  }

  bakeFloor() {
    const k = floorScale(this.level, this.settings.quality);
    if (this.theme.sunny) {
      const tex = this.tex(paintPaving());
      const s = new TilingSprite({ texture: tex, width: this.level.w * TILE, height: this.level.h * TH + 2 });
      s.tileScale.set(PAVING_SPAN / tex.width, (PAVING_SPAN * SQUASH) / tex.height);
      this.ground.addChild(s);
    }
    const art = (this.theme.sunny ? paintCityFloor : this.theme.outdoor ? paintWildFloor : paintFloor)(this.level, this.theme, k);
    const SIZE = 2048;
    for (let y = 0; y < art.height; y += SIZE) {
      for (let x = 0; x < art.width; x += SIZE) {
        const c = canvas(Math.min(SIZE, art.width - x), Math.min(SIZE, art.height - y));
        c.getContext('2d').drawImage(art, -x, -y);
        const s = new Sprite(this.tex(c));
        s.scale.set(1 / k);
        s.position.set(x / k, y / k);
        this.ground.addChild(s);
      }
    }
    art.width = art.height = 1; // free the big canvas straight away
  }

  buildWalls() {
    const { w, h, tiles } = this.level;
    const paint = (kind, v) => this.tex(paintWall(kind, v, this.theme));
    const walls = [0, 1, 2, 3].map((v) => paint('wall', v));
    const banner = paint('banner', 5);
    const carved = [paint('glyphs', 1), paint('relief', 2), banner, paint('niche', 3), paint('glyphs', 4)];
    const art = Object.fromEntries(['column', 'statue', 'sarcophagus'].map((n) => [n, this.tex(ART[n])]));
    const secret = paint('secret', 2);
    const grass = [0, 1, 2].map((v) => this.tex(paintTallGrass(v)));
    const wild = this.theme.outdoor;
    const make = (paint, count) => (wild ? Array.from({ length: count }, (_, v) => this.tex(paint(v))) : []);
    const trees = make(paintTree, 4), thickets = make(paintThicket, 3), rocks = make(paintBoulder, 3);
    const bushes = [0, 1, 2].map((v) => this.tex(paintBush(v)));
    this.grass = [];
    this.bushes = new Map();
    this.awnings = [];
    const sunny = this.theme.sunny;
    const set = (list) => (sunny ? list.map(([name, width]) => this.cityTex(paintPiece(name, width))) : []);
    const palms = set([['palmA', 104], ['palmB', 100], ['palmLow', 72]]);
    const goods = set([['jars', 50], ['baskets', 50], ['well', 46], ['obelisk', 30], ['cat', 34], ['columns', 52], ['potted', 34], ['stall', 54], ['cart', 58]]);
    const reeds = set([['reeds', 40], ['papyrus', 42]]);
    const flowering = set([['oleander', 60]]);
    const made = new Map();
    const block = (bw, bh, roof, fronts) => {
      const key = [bw, bh, roof, ...fronts].join();
      if (!made.has(key)) made.set(key, this.cityTex(paintBlock(bw, bh, roof, fronts)));
      return made.get(key);
    };
    setCityDetail(this.settings.quality);
    if (sunny) {
      this.chests = [this.cityTex(paintPiece('chest', 36)), this.cityTex(paintPiece('chestOpen', 36))];
      this.buildHouses(block);
      const PAD = 1200;
      const beyond = new TilingSprite({ texture: block(4, 3, 'roofA', ['plain', 'window']), width: w * TILE + PAD * 2, height: h * TH + PAD * 2 });
      beyond.tileScale.set(WALL_SCALE);
      beyond.position.set(-PAD, -PAD);
      beyond.tint = 0xc9b49c;
      this.ground.addChildAt(beyond, 0);
      // mortar under the seams between those roofs
      const under = new Sprite(Texture.WHITE);
      under.tint = 0x8a6a44;
      under.position.copyFrom(beyond.position);
      under.width = beyond.width;
      under.height = beyond.height;
      this.ground.addChildAt(under, 0);
    }
    for (const m of this.level.marks ?? []) {
      // monuments may stand a little wider than the ground they block
      const width = { pylon: 204, sphinx: 156, colossus: 104, fountain: 148 }[m.kind];
      const s = new Sprite(this.cityTex(paintPiece(m.kind, width)));
      s.anchor.set(0.5, 1);
      s.scale.set(WALL_SCALE);
      s.position.set((m.x + m.w / 2) * TILE, (m.y + m.h) * TH + 4);
      s.zIndex = (m.y + m.h) * TH - 3;
      this.actors.addChild(s);
      for (let y = m.y; y < m.y + m.h; y++) for (let x = m.x; x < m.x + m.w; x++) this.wallSprites.set(y * w + x, s);
    }
    for (const [i, a] of (this.level.awnings ?? []).entries()) {
      const s = new Sprite(this.cityTex(paintAwning(a.w, a.h)));
      s.scale.set(WALL_SCALE);
      s.position.set(a.x, a.y * SQUASH - 40);
      s.zIndex = (a.y + a.h) * SQUASH + 2;
      this.actors.addChild(s);
      this.awnings.push({ s, a });
    }
    const stand = (tex, x, y, lift = 0, dx = 0) => {
      const s = new Sprite(tex);
      s.anchor.set(0.5, 1);
      s.scale.set(WALL_SCALE);
      s.position.set((x + 0.5) * TILE + dx, (y + 1) * TH + lift);
      s.zIndex = (y + 1) * TH - 1;
      this.actors.addChild(s);
      return s;
    };
    const clutter = set([['jars', 36], ['baskets', 34], ['potted', 24], ['jars', 30], ['cart', 44], ['cat', 20]]);
    const cast = (s) => {
      if (!sunny) return s;
      const c = new Sprite(s.texture);
      c.anchor.set(0.5, 0.97);
      c.position.set(s.x, s.y - 2);
      c.scale.set(s.scale.x, -s.scale.y * 0.55);
      c.skew.x = 0.8;
      c.tint = 0x000000;
      c.alpha = 0.3;
      this.ground.addChild(c);
      return s;
    };
    const swaying = (s, amount) => (this.sway.push({ s, amount, phase: s.x * 0.013 + s.y * 0.021 }), s);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = tiles[y * w + x];
        let tex = null;
        const prop = this.level.props?.[y * w + x];
        if (prop === 'part') continue; // covered by the sarcophagus beside it
        const hash = (x * 31 + y * 17 + x * y) >>> 0;
        // small goods against a house front; they are scenery and block nothing
        if (sunny && walkable(t) && t !== T.GRASS && t !== T.BUSH && tiles[(y - 1) * w + x] === T.WALL && (hash * 7 + x) % 4 === 0) {
          const s = stand(clutter[(hash + y) % clutter.length], x, y, 0, (hash % 21) - 10);
          s.position.y = y * TH + 15;
          s.zIndex = y * TH + 6;
          cast(s);
        }
        if (sunny && (t === T.WALL || t === T.SECRET)) continue; // built as whole houses
        if (sunny && t === T.PILLAR) {
          if ((this.level.marks ?? []).some((m) => x >= m.x && x < m.x + m.w && y >= m.y && y < m.y + m.h)) continue;
          const palm = hash % 5 < 2;
          const s = cast(palm ? swaying(stand(palms[hash % 3], x, y, 2), 0.03) : stand(goods[hash % goods.length], x, y, 1));
          this.wallSprites.set(y * w + x, s);
          continue;
        }
        if (wild && t === T.PILLAR && !prop) {
          this.wallSprites.set(y * w + x, hash % 3 ? stand(rocks[hash % 3], x, y, 2) : stand(trees[hash % 4], x, y, 4));
          continue;
        }
        if (wild && (t === T.WALL || t === T.SECRET)) {
          let edge = false;
          for (let dy = -2; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) if (walkable(tiles[(y + dy) * w + x + dx] ?? 0)) edge = true;
          if (!edge) continue;
          // low growth where open ground lies behind, so it never hides the fight
          const low = t === T.SECRET || walkable(tiles[(y - 1) * w + x] ?? 0) || walkable(tiles[(y - 2) * w + x] ?? 0);
          const s = low ? stand(thickets[hash % 3], x, y, 4, (hash % 9) - 4) : stand(trees[hash % 4], x, y, (hash % 13) - 6, (hash % 17) - 8);
          this.wallSprites.set(y * w + x, s);
          continue;
        }
        if (t === T.BUSH) {
          const s = stand(sunny ? flowering[0] : bushes[hash % 3], x, y, 1, (hash % 7) - 3);
          s.zIndex = (y + 0.95) * TH;
          this.bushes.set(y * w + x, s);
        }
        if (t === T.PILLAR) {
          this.addProp(prop ?? 'column', art[prop ?? 'column'], x, y);
          continue;
        }
        else if (t === T.SECRET) tex = secret;
        else if (t === T.WALL) {
          let edge = false;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const n = tiles[(y + dy) * w + x + dx];
              if (n !== undefined && n !== T.WALL) edge = true;
            }
          }
          // carvings only where the wall faces the room, every other block
          if (edge) tex = y + 1 < h && walkable(tiles[(y + 1) * w + x]) && x % 2 === 0 ? carved[(x / 2 + y) % carved.length] : walls[(x * 7 + y * 13) % 4];
        }
        if (tex) {
          const s = new Sprite(tex);
          s.scale.set(WALL_SCALE);
          s.position.set(x * TILE, (y + 1) * TH - tex.height * WALL_SCALE);
          s.zIndex = (y + 1) * TH - 1;
          this.actors.addChild(s);
          this.wallSprites.set(y * w + x, s);
        }
        if (t === T.GRASS && sunny) {
          for (const [n, [dx, half]] of [[-12, 0.42], [12, 0.62], [-4, 0.96], [16, 1]].entries()) {
            const s = stand(reeds[(x + y + n) % 2], x, y, 0, dx);
            s.position.y = (y + half) * TH + 3;
            s.zIndex = (y + half) * TH;
            this.grass.push({ s, phase: x * 0.7 + y * 0.4 + n });
          }
          continue;
        }
        if (t === T.GRASS) {
          for (const [row, half] of [0.3, 0.64, 0.98].entries()) {
            const s = new Sprite(grass[(x * 5 + y * 3 + row) % 3]);
            s.anchor.set(0.5, 1);
            s.scale.set(WALL_SCALE);
            s.position.set((x + 0.5) * TILE + ((x * 13 + y * 7 + row * 5) % 11) - 5, (y + half) * TH + 4);
            s.zIndex = (y + half) * TH;
            this.actors.addChild(s);
            this.grass.push({ s, phase: x * 0.7 + y * 0.4 });
          }
        }
      }
    }
  }

  // cover the wall tiles that can be seen with as few, as large, houses as fit
  buildHouses(block) {
    const { w, h, tiles } = this.level;
    const want = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = tiles[y * w + x];
        if (t !== T.WALL && t !== T.SECRET) continue;
        want[y * w + x] = 1;
      }
    }
    let built = 0, decorated = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!want[y * w + x]) continue;
        const hash = (x * 31 + y * 17 + x * y) >>> 0;
        let bw = 1;
        while (bw < 4 && want[y * w + x + bw] && x + bw < w) bw++;
        let bh = 1;
        const row = (j) => { for (let i = 0; i < bw; i++) if (!want[(y + j) * w + x + i]) return false; return true; };
        while (bh < 3 && y + bh < h && row(bh)) bh++;
        for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) want[(y + j) * w + x + i] = 0;
        const roomy = bw >= 2 && bh >= 2 && bw / (bh * SQUASH) < 2;
        built++;
        // every other roomy house is furnished, taking the furnishings in turn
        const roof = roomy && built % 2 ? ['roofPots', 'roofReed', 'roofRugs', 'roofHatch'][decorated++ % 4] : built % 3 ? 'roofA' : 'roofB';
        const open = (i) => walkable(tiles[(y + bh) * w + x + i] ?? 0);
        const fronts = [];
        for (let i = 0; i < bw; i += 2) {
          // a door or window only where the whole frontage can be seen
          const whole = i + 1 < bw && open(i) && open(i + 1);
          fronts.push(whole ? ['plain', 'window', 'door', 'frieze', 'window', 'relief', 'door', 'cracked'][(hash + i * 3) % 8] : hash % 4 ? 'plain' : 'cracked');
        }
        const s = new Sprite(block(bw, bh, roof, fronts));
        s.scale.set(WALL_SCALE);
        s.position.set(x * TILE, y * TH - CITY_H);
        s.zIndex = (y + bh) * TH - 1;
        s.tint = [0xffffff, 0xeeddc6, 0xfff0d8, 0xe2d2c0, 0xf6e4d4][(built * 3 + (hash % 3)) % 5];
        this.actors.addChild(s);
        for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) this.wallSprites.set((y + j) * w + x + i, s);
      }
    }
  }

  // shafts of daylight through the broken ceiling. They light the player too.
  placeShafts() {
    const rng = makeRng(this.level.seed + 17);
    this.shafts = [];
    for (const room of this.theme.sunny ? [] : this.level.rooms) {
      if (!rng.chance(0.5)) continue;
      const x = (room.x + rng.range(3, room.w - 3)) * TILE;
      const y = (room.y + rng.range(3, room.h - 2)) * TILE;
      if (this.nav.tile(x, y) !== T.WALL) this.shafts.push({ x, y, r: rng.range(52, 70), p: rng() * TAU });
    }
    if (this.shaftTex) return;
    const c = canvas(64, 256);
    const g = c.getContext('2d');
    for (let y = 0; y < 256; y++) {
      const k = y / 255;
      const half = 13 + k * 19;
      const a = Math.min(1, k * 2.2) * (k > 0.9 ? (1 - k) * 10 : 1);
      const gr = g.createLinearGradient(32 - half, 0, 32 + half, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.35, `rgba(255,255,255,${a})`);
      gr.addColorStop(0.55, `rgba(255,255,255,${a * 0.65})`);
      gr.addColorStop(0.72, `rgba(255,255,255,${a})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(32 - half, y, half * 2, 1);
    }
    this.shaftTex = Texture.from(c, true);
  }

  // a painted piece standing on the tile whose lower left corner is (x, y)
  addProp(kind, tex, x, y) {
    const wide = kind === 'sarcophagus';
    const width = wide ? 100 : kind === 'statue' ? 52 : 44;
    const s = new Sprite(tex);
    s.anchor.set(0.5, 1);
    s.scale.set(width / tex.width);
    s.position.set((x + (wide ? 1 : 0.5)) * TILE, (y + 1) * TH + 1);
    s.tint = this.theme.tint;
    s.zIndex = y * TH + TH * 0.7;
    this.actors.addChild(s);
    const keys = [y * this.level.w + x];
    if (wide) keys.push(keys[0] + 1);
    for (const k of keys) this.wallSprites.set(k, s);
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
    if (th.sunny) return this.bakeSun(c, g);
    g.fillStyle = `rgb(${th.moon.map((v) => Math.min(255, Math.round(v * 1.62 + 14))).join(',')})`;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'lighter';
    // every chamber gets a soft fill so its carvings can be seen
    for (const room of this.level.rooms) {
      const x = ((room.cx + 0.5) * TILE) / LS;
      const y = ((room.cy + 0.5) * TH) / LS;
      const r = 420 / LS;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(70,58,48,0.6)');
      gr.addColorStop(1, 'rgba(70,58,48,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (const s of this.shafts) {
      const x = s.x / LS;
      const y = (s.y * SQUASH) / LS;
      const r = (s.r * 1.6) / LS;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,226,170,0.85)');
      gr.addColorStop(1, 'rgba(255,226,170,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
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
    this.useLight(c);
  }

  // warm daylight, with one flat cool shade cast by everything that stands
  bakeSun(c, g) {
    const { w, h, tiles, awnings } = this.level;
    const SL = 2; // finer than torch light: shadow edges are what you play around
    c.width = Math.ceil((w * TILE) / SL);
    c.height = Math.ceil((h * TH) / SL);
    const shade = canvas(c.width, c.height);
    const s = shade.getContext('2d');
    s.scale(1 / SL, SQUASH / SL);
    // noon, the long golden afternoon, then dusk: one hour for each mission in turn
    const [sunlight, shadow, roofs, fronts] = HOURS[(this.level.seed >>> 3) % HOURS.length];
    s.fillStyle = shadow;
    s.beginPath();
    const poly = (pts) => { pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = tiles[y * w + x];
        if (t !== T.WALL && t !== T.PILLAR && t !== T.SECRET) continue;
        const L = t === T.PILLAR ? SUN.pillar : SUN.wall;
        const x0 = x * TILE, y0 = y * TILE, x1 = x0 + TILE, y1 = y0 + TILE, dx = SUN.x * L, dy = SUN.y * L;
        poly([[x0, y0], [x1, y0], [x1 + dx, y0 + dy], [x1 + dx, y1 + dy], [x0 + dx, y1 + dy], [x0, y1]]);
      }
    }
    for (const a of awnings) poly([[a.x, a.y], [a.x + a.w, a.y], [a.x + a.w, a.y + a.h], [a.x, a.y + a.h]]);
    s.fill();
    // a monument does not stand in its own shade
    for (const m of this.level.marks) s.clearRect(m.x * TILE + 4, m.y * TILE - TILE * 0.5, m.w * TILE - 8, (m.h + 0.5) * TILE);
    g.fillStyle = sunlight;
    g.fillRect(0, 0, c.width, c.height);
    g.filter = `blur(${4 / SL}px)`; // the edge of a shadow is never razor sharp
    g.drawImage(shade, 0, 0);
    g.filter = 'none';
    // roofs stay in full sun
    g.fillStyle = roofs;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (tiles[y * w + x] === T.WALL) g.fillRect((x * TILE) / SL, ((y * TH) - CITY_H) / SL, TILE / SL + 0.5, TH / SL + 0.5);
    // and the house fronts catch light bounced off the street
    g.fillStyle = fronts;
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) if (tiles[y * w + x] === T.WALL && walkable(tiles[(y + 1) * w + x])) g.fillRect((x * TILE) / SL, ((y + 1) * TH - CITY_H) / SL, TILE / SL + 0.5, CITY_H / SL);
    this.useLight(c, SL);
  }

  useLight(c, scale = LS) {
    if (this.lightSprite) {
      if (!this.lightSprite.destroyed) this.lightSprite.destroy({ texture: true, textureSource: true });
    }
    const tex = Texture.from(c, true);
    const s = new Sprite(tex);
    s.ownTexture = true;
    s.scale.set(scale);
    s.blendMode = 'multiply';
    this.lightSprite = s;
    this.lightLayer.removeChildren();
    this.lightLayer.addChild(s);
  }

  // 0 = pitch dark, 1 = fully lit (gameplay value)
  lightAt(x, y) {
    let v = this.ambient;
    if (this.theme.sunny) v = inShade(this.level, x, y) ? 0.06 : 0.92;
    for (const t of this.level.torches) {
      if (!t.lit) continue;
      const R = t.brazier ? LIGHT_R * 1.15 : LIGHT_R;
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < R && this.nav.los(t.x, t.y, x, y)) v += Math.pow(1 - d / R, 0.8) * 1.15;
    }
    for (const s of this.shafts) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < s.r) v += 0.6 * (1 - d / s.r) + 0.15;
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

  // the cloud a vanishing foe leaves: soft puffs that swell, rise and thin out
  smoke(x, y, size = 1, tint = 0x8a7da8) {
    const n = this.settings.quality === 'low' ? 10 : 22;
    for (let i = 0; i < n && this.smokes.length < 160; i++) {
      const a = Math.random() * TAU;
      const d = Math.random() * 12 * size;
      this.smokes.push({
        x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6, z: (4 + Math.random() * 40) * size,
        vx: Math.cos(a) * 26 * size, vy: Math.sin(a) * 14 * size, vz: (12 + Math.random() * 34) * size,
        r: (15 + Math.random() * 14) * size, t: -Math.random() * 0.12, life: 0.75 + Math.random() * 0.7,
        spin: (Math.random() - 0.5) * 1.6, rot: Math.random() * TAU,
        tint: i % 5 === 0 ? 0xe6e0f4 : i % 2 === 0 ? 0x4a3f66 : tint,
      });
    }
  }

  updateSmoke(dt) {
    let used = 0;
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const p = this.smokes[i];
      p.t += dt;
      if (p.t >= p.life) { this.smokes.splice(i, 1); continue; }
      if (p.t < 0) continue;
      const slow = Math.exp(-2.4 * dt);
      p.x += (p.vx *= slow) * dt;
      p.y += (p.vy *= slow) * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;
      let s = this.smokePool[used];
      if (!s) {
        s = this.smokePool[used] = this.smokeLayer.addChild(new Sprite(this.cloudTex));
        s.anchor.set(0.5);
      }
      used++;
      const k = p.t / p.life;
      s.visible = true;
      s.position.set(p.x, p.y * SQUASH - p.z);
      s.rotation = p.rot;
      s.scale.set((p.r * (0.7 + k * 1.5) * 2) / 128);
      s.tint = p.tint;
      s.alpha = Math.min(1, p.t * 12) * (1 - k * k);
    }
    for (let i = used; i < this.smokePool.length; i++) this.smokePool[i].visible = false;
  }

  water(dt) {
    if (!this.level || this.settings.quality === 'low') return;
    this.waterTime = (this.waterTime ?? 0) + dt;
    const { w, tiles } = this.level;
    for (const i of (this.waterTiles ??= [])) {
      const x = i % w;
      const y = Math.floor(i / w);
      const k = (this.waterTime * 0.35 + ((x * 7 + y * 13) % 17) / 17) % 1;
      if ((x * 3 + y * 5) % 4 || tiles[i] !== T.WATER) continue;
      const cx = (x + 0.5) * TILE;
      const cy = (y + 0.5) * TILE * SQUASH;
      this.decals.ellipse(cx, cy, 4 + k * 16, (4 + k * 16) * 0.42).stroke({ width: 1.2, color: 0xbfe0ff, alpha: 0.28 * Math.sin(k * Math.PI) });
    }
  }

  // a fading copy of a character's current pose
  ghost(rig, color, life = 0.24, alpha = 0.5) {
    if (this.settings.quality === 'low' || this.ghosts.length >= 14) return;
    const g = rig.snapshot();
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

  // a great crescent of light sweeping through the strike
  slash(x, y, angle, radius, color, { flip = 1, sweep = 2.6, life = 0.24 } = {}) {
    this.arcs.push({ x, y, angle, radius, color, flip, sweep, life, t: 0 });
  }

  // the flash where a blow lands
  star(x, y, color, size = 30) {
    this.stars.push({ x, y, color, size, a: Math.random() * TAU, t: 0, life: 0.2 });
  }

  // a blade of light along the line of a dash
  streak(from, to, color) {
    this.streaks.push({ ax: from.x, ay: from.y, bx: to.x, by: to.y, color, t: 0, life: 0.32 });
  }

  updateStrikes(dt) {
    const g = this.over, fx = this.fx;
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const s = this.arcs[i];
      s.t += dt;
      const k = s.t / s.life;
      if (k >= 1) { this.arcs.splice(i, 1); continue; }
      const head = Math.min(1, k * 2.4), tail = Math.max(0, k * 1.7 - 0.7);
      const blade = (inner, width) => {
        const outer = [], back = [];
        for (let n = 0; n <= 18; n++) {
          const u = tail + ((head - tail) * n) / 18;
          const a = s.angle + s.flip * s.sweep * (u - 0.5);
          const thick = s.radius * width * Math.sin((n / 18) * Math.PI) ** 0.7;
          const c = Math.cos(a), d = Math.sin(a);
          outer.push(s.x + c * s.radius * inner, (s.y + d * s.radius * inner) * SQUASH - 20);
          back.unshift(s.x + c * (s.radius * inner - thick), (s.y + d * (s.radius * inner - thick)) * SQUASH - 20);
        }
        return outer.concat(back);
      };
      const a = 1 - k * k;
      g.poly(blade(1, 0.5)).fill({ color: s.color, alpha: 0.75 * a });
      fx.poly(blade(1.08, 0.7)).fill({ color: s.color, alpha: 0.3 * a });
      g.poly(blade(0.99, 0.2)).fill({ color: 0xffffff, alpha: a });
    }
    for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i];
      s.t += dt;
      const k = s.t / s.life;
      if (k >= 1) { this.stars.splice(i, 1); continue; }
      const cy = s.y * SQUASH - 22, r = s.size * (0.55 + k * 0.8);
      const spikes = (scale) => {
        const pts = [];
        for (let n = 0; n < 16; n++) {
          const q = s.a + (n / 16) * TAU, d = r * scale * (n % 2 ? 0.16 : n % 4 ? 0.55 : 1) * (n % 2 ? 1 - k : 1);
          pts.push(s.x + Math.cos(q) * d, cy + Math.sin(q) * d);
        }
        return pts;
      };
      g.poly(spikes(1.2)).fill({ color: s.color, alpha: 0.85 * (1 - k) });
      g.poly(spikes(0.75)).fill({ color: 0xffffff, alpha: 1 - k * k });
    }
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.t += dt;
      const k = s.t / s.life;
      if (k >= 1) { this.streaks.splice(i, 1); continue; }
      const ay = s.ay * SQUASH - 22, by = s.by * SQUASH - 22;
      const len = Math.hypot(s.bx - s.ax, by - ay) || 1;
      const nx = -(by - ay) / len, ny = (s.bx - s.ax) / len;
      // it runs on past the target, thick in the middle and needle sharp
      const ex = s.bx + (s.bx - s.ax) * 0.25, ey = by + (by - ay) * 0.25;
      const mx = (s.ax + ex) / 2, my = (ay + ey) / 2;
      const lens = (w) => [s.ax, ay, mx + nx * w, my + ny * w, ex, ey, mx - nx * w, my - ny * w];
      g.poly(lens(11 * (1 - k))).fill({ color: s.color, alpha: 0.85 * (1 - k) });
      fx.poly(lens(22 * (1 - k))).fill({ color: s.color, alpha: 0.3 * (1 - k) });
      g.poly(lens(3.5 * (1 - k))).fill({ color: 0xffffff, alpha: 1 - k });
    }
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

  glow(x, y, radius, color, alpha = 0.6, z = 0, behind = false) {
    let s = this.glowPool[this.glowUsed];
    if (!s) {
      s = new Sprite(this.glowTex);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      this.glowPool.push(s);
    }
    const layer = behind ? this.auras : this.glows;
    if (s.parent !== layer) layer.addChild(s);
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
    for (const s of this.shaftPool) s.visible = false;
    this.shaftUsed = 0;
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
    this.fog.visible = this.settings.quality !== 'low' && !this.theme?.sunny;
    this.vignette.alpha = this.theme?.sunny ? 0.22 : 1;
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

    for (const s of this.shafts) {
      if (Math.abs(s.x - c.x) > vw || Math.abs(s.y * SQUASH - c.y) > vh) continue;
      const pulse = 1 + Math.sin(this.time * 0.7 + s.p) * 0.12;
      let beam = this.shaftPool[this.shaftUsed];
      if (!beam) {
        beam = new Sprite(this.shaftTex);
        beam.anchor.set(0.5, 0.94);
        beam.blendMode = 'add';
        beam.tint = 0xffdca0;
        this.glows.addChild(beam);
        this.shaftPool.push(beam);
      }
      this.shaftUsed++;
      beam.visible = true;
      beam.position.set(s.x, s.y * SQUASH + 8);
      beam.width = s.r * 1.9;
      beam.height = 340;
      beam.skew.x = -0.22;
      beam.alpha = 0.17 * pulse;
      this.glow(s.x, s.y, s.r * 1.25, 0xffd890, 0.14 * pulse);
      // dust hanging in the beam
      for (let i = 0; i < 14; i++) {
        const k = (this.time * (0.04 + (i % 5) * 0.012) + i * 0.173 + s.p) % 1;
        const h = (1 - k) * 190;
        const wob = Math.sin(this.time * 0.9 + i * 2.4) * 7;
        this.fx.circle(s.x + ((i * 37) % 60) - 30 + wob + h * 0.22, s.y * SQUASH - h, 1 + (i % 3) * 0.4).fill({ color: 0xfff0c8, alpha: 0.55 * Math.sin(k * Math.PI) });
      }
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
        q.g.destroy({ children: true, context: true });
        this.ghosts.splice(i, 1);
      }
    }
    this.updateStrikes(dt);
    this.updateSmoke(dt);
    this.water(dt);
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
    const wind = this.life.wind;
    for (const gr of this.grass) gr.s.skew.x = Math.sin(this.time * 0.55 + gr.phase) * 0.022;
    for (const q of this.sway) q.s.skew.x = Math.sin(this.time * 0.5 + q.phase) * q.amount * 0.4;
    this.life.update(dt, this.over, this.fx, c);
    // water can be heard when you are near it
    this.nextDrip -= dt;
    if (focus && this.nextDrip <= 0) {
      this.nextDrip = 0.12 + Math.random() * 0.3;
      const near = this.waterTiles.some((i) => Math.hypot((i % this.level.w + 0.5) * TILE - focus.x, (Math.floor(i / this.level.w) + 0.5) * TILE - focus.y) < 110);
      if (near) this.sound?.('trickle', 1);
    }

    // fade walls and pillars standing in front of the player
    if (focus) {
      const fx = Math.floor(focus.x / TILE);
      const fy = Math.floor(focus.y / TILE);
      const faded = new Set();
      for (let dy = 0; dy <= 3; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const key = (fy + dy) * this.level.w + fx + dx;
          const s = this.wallSprites.get(key);
          if (s && s.zIndex > focus.y * SQUASH && Math.abs((fx + dx + 0.5) * TILE - focus.x) < 46) faded.add(s);
        }
      }
      for (const s of this.fadedPrev ?? []) if (!faded.has(s) && !s.destroyed) s.alpha = 1;
      for (const s of faded) s.alpha = 0.34;
      this.fadedPrev = faded;
      // the bush you are in thins out so you can still see yourself
      const here = fy * this.level.w + fx;
      for (const { s, a } of this.awnings) s.alpha = focus.x > a.x - 8 && focus.x < a.x + a.w + 8 && focus.y > a.y - 30 && focus.y < a.y + a.h + 8 ? 0.38 : 0.96;
      for (const [key, s] of this.bushes) s.alpha = key === here || key === here + this.level.w ? 0.55 : 1;
    }
  }

  render() {
    this.app.render();
  }
}
