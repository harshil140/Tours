"""Invents photos of printed sudokus to test the eye: python tools/pages.py <font folder> <out folder> <how many> [a real photo and its 81 digits]. Writes n.raw (grey) and list.json"""
import sys, os, io, glob, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps
from scipy import ndimage as nd
from fontTools.ttLib import TTFont
r = np.random.default_rng(11); fonts, out, n = sys.argv[1], sys.argv[2], int(sys.argv[3]); os.makedirs(out, exist_ok=True); L = []; F = []
for p in sorted(glob.glob(os.path.join(fonts, '**', '*.woff2'), recursive=True)): f = TTFont(p); f.flavor = None; b = io.BytesIO(); f.save(b); F.append(b.getvalue())
def full():
    g = [[(i * 3 + i // 3 + j) % 9 for j in range(9)] for i in range(9)]; p = r.permutation(9) + 1; rows = [b * 3 + q for b in r.permutation(3) for q in r.permutation(3)]; cols = [b * 3 + q for b in r.permutation(3) for q in r.permutation(3)]; return [[int(p[g[i][j]]) for j in cols] for i in rows]
def page():
    W, H = 1100, 1500; im = Image.new('L', (W, H), int(r.integers(205, 250))); d = ImageDraw.Draw(im); C = int(r.integers(62, 84)); x0, y0 = int(r.integers(120, W - 9 * C - 90)), int(r.integers(330, H - 9 * C - 280)); ink = int(r.integers(10, 60)); g = full(); give = r.random((9, 9)) < r.uniform(.28, .45); f = F[r.integers(len(F))]; ft = ImageFont.truetype(io.BytesIO(f), int(C * r.uniform(.58, .8))); small = ImageFont.truetype(io.BytesIO(F[r.integers(len(F))]), 26); thin, thick = int(r.integers(1, 3)), int(r.integers(3, 7)); shade = r.random() < .25
    for i in range(9):
        for j in range(9):
            if shade and (i // 3 + j // 3) % 2: d.rectangle((x0 + j * C, y0 + i * C, x0 + (j + 1) * C, y0 + (i + 1) * C), fill=im.getpixel((2, 2)) - 28)
    for k in range(10):
        w = thick if k % 3 == 0 else thin; c = ink if k % 3 == 0 or r.random() < .6 else ink + 70; d.line((x0 + k * C, y0, x0 + k * C, y0 + 9 * C), fill=c, width=w); d.line((x0, y0 + k * C, x0 + 9 * C, y0 + k * C), fill=c, width=w)
    for i in range(9):
        for j in range(9):
            if give[i, j]: d.text((x0 + (j + .5) * C, y0 + (i + .52) * C), str(g[i][j]), font=ft, fill=ink, anchor='mm')
    for y in range(20, H, 40):
        for x in range(30, W - 140, 190):
            if not (x0 - 205 < x < x0 + 9 * C + 12 and y0 - 45 < y < y0 + 9 * C + 15): d.text((x, y), ''.join(chr(r.integers(97, 123)) for _ in range(r.integers(5, 11))), font=small, fill=ink + 20)
    if r.random() < .5: d.rectangle((x0 - 25, y0 - 60, x0 + 9 * C + 25, y0 + 9 * C + 40), outline=ink + 40, width=1)
    return np.asarray(im, float), [g[i][j] if give[i, j] else 0 for i in range(9) for j in range(9)]
def snap(a, hard, bend=True):      # held in the hand: turned, seen aslant, paper bent, soft, dark, a shadow across it
    H, W = a.shape; t = r.uniform(-.2, .2) * hard; s = r.uniform(.72, .95); y, x = np.mgrid[:H, :W].astype(float); u, v = (x - W / 2) / W, (y - H / 2) / H; z = 1 + r.uniform(-.25, .25) * hard * u + r.uniform(-.25, .25) * hard * v; X, Y = (u * math.cos(t) - v * H / W * math.sin(t)) / z / s, (u * math.sin(t) * W / H + v * math.cos(t)) / z / s
    if bend: X, Y = X + r.uniform(-.018, .018) * hard * np.sin(Y * 5 + r.uniform(0, 6)), Y + r.uniform(-.02, .02) * hard * np.sin(X * 4.5 + r.uniform(0, 6))
    o = nd.map_coordinates(a, [(Y + .5) * H, (X + .5) * W], order=1, mode='constant', cval=r.uniform(40, 120)); o = nd.gaussian_filter(o, r.uniform(.3, 1.5) * hard); o = o * (1 + r.uniform(-.5, .3) * u * hard + r.uniform(-.5, .3) * v * hard) * r.uniform(.55, 1.05)
    if r.random() < .5: e = math.cos(k := r.uniform(0, 6)) * u + math.sin(k) * v - r.uniform(-.2, .2); o = o * (1 - r.uniform(.15, .45) / (1 + np.exp(-e * 60)))
    return np.clip(o + r.normal(0, r.uniform(1, 7), o.shape), 0, 255)
def store(a, want, kind): a[...] = a; k = len(L); a.astype('uint8').tofile(os.path.join(out, '%d.raw' % k)); L.append(dict(w=a.shape[1], h=a.shape[0], want=want, kind=kind))
for _ in range(n): a, w = page(); store(snap(a, 1), w, 'page')
if len(sys.argv) > 4:
    p = ImageOps.exif_transpose(Image.open(sys.argv[4])).convert('L'); want = [int(c) for c in sys.argv[5]]
    for i in range(16): k = [1, .8, .6, .5][i % 4]; q = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS); store(snap(np.asarray(q, float), .75) if i else np.asarray(p, float).copy(), want, 'photo x%.1f' % k)
json.dump(L, open(os.path.join(out, 'list.json'), 'w'))
