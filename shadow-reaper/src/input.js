// Keyboard, mouse and multi-touch input merged into one intent state.
import { clamp } from './core.js';

const KEYMAP = {
  KeyJ: 'attack', Space: 'dodge', KeyQ: 'step', ShiftLeft: 'step', ShiftRight: 'step', KeyE: 'interact', KeyF: 'interact',
  KeyR: 'ability', KeyK: 'dagger', KeyC: 'crouch', ControlLeft: 'crouch', Tab: 'cycle', KeyX: 'cycle', KeyV: 'chainslash', KeyB: 'ult2', KeyN: 'ult3', Escape: 'pause', KeyP: 'pause',
  Backquote: 'debug',
};
const AIMED = new Set(['step', 'dagger']);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.down = {};
    this.pressedAt = {};
    this.releasedQ = {};
    this.mouse = { x: 0, y: 0, moved: false };
    this.stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
    this.touchAim = null; // {button, x, y} while dragging an aimed button
    this.touch = false;
    this.sens = 1;
    addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      this.keys.add(e.code);
      if (!e.repeat && KEYMAP[e.code]) this.press(KEYMAP[e.code]);
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      const b = KEYMAP[e.code];
      if (b) this.release(b);
    });
    addEventListener('blur', () => {
      this.keys.clear();
      this.down = {};
      this.stick.id = null;
      this.stick.x = this.stick.y = 0;
      this.touchAim = null;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.moved = true;
      this.touch = false;
    });
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.press(e.button === 2 ? 'step' : e.button === 1 ? 'dagger' : 'attack');
    });
    addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.release(e.button === 2 ? 'step' : e.button === 1 ? 'dagger' : 'attack');
    });
  }

  press(name) {
    if (this.down[name]) return;
    this.down[name] = true;
    this.pressedAt[name] = performance.now();
    this.pressQ ??= {};
    this.pressQ[name] = performance.now();
  }

  release(name) {
    if (!this.down[name]) return;
    this.down[name] = false;
    this.releasedQ[name] = { held: (performance.now() - this.pressedAt[name]) / 1000, at: performance.now() };
  }

  // buffered press: true once if pressed within the last `ms`
  take(name, ms = 180) {
    const t = this.pressQ?.[name];
    if (t && performance.now() - t <= ms) {
      delete this.pressQ[name];
      return true;
    }
    return false;
  }

  takeRelease(name) {
    const r = this.releasedQ[name];
    if (r && performance.now() - r.at < 200) {
      delete this.releasedQ[name];
      return r;
    }
    return null;
  }

  held(name) {
    return this.down[name] ? (performance.now() - this.pressedAt[name]) / 1000 : 0;
  }

  flush() {
    this.pressQ = {};
    this.releasedQ = {};
    this.down = {};
  }

  moveVector() {
    let x = 0;
    let y = 0;
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
    if (x || y) {
      const l = Math.hypot(x, y);
      return { x: x / l, y: y / l };
    }
    return { x: this.stick.x, y: this.stick.y };
  }

  // floating joystick on the left half, action buttons on the right
  bindTouch(zone, knobBase, knob, buttons) {
    const R = 56;
    const set = (e) => {
      const dx = e.clientX - this.stick.ox;
      const dy = e.clientY - this.stick.oy;
      const d = Math.hypot(dx, dy);
      const k = d > 0 ? clamp(((d / R) * this.sens - 0.12) / 0.88, 0, 1) / d : 0;
      this.stick.x = dx * k;
      this.stick.y = dy * k;
      const c = d > R ? R / d : 1;
      knob.style.transform = `translate(${dx * c}px, ${dy * c}px)`;
    };
    zone.addEventListener('pointerdown', (e) => {
      if (this.stick.id !== null) return;
      e.preventDefault();
      this.touch = e.pointerType !== 'mouse';
      this.stick.id = e.pointerId;
      this.stick.ox = e.clientX;
      this.stick.oy = e.clientY;
      knobBase.style.left = e.clientX + 'px';
      knobBase.style.top = e.clientY + 'px';
      knobBase.classList.add('on');
      try { zone.setPointerCapture(e.pointerId); } catch {}
      set(e);
    });
    zone.addEventListener('pointermove', (e) => e.pointerId === this.stick.id && set(e));
    const end = (e) => {
      if (e.pointerId !== this.stick.id) return;
      this.stick.id = null;
      this.stick.x = this.stick.y = 0;
      knob.style.transform = '';
      knobBase.classList.remove('on');
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);

    for (const el of buttons) {
      const name = el.dataset.b;
      let id = null;
      let sx = 0;
      let sy = 0;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.touch = e.pointerType !== 'mouse';
        id = e.pointerId;
        sx = e.clientX;
        sy = e.clientY;
        try { el.setPointerCapture(id); } catch {}
        el.classList.add('held');
        this.press(name);
      });
      el.addEventListener('pointermove', (e) => {
        if (e.pointerId !== id || !AIMED.has(name)) return;
        const dx = e.clientX - sx;
        const dy = e.clientY - sy;
        this.touchAim = Math.hypot(dx, dy) > 14 ? { button: name, x: dx / 80, y: dy / 80 } : null;
      });
      const up = (e) => {
        if (e.pointerId !== id) return;
        id = null;
        el.classList.remove('held');
        this.release(name);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    }
  }
}
