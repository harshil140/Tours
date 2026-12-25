"""python3 -I tools/slice_attacks.py <folder of attacks_1> <folder of attacks_2>
Turns the black-background attack sheets into see-through strips: z_ (hits and loops, 7 frames), q_ (shots, 5 to 7 frames), b_ (beams, 6 rows).
Brightness becomes opacity. The last frame of a sheet is left out: it is nearly empty and carries the generator's mark."""
import os, re, sys, numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src'); A, B = sys.argv[1:3]; hits, shots = [], []
def clear(im, floor=9, gamma=.74):
    a = np.asarray(im.convert('RGB')).astype('f4'); m = a.max(-1); k = np.clip((m - floor) / (255 - floor), 0, 1); c = a / np.maximum(m, 1)[..., None] * np.minimum(255, m * .35 + 165)[..., None]
    return np.dstack([np.clip(c, 0, 255), 255 * k ** gamma])
def tint(a, f): a = a.copy(); a[..., :3] = np.clip(f(a[..., :3]), 0, 255); return a
def save(a, name, q=82): Image.fromarray(a.astype('u1')).save(os.path.join(R, 'painted', name + '.webp'), quality=q, method=6, alpha_quality=86)
def cells(p, use, floor=9): im = Image.open(p); return [clear(im.crop((i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512)), floor) for i in use]
def strip(cs, name, k, col=None):
    al = np.max([c[..., 3] for c in cs], 0) > 14; ys, xs = np.where(al.any(1))[0], np.where(al.any(0))[0]; x0, x1, y0, y1 = max(0, xs[0] - 3), min(512, xs[-1] + 4), max(0, ys[0] - 3), min(512, ys[-1] + 4)
    w, h = round((x1 - x0) * k), round((y1 - y0) * k); out = np.zeros((h, w * len(cs), 4), 'f4')
    for i, c in enumerate(cs):
        c = c[y0:y1, x0:x1].copy(); p = c.copy(); p[..., :3] *= p[..., 3:] / 255; p = np.asarray([np.asarray(Image.fromarray(p[..., j], 'F').resize((w, h), Image.LANCZOS)) for j in range(4)]).transpose(1, 2, 0)
        p[..., :3] = p[..., :3] / np.maximum(p[..., 3:], 1) * 255; out[:, i * w:i * w + w] = np.clip(p, 0, 255)
    save(tint(out, col) if col else out, name); return x0, y0, x1, y1
GREEN = lambda c: np.stack([c[..., 1] * .62, c[..., 0] * .74, c[..., 2] * .42], -1); COLD = lambda c: np.stack([c[..., 2] * .55 + c[..., 0] * .3, c[..., 1] * .75 + c[..., 0] * .2, c[..., 0]], -1)
# hits and loops: file, name, scale, the ground point in the 512 cell
for f, n, k, gy in [('mortar_blast', 'explosion', .5, 391), ('frost_hit', 'ice', .4, 307), ('burning_loop', 'burn', .42, 412), ('poisoned_loop', 'poison', .42, 440), ('venom_hit', 'acid', .42, 376), ('gold_hit', 'gold', .4, 420), ('soul_hit', 'magic', .42, 393), ('tesla_hit', 'zap', .42, 352), ('sun_hit', 'sun', .4, 360), ('bolt_hit', 'chip', .4, 285)]:
    x0, y0, x1, y1 = strip(cells(os.path.join(B, f + '_sheet.png'), range(7), 30 if n in ('explosion', 'magic', 'sun') else 9), 'z_' + n, k); hits.append(f'{n}: [{x1 - x0}, {y1 - y0}, {256 - x0}, {gy - y0}]')
for f, n, use, col in [('fire_shot', 'fire', range(6), None), ('fire_shot', 'gas', range(6), GREEN), ('frost_shot', 'frost', range(1, 6), None), ('venom_shot', 'venom', range(6), None), ('soul_shot', 'soul', range(1, 6), None), ('wind_gust', 'wind', range(7), None)]:
    cs = cells(os.path.join(A, f + '_sheet.png'), use)
    if n == 'frost':     # the tails were cut off by the edge of the cell: let them thin out instead
        for c in cs: s = np.where((c[..., 3] > 20).sum(0) > 6)[0][0]; r = np.clip((np.arange(512) - s) / 95, 0, 1); c[..., 3] *= r * r * (3 - 2 * r)
    x0, y0, x1, y1 = strip(cs, 'q_' + n, .5, col); shots.append(f'{n}: [{x1 - x0}, {y1 - y0}, {len(cs)}]')
for f, n, col in [('tesla_beam', 'tesla', None), ('sun_beam', 'sun', None), ('sun_beam', 'prism', COLD), ('drain_beam', 'drain', None)]:
    a = clear(Image.open(os.path.join(A, f + '_sheet.png')).crop((0, 0, 2048, 768)).resize((1024, 384), Image.LANCZOS), 5)
    y = np.abs(np.arange(384) % 64 - 31.5) / 32; a[..., 3] *= np.clip((1 - y) * 5, 0, 1)[:, None]; save(tint(a, col) if col else a, 'b_' + n)
p = os.path.join(R, 'art-sheets.js'); s = open(p).read(); m = re.search(r'const META = \{ (.*?) \};', s, re.S); old = dict(re.findall(r'(\w+): (\[[^\]]*\])', m[1])); old.update(dict(re.findall(r'(\w+): (\[[^\]]*\])', ', '.join(hits)))); open(p, 'w').write(s[:m.start(1)] + ', '.join(f'{k}: {v}' for k, v in old.items()) + s[m.end(1):])
p = os.path.join(R, 'art-light.js')
if os.path.exists(p): s = open(p).read(); open(p, 'w').write(re.sub(r'const SHOT = \{.*?\};', lambda _: 'const SHOT = { ' + ', '.join(shots) + ' };', s, count=1, flags=re.S))
print(hits, shots)
