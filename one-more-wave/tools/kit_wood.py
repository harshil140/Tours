"""Puts the rosewood of make_wood.py into the painted round buttons, once: python tools/kit_wood.py     (needs numpy, scipy, pillow; run on fresh cuts from slice_ui.py)"""
import os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
K = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'ui-art'); op = lambda n: np.array(Image.open(f'{K}/{n}.webp').convert('RGBA')).astype(float)
save = lambda n, a: Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(f'{K}/{n}.webp', quality=90, method=6)
def disc(n, cx, cy, r, keep, ox, oy, lift):
    a = op(n); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; d = np.hypot(x - cx, y - cy); m = np.clip(r - d, 0, 2) / 2 * keep(x, y)
    tex = np.array(Image.open(f'{K}/wood.webp').convert('RGB').resize((420, 420), Image.LANCZOS)).astype(float)[oy:oy + h, ox:ox + w]
    shade = np.clip((r - d) / 16, 0, 1) ** .7 * .75 + .25; glow = 1 + .35 * np.exp(-((x - cx + r * .3) ** 2 + (y - cy + r * .35) ** 2) / (r * .6) ** 2)      # sunk under the rim, a soft shine from the upper left
    a[..., :3] = a[..., :3] * (1 - m[..., None]) + tex * (lift * shade * glow * m)[..., None]
    if not n.endswith('on'): a[int(h * .82):, int(w * .86):, 3] *= (np.hypot(x - cx, y - cy) < r + 32)[int(h * .82):, int(w * .86):]
    save(n, a)
for n in ('btn-towers', 'btn-towers-on'):
    if os.path.exists(f'{K}/{n}.webp'): disc(n, 114, 146, 83, lambda x, y: np.clip((y - 90) / 5, 0, 1), 60, 40, 1.35 if n.endswith('on') else 1.05)
def bag(x, y):                                          # the bag and its jewel stay as painted
    im = Image.new('L', x.shape[::-1]); ImageDraw.Draw(im).polygon([(73, 75), (98, 65), (106, 53), (133, 46), (146, 60), (146, 69), (166, 75), (151, 98), (156, 111), (177, 135), (173, 156), (150, 174), (90, 174), (64, 150), (63, 127), (86, 107), (79, 92)], fill=255)
    return 1 - np.clip(nd.gaussian_filter(np.array(im) / 255., 1.1) * 1.15, 0, 1)
disc('btn-relics', 119, 128, 94, bag, 150, 120, 1.05)
