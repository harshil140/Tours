"""The foot of the waterfall on Citadel Walk: the render has flat white blobs there; this paints churning water over them, once, after a new render.
python -I tools/world/foam.py <folder with the untouched citadel_3_0.webp and citadel_4_0.webp and world_citadel.webp> <out folder>"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
D, O = sys.argv[1:3]; W = 1056; a, b = (np.array(Image.open(f'{D}/citadel_{n}_0.webp').convert('RGB')).astype(float) for n in (3, 4)); im = np.concatenate([a, b], 1)
X0, Y0, X1, Y1 = 500, 350, 1300, 924; p = im[Y0:Y1, X0:X1].copy(); H, L = p.shape[:2]; Y, X = np.mgrid[:H, :L].astype(float); r, g, bl = p[..., 0], p[..., 1], p[..., 2]; hi, lo = p.max(-1), p.min(-1)
box = (X > 160) & (X < 476) & (Y > 230) & (Y < 372); blob = box & (lo > 128) & (hi - lo < 52) & (bl >= r - 2)
spike = (X > 232) & (X < 470) & (Y > 196) & (Y < 262) & (hi < 150) & (np.abs(r - bl) < 34) & (lo > 55); spike = nd.binary_opening(spike, iterations=2)
hole = nd.binary_closing(nd.binary_dilation(blob | spike, iterations=3), iterations=4) & (X > 162) & (X < 474); tree = (r > bl + 30) & (r > 70); hole &= ~nd.binary_opening(tree, iterations=2)
rng = np.random.default_rng(5); noise = lambda sy, sx: (lambda n: (n - n.min()) / (n.max() - n.min()))(nd.gaussian_filter(rng.standard_normal((H, L)), (sy, sx)))
# under the foam: the fall runs on down, then the pool
up = np.clip(Y - 78, 0, H - 1).astype(int); side = np.where(X > 372, 744 - X, X).astype(int); fall = p[up, side]      # mirrored where the red tree hangs in front
pool = np.array([64., 88., 104.]) * (0.86 + .3 * noise(9, 20))[..., None]; t = np.clip((Y - 238) / 26, 0, 1)[..., None]; base = fall * (1 - t) + pool * t; soft = nd.gaussian_filter(hole.astype(float), 1.4)[..., None]; q = p * (1 - soft) + base * soft
# foam: dense where the water strikes, torn into lace as it drifts away
wet = hole | (bl > r + 6) & (X > 170) & (X < 474) & (Y > 190); wet = nd.gaussian_filter(nd.binary_opening(wet, iterations=2).astype(float), 2.2); edge = 262 + 10 * np.sin(X / 23) + 26 * (noise(4, 26) - .5) - 9 * np.cos((X - 318) / 70)
d = Y - edge; dens = np.where(d < 0, np.exp(-(d / 24) ** 2), np.exp(-(np.maximum(d, 0) / 62) ** 1.5)); lace = 1 - np.abs(noise(5, 7) - .5) * 5.2; fine = 1 - np.abs(noise(2.2, 3.2) - .5) * 5; grain = noise(1.1, 1.3)
al = np.clip(dens * 1.25 - .12 + (np.clip(lace, 0, 1) * .5 + np.clip(fine, 0, 1) * .36 - .42) * np.clip(1.5 - dens, .45, 1.1) * (dens > .02), 0, 1) * wet; puff = noise(9, 13) * .6 + noise(4, 5) * .4
light = np.stack([176 + 58 * puff, 196 + 50 * puff, 206 + 45 * puff], -1) + (grain[..., None] - .5) * 26; q = q * (1 - .93 * al[..., None]) + light * .93 * al[..., None]
im[Y0:Y1, X0:X1] = np.clip(q, 0, 255); im = im.astype('uint8'); Image.fromarray(im[Y0:Y1, X0:X1]).save(sys.argv[3]) if len(sys.argv) > 3 else None
for i, n in enumerate((3, 4)): Image.fromarray(im[:, i * W:i * W + W]).save(f'{O}/hd/citadel_{n}_0.webp', quality=90, method=6)
w = Image.open(f'{D}/world_citadel.webp').convert('RGB'); s = w.width / 8448; w.paste(Image.fromarray(im[Y0:Y1, X0:X1]).resize((round(L * s), round(H * s)), Image.LANCZOS), (round((3 * W + X0) * s), round(Y0 * s))); w.save(f'{O}/world_citadel.webp', quality=92, method=6)
