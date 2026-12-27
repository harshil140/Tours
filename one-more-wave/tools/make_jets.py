"""The unbroken jets of fire: src/painted/j_flame.webp, j_plaguefire.webp, j_cyclone.webp (fire and pale wind). 16 pictures (4 x 4) that loop without a seam; the jet runs from left to right.
   python tools/make_jets.py [preview.png]      (numpy, scipy, pillow)
   Turbulence slides along the jet in layers that repeat a whole number of times per loop. Plaguefire is dark green throughout; in the cyclone fire and wind swirl through each other."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
W, H, N, SS = 512, 192, 16, 2; w, h = W * SS, H * SS; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
u, v = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h * 2 - 1); smooth = lambda a: (lambda q: q * q * (3 - 2 * q))(np.clip(a, 0, 1))
def noise(seed, period, cells, octaves=4):        # periodic along x; x in units of the jet's length, y in widths
    r = np.random.default_rng(seed); g = []; amp = 1.
    for o in range(octaves): a = r.standard_normal((cells * 4 * 2 ** o, max(2, cells * 2 ** o))); g.append((a, amp)); amp *= .55
    def f(x, y):
        out = 0; tot = 0
        for a, m in g: out = out + m * nd.map_coordinates(a, [(y * .25 + .5) * a.shape[0], x / period * a.shape[1]], order=3, mode='grid-wrap'); tot += m * m
        return out / tot ** .5
    return f
big, mid, fine, tint, wob = noise(1, 1., 4), noise(2, .5, 4), noise(3, .5, 9, 3), noise(4, 1., 3, 3), noise(5, 1., 2, 2)
def ramp(stops, t):
    p = [q for q, _ in stops]; c = np.array([[(int(k[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)] for _, k in stops]); return np.stack([np.interp(t, p, c[:, i]) for i in range(3)], -1)
FIRE = [(0, '#c81e08'), (.22, '#f0440c'), (.45, '#ff861c'), (.68, '#ffc23c'), (.88, '#ffeb9a'), (1, '#fffbe6')]
VENOM = [(0, '#0b3a1c'), (.2, '#17592a'), (.42, '#1f7030'), (.62, '#37903a'), (.8, '#4fae3a'), (.95, '#8fd45a'), (1, '#c9f58a')]   # the greens of the Venom tower's own shot (CUT.venom in art-light.js)
WIND = [(0, '#8fb4c4'), (.35, '#bcd8e2'), (.7, '#e2f1f6'), (1, '#ffffff')]; GOLD = [(0, '#ee8a30'), (.4, '#ffc070'), (1, '#fff6e0')]
def frame(k, venom):
    s = k / N; y0 = v + .10 * smooth(u * 1.3) * wob(u - s, v * .3)
    half = .1 + .66 * u ** .85; q = y0 / half
    n = .55 * big(u - s, q * .55) + .4 * mid(u - s * 1.5, q * .6) + .24 * fine(u - s * 2, q * .7)
    d = 1 - abs(q) ** 1.7 * (.78 + .1 * u) + n * (.1 + .36 * smooth(u * 1.5)) - .16
    d -= 1.5 * smooth((u - .72 + .07 * n) / .3) ** 1.5; d *= smooth(u / .02)
    a = smooth(d / .55) * (.94 - .2 * u); heat = np.clip(d * .72 + .2 - .3 * u + .16 * n * (.3 + u), 0, 1); col = ramp(FIRE, heat)
    if venom == 1: col = ramp(VENOM, heat)          # the player's wish: venom takes the fire over completely
    if venom == 2:
        g = smooth(.5 + (.62 * tint(u - s, q * .5) + .2 * mid(u - s * 1.5, q * .6) + .5 * (u - .3) + .2 * (abs(q) - .5))); t = g[..., None]; M, P = ramp(GOLD, heat), ramp(WIND, heat); col = np.where(t < .5, col * (1 - 2 * t) + M * 2 * t, M * (2 - 2 * t) + P * (2 * t - 1))
    a *= smooth((1 - abs(v)) / .12) * smooth((1 - u) / .04); p = np.concatenate([col * a[..., None], a[..., None]], -1).reshape(H, SS, W, SS, 4).mean((1, 3)); al = p[..., 3:]
    return Image.fromarray(np.uint8(np.concatenate([(p[..., :3] / np.maximum(al, 1e-4)).clip(0, 1) ** (1 / 2.2), al], -1) * 255 + .5), 'RGBA')
sheets = []
for name, ven in (('flame', 0), ('plaguefire', 1), ('cyclone', 2)):
    o = Image.new('RGBA', (W * 4, H * 4)); [o.paste(frame(k, ven), (k % 4 * W, k // 4 * H)) for k in range(N)]; o.save(f'{OUT}/j_{name}.webp', quality=84, method=6); print(name, os.path.getsize(f'{OUT}/j_{name}.webp')); sheets.append(o)
if len(sys.argv) > 1: b = Image.new('RGBA', (W * 4, H * 4), (96, 130, 70, 255)); [b.alpha_composite(o.crop((0, 0, W * 4, H * 2)), (0, i * H * 2)) for i, o in enumerate(sheets)]; b.save(sys.argv[1])
