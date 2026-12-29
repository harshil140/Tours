"""Turns the player's generated art packs into game pictures: python tools/packs.py <folder with the packs> <part ...>. parts: fx ui, big (weapons in full size into VR_WORK, for the portraits of heroes.py). The packs themselves are not in this repository; what the game needs of them is."""
import os, sys, json, glob, math, io, base64
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
H = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(H, '..', 'src', 'art'); P = sys.argv[1]; PARTS = sys.argv[2:] or ['fx', 'ui']
def find(n): return Image.open([f for f in glob.glob(P + '/**/*.png', recursive=True) if os.path.basename(f).startswith(n)][0]).convert('RGBA')
F = lambda im: np.asarray(im).astype(float) / 255; I = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('uint8')); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
RAMPS = {'fire': ([.35, .8, 1, 1, 1], [.02, .13, .36, .68, .93], [.02, .02, .04, .14, .6]), 'jade': ([.01, .03, .14, .5, .9], [.16, .5, .82, .98, 1], [.12, .34, .5, .66, .88]), 'tide': ([.02, .05, .16, .5, .9], [.1, .32, .66, .9, 1], [.4, .85, 1, 1, 1]), 'gold': ([.3, .72, .96, 1, 1], [.14, .42, .7, .88, .98], [.04, .1, .24, .52, .88]), 'ice': ([.06, .16, .4, .7, .96], [.16, .42, .72, .92, 1], [.4, .75, .95, 1, 1])}
def flames(im, ramp='fire'):             # a glowing violet stroke as fire: from deep red over orange to pale yellow, by its fine structure (the green in it)
    a = F(im); g, al = a[..., 1], a[..., 3]; q = im.width * .047; near = nd.gaussian_filter(g * al, q) / (nd.gaussian_filter(al, q) + .02); l = np.clip(.55 * g + .45 * np.clip((g - near) * 2.2 + .45, 0, 1), 0, 1); K = [0, .3, .5, .72, .95]
    return I(np.dstack([np.interp(l, K, v) for v in RAMPS[ramp]] + [al * np.interp(l, [0, .35, 1], [.42, .78, .94]) * np.clip(a[..., :3].max(-1) * 1.5, 0, 1)]))
FIRE_ = ([1, 1, 1, 1, 1], [.3, .43, .57, .78, .96], [.12, .1, .14, .34, .76]); ROSE_ = ([.72, .93, 1, 1, 1], [.03, .1, .27, .62, .95], [.17, .27, .42, .7, .93]); NIGHT_ = ([.28, .46, .68, .88, 1], [.05, .14, .36, .68, .95], [.5, .82, 1, 1, 1])
def cosy(k, n=630, RAMP=FIRE_):          # stroke k of 8 of a warm, flat sweep of fire, in the manner of the ice scythe: a thin bright line, fine wisps along it, soft tongues of flame that lean back. No dark lines, no hard edge
    N = np.random.default_rng(11).random((7, 128, 128)); y, x = (np.mgrid[:n, :n] - n / 2 + .5) / (n / 2); r = np.hypot(x, y); th = (np.arctan2(y, x) + 1.75) % (2 * np.pi)      # from the top, the way the blade goes
    def no(i, u, v): return nd.map_coordinates(N[i % 7], np.broadcast_arrays(v * 1. % 128, u * 1. % 128), order=3, mode='grid-wrap')
    def fb(i, u, v): return (no(i, u, v) * .62 + no(i + 1, u * 2.03, v * 2.03) * .28 + no(i + 2, u * 4.1, v * 4.1) * .1)
    q = [.42, .8, 1, 1, 1, 1, 1, 1][k - 1]; end = 5.0 * q; grow = [.35, .65, .9, 1, 1, .95, .85, .7][k - 1]; gone = [0, 0, 0, 0, .06, .16, .29, .4][k - 1]; rise = [0, .02, .05, .09, .13, .17, .21, .25][k - 1]
    body = sm(0, 1.7, th) * (1 - sm(end - 1.5, end, th)); thick = (.06 + .27 * body ** 1.1) * grow; R0 = .6 + .03 * np.sin(th * 1.3)
    d = r - R0; turn = th * 5.4 - k * .55                                                    # along the stroke, and how it moves from picture to picture
    warp = fb(4, turn * .8, r * 9 - k * .7) - .5; lick = fb(0, turn * .85 + d * 11 + warp * 1.1, d * 3.2 - k * .9 + 40); high = fb(2, turn * .42 + 20, k * .35 + 3.)
    out = thick * (.35 + 1.75 * np.clip(high * 1.7 - .35, 0, 1.2)) + rise * body * .8; f = np.where(d > 0, 1 - d / np.maximum(out, 1e-3) + (lick - .5) * 2.6 * np.clip(d / .05, 0, 1), 1)
    inn = thick * 1.15 * (.55 + .9 * fb(5, turn * .5, 7.)); g = np.where(d < 0, 1 + d / np.maximum(inn, 1e-3) + (fb(3, turn * .8 + d * 6, d * 11 + 9) - .5) * 1.3 * np.clip(-d / .05, 0, 1), 1)
    A = sm(-.05, .95, f) * sm(-.05, 1.1, g) * sm(0, .16, body); wisp = 1 - np.abs(fb(1, turn * .75 + warp, d * 30 - turn * .35) * 2 - 1) * 2.4; wisp = np.clip(wisp, 0, 1) ** 1.6                    # fine strands that follow the sweep
    A *= .5 + .5 * np.clip(.55 + wisp * .6 + np.clip(f * g, 0, 1) * .25, 0, 1); A *= sm(gone * 1.5 - .05, gone * 1.5 + .4, fb(6, turn * .9 + 5, r * 7 - k * .5) + .12 * (gone == 0) + .25 * np.exp(-(d / .06) ** 2))
    line = np.exp(-((d + .012 + .02 * (warp)) / (.007 + .009 * grow * body)) ** 2) * sm(.1, .6, body) * np.clip(1 - gone * 3.2, 0, 1); glow = np.exp(-(d / np.maximum(thick * .8, .01)) ** 2) * body
    heat = np.clip(.14 + .4 * glow * (1 - gone) + .22 * wisp * np.clip(glow + .3, 0, 1) + .5 * line + .1 * np.clip(f - .3, 0, 1), 0, 1); mist = np.exp(-(d / np.maximum(thick * 1.5 + .02, .01)) ** 2) * body * (.6 + .8 * fb(2, turn * .7, r * 5 - k * .4)); ring = sum(np.exp(-((r - q0) / .009) ** 2) * sm(a0, a0 + .9, th) * (1 - sm(a0 + 1.2, a0 + 2.6, th)) * (th < end + .6) for q0, a0 in ((.7, 2.9), (.5, 3.3), (.77, .5))) * (.5 if k in (2, 3, 4) else .22 if k == 5 else 0); al = np.clip(A * (.74 + .3 * heat) + line * .8 * A + .22 * mist * (1 - gone * 1.6) * (1 - A) + ring * (1 - A), 0, 1) * [.9, 1, 1, 1, 1, .95, .8, .6][k - 1]
    # sparks that drift off
    rg = np.random.default_rng(40); 
    for i in range(22):
        a, z, s = rg.uniform(.7, 4.6), rg.uniform(.03, .16), rg.uniform(.006, .013); 
        if a > end - .3 or k < 3: continue
        rr = .64 + z + rise * rg.uniform(.5, 1.1); a += -.03 * k; cx, cy = rr * np.cos(a - 1.75), rr * np.sin(a - 1.75); b = np.exp(-(np.hypot(x - cx, y - cy) / s) ** 2) * (1 if k < 7 else .6); al = np.maximum(al, b * .9); heat = np.maximum(heat, b * .7)
    K = [0, .25, .45, .7, 1]; im = np.dstack([np.interp(heat, K, v) for v in RAMP] + [al * sm(1, .93, r)]); im[..., 3] = nd.gaussian_filter(im[..., 3], 1.7); im[..., :3] = nd.gaussian_filter(im[..., :3], (1.7, 1.7, 0)); return I(im)
def arrow(kind):          # an arrow of light, flying to the right, 100 pixels are one tile: slim, faceted, each of its own make
    K, W, H_ = 6, 210, 64; im = Image.new('RGBA', (W * K, H_ * K)); m = H_ / 2; rnd = np.random.default_rng(3)
    def poly(p, c, a=255): t = Image.new('RGBA', im.size); ImageDraw.Draw(t).polygon([(x * K, (m + y) * K) for x, y in p], fill=(*c, a)); im.alpha_composite(t)
    def line(p, c, w, a=255): t = Image.new('RGBA', im.size); ImageDraw.Draw(t).line([(x * K, (m + y) * K) for x, y in p], fill=(*c, a), width=round(w * K), joint='curve'); im.alpha_composite(t)
    def both(p, c, d, a=255): poly(p, c, a); poly([(x, -y) for x, y in p], d, a)             # upper facet light, lower facet deep
    P = {'bow': ((226, 255, 240), (92, 214, 168), (24, 120, 100), (255, 214, 120)), 'starbow': ((255, 250, 220), (255, 200, 80), (190, 110, 240), (255, 236, 170)), 'firebow': ((255, 236, 170), (255, 138, 40), (70, 30, 40), (255, 190, 80)), 'icebow': ((245, 254, 255), (128, 214, 255), (50, 120, 220), (226, 246, 255)), 'venombow': ((226, 255, 150), (110, 210, 60), (22, 84, 44), (190, 240, 90)), 'dragonbow': ((236, 250, 255), (96, 188, 255), (34, 84, 200), (200, 240, 255)), 'foxbow': ((255, 255, 255), (206, 214, 255), (120, 116, 214), (255, 246, 220))}[kind]; hi, mid, deep, gold = P; kind = {'dragonbow': 'icebow', 'foxbow': 'starbow'}.get(kind, kind)
    x0, x1 = 34, 158                                                     # shaft
    shaft = {'bow': (232, 246, 236), 'starbow': (214, 190, 255), 'firebow': (58, 34, 46), 'icebow': (206, 238, 255), 'venombow': (70, 122, 62)}[kind]; line([(x0, 0), (x1, 0)], tuple(int(v * .5) for v in shaft), 5.4); line([(x0, -.5), (x1, -.5)], shaft, 3.6); line([(x0, -1.3), (x1, -1.3)], (255, 255, 255), 1.1, 190)
    if kind == 'venombow': line([(x0 + 18 + i, 4.2 * math.sin(i * .21)) for i in range(0, 100, 2)], mid, 1.8); [both([(x0 + 40 + i * 26, -2), (x0 + 47 + i * 26, -8), (x0 + 50 + i * 26, -2)], hi, mid) for i in range(3)]
    if kind == 'starbow': [poly([(x, -4.4 * z), (x + 1.3 * z, -1.3 * z), (x + 4.4 * z, 0), (x + 1.3 * z, 1.3 * z), (x, 4.4 * z), (x - 1.3 * z, 1.3 * z), (x - 4.4 * z, 0), (x - 1.3 * z, -1.3 * z)], hi) for x, z in ((78, 1.2), (104, .9), (128, 1.2))]
    if kind == 'firebow': [line([(x, -2), (x + 5, 1), (x + 11, -1.4)], mid, 1.3) for x in (72, 92, 112, 132)]
    for x in (x0 + 34, x1 - 8): both([(x - 3.4, 0), (x - 3.4, -4), (x + 3.4, -4), (x + 3.4, 0)], gold, tuple(int(v * .72) for v in gold))
    # feathers, swept back
    n = {'bow': 5, 'starbow': 4, 'firebow': 5, 'icebow': 3, 'venombow': 3}[kind]
    for i in range(n):
        q = i / n; b = x0 + 30 - q * 26; L = (25 + 6 * q); h = 13 - 2.5 * abs(i - n / 2) + (4 if kind in ('icebow', 'venombow') else 0); c = tuple(int(hi[j] + (mid[j] - hi[j]) * (1 - q * .5)) for j in range(3)); d = tuple(int(mid[j] + (deep[j] - mid[j]) * (.35 + q * .3)) for j in range(3))
        if kind == 'icebow': both([(b, -1), (b - L * .4, -h * .95), (b - L, -h), (b - L * .55, -1)], c, d, 235)
        elif kind == 'venombow': both([(b, -1), (b - L * .25, -h * .8), (b - L * .7, -h), (b - L * 1.05, -h * .75), (b - L * .7, -h * .3), (b - L * .5, -1)], c, d, 240)
        else: both([(b, -1), (b - L * .35, -h * .55), (b - L, -h), (b - L * .82, -h * .5), (b - L * .55, -1)], c, d, 235)
    # the head
    t = 206
    if kind == 'bow': both([(x1 - 6, 0), (x1 + 4, -9), (x1 + 20, -7.4), (t, 0)], hi, mid); both([(x1 + 2, 0), (x1 + 8, -4), (t - 14, 0)], (255, 255, 255), hi, 210); both([(x1 - 2, -1), (x1 - 12, -10), (x1 + 6, -6)], gold, tuple(int(v * .7) for v in gold))
    elif kind == 'starbow':
        c = x1 + 22; both([(c - 26, 0), (c - 5, -5), (c, -21), (c + 6, -5), (t + 2, 0)], hi, mid); both([(c - 12, 0), (c, -9), (c + 14, 0)], (255, 255, 255), hi, 220)
    elif kind == 'firebow': both([(x1 - 8, 0), (x1 - 2, -12), (x1 + 10, -8), (t, 0)], (96, 62, 78), (38, 20, 32)); line([(x1 - 2, -12), (x1 + 10, -8), (t, 0), (x1 + 10, 8), (x1 - 2, 12)], mid, 2.2); line([(x1 - 2, 0), (x1 + 12, -2.4), (x1 + 22, .8), (t - 10, 0)], hi, 1.6)
    elif kind == 'icebow': both([(x1 - 14, 0), (x1 - 4, -8), (x1 + 8, -12.5), (x1 + 20, -6.5), (t + 3, 0)], hi, mid); both([(x1 - 4, 0), (x1 + 8, -12.5), (x1 + 14, 0)], (255, 255, 255), (170, 224, 255), 170); both([(x1 - 6, -2), (x1 - 18, -13), (x1 + 2, -7)], mid, deep)
    else: both([(x1 - 8, 0), (x1 - 13, -13), (x1 + 6, -6.4), (t, 0)], mid, deep); both([(x1 - 2, 0), (x1 + 6, -3.6), (t - 8, 0)], hi, mid, 235)
    a = im.getchannel('A'); rim = Image.new('RGBA', im.size, (*[int(v * .28) for v in deep], 0)); rim.putalpha(a.filter(ImageFilter.MaxFilter(9)).point(lambda v: int(v * .72))); glow = Image.new('RGBA', im.size, (*mid, 0)); glow.putalpha(a.filter(ImageFilter.GaussianBlur(5 * K)).point(lambda v: min(255, int(v * 1.1)))); o = Image.alpha_composite(Image.alpha_composite(glow, rim), im); return o.resize((W, H_), Image.LANCZOS)
def trail():               # what it leaves: a long, tapering ribbon of light with two fine strands wound round it; white, coloured by the game
    W, H_ = 380, 56; y, x = np.mgrid[:H_ * 2, :W * 2] / 2.; q = x / W; d = y - H_ / 2 + .25; z = q ** 1.5; core = np.exp(-(d / (.6 + 2.6 * z)) ** 2) * z; soft = np.exp(-(d / (1.5 + 11 * z)) ** 2) * z * .34; s = 0
    for ph in (0, np.pi): am = 9.5 * np.sin(np.pi * np.clip(q, 0, 1)) ** .8; s = s + np.exp(-((d - am * np.sin(q * 13 + ph)) / 1.05) ** 2) * np.sin(np.pi * q) ** 1.3 * .6
    a = np.clip(core + soft + s, 0, 1) * np.clip((1 - q) * 14, 0, 1); return Image.fromarray(np.dstack([np.full(a.shape + (3,), 255), a * 255]).astype('uint8')).resize((W, H_), Image.LANCZOS)
def cells(im, c, r): w, h = im.width / c, im.height / r; return [im.crop((round(i * w), round(j * h), round((i + 1) * w), round((j + 1) * h))) for j in range(r) for i in range(c)]
def black(im): a = F(im)[..., :3]; m = a.max(-1); al = sm(.03, .16, m) * np.clip(m * 1.15, 0, 1); return I(np.dstack([a / np.maximum(m, .02)[..., None] * np.minimum(1, m * 1.15 + .12)[..., None], al]))      # light painted on black: brightness becomes alpha
def clean(im):              # sheets with alpha: a milky veil of grey fog lies round some shapes; what is pale, thin and without colour goes
    a = F(im); s = a[..., :3].max(-1) - a[..., :3].min(-1); al = a[..., 3]; veil = (1 - sm(.1, .32, s)) * (1 - sm(.7, .97, al)); al = al * (1 - veil) ; al = np.where(al < .06, 0, al); return I(np.dstack([a[..., :3], al]))
def grey(im, lo=.05, hi=.14):   # things on a plain grey ground: what differs from the ground stays; only grey that hangs together with the border goes
    a = F(im)[..., :3]; b = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)]); y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]]; Q = np.stack([np.ones(a.shape[:2]), x / a.shape[1], y / a.shape[0]], -1); e = np.zeros(a.shape[:2], bool); e[:8] = e[-8:] = True; e[:, :8] = e[:, -8:] = True; K = np.linalg.lstsq(Q[e], a[e], rcond=None)[0]; d = np.abs(a - Q @ K).max(-1); lab, n = nd.label(d < hi); edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}; out = np.isin(lab, list(edge)); al = np.where(out, sm(lo, hi, d), 1); al = np.minimum(al, nd.uniform_filter((~out).astype(float) + out * al, 3)); bg = Q @ K; c = np.where(al[..., None] > .02, (a - bg * (1 - al[..., None])) / np.maximum(al[..., None], .02), a); return I(np.dstack([c, al]))
NEW = os.environ.get('LE_NEW')      # the folder with the cut-out pictures of the newer weapons
ARMS2 = 'sabre dragonsword axe bell shadowchain mirrors dragonbow foxbow runes book vines soul'.split()
def one(im): a = np.asarray(im).copy(); lab, m = nd.label(a[..., 3] > 60); sz = nd.sum(np.ones_like(lab), lab, range(1, m + 1)); a[..., 3][lab != 1 + int(np.argmax(sz))] = 0; return Image.fromarray(a)      # the largest thing in a picture
def trim(im, t=10): b = im.getchannel('A').point(lambda v: 255 if v > t else 0).getbbox() or (0, 0, 2, 2); return im.crop(b), b
def fit(im, s): im, _ = trim(im); k = s / max(im.size); return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
ATLAS = {'greatsword': ('Eclipse Greatsword', 3), 'scythe': ('Glacial Scythe', 3), 'daggers': ('Bloodmoon Twin', 3), 'glaive': ('Phoenix fire', 3), 'stormstaff': ('Stormcaller Staff', 3), 'voidorb': ('Void orb', 3), 'starbow': ('Starpiercer', 3), 'hammer': ('Golden Warhammer', 2), 'firebow': ('Obsidian bow', 2), 'icebow': ('Crystalline Bow', 2), 'venombow': ('Emerald venom', 2), 'tonfa': ('Glowing Tonfa', 2), 'kusari': ('Tempest Kus', 2), 'naginata': ('Spectral jade', 2), 'chakram': ('Violet Chakram', 2)}
SHEETS = {'eclipse': '03-big', 'fire': '11-fire', 'ice': '12-ice', 'gold': '13-golden', 'venom': '14-dark', 'level': '19-level', 'moon': '02-sword'}
if 'fx' in PARTS:           # one big sheet of painted effects: b_<sheet><n> bursts, w_<weapon><n> strokes of a weapon; w_<weapon>0 is the weapon itself
    items = []
    for k, n in SHEETS.items():
        for i, c in enumerate(cells(find(n), 4, 4)[:15]):
            im = black(c).resize((200, 200), Image.LANCZOS); a = F(im); a[..., 3] *= sm(0, 40, np.arange(200))[:, None] if k == 'eclipse' else 1; im = I(a); q, b = trim(im, 6); items.append(('b_%s%d' % (k, i), q, 100 - b[0], 100 - b[1]))
    for k, (n, r) in ATLAS.items():
        sheet_ = cells(find(n), 3, r)
        if k == 'glaive': sheet_[1:] = [cosy(i) for i in range(1, 9)]       # the player wants a flat round sweep, soft like that of the ice scythe, not the rising bird
        for i, c in enumerate(sheet_):
            s = 210 / max(c.size); im = (c if k == 'glaive' and i else clean(c)).resize((round(c.width * s), round(c.height * s)), Image.LANCZOS); q, b = trim(im, 8); items.append(('w_%s%d' % (k, i), q, im.width / 2 - b[0], im.height / 2 - b[1]))
    for k, ramp in (('jade', 'jade'), ('tide', 'tide')):      # the same round sweep for the naginata and the chain (the painted naginata strokes carried a skull: never used)
        for i, c in enumerate(cells(find(ATLAS['greatsword'][0]), 3, 3)[1:], 1): s = 210 / max(c.size); im = flames(clean(c), ramp); im = im.resize((round(c.width * s), round(c.height * s)), Image.LANCZOS); q, b = trim(im, 8); items.append(('w_%s%d' % (k, i), q, im.width / 2 - b[0], im.height / 2 - b[1]))
    for k in ('bow', 'starbow', 'firebow', 'icebow', 'venombow', 'dragonbow', 'foxbow'): im = arrow(k); q, b = trim(im, 4); items.append(('ar_' + k, q, im.width / 2 - b[0], im.height / 2 - b[1]))
    for k, ramp in (('rose', ROSE_), ('night', NIGHT_)):      # the soft sweep in other lights
        for i in range(2, 9): im = cosy(i, RAMP=ramp).resize((210, 210), Image.LANCZOS); q, b = trim(im, 8); items.append(('w_%s%d' % (k, i), q, 105 - b[0], 105 - b[1]))
    for i, c in enumerate(cells(find(ATLAS['daggers'][0]), 3, 3)[1:], 1): s = 210 / max(c.size); im = flames(clean(c), 'ice').resize((round(c.width * s), round(c.height * s)), Image.LANCZOS); q, b = trim(im, 8); items.append(('w_mirrors%d' % i, q, im.width / 2 - b[0], im.height / 2 - b[1]))
    if NEW:
        for k, f, w in (('ar_rune', 'runes', 96), ('ar_spear', 'shadowchain', 150), ('w_bell0', 'bell', 190)):
            im = Image.open(os.path.join(NEW, f + '.png')).convert('RGBA')
            if f == 'runes': im = one(im)
            if f == 'shadowchain': im = im.crop((int(im.width * .55), 0, im.width, int(im.height * .45))).rotate(-45, Image.BICUBIC, expand=True)
            q = fit(im, w); items.append((k, q, q.width / 2, q.height / 2))
    im = trail(); q, b = trim(im, 3); items.append(('ar_trail', q, im.width - 10 - b[0], im.height / 2 - b[1]))
    items = [q for q in items if not (q[0].startswith('w_naginata') and q[0][-1] != '0')]
    sw = trim(clean(cells(find(ATLAS['greatsword'][0]), 3, 3)[0]))[0].rotate(43, Image.BICUBIC, expand=True); sw = trim(sw, 60)[0]      # the swords that fall from the sky: the great sword in gold and in ice, point down
    for n, ramp in (('sword', 'gold'), ('swordice', 'ice')): q = flames(sw, ramp); a = F(q); a[..., 3] = F(sw)[..., 3]; q = I(a); h = 330; q.resize((round(q.width * h / q.height), h), Image.LANCZOS).save(os.path.join(A, 'o_%s.webp' % n), quality=92)
    items.sort(key=lambda q: -q[1].height); W = 4096; x = y = 2; h = 0; pos = {}; sheet = Image.new('RGBA', (W, 4096))
    for n, im, ax, ay in items:
        if x + im.width + 3 > W: x = 2; y += h + 3; h = 0
        sheet.paste(im, (x, y)); pos[n] = [x, y, im.width, im.height, round(ax, 1), round(ay, 1), 100]; x += im.width + 3; h = max(h, im.height)
    sheet = sheet.crop((0, 0, W, (y + h + 6) // 4 * 4)); a = np.asarray(sheet).copy(); a[a[..., 3] == 0] = 0; Image.fromarray(a).save(os.path.join(A, 'paint.webp'), quality=84, method=5, alpha_quality=88); json.dump(pos, open(os.path.join(H, '..', 'src', 'paint.json'), 'w'), separators=(',', ':')); print('paint', sheet.size, os.path.getsize(os.path.join(A, 'paint.webp')) // 1024, 'KB')
if 'ui' in PARTS:           # icons, frames, loot, title and backgrounds
    import io, base64
    O = {}
    for n, im in zip(['breath', 'frost', 'chain', 'blades', 'stars', 'sword', 'mist', 'rift', 'foxes', 'whirl', 'comet', 'dome'], [find('07').crop((x - 112, y - 112, x + 112, y + 112)) for y in (177, 431, 684) for x in (194, 448, 702, 955)]): y, x = np.mgrid[:224, :224]; d = np.hypot(x - 111.5, y - 111.5); a = F(im); a[..., 3] = np.clip(110 - d, 0, 1); O[n] = I(a)
    for n, im in zip(['m_fight', 'm_guard', 'm_boots', 'm_magnet', 'm_crown', 'm_purse', 'm_gear', 'm_pause'], [find('21').crop((x - 124, y - 124, x + 124, y + 124)) for y in (263, 603) for x in (156, 437, 716, 997)]): y, x = np.mgrid[:248, :248]; d = np.hypot(x - 123.5, y - 123.5); a = F(im); a[..., 3] = np.clip(121 - d, 0, 1); O[n] = I(a)
    for n, im in zip(['l_gem', 'l_dust', 'l_heart', 'l_coin', 'l_chest', 'l_star'], cells(grey(find('16')), 3, 2)): O[n] = im
    for n, im in zip(['a_lantern', 'a_rod', 'a_crescent', 'a_maul', 'a_bow', 'a_flask'], cells(grey(find('06')), 3, 2)):
        if n == 'a_bow': a = F(im); s_ = a[..., :3].max(-1) - a[..., :3].min(-1); a[..., 3] *= 1 - (1 - sm(.03, .1, s_)) * (np.abs(a[..., :3].mean(-1) - .55) < .13); im = I(a)      # the ground seen through the bow
        O[n] = im
    for n, src, h, hue in (('gem1', 'l_gem', 62, 0), ('gem2', 'l_gem', 66, 80), ('gem3', 'l_gem', 72, 145), ('coin', 'l_coin', 58, 0), ('heart', 'l_heart', 62, 0), ('chest', 'l_chest', 104, 0)):      # what lies on the field
        q = F(trim(O[src], 90)[0]); q[..., 3] = sm(.35, .85, q[..., 3]); q = I(q); q = q.resize((round(q.width * h / q.height), h), Image.LANCZOS); al = q.getchannel('A'); v = np.asarray(q.convert('RGB').convert('HSV')).copy(); v[..., 0] = (v[..., 0].astype(int) + hue) % 256; q = Image.merge('RGBA', (*Image.fromarray(v, 'HSV').convert('RGB').split(), al)); q.save(os.path.join(A, 'o_%s.webp' % n), quality=92)
    e = grey(find('18')); O['e_won'], O['e_lost'] = cells(e, 2, 1)
    for n, im in list(O.items()):
        q, b = trim(im, 30)
        if n[:2] in ('l_', 'a_', 'e_'):       # the biggest shape only: no crumbs, no maker's mark
            a = F(q); lab, k = nd.label(a[..., 3] > .12); big = 1 + np.argmax(nd.sum(np.ones_like(lab), lab, range(1, k + 1))); keep = nd.binary_dilation(lab == big, iterations=10); a[..., 3] *= keep; q = I(a)
        O[n] = fit(q, 420 if n[:2] == 'e_' else 200)
    fr = grey(find('05'), .04, .1); lab, k = nd.label(nd.binary_dilation(F(fr)[..., 3] > .3, iterations=2)); obj = [(s, (s[0].stop - s[0].start) * (s[1].stop - s[1].start)) for s in nd.find_objects(lab)]; obj = sorted([s for s, z in obj if z > 9000], key=lambda s: (s[0].start > 500, s[1].start)); names = ['c_normal', 'c_rare', 'c_epic', 'c_gold', 'b_wide', 'b_round', 'b_health', 'b_xp']
    for n, s in zip(names, obj): O[n] = fr.crop((s[1].start, s[0].start, s[1].stop, s[0].stop)); print(n, O[n].size)
    J = {}; 
    for n, im in O.items(): b = io.BytesIO(); im.save(b, 'WEBP', quality=88, method=6); J[n] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    pos = json.load(open(os.path.join(H, '..', 'src', 'paint.json'))); sh = Image.open(os.path.join(A, 'paint.webp'))
    for k in ATLAS: x, y, w, h = pos['w_%s0' % k][:4]; n = [f for f in ATLAS if f == k][0]; c = clean(cells(find(ATLAS[k][0]), 3, ATLAS[k][1])[0]); b = io.BytesIO(); O['a_' + k] = fit(c, 230); O['a_' + k].save(b, 'WEBP', quality=88, method=6); J['a_' + k] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    json.dump(J, open(os.path.join(H, '..', 'src', 'packs.json'), 'w')); print(len(J), 'icons', sum(map(len, J.values())) // 1024, 'KB')
    def big(im, w): im = im.convert('RGB').resize((w, round(im.height * w / im.width)), Image.LANCZOS); a = np.asarray(im).astype(float); a = a + .55 * (a - nd.gaussian_filter(a, (1.4, 1.4, 0))); return Image.fromarray(a.clip(0, 255).astype('uint8'))
    big(find('01'), 1080).save(os.path.join(A, 'title.webp'), quality=88, method=5); big(find('20'), 900).save(os.path.join(A, 'camp.webp'), quality=82, method=5)
    ic = find('17').convert('RGB'); ic.resize((512, 512), Image.LANCZOS).save(os.path.join(A, 'icon.webp'), quality=92)
    o = Image.new('RGB', (2000, 1000), (40, 36, 60)); x = y = h = 0
    for n, im in O.items():
        if x + im.width > 2000: x = 0; y += h; h = 0
        o.paste(im, (x, y), im); x += im.width + 4; h = max(h, im.height)
    os.environ.get('SHOW') and o.save(os.environ['SHOW'])
if 'big' in PARTS:
    def only(q): a = F(q); lab, k = nd.label(a[..., 3] > .12); b_ = 1 + np.argmax(nd.sum(np.ones_like(lab), lab, range(1, k + 1))); a[..., 3] *= nd.binary_dilation(lab == b_, iterations=10); return I(a)
    L_ = {k: clean(cells(find(n), 3, r)[0]) for k, (n, r) in ATLAS.items()}
    for n, im in zip(['lantern', 'rod', 'crescent', 'maul', 'bow', 'flask'], cells(grey(find('06')), 3, 2)):
        if n == 'bow': a = F(im); s_ = a[..., :3].max(-1) - a[..., :3].min(-1); a[..., 3] *= 1 - (1 - sm(.03, .1, s_)) * (np.abs(a[..., :3].mean(-1) - .55) < .13); im = I(a)
        L_[n] = only(trim(im, 30)[0])
    for k, im in L_.items(): fit(im, 690 if k in ATLAS else 600).save(os.path.join(os.environ['VR_WORK'], 'arm_%s.png' % k)); print(k, im.size)
if 'new' in PARTS:          # the twelve newer weapons: icons for the menus, and in full size (VR_WORK) for the portraits
    f_ = os.path.join(H, '..', 'src', 'packs.json'); J = json.load(open(f_))
    for k in ARMS2: im = Image.open(os.path.join(NEW, k + '.png')).convert('RGBA'); b = io.BytesIO(); fit(im, 230).save(b, 'WEBP', quality=88, method=6); J['a_' + k] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(); fit(im, 690).save(os.path.join(os.environ['VR_WORK'], 'arm_%s.png' % k))
    json.dump(J, open(f_, 'w')); print('icons', len(ARMS2))
