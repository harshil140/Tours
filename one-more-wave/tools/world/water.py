"""Where the open water is, read from the rendered picture itself: python tools/world/water.py <id>. Writes src/painted/water_<id>.webp, 24 px per tile: red = water, green = the strip along the bank."""
import sys, numpy as np, scipy.ndimage as nd
from PIL import Image
t = sys.argv[1]; im = Image.open(f'src/painted/world_{t}.webp').convert('RGB'); w, h = round(38.4 * 24), round(21 * 24); a = np.asarray(im.resize((w * 2, h * 2), Image.LANCZOS)).astype(float)
r, g, b = a[..., 0], a[..., 1], a[..., 2]; hi = a.max(-1); wet = (np.minimum(g, b) - r > .22 * hi) & (hi > 34) & (np.abs(g - b) < .34 * hi); wet[:{'gorge': 410}.get(t, 0)] = False      # the blue baubles of the great tree are no river
wet = nd.binary_opening(nd.binary_closing(wet, iterations=2), iterations=2); lab, n = nd.label(wet); size = nd.sum(wet, lab, range(1, n + 1)); wet = np.isin(lab, 1 + np.flatnonzero(size > 2500)); wet = nd.binary_fill_holes(wet) & (nd.uniform_filter(wet.astype(float), 9) > .35)
d = nd.distance_transform_edt(wet) / 2; soft = np.clip(d / 2.2, 0, 1); edge = np.clip(1 - np.abs(d - 2.4) / 3.2, 0, 1) * (d > 0)
o = np.zeros((h * 2, w * 2, 3), 'uint8'); o[..., 0] = soft * 255; o[..., 1] = edge * 255
Image.fromarray(o).resize((w, h), Image.LANCZOS).save(f'src/painted/water_{t}.webp', quality=82, method=6); print('boxes', [[round(float(v), 2) for v in (sl[1].start / 48 - 3.75, sl[0].start / 48 - 3.15, sl[1].stop / 48 - 3.65, sl[0].stop / 48 - 3.05)] for sl in nd.find_objects(nd.label(nd.binary_dilation(wet, iterations=3))[0])]); print(t, im.size, f'{wet.mean():.1%} water')
