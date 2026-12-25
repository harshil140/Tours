"""python3 -I tools/slice_props.py <the props sheet, 1536x1024>
Lifts soldiers, camp props and effects off the sheet's dark panels into src/painted."""
import os, sys
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
sheet = Image.open(sys.argv[1]).convert('RGB')
# solid things: name -> box on the sheet
SOLID = {
    'k_spear': (192, 522, 270, 586), 'k_raise': (285, 526, 366, 586), 'k_strike': (382, 524, 460, 586),
    's_tent': (22, 280, 215, 396), 's_banner': (432, 274, 506, 392),
    's_crate': (25, 400, 78, 450), 's_crates': (84, 394, 162, 456), 's_target': (278, 388, 334, 452), 's_fence': (394, 354, 448, 420),
    's_rocks': (376, 416, 436, 456), 's_crag': (448, 394, 504, 454), 's_fire': (178, 382, 258, 456),
    's_ruin': (1130, 574, 1220, 688), 's_rune': (1440, 622, 1526, 720), 's_hill': (1010, 796, 1087, 868),
    's_oak': (1112, 798, 1157, 842), 's_pine': (1220, 806, 1260, 856), 's_bush': (1082, 830, 1115, 866), 's_shrub': (224, 176, 274, 220),
}
# (how different from the panel counts as solid, how wide a gap is filled back in): dark cloth and thin wood need help
CARE = {'k_shield': (10, 15), 'k_spear': (10, 15), 'k_raise': (10, 15), 'k_strike': (10, 15), 's_fire': (78, 3), 's_stall': (16, 9), 's_fence': (17, 5), 's_lamp': (26, 3), 's_tent': (15, 5), 's_crates': (14, 7), 's_stump': (14, 7), 's_ruin': (19, 5), 's_oak': (17, 5), 's_oak2': (17, 5), 's_pine': (12, 7), 's_banner': (19, 3)}
# light: black becomes clear, so these can be added over the scene
GLOW = {
    'v_fire': (612, 286, 710, 338), 'v_ice': (700, 286, 795, 336), 'v_boom': (532, 350, 628, 446),
    'v_gas': (628, 350, 702, 436), 'v_storm': (702, 336, 780, 418), 'v_slash': (686, 414, 790, 458), 'v_goo': (836, 670, 912, 724),
}
def solid(box, name):
    near, gap = CARE.get(name, (21, 3))
    im = sheet.crop(box); im = im.resize((im.width * 2, im.height * 2), Image.LANCZOS)
    a = np.array(im).astype(int); h, w = a.shape[:2]
    edge = np.concatenate([a[:3].reshape(-1, 3), a[-3:].reshape(-1, 3), a[:, :3].reshape(-1, 3), a[:, -3:].reshape(-1, 3)])
    back = np.abs(a - np.median(edge, 0)).max(2) < near; seen = np.zeros((h, w), bool)
    q = deque([(y, x) for y in range(h) for x in (0, w - 1)] + [(y, x) for x in range(w) for y in (0, h - 1)])
    while q:
        y, x = q.popleft()
        if not (0 <= y < h and 0 <= x < w) or seen[y, x] or not back[y, x]: continue
        seen[y, x] = True; q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    keep = ~seen; lab = np.zeros((h, w), int); best = []; n = 0
    for y, x in zip(*np.nonzero(keep)):   # drop specks and slivers of neighbours
        if lab[y, x]: continue
        n += 1; lab[y, x] = n; q = deque([(y, x)]); size = 0; touch = 0
        while q:
            i, j = q.popleft(); size += 1; touch += i in (0, h - 1) or j in (0, w - 1)
            for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                k, l = i + di, j + dj
                if 0 <= k < h and 0 <= l < w and keep[k, l] and not lab[k, l]: lab[k, l] = n; q.append((k, l))
        best.append((size, touch, n))
    top = max(best)[0]
    mask = np.isin(lab, [m for s, t, m in best if s == top or (s > 60 and not t)])
    pad = Image.fromarray((mask * 255).astype('uint8')); big = Image.new('L', (w + 60, h + 60)); big.paste(pad, (30, 30))
    mask = np.array(big.filter(ImageFilter.MaxFilter(gap)).filter(ImageFilter.MinFilter(gap)).crop((30, 30, w + 30, h + 30))) > 128
    m = Image.fromarray((mask * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.1)).point(lambda v: max(0, min(255, int((v - 70) * 1.9))))
    out = im.convert('RGBA'); out.putalpha(m); return out.crop(m.getbbox())
def glow(box, name):
    a = np.array(sheet.crop(box)).astype(float); edge = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    a = np.clip(a - np.median(edge, 0) - 6, 0, 255); al = a.max(2)
    rgb = np.where(al[..., None] > 0, a / np.maximum(al[..., None], 1) * 255, 0)
    h, w = al.shape; yy, xx = np.mgrid[:h, :w]; al *= np.clip(np.minimum.reduce([yy, xx, h - 1 - yy, w - 1 - xx]) / 4, 0, 1)
    im = Image.fromarray(np.dstack([rgb, np.clip(al * 1.15, 0, 255)]).astype('uint8'), 'RGBA'); return im.crop(im.getchannel('A').point(lambda v: 255 if v > 14 else 0).getbbox())
total = 0
for jobs, cut in ((SOLID, solid), (GLOW, glow)):
    for name, box in jobs.items():
        f = os.path.join(OUT, name + '.webp'); cut(box, name).save(f, quality=86, method=6, alpha_quality=90); total += os.path.getsize(f)
print(total // 1024, 'KB in', len(SOLID) + len(GLOW), 'files')
