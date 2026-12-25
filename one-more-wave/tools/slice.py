"""python3 -I tools/slice.py <folder with the 15 source sheets>
Cuts the painted sheets into the small webp files in src/painted that build.js embeds."""
import os, sys
from collections import deque
import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
os.makedirs(OUT, exist_ok=True)
# sheet: (longest side in px, names in reading order)
SHEETS = {
    '03_basic_towers': (270, ['ballista', 'inferno', 'frost', 'venom']),
    '05_utility_towers': (270, ['tesla', 'mortar', 'chronos', 'midas']),
    '06_special_towers': (270, ['parasite', 'reactor', 'barracks', 'mirror']),
    '07_elemental_towers': (270, ['gale', 'bone', 'plaguefire', 'thunderstorm']),
    '08_fused_towers': (290, ['goldcannon', 'overload', 'frozeninfection', 'royalguard']),
    '09_advanced_towers': (290, ['prism', 'cyclone', 'plaguecrypt', 'plot']),
    '04_weapons': (170, ['w_ballista', 'w_mortar', 'w_goldcannon', 'w_mirror', 'w_parasite', 'w_frozeninfection']),
    '10_enemies': (210, ['grunt', 'runner', 'tank', 'swarm', 'regen', 'shield', 'splitter', 'shard', 'support']),
    '11_bosses': (330, ['colossus', 'brood', 'shade', 'devourer']),
}
ROWS = {2: 2, 4: 2, 6: 2, 9: 3}

def parts(alpha, n):
    """n largest connected shapes; every stray spark joins the nearest one"""
    s = 4; h, w = alpha.shape
    m = alpha[:h // s * s, :w // s * s].reshape(h // s, s, w // s, s).max((1, 3)) > 24
    lab = np.zeros(m.shape, int); comps = []
    for y, x in zip(*np.nonzero(m)):
        if lab[y, x]: continue
        k = len(comps) + 1; lab[y, x] = k; q = deque([(y, x)]); pts = []
        while q:
            a, b = q.popleft(); pts.append((a, b))
            for da in (-1, 0, 1):
                for db in (-1, 0, 1):
                    i, j = a + da, b + db
                    if 0 <= i < m.shape[0] and 0 <= j < m.shape[1] and m[i, j] and not lab[i, j]: lab[i, j] = k; q.append((i, j))
        comps.append(np.array(pts))
    order = sorted(range(len(comps)), key=lambda i: -len(comps[i])); big = order[:n]
    owner = {i + 1: i + 1 for i in big}
    for i in order[n:]:
        c = comps[i].mean(0)
        owner[i + 1] = min(big, key=lambda b: np.min(np.hypot(*(comps[b] - c).T))) + 1
    own = np.vectorize(lambda v: owner.get(v, 0))(lab)
    res = []
    for b in big:
        k = own == b + 1; ys, xs = np.nonzero(k); full = np.kron(k, np.ones((s, s), int)) > 0
        pad = np.zeros(alpha.shape, bool); pad[:full.shape[0], :full.shape[1]] = full
        grow = pad.copy()
        for d in (4, -4): grow |= np.roll(pad, d, 0) | np.roll(pad, d, 1)
        res.append(((ys.min() * s, xs.min() * s, ys.max() * s + s, xs.max() * s + s), grow, comps[b].mean(0) * s))
    return res

def save(im, name, q=84): im.save(os.path.join(OUT, name + '.webp'), quality=q, method=6, alpha_quality=90)
def read(name): return Image.open(os.path.join(SRC, name + '.png'))

for sheet, (size, names) in SHEETS.items():
    im = read(sheet).convert('RGBA'); px = np.array(im); found = parts(px[..., 3], len(names))
    rows = ROWS[len(names)]; per = len(names) // rows
    found.sort(key=lambda f: f[2][0]); ordered = []
    for r in range(rows): ordered += sorted(found[r * per:(r + 1) * per], key=lambda f: f[2][1])
    for name, ((y0, x0, y1, x1), mask, _) in zip(names, ordered):
        cut = px.copy(); cut[..., 3] = np.where(mask, cut[..., 3], 0)
        o = Image.fromarray(cut).crop((x0, y0, x1, y1)); k = size / max(o.size)
        # premultiplied resize keeps the edges clean
        a = np.array(o).astype(float); a[..., :3] *= a[..., 3:] / 255
        t = (max(1, round(o.width * k)), max(1, round(o.height * k)))
        ch = [np.array(Image.fromarray(a[..., i].astype('float32')).resize(t, Image.LANCZOS)) for i in range(4)]
        al = np.clip(ch[3], 0, 255); rgb = [np.clip(c * 255 / np.maximum(al, 1), 0, 255) for c in ch[:3]]
        save(Image.fromarray(np.dstack(rgb + [al]).astype('uint8')), name)

def seamless(im, size, band=.16):
    """cross-fade opposite edges so the texture tiles without a seam"""
    a = np.array(im.convert('RGB')).astype(float); n = a.shape[0]; b = int(n * band); r = np.linspace(0, 1, b)
    for ax in (0, 1):
        a = np.moveaxis(a, ax, 0); w = r[:, None, None]
        a[:b] = a[:b] * w + a[n - b:] * (1 - w); a = np.moveaxis(a[:n - b], 0, ax)
    # flatten broad light and dark patches, which would read as a repeating grid
    o = Image.fromarray(a.astype('uint8')).resize((size, size), Image.LANCZOS); f = np.array(o).astype(float)
    t = Image.fromarray(np.tile(np.array(o), (3, 3, 1))).resize((24, 24), Image.BOX).resize((size * 3, size * 3), Image.BICUBIC)
    low = np.array(t).astype(float)[size:2 * size, size:2 * size]
    return Image.fromarray(np.clip(f + (f.mean((0, 1)) - low) * .55, 0, 255).astype('uint8'))
save(seamless(read('01_ground'), 640), 'ground', 74)
save(seamless(read('02_road'), 512), 'road', 78)

for sheet, names in {'12_portraits': ['alchemist', 'engineer', 'merchant', 'marshal'], '13_portraits': ['sunpriest', 'tempest', 'necromancer', 'fate']}.items():
    im = read(sheet).convert('RGB'); h = im.width // 2
    for i, n in enumerate(names):
        x, y = i % 2 * h, i // 2 * h
        save(im.crop((x + 5, y + 5, x + h - 5, y + h - 5)).resize((340, 340), Image.LANCZOS), 'p_' + n, 80)
save(read('14_menu_background').convert('RGB'), 'menu', 78)
print(sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024, 'KB in', len(os.listdir(OUT)), 'files')
