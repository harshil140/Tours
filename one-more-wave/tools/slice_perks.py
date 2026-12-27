"""python3 -I tools/slice_perks.py <folder with perks_towers.png, perks_hero.png, perks_fortune.png, perks_citadel.png, monster_gate.png, sword_hit_sheet.png>
Perk emblems (p_<perk>.webp), the monster gate (rift.webp, its opening cut clear so that the swirl turns behind the arch) and the sword stroke (z_sword.webp)."""
import os, sys, re, numpy as np
from PIL import Image
from scipy import ndimage as nd
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src'); P = sys.argv[1]
def small(a, w, h):
    f = a.astype('f4'); f[..., :3] *= f[..., 3:] / 255
    f = np.dstack([np.asarray(Image.fromarray(f[..., j], 'F').resize((w, h), Image.LANCZOS)) for j in range(4)]); f[..., :3] = f[..., :3] / np.maximum(f[..., 3:], 1) * 255
    return Image.fromarray(np.clip(f, 0, 255).round().astype('u1'))
def save(im, name, q=90): im.save(os.path.join(R, 'painted', name + '.webp'), quality=q, method=6, alpha_quality=92)
def mend(a, wide):
    """the background remover ate holes into white metal and glass: they are filled from their rims. A gap framed by gold or wood is meant to be there"""
    solid = a[..., 3] > 128; lab, n = nd.label(~solid); out = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])); hole = np.zeros_like(solid)
    if wide: hole |= nd.binary_closing(np.pad(solid, 60), nd.generate_binary_structure(2, 1), iterations=wide)[60:-60, 60:-60] & ~solid & (nd.distance_transform_edt(solid | (lab == 0)) >= 0); l2, m = nd.label(hole); hole = np.isin(l2, [i for i in range(1, m + 1) if (l2 == i).sum() > 90 and pale(a, l2 == i, solid)])
    for i in range(1, n + 1):
        m = lab == i
        if i not in out and m.sum() > 12 and pale(a, m, solid): hole |= m
    if not hole.any(): return a, 0
    hole = nd.binary_dilation(hole, iterations=3); f = a.astype('f4'); near = nd.distance_transform_edt(hole | ~solid, return_distances=False, return_indices=True); v = f[near[0], near[1], :3]
    for s in (24, 12, 6, 3, 1.5):
        for _ in range(12): b = np.dstack([nd.gaussian_filter(v[..., j], s) for j in range(3)]); v = np.where(hole[..., None], b, v)
    f[..., :3] = np.where(hole[..., None], v, f[..., :3]); core = nd.binary_erosion(hole, iterations=2) | (hole & (nd.binary_fill_holes(solid | hole))); f[..., 3] = np.where(core, 255, f[..., 3]); return f, int(hole.sum())
def pale(a, m, solid):
    rim = nd.binary_dilation(m, iterations=7) & solid & ~nd.binary_dilation(m, iterations=2); c = a[rim][:, :3].astype('f4'); 
    if len(c) < 8: return False
    return np.median(c.max(1) - c.min(1)) < 46 and np.median(c.max(1)) > 105
SETS = {'towers': 'edge keen swift cruel reach master', 'hero': 'valor vigour focus return veteran legend', 'fortune': 'purse bounty haggle fortune builder patron', 'citadel': 'walls drill mire arsenal mend stand'}
for s, names in SETS.items():
    im = np.asarray(Image.open(f'{P}/perks_{s}.png').convert('RGBA'))
    for i, n in enumerate(names.split()):
        c = im[i // 3 * 512:i // 3 * 512 + 512, i % 3 * 512:i % 3 * 512 + 512].copy(); c, k = mend(c, 12 if n == 'cruel' else 0)
        c = np.array(c, 'f4'); c[..., 3] = np.minimum(c[..., 3], nd.gaussian_filter(nd.grey_erosion(c[..., 3], 3), .7)) # the pale fringe goes
        ys, xs = np.where(c[..., 3] > 20); c = c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; z = 256 / max(c.shape[:2]); save(small(c, round(c.shape[1] * z), round(c.shape[0] * z)), 'p_' + n); print(n, k, end=' ')
g = np.asarray(Image.open(f'{P}/monster_gate.png').convert('RGBA')).astype('f4'); d = np.abs(g[..., :3] - [21, 9, 33]).max(-1) < 16; lab, _ = nd.label(d); m = nd.binary_fill_holes(lab == lab[1000, 1000]); m = nd.binary_dilation(m, iterations=2)
g[..., 3] = np.minimum(nd.gaussian_filter(nd.grey_erosion(g[..., 3], 3), .7), 255 * (1 - nd.gaussian_filter(m.astype('f4'), 1.2)))
ys, xs = np.where(g[..., 3] > 20); x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1; hy, hx = np.where(m); print('\ngate', (x1 - x0, y1 - y0), 'opening', [round(float(v), 3) for v in ((hx.min() - x0) / (x1 - x0), (hx.max() - x0) / (x1 - x0), (hy.min() - y0) / (y1 - y0), (hy.max() - y0) / (y1 - y0))])
g = g[y0:y1, x0:x1]; save(small(g, 520, round(520 * g.shape[0] / g.shape[1])), 'rift')
# the stroke: light on black becomes see-through light. Seven pictures of the 512 cell, cut to their common box; prints META for src/art-sheets.js
im = Image.open(f'{P}/sword_hit_sheet.png').convert('RGB'); cs = []
for i in range(7):
    a = np.asarray(im.crop((i % 4 * 512, i // 4 * 512, i % 4 * 512 + 512, i // 4 * 512 + 512))).astype('f4'); m = a.max(-1); k = np.clip((m - 7) / 248, 0, 1) ** .72
    cs.append(np.dstack([np.clip(a / np.maximum(m, 1)[..., None] * np.minimum(255, m * .35 + 175)[..., None], 0, 255), 255 * k]))
al = np.max([c[..., 3] for c in cs], 0) > 14; ys, xs = np.where(al)[0], np.where(al)[1]; x0, x1, y0, y1 = xs.min() - 3, xs.max() + 4, ys.min() - 3, ys.max() + 4; w, h = round((x1 - x0) * .8), round((y1 - y0) * .8)
out = Image.new('RGBA', (w * 7, h)); [out.paste(small(c[y0:y1, x0:x1], w, h), (w * i, 0)) for i, c in enumerate(cs)]; save(out, 'z_sword', 86); print('sword:', [int(x1 - x0), int(y1 - y0)], 'cell origin', int(x0), int(y0))
