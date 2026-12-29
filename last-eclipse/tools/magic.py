"""The magic: slashes, blasts, rings, bolts, comets, cracks, circles, computed from noise: python tools/magic.py [names]. Writes src/art/magic.webp and src/magic.json.
   A picture holds HEAT (grey) and alpha; gl.js turns heat into colour with a palette of three (dark edge, rich colour, glowing core), so one shape serves every element."""
import os, sys, math, json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
H = os.path.dirname(os.path.abspath(__file__)); ONLY = sys.argv[1:]; g_ = nd.gaussian_filter; r = np.random.default_rng(11)
def grid(w, h=None): h = h or w; y, x = np.mgrid[0:h, 0:w]; return (x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); ease = lambda q: 1 - (1 - min(1, max(0, q))) ** 3
class Noise:            # smooth noise that can be asked at any point; it repeats after 256 cells
    def __init__(s, seed): s.t = np.random.default_rng(seed).random((256, 256))
    def __call__(s, u, v, oct=4, gain=.52):
        o = 0; a = 1.; n = 0
        for k in range(oct): p = nd.map_coordinates(s.t, [(v * 2 ** k + 17 * k) % 256, (u * 2 ** k + 31 * k) % 256], order=3, mode='grid-wrap'); o = o + p * a; n += a; a *= gain
        return o / n
N1, N2, N3 = Noise(1), Noise(2), Noise(3); OUT = []
def put(name, heat, a, ax=.5, ay=.5):       # heat 0..1, alpha 0..1
    a = np.clip(a, 0, 1); h = np.clip(heat, 0, 1); q = (np.dstack([h, h, h, a]) * 255).round().astype('uint8'); ys, xs = np.nonzero(a > .012); H_, W_ = a.shape
    if not len(ys): ys = xs = np.array([0, 1])
    y0, y1, x0, x1 = max(0, ys.min() - 1), min(H_, ys.max() + 2), max(0, xs.min() - 1), min(W_, xs.max() + 2); OUT.append((name, Image.fromarray(q[y0:y1, x0:x1]), W_ * ax - x0, H_ * ay - y0))
want = lambda n: not ONLY or n in ONLY
if want('cut'):             # a blade's arc: opens along the way of the blade, then tears into threads
    x, y = grid(400); R = np.hypot(x, y); t = np.arctan2(y, x); n = 10
    for i in range(n):
        q = (i + .6) / n; head = -1.75 + 3.4 * ease(q * 1.75); tail = -1.75 + 3.4 * ease(max(0, q * 1.5 - .5)); u = np.clip((t - tail) / max(.05, head - tail), 0, 1); on = sm(tail - .02, tail + .12, t) * sm(head + .03, head - .05, t)
        w = .42 * np.sin(np.pi * np.clip(u * .82 + .1, 0, 1)) ** 1.1 * (1 - .45 * q); d = (.93 - R) / np.maximum(w, .02); thr = N1(t * 5 - q * 5, R * 46, 4); edge = sm(-.02, .1, d); body = np.clip(1 - d, 0, 1) ** 1.5; tear = sm(q * 1.15 - .42, q * 1.15 - .12, thr * .75 + body * .35)
        a = on * edge * sm(0, .55, body) * tear * (.35 + .65 * sm(.25, .7, thr + body * .55)); heat = body * 1.05 + (thr - .5) * .5 + .25 * u - .35 * q; rim = np.exp(-((R - .915) / .016) ** 2) * on * (1 - q) ** .5; halo = g_(a + rim, 11) * .55
        put('cut%d' % i, np.where(a + rim > halo, np.maximum(heat, rim * 1.3), .3 + .2 * halo), np.maximum(np.maximum(a, rim), halo))
if want('wave'):            # a crescent that flies; its threads stream backwards
    x, y = grid(380); x = x * 1.0; n = 6
    for i in range(n):
        R = np.hypot(x + .12, y); R2 = np.hypot(x + .5, y * .97); t = np.arctan2(y, x + .12); o = sm(.97, .935, R); inn = sm(.82, 1.2, R2 + (N2(y * 5 + 20, x * 2 + i * .6, 3) - .5) * .5); thr = N1(y * 13 + 40, x * 2.4 + i / n * 6 + 9, 5) * .55 + N2(t * 7, R * 4 + i * 1.7, 4) * .45; body = o * inn; k = sm(.78, 1.42, R2); taper = sm(1.42, .95, np.abs(t))
        a = body * taper * sm(.62 - k * .7, .9 - k * .7, thr + .12); rim = np.exp(-((R - .925) / .02) ** 2) * taper ** 1.5 * (x > -.3); halo = g_(np.maximum(a, rim), 12) * .6; put('wave%d' % i, np.where(np.maximum(a, rim) > halo, np.maximum(k * .82 + (thr - .5) * .7, rim * 1.35), .28 + halo * .25), np.maximum(np.maximum(a, rim), halo))
if want('blast'):           # a blossom of fire or venom that burns away from within
    x, y = grid(360); R = np.hypot(x, y); t = np.arctan2(y, x); n = 11
    for i in range(n):
        q = (i + .5) / n; rad = .2 + .74 * ease(q * 1.5); wx, wy = N2(x * 3.2 + 9, y * 3.2 + q * 1.5) - .5, N3(x * 3.2 + 5, y * 3.2 - q * 1.5) - .5; X, Y = x / rad + wx * .9, y / rad + wy * .9; b = N1(X * 3 + 20, Y * 3 + 20 + q * 1.2, 5); d = 1 - np.hypot(X, Y) * .92 + (b - .5) * 1.5; er = max(0, q - .28) * 1.75; lace = 1 - np.abs(N3(X * 4.4 + 3, Y * 4.4 + q * 2, 4) - .5) * 5.5
        a = sm(.02, .2, d - er * (.35 + .9 * (1 - b))) * sm(1.0, .82, R); heat = d * 1.35 * (1 - q * .8) + lace * .32 - q * .26 + .1; halo = g_(a, 16) * .5 * (1 - q); put('blast%d' % i, np.where(a > halo, heat, .22), np.maximum(a * (1 - q ** 4), halo))
if want('ring'):            # a wave running over the ground with threads behind it
    x, y = grid(380); R = np.hypot(x, y); t = np.arctan2(y, x); n = 10
    for i in range(n):
        q = (i + .7) / n; r0 = .12 + .78 * ease(q * 1.12); wob = (N2(np.cos(t) * 3 + 8, np.sin(t) * 3 + 8 + q, 3) - .5) * .07; d = r0 + wob - R; thr = N1(np.cos(t) * 13 + 50, np.sin(t) * 13 + 50 + R * 2.5 - q * 3, 4); L = .5 * (1 - q * .55); tail = sm(-.012, .012, d) * np.clip(1 - d / L, 0, 1) ** 1.7; a = tail * sm(.34 + q * .22, .66 + q * .16, thr + tail * .22); rim = np.exp(-(d / (.022 * (1.25 - q * .6))) ** 2); al = np.maximum(a * .85, rim) * (1 - q ** 3.2); halo = g_(al, 11) * .6; put('ring%d' % i, np.where(al > halo, np.maximum(tail * .75 + (thr - .5) * .5, rim * 1.1), .25), np.maximum(al, halo))
if want('hit'):             # the moment steel meets a foe
    x, y = grid(260); R = np.hypot(x, y); t = np.arctan2(y, x); n = 7; sp = [(r.uniform(-.2, .2) + k * 2 * math.pi / 9, r.uniform(.5, .98), r.uniform(.05, .1)) for k in range(9)]
    for i in range(n):
        q = (i + .5) / n; a = np.zeros_like(x)
        for A_, L, w in sp: u = x * math.cos(A_) + y * math.sin(A_); v = -x * math.sin(A_) + y * math.cos(A_); s0, s1 = L * ease(q * 1.3 - .25), L * ease(q * 1.9 + .15); m = (u - s0) / max(.04, s1 - s0); a = np.maximum(a, sm(0, 1, np.clip(w * (1 - q * .75) * np.sin(np.pi * np.clip(m, 0, 1)) ** .8 - np.abs(v), 0, 1) * 34))
        core = np.exp(-(R / (.34 * (1 - q) + .02)) ** 2) * (1 - q); al = np.maximum(a, core); halo = g_(al, 9) * .6; put('hit%d' % i, np.where(al > halo, .45 + al * .8 - q * .45, .3), np.maximum(al, halo))
if want('bolt'):            # lightning as one long jagged stroke with branches; the game stretches it from foe to foe
    for i in range(8):
        W, Hh = 640, 190; im = np.zeros((Hh, W)); th = Image.new('L', (W * 2, Hh * 2)); dr = ImageDraw.Draw(th)
        def path(p, q, amp, dep): return [p, q] if dep == 0 else (lambda m: path(p, m, amp * .53, dep - 1)[:-1] + path(m, q, amp * .53, dep - 1))(((p[0] + q[0]) / 2 + r.normal(0, amp * .22), (p[1] + q[1]) / 2 + r.normal(0, amp)))
        main = path((14, Hh / 2), (W - 14, Hh / 2), 25, 6); lines = [(main, 5.2, 255)]
        for _ in range(4): k = r.integers(8, 50); p = main[k]; lines.append((path(p, (p[0] + r.uniform(60, 130), np.clip(p[1] + r.choice([-1, 1]) * r.uniform(35, 72), 12, Hh - 12)), 10, 4), 2.6, 190))
        for l, w, c in lines[::-1]: dr.line([(a * 2, b * 2) for a, b in l], fill=c, width=int(w * 2), joint='curve')
        c = g_(np.asarray(th.resize((W, Hh), Image.LANCZOS)) / 255., .8); h1, h2 = g_(c, 4) * 1.6, g_(c, 14) * 2.0; X = grid(W, Hh)[1]; f = sm(1, .72, np.abs(X)); put('bolt%d' % i, np.clip(c * 1.1 + h1 * .55, 0, 1) + .1, np.clip(c + h1 * .7 + h2 * .34, 0, 1) * f, 14 / W, .5)
if want('comet'):           # a burning head with a long tail, flying to the right
    x, y = grid(460, 170); n = 8
    for i in range(n):
        X, Y = (x * 1.35 + .02) * 1.0, y * .5; s = np.clip((.93 - X) / 2.2, 0, 1); flow = N1(X * 4 + i / n * 8 + 10, Y * 13 + 30 + (N2(X * 3 + i, Y * 6, 3) - .5) * 3, 4); w = .3 * np.sqrt(np.clip(s * 7, 0, 1)) * (1 - s) ** .75; d = 1 - np.abs(Y + (N2(X * 2.2 + i * .9, np.full_like(X, 3.), 2) - .5) * .25 * s) / np.maximum(w, .004); a = sm(.0, .45, d - (flow < 9) * (s * 1.5) * (1 - flow) * 1.25 + .1) * (X < .96) * sm(1.0, .75, s); heat = d * .75 + (1 - s * 1.9) * .55 + (flow - .5) * .7; halo = g_(a, 11) * .6; put('comet%d' % i, np.where(a > halo, heat, .25), np.maximum(a, halo), .8, .5)
if want('fog'):             # a slow curl of vapour
    x, y = grid(380); R = np.hypot(x, y); t = np.arctan2(y, x)
    for i in range(2): T = t + R * (2.6 if i else -2.2); X, Y = np.cos(T) * R, np.sin(T) * R; b = N1(X * 2.6 + 30 + i * 40, Y * 2.6 + 30, 5); l = 1 - np.abs(N2(X * 3.4 + 7 + i * 20, Y * 3.4 + 7, 4) - .5) * 5; a = sm(.98, .35, R + (b - .5) * .55) * sm(.3, .72, b * .75 + np.clip(l, 0, 1) * .35); put('fog%d' % i, b * .55 + np.clip(l, 0, 1) * .5, a * .92)
if want('vortex'):          # a whirl that swallows the light: dark within, burning at the edge
    x, y = grid(460); R = np.hypot(x, y); t = np.arctan2(y, x); T = t + 3.2 * np.log(R + .06); arms = .5 + .5 * np.cos(T * 4); thr = N1(np.cos(T) * R ** .3 * 9 + 40, np.sin(T) * R ** .3 * 9 + 40, 4); m = sm(.12, .36, R) * sm(.98, .6, R); a = m * sm(.35, .95, arms * .62 + thr * .75) ; heat = arms * .55 + thr * .5 + np.exp(-((R - .3) / .1) ** 2) * .55 - .15; put('vortex', heat, np.maximum(a, g_(a, 10) * .6)); e = np.exp(-((R - .3) / .035) ** 2) * (.6 + .6 * thr); put('eyering', e + .1, np.maximum(np.clip(e, 0, 1), g_(e, 10) * .8))
if want('crack'):           # the ground breaks open and glows
    for i in range(3):
        S = 440; im = Image.new('L', (S * 2, S * 2)); dr = ImageDraw.Draw(im); rr = np.random.default_rng(40 + i)
        def grow(px, py, a, L, w, dep):
            pts = [(px, py)]; a0 = a; n_ = max(2, int(L / 62))
            for k in range(n_): a = a0 + (1 if k % 2 else -1) * rr.uniform(.12, .55); l = L / n_ * rr.uniform(.7, 1.3); px += math.cos(a) * l; py += math.sin(a) * l; pts.append((px, py)); (dep < 1 and k and rr.random() < .55) and grow(px, py, a0 + rr.choice([-1, 1]) * rr.uniform(.6, 1.1), L * .34, w * .5 * (1 - k / n_), dep + 1)
            m = len(pts) - 1; left, right = [], []
            for k, p in enumerate(pts): q0, q1 = pts[max(0, k - 1)], pts[min(m, k + 1)]; nx, ny = -(q1[1] - q0[1]), q1[0] - q0[0]; l = math.hypot(nx, ny) or 1; h = w * (1 - k / m) * .5 + .8; left.append((p[0] + nx / l * h, p[1] + ny / l * h)); right.append((p[0] - nx / l * h, p[1] - ny / l * h))
            dr.polygon(left + right[::-1], fill=255)
        for k in range(8): grow(S, S, k * 2 * math.pi / 8 + rr.normal(0, .2), rr.uniform(250, 400), 26, 0)
        c = np.asarray(im.resize((S, S), Image.LANCZOS)) / 255.; x, y = grid(S); R = np.hypot(x, y); g1 = g_(c, 5); fade = sm(.98, .5, R); put('crack%d' % i, c * (1.15 - R * .5) + g1 * .5, (np.maximum(c, g1 * 1.1) + g_(c, 18) * .55) * fade)
if want('rune'):            # a circle of signs
    S = 1040; im = Image.new('L', (S, S)); d = ImageDraw.Draw(im); C = S / 2; ring = lambda R, w: d.ellipse([C - R, C - R, C + R, C + R], outline=255, width=w); P = lambda a, R: (C + math.cos(a) * R, C + math.sin(a) * R)
    ring(490, 9); ring(470, 3); ring(372, 5); ring(214, 4); [d.line([P(a, 474), P(a, 490 - (0 if k % 6 else 40))], fill=230, width=4) for k in range(72) for a in [k * math.pi / 36]]
    for s in (0, 1): d.polygon([P(k * 1.5708 + s * .7854, 372) for k in range(4)], outline=255, width=5)
    for k in range(12):
        a = k * math.pi / 6; x0, y0 = P(a, 421)
        if k % 3 == 0: d.ellipse([x0 - 24, y0 - 24, x0 + 24, y0 + 24], fill=255); x1, y1 = P(a + .035, 429); d.ellipse([x1 - 21, y1 - 21, x1 + 21, y1 + 21], fill=0)
        else: rr_ = 13 if k % 3 == 1 else 8; d.ellipse([x0 - rr_, y0 - rr_, x0 + rr_, y0 + rr_], outline=255, width=5)
    c = np.asarray(im.resize((520, 520), Image.LANCZOS)) / 255.; g1 = g_(c, 6) * 1.1; put('rune', c * .9 + g1 * .3, np.maximum(c, g1))
def down(a): return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4      # drawn twice as large and made small: crisp edges without steps
if want('edge'):            # a sharp steel sweep (the player's wish: like the great role-playing games): a razor line at the outer edge, a blade body brushed like metal, a second fine line inside
    W = 640; x, y = grid(W * 2); R = np.hypot(x, y); t = np.arctan2(y, x); n = 8; br = N1(t * 2.4 + 3, R * 120, 2); br2 = N2(t * 5, R * 260, 2); px = 1 / W      # one pixel of the finished picture
    for i in range(n):
        q = (i + .6) / n; head = -2.1 + 4.3 * ease(q * 1.9); tail = -2.1 + 4.3 * ease(max(0, q * 1.55 - .55)); u = np.clip((t - tail) / max(.05, head - tail), 0, 1); on = sm(tail - .02, tail + .3, t) * sm(head + .012, head - .012, t)
        w = .33 * np.sin(np.pi * np.clip(u * .8 + .13, 0, 1)) ** .9 * (1 - .4 * q) + .004; d = (.955 - R) / w
        line = sm(2.4 * px, 0, np.abs(R - .955) - 1.6 * px - 2.2 * px * u * (1 - q)) * on * sm(0, .12, u)
        body = sm(-.02, .03, d) * sm(1.0, .9, d) * on; k = np.clip(1 - d, 0, 1)
        streak = sm(.53, .6, br) * .34 - sm(.55, .66, 1 - br) * .2 + (br2 - .5) * .22
        inner = sm(3.0 * px, 0, np.abs(R - (.955 - w * .52)) - .8 * px) * on * sm(.15, .5, u); tip = sm(2.2 * px, 0, np.abs(R - (.955 - w * 1.02)) - .5 * px) * on * sm(.3, .7, u)
        a = body * (.2 + .72 * k ** .9 + .3 * np.clip(streak, 0, 1)) * sm(0, .35, u + .08); heat = .06 + .5 * k ** 1.7 + streak * (.35 + .65 * k)
        a = np.clip(a, 0, 1) * (1 - q ** 3 * .75); heat = np.maximum(heat, inner * .92); a = np.maximum(a, inner * .9 * (1 - q)); a = np.maximum(a, tip * .55 * (1 - q)); heat = np.maximum(heat, tip * .7)
        heat = np.where(line > .02, np.maximum(heat, line * 1.05), heat); a = np.maximum(a, line * (1 - q ** 4 * .8))
        put('edge%d' % i, down(np.clip(heat, 0, 1)), down(np.clip(a, 0, 1)))
if want('crest'):           # one flying cut: a short crescent with a razor edge in front, pointed ends, fine streaks trailing
    W = 640; x, y = grid(W * 2); R = np.hypot(x, y); t = np.arctan2(y, x); px = 1 / W; br = N1(t * 3 + 7, R * 110, 2)
    end = sm(1.22, .55, np.abs(t)); w = .34 * np.clip(np.cos(t * 1.29), 0, 1) ** 1.5 + .003; d = (.955 - R) / w
    line = sm(2.4 * px, 0, np.abs(R - .955) - .6 * px - 3.6 * px * end) * sm(1.24, 1.1, np.abs(t)); body = sm(-.03, .03, d) * sm(1.0, .75, d) * (np.abs(t) < 1.22); k = np.clip(1 - d, 0, 1); streak = sm(.53, .6, br) * .36 - sm(.55, .66, 1 - br) * .2
    trail = np.exp(-((d - 1.25) / .5) ** 2) * sm(.6, .72, br) * .45 * end * (d > .9)
    a = np.clip(body * (.15 + .8 * k + .3 * np.clip(streak, 0, 1)), 0, 1); a = np.maximum.reduce([a, line, trail]); heat = .05 + .62 * k ** 2 + streak * (.3 + .7 * k); heat = np.where(line > .02, np.maximum(heat, line * 1.05), heat); heat = np.where(trail > a * .9, .4, heat)
    put('crest', down(np.clip(heat, 0, 1)), down(np.clip(a, 0, 1)))
if want('rim'):             # the whole circle as one fine line, with a second, finer one inside and small ticks
    W = 640; x, y = grid(W * 2); R = np.hypot(x, y); t = np.arctan2(y, x); px = 1 / W
    a = sm(2.4 * px, 0, np.abs(R - .955) - 1.7 * px); b = sm(2 * px, 0, np.abs(R - .915) - .5 * px) * .75; tick = sm(2 * px, 0, np.abs(((t * 36 / (2 * np.pi)) % 1) - .5) * R * (2 * np.pi / 36) - 1.2 * px) * (R > .915) * (R < .955) * .8
    glow = np.exp(-((R - .945) / .02) ** 2) * .3; al = np.maximum.reduce([a, b, tick, glow]); heat = np.maximum.reduce([a, b * .9, tick * .8, glow * .9]); put('rim', down(heat), down(al))
if __name__ == '__main__':
    OUT.sort(key=lambda q: -q[1].height); W = 4096; x = y = 2; h = 0; pos = {}; sheet = Image.new('RGBA', (W, 4096))
    for n, im, ax, ay in OUT:
        if x + im.width + 3 > W: x = 2; y += h + 3; h = 0
        sheet.paste(im, (x, y)); pos[n] = [x, y, im.width, im.height, round(ax, 1), round(ay, 1)]; x += im.width + 3; h = max(h, im.height)
    sheet = sheet.crop((0, 0, W, (y + h + 6) // 4 * 4)); out = os.path.join(H, '..', 'src', 'art', 'magic.webp') if not ONLY else os.path.join(os.environ.get('WORK', '/tmp'), 'magic.webp'); sheet.save(out, quality=86, method=5, alpha_quality=92, exact=False); print(sheet.size, os.path.getsize(out) // 1024, 'KB')
    if not ONLY: json.dump(pos, open(os.path.join(H, '..', 'src', 'magic.json'), 'w'), separators=(',', ':'))
