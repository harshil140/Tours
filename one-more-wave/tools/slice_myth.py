"""The mystical heroes: python -I tools/slice_myth.py <folder with walk_, attack_, power_, fall_ and portrait_<name>.png> [name ...]
4 x 4 cells of 512. h_<id>.webp holds the steps (STEP) and three standing pictures, _atk, _pow and _fall fifteen each (the last cell repeats). The files keep the id of the
commander whose place the creature takes (ID), so old saves go on. Prints how many steps each has: the same number stands in SMOOTH in src/art-hero.js."""
import sys, os, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
D = sys.argv[1]; OUT = os.environ.get('OMW_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'painted')
ID = {'dragon': 'alchemist', 'titan': 'marshal', 'phoenix': 'sunpriest', 'golem': 'engineer', 'griffin': 'merchant', 'stag': 'tempest', 'moth': 'necromancer'}
NEW = ('golem', 'griffin', 'stag', 'moth')                              # the second batch came truly cut out: purge() is all they need
STEP = {'dragon': (3, 7, 8, 1, 6, 9, 4, 5, 10, 2), 'titan': (0, 1, 2, 3, 5, 6, 8, 9, 10, 11), 'phoenix': (0, 1, 2, 3, 4, 5, 'a1', 6, 8, 'a10'),
        'golem': (0, 3, 9, 8, 10, 7, 11, 1, 2, 6, 5), 'griffin': (0, 7, 9, 3, 4, 2, 1, 6, 8, 5, 10, 11), 'stag': (0, 11, 4, 6, 5, 10, 2, 7, 9, 3, 1, 8), 'moth': tuple(range(12))}
GLOW = {'phoenix': {'attack': (2, 3, 4, 5, 7, 8), 'power': range(4, 11)}, 'dragon': {}, 'titan': {'power': (6, 7, 8, 9)}, 'golem': {'power': range(5, 11)}, 'griffin': {'power': range(2, 11)}, 'stag': {'power': range(5, 11), 'attack': (4, 5, 6)}, 'moth': {'attack': (4, 5), 'power': (6, 7, 8, 9), 'fall': range(8, 15)}}
REPEAT = {('phoenix', 'power', 9): 8}                                  # a cell with holes gives way to its neighbour
MID = {'dragon': 236, 'titan': 224, 'phoenix': 262, 'golem': 230, 'griffin': 235, 'stag': 215, 'moth': 262}                   # the middle of the body in its cell
FACE = {'dragon': (250, 30, 620), 'titan': (200, 80, 620), 'phoenix': (190, 0, 660), 'golem': (270, 80, 540), 'griffin': (250, 30, 620), 'stag': (290, 60, 600), 'moth': (270, 200, 600)}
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
def purge(a, name, glow):
    a = a.copy(); c = a[..., :3].astype(int); lo, hi = c.min(-1), c.max(-1); al = a[..., 3].astype(float); solid = al > 120
    if name == 'golem':                                                # its far leg came as pale as mist: give it back its weight
        g = lambda v: nd.gaussian_filter(np.where(solid, v, 0).astype(float), 5) / np.maximum(nd.gaussian_filter(solid.astype(float), 5), .05); k = np.clip((g(lo) - 78) / 34, 0, 1) * np.clip((Y - 285) / 25, 0, 1) * (hi < 225); a[..., :3] = (c * (1 - .42 * k[..., None])).astype('uint8')
    if name != 'stag':                                                 # white paper between the limbs, and the pale edge round it
        paper = (lo > 226) & (hi - lo < 15) & solid
        if name == 'moth': paper &= (Y > 305) & (X > 215) & (X < 330) & (not (glow and lo[300:, 200:300].mean() > 120))
        if name == 'griffin': paper &= ~nd.binary_dilation((c[..., 0] - c[..., 2] > 60) & (lo > 60), iterations=1) if glow else True
        seed = parts(paper, 14); al[nd.binary_dilation(seed, iterations=4, mask=(lo > 165) & (hi - lo < 40) | seed) if seed.any() else seed] = 0
    if name == 'moth' and glow:                                        # the brightest moons were cut out with the paper: fill them with their own light
        hole = nd.binary_fill_holes(al > 60) & (al <= 200); lab, n = nd.label(hole); done = np.zeros_like(hole)
        for i, box in enumerate(nd.find_objects(lab), 1):
            size = (lab[box] == i).sum()
            if not 4 < size < 900: continue
            v, h = [slice(max(0, q.start - 8), q.stop + 8) for q in box]; m = lab[v, h] == i; ring = nd.binary_dilation(m, iterations=6) & (al[v, h] > 200)
            if ring.any() and c[v, h][ring].mean(0)[2] > 118: a[v, h, :3][m] = np.clip(np.percentile(c[v, h][ring], 92, axis=0) + 14, 0, 255); al[v, h][m] = 255; done[v, h] |= m
        b = nd.binary_dilation(done, iterations=3); a[b, :3] = np.stack([nd.gaussian_filter(a[..., q].astype(float), 1.6) for q in range(3)], -1)[b]
    al = np.where(nd.binary_dilation(parts(al > 40, 60 if name in ('golem', 'moth') and glow else 200), iterations=2), al, 0); a[..., 3] = np.clip(al, 0, 255); return a
def shrink(a, w, h):
    f = a.astype(float); f[..., :3] *= f[..., 3:] / 255; f = np.stack([np.array(Image.fromarray(f[..., i].astype('float32')).resize((w, h), Image.LANCZOS)) for i in range(4)], -1); al = np.clip(f[..., 3:], 0, 255)
    f[..., :3] = np.where(al > 1, f[..., :3] / np.maximum(al, 1) * 255, 0); f[..., 3:] = al; g = np.clip(f, 0, 255).astype('uint8')
    s = np.array(Image.fromarray(g[..., :3]).filter(ImageFilter.UnsharpMask(1.1, 45, 2))); g[..., :3] = np.where(al > 200, s, g[..., :3]); return g
def grey(a): return nd.gaussian_filter(np.where(a[..., 3] > 90, a[..., :3].mean(-1), 0).astype(float), 2)
def settle(f, ref, y0, y1):                                             # how far this cell has slipped sideways: the head and chest lie on those of the first
    best = min(range(-18, 19), key=lambda d: np.abs(np.roll(grey(f), d, 1)[y0:y1] - ref[y0:y1]).mean()); return best
def cells(what, name):
    im = np.array(Image.open(f'{D}/{what}_{name}.png').convert('RGBA')); cut = purge if name in NEW else clean; more = () if name in NEW else (name == 'phoenix' and what == 'fall',); return [cut(im[m // 4 * 512:m // 4 * 512 + 512, m % 4 * 512:m % 4 * 512 + 512], name, m in GLOW[name].get(what, ()), *[v and 6 < m < 13 for v in more]) for m in (REPEAT.get((name, what, n), n) for n in range(16))]
def main():
    for name in sys.argv[2:] or ID:
        id = ID[name]; S = {w: cells(w, name) for w in ('walk', 'attack', 'power', 'fall')}; rest = S['walk'][12]; ref = grey(rest); y0, y1 = (225, 330) if name == 'stag' else (40, 260) if name not in ('phoenix', 'moth') else (60, 330)
        area = lambda a: np.sqrt((a[..., 3] > 128).sum()); print(name, 'sizes', {w: round(area(S[w][0]) / area(rest), 3) for w in S})
        walk = [S['attack'][int(n[1:])] if isinstance(n, str) else S['walk'][n] for n in STEP[name]] + [S['walk'][n] for n in (12, 13, 14)]
        grown = {'_pow': area(S['power'][0]) / area(rest)}; grown |= {'_atk': area(S['attack'][0]) / area(rest), '_fall': area(S['fall'][0]) / area(rest)} if name in NEW else {}; sheets = {'': walk, '_atk': S['attack'][:15], '_pow': S['power'][:15], '_fall': S['fall'][:15]}; K = None
        for out, fr in sheets.items():
            slip = [settle(f, ref, y0, y1) for f in fr] if out == '' else [settle(fr[0], ref, y0, y1)] * 15; fr = [np.roll(f, d + 256 - MID[name], 1) for f, d in zip(fr, slip)]
            box = [np.nonzero(f[..., 3] > 60) for f in fr]; bot = [int(b[0].max()) for b in box]
            if out == '' and name not in ('phoenix', 'moth'): fr = [np.roll(f, 439 - b, 0) for f, b in zip(fr, bot)]; box = [np.nonzero(f[..., 3] > 60) for f in fr]
            line = 441; top = max(0, min(int(b[0].min()) for b in box) - 3); half = min(256, max(max(256 - int(b[1].min()), int(b[1].max()) - 256) for b in box) + 4); K = K or 300 / (line + 1 - top); z = K / grown.get(out, 1)
            a = np.concatenate([shrink(f[top:line + 1, 256 - half:256 + half], round(2 * half * z), round((line + 1 - top) * z)) for f in fr], 1); Image.fromarray(a).save(f'{OUT}/h_{id}{out}.webp', quality=88, method=6); print(id + out, a.shape, 'cells', len(fr), 'slip', slip, 'feet', bot)
        x, y, w = FACE[name]; i = Image.open(f'{D}/portrait_{name}.png').convert('RGB').crop((x, y, x + w, y + w)).resize((340, 340), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 60, 2)); i.save(f'{OUT}/p_{id}.webp', quality=90, method=6)
main()
def cards():                                                            # s_<id>: the large portrait of the hall, clear of the generator's mark; i_<power>: the buttons
    def cell(w, n, i): im = np.array(Image.open(f'{D}/{w}_{n}.png').convert('RGBA')); return Image.fromarray(clean(im[i // 4 * 512:i // 4 * 512 + 512, i % 4 * 512:i % 4 * 512 + 512], n, i in GLOW[n].get(w, ()), n == 'phoenix' and w == 'fall' and 6 < i < 13))
    for n, (x, y, w) in {'dragon': (60, 30, 820), 'titan': (50, 30, 820), 'phoenix': (40, 0, 840)}.items(): Image.open(f'{D}/portrait_{n}.png').convert('RGB').crop((x, y, x + w, y + w)).resize((720, 720), Image.LANCZOS).save(f'{OUT}/s_{ID[n]}.webp', quality=86, method=6)
    P = lambda n: Image.open(f'{D}/portrait_{n}.png')
    button('dragonfire', cell('attack', 'dragon', 7), (200, 74, 16), (250, 130, 510, 390)); button('threebreaths', P('dragon'), (30, 60, 40), (470, 690, 800, 1020)); button('rockets', cell('power', 'titan', 6), (190, 96, 24), (60, 20, 330, 290))
    button('fortress', P('titan'), (30, 90, 110), (500, 690, 830, 1020)); button('fallingsun', cell('power', 'phoenix', 7), (150, 40, 10), (20, 20, 500, 500)); button('rebirth', cell('fall', 'phoenix', 14), (170, 80, 20), (86, 226, 376, 516))
def cards2():                                                           # the same for the second batch
    cell = lambda w, n, i: Image.fromarray(purge(np.array(Image.open(f'{D}/{w}_{n}.png').convert('RGBA'))[i // 4 * 512:i // 4 * 512 + 512, i % 4 * 512:i % 4 * 512 + 512], n, i in GLOW[n].get(w, ())))
    P = lambda n: Image.open(f'{D}/portrait_{n}.png').convert('RGB')
    for n, (x, y, w) in {'golem': (100, 60, 850), 'griffin': (20, 20, 850), 'stag': (140, 0, 850), 'moth': (100, 20, 770)}.items(): P(n).crop((x, y, x + w, y + w)).resize((720, 720), Image.LANCZOS).save(f'{OUT}/s_{ID[n]}.webp', quality=86, method=6)
    for name, im, glow, box in (('crystalstorm', P('golem'), (20, 70, 110), (520, 600, 700, 780)), ('overcharge', cell('power', 'golem', 7), (16, 84, 130), (40, 10, 440, 410)), ('goldendive', cell('attack', 'griffin', 7), (130, 60, 16), (60, 40, 480, 460)), ('goldwings', cell('power', 'griffin', 7), (120, 84, 10), (10, 10, 500, 500)),
            ('whirlwind', whirl(), (30, 92, 104), (0, 26, 256, 282)), ('windherd', cell('power', 'stag', 7), (20, 96, 110), (110, 0, 390, 280)), ('moonfall', P('moth'), (60, 40, 110), (108, 320, 278, 490)), ('moonlings', cell('walk', 'moth', 0), (60, 48, 120), (10, 20, 450, 460))): button(name, im, glow, box)
def button(name, im, glow, box):
    q = im.convert('RGBA').crop(box).resize((180, 180), Image.LANCZOS); yy, xx = np.mgrid[:180, :180]; r = np.hypot(xx - 90, yy - 90) / 90; bg = np.zeros((180, 180, 4)); bg[..., :3] = glow; bg[..., 3] = 235 * np.clip(1.02 - r, 0, 1) ** .8
    b = Image.fromarray(bg.astype('uint8')); b.alpha_composite(q); a = np.array(b); a[..., 3] = a[..., 3] * np.clip((1.0 - r) / .07, 0, 1); Image.fromarray(a.astype('uint8')).save(f'{OUT}/i_{name}.webp', quality=90, method=6)
def whirl(): return Image.open(f'{OUT}/j_whirl.webp').convert('RGBA').crop((0, 0, 256, 320))
if set(sys.argv[2:]) & set(NEW):
    if 'moth' in sys.argv: cards2()
else: cards()
def frost():                                                            # the dragon's cold breath: the jet of fire with red and blue exchanged, paler
    a = np.array(Image.open(f'{OUT}/j_flame.webp').convert('RGBA')).astype(float); r, g, b = a[..., 0].copy(), a[..., 1].copy(), a[..., 2].copy(); a[..., 0] = b * .75 + g * .28; a[..., 1] = g * .55 + r * .4; a[..., 2] = r; Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(f'{OUT}/j_frost.webp', quality=82, method=6)
if os.path.exists(f'{OUT}/j_flame.webp'): frost()
