"""All sounds of Villa Romana, made here from nothing but numbers: python tools/sound.py <work folder> [names]. Writes src/sound/*.ogg (needs numpy scipy ffmpeg).
   Nothing is taken from another game. No plucked strings: the player dislikes them."""
import sys, os, subprocess
import numpy as np
from scipy import signal as sg
import scipy.io.wavfile as wf
SR = 44100; WORK = sys.argv[1]; ONLY = sys.argv[2:]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'sound'); r = np.random.default_rng(4); os.makedirs(OUT, exist_ok=True)
T = lambda d: np.arange(int(d * SR)) / SR; N = lambda d: r.standard_normal(int(d * SR)); HZ = lambda s: 440 * 2 ** (({'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[s[0]] + (1 if '#' in s else 0) + 12 * (int(s[-1]) + 1) - 69) / 12)
def band(x, lo, hi, o=2): return sg.sosfilt(sg.butter(o, [lo / SR * 2, min(.98, hi / SR * 2)], 'band', output='sos'), x)
def low(x, f, o=2): return sg.sosfilt(sg.butter(o, f / SR * 2, output='sos'), x)
def high(x, f, o=2): return sg.sosfilt(sg.butter(o, f / SR * 2, 'high', output='sos'), x)
def peak(x, f, q): b, a = sg.iirpeak(f, q, SR); return sg.lfilter(b, a, x)
def env(n, a, d, p=1.): t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d) ** p
def mix(d, *l): o = np.zeros(int(d * SR)); [o.__setitem__(slice(int(t * SR), min(len(o), int(t * SR) + len(x))), o[int(t * SR):min(len(o), int(t * SR) + len(x))] + x[:max(0, len(o) - int(t * SR))] * g) for t, g, x in l]; return o
def hall(x, wet=.25, size=1.6, dark=3200):
    n = int(size * SR); ir = low(r.standard_normal((2, n)) * np.exp(-np.arange(n) / SR * 6.9 / size), dark); ir[:, :int(.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(1))[:, None]; x = np.atleast_2d(x); x = np.repeat(x, 2, 0) if len(x) == 1 else x; w = np.stack([sg.fftconvolve(x[c], ir[c]) for c in (0, 1)]); o = np.zeros_like(w); o[:, :x.shape[1]] = x * (1 - wet * .4); return o + w * wet
def modes(d, fs, amps, decs): t = T(d); return sum(a * np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / q) for f, a, q in zip(fs, amps, decs))
# ---------- instruments ----------
def strings(f, d, vol=1., bright=1.):       # an ensemble: seven bows, each a little off, swelling and fading
    n = int((d + 1.1) * SR); t = np.arange(n) / SR; o = np.zeros((2, n)); K = min(26, int(6500 / f))
    for i in range(7):
        ph = 2 * np.pi * np.cumsum(f * 2 ** ((r.normal(0, 5.5) + 4 * np.sin(2 * np.pi * r.uniform(4.4, 5.6) * t + r.uniform(0, 6)) * np.minimum(1, t / 1.2) + 2.5 * np.sin(2 * np.pi * r.uniform(.2, .5) * t + r.uniform(0, 6))) / 1200)) / SR; p0 = r.uniform(0, 6.28, K); s = sum(np.sin(k * ph + p0[k - 1]) / k ** 1.15 * (1 / (1 + (k * f / (2300 * bright)) ** 2)) for k in range(1, K + 1)); pan = i / 6; o += np.stack([s * np.cos(pan * np.pi / 2), s * np.sin(pan * np.pi / 2)])
    a = np.minimum(1, t / min(.9, d * .4)) ** 1.4 * np.minimum(1, np.maximum(0, (d + 1.1 - t) / 1.3)) ** 1.3; return o * a * vol / 7
def choir(f, d, vol=1.):                    # voices without words
    n = int((d + 1.2) * SR); t = np.arange(n) / SR; o = np.zeros((2, n))
    for i in range(5):
        ph = 2 * np.pi * np.cumsum(f * 2 ** ((r.normal(0, 7) + 9 * np.sin(2 * np.pi * r.uniform(4.6, 5.4) * t + r.uniform(0, 6)) * np.minimum(1, t / 1.5)) / 1200)) / SR; s = sum(np.sin(k * ph + r.uniform(0, 6)) * (np.exp(-((k * f - 480) / 190) ** 2) + .55 * np.exp(-((k * f - 860) / 230) ** 2) + .1 * np.exp(-((k * f - 2700) / 500) ** 2) + .05 / k) for k in range(1, int(3600 / f) + 1)); o += np.stack([s * np.cos(i / 4 * np.pi / 2), s * np.sin(i / 4 * np.pi / 2)])
    return o * np.minimum(1, t / 1.3) ** 1.5 * np.minimum(1, np.maximum(0, (d + 1.2 - t) / 1.5)) * vol / 5
def reed(line, q, vol=1.):                  # a reed flute, alone over the field: notes glide into each other, breath around every tone. line: [(note or '-', quavers)]
    n = int(sum(l for _, l in line) * q * SR + SR * 1.); f = np.zeros(n); g = np.zeros(n); at = 0; last = None
    for s, l in line:
        a, b = int(at * q * SR), int((at + l) * q * SR); at += l
        if s == '-': last = None; continue
        v = HZ(s); f[a:b] = v; k = np.arange(b - a) / SR; d = (b - a) / SR; g[a:b] = (.72 + .28 * np.sin(np.pi * np.minimum(1, k / d)) ** .7) * np.minimum(1, k / .09 + (.55 if last else 0)) * np.minimum(1, (d - k) / .07 + .35); last = v
    idx = np.where(f > 0, np.arange(n), 0); np.maximum.accumulate(idx, out=idx); f = f[idx]; f[f == 0] = f[f > 0][0]; f = np.exp(sg.filtfilt(*sg.butter(1, 9 / SR * 2), np.log(f))); g = sg.filtfilt(*sg.butter(1, 14 / SR * 2), g); t = np.arange(n) / SR; hold = sg.lfilter([1 - .99993], [1, -.99993], (g > .3).astype(float)); ph = 2 * np.pi * np.cumsum(f * 2 ** (16 * np.sin(2 * np.pi * 4.9 * t) * hold ** 2 / 1200)) / SR
    s = np.sin(ph) + .34 * np.sin(2 * ph + .4) + .2 * np.sin(3 * ph + 1.1) + .06 * np.sin(4 * ph) + .035 * np.sin(5 * ph); br = band(r.standard_normal(n), 900, 5200) * .09 + band(r.standard_normal(n), 380, 1300) * .05; return (s * (.93 + .07 * np.sin(2 * np.pi * 4.9 * t + 1) * hold) + br) * g * vol
def frame(vol=1., f=62): t = T(1.2); return (np.sin(2 * np.pi * np.cumsum(f * (1 + .7 * np.exp(-t / .03))) / SR) * np.exp(-t / .28) + band(N(1.2), 200, 900) * np.exp(-t / .05) * .25) * vol
def music():
    q = .5; CH = {'Am': 'A2 E3 A3 C4 E4', 'F': 'F2 C3 A3 C4 F4', 'C': 'C3 G3 C4 E4 G4', 'G': 'G2 D3 G3 B3 D4', 'Em': 'E2 B2 G3 B3 E4', 'Dm': 'D3 A3 D4 F4 A4', 'Am7': 'A2 E3 G3 C4 E4', 'Es': 'E2 B2 A3 B3 E4'}
    prog = 'Am F C G Am Dm Es Em Am F C G Dm Am Em Am F C G Am F C Dm Es Am7 F C Em F G Am Am'.split(); bar = 8 * q; D = len(prog) * bar; out = np.zeros((2, int((D + 6) * SR)))
    def add(x, at): x = np.atleast_2d(x); a = int(at * SR); out[:, a:a + x.shape[1]] += x[:, :out.shape[1] - a]
    for b, c in enumerate(prog):
        ns = CH[c].split(); lift = 1.15 if 16 <= b < 24 else 1.; add(strings(HZ(ns[0]), bar, .5), b * bar); add(strings(HZ(ns[1]), bar, .3), b * bar); [add(strings(HZ(s), bar, .24 * lift, .85), b * bar + .05 * i) for i, s in enumerate(ns[2:])]
        if b % 4 == 2 or 16 <= b < 28: [add(choir(HZ(s), bar, .17), b * bar) for s in ns[2:4]]
        if 8 <= b: add(frame(.22, 58), b * bar); b % 2 and add(frame(.09, 74), b * bar + 6 * q)
        if 20 <= b < 24: add(strings(HZ(ns[4]) * 2, bar, .1, 1.3), b * bar)
    L = lambda s: [(p.split(':')[0], float(p.split(':')[1])) for p in s.split()]
    for at, s, v in ((4, 'E4:3 G4:1 A4:4 C5:3 B4:1 A4:4 B4:2 G4:2 A4:2 F4:2 E4:6 -:2', .17), (8, 'A4:4 C5:2 E5:2 F5:3 E5:1 C5:4 E5:3 D5:1 C5:2 B4:2 D5:6 -:2 F5:3 E5:1 D5:2 A4:2 C5:4 B4:1 A4:3 G4:3 A4:1 B4:2 G4:2 A4:6 -:2', .2), (18, 'D5:3 B4:1 G4:4 A4:6 -:2', .16), (24, 'E5:4 G5:2 E5:2 F5:3 E5:1 C5:4 D5:2 E5:2 G4:4 B4:5 -:3 A4:3 C5:1 F5:4 E5:2 D5:2 B4:4 C5:2 B4:2 A4:4 A4:6 -:2', .2)): add(reed(L(s), q, v), at * bar)
    for at, s in ((12, 'D4:4 F4:4 E4:4 C4:4'), (28, 'A3:4 C4:4 B3:4 D4:4 E4:8')): add(low(reed(L(s), q, .1), 1600), at * bar)
    w = hall(out, .55, 3.4, 3600); n = int(D * SR); o = w[:, :n].copy(); tail = w[:, n:2 * n]; o[:, :tail.shape[1]] += tail; return o      # the end rings on into the beginning
# ---------- the air ----------
def chirp(kind=0):
    if kind == 0: return np.concatenate([np.r_[np.sin(2 * np.pi * np.cumsum(np.linspace(a, b, int(d * SR))) / SR) * np.hanning(int(d * SR)), np.zeros(int(.045 * SR))] for a, b, d in [(r.uniform(3000, 4300), r.uniform(3400, 5200), r.uniform(.05, .1)) for _ in range(r.integers(3, 8))]])
    if kind == 1: f = r.uniform(2400, 2900); return np.concatenate([np.r_[np.sin(2 * np.pi * np.cumsum(f * k * (1 + .02 * np.sin(np.linspace(0, 30, int(d * SR))))) / SR) * np.hanning(int(d * SR)), np.zeros(int(.09 * SR))] for k, d in ((1, .22), (.8, .3))])
    f = r.uniform(4200, 5000); t = T(.7); return np.sin(2 * np.pi * np.cumsum(f + 500 * np.sin(2 * np.pi * 21 * t)) / SR) * np.hanning(len(t)) ** 1.5
def loop(x, fade=2.): n = int(fade * SR); w = np.linspace(0, 1, n); y = x[..., :-n].copy(); y[..., :n] = y[..., :n] * np.sqrt(w) + x[..., -n:] * np.sqrt(1 - w); return y
def slow(d, lo, hi, per): t = T(d); x = sum(np.sin(2 * np.pi * t / p + r.uniform(0, 6)) for p in per) / len(per); return lo + (hi - lo) * (x + 1) / 2
def meadow():
    d = 42; w = np.stack([band(N(d), 160, 900) * slow(d, .2, 1, (7, 11, 17)) * .5 + high(low(N(d), 6500), 2500) * slow(d, .05, .5, (6, 9, 13)) * .16 for _ in (0, 1)]) * .055
    for _ in range(26): c = chirp(r.choice([0, 0, 1, 2])); a = int(r.uniform(0, d - 3) * SR); p = r.uniform(.1, .9); g = r.uniform(.006, .03); w[0, a:a + len(c)] += c * g * (1 - p); w[1, a:a + len(c)] += c * g * p
    return loop(hall(w, .3, 1.8, 5000)[:, :int(d * SR)])
def gull(): o = []; [o.append(np.r_[(lambda t, f: sum(np.sin(k * 2 * np.pi * np.cumsum(f) / SR) / k ** .8 for k in (1, 2, 3, 4)) * np.hanning(len(t)) ** .6)(T(x), 1050 * m * (1 + .32 * np.sin(np.pi * np.linspace(0, 1, int(x * SR))) - .22 * np.linspace(0, 1, int(x * SR)))), np.zeros(int(.09 * SR))]) for x, m in ((.42, 1), (.26, 1.05), (.22, 1.0), (.2, .96))]; return band(np.concatenate(o), 700, 5000)
def shore():
    d = 40; w = np.zeros((2, int(d * SR)))
    for a in np.arange(0, d - 6, 4.7): a = int((a + r.uniform(0, .8)) * SR); n = int(5.6 * SR); t = np.arange(n) / SR; e = np.minimum(1, t / 1.5) ** 2 * np.exp(-np.maximum(0, t - 1.5) / 1.3); x = np.stack([low(N(5.6), 1100) * .8 + high(N(5.6), 1800) * .26 * np.minimum(1, np.maximum(0, t - .8)) for _ in (0, 1)]); w[:, a:a + n] += (x * e)[:, :w.shape[1] - a] * r.uniform(.7, 1.1)
    w = w * .13 + np.stack([low(N(d), 420) for _ in (0, 1)]) * .06
    for a, g in ((6.5, .012), (21, .02), (32, .009)): c = gull(); i = int(a * SR); w[0, i:i + len(c)] += c * g; w[1, i:i + len(c)] += c * g * .6
    return loop(hall(w, .15, 1.4, 5000)[:, :int(d * SR)])
# ---------- what each house sounds like when it is touched ----------
def drop(f, d=.09, up=1.5): t = T(d); return np.sin(2 * np.pi * np.cumsum(f * (1 + (up - 1) * t / d)) / SR) * np.exp(-t / d * 4.5)
def splash(d=.7, g=1.): t = T(d); x = band(N(d), 500, 5200) * np.exp(-t / .13) * .8; return g * mix(d, (0, 1, x), *[(r.uniform(.02, d - .12), r.uniform(.12, .4), drop(r.uniform(380, 1500), r.uniform(.04, .1))) for _ in range(26)])
def creak(d, f0, f1): t = T(d); ph = np.cumsum(np.linspace(f0, f1, len(t)) * (1 + .12 * low(N(d), 9) * 12)) / SR; p = np.diff(np.floor(ph), prepend=0) > 0; x = p * r.uniform(.5, 1, len(t)); return (peak(x, 620, 9) + .8 * peak(x, 1180, 11) + .5 * peak(x, 2050, 12)) * np.hanning(len(t)) ** .5 * 6
def wood_(f=190, g=1., d=.35): return g * (modes(d, (f, f * 2.32, f * 3.9, f * 6.1), (1, .6, .35, .18), (.05, .035, .022, .013)) + band(N(d), 900, 5000) * np.exp(-T(d) / .008) * .7)
def metal(f=2300, g=1., d=.5): return g * (modes(d, (f, f * 1.51, f * 2.27, f * 3.1), (1, .7, .5, .25), (.09, .06, .04, .025)) * .5 + band(N(d), 1500, 9000) * np.exp(-T(d) / .004) * .8 + modes(d, (240, 510), (.5, .3), (.03, .02)))
def crackle(d, k, lo=900, hi=7000): x = np.zeros(int(d * SR)); i = r.integers(0, len(x), int(k * d)); x[i] = r.standard_normal(len(i)) * r.random(len(i)) ** 2; return band(x, lo, hi) * 3
def swish(d=.24, lo=1500, hi=6500): n = int(d * SR); x = N(d); t = np.linspace(0, 1, n); return (band(x, lo, hi * .6) * (1 - t) + band(x, lo * 1.7, hi) * t) * np.sin(np.pi * t ** .7) ** 1.6
def throat(f, d, forms, trem=0., rough=0.): t = T(d); ph = np.cumsum(f * (1 + rough * low(N(d), 60) * 6) * (1 + .03 * np.sin(2 * np.pi * trem * t))) / SR; x = (ph % 1) ** 3 - .25 + N(d) * .05; return sum(g * peak(x, q, b) for q, b, g in forms) * (1 - .5 * (trem > 0) * (.5 + .5 * np.sin(2 * np.pi * trem * t)))
def bleat(f=330, d=.75): t = T(d); return throat(f * (1.06 - .14 * t / d), d, ((760, 5, 1), (1500, 7, .8), (2700, 9, .35)), 8.5) * np.minimum(1, t / .05) * np.minimum(1, (d - t) / .16)
def grunt(f=95, d=.24): t = T(d); return throat(f * (1 + .35 * np.sin(np.pi * t / d)), d, ((430, 4, 1), (980, 5, .7), (2100, 6, .25)), 0, .5) * np.sin(np.pi * np.minimum(1, t / d)) ** .7 + band(N(d), 400, 1800) * np.hanning(len(t)) * .25
def cluck(f=720): t = T(.09); return sum(np.sin(k * 2 * np.pi * np.cumsum(f * (1.25 - .5 * t / .09)) / SR) / k for k in (1, 2, 3)) * np.hanning(len(t))
def bell_(f, g=1., d=2.2): return g * modes(d, (f, f * 2.0, f * 2.76, f * 4.1), (1, .4, .28, .1), (.8, .5, .3, .15))
def coinr(g=1.): f = r.uniform(3300, 4600); return g * modes(.4, (f, f * 1.47, f * 2.09), (1, .7, .4), (.09, .06, .04))
def glug(f): return mix(.3, (0, 1, drop(f, .16, 1.7)), (.05, .5, drop(f * 1.5, .1, 1.5)))
S = {
 'well': lambda: mix(1.5, (0, .35, creak(.42, 34, 52)), (.42, 1, splash(.8)), (1.12, .35, drop(900)), (1.3, .25, drop(1200))), 'farm': lambda: mix(1.35, *[(t, g, swish()) for t, g in ((0, .8), (.34, 1), (.68, .85))], (.9, .3, crackle(.42, 420, 1800, 8000))),
 'mill': lambda: mix(1.7, (0, .5, creak(.7, 20, 30)), (.8, .5, creak(.75, 30, 19)), (0, .8, low(N(1.7), 150) * np.hanning(int(1.7 * SR)) * 2.2), (.1, .16, band(N(1.5), 700, 2600) * (.5 + .5 * np.sin(2 * np.pi * 3.1 * T(1.5))) * np.hanning(int(1.5 * SR)))), 'bakery': lambda: mix(1.4, (0, .9, crackle(1.3, 60)), (0, .16, low(N(1.3), 380) * np.hanning(int(1.3 * SR)) * 3), (.15, .7, low(wood_(95, 1., .4), 500)), (.62, .8, low(wood_(88, 1., .4), 500))),
 'pen': lambda: mix(1.7, (0, 1, bleat()), (.92, .6, bleat(395, .5)), (.72, .1, bell_(1850, 1, .8))), 'weaver': lambda: mix(1.4, *[x for i in range(3) for x in ((i * .44, .7, wood_(330, 1, .2)), (i * .44 + .11, .22, swish(.17, 700, 3000)), (i * .44 + .27, 1, wood_(210, 1, .25)))]),
 'woodcutter': lambda: mix(1.6, (0, .85, wood_(165)), (.45, 1, wood_(150)), (.9, .95, wood_(172)), (1.02, .3, creak(.4, 60, 25))), 'quarry': lambda: mix(1.5, (0, .7, metal(2350)), (.27, .85, metal(2300)), (.54, .75, metal(2420)), (.95, 1, metal(2280)), (1.02, .3, crackle(.35, 260, 500, 3500))),
 'piggery': lambda: mix(1.3, (0, 1, grunt()), (.29, .8, grunt(110, .17)), (.66, 1, grunt(88, .3)), (1., .5, grunt(120, .14))), 'smoke': lambda: mix(1.5, (0, .32, high(N(1.5), 3200) * (.6 + .4 * low(N(1.5), 14) * 14) * np.hanning(int(1.5 * SR)) ** .5), (0, .9, crackle(1.4, 95, 1500, 9000))),
 'vineyard': lambda: mix(1.3, (0, .45, swish(.42, 2200, 8000)), (.36, .5, metal(4200, 1, .15)), (.5, .4, swish(.36, 2000, 7500)), (.84, .5, metal(4400, 1, .15)), (.94, .35, low(wood_(140), 700))), 'winery': lambda: mix(1.7, (0, .28, creak(.5, 24, 15)), *[(.5 + i * .17, .9 - .06 * i, glug(r.uniform(240, 360) * (1 + .05 * i))) for i in range(6)], (.5, .13, band(N(1.1), 700, 3400) * np.hanning(int(1.1 * SR)))),
 'fishery': lambda: mix(2.1, (0, .5, band(N(1.6), 300, 3800) * np.minimum(1, T(1.6) / .5) * np.exp(-np.maximum(0, T(1.6) - .5) / .32)), (.5, .3, gull())), 'village': lambda: mix(1.9, (0, .4, bell_(660, 1, 1.8)), (.5, .4, cluck()), (.66, .35, cluck(690)), (.95, .5, cluck(820)), (1.1, .3, cluck(700))),
 'flax': lambda: mix(1.3, (0, .7, swish(.3, 1200, 5200)), (.4, .8, swish(.3, 1300, 5600)), (.82, .5, crackle(.4, 380, 1500, 7000))), 'loom': lambda: mix(1.5, *[x for i in range(3) for x in ((i * .47, .5, wood_(410, 1, .18)), (i * .47 + .1, .3, swish(.2, 900, 3600)), (i * .47 + .3, .85, wood_(265, 1, .22)))]),
 'claypit': lambda: mix(1.5, *[x for i in range(3) for x in ((i * .46, .6, band(N(.2), 500, 3200) * env(int(.2 * SR), .012, .05)), (i * .46 + .15, .9, low(wood_(78, 1, .3), 420)))]), 'potter': lambda: mix(1.7, (0, .4, low(N(1.7), 210) * (.6 + .4 * np.sin(2 * np.pi * 4.2 * T(1.7))) * np.hanning(int(1.7 * SR)) * 3), (.3, .13, swish(.9, 500, 2200)), (1.05, .28, modes(.5, (890, 2110, 3400), (1, .5, .3), (.07, .04, .03))), (1.25, .22, modes(.4, (1010, 2380), (1, .5), (.06, .04)))),
 'carpenter': lambda: mix(1.7, *[(i * .27, .6, peak(N(.22), 1500 + 260 * (i % 2), 1.6) * np.hanning(int(.22 * SR)) * 1.6) for i in range(4)], (1.15, .8, wood_(230, 1, .25)), (1.36, .9, wood_(245, 1, .25))),
 'click': lambda: mix(.16, (0, 1, modes(.14, (1450, 2900, 5200), (1, .6, .5), (.012, .008, .005)) + high(N(.14), 3000) * np.exp(-T(.14) / .0025) * .5)), 'paper': lambda: mix(.5, (0, .7, swish(.32, 1800, 8000)), (.18, .5, crackle(.22, 500, 2200, 9000))), 'place': lambda: mix(.7, (0, 1, low(wood_(92, 1, .5), 700)), (.02, .35, band(N(.5), 300, 2600) * np.exp(-T(.5) / .1)), (.1, .3, crackle(.4, 220, 500, 4000))),
 'hammer1': lambda: wood_(240, 1., .3) + .25 * metal(1900, 1, .3), 'hammer2': lambda: wood_(262, 1., .3) + .2 * metal(2100, 1, .3), 'coins': lambda: mix(.9, *[(t, g, coinr()) for t, g in ((0, .8), (.07, .6), (.12, .9), (.21, .5), (.27, .7), (.38, .4))]), 'nope': lambda: mix(.4, (0, 1, low(wood_(130), 900)), (.13, .8, low(wood_(110), 800))),
 'done': lambda: hall(mix(2.6, (0, .3, strings(HZ('A3'), 1.2)[0]), (0, .3, strings(HZ('E4'), 1.2)[0]), (.1, .26, strings(HZ('A4'), 1.3)[0]), (0, .1, bell_(HZ('A5'), 1, 2)), (.16, .08, bell_(HZ('E6'), 1, 2))), .4, 2.)[0], 'train': lambda: hall(mix(1.6, (0, .3, reed([('E4', 1), ('A4', 2)], .3, 1.)), (0, .4, frame(1.)), (.3, .5, frame(1., 70))), .35, 1.6)[0],
 'grown': lambda: hall(mix(5., *[(t, g, x[0]) for t, g, x in ((0, .4, strings(HZ('A2'), 3)), (0, .3, strings(HZ('E3'), 3)), (.25, .3, strings(HZ('A3'), 3)), (.5, .3, strings(HZ('C4'), 3)), (.8, .3, strings(HZ('E4'), 3)), (1.1, .28, choir(HZ('A4'), 2.6)))], (1.1, .16, reed([('A4', 1), ('C5', 1), ('E5', 4)], .36, 1.))), .45, 2.6)[0],
 'win': lambda: hall(mix(8.5, *[(t, g, x[0]) for t, g, x in ((0, .42, strings(HZ('F2'), 2.2)), (0, .3, strings(HZ('C4'), 2.2)), (0, .3, strings(HZ('A3'), 2.2)), (2.1, .42, strings(HZ('G2'), 2.)), (2.1, .3, strings(HZ('B3'), 2.)), (2.1, .3, strings(HZ('D4'), 2.)), (4.1, .46, strings(HZ('C3'), 3.4)), (4.1, .32, strings(HZ('G3'), 3.4)), (4.1, .32, strings(HZ('E4'), 3.4)), (4.1, .3, choir(HZ('C4'), 3.2)), (4.1, .26, choir(HZ('G4'), 3.2)))], (.2, .2, reed([('A4', 2), ('C5', 1), ('F5', 3), ('D5', 2), ('G5', 1), ('F5', 1), ('D5', 2), ('E5', 8)], .34, 1.)), (0, .3, frame(1.)), (2.1, .3, frame(1.)), (4.1, .42, frame(1.)), (4.2, .07, bell_(HZ('C6'), 1, 3)), (4.5, .05, bell_(HZ('G6'), 1, 3))), .5, 3.)[0]}
LONG = {'music': (music, .5, 88), 'meadow': (meadow, .16, 56), 'shore': (shore, .22, 56)}; LOUD = {'click': .3, 'hammer1': .5, 'hammer2': .5, 'win': .75, 'grown': .7, 'done': .6, 'coins': .4, 'paper': .4, 'nope': .5}
for n in ONLY or [*S, *LONG]:
    r = np.random.default_rng(sum(map(ord, n)) + 5)
    if n in LONG: f, p, kb = LONG[n]; x = f(); x = x / np.abs(x).max() * p
    else: x = S[n](); x = np.atleast_2d(x); x = x if x.shape[0] == 1 else x[:1]; k = int(.03 * SR); x[:, -k:] *= np.linspace(1, 0, k); x = x / np.abs(x).max() * LOUD.get(n, .62); kb = 64
    p = os.path.join(WORK, 'snd_' + n + '.wav'); wf.write(p, SR, (x.T * 32767).astype('int16')); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-c:a', 'libvorbis', '-b:a', '%dk' % kb, *([] if n in LONG else ['-ar', '32000']), os.path.join(OUT, n + '.ogg')], check=True); print(n, '%.1fs' % (x.shape[1] / SR), os.path.getsize(os.path.join(OUT, n + '.ogg')) // 1024, 'KB', flush=True)
