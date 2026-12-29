'use strict';
/* Plays the sounds of src/sound, all made by tools/sound.py: one long piece of music, the air of the place, and short sounds for hands and houses. */
(function () {
  const VR = globalThis.VR, vol = { sound: 50, music: 50 }, buf = {}, last = {}, asked = {}; let ctx = null, fx, air, song, want = null, now = {};
  const NAME = { tap: 'click', leaf: 'place', gold: 'coins', buy: 'train', reward: 'grown', coin: 'coins', chain: 'done', cleared: 'win', horn: 'paper' }, GAIN = { click: .55, coin: .22, gold: .6, paper: .5, place: .8, nope: .55, hammer1: .3, hammer2: .3, chain: .6, reward: .85, cleared: .95, buy: .7, horn: .8 }, GAP = { hammer1: .1, hammer2: .1, coin: 1.2, chain: .5 };
  const curve = v => Math.pow(v / 100, 1.6) * 2.2, bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer;
  const decode = async (k, b64) => { try { buf[k] = await ctx.decodeAudioData(bytes(b64)); } catch (_) { } };
  const build = () => { const out = ctx.createDynamicsCompressor(); out.threshold.value = -8; out.ratio.value = 4; out.connect(ctx.destination); [fx, air, song] = [0, 0, 0].map(() => { const g = ctx.createGain(); g.connect(out); return g; }); level(); for (const k in VR.SND || {}) decode(k, VR.SND[k]); };
  const level = () => { if (!ctx) return; const t = ctx.currentTime; fx.gain.setTargetAtTime(curve(vol.sound), t, .05); air.gain.setTargetAtTime(curve(vol.sound) * .85, t, .1); song.gain.setTargetAtTime(curve(vol.music) * .8, t, .1); };
  const long = k => { if (asked[k]) return; asked[k] = 1; fetch('art/' + k + '.json').then(r => r.json()).then(j => decode(k, j.data)).catch(() => { asked[k] = 0; }); };
  /* a long sound fades in where another fades out */
  const swap = (slot, k, to, fade) => { const o = now[slot]; if (o && o.k === k) return; if (k && !buf[k]) { long(k); if (o) return; k = ''; } if (o) { o.g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); o.s.stop(ctx.currentTime + fade * 2); now[slot] = null; } if (!k) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[k]; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(1, ctx.currentTime, fade / 3); s.connect(g).connect(to); s.start(); now[slot] = { k, s, g }; };
  globalThis.OMW.Audio = {
    vol, setVolume(k, v) { vol[k] = v; level(); },
    unlock() { if (!ctx) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return; ctx = new A({ latencyHint: 'interactive', sampleRate: 32000 }); build(); } if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => { }); },
    hush(away) { if (ctx) (away ? ctx.suspend() : ctx.resume()).catch(() => { }); },
    /* place: 'menu', 'land' or 'coast' */
    music(place) { if (!ctx || ctx.state !== 'running' || want === place + ctx.currentTime.toFixed(0)) return; want = place + ctx.currentTime.toFixed(0); swap('song', vol.music ? 'music' : '', song, 3); swap('air', vol.sound && place !== 'menu' ? (place === 'coast' ? 'shore' : 'meadow') : '', air, 2.5); },
    get sounding() { return !!now.song; }, has: k => !!buf[NAME[k] || k],
    play(name, size) { if (!ctx || ctx.state !== 'running' || !vol.sound) return; const b = buf[NAME[name] || name], t = ctx.currentTime; if (!b || t - (last[name] === undefined ? -9 : last[name]) < (GAP[name] || .05)) return; last[name] = t; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = .97 + Math.random() * .06; g.gain.value = (GAIN[name] || .62) * (size || 1); s.connect(g).connect(fx); s.start(); }
  };
})();
