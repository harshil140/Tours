/** All sound is synthesised at runtime. No audio files. */
let ctx: AudioContext | null = null, master: GainNode, music: GainNode, noise: AudioBuffer, timer: any = null
let vol = .6, mvol = .3, last: Record<string, number> = {}
export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return }
  try {
    ctx = new AudioContext(); master = ctx.createGain(); music = ctx.createGain()
    const comp = ctx.createDynamicsCompressor(); master.connect(comp); music.connect(comp); comp.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    volume(vol, mvol); loop()
  } catch { ctx = null }
}
export function volume(s: number, m: number) { vol = s; mvol = m; if (ctx) { master.gain.value = s; music.gain.value = m * .5 } }
function tone(f: number, dur: number, type: OscillatorType = 'triangle', g = .2, to = f, at = 0, out: AudioNode = master) {
  const t = ctx!.currentTime + at, o = ctx!.createOscillator(), a = ctx!.createGain()
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur)
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0008, t + dur)
  o.connect(a).connect(out); o.start(t); o.stop(t + dur + .02)
}
function hiss(dur: number, f: number, g = .2, to = f, q = 1, type: BiquadFilterType = 'bandpass') {
  const t = ctx!.currentTime, s = ctx!.createBufferSource(), b = ctx!.createBiquadFilter(), a = ctx!.createGain()
  s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur)
  a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b).connect(a).connect(master); s.start(t, Math.random() * .5, dur + .05)
}
const FX: Record<string, () => void> = {
  tap: () => tone(520, .05, 'triangle', .08, 420), pick: () => tone(330, .07, 'triangle', .12, 440), drop: () => { tone(180, .09, 'sine', .3, 90); hiss(.05, 900, .1) },
  buy: () => { tone(1250, .09, 'triangle', .14); tone(1880, .16, 'triangle', .12, 1880, .06) }, sell: () => { tone(1500, .08, 'triangle', .12); tone(1000, .14, 'triangle', .12, 1000, .06) }, no: () => tone(150, .16, 'square', .07, 110),
  reroll: () => { for (let i = 0; i < 4; i++) tone(500 + Math.random() * 500, .05, 'square', .04, 300, i * .045) }, up: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .18, 'triangle', .12, f, i * .06)), fuse: () => { hiss(.5, 300, .25, 3000, 2); [262, 330, 392, 523].forEach((f, i) => tone(f, .5, 'sine', .1, f * 1.01, i * .05)) },
  hit: () => { hiss(.09, 1700, .22, 500, .8); tone(160, .08, 'triangle', .16, 70) }, crit: () => { hiss(.16, 2600, .32, 400, .7); tone(220, .2, 'sawtooth', .12, 55) }, shield: () => { tone(900, .18, 'sine', .1, 1200); tone(1350, .14, 'sine', .05, 1500) }, heal: () => { tone(660, .22, 'sine', .1, 880); tone(990, .22, 'sine', .05, 1320, .05) },
  poison: () => { tone(300, .16, 'sine', .1, 170); tone(420, .1, 'sine', .07, 260, .05) }, burn: () => hiss(.28, 600, .18, 1800, .6), freeze: () => { tone(2100, .25, 'sine', .07, 2600); tone(2800, .2, 'sine', .05, 3300, .04) }, zap: () => { tone(1400, .1, 'sawtooth', .06, 200); hiss(.07, 4000, .12) },
  gold: () => { tone(1700, .06, 'triangle', .08); tone(2270, .09, 'triangle', .07, 2270, .04) }, soul: () => tone(240, .4, 'sine', .1, 480), summon: () => { tone(130, .3, 'triangle', .16, 260); hiss(.25, 400, .1, 1200) }, boom: () => { hiss(.5, 400, .4, 60, .5, 'lowpass'); tone(90, .5, 'sine', .3, 30) }, brk: () => { hiss(.2, 5000, .2, 1200, 1); tone(700, .12, 'square', .05, 200) },
  win: () => [392, 494, 587, 784, 988].forEach((f, i) => tone(f, .55, 'triangle', .14, f, i * .11)), lose: () => [392, 349, 294, 196].forEach((f, i) => tone(f, .6, 'triangle', .14, f * .98, i * .16)), law: () => { tone(98, 1.6, 'sine', .28, 96); [196, 233, 294].forEach((f, i) => tone(f, 1.4, 'sine', .07, f, .1 + i * .12)) },
}
export function sfx(k: string) { if (!ctx || vol <= 0) return; const n = performance.now(); if (n - (last[k] ?? 0) < 55) return; last[k] = n; try { FX[k]?.() } catch { /* audio is optional */ } }
/** A slow generative piece: drone, plucked phrygian line, frame drum. Tension raises tempo in fights. */
let tense = false, step = 0
export const tension = (b: boolean) => { tense = b }
const SC = [146.8, 155.6, 185, 196, 220, 233.1, 277.2, 293.7, 311.1, 370]
function loop() {
  const tick = () => {
    if (ctx && ctx.state === 'running' && mvol > 0) {
      const s = step++ % 32
      if (s % 16 === 0) { tone(73.4, 5, 'sine', .3, 73.4, 0, music); tone(110, 5, 'triangle', .07, 110, .1, music) }
      if (s % 8 === 0 || (tense && s % 4 === 0) || s % 16 === 11) tone(88, .2, 'sine', .34, 42, 0, music)
      if (Math.random() < (tense ? .6 : .38)) { const f = SC[Math.floor(Math.abs(Math.sin(step * 1.7) + Math.random() * .8) * 5) % SC.length]; tone(f * (Math.random() < .3 ? 2 : 1), .7, 'triangle', .13, f, 0, music); tone(f * 2.01, .3, 'sine', .04, f * 2, 0, music) }
    }
    timer = setTimeout(tick, tense ? 175 : 265)
  }
  clearTimeout(timer); tick()
}
addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend().catch(() => {}) : ctx.resume().catch(() => {}) })
