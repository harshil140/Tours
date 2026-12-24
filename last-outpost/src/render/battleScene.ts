import Phaser from 'phaser';
import type { TroopKind } from '../core/types';
import { HUT, SLOTS, SPAWNS, WORLD } from '../data/map';
import { ENEMIES } from '../data/enemies';
import { audio } from '../audio/audio';
import type { Settings } from '../save/save';
import type { Enemy, Fx, Troop } from '../sim/model';
import type { World } from '../sim/world';
import { makeTextures, originOf, RES, towerKey } from './textures';
import { PALETTE as P } from './art';
import { DPR } from './screen';
import { drawTerrain, TERRAIN, TERRAIN_RES } from './terrain';
import { Effects } from './fx';

/** What the scene needs from the application. */
export interface SceneHost {
  world: World | null;
  settings: Settings;
  /** advance the simulation; returns interpolation factor and whether visuals should animate */
  tick(dt: number): { alpha: number; live: boolean };
  hitStop(seconds: number): void;
  onSlotTap(slot: number): void;
  /** Ground tap during a battle. */
  onGroundTap(x: number, y: number): void;
  /** A soldier was tapped, or a squad dragged off the field, during a battle. */
  onTroopTap(kind: TroopKind, x: number, y: number): void;
  onSquadDrop(kind: TroopKind, x: number, y: number): void;
  /** Squad currently chosen in the command bar. */
  readonly selection: TroopKind | 'all' | null;
  onPrepChanged(): void;
  onReady(scene: BattleScene): void;
  /** screen pixels reserved by the HUD */
  insets(): { top: number; bottom: number };
}

/** world units per design unit */
const UNIT_SIZE = 1.4;
const BUILD_SIZE = 1.75;
const FONT = 'Fredoka, system-ui, sans-serif';
interface UnitView { sprite: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; phase: number }
const TROOP_TINT: Record<string, number> = { infantry: 0x8fb4e8, archer: 0xe8c47a, guardian: 0xc8d4e0, mage: 0xc39cf0 };

export class BattleScene extends Phaser.Scene {
  private host: SceneHost;
  private fxs!: Effects;
  private units = new Map<number, UnitView>();
  private towerViews = new Map<number, { base: Phaser.GameObjects.Image; top?: Phaser.GameObjects.Image; level: Phaser.GameObjects.Text; kind: string }>();
  private slotImgs: Phaser.GameObjects.Image[] = [];
  private slotLabels: Phaser.GameObjects.Text[] = [];
  private banners = new Map<TroopKind, Phaser.GameObjects.Image>();
  private laneMarks: Phaser.GameObjects.Container[] = [];
  private laneKey = '';
  private bars!: Phaser.GameObjects.Graphics;
  private shots!: Phaser.GameObjects.Graphics;
  private ground!: Phaser.GameObjects.Graphics;
  private shotImgs: Phaser.GameObjects.Image[] = [];
  private flames: Phaser.GameObjects.Image[] = [];
  private hutImg!: Phaser.GameObjects.Image;
  private drag: TroopKind | null = null;
  private armed: TroopKind | null = null;
  private dragged = false;
  /** a squad picked up by one of its soldiers mid-battle */
  private grab: { kind: TroopKind; sx: number; sy: number; x: number; y: number; moved: boolean } | null = null;
  /** camera: zoom relative to "whole map visible", and the world point at the middle of the play area */
  private zoomMul = 1;
  private focus = { x: HUT.x, y: HUT.y };
  private pan: { x: number; y: number; fx: number; fy: number; moved: boolean } | null = null;
  private pinch: { dist: number; mul: number; x: number; y: number; fx: number; fy: number } | null = null;
  private clock = 0;
  selectedSlot: number | null = null;
  armedSlot: number | null = null;

  constructor(host: SceneHost) { super('battle'); this.host = host; }

  create() {
    makeTextures(this);
    drawTerrain(this);
    this.add.image(TERRAIN.x, TERRAIN.y, 'terrain').setOrigin(0).setScale(1 / TERRAIN_RES).setDepth(0);
    this.ground = this.add.graphics().setDepth(30);
    SLOTS.forEach((s, i) => {
      this.slotImgs[i] = this.add.image(s.x, s.y + 2, 'slot').setOrigin(...originOf('slot')).setScale(BUILD_SIZE / RES).setDepth(25);
      this.slotLabels[i] = this.add.text(s.x, s.y + 30, '', { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: P.cream, stroke: P.ink, strokeThickness: 5 }).setOrigin(0.5).setDepth(5500);
    });
    this.hutImg = this.add.image(HUT.x - 8, HUT.y + 50, 'hut').setOrigin(...originOf('hut')).setScale(BUILD_SIZE / RES).setDepth(HUT.y + 40);
    for (const [dx, dy] of [[-98, 40], [96, 40]]) {
      this.flames.push(this.add.image(HUT.x + dx, HUT.y + dy - 38, 'glow').setTint(0xffd77a).setDepth(HUT.y + dy - 1));
      this.add.image(HUT.x + dx, HUT.y + dy, 'torch').setOrigin(...originOf('torch')).setScale(BUILD_SIZE / RES).setDepth(HUT.y + dy);
    }
    this.shots = this.add.graphics().setDepth(4900);
    this.bars = this.add.graphics().setDepth(5400);
    this.fxs = new Effects(this, () => this.host.settings);
    for (const kind of ['infantry', 'archer', 'guardian', 'mage'] as TroopKind[])
      this.banners.set(kind, this.add.image(0, 0, `banner_${kind}`).setOrigin(...originOf(`banner_${kind}`)).setVisible(false));

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.pointerDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.pointerMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.pointerUp(p));
    this.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => this.pointerUp(p));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.setZoom(this.zoomMul * (dy > 0 ? 0.9 : 1.1)));
    this.scale.on('resize', () => this.layout());
    this.recentre();
    this.host.onReady(this);
  }

  /** HUD insets converted from CSS pixels to canvas pixels. */
  private insets() {
    const i = this.host.insets();
    return { top: i.top * DPR, bottom: i.bottom * DPR };
  }
  private get homeZoom() {
    const { width, height } = this.scale.gameSize;
    return Math.min(width, height) < 600 * DPR ? 1.35 : 1.1;
  }
  private get fitZoom() {
    const { width, height } = this.scale.gameSize;
    const inset = this.insets();
    return Math.min(width / (WORLD.w - 16), Math.max(120 * DPR, height - inset.top - inset.bottom) / (WORLD.h - 90));
  }

  /** Apply zoom and focus, never letting the view wander off the battlefield. */
  layout() {
    const { width, height } = this.scale.gameSize;
    const inset = this.insets();
    const zoom = this.fitZoom * this.zoomMul;
    const clamp = (v: number, view: number, size: number) =>
      view >= size ? size / 2 : Phaser.Math.Clamp(v, view / 2 - 30, size - view / 2 + 30);
    this.focus.x = clamp(this.focus.x, width / zoom, WORLD.w);
    this.focus.y = clamp(this.focus.y, Math.max(120 * DPR, height - inset.top - inset.bottom) / zoom, WORLD.h);
    const cam = this.cameras.main;
    cam.setZoom(zoom);
    cam.centerOn(this.focus.x, this.focus.y + (inset.bottom - inset.top) / 2 / zoom);
  }
  private setZoom(mul: number) {
    this.zoomMul = Phaser.Math.Clamp(mul, 1, 2.4);
    this.layout();
  }
  recentre(whole = false) {
    this.zoomMul = whole ? 1 : this.homeZoom;
    this.focus = { x: HUT.x, y: HUT.y };
    this.layout();
  }
  toggleOverview() { this.recentre(this.zoomMul > 1.02); }

  reset() {
    for (const v of this.units.values()) { v.sprite.destroy(); v.shadow.destroy();  }
    this.units.clear();
    for (const t of this.towerViews.values()) { t.base.destroy(); t.top?.destroy(); t.level.destroy(); }
    this.towerViews.clear();
    this.fxs?.clear();
    this.laneKey = '';
    this.selectedSlot = this.armedSlot = null;
    this.armed = this.drag = null;
    this.grab = null;
    this.pan = this.pinch = null;
    if (this.fxs) this.recentre();
  }

  // ------------------------------------------------------------ input
  /** Drag a banner to move a squad, drag the ground to look around, pinch to zoom, tap to act. */
  private pointerDown(p: Phaser.Input.Pointer) {
    audio.unlock();
    const a = this.input.pointer1, b = this.input.pointer2;
    if (a.isDown && b.isDown) {
      this.drag = null;
      this.grab = null;
      this.pan = null;
      this.pinch = { dist: Math.max(20 * DPR, Math.hypot(a.x - b.x, a.y - b.y)), mul: this.zoomMul, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, fx: this.focus.x, fy: this.focus.y };
      return;
    }
    const w = this.host.world;
    if (!w) return;
    if (w.phase === 'prep' && !w.pendingTower) {
      const pt = this.cameras.main.getWorldPoint(p.x, p.y);
      let best: TroopKind | null = null, bd = Math.max(46, (30 * DPR) / this.cameras.main.zoom);
      for (const [kind, img] of this.banners) {
        if (!img.visible) continue;
        const d = Math.min(Math.hypot(pt.x - img.x - 12, pt.y - img.y + 38), Math.hypot(pt.x - img.x, pt.y - img.y));
        if (d < bd) { bd = d; best = kind; }
      }
      if (best) { this.drag = best; this.dragged = false; audio.play('click'); return; }
    }
    if (w.phase === 'battle') {
      const pt = this.cameras.main.getWorldPoint(p.x, p.y);
      let best: TroopKind | null = null, bd = Math.max(30, (26 * DPR) / this.cameras.main.zoom);
      for (const t of w.troops) {
        const d = Math.hypot(pt.x - t.x, pt.y - (t.y - 18));
        if (t.alive && d < bd) { bd = d; best = t.kind; }
      }
      if (best) { this.grab = { kind: best, sx: p.x, sy: p.y, x: pt.x, y: pt.y, moved: false }; return; }
    }
    this.pan = { x: p.x, y: p.y, fx: this.focus.x, fy: this.focus.y, moved: false };
  }

  private pointerMove(p: Phaser.Input.Pointer) {
    if (!p.isDown) return;
    const zoom = this.cameras.main.zoom;
    if (this.pinch) {
      const a = this.input.pointer1, b = this.input.pointer2;
      if (!a.isDown || !b.isDown) return;
      this.focus = { x: this.pinch.fx - ((a.x + b.x) / 2 - this.pinch.x) / zoom, y: this.pinch.fy - ((a.y + b.y) / 2 - this.pinch.y) / zoom };
      this.setZoom(this.pinch.mul * (Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.dist));
      return;
    }
    const w = this.host.world;
    if (this.grab) {
      if (!this.grab.moved && Math.hypot(p.x - this.grab.sx, p.y - this.grab.sy) < 12 * DPR) return;
      const pt = this.cameras.main.getWorldPoint(p.x, p.y);
      Object.assign(this.grab, { x: pt.x, y: pt.y, moved: true });
    } else if (this.drag && w) {
      if (!this.dragged && p.getDistance() < 10 * DPR) return; // a tap wobbles; don't nudge the squad
      this.dragged = true;
      const pt = this.cameras.main.getWorldPoint(p.x, p.y);
      w.setRally(this.drag, pt.x, pt.y);
    } else if (this.pan) {
      if (!this.pan.moved && Math.hypot(p.x - this.pan.x, p.y - this.pan.y) < 10 * DPR) return;
      this.pan.moved = true;
      this.focus = { x: this.pan.fx - (p.x - this.pan.x) / zoom, y: this.pan.fy - (p.y - this.pan.y) / zoom };
      this.layout();
    }
  }

  private pointerUp(p: Phaser.Input.Pointer) {
    if (this.pinch) {
      if (!this.input.pointer1.isDown && !this.input.pointer2.isDown) this.pinch = null;
      return;
    }
    if (this.grab) {
      const g = this.grab;
      this.grab = null;
      if (g.moved) this.host.onSquadDrop(g.kind, g.x, g.y);
      else this.host.onTroopTap(g.kind, g.x, g.y);
      return;
    }
    if (this.drag) {
      if (this.dragged) { this.armed = null; this.host.onPrepChanged(); }
      else this.armed = this.armed === this.drag ? null : this.drag;
      this.drag = null;
      return;
    }
    const pan = this.pan;
    this.pan = null;
    const w = this.host.world;
    if (!pan || pan.moved || !w) return;
    const pt = this.cameras.main.getWorldPoint(p.x, p.y);
    if (w.phase === 'battle') { this.host.onGroundTap(pt.x, pt.y); return; }
    if (w.phase !== 'prep') return;
    let slot = -1, sd = Math.max(48, (30 * DPR) / this.cameras.main.zoom);
    SLOTS.forEach((s, i) => {
      const d = Math.hypot(pt.x - s.x, pt.y - (s.y - (w.towerAt(i) ? 30 : 0)));
      if (d < sd) { sd = d; slot = i; }
    });
    if (slot >= 0) { this.armed = null; this.host.onSlotTap(slot); return; }
    this.selectedSlot = this.armedSlot = null;
    if (this.armed) {
      w.setRally(this.armed, pt.x, pt.y);
      this.armed = null;
      audio.play('click');
      this.host.onPrepChanged();
    }
  }

  /** Red arrows at the screen edge point toward enemies you can't currently see. */
  private edgeArrows(w: World) {
    if (w.phase !== 'battle') return;
    const cam = this.cameras.main, inset = this.insets(), z = cam.zoom / DPR;
    const view = cam.worldView;
    const left = view.x + 16 / z, right = view.right - 16 / z, top = view.y + (inset.top / DPR + 18) / z, bottom = view.bottom - (inset.bottom / DPR + 18) / z;
    const marks = new Map<string, { x: number; y: number; angle: number; boss: boolean }>();
    for (const e of w.enemies) {
      if (e.x >= view.x && e.x <= view.right && e.y >= view.y + inset.top / cam.zoom && e.y <= view.bottom - inset.bottom / cam.zoom) continue;
      const x = Phaser.Math.Clamp(e.x, left, right), y = Phaser.Math.Clamp(e.y, top, bottom);
      const key = `${Math.round((x * z) / 90)},${Math.round((y * z) / 90)}`;
      const boss = !!ENEMIES[e.kind].boss;
      if (!marks.has(key) || boss) marks.set(key, { x, y, angle: Math.atan2(e.y - y, e.x - x), boss });
    }
    for (const m of marks.values()) {
      const s = (m.boss ? 18 : 11) / z;
      const at = (a: number, r: number) => [m.x + Math.cos(m.angle + a) * r, m.y + Math.sin(m.angle + a) * r] as const;
      const [x1, y1] = at(0, s), [x2, y2] = at(2.5, s), [x3, y3] = at(-2.5, s);
      this.bars.fillStyle(m.boss ? 0xff7030 : 0xe04838, 0.95).fillTriangle(x1, y1, x2, y2, x3, y3);
      this.bars.lineStyle(2 / z, 0x1a0806, 0.9).strokeTriangle(x1, y1, x2, y2, x3, y3);
    }
  }

  // ------------------------------------------------------------ frame
  override update(_: number, deltaMs: number) {
    const real = Math.min(0.05, deltaMs / 1000);
    const { alpha, live } = this.host.tick(real);
    const w = this.host.world;
    const dt = live ? real : 0;
    this.clock += dt;
    this.ambient();
    if (!w) { this.bars.clear(); this.shots.clear(); this.ground.clear(); return; }
    for (const f of w.fx) this.consume(f);
    w.fx.length = 0;
    this.bars.clear();
    this.syncUnits(w, alpha);
    this.syncTowers(w);
    this.syncPrep(w);
    this.drawShots(w, alpha);
    this.drawGround(w);
    this.edgeArrows(w);
    this.fxs.update(dt);
    const hurt = w.baseHp / w.baseMaxHp;
    this.hutImg.setTint(hurt < 0.3 ? 0xffb0a0 : 0xffffff);
    if (dt && hurt < 0.6 && Math.random() < (0.6 - hurt) * 0.5)
      this.fxs.spawn('soft', HUT.x + (Math.random() - 0.5) * 70, HUT.y - 50, { vy: -40, life: 1.6, s0: 0.2, s1: 0.8, tint: 0x222222, a0: 0.6 });
  }

  private ambient() {
    const t = this.time.now / 1000;
    this.flames.forEach((f, i) => f.setScale(0.19 * (1 + Math.sin(t * 9 + i * 2) * 0.08)).setAlpha(0.35));
  }

  private syncUnits(w: World, alpha: number) {
    const seen = new Set<number>();
    const one = (u: Troop | Enemy) => {
      seen.add(u.id);
      const enemy = u.side === 'enemy';
      const champion = !enemy && (u as Troop).champion;
      let v = this.units.get(u.id);
      if (!v) {
        const key = enemy ? `enemy_${u.kind}` : champion ? 'troop_champion' : `troop_${u.kind}`;
        const shadow = this.add.image(u.x, u.y, 'shadow').setOrigin(...originOf('shadow')).setDepth(35);
        const sprite = this.add.image(u.x, u.y, key).setOrigin(...originOf(key));
        v = { sprite, shadow, phase: Math.random() * 6 };
        this.units.set(u.id, v);
      }
      const x = u.px + (u.x - u.px) * alpha, y = u.py + (u.y - u.py) * alpha;
      const frozen = enemy && (u as Enemy).frozenUntil > w.time;
      const slowed = enemy && (u as Enemy).slowUntil > w.time;
      const burning = enemy && (u as Enemy).burnUntil > w.time;
      const bob = u.moving && !frozen ? Math.abs(Math.sin(this.clock * (u.kind === 'brute' ? 6 : 11) + v.phase)) : 0;
      const idle = !u.moving && !frozen ? Math.sin(this.clock * 2.2 + v.phase) * 0.015 : 0;
      const lunge = u.swing * u.facing * 7;
      const base = (UNIT_SIZE / RES) * (champion ? 1.5 : 1);
      v.sprite.setPosition(x + lunge, y + 6 - bob * 4).setDepth(y + 100)
        .setScale(base * u.facing * (1 + u.swing * 0.08), base * (1 + idle - u.swing * 0.05))
        .setRotation(u.moving ? Math.sin(this.clock * 11 + v.phase) * 0.05 : u.swing * u.facing * 0.12);
      if (u.flash > 0 && this.host.settings.flashes) v.sprite.setTintFill(0xfff2e0);
      else {
        v.sprite.clearTint();
        if (frozen) v.sprite.setTint(0x80d0ff);
        else if (burning) v.sprite.setTint(0xffa878);
        else if (slowed) v.sprite.setTint(0xb8e0ff);
        else if (!enemy && (u as Troop).summonUntil) v.sprite.setTint(0x9affd8).setAlpha(0.75);
        else if (!enemy && (u as Troop).phoenix) v.sprite.setTint(0xffc078);
        else if (enemy && (u as Enemy).enraged) v.sprite.setTint(0xff8070);
      }
      v.shadow.setPosition(x, y + 4).setScale((u.r / 11) * (UNIT_SIZE / RES));
      if (burning && Math.random() < 0.12) this.fxs.spawn('p_spark', x + (Math.random() - 0.5) * u.r, y - u.r, { vy: -50, life: 0.4, s0: 0.5, s1: 0.1, tint: 0xff8a30, add: true });
      const boss = enemy && ENEMIES[(u as Enemy).kind].boss;
      if (u.hp < u.maxHp && !boss) {
        const width = Math.max(20, u.r * 2), top = y - u.r * (enemy ? 3.2 : 4.3) - (u.kind === 'brute' ? 18 : 4);
        this.bars.fillStyle(0x2e2733, 1).fillRect(x - width / 2 - 2, top - 2, width + 4, 8);
        this.bars.fillStyle(enemy ? 0xd5533f : 0x6fa8ee, 1).fillRect(x - width / 2, top, width * Math.max(0, u.hp / u.maxHp), 4);
      }
      if (boss) {
        const e = u as Enemy, top = y - e.r * 3.6;
        this.bars.fillStyle(0x2e2733, 1).fillRect(x - 72, top - 2, 144, 13);
        this.bars.fillStyle(e.enraged ? 0xd5533f : 0xe6b24a, 1).fillRect(x - 70, top, 140 * Math.max(0, e.hp / e.maxHp), 9);
      }
    };
    for (const t of w.troops) if (t.alive) one(t);
    for (const e of w.enemies) if (e.alive) one(e);
    for (const [id, v] of this.units) {
      if (seen.has(id)) continue;
      v.sprite.destroy(); v.shadow.destroy();
      this.units.delete(id);
    }
  }

  private syncTowers(w: World) {
    const seen = new Set<number>();
    for (const t of w.towers) {
      seen.add(t.id);
      const slot = SLOTS[t.slot];
      let v = this.towerViews.get(t.id);
      if (v && v.kind !== t.kind) { v.base.destroy(); v.top?.destroy(); v.level.destroy(); v = undefined; }
      if (!v) {
        const key = towerKey(t.kind);
        const base = this.add.image(0, 0, key).setOrigin(...originOf(key));
        const head = `turret_${t.kind}`;
        const top = t.kind === 'arrow' || t.kind === 'cannon' ? this.add.image(0, 0, head).setOrigin(...originOf(head)) : undefined;
        const level = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: P.gold, stroke: P.ink, strokeThickness: 5 }).setOrigin(0.5);
        v = { base, top, level, kind: t.kind };
        this.towerViews.set(t.id, v);
        this.fxs.ring(slot.x, slot.y, 60, 0xffe0a0, 0.5);
        this.fxs.burst(slot.x, slot.y, 14, 0xb8a888, 110);
      }
      const grow = 1 + (t.level - 1) * 0.07;
      const size = (BUILD_SIZE / RES) * grow;
      v.base.setPosition(slot.x, slot.y + 4).setDepth(slot.y + 100).setScale(size, size * (1 - t.recoil * 0.04));
      const headY = slot.y + 4 - (t.kind === 'cannon' ? 37 : t.kind === 'arrow' ? 46 : 69) * BUILD_SIZE * grow;
      v.top?.setPosition(slot.x - Math.cos(t.aim) * t.recoil * 6, headY - Math.sin(t.aim) * t.recoil * 4).setRotation(t.aim).setScale(size).setDepth(slot.y + 101);
      v.level.setText('◆'.repeat(t.level > 1 ? t.level : 0)).setPosition(slot.x, slot.y + 20).setDepth(slot.y + 102);
      if (!v.top) {
        const color = t.kind === 'frost' ? 0x80d8ff : 0xb8a0ff;
        if (Math.random() < 0.08) this.fxs.spawn('p_spark', slot.x + (Math.random() - 0.5) * 30, headY - 14, { vy: -16, life: 0.8, s0: 0.45, s1: 0.1, tint: color, add: true });
      }
      if (t.buffs.some((b) => b.until > w.time) && Math.random() < 0.1) this.fxs.spawn('p_spark', slot.x + (Math.random() - 0.5) * 40, slot.y, { vy: -60, life: 0.6, s0: 0.5, tint: 0xffd060, add: true });
    }
    for (const [id, v] of this.towerViews) if (!seen.has(id)) { v.base.destroy(); v.top?.destroy(); v.level.destroy(); this.towerViews.delete(id); }
  }

  private syncPrep(w: World) {
    const prep = w.phase === 'prep';
    const pulse = 0.5 + Math.sin(this.time.now / 180) * 0.5;
    SLOTS.forEach((_, i) => {
      const occupied = !!w.towerAt(i);
      const img = this.slotImgs[i].setVisible(!occupied || prep);
      const action = prep && w.pendingTower ? w.placementAction(i) : null;
      const sel = prep && this.selectedSlot !== null;
      img.setAlpha(action ? 0.8 + pulse * 0.2 : prep ? 1 : 0.7).setScale((BUILD_SIZE / RES) * (action ? 1.1 + pulse * 0.08 : 1));
      if (action) img.setTint(action === 'build' ? 0xffe08a : action === 'upgrade' ? 0x9affa0 : 0xffa070);
      else if (sel) img.setTint(i === this.selectedSlot ? 0xffffff : 0xa0c8ff);
      else img.clearTint();
      const label = action === 'build' ? 'BUILD' : action === 'upgrade' ? `UPGRADE ${w.towerAt(i)!.level}→${w.towerAt(i)!.level + 1}`
        : action === 'replace' ? (this.armedSlot === i ? 'TAP TO CONFIRM' : 'REPLACE') : sel && i === this.selectedSlot ? 'MOVE TO…' : '';
      this.slotLabels[i].setText(label).setScale(Math.max(1, (0.6 * DPR) / this.cameras.main.zoom));
    });
    for (const [kind, img] of this.banners) {
      const has = w.roster.some((r) => r.kind === kind);
      img.setVisible(prep && has);
      if (img.visible) {
        const r = w.rally[kind];
        const held = this.drag === kind || this.armed === kind;
        img.setPosition(r.x, r.y - (held ? 16 : 0)).setDepth(r.y + 200).setScale((held ? 1.75 : 1.45) / RES);
      }
    }
    const key = prep ? `${w.wave}` : '';
    if (key !== this.laneKey) {
      this.laneKey = key;
      this.laneMarks.forEach((m) => m.destroy());
      this.laneMarks = prep ? w.plan.lanes.map((l) => this.laneMarker(l)) : [];
    }
    // Markers slide along the screen edge, so the warning is visible wherever you are looking.
    const cam = this.cameras.main, z = cam.zoom, view = cam.worldView, inset = this.insets();
    const size = Math.max(0.6, (0.72 * DPR) / z);
    this.laneMarks.forEach((m) => {
      const halfW = (m.getData('w') / 2) * size + 6 / z, halfH = 34 * size;
      m.setScale(size * (1 + pulse * 0.04)).setPosition(
        Phaser.Math.Clamp(m.getData('x'), view.x + halfW, view.right - halfW),
        Phaser.Math.Clamp(m.getData('y'), view.y + (inset.top + 4) / z + halfH, view.bottom - (inset.bottom + 40) / z - halfH));
    });
  }

  private laneMarker(l: World['plan']['lanes'][number]) {
    const s = SPAWNS[l.lane];
    const boss = l.kinds.some((k) => ENEMIES[k].boss);
    const names = l.kinds.map((k) => ENEMIES[k].name).join(' · ');
    const title = this.add.text(0, -12, `⚔ ${l.count + (boss ? 1 : 0)}${boss ? '  BOSS' : ''}`, { fontFamily: FONT, fontSize: '25px', fontStyle: 'bold', color: boss ? P.gold : P.cream }).setOrigin(0.5);
    const sub = this.add.text(0, 15, names, { fontFamily: FONT, fontSize: '17px', color: P.bone }).setOrigin(0.5);
    const width = Math.max(title.width, sub.width) + 30;
    const bg = this.add.graphics().fillStyle(0x2e2733, 0.96).fillRoundedRect(-width / 2, -31, width, 62, 14).lineStyle(4, boss ? 0xe6b24a : 0xa8433f, 1).strokeRoundedRect(-width / 2, -31, width, 62, 14);
    return this.add.container(0, 0, [bg, title, sub]).setDepth(5600)
      .setData({ x: (s.x1 + s.x2) / 2, y: (s.y1 + s.y2) / 2, w: width });
  }

  private drawShots(w: World, alpha: number) {
    const g = this.shots.clear();
    let i = 0;
    for (const p of w.projectiles) {
      const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha;
      const angle = Math.atan2(p.ty - p.y, p.tx - p.x);
      let img = this.shotImgs[i];
      if (!img) img = this.shotImgs[i] = this.add.image(0, 0, 'p_arrow').setDepth(4950);
      img.setTexture(`p_${p.look}`).setPosition(x, y).setRotation(angle).setScale(p.look === 'arrow' ? 0.7 : 0.75).setVisible(true);
      const color = p.look === 'orb' ? 0xd5734a : p.look === 'shard' ? 0x4e84c4 : p.look === 'hex' ? 0xc6f24e : 0xf2e7cb;
      const len = p.look === 'arrow' ? 26 : 30;
      g.lineStyle(p.look === 'arrow' ? 3 : 7, color, 0.45).lineBetween(x - Math.cos(angle) * len, y - Math.sin(angle) * len, x, y);
      i++;
    }
    for (; i < this.shotImgs.length; i++) this.shotImgs[i].setVisible(false);
  }

  private drawGround(w: World) {
    const g = this.ground.clear();
    for (const t of w.telegraphs) {
      if (t.t < 0) continue;
      const k = t.t / t.dur;
      g.fillStyle(0xd83820, 0.16).fillEllipse(t.x, t.y, t.r * 2, t.r * 1.5);
      g.fillStyle(0xff5030, 0.3).fillEllipse(t.x, t.y, t.r * 2 * k, t.r * 1.5 * k);
      g.lineStyle(3, 0xff6a40, 0.9).strokeEllipse(t.x, t.y, t.r * 2, t.r * 1.5);
    }
    if (w.phase === 'battle') {
      const sel = this.host.selection;
      const posts = new Map<string, { x: number; y: number }>();
      for (const t of w.troops) {
        if (!t.alive) continue;
        if (t.order) posts.set(`${t.order.gx},${t.order.gy}`, { x: t.order.gx, y: t.order.gy });
        if (sel === 'all' || sel === t.kind) g.lineStyle(3, 0xf2e7cb, 0.95).strokeEllipse(t.x, t.y + 6, t.r * 2.6, t.r * 1.5);
      }
      const grab = this.grab;
      if (grab?.moved) {
        // an arrow from the squad to the finger, so you can see what you are moving
        const squad = w.troops.filter((t) => t.alive && t.kind === grab.kind);
        if (squad.length) {
          const cx = squad.reduce((a, t) => a + t.x, 0) / squad.length, cy = squad.reduce((a, t) => a + t.y, 0) / squad.length;
          g.lineStyle(8, 0x2e2733, 0.5).lineBetween(cx, cy, grab.x, grab.y);
          g.lineStyle(4, 0xf2e7cb, 1).lineBetween(cx, cy, grab.x, grab.y);
        }
        g.lineStyle(4, 0xf2e7cb, 1).strokeEllipse(grab.x, grab.y, 110, 74);
      }
      for (const p of posts.values()) {
        g.fillStyle(0x4e84c4, 0.18).fillEllipse(p.x, p.y, 96, 64);
        g.lineStyle(3, 0x2e507f, 0.9).strokeEllipse(p.x, p.y, 96, 64);
      }
    }
    if (w.phase === 'prep') {
      for (const [kind, img] of this.banners) {
        if (!img.visible) continue;
        const r = w.rally[kind];
        g.lineStyle(2, TROOP_TINT[kind], this.drag === kind || this.armed === kind ? 1 : 0.4).strokeEllipse(r.x, r.y, 96, 64);
      }
      if (this.selectedSlot !== null) {
        const t = w.towerAt(this.selectedSlot);
        if (t) {
          const range = w.statsOf(t).stats.range;
          g.lineStyle(2, 0xffe0a0, 0.6).strokeCircle(SLOTS[t.slot].x, SLOTS[t.slot].y, range);
          g.fillStyle(0xffe0a0, 0.06).fillCircle(SLOTS[t.slot].x, SLOTS[t.slot].y, range);
        }
      }
    }
  }

  private shake(intensity: number, ms = 140) {
    if (this.host.settings.shake) this.cameras.main.shake(ms, intensity, false);
  }

  private consume(f: Fx) {
    const x = this.fxs;
    switch (f.t) {
      case 'shoot':
        if (f.look === 'ball') { audio.play('cannon'); x.flash(f.x, f.y, 70, 0xffa040); x.burst(f.x, f.y, 4, 0x777770, 60); }
        else if (f.look === 'zap') { audio.play('zap'); x.flash(f.x, f.y, 70, 0xa090ff); }
        else if (f.look === 'shard') { audio.play('frost'); x.flash(f.x, f.y, 40, 0x80d0ff); }
        else { audio.play('arrow'); if (f.tower) x.flash(f.x, f.y, 24, 0xffd890, 0.1, 0.5); }
        break;
      case 'slash':
        audio.play('slash');
        x.spawn('slash', f.x, f.y, { angle: Phaser.Math.RadToDeg(f.angle) - 40, spin: 500, life: 0.13, s0: f.big ? 1.1 : 0.5, s1: f.big ? 1.5 : 0.75, tint: f.big ? 0xffd070 : 0xf0f6ff, add: true, a0: 0.8 });
        break;
      case 'hit': {
        audio.play('thud');
        const c = { physical: 0xf0e0c0, explosive: 0xffa040, fire: 0xff8030, frost: 0x90e0ff, lightning: 0xc0b0ff }[f.type];
        x.burst(f.x, f.y, 3, c, 70, f.type !== 'physical', 0.6);
        break;
      }
      case 'num':
        if (f.hostile) x.number(f.x, f.y, `${Math.round(f.v)}`, '#ff9c8a', 18);
        else if (f.crit) { x.number(f.x, f.y - 6, `${Math.round(f.v)}!`, '#ffd77a', 34); x.flash(f.x, f.y + 14, 56, 0xffe070, 0.14, 0.7); }
        else if (f.v >= 12) x.number(f.x, f.y, `${Math.round(f.v)}`, '#f4ead4', Math.min(28, 18 + f.v / 30));
        break;
      case 'death': {
        audio.play('death');
        const tint = f.friendly ? 0x4e84c4 : f.kind === 'swarm' ? 0x2e2733 : 0x56405c;
        x.burst(f.x, f.y - 12, f.boss ? 60 : f.kind === 'brute' ? 18 : 7, tint, f.boss ? 240 : 100, false, f.boss ? 2 : 1);
        const key = f.friendly ? `troop_${f.kind}` : `enemy_${f.kind}`;
        x.spawn(key, f.x, f.y - 22, { life: f.boss ? 1.4 : 0.5, s0: UNIT_SIZE / RES, s1: (UNIT_SIZE / RES) * 0.7, angle: Math.random() < 0.5 ? -20 : 20, spin: (Math.random() - 0.5) * 220, vy: -20, g: 120, tint: f.friendly ? 0x8090b0 : 0x707060, a0: 0.8, depth: f.y + 90 });
        if (!f.friendly && Math.random() < 0.6) x.spawn('soft', f.x, f.y + 4, { s0: f.boss ? 1.4 : 0.22, life: 4, tint: 0x14100a, a0: 0.45, depth: 21 });
        if (f.boss) { this.shake(0.012, 500); x.flash(f.x, f.y - 20, 420, 0xfff0c0, 0.6); x.ring(f.x, f.y, 220, 0xffe0a0, 0.8); this.host.hitStop(0.22); audio.play('boom'); }
        break;
      }
      case 'explode': {
        const c = { physical: 0xf0e0c0, explosive: 0xff9a30, fire: 0xff6a20, frost: 0x80d8ff, lightning: 0xb0a0ff }[f.type];
        audio.play(f.type === 'frost' ? 'frost' : 'boom');
        x.flash(f.x, f.y - 8, f.r * 2.6, c, 0.22);
        x.ring(f.x, f.y, f.r, c);
        x.burst(f.x, f.y - 6, Math.min(16, f.r / 6), c, 150, true);
        if (f.type !== 'frost') x.scorch(f.x, f.y, f.r * 0.8);
        for (let i = 0; i < 3 * this.host.settings.particles; i++) x.spawn('soft', f.x + (Math.random() - 0.5) * f.r, f.y - 10, { vy: -34, life: 0.8, s0: 0.2, s1: f.r / 100, tint: f.type === 'frost' ? 0xbfe8ff : 0x3a3028, a0: 0.55 });
        if (f.r > 80) this.shake(0.0035, 120);
        break;
      }
      case 'arc': audio.play('zap'); x.arc(f.pts); for (let i = 2; i < f.pts.length; i += 2) x.flash(f.pts[i], f.pts[i + 1], 44, 0xa8b8ff, 0.14); break;
      case 'bolt': audio.play('zap'); x.arc([f.x + 30, f.y - 260, f.x - 10, f.y - 130, f.x, f.y - 8], 0xd0c0ff); x.flash(f.x, f.y - 8, 90, 0xc0b0ff); x.ring(f.x, f.y, 34, 0xc0b0ff, 0.25); break;
      case 'meteor':
        x.ring(f.x, f.y, f.r, 0xff7030, 0.55);
        x.spawn('p_orb', f.x + 160, f.y - 340, { vx: -290, vy: 620, life: 0.55, s0: 2.4, add: true });
        break;
      case 'heal': x.spawn('p_spark', f.x, f.y - 24, { vy: -34, life: 0.6, s0: 0.9, s1: 0.2, tint: 0x80ff90, add: true }); break;
      case 'resurrect': audio.play('resurrect'); x.flash(f.x, f.y - 20, 130, 0xffc850, 0.45); x.ring(f.x, f.y, 42, 0xffd060, 0.5); for (let i = 0; i < 9; i++) x.spawn('p_spark', f.x + (Math.random() - 0.5) * 30, f.y, { vy: -90 - Math.random() * 60, life: 0.7, s0: 0.6, tint: 0xffd870, add: true }); break;
      case 'summon': x.flash(f.x, f.y - 14, 60, 0x70ffc0, 0.3); x.ring(f.x, f.y, 24, 0x80ffd0, 0.3); break;
      case 'freeze': audio.play('frost'); x.burst(f.x, f.y - 14, 6, 0xc8f0ff, 60, true, 0.8); x.ring(f.x, f.y, 22, 0x90e0ff, 0.3); break;
      case 'baseHit': audio.play('base'); x.burst((f.x + HUT.x) / 2, (f.y + HUT.y) / 2, 5, 0xc0a070, 90); if (f.big) this.shake(0.005); break;
      case 'slam': audio.play('boom'); x.ring(f.x, f.y, f.r, 0xff8050, 0.45); x.burst(f.x, f.y, 20, 0x8a7458, 200); x.scorch(f.x, f.y, f.r * 0.7); this.shake(0.008, 260); this.host.hitStop(0.06); break;
      case 'enrage': audio.play('horn'); x.flash(f.x, f.y - 40, 300, 0xff3020, 0.7); this.shake(0.006, 300); break;
      case 'boss': audio.play('horn'); this.shake(0.004, 400); break;
    }
  }
}

