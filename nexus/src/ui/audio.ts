/* Tiny synthesized sound effects. No assets. */
let ctx: AudioContext | null = null;
let muted = false;
let last: Record<string, number> = {};
export const setMuted = (m: boolean) => { muted = m; };
export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || (window as any).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* audio is optional */ }
}
export function sfx(kind: 'tap' | 'buy' | 'hit' | 'crit' | 'zap' | 'win' | 'lose' | 'wire') {
  if (muted || !ctx) return;
  const now = ctx.currentTime;
  if (now - (last[kind] ?? -1) < 0.07) return;
  last[kind] = now;
  const spec = { tap: [420, 420, 0.03, 'sine', 0.04], buy: [520, 880, 0.12, 'triangle', 0.07], hit: [160, 70, 0.07, 'square', 0.02],
    crit: [700, 180, 0.14, 'sawtooth', 0.04], zap: [1400, 200, 0.12, 'sawtooth', 0.03], win: [440, 1320, 0.5, 'triangle', 0.08],
    lose: [300, 80, 0.6, 'sawtooth', 0.06], wire: [660, 990, 0.1, 'sine', 0.06] } as const;
  const [f0, f1, dur, type, vol] = spec[kind];
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type as OscillatorType;
  o.frequency.setValueAtTime(f0, now);
  o.frequency.exponentialRampToValueAtTime(f1, now + dur);
  g.gain.setValueAtTime(vol, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(g).connect(ctx.destination);
  o.start(now);
  o.stop(now + dur);
}
