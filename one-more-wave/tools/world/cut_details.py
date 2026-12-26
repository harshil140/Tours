"""Cuts the ground details out of the user's painted sheets (flat magenta behind them): python -I tools/world/cut_details.py <folder with the 8 pictures> <out folder>
   Writes one RGBA picture per piece, <sheet>_<n>.png, and the two ground textures made seamless."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
D, O = sys.argv[1:3]; os.makedirs(O, exist_ok=True)
SHEETS = {'autumn_leaves': (3, 3), 'autumn_plants': (4, 4), 'autumn_stones': (4, 3), 'winter_drifts': (3, 3), 'winter_plants': (4, 4), 'winter_stones': (4, 3)}
# pieces made of hair-thin blades or twigs: their own few colours, laid over the painted light and dark
STRAW, GREEN, TWIG = (1.24, 1.02, .56), (.98, 1.08, .5), (1.07, .99, .93)
THIN = {'autumn_plants': {0: GREEN, 1: GREEN, 2: GREEN, 6: GREEN, 7: STRAW, 8: GREEN, 9: (1.12, 1.05, .5)}, 'winter_plants': {0: STRAW, 1: STRAW, 2: (1.25, 1, .66), 3: (1.18, 1, .78), 5: TWIG, 6: TWIG, 11: STRAW}, 'winter_stones': {8: TWIG}}
def tint(name, c, a, nx, ny):
    H, W = a.shape
    for n, hue in THIN.get(name, {}).items():
        v = np.s_[n // nx * H // ny:(n // nx + 1) * H // ny, n % nx * W // nx:(n % nx + 1) * W // nx]; p = c[v]; r, g, b = p[..., 0], p[..., 1], p[..., 2]; L = p @ np.array([.3, .59, .11]); t = np.array(hue); t = t / (t @ np.array([.3, .59, .11]))
        petal = np.clip((np.minimum(np.minimum(r, g), b) - 150) / 30, 0, 1)                    # white petals and snow
        petal = np.maximum(petal, np.clip((b - r - 14) / 20, 0, 1) * (hue != TWIG)); petal = np.maximum(petal, np.clip((r - 1.75 * g) / 25, 0, 1) * (hue == TWIG))
        if name == 'autumn_plants': petal = np.maximum(petal, np.clip((np.minimum(r, g) - 1.9 * b - 60) / 30, 0, 1))      # buttercups
        k = (1 - petal)[..., None]; c[v] = np.clip(p * (1 - k) + L[..., None] * t * k, 0, 255)
    return c
for name, (nx, ny) in SHEETS.items():
    p = np.asarray(Image.open(f'{D}/{name}.png').convert('RGB')).astype('f4'); r, g, b = p[..., 0], p[..., 1], p[..., 2]
    back = np.median(p[:40].reshape(-1, 3), 0); full = min(back[0], back[2]) - back[1]; over = np.minimum(r, b) - g; over = np.where(over > 0, over + .6 * g * np.clip(over / 34, 0, 1), over)      # thin blades: straw and leaves hold little blue, so more of a pinkish pixel is background
    a = np.clip(1 - over / full, 0, 1); a = np.clip((a - .1) / .8, 0, 1); k = np.maximum(a, .05)[..., None]
    c = np.clip((p - (1 - k) * back) / k, 0, 255)
    warm = c[..., 0] > c[..., 1]; c[..., 2] = np.where(warm, np.minimum(c[..., 2], c[..., 1]), c[..., 2])
    # rims and thin blades borrow the colour of the solid part beside them, so nothing keeps a pink or a green edge
    solid = (a > .97) & (over < 12); near = c.copy(); done = np.zeros(a.shape, 'f4')
    for sg in (3, 9, 26):
        w = nd.gaussian_filter(solid.astype('f4'), sg); m = np.dstack([nd.gaussian_filter(c[..., n] * solid, sg) for n in range(3)]) / np.maximum(w, 1e-5)[..., None]
        use = (1 - done) * np.clip(w * 12, 0, 1); near = near * (1 - use[..., None]) + m * use[..., None]; done += use
    lum = lambda z: z @ np.array([.3, .59, .11], 'f4'); near *= np.clip(lum(c) / np.maximum(lum(near), 1), .75, 1.2)[..., None]
    t = np.clip(np.maximum((.97 - a) / .25, over / 30), 0, 1)[..., None]; c = np.clip(c * (1 - t) + near * t, 0, 255)
    c = tint(name, c, a, nx, ny)
    q = np.dstack([c, a * 255]).round().astype('u1'); H, W = a.shape
    for j in range(ny):
        for i in range(nx):
            cell = q[j * H // ny:(j + 1) * H // ny, i * W // nx:(i + 1) * W // nx]; m = cell[..., 3] > 24; ys, xs = np.where(m.any(1))[0], np.where(m.any(0))[0]
            t = cell[max(0, ys[0] - 2):ys[-1] + 3, max(0, xs[0] - 2):xs[-1] + 3]; Image.fromarray(t).save(f'{O}/{name}_{j * nx + i}.png')
            if min(ys[0], xs[0]) < 2 or ys[-1] > cell.shape[0] - 3 or xs[-1] > cell.shape[1] - 3: print('touches its cell:', name, j * nx + i)
for name in ('autumn_ground', 'winter_ground'):      # the clean upper left part, its far edges melted into the near ones
    p = np.asarray(Image.open(f'{D}/{name}.png').convert('RGB')).astype('f4'); N, L = 1500, 200; w = (np.arange(L) + .5) / L
    t = p[:N + L, :N + L].copy(); t[:, :L] = t[:, :L] * w[None, :, None] + t[:, N:] * (1 - w)[None, :, None]; t = t[:, :N]; t[:L] = t[:L] * w[:, None, None] + t[N:] * (1 - w)[:, None, None]
    Image.fromarray(t[:N].round().astype('u1')).save(f'{O}/{name}.png')
