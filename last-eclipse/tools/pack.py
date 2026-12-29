"""Puts all pictures of the field on two big sheets: python tools/pack.py. Sheet 0: everyone who walks. Sheet 1: land, things, effects (the painted ones come from Fernhold; the soft white shapes are drawn here and coloured by the game)."""
import os, json, math, glob
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
H = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(H, '..', 'src', 'art'); F = os.path.join(H, '..', '..', 'one-more-wave', 'src', 'painted'); cast = json.load(open(os.path.join(H, '..', 'src', 'cast.json'))); props = json.load(open(os.path.join(H, '..', 'src', 'props.json')))
def pack(items, W, Hm):        # items: (key, image); tallest first, row by row
    items = sorted(items, key=lambda q: -q[1].height); out = Image.new('RGBA', (W, Hm)); x = y = h = 2; pos = {}; h = 0
    for k, im in items:
        if x + im.width + 3 > W: x = 2; y += h + 3; h = 0
        assert y + im.height < Hm, ('full', k, y); out.paste(im, (x, y)); pos[k] = (x, y, im.width, im.height); x += im.width + 3; h = max(h, im.height)
    print('sheet', W, 'x', y + h); return out.crop((0, 0, W, min(Hm, (y + h + 3 + 3) // 4 * 4))), pos
def trim(im, ax, ay): b = im.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox() or (0, 0, 2, 2); return im.crop(b), ax - b[0], ay - b[1]
def save(im, name, q): a = np.asarray(im).copy(); a[a[..., 3] == 0] = 0; Image.fromarray(a).save(os.path.join(A, name), quality=q, method=5, alpha_quality=95)
def depth(im, kind):          # what was photographed as one flat glow gets an edge of light, a darker heart and some shape
    a = np.asarray(im).astype(float) / 255; al = a[..., 3]; d = nd.distance_transform_edt(al > .5); m = max(2., d.max()); rim = np.exp(-np.maximum(d - 1, 0) / (m * .22)); y = np.linspace(0, 1, a.shape[0])[:, None]; l = a[..., :3].mean(-1); eye = np.clip((a[..., :3].min(-1) - .9) * 12, 0, 1) * (al > .5); mix = lambda p, q, t: np.array(p) * (1 - t[..., None]) + np.array(q) * t[..., None]
    if kind == 'ghost': c = mix((.1, .34, .7), (.86, 1, 1), np.clip(rim * 1.05 + .25 * (1 - y), 0, 1)); out = al * (.42 + .58 * np.clip(rim + .15, 0, 1))
    elif kind == 'dragon': c = a[..., :3] * (.62 + .62 * (1 - y))[..., None] * np.array([.8, .95, 1.05]); c = c + rim[..., None] * np.array([.22, .5, .55]); out = al
    else: x = np.linspace(0, 1, a.shape[1])[None, :]; t = np.clip(d / m, 0, 1); c = mix((.55, .32, .95), (.96, .93, 1), np.clip(t * 1.15, 0, 1)) + np.exp(-((t - .12) / .1) ** 2)[..., None] * .22; out = al
    c = c * (1 - eye[..., None]) + eye[..., None]; return Image.fromarray((np.dstack([np.clip(c, 0, 1), np.clip(out, 0, 1)]) * 255).round().astype('uint8'))
D = {'cast': {}, 'pic': {}}; items, anch = [], {}
for n, c in cast.items():
    im = Image.open(os.path.join(A, 'c_%s.webp' % n)).convert('RGBA'); R_ = c.get('rows', 5); cw, ch = im.width / c['cols'], im.height / R_
    for r in range(R_):
        for k in range(c['cols']): q, ox, oy = trim(im.crop((round(k * cw), round(r * ch), round((k + 1) * cw), round((r + 1) * ch))), cw / 2, c['fy'] * c['ppt']); items.append(((n, r, k), depth(q, 'ghost') if n == 'fox' else q)); anch[n, r, k] = (ox, oy)
# only as large as a phone shows them: memory matters more than the last bit of sharpness
SCALE = {n: .84 if c['w'] * c['h'] > 6 else .9 if c['ppt'] >= 140 else 1. for n, c in cast.items()}; items = [(k, q if SCALE[k[0]] == 1 else q.resize((max(1, round(q.width * SCALE[k[0]])), max(1, round(q.height * SCALE[k[0]]))), Image.LANCZOS)) for k, q in items]; anch = {k: (x * SCALE[k[0]], y * SCALE[k[0]]) for k, (x, y) in anch.items()}
sheet, pos = pack(items, 4096, 8192); save(sheet, 'sheet0.webp', 90)
for n, c in cast.items(): D['cast'][n] = dict(walk=c['walk'], ppt=round(c['ppt'] * SCALE[n], 2), f=[[[*pos[n, r, k], round(anch[n, r, k][0], 1), round(anch[n, r, k][1], 1)] for k in range(c['cols'])] for r in (range(5) if c.get('rows', 5) == 5 else (0, 1, 2, 1, 0))])
items, info = [], {}
def add(k, im, ax, ay, ppt): q, ox, oy = trim(im, ax, ay); items.append((k, q)); info[k] = (round(ox, 1), round(oy, 1), ppt)
for n, p in props.items(): im = Image.open(os.path.join(A, 'p_%s.webp' % n)).convert('RGBA'); add('p_' + n, im, p[2], p[3], p[4])
DEEP = {'o_dhead': 'dragon', 'o_dbody': 'dragon', 'o_dtail': 'dragon', 'o_crescent': 'blade'}
for f in glob.glob(os.path.join(A, 'o_*.webp')):
    im = Image.open(f).convert('RGBA'); im = depth(im, DEEP[os.path.basename(f)[:-5]]) if os.path.basename(f)[:-5] in DEEP else im; add(os.path.basename(f)[:-5], im, im.width / 2, im.height * (.9 if any(k in f for k in ('_ice', '_root', '_spike')) else .5), 150)
ONLY_ = {'fire': (), 'ice': (), 'poison': (), 'gold': (), 'explosion': (), 'lightning': (2,), 'magic': (), 'portal': (2,), 'shield': (), 'sun': (), 'sword': (), 'zap': (2,), 'mist': (), 'puff': ()}      # the rest is painted by magic.py now; what stays here is needed by icons.py or view.js
import base64, io
for n, uri in json.load(open(os.path.join(H, '..', 'src', 'packs.json'))).items():
    if n in ('a_lantern', 'a_rod', 'a_crescent', 'a_maul', 'a_bow', 'a_flask'): im = Image.open(io.BytesIO(base64.b64decode(uri.split(',')[1]))).convert('RGBA'); im.thumbnail((120, 120), Image.LANCZOS); add(n, im, im.width / 2, im.height / 2, 120)
# painted effects: name, columns, rows, anchor, scale
for n, c, r, ax, ay, s in (('explosion', 7, 1, .5, .72, .8), ('fire', 7, 1, .5, .86, 1), ('ice', 7, 1, .5, .5, 1), ('lightning', 7, 1, .5, .88, .8), ('magic', 7, 1, .5, .85, .9), ('portal', 7, 1, .5, .5, 1.3), ('shield', 7, 1, .5, .5, .8), ('sun', 7, 1, .5, .72, 1), ('sword', 7, 1, .5, .5, .8), ('zap', 7, 1, .5, .55, .8), ('poison', 7, 1, .5, .9, .7), ('gold', 7, 1, .5, .8, .8), ('puff', 7, 1, .5, .6, 1), ('burn', 7, 1, .5, .85, .6), ('stun', 7, 1, .5, .5, .5), ('mist', 7, 1, .5, .5, .8)):
    im = Image.open(os.path.join(F, 'z_%s.webp' % n)).convert('RGBA'); w, h = im.width / c, im.height
    for k in ONLY_.get(n, range(c)): q = im.crop((round(k * w), 0, round((k + 1) * w), h)); q = q.resize((max(1, round(q.width * s)), max(1, round(q.height * s))), Image.LANCZOS); add('%s%d' % (n, k), q, q.width * ax, q.height * ay, 100)
for n, w, h, s, ax, ay in (('flame', 512, 192, .62, .02, .5), ('whirl', 256, 320, .8, .5, .93)):
    im = Image.open(os.path.join(F, 'j_%s.webp' % n)).convert('RGBA')
    for k in range(16): q = im.crop((k % 4 * w, k // 4 * h, (k % 4 + 1) * w, (k // 4 + 1) * h)).resize((round(w * s), round(h * s)), Image.LANCZOS); add('%s%d' % (n, k), q, q.width * ax, q.height * ay, 100)
for n in ('f_fire', 'f_ice'): im = Image.open(os.path.join(F, n + '.webp')).convert('RGBA'); add(n, im, im.width * .78, im.height * .5, 150)
# soft white shapes
def white(a): a = np.clip(a, 0, 1); o = np.full((*a.shape, 4), 255, 'uint8'); o[..., 3] = (a * 255).astype('uint8'); return Image.fromarray(o)
def grid(w, h=None): h = h or w; y, x = np.mgrid[:h, :w]; return (x + .5 - w / 2) / (w / 2), (y + .5 - h / 2) / (h / 2)
def soft(k, a, ppt=100): im = white(a); add(k, im, im.width / 2, im.height / 2, ppt)
x, y = grid(200); d = np.hypot(x, y); r = np.random.default_rng(3); soft('glow', np.clip(1 - d, 0, 1) ** 2.2); soft('dot', np.clip((1 - d) * 3.2, 0, 1) ** 1.3); soft('shadow', np.clip(1 - d, 0, 1) ** .9 * .95); soft('cap', np.clip((1 - d) * 40, 0, 1))
x, y = grid(360); d = np.hypot(x, y); t = np.arctan2(y, x); soft('ring', np.exp(-((d - .88) / .035) ** 2) + .32 * np.clip((d - .45) / .43, 0, 1) ** 2.4 * (d < .88)); soft('disc', (np.clip((.95 - d) * 16, 0, 1) * (.3 + .3 * d ** 3) + np.exp(-((d - .93) / .022) ** 2) * .75)); soft('halo', np.exp(-((d - .72) / .1) ** 2) * .8)
soft('puff2', np.clip(1 - d, 0, 1) ** 1.2 * .8); n_ = nd.gaussian_filter(r.standard_normal((360, 360)), 14); n_ /= n_.std(); soft('cloud', np.clip(1 - d * 1.04, 0, 1) ** .8 * np.clip(.62 + .3 * n_, 0, 1) * .95)
crk = np.zeros((360, 360))
def walk(a, px, py, L, w):
    while L > 0 and w > .5:
        a += r.normal(0, .32); qx, qy = px + math.cos(a) * 5, py + math.sin(a) * 5; yy, xx = int(qy), int(qx)
        if not (4 < xx < 355 and 4 < yy < 355): return
        b = math.ceil(w); crk[yy - b:yy + b + 1, xx - b:xx + b + 1] = np.maximum(crk[yy - b:yy + b + 1, xx - b:xx + b + 1], np.clip(w + .5 - np.hypot(*np.mgrid[-b:b + 1, -b:b + 1]), 0, 1)); px, py = qx, qy; L -= 5; w *= .975
        if r.random() < .09: walk(a + r.choice([-1, 1]) * r.uniform(.5, 1.1), px, py, L * .6, w * .7)
for i in range(9): walk(i * 6.283 / 9 + r.normal(0, .2), 180, 180, 165, 3.6)
soft('crack', nd.gaussian_filter(crk, .6))
x, y = grid(256, 40); soft('streak', np.clip(1 + x, 0, 2) / 2 * np.clip(1 - np.abs(y) / np.clip((1 + x) / 2, .02, 1), 0, 1) ** 1.6 * np.clip((1 - x) * 6, 0, 1)); soft('beam', np.exp(-(y / .4) ** 2)); soft('core', np.exp(-(y / .22) ** 2)); soft('spark', np.clip(1 - np.abs(x), 0, 1) ** 1.2 * np.clip(1 - np.abs(y) / np.maximum(.03, (1 - np.abs(x)) ** .6), 0, 1))
x, y = grid(320); R1 = np.hypot(x, y); R2 = np.hypot(x + .38, y); a = np.clip((.95 - R1) * 26, 0, 1) * np.clip((R2 - .8 + .0 * y) * 5.5, 0, 1); a = a * (.35 + .65 * np.clip((R1 - .55) / .38, 0, 1)); soft('slash', a * np.clip((x + .35) * 4, 0, 1)); x, y = grid(70); fl = np.zeros((70, 70)); t = np.arctan2(y, x); d = np.hypot(x, y)
for i in range(6): c, s_ = math.cos(i * math.pi / 3), math.sin(i * math.pi / 3); u, v = x * c + y * s_, -x * s_ + y * c; fl = np.maximum(fl, np.clip(1.5 - np.abs(v) * 22, 0, 1) * (u > 0) * (u < .9)); [fl := np.maximum(fl, np.clip(1.4 - np.abs(np.abs(v) - (q - u) * -1. * (u > q)) * 22, 0, 1) * (u > q) * (u < q + .26)) for q in (.35, .6)]
soft('flake', nd.gaussian_filter(fl, .7))
x, y = grid(26, 18); soft('petal', np.clip((1 - (x ** 2 + (y * (1.25 - .35 * x)) ** 2)) * 6, 0, 1))
sheet, pos = pack(items, 4096, 4096); save(sheet, 'sheet1.webp', 88)
for k in pos: D['pic'][k] = [*pos[k], *info[k]]
json.dump(D, open(os.path.join(H, '..', 'src', 'sheets.json'), 'w'), separators=(',', ':')); print({f: os.path.getsize(os.path.join(A, f)) // 1024 for f in ('sheet0.webp', 'sheet1.webp')}, 'KB')
