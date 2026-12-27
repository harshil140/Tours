"""The mystical heroes: python -I tools/slice_myth.py <folder with walk_, attack_, power_, fall_ and portrait_<name>.png> [name ...]
4 x 4 cells of 512. h_<id>.webp holds the steps (STEP) and three standing pictures, _atk, _pow and _fall fifteen each (the last cell repeats). The files keep the id of the
commander whose place the creature takes (ID), so old saves go on. Prints how many steps each has: the same number stands in SMOOTH in src/art-hero.js."""
import sys, os, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
D = sys.argv[1]; OUT = os.environ.get('OMW_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
ID = {'dragon': 'alchemist', 'titan': 'marshal', 'phoenix': 'sunpriest'}
STEP = {'dragon': (3, 7, 8, 1, 6, 9, 4, 5, 10, 2), 'titan': (0, 1, 2, 3, 5, 6, 8, 9, 10, 11), 'phoenix': (0, 1, 2, 3, 4, 5, 'a1', 6, 8, 'a10')}
GLOW = {'phoenix': {'attack': (2, 3, 4, 5, 7, 8), 'power': range(4, 11)}, 'dragon': {}, 'titan': {'power': (6, 7, 8, 9)}}
REPEAT = {('phoenix', 'power', 9): 8}                                  # a cell with holes gives way to its neighbour
MID = {'dragon': 236, 'titan': 224, 'phoenix': 262}                   # the middle of the body in its cell
FACE = {'dragon': (250, 30, 620), 'titan': (200, 80, 620), 'phoenix': (190, 0, 660)}
Y, X = np.mgrid[:512, :512]
def parts(m, least): lab, n = nd.label(m); size = nd.sum(m, lab, range(1, n + 1)); return np.isin(lab, 1 + np.flatnonzero(size >= least))
def clean(a, name, glow, ash=False):
    a = a.copy()
    if ash:                                                             # embers painted on paper: the paper turns into light, the colour stays
        c = a[..., :3].astype(float); k = np.clip((255 - c.min(-1)) / 200, .02, 1); a[..., :3] = np.clip((c - 255 * (1 - k[..., None])) / k[..., None], 0, 255).astype('uint8'); a[..., 3] = (a[..., 3] * k).astype('uint8')
        edge = nd.distance_transform_edt(a[..., 3] > 4); a[..., 3] = (a[..., 3] * np.clip(edge / 5, 0, 1)).astype('uint8'); return a
    c = a[..., :3].astype(int); lo, hi = c.min(-1), c.max(-1); al = a[..., 3].astype(float); empty = al < 20
    if name == 'titan':                                                # the painted steam is torn paper: the game makes its own
        steam = (lo > 118) & (hi - lo < 26) & (al > 0); reach = nd.binary_propagation(empty, mask=(steam & (Y < 215)) | empty); al[reach] = 0; empty = al < 20
    paper = (lo > 240) & (hi - lo < 14) & (al > 120); seed = parts(paper, 9 if name == 'phoenix' and not glow else 26 if name != 'titan' else 40)
    near = (lo > (196 if glow else 178)) & (hi - lo < (22 if glow else 46)) & (al > 0)       # paper, and the pale edge it left on the feathers
    al[nd.binary_propagation(seed, mask=near | seed)] = 0; empty = al < 20
    if name == 'titan' and glow: al[nd.binary_propagation(empty, mask=((lo > 150) & (hi > 205)) | empty)] = 0; empty = al < 20; glow = False      # lightning on paper: the game strikes its own
    if name == 'phoenix' and not glow: al[nd.binary_propagation(empty, mask=((lo > 188) & (hi - lo < 62)) | empty)] = 0; empty = al < 20
    for _ in range(3):
        rim = near & nd.binary_dilation(empty) & ~empty
        if glow: break
        al[rim] = 0; empty = al < 20
    if glow:                                                           # light painted on paper: fades outwards instead of ending
        pale = (lo > 150) & (hi > 235); deep = nd.distance_transform_edt(~empty); al = np.where(pale & (deep < 13), al * np.clip(deep / 13, 0, 1) ** 1.3, al)
    keep = nd.binary_dilation(parts(al > 40, 30 if glow else 260), iterations=2); al = np.where(keep, al, 0)
    solid = nd.gaussian_filter((al > 128).astype(float), .8); 
    if not glow: al = np.minimum(al, np.clip((solid - .5) * 2.4, 0, 1) * 255)
    a[..., 3] = np.clip(al, 0, 255); return a
def shrink(a, w, h):
    f = a.astype(float); f[..., :3] *= f[..., 3:] / 255; f = np.stack([np.array(Image.fromarray(f[..., i].astype('float32')).resize((w, h), Image.LANCZOS)) for i in range(4)], -1); al = np.clip(f[..., 3:], 0, 255)
    f[..., :3] = np.where(al > 1, f[..., :3] / np.maximum(al, 1) * 255, 0); f[..., 3:] = al; g = np.clip(f, 0, 255).astype('uint8')
    s = np.array(Image.fromarray(g[..., :3]).filter(ImageFilter.UnsharpMask(1.1, 45, 2))); g[..., :3] = np.where(al > 200, s, g[..., :3]); return g
def grey(a): return nd.gaussian_filter(np.where(a[..., 3] > 90, a[..., :3].mean(-1), 0).astype(float), 2)
def settle(f, ref, y0, y1):                                             # how far this cell has slipped sideways: the head and chest lie on those of the first
    best = min(range(-18, 19), key=lambda d: np.abs(np.roll(grey(f), d, 1)[y0:y1] - ref[y0:y1]).mean()); return best
def cells(what, name):
    im = np.array(Image.open(f'{D}/{what}_{name}.png').convert('RGBA')); return [clean(im[m // 4 * 512:m // 4 * 512 + 512, m % 4 * 512:m % 4 * 512 + 512], name, m in GLOW[name].get(what, ()), name == 'phoenix' and what == 'fall' and 6 < m < 13) for m in (REPEAT.get((name, what, n), n) for n in range(16))]
def main():
    for name in sys.argv[2:] or ID:
        id = ID[name]; S = {w: cells(w, name) for w in ('walk', 'attack', 'power', 'fall')}; rest = S['walk'][12]; ref = grey(rest); y0, y1 = (40, 260) if name != 'phoenix' else (60, 330)
        area = lambda a: np.sqrt((a[..., 3] > 128).sum()); print(name, 'sizes', {w: round(area(S[w][0]) / area(rest), 3) for w in S})
        walk = [S['attack'][int(n[1:])] if isinstance(n, str) else S['walk'][n] for n in STEP[name]] + [S['walk'][n] for n in (12, 13, 14)]
        grown = {'_pow': area(S['power'][0]) / area(rest)}; sheets = {'': walk, '_atk': S['attack'][:15], '_pow': S['power'][:15], '_fall': S['fall'][:15]}; K = None
        for out, fr in sheets.items():
            slip = [settle(f, ref, y0, y1) for f in fr] if out == '' else [settle(fr[0], ref, y0, y1)] * 15; fr = [np.roll(f, d + 256 - MID[name], 1) for f, d in zip(fr, slip)]
            box = [np.nonzero(f[..., 3] > 60) for f in fr]; bot = [int(b[0].max()) for b in box]
            if out == '' and name != 'phoenix': fr = [np.roll(f, 439 - b, 0) for f, b in zip(fr, bot)]; box = [np.nonzero(f[..., 3] > 60) for f in fr]
            line = 441; top = max(0, min(int(b[0].min()) for b in box) - 3); half = min(256, max(max(256 - int(b[1].min()), int(b[1].max()) - 256) for b in box) + 4); K = K or 300 / (line + 1 - top); z = K / grown.get(out, 1)
            a = np.concatenate([shrink(f[top:line + 1, 256 - half:256 + half], round(2 * half * z), round((line + 1 - top) * z)) for f in fr], 1); Image.fromarray(a).save(f'{OUT}/h_{id}{out}.webp', quality=88, method=6); print(id + out, a.shape, 'cells', len(fr), 'slip', slip, 'feet', bot)
        x, y, w = FACE[name]; i = Image.open(f'{D}/portrait_{name}.png').convert('RGB').crop((x, y, x + w, y + w)).resize((340, 340), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 60, 2)); i.save(f'{OUT}/p_{id}.webp', quality=90, method=6)
main()
def cards():                                                            # s_<id>: the large portrait of the hall, clear of the generator's mark; i_<power>: the buttons
    def cell(w, n, i): im = np.array(Image.open(f'{D}/{w}_{n}.png').convert('RGBA')); return Image.fromarray(clean(im[i // 4 * 512:i // 4 * 512 + 512, i % 4 * 512:i % 4 * 512 + 512], n, i in GLOW[n].get(w, ()), n == 'phoenix' and w == 'fall' and 6 < i < 13))
    for n, (x, y, w) in {'dragon': (60, 30, 820), 'titan': (50, 30, 820), 'phoenix': (40, 0, 840)}.items(): Image.open(f'{D}/portrait_{n}.png').convert('RGB').crop((x, y, x + w, y + w)).resize((720, 720), Image.LANCZOS).save(f'{OUT}/s_{ID[n]}.webp', quality=86, method=6)
    def button(name, im, glow, box):
        q = im.crop(box).resize((180, 180), Image.LANCZOS); yy, xx = np.mgrid[:180, :180]; r = np.hypot(xx - 90, yy - 90) / 90; bg = np.zeros((180, 180, 4)); bg[..., :3] = glow; bg[..., 3] = 235 * np.clip(1.02 - r, 0, 1) ** .8
        b = Image.fromarray(bg.astype('uint8')); b.alpha_composite(q.convert('RGBA')); a = np.array(b); a[..., 3] = a[..., 3] * np.clip((1.0 - r) / .07, 0, 1); Image.fromarray(a.astype('uint8')).save(f'{OUT}/i_{name}.webp', quality=90, method=6)
    P = lambda n: Image.open(f'{D}/portrait_{n}.png')
    button('dragonfire', cell('attack', 'dragon', 7), (200, 74, 16), (250, 130, 510, 390)); button('threebreaths', P('dragon'), (30, 60, 40), (470, 690, 800, 1020)); button('rockets', cell('power', 'titan', 6), (190, 96, 24), (60, 20, 330, 290))
    button('fortress', P('titan'), (30, 90, 110), (500, 690, 830, 1020)); button('fallingsun', cell('power', 'phoenix', 7), (150, 40, 10), (20, 20, 500, 500)); button('rebirth', cell('fall', 'phoenix', 14), (170, 80, 20), (86, 226, 376, 516))
cards()
def frost():                                                            # the dragon's cold breath: the jet of fire with red and blue exchanged, paler
    a = np.array(Image.open(f'{OUT}/j_flame.webp').convert('RGBA')).astype(float); r, g, b = a[..., 0].copy(), a[..., 1].copy(), a[..., 2].copy(); a[..., 0] = b * .75 + g * .28; a[..., 1] = g * .55 + r * .4; a[..., 2] = r; Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(f'{OUT}/j_frost.webp', quality=82, method=6)
if os.path.exists(f'{OUT}/j_flame.webp'): frost()
