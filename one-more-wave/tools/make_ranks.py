"""The ranks of the Barracks: the same soldier in the colours of his path (tools/make_ranks.py, needs numpy and Pillow).
   red  = the Steel path, green = the Muster path; ..3 = the last level, his silver turned to gold trim.
   Reads src/painted/{a,x,d}_guard.webp, writes {a,x,d}_guard_<rank>.webp."""
import numpy as np
from pathlib import Path
from PIL import Image, ImageFilter
P = Path(__file__).resolve().parent.parent / 'src/painted'
CLOTH = {'red': (.985, 1.75, 1.12), 'green': (.41, 1.35, 1.1)}   # hue, saturation, light

def hsv(a):
    mx, mn = a.max(-1), a.min(-1); d = mx - mn + 1e-6; r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    return h, np.where(mx > 0, (mx - mn) / (mx + 1e-6), 0), mx
def rgb(h, s, v):
    h = (h % 1) * 6; i = np.floor(h); f = h - i; p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f)); i = i.astype(int) % 6
    return np.stack([np.choose(i, c) for c in ([v, q, p, p, t, v], [t, v, v, q, p, p], [p, p, t, v, v, q])], -1)
def soft(x, a, b): q = np.clip((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q)

for part in 'axd':
    im = np.asarray(Image.open(P / f'{part}_guard.webp').convert('RGBA')).astype(float) / 255; c, al = im[..., :3], im[..., 3:]
    h, s, v = hsv(c)
    a = al[..., 0]; own = soft(h, .50, .56) * (1 - soft(h, .74, .84)) * np.maximum(soft(s, .2, .34), soft(s, .06, .14) * (1 - soft(v, .42, .58)))   # blue, or dark with a breath of blue
    blur = lambda x, r: np.asarray(Image.fromarray((x * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))).astype(float) / 255
    near = blur(own * a, 2.2) / (blur(a, 2.2) + .02); cloth = np.clip(np.maximum(own, soft(near, .35, .6) * soft(h, .45, .55) * (1 - soft(h, .8, .9)) * (1 - soft(v, .5, .66))), 0, 1)   # and what lies between such cloth
    steel = (1 - soft(s, .16, .3)) * soft(v, .3, .5) * (1 - cloth)                                   # grey and lit
    for name, (hue, sat, lit) in CLOTH.items():
        new = rgb(np.full_like(h, hue), np.clip(np.maximum(s, .3) * sat, 0, .86), np.clip(v * lit, 0, 1)); base = c + (new - c) * cloth[..., None]
        for top in (False, True):
            out = base
            if top:   # warm light on the plates, shadows stay deep
                gold = np.stack([np.clip(v ** .9 * 1.12, 0, 1), np.clip(v ** 1.12 * .9, 0, 1), np.clip(v ** 1.7 * .56, 0, 1)], -1); out = base + (gold - base) * (steel * .82)[..., None]
            Image.fromarray((np.concatenate([np.clip(out, 0, 1), al], -1) * 255 + .5).astype('uint8')).save(P / f'{part}_guard_{name}{3 if top else ""}.webp', quality=88, method=6)
