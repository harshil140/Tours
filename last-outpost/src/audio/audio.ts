/** Fully synthesised sound: no audio files, nothing to license or download. */
type Sfx = 'slash' | 'arrow' | 'thud' | 'cannon' | 'boom' | 'zap' | 'frost' | 'death' | 'card' | 'legendary'
  | 'wave' | 'victory' | 'defeat' | 'click' | 'base' | 'resurrect' | 'horn';

/** Minimum gap between repeats keeps very fast builds from turning into noise. */
const GAP: Partial<Record<Sfx, number>> = { slash: 0.07, arrow: 0.08, thud: 0.06, cannon: 0.12, boom: 0.1, zap: 0.09, frost: 0.12, death: 0.06, base: 0.18, resurrect: 0.2 };

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain!: GainNode;
  private musicGain!: GainNode;
  private noise!: AudioBuffer;
  private last: Partial<Record<Sfx, number>> = {};
  private voices = 0;
  private timer = 0;
  private nextBeat = 0;
  private beat = 0;
  music = 0.5;
  sfx = 0.7;

  /** Must be called from a user gesture on mobile. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx: AudioContext = (this.ctx = new AC());
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    this.sfxGain = ctx.createGain(); this.sfxGain.connect(comp);
    this.musicGain = ctx.createGain(); this.musicGain.connect(comp);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.setVolumes(this.music, this.sfx);
    this.nextBeat = ctx.currentTime + 0.2;
    this.timer = window.setInterval(() => this.schedule(), 250);
    document.addEventListener('visibilitychange', () => { void (document.hidden ? ctx.suspend() : ctx.resume()); });
  }
  setVolumes(music: number, sfx: number) {
    this.music = music; this.sfx = sfx;
    if (!this.ctx) return;
    this.musicGain.gain.value = music * 0.5;
    this.sfxGain.gain.value = sfx * 0.6;
  }
  dispose() { window.clearInterval(this.timer); }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, opts: { to?: number; at?: number; attack?: number; out?: AudioNode } = {}) {
    const ctx = this.ctx!, t = ctx.currentTime + (opts.at ?? 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (opts.attack ?? 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(opts.out ?? this.sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
    this.voices++; o.onended = () => this.voices--;
  }
  private hiss(dur: number, vol: number, freq: number, type: BiquadFilterType, to?: number, at = 0) {
    const ctx = this.ctx!, t = ctx.currentTime + at;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sfxGain);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    this.voices++; s.onended = () => this.voices--;
  }

  play(name: Sfx) {
    if (!this.ctx || this.sfx <= 0 || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -9) < (GAP[name] ?? 0)) return;
    if (this.voices > 24 && GAP[name]) return;
    this.last[name] = now;
    const j = 0.9 + Math.random() * 0.2;
    switch (name) {
      case 'slash': this.hiss(0.09, 0.16, 3200 * j, 'bandpass', 900); break;
      case 'arrow': this.hiss(0.07, 0.1, 5000 * j, 'highpass'); this.tone(520 * j, 0.06, 'triangle', 0.04, { to: 200 }); break;
      case 'thud': this.tone(130 * j, 0.1, 'sine', 0.2, { to: 55 }); break;
      case 'cannon': this.tone(120 * j, 0.25, 'sine', 0.5, { to: 36 }); this.hiss(0.18, 0.2, 700, 'lowpass', 120); break;
      case 'boom': this.tone(90 * j, 0.4, 'sine', 0.55, { to: 28 }); this.hiss(0.4, 0.35, 1400, 'lowpass', 90); break;
      case 'zap': this.tone(900 * j, 0.14, 'sawtooth', 0.09, { to: 90 }); this.hiss(0.12, 0.2, 4200, 'bandpass', 900); break;
      case 'frost': this.tone(1500 * j, 0.2, 'sine', 0.05, { to: 2600 }); this.tone(2100 * j, 0.25, 'triangle', 0.03); break;
      case 'death': this.tone(210 * j, 0.14, 'square', 0.045, { to: 60 }); this.hiss(0.1, 0.09, 900, 'lowpass'); break;
      case 'base': this.tone(78, 0.3, 'triangle', 0.4, { to: 40 }); this.hiss(0.16, 0.15, 500, 'lowpass'); break;
      case 'resurrect': [392, 523, 784].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.09, { at: i * 0.06 })); break;
      case 'click': this.tone(620, 0.05, 'triangle', 0.12, { to: 440 }); break;
      case 'card': this.hiss(0.16, 0.12, 1800, 'bandpass', 4200); this.tone(523, 0.25, 'triangle', 0.12, { at: 0.03 }); this.tone(784, 0.3, 'triangle', 0.08, { at: 0.09 }); break;
      case 'legendary': [262, 392, 523, 659, 784, 1047].forEach((f, i) => { this.tone(f, 1.4 - i * 0.12, 'triangle', 0.13, { at: i * 0.09, attack: 0.02 }); this.tone(f * 2.005, 0.7, 'sine', 0.04, { at: i * 0.09 }); }); this.hiss(1.2, 0.08, 6000, 'highpass'); break;
      case 'horn': this.tone(147, 0.9, 'sawtooth', 0.1, { attack: 0.12 }); this.tone(220, 0.8, 'sawtooth', 0.07, { at: 0.18, attack: 0.1 }); break;
      case 'wave': [330, 440, 554, 660].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.13, { at: i * 0.1 })); break;
      case 'victory': [262, 330, 392, 523, 392, 523, 659].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.16, { at: i * 0.17 })); break;
      case 'defeat': [220, 208, 175, 147, 110].forEach((f, i) => this.tone(f, 0.8, 'sawtooth', 0.09, { at: i * 0.26, attack: 0.05 })); break;
    }
  }

  /** Slow minor-key drone with sparse plucked notes, scheduled a little ahead. */
  private schedule() {
    const ctx = this.ctx!;
    if (ctx.state !== 'running' || this.music <= 0) { this.nextBeat = ctx.currentTime + 0.2; return; }
    const chords = [[110, 164.8, 261.6], [87.3, 130.8, 220], [98, 146.8, 246.9], [82.4, 123.5, 196]];
    const scale = [440, 523.3, 587.3, 659.3, 784];
    while (this.nextBeat < ctx.currentTime + 0.6) {
      const at = this.nextBeat - ctx.currentTime;
      const chord = chords[Math.floor(this.beat / 8) % chords.length];
      if (this.beat % 8 === 0) for (const f of chord) this.tone(f, 6.4, 'triangle', 0.07, { at, attack: 1.8, out: this.musicGain });
      if (this.beat % 4 === 0) this.tone(chord[0] / 2, 1.1, 'sine', 0.2, { at, out: this.musicGain });
      if (Math.random() < 0.28) this.tone(scale[(Math.random() * scale.length) | 0] * (Math.random() < 0.2 ? 0.5 : 1), 1.3, 'triangle', 0.05, { at, out: this.musicGain });
      this.nextBeat += 0.75;
      this.beat++;
    }
  }
}
export const audio = new AudioEngine();
