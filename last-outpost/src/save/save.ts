import type { SaveData } from '../sim/world';

export interface Settings { music: number; sfx: number; shake: boolean; flashes: boolean; numbers: boolean; particles: number }
export interface RunRecord {
  date: number; won: boolean; endless: boolean; wave: number; kills: number; damage: number;
  seed: number; cards: string[]; topPerk?: string; chain: number; crit: number; time: number;
}
export interface Bests { wave: number; kills: number; damage: number; crit: number; chain: number; wins: number; runs: number }

const DEFAULT_SETTINGS: Settings = { music: 0.5, sfx: 0.7, shake: true, flashes: true, numbers: true, particles: 1 };
const ZERO: Bests = { wave: 0, kills: 0, damage: 0, crit: 0, chain: 0, wins: 0, runs: 0 };

const memory = new Map<string, string>();
function read<T>(key: string, fallback: T): T {
  try {
    const raw = globalThis.localStorage?.getItem(key) ?? memory.get(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
function write(key: string, value: unknown) {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try { globalThis.localStorage?.setItem(key, raw); } catch { /* private mode or quota: keep in memory */ }
}
function remove(key: string) {
  memory.delete(key);
  try { globalThis.localStorage?.removeItem(key); } catch { /* ignore */ }
}

export const store = {
  settings: (): Settings => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>('lo.settings', {}) }),
  saveSettings: (s: Settings) => write('lo.settings', s),
  run: (): SaveData | null => { const d = read<SaveData | null>('lo.run', null); return d?.v === 1 ? d : null; },
  saveRun: (d: SaveData) => write('lo.run', d),
  clearRun: () => remove('lo.run'),
  history: (): RunRecord[] => read<RunRecord[]>('lo.history', []),
  bests: (): Bests => ({ ...ZERO, ...read<Partial<Bests>>('lo.bests', {}) }),
  discovered: (): string[] => read<string[]>('lo.seen', []),
  discover(ids: string[]) {
    const set = new Set(this.discovered());
    const before = set.size;
    ids.forEach((i) => set.add(i));
    if (set.size !== before) write('lo.seen', [...set]);
  },
  record(r: RunRecord): string[] {
    write('lo.history', [r, ...this.history()].slice(0, 25));
    const b = this.bests();
    const beaten: string[] = [];
    for (const k of ['wave', 'kills', 'damage', 'crit', 'chain'] as const) {
      if (r[k] > b[k]) { if (b.runs) beaten.push(k); b[k] = r[k]; }
    }
    b.runs++; if (r.won) b.wins++;
    write('lo.bests', b);
    return beaten;
  },
};
