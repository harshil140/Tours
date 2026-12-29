"""Where the open water is, read from the rendered picture itself: python tools/world/water.py <id>. Writes src/painted/water_<id>.webp, 24 px per tile: red = water, green = the strip along the bank."""
import sys, json, numpy as np, scipy.ndimage as nd
from PIL import Image
t = sys.argv[1]; X0, Y0, X1, Y1 = json.load(open(f'tools/world/{t}.json')).get('view', [-3.7, -3.1, 34.7, 17.9]); im = Image.open(f'src/painted/world_{t}.webp').convert('RGB'); w, h = round((X1 - X0) * 24), round((Y1 - Y0) * 24); a = np.asarray(im.resize((w * 2, h * 2), Image.LANCZOS)).astype(float)
r, g, b = a[..., 0], a[..., 1], a[..., 2]; hi = a.max(-1); wet = (np.minimum(g, b) - r > .22 * hi) & (hi > 34) & (np.abs(g - b) < .34 * hi); wet[:{'gorge': 410, 'garden': 456}.get(t, 0)] = False      # garden: the blue roofs of the palace are no water
if t == 'winter': yy, xx = np.mgrid[0:h * 2, 0:w * 2]; lx, ly, lw, lh = json.load(open('tools/world/winter.json'))['lake']; wet &= np.hypot((xx / 48 + X0 - lx) / lw, (yy / 48 + Y0 - ly) / lh) > 1.12; R = json.load(open('tools/world/winter.json'))['river']; rv = np.concatenate([np.linspace(p, q, 40) for p, q in zip(R[:-1], R[1:])]); near = np.full(wet.shape, 9.)
if t == 'winter':      # ice does not run, and blue shadows under dark firs are no water: only what lies on the brook
    for px, py in rv: near = np.minimum(near, np.hypot(xx / 48 + X0 - px, yy / 48 + Y0 - py))
    wet &= near < .72      # the blue baubles of the great tree are no river
wet = nd.binary_opening(nd.binary_closing(wet, iterations=2), iterations=2); lab, n = nd.label(wet); size = nd.sum(wet, lab, range(1, n + 1)); wet = np.isin(lab, 1 + np.flatnonzero(size > {'autumn': 700, 'ruins': 700, 'winter': 700}.get(t, 2500))); wet = (wet if t == 'ruins' else nd.binary_fill_holes(wet)) & (nd.uniform_filter(wet.astype(float), 9) > .35)
d = nd.distance_transform_edt(wet) / 2; soft = np.clip(d / 2.2, 0, 1); edge = np.clip(1 - np.abs(d - 2.4) / 3.2, 0, 1) * (d > 0)
o = np.zeros((h * 2, w * 2, 3), 'uint8'); o[..., 0] = soft * 255; o[..., 1] = edge * 255
Image.fromarray(o).resize((w, h), Image.LANCZOS).save(f'src/painted/water_{t}.webp', quality=82, method=6); print('boxes', [[round(float(v), 2) for v in (sl[1].start / 48 + X0 - .05, sl[0].start / 48 + Y0 - .05, sl[1].stop / 48 + X0 + .05, sl[0].stop / 48 + Y0 + .05)] for sl in nd.find_objects(nd.label(nd.binary_dilation(wet, iterations=3))[0])]); print(t, im.size, f'{wet.mean():.1%} water')
