// Math, seeded RNG, event bus and save data.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
export const angApproach = (a, b, step) => {
  const d = angDiff(a, b);
  return Math.abs(d) <= step ? b : a + Math.sign(d) * step;
};
export const approach = (v, target, step) =>
  v < target ? Math.min(v + step, target) : Math.max(v - step, target);
// frame-rate independent exponential smoothing factor
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + next() * (hi - lo);
  next.int = (lo, hi) => Math.floor(lo + next() * (hi - lo + 1));
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.chance = (p) => next() < p;
  next.shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  return next;
}

// Event bus used by abilities and upgrades. Depth and per-frame budgets stop
// runaway chains while still allowing long deliberate combos.
export class Bus {
  constructor() {
    this.map = new Map();
    this.depth = 0;
    this.budget = 0;
    this.maxDepth = 4;
    this.maxPerFrame = 80;
    this.log = [];
    this.dropped = 0;
  }
  on(name, fn) {
    if (!this.map.has(name)) this.map.set(name, []);
    this.map.get(name).push(fn);
  }
  clear() {
    this.map.clear();
    this.log.length = 0;
  }
  frame() {
    this.budget = 0;
  }
  emit(name, data = {}) {
    const list = this.map.get(name);
    if (!list) return;
    if (this.depth >= this.maxDepth || this.budget >= this.maxPerFrame) {
      this.dropped++;
      return;
    }
    this.budget++;
    this.depth++;
    this.log.push(name);
    if (this.log.length > 12) this.log.shift();
    for (const fn of list) fn(data);
    this.depth--;
  }
}

const KEY = 'shadow-reaper-save-v1';
export const defaultSave = () => ({
  version: 1,
  essence: 0,
  weapons: ['daggers'],
  skins: ['umbral'],
  skin: 'umbral',
  weapon: 'daggers',
  ability: 'blossom',
  skillsV2: true,
  seenAbilities: ['step', 'dagger', 'clone'],
  achievements: [],
  stats: {
    runs: 0, wins: 0, missions: 0, kills: 0, assassinations: 0, bosses: 0,
    ghosts: 0, deaths: 0, bestDepth: 0, bestEndless: 0, fastestMission: 0, playTime: 0,
  },
  records: {},
  goals: [],
  trail: 'gold',
  trails: ['gold'],
  settings: {
    vibrate: true,
    music: 0.5, sfx: 0.8, shake: 1, flashes: true, quality: 'high',
    joy: 1, btnScale: 1, btnLift: 0, assist: true, damageNumbers: true,
  },
  run: null,
  tutorialSeen: false,
});

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSave() {
  const base = defaultSave();
  try {
    const raw = storage()?.getItem(KEY);
    if (!raw) return base;
    const data = JSON.parse(raw);
    return {
      ...base,
      ...data,
      // saves from before Death Blossom start on it once
      ability: data.skillsV2 ? data.ability ?? base.ability : base.ability,
      skillsV2: true,
      stats: { ...base.stats, ...data.stats },
      settings: { ...base.settings, ...data.settings },
    };
  } catch {
    return base;
  }
}

export function writeSave(save) {
  try {
    storage()?.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
